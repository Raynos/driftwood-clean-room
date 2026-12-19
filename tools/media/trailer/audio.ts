/**
 * The trailer soundtrack, rendered offline from the game's own audio code: its
 * score, its effect recipes and its mix, on an OfflineAudioContext. Nothing
 * recorded, nothing from outside the game: src/audio's Engine (buses, reverb,
 * compressor, limiter, soft clip), its generative Music (the score's states
 * from src/audio/patterns.ts) and its effect recipes (src/audio/sfx.ts).
 *
 * Served by a Vite dev server as /tools/media/trailer/audio.html;
 * trailer/render.mjs calls `renderEdit('trailer-30', postUrl)` and the page posts a
 * 48 kHz 16-bit stereo WAV to serve.mjs. The edit (tempo, score states and
 * effect cues by beat) is trailer/cuts.json.
 *
 * Wall-clock code in the game's audio (setTimeout, performance.now) does not
 * run offline: schedule everything on the context's clock.
 */
import { Engine } from '../../../src/audio/engine';
import { ALL_SOUNDS, type SoundName } from '../../../src/audio/sfx';
import { MUSIC } from '../../../src/audio/patterns';
import type { MusicState } from '../../../src/sim/api';

const SR = 48000;
/** a score state takes this long to start after it is set: switch this much early */
const LEAD = 0.06;

interface Cue { at: number; sfx: string; gain?: number; pm?: number }
/**
 * `bpm` is the edit's own tempo: every score state in it is played at that tempo, so the cut grid is the score's.
 * Without it the states keep the tempos the game gives them and the grid is cuts.bpm. `fade` replaces the states'
 * crossfades (seconds): the game's 2-3 s leave a hole at each change. `bar` starts a state at that bar of its loop
 * (its tune comes in late), `gain` trims it.
 */
interface Edit { beats: number; bpm?: number; fade?: number; music: { at: number; state: string; bar?: number; gain?: number }[]; cues: Cue[] }

/** what the game's audio code must offer the renderer */
interface Sound {
  /** play effect `name` at `when` seconds on the context clock; false when it does not exist */
  cue(name: string, when: number, opts: { gain: number; pm: number }): boolean;
  /** switch the score to `state` now, and render it ahead until `until` seconds */
  music(state: string, until: number, bar?: number): void;
}

/**
 * The game's own mix on `ctx`, at trailer levels: the effects sit a little
 * under the score (in game the score sits under the effects and ambience).
 */
function buildSound(ctx: OfflineAudioContext): Sound {
  // the engine and the score read currentTime when they schedule: a clock wound by hand
  let t = 0;
  const clock = new Proxy(ctx, {
    get(target, k) {
      if (k === 'currentTime') return t;
      const v = Reflect.get(target, k, target);
      return typeof v === 'function' ? v.bind(target) : v;
    },
  }) as unknown as BaseAudioContext;
  const eng = new Engine(clock as never);
  eng.setVolume(1, 1, 0.6, 0);
  // offline there is no voice budget to keep: with it, a change of state drops the new one's quiet notes
  Object.defineProperty((eng as unknown as { music: object }).music, 'oscNow', { get: () => 0, set() { /* unlimited */ } });
  return {
    cue(name, when, o) {
      if (!(name in ALL_SOUNDS)) return false;
      t = when;
      eng.sfx(name as SoundName, { vol: o.gain, pitch: o.pm });
      return true;
    },
    music(state, until, bar) {
      t = ctx.currentTime;
      eng.setMusic(state as MusicState);
      const tr = (eng as unknown as { music: { tracks: { bar: number; nextBarT: number }[] } }).music.tracks.at(-1);
      if (bar && tr) tr.bar = bar;
      if (t === 0 && tr) tr.nextBarT = 0; // the first note is on frame 0, with no lead to make up for
      for (; t < until; t += 0.05) eng.pump(t + 0.35);
    },
  };
}

async function renderEdit(id: string, post: string): Promise<string> {
  const cuts = await (await fetch('./cuts.json')).json();
  const e: Edit = cuts.edits[id], beat = 60 / (e.bpm ?? cuts.bpm), len = e.beats * beat;
  for (const m of e.music) {
    const d = MUSIC[m.state as keyof typeof MUSIC];
    if (!d) continue;
    if (e.bpm) d.bpm = e.bpm;
    if (e.fade !== undefined) d.fade = e.fade;
    if (m.gain) d.level = (d.level ?? 1) * m.gain;
  }
  const ctx = new OfflineAudioContext(2, Math.ceil(SR * len), SR);
  const snd = buildSound(ctx);
  const missing: string[] = [];
  for (const c of e.cues) if (!snd.cue(c.sfx, Math.max(0, c.at * beat), { gain: c.gain ?? 1, pm: c.pm ?? 1 })) missing.push(c.sfx);
  // the score: each state from its beat to the next, switched on the audio clock
  const music = [...e.music].sort((a, b) => a.at - b.at);
  for (let i = 0; i < music.length; i++) {
    const m = music[i], at = Math.max(0, m.at * beat - LEAD), until = i + 1 < music.length ? music[i + 1].at * beat - LEAD : len;
    const go = (): void => snd.music(m.state, Math.max(until, at + 0.01), m.bar);
    if (at <= 0) go();
    else void ctx.suspend((Math.round((at * SR) / 128) * 128) / SR).then(() => { go(); void ctx.resume(); });
  }
  const buf = await ctx.startRendering();
  // 16-bit PCM WAV
  const n = buf.length, L = buf.getChannelData(0), R = buf.getChannelData(1);
  const out = new DataView(new ArrayBuffer(44 + n * 4));
  const str = (o: number, s: string): void => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); out.setUint32(4, 36 + n * 4, true); str(8, 'WAVE'); str(12, 'fmt ');
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true); out.setUint32(24, SR, true);
  out.setUint32(28, SR * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, n * 4, true);
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, L[i])), r = Math.max(-1, Math.min(1, R[i]));
    peak = Math.max(peak, Math.abs(l), Math.abs(r));
    out.setInt16(44 + i * 4, l * 32767, true); out.setInt16(46 + i * 4, r * 32767, true);
  }
  await fetch(post, { method: 'POST', body: new Blob([out.buffer]) });
  return JSON.stringify({ seconds: len, peakDb: Math.round(200 * Math.log10(peak + 1e-9)) / 10, missing });
}

(window as unknown as { renderEdit: typeof renderEdit }).renderEdit = renderEdit;

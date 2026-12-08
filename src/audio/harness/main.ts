// Offline measurement harness: renders every sfx, ambience bed, loop and music state through
// the real engine on an OfflineAudioContext and reports level/spectrum stats.
// Open /src/audio/harness/index.html on the Vite dev server. Results land in window.__audio.

import type { AmbienceParams, MusicState } from '../../sim/api';
import { BED_NAMES, LOOP_IDS } from '../ambience';
import { Res } from '../dsp';
import { Engine, MASTER_LEVEL, MUSIC_LEVEL } from '../engine';
import { Music } from '../music';
import { MUSIC_CEILING, REGION_BEDS, REGION_IDS, REGION_MODES, type RegionBed, type RegionId, type RegionMode } from '../regions';
import { ALL_SOUNDS, type SoundName } from '../sfx';
import { createAudio } from '../index';

const SR = 44100;

export interface Stats {
  id: string;
  group: 'sfx' | 'bed' | 'loop' | 'music' | 'check';
  dur: number;
  peak: number;
  rms: number;
  /** loudest 100 ms window RMS */
  rms100: number;
  dc: number;
  centroid: number;
  lr: number;
  silent: boolean;
  clip: boolean;
  ms: number;
}

const db = (x: number) => (x > 0 ? 20 * Math.log10(x) : -120);

function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ar = re[i + k], ai = im[i + k];
        const br = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
        const bi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ar + br; im[i + k] = ai + bi;
        re[i + k + len / 2] = ar - br; im[i + k + len / 2] = ai - bi;
        const t = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = t;
      }
    }
  }
}

export function analyse(buf: AudioBuffer, id: string, group: Stats['group'], ms: number): Stats {
  const L = buf.getChannelData(0);
  const R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L;
  const n = L.length;
  let peak = 0, sum = 0, sq = 0, sqL = 0, sqR = 0;
  const mono = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const l = L[i], r = R[i];
    peak = Math.max(peak, Math.abs(l), Math.abs(r));
    const m = (l + r) / 2;
    mono[i] = m;
    sum += m;
    sq += m * m;
    sqL += l * l;
    sqR += r * r;
  }
  const win = Math.floor(SR * 0.1);
  let w = 0, best = 0;
  for (let i = 0; i < n; i++) {
    w += mono[i] * mono[i];
    if (i >= win) w -= mono[i - win] * mono[i - win];
    if (i >= win - 1) best = Math.max(best, w);
  }
  // energy-weighted spectral centroid over 2048-sample Hann frames
  const N = 2048;
  const re = new Float64Array(N), im = new Float64Array(N);
  let cNum = 0, cDen = 0;
  for (let s = 0; s + N <= n; s += N / 2) {
    let e = 0;
    for (let i = 0; i < N; i++) {
      const h = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1));
      re[i] = mono[s + i] * h;
      im[i] = 0;
      e += re[i] * re[i];
    }
    if (e < 1e-9) continue;
    fft(re, im);
    let num = 0, den = 0;
    for (let k = 1; k < N / 2; k++) {
      const mag = Math.hypot(re[k], im[k]);
      num += mag * ((k * SR) / N);
      den += mag;
    }
    if (den > 0) {
      cNum += (num / den) * e;
      cDen += e;
    }
  }
  return {
    id, group, ms, dur: n / SR,
    peak, rms: Math.sqrt(sq / n), rms100: Math.sqrt(best / win), dc: sum / n,
    centroid: cDen > 0 ? cNum / cDen : 0,
    lr: db(Math.sqrt(sqL / n)) - db(Math.sqrt(sqR / n)),
    silent: peak < 1e-4, clip: peak > 0.98,
  };
}

/** warm-up before the sound starts: the compressors settle, as they are in a running game */
const PRE = 0.5;

async function render(dur: number, setup: (e: Engine) => void): Promise<{ buf: AudioBuffer; ms: number }> {
  const ctx = new OfflineAudioContext(2, Math.floor(SR * (dur + PRE)), SR);
  const e = new Engine(ctx);
  const t = performance.now();
  ctx.suspend(PRE).then(() => {
    setup(e);
    ctx.resume();
  });
  const full = await ctx.startRendering();
  // drop the warm-up from the analysed buffer
  const buf = new AudioBuffer({ numberOfChannels: 2, length: full.length - Math.floor(SR * PRE), sampleRate: SR });
  for (let c = 0; c < 2; c++) buf.copyToChannel(full.getChannelData(c).subarray(Math.floor(SR * PRE)), c);
  return { buf, ms: performance.now() - t };
}

const SFX_DUR: Partial<Record<SoundName, number>> = { tide_bell: 7, thunder: 5, boss_roar: 3, tide_rush: 5.5, boss_down: 2.5, boss_phase: 3, discover: 3.5, geyser: 2.5 };

export async function sfxStats(name: SoundName, opts: { x?: number; y?: number; z?: number; underwater?: number } = {}, id: string = name): Promise<Stats> {
  const { buf, ms } = await render(SFX_DUR[name] ?? 2, (e) => {
    if (opts.underwater) e.setAmbience({ underwater: opts.underwater }, true);
    // silence the underwater bed itself for the muffle check
    if (opts.underwater) e.amb.set({ underwater: 0 }, true);
    e.sfx(name, opts);
  });
  return analyse(buf, id, opts.underwater || opts.x !== undefined ? 'check' : 'sfx', ms);
}

export async function bedStats(bed: keyof AmbienceParams, dur = 8): Promise<Stats> {
  const { buf, ms } = await render(dur, (e) => {
    e.setAmbience({ [bed]: 1 }, true);
    e.pump(PRE + dur);
  });
  return analyse(buf, bed, 'bed', ms);
}

export async function loopStats(id: string, dur = 3): Promise<Stats> {
  const { buf, ms } = await render(dur, (e) => e.loop(id, true, 0.7));
  return analyse(buf, id, 'loop', ms);
}

export async function musicStats(state: MusicState, dur = 8): Promise<Stats> {
  const { buf, ms } = await render(dur, (e) => {
    e.setMusic(state, true);
    e.pump(PRE + dur);
  });
  return analyse(buf, state, 'music', ms);
}

/** a mixed scene: music + ambience, then the same with combat sfx on top every 0.7 s */
export async function sceneStats(dur = 8): Promise<Stats[]> {
  const bg = (e: Engine) => {
    e.setMusic('explore_day', true);
    e.setAmbience({ surf: 0.6, wind: 0.4, birds: 0.5 }, true);
    e.pump(PRE + dur);
  };
  const a = await render(dur, bg);
  const names: SoundName[] = ['swing_light', 'hit_flesh', 'swing_heavy', 'hit_shell', 'swing_anchor', 'kill', 'gun_fire', 'step_sand', 'hurt', 'coin', 'ui_tap'];
  const b = await render(dur, (e) => {
    bg(e);
    const ctx = e.ctx as OfflineAudioContext;
    names.forEach((n, i) => ctx.suspend(PRE + 0.3 + i * 0.7).then(() => { e.sfx(n, { x: 1, y: 0, z: -2 }); ctx.resume(); }));
  });
  return [analyse(a.buf, 'scene:bg', 'check', a.ms), analyse(b.buf, 'scene:bg+combat', 'check', b.ms)];
}

// ---- music by place

const MODE_STATE: Record<RegionMode, MusicState> = { day: 'explore_day', night: 'explore_night', under: 'underwater', combat: 'combat', boss: 'boss' };

/** one region's arrangement in one mode, music only (no beds), for loudness balancing */
export async function regionStats(region: RegionId, mode: RegionMode, dur = 12): Promise<Stats> {
  const { buf, ms } = await render(dur, (e) => {
    e.music.setRegion(region);
    e.setMusic(MODE_STATE[mode], true);
    e.pump(PRE + dur);
  });
  return analyse(buf, `${region}/${mode}`, 'music', ms);
}

export async function regionBedStats(bed: RegionBed, dur = 8): Promise<Stats> {
  const { buf, ms } = await render(dur, (e) => {
    e.amb.setRegion({ [bed]: 1 }, true);
    e.pump(PRE + dur);
  });
  return analyse(buf, `bed:${bed}`, 'bed', ms);
}

type Driver = { region(r: RegionId): void; music(s: MusicState): void };
type Act = (m: Driver) => void;
export interface FadeRow { id: string; peakDb: number; rawPeakDb: number; clip: boolean }

/**
 * Render a script of region / state changes twice, offline: through the whole engine (music,
 * region beds and a light game bed, then compressor, limiter and soft clip), and as the raw
 * music sum arriving at the compressor (music bus x master, no dynamics), and report the
 * peak in each window.
 */
async function script(acts: [number, Act][], windows: [string, number, number][], dur: number): Promise<FadeRow[]> {
  const run = async (raw: boolean) => {
    const ctx = new OfflineAudioContext(2, Math.floor(SR * dur), SR);
    let drive: Driver & { tick(): void };
    if (raw) {
      const out = ctx.createGain();
      out.gain.value = MUSIC_LEVEL * MASTER_LEVEL;
      out.connect(ctx.destination);
      const m = new Music(ctx, new Res(ctx), out, ctx.createGain());
      drive = { region: (r) => m.setRegion(r), music: (s) => m.set(s), tick: () => m.pump(ctx.currentTime + 0.35) };
    } else {
      const e = new Engine(ctx);
      e.setAmbience({ wind: 0.4, surf: 0.3 }, true);
      drive = { region: (r) => e.setRegion(r), music: (s) => e.setMusic(s), tick: () => e.step(0.25) };
    }
    // one suspend per render quantum: merge the script with the scheduler ticks
    const q = (t: number) => (Math.round((t * SR) / 128) * 128) / SR;
    const at = new Map<number, (() => void)[]>();
    const add = (t: number, f: () => void) => {
      const k = q(t);
      at.set(k, [...(at.get(k) ?? []), f]);
    };
    for (const [t, a] of acts) add(t, () => a(drive));
    for (let t = 0.25; t < dur - 0.3; t += 0.25) add(t, () => drive.tick());
    for (const [t, fs] of at) {
      ctx.suspend(t).then(() => {
        for (const f of fs) f();
        ctx.resume();
      });
    }
    const buf = await ctx.startRendering();
    const L = buf.getChannelData(0), R = buf.getChannelData(1);
    return windows.map(([id, a, b]) => {
      let peak = 0;
      for (let i = Math.floor(a * SR); i < Math.min(L.length, Math.floor(b * SR)); i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
      return { id, peak };
    });
  };
  const full = await run(false);
  const raw = await run(true);
  return full.map((f, i) => ({ id: f.id, peakDb: db(f.peak), rawPeakDb: db(raw[i].peak), clip: f.peak >= 1 || raw[i].peak >= 1 }));
}

/** every region into the next (crossfade), a fight and a boss on top, calm again; then a burst of rapid changes */
export async function crossfadeChecks(): Promise<FadeRow[]> {
  const rows: FadeRow[] = [];
  for (let i = 0; i < REGION_IDS.length; i++) {
    const a = REGION_IDS[i], b = REGION_IDS[(i + 1) % REGION_IDS.length];
    const acts: [number, Act][] = [
      [0.05, (m) => { m.region(a); m.music('explore_day'); }],
      [4, (m) => m.region(b)],
      [9, (m) => m.music('combat')],
      [13, (m) => m.music('boss')],
      [17, (m) => m.music('explore_day')],
    ];
    rows.push(...(await script(acts, [[`${a} to ${b}`, 4, 9], [`${b} +combat`, 9, 13], [`${b} +boss`, 13, 17], [`${b} calm`, 17, 21]], 21)));
  }
  // the worst case: changes faster than any fade completes
  const burst: [number, Act][] = [
    [0.05, (m) => { m.region('ember'); m.music('explore_day'); }],
    [3, (m) => m.music('combat')], [3.6, (m) => m.region('storm')], [4.1, (m) => m.music('boss')],
    [4.5, (m) => m.region('throne')], [5, (m) => m.music('combat')], [5.4, (m) => m.region('port')],
    [5.8, (m) => m.music('explore_night')], [6.2, (m) => m.music('finale')], [7, (m) => m.music('victory')],
  ];
  rows.push(...(await script(burst, [['rapid burst', 3, 14]], 14)));
  return rows;
}

export function fadeTable(rows: FadeRow[]): string {
  const lines = ['window                  out dBFS  raw dBFS'];
  for (const r of rows) lines.push(`${r.id.padEnd(23)} ${r.peakDb.toFixed(1).padStart(8)}  ${r.rawPeakDb.toFixed(1).padStart(8)}${r.clip ? '  CLIP' : ''}`);
  return lines.join('\n');
}

const MUSIC_STATES: MusicState[] = ['title', 'explore_day', 'explore_night', 'sail', 'underwater', 'deep', 'town', 'combat', 'boss', 'finale', 'victory'];

export function table(rows: Stats[]): string {
  const f = (x: number, d = 1) => x.toFixed(d).padStart(6);
  const lines = ['id                  grp    peakdB  rmsdB  r100dB    dc    centroid  L-R   flags'];
  for (const r of rows) {
    const flags = [r.silent && 'SILENT', r.clip && 'CLIP', Math.abs(r.dc) > 0.005 && 'DC', r.group === 'sfx' && r.centroid > 5000 && 'BRIGHT'].filter(Boolean).join(' ');
    lines.push(`${r.id.padEnd(19)} ${r.group.padEnd(5)} ${f(db(r.peak))} ${f(db(r.rms))} ${f(db(r.rms100))} ${r.dc.toFixed(4).padStart(7)} ${f(r.centroid, 0).padStart(9)} ${f(r.lr)}  ${flags}`);
  }
  return lines.join('\n');
}

async function runAll() {
  const out = document.getElementById('out')!;
  const rows: Stats[] = [];
  const w = window as unknown as { __audio: { done: boolean; rows: Stats[]; table?: string; error?: string } };
  w.__audio = { done: false, rows };
  try {
    for (const name of Object.keys(ALL_SOUNDS) as SoundName[]) {
      rows.push(await sfxStats(name));
      out.textContent = `rendering ${name}...`;
    }
    for (const b of BED_NAMES) rows.push(await bedStats(b));
    for (const l of LOOP_IDS) rows.push(await loopStats(l));
    for (const s of MUSIC_STATES) {
      out.textContent = `rendering music ${s}...`;
      rows.push(await musicStats(s));
    }
    // checks: underwater muffle and positional pan/attenuation
    rows.push(await sfxStats('gun_fire', { underwater: 1 }, 'gun_fire@underwater'));
    rows.push(...(await sceneStats()));
    rows.push(await sfxStats('hit_flesh', { x: 10, y: 0, z: 0 }, 'hit_flesh@10m-right'));
    rows.push(await sfxStats('hit_flesh', { x: -40, y: 0, z: 0 }, 'hit_flesh@40m-left'));
    rows.push(await sfxStats('hit_flesh', { x: 0, y: 0, z: 80 }, 'hit_flesh@80m'));
    w.__audio.table = table(rows);
    out.textContent = w.__audio.table;
  } catch (err) {
    w.__audio.error = String((err as Error)?.stack ?? err);
    out.textContent = w.__audio.error;
  }
  w.__audio.done = true;
}

/**
 * Music timeline: a list of [time, state] changes rendered in one go; returns the loudest
 * 100 ms window per second, the music state the engine reports, and the voice budget,
 * so crossfades, gaps and the victory -> calm hand-off are visible.
 */
export async function timeline(changes: [number, MusicState][], dur: number) {
  const states: string[] = [];
  const osc: number[] = [];
  const ctx = new OfflineAudioContext(2, Math.floor(SR * dur), SR);
  const e = new Engine(ctx);
  for (const [t, s] of changes) ctx.suspend(t).then(() => { e.setMusic(s); ctx.resume(); });
  for (let t = 0.25; t < dur - 0.3; t += 0.25) {
    ctx.suspend(t).then(() => {
      e.step(0.25);
      if (Math.abs(t - Math.round(t)) < 0.01) {
        states.push(`${e.music.current}`);
        osc.push(e.music.oscillators);
      }
      ctx.resume();
    });
  }
  const buf = await ctx.startRendering();
  const m = buf.getChannelData(0);
  const perSec: number[] = [];
  for (let s = 0; s + SR <= m.length; s += SR) {
    let best = 0;
    for (let w = s; w + SR / 10 <= s + SR; w += SR / 20) {
      let q = 0;
      for (let i = w; i < w + SR / 10; i++) q += m[i] * m[i];
      best = Math.max(best, q / (SR / 10));
    }
    perSec.push(Math.round(db(Math.sqrt(best))));
  }
  return { perSec, states, osc };
}

(window as unknown as { __h: unknown }).__h = {
  sfxStats, bedStats, loopStats, musicStats, sceneStats, timeline, table, Engine,
  regionStats, regionBedStats, crossfadeChecks, fadeTable, REGION_IDS, REGION_MODES, REGION_BEDS, MUSIC_CEILING,
};

// ---- live listening, for a human with headphones
const live = createAudio();
const pick = document.getElementById('pick') as HTMLSelectElement;
for (const n of Object.keys(ALL_SOUNDS)) pick.add(new Option(`sfx: ${n}`, `sfx:${n}`));
for (const s of [...MUSIC_STATES, 'silence']) pick.add(new Option(`music: ${s}`, `music:${s}`));
for (const b of BED_NAMES) pick.add(new Option(`bed: ${b}`, `bed:${b}`));
for (const l of LOOP_IDS) pick.add(new Option(`loop: ${l}`, `loop:${l}`));
let raf = 0;
document.getElementById('play')!.onclick = async () => {
  await live.unlock();
  if (!raf) {
    let last = performance.now();
    const tick = (t: number) => {
      live.step((t - last) / 1000);
      last = t;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  const [kind, id] = pick.value.split(':');
  if (kind === 'sfx') live.sfx(id as SoundName);
  else if (kind === 'music') live.music(id as MusicState);
  else if (kind === 'bed') {
    const p: Partial<AmbienceParams> = {};
    for (const b of BED_NAMES) p[b] = b === id ? 1 : 0;
    live.ambience(p);
  } else live.loop(id, true, 0.7);
};
document.getElementById('all')!.onclick = () => runAll();

if (new URLSearchParams(location.search).has('run')) runAll();
else document.getElementById('out')!.textContent = 'ready. add ?run to render everything offline on load.';

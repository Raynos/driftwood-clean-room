// The recorded score: one looping track for each part of the game, fetched as it is first wanted and crossfaded.
// Until a track is here, and wherever there is none, the music written in code (music.ts) plays as it always has.
//
// The files are cut by tools/music/loop.py: a whole number of bars whose end runs into its beginning, with a little
// more of the same on either side. A loop from `at` for `len` seconds is seamless however a decoder pads the file.
import type { MusicState } from '../sim/api';
import type { DriftwoodAudio } from './index';

const BASE = `${import.meta.env?.BASE_URL ?? '/'}music/`;

export type TrackId = 'theme' | 'sail' | 'explore_day' | 'explore_night' | 'town' | 'underwater' | 'deep' | 'trench' | 'combat' | 'boss' | 'boss_deep' | 'finale' | 'marin';
/** one track in music/score.json: where its loop begins and how long it is (s), and its level */
export interface TrackInfo { at: number; len: number; gain: number }

/** seconds a track takes to come in: a fight cannot wait, a beach can */
const IN: Partial<Record<TrackId, number>> = { combat: 0.35, boss: 0.25, boss_deep: 0.25, finale: 0.25, marin: 2.5 };
const FADE = 1.8;
/** decoded tracks kept (about 30 MB each): what plays, and what played before it (a fight and the beach it is on) */
const KEEP = 2;

/** Which track suits this moment, given what the code-made music would play. */
export function trackFor(state: MusicState, at: { boss?: string | null; place?: string | null; y: number }): TrackId | null {
  switch (state) {
    case 'title': return 'theme';
    case 'silence': return null;
    case 'victory': return 'marin';
    // the drowned guard at the bottom of the Trench has a lament of its own
    case 'boss': return at.boss === 'pearlWarden' ? 'boss_deep' : 'boss';
    case 'deep': case 'underwater': return at.y < DARK_Y && (at.place === 'trench' || at.place === 'palace') ? 'trench' : state;
    default: return state;
  }
}
/** in the Trench the light has gone by here (m) */
export const DARK_Y = -30;

interface Voice { id: TrackId; src: AudioBufferSourceNode; out: GainNode }

export class RecordedScore {
  private info: Partial<Record<TrackId, TrackInfo>> = {};
  private readonly ready = new Map<TrackId, AudioBuffer>();
  private readonly asked = new Set<TrackId>();
  /** a track that did not come is not asked for again until then (ms), a little later each time */
  private readonly notBefore = new Map<TrackId, { at: number; wait: number }>();
  private on: Voice | null = null;
  /** where each track had got to, so a beach picks up its tune after a fight */
  private readonly left = new Map<TrackId, { pos: number; at: number }>();
  private started = 0;
  private want: TrackId | null = null;

  constructor(private readonly audio: Pick<DriftwoodAudio, 'engine'>, private readonly get: typeof fetch = (...a) => fetch(...a)) {
    this.get(`${BASE}score.json`).then((r) => (r.ok ? r.json() : {})).then((j) => { this.info = j as typeof this.info; }).catch(() => { /* the code-made music plays */ });
  }

  /** what is heard now (null: the code-made music's turn) */
  get playing(): TrackId | null { return this.on?.id ?? null; }

  /**
   * Call it as often as you like with what should be heard. True: a recording has it, and the code-made music should be
   * silent. False: there is none, or it is still on its way.
   */
  play(id: TrackId | null): boolean {
    this.want = id;
    const eng = this.audio.engine;
    if (!eng || eng.ctx.state !== 'running') return this.on !== null;
    if (id === null || !this.info[id]) { this.fadeOut(FADE); return false; }
    if (this.on?.id === id) return true;
    const buf = this.ready.get(id);
    if (!buf) {
      void this.load(id);
      // a fight's first seconds are the code-made music's if its track is not here; a calm place keeps the last tune
      if (IN[id] !== undefined) this.fadeOut(IN[id]!);
      return this.on !== null;
    }
    const secs = IN[id] ?? FADE, i = this.info[id]!, ctx = eng.ctx, now = ctx.currentTime;
    this.fadeOut(Math.max(secs, 0.5));
    const src = ctx.createBufferSource(), out = ctx.createGain();
    src.buffer = buf; src.loop = true; src.loopStart = i.at; src.loopEnd = i.at + i.len;
    out.gain.setValueAtTime(0, now); out.gain.linearRampToValueAtTime(i.gain, now + secs);
    src.connect(out); out.connect(eng.musicBus);
    // a calm track goes on from where it was, if that was not long ago; a fight starts at its beginning
    const was = this.left.get(id), pos = was && IN[id] === undefined && now - was.at < 90 ? was.pos : 0;
    src.start(now, i.at + pos);
    this.started = now - pos;
    this.on = { id, src, out };
    return true;
  }

  private fadeOut(secs: number): void {
    const v = this.on, ctx = this.audio.engine?.ctx;
    this.on = null;
    if (!v || !ctx) return;
    const now = ctx.currentTime, len = this.info[v.id]?.len ?? 1;
    this.left.set(v.id, { pos: (now - this.started) % len, at: now });
    v.out.gain.cancelScheduledValues(now);
    v.out.gain.setTargetAtTime(0, now, secs / 3);
    try { v.src.stop(now + secs * 1.7); } catch { /* it had stopped */ }
    v.src.onended = () => v.out.disconnect();
  }

  private async load(id: TrackId): Promise<void> {
    const ctx = this.audio.engine?.ctx;
    if (!ctx || this.asked.has(id) || (this.notBefore.get(id)?.at ?? 0) > performance.now()) return;
    this.asked.add(id);
    try {
      const r = await this.get(`${BASE}${id}.m4a`);
      if (r.status === 404) { delete this.info[id]; return; }
      if (!r.ok) throw new Error(`${id}: ${r.status}`);
      const buf = await ctx.decodeAudioData(await r.arrayBuffer());
      this.ready.set(id, buf);
      for (const old of [...this.ready.keys()]) if (this.ready.size > KEEP && old !== id && old !== this.on?.id && old !== this.want) this.ready.delete(old);
    } catch {
      // (wanted every frame, it was asked for every frame while the line was down: once more at once, then with pauses)
      const was = this.notBefore.get(id)?.wait, wait = was === undefined ? 0 : Math.min(120000, Math.max(4000, was * 2));
      this.notBefore.set(id, { at: performance.now() + wait, wait });
    } finally { this.asked.delete(id); }
  }
}

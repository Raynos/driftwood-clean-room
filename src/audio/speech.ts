// Recorded voices. Each line of the script has a file, public/voice/<line id>.m4a, and voices.json says which
// exist and how long they are. Lines are fetched when they are about to be needed, so nothing waits for them:
// a line whose file has not come yet is shown and not heard.

import { fetchList } from './list';
import type { VoiceSink } from '../story/speaker';
import type { DriftwoodAudio } from './index';

const BASE = `${import.meta.env?.BASE_URL ?? '/'}voice/`;
/** decoded lines kept in hand (about a megabyte each), and lines kept as they came (a few tens of KB) */
const KEEP = 10, KEEP_FILES = 160;
/** of the lines asked for ahead, how many are decoded before they are said: the rest wait as files */
const AHEAD = 3;
/** what a line that has yet to come is given on top of its own length (s) */
const LATE = 0.6;

export class Speech implements VoiceSink {
  private lengths: Record<string, number> = {};
  /** what sits each line with its neighbours (tools/acting/levels.mjs measures them); left out: as it is */
  private levels: Record<string, number> = {};
  private files = new Map<string, Promise<ArrayBuffer | null>>();
  private ready = new Map<string, AudioBuffer>();
  private playing: { src: AudioBufferSourceNode; out: GainNode; level: number } | null = null;
  /** 0..1, from the settings */
  get volume(): number { return this.vol; }
  set volume(v: number) {
    this.vol = v;
    const eng = this.audio()?.engine;
    if (this.playing && eng) this.playing.out.gain.setTargetAtTime(v * this.playing.level, eng.ctx.currentTime, 0.03); // the line being said too
  }
  private vol = 1;
  /** the line that should be heard now but has not come yet */
  private late: string | null = null;

  constructor(private audio: () => DriftwoodAudio | null, private get: typeof fetch = (...a) => fetch(...a)) {
    void fetchList<typeof this.lengths>((u) => this.get(u), `${BASE}voices.json`).then((j) => { this.lengths = j; });
    void fetchList<typeof this.levels>((u) => this.get(u), `${BASE}levels.json`).then((j) => { this.levels = j; });
  }

  has(id: string): boolean { return id in this.lengths; }
  /** how long its recording is (s), 0 when there is none */
  secs(id: string): number { return this.lengths[id] ?? 0; }

  /** the lines asked for ahead, in the order they will be said */
  private next: readonly string[] = [];

  warm(ids: readonly string[]): void {
    this.next = ids;
    ids.forEach((id, i) => { void (i < AHEAD ? this.load(id) : this.fetch(id)); });
  }

  play(id: string): number | null {
    this.stop();
    const secs = this.lengths[id];
    if (secs === undefined) return null;
    const at = this.next.indexOf(id);
    if (at >= 0) for (const n of this.next.slice(at + 1, at + AHEAD)) void this.load(n);
    const eng = this.audio()?.engine;
    const buf = this.ready.get(id);
    if (!eng || eng.ctx.state !== 'running') return null;
    // not here yet: it begins as it comes, if it is still the line being said
    if (!buf) {
      this.late = id;
      void this.load(id).then(() => { if (this.late === id && this.ready.has(id)) this.play(id); });
      return secs + LATE;
    }
    const src = eng.ctx.createBufferSource(), out = eng.ctx.createGain();
    src.buffer = buf;
    const level = this.levels[id] ?? 1;
    out.gain.value = this.volume * level;
    src.connect(out); out.connect(eng.voiceBus);
    src.start();
    const me = { src, out, level };
    this.playing = me;
    src.onended = () => { out.disconnect(); if (this.playing === me) this.playing = null; };
    return secs;
  }

  stop(): void {
    this.late = null;
    const p = this.playing, eng = this.audio()?.engine;
    this.playing = null;
    if (!p || !eng) return;
    // a short fade: a voice cut dead clicks
    const t = eng.ctx.currentTime;
    p.out.gain.setTargetAtTime(0, t, 0.02);
    try { p.src.stop(t + 0.1); } catch { /* it had ended */ }
  }

  /** the file as it comes: null when it did not (it is asked for again the next time it is wanted) */
  private fetch(id: string): Promise<ArrayBuffer | null> {
    if (!(id in this.lengths)) return Promise.resolve(null);
    let f = this.files.get(id);
    if (!f) {
      f = this.get(`${BASE}${id}.m4a`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
      this.files.set(id, f);
      void f.then((b) => { if (!b) this.files.delete(id); });
      if (this.files.size > KEEP_FILES) this.files.delete(this.files.keys().next().value!);
    }
    return f;
  }

  private async load(id: string): Promise<void> {
    if (!(id in this.lengths) || this.ready.has(id)) return;
    const bytes = await this.fetch(id), ctx = this.audio()?.engine?.ctx;
    // (a file that came before the first tap waits for a context)
    if (!bytes || !ctx || this.ready.has(id)) return;
    try { this.ready.set(id, await ctx.decodeAudioData(bytes.slice(0))); } catch { delete this.lengths[id]; }
    for (const old of [...this.ready.keys()]) if (this.ready.size > KEEP && old !== id && old !== this.late) this.ready.delete(old);
  }

  /** (dev: tools/smooth counts what is held) */
  get held(): { lines: number; bytes: number } { let bytes = 0; for (const b of this.ready.values()) bytes += b.length * b.numberOfChannels * 4; return { lines: this.ready.size, bytes }; }
}

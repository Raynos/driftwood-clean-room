// Recorded voices. Each line of the script has a file, public/voice/<line id>.m4a, and voices.json says which
// exist and how long they are. Lines are fetched when they are about to be needed, so nothing waits for them:
// a line whose file has not come yet is shown and not heard.

import type { VoiceSink } from '../story/speaker';
import type { DriftwoodAudio } from './index';

const BASE = `${import.meta.env?.BASE_URL ?? '/'}voice/`;
/** decoded lines kept in hand */
const KEEP = 40;
/** what a line that has yet to come is given on top of its own length (s) */
const LATE = 0.6;

export class Speech implements VoiceSink {
  private lengths: Record<string, number> = {};
  private files = new Map<string, Promise<ArrayBuffer | null>>();
  private ready = new Map<string, AudioBuffer>();
  private playing: { src: AudioBufferSourceNode; out: GainNode } | null = null;
  /** 0..1, from the settings */
  get volume(): number { return this.vol; }
  set volume(v: number) {
    this.vol = v;
    const eng = this.audio()?.engine;
    if (this.playing && eng) this.playing.out.gain.setTargetAtTime(v, eng.ctx.currentTime, 0.03); // the line being said too
  }
  private vol = 1;
  /** the line that should be heard now but has not come yet */
  private late: string | null = null;

  constructor(private audio: () => DriftwoodAudio | null, private get: typeof fetch = (...a) => fetch(...a)) {
    this.get(`${BASE}voices.json`).then((r) => (r.ok ? r.json() : {})).then((j) => { this.lengths = j as Record<string, number>; }).catch(() => { /* silent is fine */ });
  }

  has(id: string): boolean { return id in this.lengths; }
  /** how long its recording is (s), 0 when there is none */
  secs(id: string): number { return this.lengths[id] ?? 0; }

  warm(ids: readonly string[]): void {
    for (const id of ids) void this.load(id);
  }

  play(id: string): number | null {
    this.stop();
    const secs = this.lengths[id];
    if (secs === undefined) return null;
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
    out.gain.value = this.volume;
    src.connect(out); out.connect(eng.voiceBus);
    src.start();
    const me = { src, out };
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

  private async load(id: string): Promise<void> {
    if (!(id in this.lengths) || this.ready.has(id)) return;
    let f = this.files.get(id);
    if (!f) {
      f = this.get(`${BASE}${id}.m4a`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
      this.files.set(id, f);
    }
    const bytes = await f, ctx = this.audio()?.engine?.ctx;
    // a failed fetch may be tried again; a file that came before the first tap waits for a context
    if (!bytes) { this.files.delete(id); return; }
    if (!ctx || this.ready.has(id)) return;
    try { this.ready.set(id, await ctx.decodeAudioData(bytes.slice(0))); } catch { delete this.lengths[id]; }
    if (this.ready.size > KEEP) { const old = this.ready.keys().next().value; if (old !== undefined && old !== id) { this.ready.delete(old); this.files.delete(old); } }
  }
}

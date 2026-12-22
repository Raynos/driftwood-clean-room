// Who is speaking now. One voice at a time: lines wait their turn, a conversation box cuts in front of
// anything shouted in the middle of play, and a line that has waited too long is dropped, because a joke
// about a crab is no use once the crab is dead. No DOM and no Web Audio here, so it can be tested.

import { type Line, readTime } from './index';

/** Plays a recording. Returns its length in seconds, or null when there is none (yet). */
export interface VoiceSink {
  play(id: string): number | null;
  stop(): void;
  /** fetch these soon: they are likely next */
  warm(ids: readonly string[]): void;
}

interface Waiting { line: Line; wait: number; age: number; group: number }

/** seconds a line may wait behind others before it is no longer worth saying */
const STALE = 14;
/** the breath between two lines */
const BREATH = 0.22;

export class Speaker {
  /** the line being said in the middle of play, for the subtitle */
  now: Line | null = null;
  private left = 0;
  private group = 0;
  private queue: Waiting[] = [];
  /** the page of a conversation being read aloud */
  private page: string | null = null;

  constructor(private sink: VoiceSink) {}

  /** true while a voice is going, so the music can step back */
  get talking(): boolean { return this.now !== null || (this.page !== null && this.left > 0); }

  /** Say these one after another, `wait` seconds from now. */
  say(lines: readonly Line[], wait = 0): void {
    const group = ++this.group;
    lines.forEach((line, i) => this.queue.push({ line, wait: i ? BREATH : wait, age: 0, group }));
    this.sink.warm(lines.map((l) => l.id));
  }

  /** A page of a conversation is showing: read it, or fall quiet when it closes. */
  dialog(voice: string | null): void {
    if (voice === this.page) return;
    if (this.page !== null || this.now) this.sink.stop();
    // what was being shouted is not picked up again half way, and the rest of its exchange goes with it
    if (this.now) { const g = this.nowGroup; this.queue = this.queue.filter((w) => w.group !== g); this.now = null; }
    this.page = voice;
    this.left = voice ? this.sink.play(voice) ?? 0 : 0;
    // the pages after it are likely next
    const m = voice?.match(/^(.*\.)(\d+)$/);
    if (m) this.sink.warm([1, 2, 3].map((n) => m[1] + (Number(m[2]) + n)));
  }

  /** Forget everything waiting (the hero died, a save was loaded, a cutscene took over). */
  hush(): void {
    this.queue = [];
    if (this.now) this.sink.stop();
    this.now = null;
    if (this.page === null) this.left = 0;
  }

  /** `held`: a menu, a loading screen or a conversation has the player's attention. */
  step(dt: number, held: boolean): void {
    if (this.page !== null) this.left = Math.max(0, this.left - dt);
    if (held || this.page !== null) return;
    if (this.now) {
      if ((this.left -= dt) > 0) { this.age(dt); return; }
      this.now = null;
    }
    this.age(dt);
    const next = this.queue[0];
    if (!next || (next.wait -= dt) > 0) return;
    this.queue.shift();
    this.now = next.line; this.nowGroup = next.group;
    this.left = this.sink.play(next.line.id) ?? readTime(next.line.say);
  }

  private nowGroup = 0;
  private age(dt: number): void {
    if (!this.queue.length) return;
    // only whole exchanges go stale: the second half of the one being said always gets its turn
    const g = this.now ? this.nowGroup : this.queue[0].group;
    for (const w of this.queue) if (w.group !== g) w.age += dt;
    if (this.queue.some((w) => w.age > STALE)) this.queue = this.queue.filter((w) => w.age <= STALE);
  }
}

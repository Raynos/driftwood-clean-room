// The loading screen's toy: skip a stone across the shallows. Tap to throw; tap again just as
// the stone kisses the water to skip it on. Late or early and it plops. Pure (no DOM): the
// canvas in src/front/boot.ts draws it. Units are metres across a 30 m stretch of bay.

export const BAY = 30;
const G = 26;
/** how long a stone may sit in the water before it sinks (s) */
const DIP = 0.11;
/** a tap this long before the stone lands still counts (s) */
const EARLY = 0.13;
/** a skip within this much of the touch is a perfect one (s) */
const PERFECT = 0.045;

export type StoneCall = 'perfect' | 'good' | 'early' | 'late' | 'shore' | null;

export interface Ring { x: number; t: number; big: boolean }

export class Stones {
  phase: 'idle' | 'fly' | 'dip' | 'sunk' | 'shore' = 'idle';
  x = 0; y = 0; vx = 0; vy = 0; spin = 0;
  skips = 0;
  best = 0;
  /** the last call, for the words over the toy */
  call: StoneCall = null;
  /** ripples where the stone touched (renderer fades them by t) */
  rings: Ring[] = [];
  /** a plop: where and how long ago */
  splash: { x: number; t: number } | null = null;
  private tapT = -1;
  private dipT = 0;
  private wait = 0;
  private fumbled = false;

  constructor(best = 0) { this.best = best; }

  /** how long before the touch a tap still counts; tightens as the run goes on */
  window(): number { return Math.max(0.07, EARLY - this.skips * 0.006); }

  tap(): void {
    if (this.phase === 'idle' || ((this.phase === 'sunk' || this.phase === 'shore') && this.wait <= 0)) { this.throw(); return; }
    // a second tap in the air, or one that runs out before the touch, fumbles the next skip
    if (this.phase === 'fly') { if (this.tapT >= 0) this.fumbled = true; this.tapT = 0; return; }
    if (this.phase === 'dip') this.skip(this.dipT);
  }

  private throw(): void {
    this.phase = 'fly';
    this.x = 1.2; this.y = 1.5; this.vx = 9.5; this.vy = 4.5; this.spin = 0;
    this.skips = 0; this.call = null; this.tapT = -1; this.splash = null; this.fumbled = false;
  }

  /** skip off the water; `late` = seconds since the touch (0 for a buffered early tap) */
  private skip(late: number): void {
    const perfect = late <= PERFECT && (this.tapT < 0 || this.tapT <= PERFECT);
    this.skips++;
    if (this.skips > this.best) this.best = this.skips;
    this.call = perfect ? 'perfect' : 'good';
    this.vy = Math.max(3, Math.abs(this.vy) * 0.7 + (perfect ? 0.6 : 0.2));
    this.vx *= perfect ? 0.985 : 0.8;
    this.y = 0.001;
    this.phase = 'fly';
    this.tapT = -1;
    this.rings.push({ x: this.x, t: 0, big: perfect });
  }

  step(dt: number): void {
    for (const r of this.rings) r.t += dt;
    if (this.rings.length && this.rings[0].t > 1.6) this.rings.shift();
    if (this.splash) this.splash.t += dt;
    this.spin += dt * 22;
    if (this.wait > 0) this.wait -= dt;
    if (this.tapT >= 0) {
      this.tapT += dt;
      if (this.tapT > this.window()) { this.tapT = -1; if (this.phase === 'fly') { this.call = 'early'; this.fumbled = true; } }
    }
    if (this.phase === 'fly') {
      this.vy -= G * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (this.x >= BAY - 0.6) { this.phase = 'shore'; this.call = 'shore'; this.skips += 3; if (this.skips > this.best) this.best = this.skips; this.wait = 0.8; return; }
      if (this.y <= 0) {
        this.y = 0;
        // out of steam: a stone this slow goes in whatever the timing
        if (this.vx < 2.2 || this.fumbled) { this.phase = 'sunk'; this.call = this.fumbled ? 'early' : 'late'; this.fumbled = false; this.splash = { x: this.x, t: 0 }; this.wait = 0.6; return; }
        if (this.tapT >= 0) { this.skip(0); return; }
        this.phase = 'dip'; this.dipT = 0;
      }
    } else if (this.phase === 'dip') {
      this.dipT += dt;
      this.x += this.vx * 0.3 * dt;
      this.y = -this.dipT * 2;
      if (this.dipT > DIP) { this.phase = 'sunk'; this.call = 'late'; this.splash = { x: this.x, t: 0 }; this.wait = 0.6; }
    }
  }
}

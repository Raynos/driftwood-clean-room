// The weight of the gun in the hands, seen from the eyes (after Showcase Zone's src/systems/fpmotion.ts).
// One small set of springs gives an offset and a turn in the lens's own frame:
//   look lag   the gun trails a turn of the view and settles with one small overshoot
//   inertia    it hangs back at a start, swings on past a stop, dips at a landing, floats in a fall
//   footfalls  it drops a little after each step and sways to the planted foot
//   breath     a slow drift at rest; under water a slower, wider one
//   recoil     a shot throws it back and nose up, and it returns on a spring
// Reduced motion (`still`) leaves only a plain kick that decays. Pure: no three.js, no game.

import type { Feel, GunFeel } from './aimFeel';

export class Spring {
  p = 0; v = 0;
  /** pulled to zero; stepped in slices, so a slow frame cannot blow it up */
  step(dt: number, rate: number, ring: number): void {
    const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n, k = rate * rate, c = 2 * ring * rate;
    for (let i = 0; i < n; i++) { this.v += (-k * this.p - c * this.v) * h; this.p += this.v * h; }
  }
  limit(m: number): void { if (this.p > m) { this.p = m; if (this.v > 0) this.v = 0; } else if (this.p < -m) { this.p = -m; if (this.v < 0) this.v = 0; } }
  zero(): void { this.p = this.v = 0; }
}

export interface MotionIn {
  /** the view (yaw grows to the left, pitch up) and the body's velocity (m/s, world) */
  yaw: number; pitch: number; vx: number; vy: number; vz: number;
  /** 0 standing .. 1 at a run, feet on the ground */
  stride: number;
  /** the last landing (m/s), as PlayerAnim.landImpact */
  landing: number;
  underwater: boolean;
}

const LAG_MAX = 0.085, TRAVEL_MAX = 0.04;

export class AimMotion {
  /** the gun's offset in the lens's frame (m: x right, y up, z back toward the eye) */
  x = 0; y = 0; z = 0;
  /** its turn there (rad): nose up, nose right, rolled clockwise */
  nose = 0; turn = 0; roll = 0;
  private lagY = new Spring(); private lagP = new Spring();
  private ix = new Spring(); private iy = new Spring(); private iz = new Spring(); private nod = new Spring();
  private rb = new Spring(); private rn = new Spring(); private rr = new Spring();
  private t = 0; private phase = 0; private step = 0; private seen = false; private side = 1; private hitLand = 0;
  private lyaw = 0; private lpitch = 0; private lvx = 0; private lvy = 0; private lvz = 0;

  reset(): void {
    for (const s of [this.lagY, this.lagP, this.ix, this.iy, this.iz, this.nod, this.rb, this.rn, this.rr]) s.zero();
    this.seen = false; this.x = this.y = this.z = this.nose = this.turn = this.roll = 0;
  }

  /** a shot: speeds that carry the springs to about the gun's own throw before they turn round */
  shot(gun: GunFeel, feel: Feel): void {
    const k = 0.7 + 0.3 * feel.kick;
    this.side = -this.side;
    this.rb.v += gun.back * 15 * 1.9 * k; this.rn.v += gun.nose * 15 * 1.9 * k; this.rr.v += gun.roll * 15 * 1.6 * this.side * k;
  }

  update(dt: number, i: MotionIn, gun: GunFeel, feel: Feel, still: boolean): void {
    const h = Math.min(dt, 0.05);
    if (h <= 0) return;
    this.t += h;
    const wr = 1 / Math.sqrt(gun.weight), first = !this.seen;
    const wrap = Math.atan2(Math.sin(i.yaw - this.lyaw), Math.cos(i.yaw - this.lyaw));
    const right = first ? 0 : -wrap, up = first ? 0 : i.pitch - this.lpitch;
    const ax = i.vx - this.lvx, ay = i.vy - this.lvy, az = i.vz - this.lvz;
    this.lyaw = i.yaw; this.lpitch = i.pitch; this.lvx = i.vx; this.lvy = i.vy; this.lvz = i.vz; this.seen = true;
    if (still) for (const s of [this.lagY, this.lagP, this.ix, this.iy, this.iz, this.nod]) s.zero();
    else {
      // (a turn of more than half a radian in a frame is a cut, not a turn)
      if (Math.abs(right) < 0.5 && Math.abs(up) < 0.5) { this.lagY.p -= right * feel.lag; this.lagP.p -= up * feel.lag; }
      this.lagY.limit(LAG_MAX); this.lagP.limit(LAG_MAX);
      this.lagY.step(h, feel.spring * wr, 0.5); this.lagP.step(h, feel.spring * wr, 0.5);
      if (!first && ax * ax + ay * ay + az * az < 900) {
        const k = 0.073 * gun.weight * feel.swing, s = Math.sin(i.yaw), c = Math.cos(i.yaw);
        this.ix.v -= (ax * -c + az * s) * k; this.iy.v -= ay * k; this.iz.v += (ax * s + az * c) * k;
        // a landing tips the nose down
        if (i.landing > this.hitLand + 2) { this.nod.v -= Math.min(2.4, i.landing * 0.12) * feel.swing; this.iy.v -= Math.min(0.5, i.landing * 0.028) * feel.swing; }
      }
      this.hitLand = i.landing;
      for (const s of [this.ix, this.iy, this.iz]) { s.step(h, 12.5 * wr, 0.42); s.limit(TRAVEL_MAX); }
      this.nod.step(h, 12 * wr, 0.45); this.nod.limit(0.16);
    }
    for (const s of [this.rb, this.rn, this.rr]) s.step(h, 15 * wr, still ? 1 : 0.5);
    this.step += ((still ? 0 : i.stride) - this.step) * Math.min(1, h * 7);
    this.phase = (this.phase + h * (1.3 + 1.7 * i.stride)) % 1;
    const a = this.phase * Math.PI * 2, st = this.step * (0.6 + 0.4 * feel.swing);
    const br = still ? 0 : (1 - this.step) * (i.underwater ? 3 : 1), bt = this.t * (i.underwater ? 0.6 : 1);
    this.x = this.ix.p - 0.011 * Math.cos(a) * st + Math.sin(bt * 0.83) * 0.0018 * br + this.lagY.p * 0.16;
    this.y = this.iy.p - 0.014 * (0.5 + 0.5 * Math.cos(2 * a)) * st + Math.sin(bt * 1.66) * 0.0032 * br + this.lagP.p * 0.16;
    this.z = this.iz.p + this.rb.p;
    this.nose = this.lagP.p + this.nod.p + this.iy.p * 1.4 + this.rn.p;
    this.turn = this.lagY.p + this.ix.p * 1.2;
    this.roll = this.rr.p - this.lagY.p * 0.5 - 0.02 * Math.cos(a) * st + this.ix.p * 2.2;
  }
}

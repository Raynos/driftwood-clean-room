// Plays a creature's clips: one at a time, passed from one to the next by inertia (what was on show, less what the new
// clip asks for, dies away over a few hundredths of a second), with flinches laid over. It makes a Pose and never
// touches the scene, so the node tests run it whole.

import { Pose, nlerp4, sample, type Clip, type ClipBank } from '../chars/clips';

export class ClipPlayer {
  readonly out: Pose;
  clip = ''; t = 0;
  private from: Pose; private to: Pose; private add: Pose; private one: Float32Array;
  private fade = 0; private fadeT = 0;
  private hits: { c: Clip; t: number; k: number }[] = [];

  constructor(readonly bank: ClipBank) {
    const n = bank.bones.length; this.out = new Pose(n); this.from = new Pose(n); this.to = new Pose(n); this.add = new Pose(n); this.one = new Float32Array([0, 0, 0, 1]);
    this.out.p.set(bank.bones[0].pos.toArray());
  }
  has(name: string): boolean { return this.bank.clips.has(name); }
  get(name: string): Clip | undefined { return this.bank.clips.get(name); }

  /** Show `name` at `t` seconds; a change of clip passes over `blend` seconds. */
  show(name: string, t: number, blend: number, dt: number): void {
    const c = this.bank.clips.get(name); if (!c) return;
    if (name !== this.clip) {
      const first = !this.clip;
      this.clip = name; sample(c, t, this.to);
      // the offset of the pose on show from the new clip's: q_from = shown * inverse(asked)
      for (let b = 0; b < this.out.n; b++) mulInv(this.from.q, b * 4, this.last.q, b * 4, this.to.q, b * 4);
      for (let i = 0; i < 3; i++) this.from.p[i] = this.last.p[i] - this.to.p[i];
      this.fade = first ? 0 : blend; this.fadeT = 0;
    } else { sample(c, t, this.to); }
    this.t = t; this.fadeT += dt;
    const u = this.fade > 0 ? Math.min(1, this.fadeT / this.fade) : 1, k = 1 - u * u * (3 - 2 * u), o = this.out;
    if (k > 0.001) {
      for (let b = 0; b < o.n; b++) { nlerp4(this.add.q, b * 4, this.one, 0, this.from.q, b * 4, k); mul(o.q, b * 4, this.add.q, b * 4, this.to.q, b * 4); }
      for (let i = 0; i < 3; i++) o.p[i] = this.to.p[i] + this.from.p[i] * k;
    } else o.copy(this.to);
    this.last.copy(o);
    // flinches over it
    for (const h of this.hits) {
      sample(h.c, h.t, this.add); h.t += dt;
      for (let b = 0; b < o.n; b++) { nlerp4(this.add.q, b * 4, this.one, 0, this.add.q, b * 4, h.k); mul(o.q, b * 4, o.q, b * 4, this.add.q, b * 4); }
      for (let i = 0; i < 3; i++) o.p[i] += this.add.p[i] * h.k;
    }
    if (this.hits.length) this.hits = this.hits.filter((h) => h.t < h.c.dur);
  }
  private last = new Pose(0);
  /** first use: `last` needs the bank's size */
  init(): this { this.last = new Pose(this.out.n); this.last.copy(this.out); return this; }

  /** A blow from a side: `fwd` +1 from ahead .. -1 from behind, `left` +1 from its left. It starts at its hardest, so the freeze holds the jolt. */
  flinch(fwd: number, left: number, k: number): void {
    const lay = (n: string, w: number): void => { const c = this.bank.clips.get(n); if (c && w > 0.12) this.hits.push({ c, t: 0.05, k: w * k }); };
    if (this.hits.length > 3) this.hits.splice(0, 2);
    lay('flinchF', fwd); lay('flinchB', -fwd); lay('flinchL', left); lay('flinchR', -left);
  }
}

function mul(out: Float32Array, o: number, a: Float32Array, i: number, b: Float32Array, j: number): void {
  const ax = a[i], ay = a[i + 1], az = a[i + 2], aw = a[i + 3], bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3];
  out[o] = aw * bx + ax * bw + ay * bz - az * by; out[o + 1] = aw * by - ax * bz + ay * bw + az * bx; out[o + 2] = aw * bz + ax * by - ay * bx + az * bw; out[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
function mulInv(out: Float32Array, o: number, a: Float32Array, i: number, b: Float32Array, j: number): void {
  const ax = a[i], ay = a[i + 1], az = a[i + 2], aw = a[i + 3], bx = -b[j], by = -b[j + 1], bz = -b[j + 2], bw = b[j + 3];
  out[o] = aw * bx + ax * bw + ay * bz - az * by; out[o + 1] = aw * by - ax * bz + ay * bw + az * bx; out[o + 2] = aw * bz + ax * by - ay * bx + az * bw; out[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
}

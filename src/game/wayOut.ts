// The way out of a pit in the Dry Deep. Its floor is gorges and hollows, some with walls too steep for feet or a double
// jump: a hero who slid into one (some 350 of them can be fallen into) stood there with no line on the tracker and Unstuck in
// a menu the only way on. A few seconds after the feet find no way up, the sea breaks through the floor beside them: a
// riser like the Deep's own, up past the rim, to glide off. It dies down when they are out.
//
// Headless; render/traversalFx.ts draws `spring`, ui/hud.ts points at it.
import { Vector3 } from 'three';
import { CEIL } from '../world/layout';
import type { Terrain } from '../world/terrain';
import type { P3, WalkMap } from '../world/walkmap';
import type { Updraft } from './player';

export const WAY_OUT = {
  /** a piece of ground this big (square metres) is a place, not a pit */
  place: 400,
  /** seconds in the pit, not fighting, before the riser breaks through; and out of it before it dies down */
  wait: 5, after: 3,
  /** the column: its width, and how far it stands from the feet (it comes up where they see it, not under them) */
  r: 1.7, off: 3.5,
  /** it ends this high over the ground it leads to, and this much more for each metre across */
  over: 5, perM: 0.32,
  /** firm ground is looked for this far round */
  reach: 44,
} as const;

export interface Spring { x: number; z: number; r: number; y0: number; y1: number; updraft: Updraft; /** the firm ground it is for */ out: Vector3 }

export class WayOut {
  spring: Spring | null = null;
  private t = 0; private free = 0;
  private home = -1;

  constructor(private readonly T: Terrain, private readonly map: WalkMap) {}

  /** ground that leads on: a place of its own, or a way by foot, drop or jump to one (home: Lanternroot's) */
  private leads(p: P3, r: number): boolean {
    const M = this.map, q = M.pieceOf(p, r);
    if (this.home < 0) this.home = M.pieceOf({ x: -78, y: this.T.lowerAt(-78, 92), z: 92 }).id;
    return q.id >= 0 && (q.area > WAY_OUT.place || M.reaches(q.id, this.home));
  }

  /** the feet are on the bare floor with a wall of land all but round them, and nothing leads on */
  inPit(p: P3): boolean {
    if (p.y > CEIL - 20 || Math.abs(p.y - this.T.lowerAt(p.x, p.z)) > 1.2 || this.leads(p, 1)) return false;
    let walls = 0;
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; for (let r = 2; r <= 16; r += 2) if (this.T.lowerAt(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r) > p.y + 2.4) { walls++; break; } }
    return walls >= 7;
  }

  /** Now and then (`dt` since the last). `on`: he is on his feet and nobody is at him. True when it opened. */
  step(dt: number, p: P3, on: boolean): boolean {
    if (!this.map.done) return false;
    if (this.spring) {
      const s = this.spring, away = Math.hypot(p.x - s.x, p.z - s.z);
      this.free = away > 70 || p.y > CEIL || (on && away > s.r && this.leads(p, 1)) ? this.free + dt : 0;
      if (this.free > WAY_OUT.after || away > 120) { this.spring = null; this.t = this.free = 0; }
      return false;
    }
    if (!on) return false; // (in the air, on a jump at the wall: the clock stands)
    this.t = this.inPit(p) ? this.t + dt : 0;
    return this.t >= WAY_OUT.wait && this.open(p);
  }

  /** nearest firm ground, and a column by the feet that ends well over it and over all between */
  open(p: P3): boolean {
    const T = this.T, W = WAY_OUT;
    let out: Vector3 | null = null;
    for (let r = 4; r <= W.reach && !out; r += 1.5) for (let k = 0, n = Math.ceil(r * 1.5); k < n; k++) {
      const a = (k / n) * Math.PI * 2, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, q = { x, y: T.lowerAt(x, z), z };
      // (room to land on: firm a stride every way)
      if (q.y < CEIL - 8 && [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].every(([dx, dz]) => this.leads({ x: x + dx, y: T.lowerAt(x + dx, z + dz), z: z + dz }, 0.5))) { out = new Vector3(x, q.y, z); break; }
    }
    if (!out) return false;
    // beside him on the pit's floor, on the lowest side
    let x = p.x, z = p.z, low = Infinity;
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, qx = p.x + Math.sin(a) * W.off, qz = p.z + Math.cos(a) * W.off, y = T.lowerAt(qx, qz); if (y < low && Math.abs(y - p.y) < 1.6) { low = y; x = qx; z = qz; } }
    const d = Math.hypot(out.x - x, out.z - z);
    let rim = out.y;
    for (let t = 0; t <= 1; t += 0.05) rim = Math.max(rim, T.lowerAt(x + (out.x - x) * t, z + (out.z - z) * t));
    const y0 = T.lowerAt(x, z) - 1, y1 = Math.min(CEIL - 6, rim + W.over + d * W.perM);
    this.spring = { x, z, r: W.r, y0, y1, out, updraft: { x, z, r: W.r, y0: y0 - 1, y1, glide: true, hold: y1 - 2.5 } };
    this.free = 0;
    return true;
  }
}

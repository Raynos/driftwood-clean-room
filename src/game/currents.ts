// Sea currents: rivers under the sea that carry a swimmer (after Sky Reach's wind rivers, src/world/flow.ts).
// A current is a line of points with a width and a speed. In its heart it carries at full speed, less toward
// its edge, and it eases in and out at its two mouths. It adds to what the swimmer does, so a stroke across
// always gets out of it, and with the hands off it holds the swimmer near its middle.
//
// Owned by the `aim` lane. Where they run is data: src/world/currentLines.ts, the `land` lane's to fill, and
// checkCurrent() says what is wrong with a line. swim.ts reads `flow`; render/currentFx.ts draws them.

import { CatmullRomCurve3, Vector3 } from 'three';

export interface CurrentDef {
  id: string;
  /** the line, in order of flow: [x, y, z] (world) */
  points: [number, number, number][];
  /** m; 3 to 8 */
  radius?: number;
  /** m/s in the heart; 4 to 12. A sprint under water is 7.5 */
  speed?: number;
  /** false: laid but still and unseen until Currents.set(id, true) (a quest, a tide) */
  active?: boolean;
  /** the last point joins the first */
  closed?: boolean;
}
export interface Current {
  readonly id: string; readonly radius: number; readonly speed: number; readonly closed: boolean; readonly length: number;
  readonly pts: readonly Vector3[]; active: boolean;
  readonly min: Vector3; readonly max: Vector3;
}
export interface Flow {
  /** the current's id, '' outside any */
  id: string;
  /** 0 outside .. 1 in the heart */
  strength: number;
  /** what it adds to a swimmer (m/s), and the way to its middle (m) */
  readonly vel: Vector3; readonly toHeart: Vector3;
  /** how far along it, 0 .. 1 */
  along: number;
}
export const newFlow = (): Flow => ({ id: '', strength: 0, vel: new Vector3(), toHeart: new Vector3(), along: 0 });

/** metres over which a mouth takes hold, and over which the far end lets go */
const MOUTH = 5, END = 8;
const _a = new Vector3(), _b = new Vector3(), _c = new Vector3();

export class Currents {
  readonly list: Current[] = [];
  constructor(defs: readonly CurrentDef[] = []) { for (const d of defs) this.add(d); }

  add(d: CurrentDef): Current {
    const closed = !!d.closed, radius = d.radius ?? 5;
    const curve = new CatmullRomCurve3(d.points.map((p) => new Vector3(...p)), closed, 'centripetal');
    const length = curve.getLength(), pts = curve.getSpacedPoints(Math.max(4, Math.round(length / 3)));
    const min = new Vector3(Infinity, Infinity, Infinity), max = new Vector3(-Infinity, -Infinity, -Infinity);
    for (const p of pts) { min.min(p); max.max(p); }
    const c: Current = { id: d.id, radius, speed: d.speed ?? 8, closed, length, pts, active: d.active !== false, min: min.addScalar(-radius), max: max.addScalar(radius) };
    this.list.push(c);
    return c;
  }
  remove(id: string): void { const i = this.list.findIndex((c) => c.id === id); if (i >= 0) this.list.splice(i, 1); }
  get(id: string): Current | undefined { return this.list.find((c) => c.id === id); }
  set(id: string, active: boolean): void { const c = this.get(id); if (c) c.active = active; }

  /** The strongest current at a point. */
  flow(x: number, y: number, z: number, out: Flow): Flow {
    out.id = ''; out.strength = 0; out.along = 0; out.vel.set(0, 0, 0); out.toHeart.set(0, 0, 0);
    for (const c of this.list) {
      if (!c.active || x < c.min.x || x > c.max.x || y < c.min.y || y > c.max.y || z < c.min.z || z > c.max.z) continue;
      const p = _b.set(x, y, z), n = c.pts.length - 1;
      let near = Infinity, at = 0;
      for (let i = 0; i <= n; i++) { const d = c.pts[i].distanceToSquared(p); if (d < near) { near = d; at = i; } }
      let bd = Infinity, bs = 0, bt = 0;
      for (const j of [at - 1, at]) {
        const s = c.closed ? (j + n) % n : j;
        if (s < 0 || s >= n) continue;
        _a.copy(c.pts[s + 1]).sub(c.pts[s]);
        const t = Math.max(0, Math.min(1, _c.copy(p).sub(c.pts[s]).dot(_a) / _a.lengthSq()));
        const d = _c.copy(c.pts[s]).addScaledVector(_a, t).distanceTo(p);
        if (d < bd) { bd = d; bs = s; bt = t; }
      }
      if (bd >= c.radius) continue;
      const along = (bs + bt) / n, m = along * c.length;
      const ends = c.closed ? 1 : Math.min(1, 0.35 + (0.65 * m) / MOUTH, 0.1 + (0.9 * (c.length - m)) / END);
      const strength = (1 - Math.pow(bd / c.radius, 2.5)) * ends;
      if (strength <= out.strength) continue;
      // (the way it runs, turned smoothly through the joint to the next stretch)
      _a.copy(c.pts[bs + 1]).sub(c.pts[bs]).normalize();
      const nx = bs + 1 < n ? bs + 1 : c.closed ? 0 : bs;
      _c.copy(c.pts[nx + 1]).sub(c.pts[nx]).normalize();
      out.vel.copy(_a).lerp(_c, bt * 0.5).normalize().multiplyScalar(c.speed * strength);
      out.toHeart.copy(c.pts[bs]).lerp(c.pts[bs + 1], bt).sub(p);
      out.id = c.id; out.strength = strength; out.along = along;
    }
    return out;
  }
}

interface Water { inWater(x: number, y: number, z: number): boolean; raycast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, far: number): { dist: number } | null }
/**
 * What is wrong with a laid current (empty: nothing). Its line must be in water at the tide it is asked at
 * (ask at low tide), nothing solid may stand on the line or within `clear` m of it, it must not outrun a
 * swimmer who strokes across it, and its bends must be gentle enough that it does not throw one out.
 */
export function checkCurrent(c: Current, w: Water, clear = 1.6): string[] {
  const bad: string[] = [], n = c.pts.length - 1, at = (p: Vector3) => `(${p.x.toFixed(0)}, ${p.y.toFixed(0)}, ${p.z.toFixed(0)})`;
  if (c.radius < 3 || c.radius > 8) bad.push(`radius ${c.radius}: want 3 to 8 m`);
  if (c.speed < 4 || c.speed > 12) bad.push(`speed ${c.speed}: want 4 to 12 m/s`);
  for (let i = 0; i <= n; i++) if (!w.inWater(c.pts[i].x, c.pts[i].y, c.pts[i].z)) { bad.push(`out of the water at ${at(c.pts[i])}`); break; }
  for (let i = 0; i < n; i++) {
    const a = c.pts[i], d = _a.copy(c.pts[i + 1]).sub(a), L = d.length();
    d.divideScalar(L);
    const u = Math.abs(d.y) > 0.9 ? _b.set(1, 0, 0) : _b.set(0, 1, 0), r = new Vector3().crossVectors(d, u).normalize(), v = new Vector3().crossVectors(r, d);
    let hit = false;
    for (const [s, t] of [[0, 0], [clear, 0], [-clear, 0], [0, clear], [0, -clear]]) {
      const x = a.x + r.x * s + v.x * t, y = a.y + r.y * s + v.y * t, z = a.z + r.z * s + v.z * t;
      if (w.raycast(x, y, z, d.x, d.y, d.z, L)) hit = true;
    }
    if (hit) { bad.push(`something solid within ${clear} m of the line at ${at(a)}`); break; }
  }
  for (let i = 1; i < n; i++) {
    const d0 = _a.copy(c.pts[i]).sub(c.pts[i - 1]), d1 = _b.copy(c.pts[i + 1]).sub(c.pts[i]), L = (d0.length() + d1.length()) / 2;
    if (d0.angleTo(d1) / L > 1 / (c.radius * 1.2)) { bad.push(`too tight a bend at ${at(c.pts[i])}`); break; }
  }
  return bad;
}

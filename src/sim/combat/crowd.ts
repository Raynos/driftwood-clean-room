// Crowding: a per-step spatial hash of the walking and swimming bodies, soft separation between
// enemies (packs fan out instead of stacking) and a hard keep-off constraint around the player.
//
// Rules:
//  - ground and water enemies (bosses too) never end a frame closer than enemy.radius + player.radius to
//    the player's centre while their bodies overlap vertically; dashes and leaps may pass through during
//    their active window, and are pushed back out the moment it closes;
//  - enemies push each other apart by their overlap (bosses and rooted plants do not budge);
//  - every nudge must land on valid ground / water for the habitat, otherwise it is skipped.
// Allocation-free; the hash is rebuilt once per Combat.step, so neighbour queries are O(local).

import { HALF } from '../../world/layout';
import type { Combat } from './index';
import type { Enemy } from './enemy';
import { swimBand, walkHeight } from './move';

const CELL = 3;
const BUCKETS = 256; // power of two
/** speed (m/s) at which overlapping enemies are pushed apart */
const SPREAD_SPEED = 4;
/** largest body radius we expect to share a cell query with (bosses) */
const MAX_R = 2.6;
const ROT = [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9];
const band = new Float64Array(2);

const cellOf = (v: number) => Math.floor(v / CELL);
const hash = (cx: number, cz: number) => (Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663)) & (BUCKETS - 1);

export class Crowd {
  private heads = new Int32Array(BUCKETS);
  private next = new Int32Array(64);
  private stamp = new Int32Array(64);
  private items: Enemy[] = [];
  private mark = 0;
  /** query results: near[0 .. count) */
  readonly near: Enemy[] = [];
  count = 0;
  n = 0;
  /** largest radius among the bodies hashed this step: a neighbour can reach no further */
  maxR = 0;

  build(list: readonly Enemy[]): void {
    this.heads.fill(-1);
    this.n = 0;
    this.maxR = 0;
    for (let k = 0; k < list.length; k++) {
      const e = list[k];
      if (!e.alive || e.removed || e.flyer) continue;
      if (this.n >= this.next.length) this.grow();
      const i = this.n++;
      this.items[i] = e;
      if (e.radius > this.maxR) this.maxR = e.radius;
      const h = hash(cellOf(e.pos.x), cellOf(e.pos.z));
      this.next[i] = this.heads[h];
      this.heads[h] = i;
    }
  }

  private grow(): void {
    const m = this.next.length * 2;
    const nx = new Int32Array(m); nx.set(this.next); this.next = nx;
    this.stamp = new Int32Array(m);
    this.mark = 0;
  }

  /** bodies hashed into cells overlapping the square of half-size r around (x, z); returns the count */
  query(x: number, z: number, r: number): number {
    if (++this.mark > 0x3fffffff) { this.mark = 1; this.stamp.fill(0); }
    const mark = this.mark, near = this.near, heads = this.heads, next = this.next, stamp = this.stamp, items = this.items;
    let k = 0;
    const x0 = cellOf(x - r), x1 = cellOf(x + r), z0 = cellOf(z - r), z1 = cellOf(z + r);
    for (let cz = z0; cz <= z1; cz++) {
      for (let cx = x0; cx <= x1; cx++) {
        for (let i = heads[hash(cx, cz)]; i >= 0; i = next[i]) {
          if (stamp[i] === mark) continue;
          stamp[i] = mark;
          near[k++] = items[i];
        }
      }
    }
    this.count = k;
    return k;
  }
}

/** in a dash / leap active window: allowed to pass through bodies */
export function lunging(e: Enemy): boolean {
  return e.ai === 'attack' && (e.cur?.fx === 'dash' || e.cur?.fx === 'leap');
}

/** Does this enemy take part in crowding this frame? */
export function crowdable(e: Enemy): boolean {
  if (!e.alive || e.removed || e.flyer || e.def.style === 'rooted') return false;
  if (e.ai === 'hidden' || e.sp === 'burrow' || e.sp === 'reel' || e.sp === 'flop') return false;
  return !lunging(e);
}

/** bodies that others must walk around (bosses, plants, dashers) */
function immovable(e: Enemy): boolean {
  return !!e.script || e.def.style === 'rooted' || lunging(e);
}

function sameMedium(a: Enemy, b: Enemy): boolean {
  if (a.swimmer !== b.swimmer) return false;
  if (a.grounded) return a.pos.y <= b.pos.y + b.height && a.pos.y + a.height >= b.pos.y;
  return Math.abs(a.pos.y - b.pos.y) < a.radius + b.radius;
}

/** Move a body to (x, z) if that is valid footing / water for it. */
export function placeAt(c: Combat, e: Enemy, x: number, z: number): boolean {
  if (Math.abs(x) > HALF - 2 || Math.abs(z) > HALF - 2) return false;
  const w = c.ctx.world;
  if (e.grounded) {
    const y = walkHeight(w, e, x, z, e.pos.y + 0.6);
    if (Number.isNaN(y) || Math.abs(y - e.pos.y) > 1.0) return false;
    e.pos.set(x, y, z);
    return true;
  }
  if (!swimBand(w, e, x, z, band)) return false;
  e.pos.set(x, Math.min(band[1], Math.max(band[0], e.pos.y)), z);
  return true;
}

/**
 * Steering term (desired velocity) away from close neighbours and the player: added to e.dv by the chase.
 * `gap` is the extra clearance (m) enemies like to keep from each other.
 */
export function steerApart(c: Combat, e: Enemy, gap: number, weight: number): void {
  const cr = c.crowd;
  const n = cr.query(e.pos.x, e.pos.z, e.radius + Math.min(MAX_R, cr.maxR) + gap);
  let sx = 0, sz = 0;
  for (let i = 0; i < n; i++) {
    const o = cr.near[i];
    if (o === e || !o.alive || o.removed || o.habitat !== e.habitat) continue;
    const dx = e.pos.x - o.pos.x, dz = e.pos.z - o.pos.z;
    const min = e.radius + o.radius + gap;
    const d2 = dx * dx + dz * dz;
    if (d2 >= min * min) continue;
    if (d2 < 1e-8) { sx += Math.sin(e.spreadAng); sz += Math.cos(e.spreadAng); continue; }
    const d = Math.sqrt(d2), k = (min - d) / min;
    sx += (dx / d) * k; sz += (dz / d) * k;
  }
  const P = c.ctx.player;
  const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z;
  const min = e.radius + P.radius + 0.3, d2 = dx * dx + dz * dz;
  if (d2 < min * min && d2 > 1e-8) { const d = Math.sqrt(d2), k = (min - d) / min; sx += (dx / d) * (1 + 2 * k); sz += (dz / d) * (1 + 2 * k); }
  e.dv.x += sx * weight; e.dv.z += sz * weight;
}

/** Positional de-overlap from other enemies, at most SPREAD_SPEED * dt per frame. */
export function spread(c: Combat, e: Enemy, dt: number): void {
  if (immovable(e)) return;
  const cr = c.crowd;
  const n = cr.query(e.pos.x, e.pos.z, e.radius + Math.min(MAX_R, cr.maxR));
  let px = 0, pz = 0;
  for (let i = 0; i < n; i++) {
    const o = cr.near[i];
    if (o === e || !o.alive || o.removed || o.flyer || o.ai === 'hidden' || o.sp === 'burrow' || !sameMedium(e, o)) continue;
    const min = e.radius + o.radius;
    let dx = e.pos.x - o.pos.x, dz = e.pos.z - o.pos.z;
    const d2 = dx * dx + dz * dz;
    if (d2 >= min * min) continue;
    if (lunging(o)) continue; // a dash passes through
    let d = Math.sqrt(d2);
    if (d < 1e-4) { dx = Math.sin(e.spreadAng); dz = Math.cos(e.spreadAng); d = 1; }
    const share = immovable(o) ? 1 : 0.5;
    const k = ((min - d) * share) / d;
    px += dx * k; pz += dz * k;
  }
  if (px === 0 && pz === 0) return;
  const l = Math.hypot(px, pz), lim = SPREAD_SPEED * dt;
  if (l > lim) { px *= lim / l; pz *= lim / l; }
  placeAt(c, e, e.pos.x + px, e.pos.z + pz);
}

/** Hard constraint: never end the frame inside the player's body. */
export function keepOff(c: Combat, e: Enemy): void {
  const P = c.ctx.player;
  if (!P.alive) return;
  if (e.grounded) { if (e.pos.y > P.pos.y + P.height || e.pos.y + e.height < P.pos.y) return; }
  else if (e.pos.y < P.pos.y - e.radius || e.pos.y > P.pos.y + P.height + e.radius) return;
  const min = e.radius + P.radius;
  let dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z;
  let d = Math.hypot(dx, dz);
  if (d >= min) return;
  if (d < 1e-4) { dx = -Math.sin(e.yaw); dz = -Math.cos(e.yaw); d = 1; }
  const ux = dx / d, uz = dz / d, r = min + 0.01;
  for (let i = 0; i < ROT.length; i++) {
    const cs = Math.cos(ROT[i]), sn = Math.sin(ROT[i]);
    const rx = ux * cs + uz * sn, rz = -ux * sn + uz * cs;
    if (placeAt(c, e, P.pos.x + rx * r, P.pos.z + rz * r)) break;
  }
  // no velocity into the player
  const vn = -(e.vel.x * ux + e.vel.z * uz);
  if (vn > 0) { e.vel.x += ux * vn; e.vel.z += uz * vn; }
}

/** Both crowding passes for one enemy after it moved. */
export function crowd(c: Combat, e: Enemy, dt: number): void {
  if (!crowdable(e)) return;
  spread(c, e, dt);
  keepOff(c, e);
}

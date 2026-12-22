// What the lens cannot see, and so is not drawn: the big still things of the world (sites, land chunks, plants) that
// stand in the frustum but behind the land itself, or on the far side of the sea's ceiling where no hole shows them.
// Half the triangles of the busiest frames were these: 0.8 of 1.3 million on the Maelstrom, 0.6 of 1.0 in the Palace.
// Only ever wrong one way: a thing that is not seen may still be drawn.
import type * as THREE from 'three';
import { CEIL, CELL } from '../world/layout';

interface At { x: number; y: number; z: number }
/** a round hole in the ceiling of water: its middle and radius (m) */
export interface Hole { x: number; z: number; r: number; /** the Trench: a shaft through solid rock (its half width along z, `r` along x), so of the Deep it shows what stands in it and no more */ shaft?: number }
/** a layer that shows only through holes this frame, and the height of the sheet they are in */
export interface Gate { layer: Layer; y: number; holes: Hole[] }
/** the land as it is drawn, on the terrain's own grid */
export interface Land { n: number; origin: number; upper: Float32Array; lower: Float32Array }

/** Nothing nearer than this (m) is ever left out: it may throw a shadow into the picture, and the gain is small. */
const NEAR = 50;
/** directions of the horizon, and the distances it is read at: a step is the land's own cell near by, and grows */
const WAYS = 512, STEPS: number[] = [];
for (let d = 5; d < 640; d += Math.max(CELL, d * 0.04)) STEPS.push(d);
/** the land read this much lower than it stands (more the further off: a notch may lie between two directions), and a thing's top this much higher (m) */
const LOWER = 0.35, LOWER_BY = 0.008, HIGHER = 1;
/** a box's margin at a hole's edge (m): the wall of water leans and sways */
const SLACK = 4;

/**
 * The land's horizon round the lens: for a direction and a distance, the steepest slope to any land nearer than that.
 * A direction is read when first asked for in a frame (the lens of a phone held upright sees a tenth of them).
 */
export class Horizon {
  private readonly slope = new Float32Array(WAYS * STEPS.length);
  private readonly read = new Int32Array(WAYS);
  private turn = 0;
  private x = 0; private y = 0; private z = 0;
  private grid: Float32Array; private floor = -Infinity;
  on = false;

  constructor(private readonly land: Land) { this.grid = land.lower; }

  /** Once a frame, before anything is asked. */
  at(cam: At): void {
    if (cam.x === this.x && cam.y === this.y && cam.z === this.z) return;
    this.x = cam.x; this.y = cam.y; this.z = cam.z; this.turn++;
    const below = cam.y < CEIL;
    this.grid = below ? this.land.lower : this.land.upper;
    // (the upper land is not drawn where it lies under the ceiling: water, or the Trench's mouth)
    this.floor = below ? -Infinity : CEIL + 2;
    const h = this.height(cam.x, cam.z);
    this.on = cam.y > h + 0.3; // (a lens in the ground sees whatever the ground hides)
  }

  private height(x: number, z: number): number {
    const { n, origin } = this.land, g = this.grid;
    const fx = (x - origin) / CELL, fz = (z - origin) / CELL, ix = Math.floor(fx), iz = Math.floor(fz);
    if (ix < 0 || iz < 0 || ix >= n - 1 || iz >= n - 1) return -Infinity;
    // the lowest of the cell's corners is under the land however its triangles are cut; near the middle that is too shy, so blend
    const k = iz * n + ix, tx = fx - ix, tz = fz - iz, a = g[k], b = g[k + 1], c = g[k + n], d = g[k + n + 1];
    if (Math.min(a, b, c, d) < this.floor) return -Infinity;
    // both ways of cutting the cell, and the lower of them
    const p = tx > tz ? a + (b - a) * tx + (d - b) * tz : a + (d - c) * tx + (c - a) * tz;
    const q = tx + tz < 1 ? a + (b - a) * tx + (c - a) * tz : d + (c - d) * (1 - tx) + (b - d) * (1 - tz);
    return Math.min(p, q);
  }

  private look(way: number): void {
    this.read[way] = this.turn;
    const a = (way / WAYS) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), o = way * STEPS.length;
    let top = -Infinity;
    for (let i = 0; i < STEPS.length; i++) {
      const d = STEPS[i], h = this.height(this.x + c * d, this.z + s * d);
      if (h !== -Infinity) top = Math.max(top, (h - LOWER - this.y) / d - LOWER_BY);
      this.slope[o + i] = top;
    }
  }

  /** Is an upright drum (its middle, its radius, its top) wholly behind nearer land? */
  hides(cx: number, cz: number, r: number, top: number): boolean {
    if (!this.on) return false;
    const dx = cx - this.x, dz = cz - this.z, d = Math.hypot(dx, dz), near = d - r;
    if (near < NEAR) return false;
    const rise = top + HIGHER - this.y, slope = rise > 0 ? rise / near : rise / (d + r);
    let k = STEPS.length - 1;
    while (k > 0 && STEPS[k] > near) k--;
    const mid = (Math.atan2(dz, dx) / (Math.PI * 2)) * WAYS, half = (Math.asin(Math.min(1, r / d)) / (Math.PI * 2)) * WAYS;
    for (let i = Math.floor(mid - half - 0.5), end = Math.ceil(mid + half + 0.5); i <= end; i++) {
      const way = ((i % WAYS) + WAYS) % WAYS;
      if (this.read[way] !== this.turn) this.look(way);
      if (this.slope[way * STEPS.length + k] <= slope) return false;
    }
    return true;
  }
}

/**
 * Can any of a box be seen through a hole in a level sheet at height `y`, from its other side? At a distance `h` past
 * the sheet the hole shows a disc: its own, carried on along the line from the lens, and grown.
 */
export function throughHole(cam: At, y: number, hole: Hole, box: { min: At; max: At }): boolean {
  const below = cam.y < y;
  // (what stands up through the sheet, as the Trench's rim does, is on the lens's side of it too)
  if (below ? box.min.y < y - 1 : box.max.y > y + 1) return true;
  if (hole.shaft) {
    const x = Math.max(box.min.x - hole.x, 0, hole.x - box.max.x) / hole.r, z = Math.max(box.min.z - hole.z, 0, hole.z - box.max.z) / hole.shaft;
    return x * x + z * z <= 1;
  }
  const a = Math.max(0.5, Math.abs(y - cam.y));
  const h0 = Math.max(0, below ? box.min.y - y : y - box.max.y), h1 = Math.max(h0, below ? box.max.y - y : y - box.min.y);
  const dx = (hole.x - cam.x) / a, dz = (hole.z - cam.z) / a;
  /** from the disc's edge to the box at h (under 0: they meet) */
  const gap = (h: number): number => {
    const x = hole.x + dx * h, z = hole.z + dz * h;
    return Math.hypot(Math.max(box.min.x - x, 0, x - box.max.x), Math.max(box.min.z - z, 0, z - box.max.z)) - hole.r * (1 + h / a) - SLACK;
  };
  // (a distance to a box along a line, less a line: it has one low point)
  let lo = h0, hi = h1;
  if (gap(lo) <= 0 || gap(hi) <= 0) return true;
  for (let i = 0; i < 24; i++) {
    const p = lo + (hi - lo) / 3, q = hi - (hi - lo) / 3, gp = gap(p), gq = gap(q);
    if (gp <= 0 || gq <= 0) return true;
    if (gp < gq) hi = q; else lo = p;
  }
  return false;
}

export type Layer = 'upper' | 'lower' | 'roots';

/** The frame's own state, read by every guarded mesh as three.js asks whether it is in the frustum. */
export class Unseen {
  private readonly horizon: Horizon;
  private readonly cam: At = { x: 0, y: 0, z: 0 };
  private gates: readonly Gate[] = [];
  /** the shadow map is being drawn: what the lens cannot see may still throw a shadow */
  inShadow = false;
  /** off: everything in the frustum is drawn (A/B shots, tests) */
  on = true;

  constructor(land: Land) { this.horizon = new Horizon(land); }

  /** Before the frame is drawn. */
  frame(cam: At, gates: readonly Gate[]): void {
    this.cam.x = cam.x; this.cam.y = cam.y; this.cam.z = cam.z;
    this.horizon.at(cam);
    this.gates = gates;
  }

  hides(layer: Layer, box: { min: At; max: At }): boolean {
    if (!this.on) return false;
    // (nor does the other world throw a shadow into this one)
    if (this.inShadow) { for (const g of this.gates) if (g.layer === layer) return true; return false; }
    if (this.shut(layer, box)) return true;
    // (over the ceiling the land's grid does not know the Trench's mouth: the Deep is judged by the holes alone)
    if (layer !== 'upper' && this.cam.y >= CEIL) return false;
    const x = (box.min.x + box.max.x) / 2, z = (box.min.z + box.max.z) / 2;
    return this.horizon.hides(x, z, Math.hypot(box.max.x - x, box.max.z - z), box.max.y);
  }

  private readonly ball = { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 } };
  /** a plant of the Deep whose ball is smaller than this for each metre it is off is a few points on the glass: left out (0: never) */
  small = 0;
  /** Is one plant (a ball round it) too small to see, or out of sight of every hole? */
  hidesBall(layer: Layer, s: { center: At; radius: number }): boolean {
    if (!this.on) return false;
    const c = s.center, r = s.radius, { min, max } = this.ball;
    if (this.small > 0) { const dx = c.x - this.cam.x, dy = c.y - this.cam.y, dz = c.z - this.cam.z; if (r * r < this.small * this.small * (dx * dx + dy * dy + dz * dz)) return true; }
    min.x = c.x - r; min.y = c.y - r; min.z = c.z - r; max.x = c.x + r; max.y = c.y + r; max.z = c.z + r;
    return this.shut(layer, this.ball);
  }
  /** a sheet with no hole that shows it is in the way (loops, not closures: this is asked a thousand times a frame) */
  private shut(layer: Layer, box: { min: At; max: At }): boolean {
    for (const g of this.gates) {
      if (g.layer !== layer) continue;
      let seen = false;
      for (const h of g.holes) if (throughHole(this.cam, g.y, h, box)) { seen = true; break; }
      if (!seen) return true;
    }
    return false;
  }

  /** A still mesh whose vertices stand where they were built: left out of a frame that cannot see it. */
  guard(mesh: THREE.Mesh, layer: Layer, box: THREE.Box3): void {
    const inFrustum = mesh.intersectsFrustum.bind(mesh);
    mesh.intersectsFrustum = (f) => inFrustum(f) && !this.hides(layer, box);
  }
}

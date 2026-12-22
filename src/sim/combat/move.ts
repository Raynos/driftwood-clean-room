// Habitat movement: walkers on the two heightfields, swimmers inside the water volume, flyers in an altitude band.
// All functions are allocation-free.

import { CEIL, HALF } from '../../world/layout';
import type { World } from '../api';
import type { Enemy } from './enemy';
import { clamp, turnTo, yawOf } from './geom';

/** Deepest water (m) a land walker will wade into. */
export const WADE = 0.8;
/** The drowned walk on the water: how far their feet sink in it, and how deep the sea under them may be. */
const DROWNED_DIP = 0.25, DROWNED_OUT = 5;
/** Max walkable slope (rise / run): 45 degrees. */
export const MAX_SLOPE = 1.0;

/** Feet height for a walker at (x, z), or NaN if it may not stand there. */
export function walkHeight(w: World, e: Enemy, x: number, z: number, fromY: number): number {
  if (Math.abs(x) > HALF - 2 || Math.abs(z) > HALF - 2) return NaN;
  const y = w.groundAt(x, z, fromY);
  if (!Number.isFinite(y) || y > e.yMax) return NaN;
  if (e.habitat === 'land') {
    if (y < CEIL) return NaN;
    if (e.def.style === 'drift') return w.sea.level - y > DROWNED_OUT ? NaN : Math.max(y, w.sea.level - DROWNED_DIP);
    if (w.sea.level - y > WADE) return NaN;
  } else {
    if (y > CEIL - 3) return NaN;
    if (w.sea.inWater(x, y + 0.4, z)) return NaN;
  }
  return y;
}

/** Can a walker step from its position along (dx, dz) (unit) without a > 45 degree slope or water? */
function walkProbe(w: World, e: Enemy, dx: number, dz: number, look: number): boolean {
  const x = e.pos.x + dx * look, z = e.pos.z + dz * look;
  const y = walkHeight(w, e, x, z, e.pos.y);
  if (Number.isNaN(y)) return false;
  return Math.abs(y - e.pos.y) <= look * MAX_SLOPE + 0.12;
}

/** Air base height (ground or water below a flyer) and ceiling for deep flyers. */
export function airBase(w: World, e: Enemy, x: number, z: number): number {
  if (e.habitat === 'deepair') return w.terrain.lowerAt(x, z);
  const u = w.terrain.upperAt(x, z);
  let s = w.sea.surfaceAt(x, z);
  if (!Number.isFinite(s)) s = w.sea.level;
  return Math.max(u, s, w.groundAt(x, z, e.pos.y));
}

export function airCeil(w: World, e: Enemy, x: number, z: number): number {
  if (e.habitat !== 'deepair') return 400;
  const u = w.terrain.upperAt(x, z);
  return (u > -Infinity ? Math.min(w.terrain.rootAt(x, z), CEIL) : CEIL) - 1.2;
}

/** Water band for a swimmer's body centre at (x, z): writes [lo, hi] into out; false if too shallow/dry. */
export function swimBand(w: World, e: Enemy, x: number, z: number, out: Float64Array): boolean {
  if (Math.abs(x) > HALF - 2 || Math.abs(z) > HALF - 2) return false;
  const s = w.sea.surfaceAt(x, z);
  if (!Number.isFinite(s)) return false;
  const f = w.sea.floorAt(x, z);
  const r = Math.min(e.radius, 1.2);
  out[0] = f + r * 0.8;
  out[1] = s - r * 0.6;
  return out[1] - out[0] > 0.25;
}

const band = new Float64Array(2);
const TRY = [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2];
const TRY_C = TRY.map(Math.cos), TRY_S = TRY.map(Math.sin);

/**
 * Integrate e.vel toward e.dv and move, respecting the habitat.
 * `free` = attack movement (dash/leap) sets e.vel directly and skips acceleration.
 * Returns false if the body was blocked.
 */
export function moveEnemy(w: World, e: Enemy, dt: number, free = false): boolean {
  if (!free) {
    const k = Math.min(1, e.def.accel * dt / Math.max(0.5, Math.hypot(e.dv.x - e.vel.x, e.dv.y - e.vel.y, e.dv.z - e.vel.z)));
    e.vel.x += (e.dv.x - e.vel.x) * k;
    e.vel.y += (e.dv.y - e.vel.y) * k;
    e.vel.z += (e.dv.z - e.vel.z) * k;
  }
  const sp = Math.hypot(e.vel.x, e.vel.z);
  let ok = true;
  if (e.grounded) {
    e.vel.y = 0;
    if (sp > 1e-3) {
      const ux = e.vel.x / sp, uz = e.vel.z / sp;
      const look = Math.max(0.6, sp * dt);
      let moved = false;
      for (let i = 0; i < TRY.length; i++) {
        const c = TRY_C[i], s = TRY_S[i];
        const dx = ux * c + uz * s, dz = -ux * s + uz * c;
        if (!walkProbe(w, e, dx, dz, look)) continue;
        const scale = i === 0 ? 1 : 0.75;
        const nx = e.pos.x + dx * sp * scale * dt, nz = e.pos.z + dz * sp * scale * dt;
        const ny = walkHeight(w, e, nx, nz, e.pos.y);
        if (Number.isNaN(ny)) continue;
        e.pos.x = nx; e.pos.z = nz; e.pos.y = ny;
        if (i !== 0) { e.vel.x = dx * sp * scale; e.vel.z = dz * sp * scale; }
        moved = true;
        break;
      }
      if (!moved) { e.vel.x = 0; e.vel.z = 0; ok = false; }
    } else {
      const ny = e.def.style === 'drift' ? walkHeight(w, e, e.pos.x, e.pos.z, e.pos.y) : w.groundAt(e.pos.x, e.pos.z, e.pos.y);
      if (Number.isFinite(ny) && Math.abs(ny - e.pos.y) < 2) e.pos.y = ny;
    }
  } else if (e.swimmer) {
    let nx = e.pos.x + e.vel.x * dt, nz = e.pos.z + e.vel.z * dt;
    let ny = e.pos.y + e.vel.y * dt;
    if (!swimBand(w, e, nx, nz, band)) {
      // slide: try the axes separately
      if (swimBand(w, e, nx, e.pos.z, band)) nz = e.pos.z;
      else if (swimBand(w, e, e.pos.x, nz, band)) nx = e.pos.x;
      else { e.vel.x = 0; e.vel.z = 0; nx = e.pos.x; nz = e.pos.z; ok = false; if (!swimBand(w, e, nx, nz, band)) { band[0] = band[1] = e.pos.y; } }
    }
    if (ny < band[0]) { ny = band[0]; if (e.vel.y < 0) e.vel.y = 0; }
    if (ny > band[1]) { ny = band[1]; if (e.vel.y > 0) e.vel.y = 0; }
    e.pos.set(nx, ny, nz);
  } else {
    let nx = e.pos.x + e.vel.x * dt, nz = e.pos.z + e.vel.z * dt;
    if (Math.abs(nx) > HALF - 2 || Math.abs(nz) > HALF - 2) { nx = clamp(nx, 2 - HALF, HALF - 2); nz = clamp(nz, 2 - HALF, HALF - 2); ok = false; }
    let base = airBase(w, e, nx, nz);
    let ceil = airCeil(w, e, nx, nz);
    if (ceil - base < e.radius * 2 + 0.6 || (e.habitat === 'deepair' && w.sea.inWater(nx, e.pos.y, nz))) {
      nx = e.pos.x; nz = e.pos.z; e.vel.x = 0; e.vel.z = 0; ok = false;
      base = airBase(w, e, nx, nz); ceil = airCeil(w, e, nx, nz);
    }
    let ny = e.pos.y + e.vel.y * dt;
    const lo = base + Math.max(0.5, e.radius * 0.8);
    if (ny < lo) { ny = lo; if (e.vel.y < 0) e.vel.y = 0; }
    const hi = ceil - e.radius;
    if (ny > hi) { ny = Math.max(lo, hi); if (e.vel.y > 0) e.vel.y = 0; }
    e.pos.set(nx, ny, nz);
  }
  return ok;
}

/** Smoothly turn yaw toward the velocity (or a facing target if given) and set pitch for 3D movers. */
export function orient(e: Enemy, dt: number, faceX?: number, faceZ?: number): void {
  let ty: number | null = null;
  if (faceX !== undefined && faceZ !== undefined) {
    const dx = faceX - e.pos.x, dz = faceZ - e.pos.z;
    if (dx * dx + dz * dz > 1e-4) ty = yawOf(dx, dz);
  } else {
    const sp = Math.hypot(e.vel.x, e.vel.z);
    if (sp > 0.3) ty = yawOf(e.vel.x, e.vel.z);
  }
  if (ty !== null) e.yaw = turnTo(e.yaw, ty, e.def.turn * dt * (e.ai === 'windup' ? 1.5 : 1));
  if (!e.grounded) {
    const hs = Math.hypot(e.vel.x, e.vel.z);
    const tp = clamp(Math.atan2(e.vel.y, Math.max(hs, 0.5)), -0.9, 0.9);
    e.pitch += (tp - e.pitch) * Math.min(1, dt * 4);
  } else e.pitch = 0;
}

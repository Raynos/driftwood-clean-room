// Small allocation-free geometry helpers shared by the combat modules.
//
// Yaw convention (same as three.js rotation.y on a model facing +z):
//   forward = (sin(yaw), 0, cos(yaw)); yaw = atan2(dx, dz).
// Pitch: positive = nose up; forward3D = (sin(yaw)cos(pitch), sin(pitch), cos(yaw)cos(pitch)).

import type { TelegraphShape } from '../api';

export const TAU = Math.PI * 2;

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function wrap(a: number): number {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}

/** Rotate `cur` toward `target` by at most `maxStep` radians. */
export function turnTo(cur: number, target: number, maxStep: number): number {
  const d = wrap(target - cur);
  if (Math.abs(d) <= maxStep) return wrap(target);
  return wrap(cur + (d > 0 ? maxStep : -maxStep));
}

export const yawOf = (dx: number, dz: number) => Math.atan2(dx, dz);

/** Distance from a point to a vertical capsule (feet py, radius pr, height ph); negative inside. */
export function capsuleDist(x: number, y: number, z: number, px: number, py: number, pz: number, pr: number, ph: number): number {
  const y0 = py + pr, y1 = Math.max(y0, py + ph - pr);
  const cy = y < y0 ? y0 : y > y1 ? y1 : y;
  return Math.hypot(x - px, y - cy, z - pz) - pr;
}

/**
 * Does a telegraph shape overlap the player's capsule?
 * Ground mode (threeD = false): 2D test in xz, plus a vertical band [oy + ylo, oy + yhi] that the capsule must overlap.
 * 3D mode (swimmers, flyers): the shape is a volume around the origin oriented by yaw/pitch.
 */
export function shapeHits(
  s: TelegraphShape, ox: number, oy: number, oz: number, yaw: number, pitch: number, threeD: boolean, ylo: number, yhi: number,
  px: number, py: number, pz: number, pr: number, ph: number,
): boolean {
  let dx = px - ox, dz = pz - oz, dy = 0;
  let fx = Math.sin(yaw), fz = Math.cos(yaw), fy = 0;
  if (threeD) {
    const y0 = py + pr, y1 = Math.max(y0, py + ph - pr);
    dy = (oy < y0 ? y0 : oy > y1 ? y1 : oy) - oy;
    const cp = Math.cos(pitch);
    fx *= cp; fz *= cp; fy = Math.sin(pitch);
  } else {
    if (py > oy + yhi || py + ph < oy + ylo) return false;
  }
  const dist = Math.hypot(dx, dy, dz);
  switch (s.kind) {
    case 'circle':
      return dist <= s.r + pr;
    case 'cone': {
      if (dist > s.r + pr) return false;
      if (dist < pr + 0.4) return true;
      const half = Math.min(Math.PI, s.angle / 2 + Math.asin(Math.min(1, pr / dist)));
      return (fx * dx + fy * dy + fz * dz) / dist >= Math.cos(half);
    }
    case 'line': {
      const along = fx * dx + fy * dy + fz * dz;
      if (along < -pr || along > s.len + pr) return false;
      const lat = Math.sqrt(Math.max(0, dist * dist - along * along));
      return lat <= s.width / 2 + pr;
    }
    case 'ring':
      return false;
  }
}

/**
 * Closest approach between a ray (o + d*t, t in [0, maxT]) and a vertical segment (ax, ay0..ay1, az).
 * Returns t of the closest point on the ray, writing the squared distance into out[0]. Allocation-free.
 */
export function rayVsVertical(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxT: number, ax: number, ay0: number, ay1: number, az: number, out: Float64Array): number {
  // segment-segment closest points (ray as segment of length maxT)
  const ux = dx * maxT, uy = dy * maxT, uz = dz * maxT;
  const vy = ay1 - ay0;
  const wx = ox - ax, wy = oy - ay0, wz = oz - az;
  if (vy * vy < 1e-9) {
    // degenerate segment (a point): closest point on the ray
    const a0 = ux * ux + uy * uy + uz * uz || 1;
    const s = clamp(-(ux * wx + uy * wy + uz * wz) / a0, 0, 1);
    const px = wx + s * ux, py = wy + s * uy, pz = wz + s * uz;
    out[0] = px * px + py * py + pz * pz;
    return s * maxT;
  }
  const a = ux * ux + uy * uy + uz * uz;
  const b = uy * vy;
  const c = vy * vy;
  const d = ux * wx + uy * wy + uz * wz;
  const e = vy * wy;
  const D = a * c - b * b;
  let sN: number, sD = D, tN: number, tD = D;
  if (D < 1e-9) { sN = 0; sD = 1; tN = e; tD = c > 1e-9 ? c : 1; }
  else {
    sN = b * e - c * d;
    tN = a * e - b * d;
    if (sN < 0) { sN = 0; tN = e; tD = c > 1e-9 ? c : 1; }
    else if (sN > sD) { sN = sD; tN = e + b; tD = c > 1e-9 ? c : 1; }
  }
  if (tN < 0) {
    tN = 0;
    if (-d < 0) sN = 0; else if (-d > a) sN = sD; else { sN = -d; sD = a; }
  } else if (tN > tD) {
    tN = tD;
    if (-d + b < 0) sN = 0; else if (-d + b > a) sN = sD; else { sN = -d + b; sD = a; }
  }
  const sc = Math.abs(sN) < 1e-9 ? 0 : sN / sD;
  const tc = Math.abs(tN) < 1e-9 ? 0 : tN / tD;
  const px = wx + sc * ux, py = wy + sc * uy - tc * vy, pz = wz + sc * uz;
  out[0] = px * px + py * py + pz * pz;
  return sc * maxT;
}

/** Ray vs sphere: entry t or -1. */
export function rayVsSphere(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxT: number, cx: number, cy: number, cz: number, r: number): number {
  const lx = cx - ox, ly = cy - oy, lz = cz - oz;
  const tca = lx * dx + ly * dy + lz * dz;
  const d2 = lx * lx + ly * ly + lz * lz - tca * tca;
  if (d2 > r * r) return -1;
  const thc = Math.sqrt(r * r - d2);
  let t = tca - thc;
  if (t < 0) t = tca + thc;
  if (t < 0 || t > maxT) return -1;
  return Math.max(0, tca - thc);
}

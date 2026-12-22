// What stands on the land V3 added, in rough grey: the shapes, the ways and the colliders are meant to last, the
// surfaces are not (the `look` lane finishes them). One Site an island, written in chart coordinates like the rest
// (render/sitesSurface.ts). Each new piece of land has a landmark, a reason to go and more than one way in.

import * as THREE from 'three';
import { T } from './geo';
import { glowc } from './models/flora';
import { Site, WOOD, STONE } from './models/kit';
import { house } from './sitesSurface';

const glow = (c: number) => glowc(c, 1.1);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export type G = (x: number, z: number) => number;
const face = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
const UP = V(0, 1, 0), ONE = V(1, 1, 1);

/** a frame whose +y runs from `a` to `c` */
const along = (a: THREE.Vector3, c: THREE.Vector3) => new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(UP, c.clone().sub(a).normalize()), ONE);

/** A trunk or a limb along `pts`, thinning from r0 to r1; solid enough to stand on. */
function trunk(s: Site, pts: THREE.Vector3[], r0: number, r1: number, color: number, seg = 9, solid = true): void {
  s.b.tube(pts, r0, r1, seg, color, { jitter: 0.08 });
  if (!solid) return;
  for (let i = 0; i < pts.length - 1; i++) {
    const r = r0 + ((r1 - r0) * (i + 0.5)) / (pts.length - 1);
    s.solidCyl(r * 0.96, pts[i].distanceTo(pts[i + 1]) + 0.1, along(pts[i], pts[i + 1]), 8);
  }
}

/** A natural arch from `a` to `c` (its walked top): `w` wide, `mid` thick at the crown and `end` at the springs. */
function rockArch(s: Site, a: THREE.Vector3, c: THREE.Vector3, w: number, hump: number, mid: number, end: number, color: number): void {
  const n = 8, yaw = Math.atan2(c.x - a.x, c.z - a.z);
  const top = (t: number) => a.clone().lerp(c, t).add(V(0, Math.sin(t * Math.PI) * hump, 0));
  for (let i = 0; i < n; i++) {
    const p = top(i / n), q = top((i + 1) / n), t = (i + 0.5) / n, thick = mid + (end - mid) * Math.pow(Math.abs(2 * t - 1), 1.7);
    const run = Math.hypot(q.x - p.x, q.z - p.z), pitch = -Math.atan2(q.y - p.y, run), wide = w * (1 + 0.25 * Math.pow(Math.abs(2 * t - 1), 2));
    const m = T((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2, 0, yaw, 0).multiply(T(0, 0, 0, pitch, 0, 0)).multiply(T(0, -thick / 2, 0));
    s.box(wide, thick, p.distanceTo(q) + 0.12, color, m, 0.05);
    // a rougher belly under the walked slab, narrower: no collider, nobody stands there
    s.b.box(wide * 0.7, thick * 0.5, p.distanceTo(q) + 0.1, color, m.clone().multiply(T(0, -thick * 0.62, 0, 0, 0, 0.12 * (i % 2 ? 1 : -1))), { jitter: 0.12 });
  }
}

/** A ring of flat stones to sit round, and a cold fire: somewhere somebody has been. */
function coldFire(s: Site, x: number, y: number, z: number): void {
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; s.b.ico(0.2, 0, STONE.dark, T(x + Math.sin(a) * 0.55, y + 0.05, z + Math.cos(a) * 0.55), { jitter: 0.1 }); }
  s.b.cyl(0.09, 0.11, 0.9, 5, WOOD.dark, T(x - 0.3, y + 0.1, z - 0.2, 1.4, 0.7, 0));
}

// ---------------------------------------------------------------- Driftwood: Nest Head, the arm, the green
export const NEST = { x: -62, z: 21, y: 12.6 };
export function driftwoodNorth(g: G): Site {
  const s = new Site('driftwood-north', 191);
  // the arch from the head's brow to the stack: walked over, sailed under
  rockArch(s, V(-69.3, g(-69.3, 39.4) + 0.04, 39.4), V(-62.9, g(-62.9, 23) + 0.04, 23), 2.9, 0.5, 1.5, 4.2, STONE.a);
  // the gulls' nest on the stack: a ring of wreck timbers, open toward the arch, round a dead mast
  const N = NEST, gap = face(N.x, N.z, -68, 36);
  for (let i = 0; i < 15; i++) {
    const a = gap + 0.55 + (i / 14) * (6.283 - 1.1), r = 2.35;
    for (const k of [0, 1]) s.b.cyl(0.11, 0.17, 1.6, 5, k ? WOOD.pale : WOOD.drift, T(N.x + Math.sin(a) * (r + 0.1 * k), g(N.x + Math.sin(a) * r, N.z + Math.cos(a) * r) + 0.4 + 0.32 * k, N.z + Math.cos(a) * r, 1.45, a + 1.1 + 0.5 * k, 0));
  }
  s.post(9, 0.2, T(N.x - 0.6, g(N.x - 0.6, N.z - 1.6) - 0.3, N.z - 1.6, 0.06, 0, 0.05), WOOD.drift, true);
  s.beam(V(N.x - 2.9, N.y + 6.0, N.z - 1.5), V(N.x + 1.5, N.y + 6.5, N.z - 1.2), 0.1, WOOD.drift);
  s.b.quad(V(N.x - 2.6, N.y + 6.0, N.z - 1.45), V(N.x - 0.9, N.y + 6.15, N.z - 1.4), V(N.x - 1.0, N.y + 4.2, N.z - 1.1), V(N.x - 2.3, N.y + 3.6, N.z - 1.0), 0xf0e4c8, true);
  // the Great Driftwood: the tree the island is named for, thrown up on the arm. Its trunk is a ramp to the root plate
  const y0 = g(-40, 74.5), root = V(-36.6, y0 + 4.2, 60.2), D = 0xcbb89c;
  const line = [V(-42.2, g(-42.2, 80) - 1.25, 80), V(-39.8, y0 + 0.4, 72.6), V(-38.2, y0 + 1.7, 67.6), V(-37.0, y0 + 2.9, 62.4), root];
  trunk(s, line, 0.95, 1.5, D);
  for (let i = 0; i < line.length - 1; i++) { // a flat way along the top of the round trunk
    const p = line[i], q = line[i + 1], r = 0.95 + (0.55 * (i + 0.5)) / 4, L = p.distanceTo(q), pitch = -Math.atan2(q.y - p.y, Math.hypot(q.x - p.x, q.z - p.z));
    s.box(1.5, 0.3, L + 0.15, 0xd8c8ae, T((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2, 0, Math.atan2(q.x - p.x, q.z - p.z), 0).multiply(T(0, 0, 0, pitch, 0, 0)).multiply(T(0, r * 0.98 - 0.1, 0)), 0.05);
  }
  // the root plate stands on its own legs: a walk-through under it on the sand
  for (const [dx, dz, bend] of [[-3.4, -1.6, 0.6], [3.2, -1.9, -0.5], [-1.7, -3.9, 0.3], [2.1, 2.7, -0.4]] as const) {
    const fx = root.x + dx, fz = root.z + dz, fy = g(fx, fz) - 0.5;
    trunk(s, [V(fx, fy, fz), V(root.x + dx * 0.95 + bend, (fy + root.y) / 2 + 0.6, root.z + dz * 0.8), V(root.x + dx * 0.25, root.y - 0.1, root.z + dz * 0.2)], 0.3, 0.55, D, 6);
  }
  for (const [a, up, L] of [[0.3, 3.9, 2.8], [1.4, 3.2, 3.4], [2.5, 4.6, 2.3], [3.6, 3.6, 3.0], [4.8, 2.8, 3.5], [5.7, 4.3, 2.6]] as const)
    s.b.tube([root.clone(), V(root.x + Math.sin(a) * L * 0.7, root.y + up * 0.45, root.z + Math.cos(a) * L * 0.4), V(root.x + Math.sin(a + 0.25) * L, root.y + up, root.z + Math.cos(a + 0.25) * L * 0.6)], 0.42, 0.08, 5, D, { jitter: 0.08 });
  s.solidCyl(1.7, 1.2, T(root.x, root.y + 0.35, root.z), 8); s.b.cyl(1.7, 1.9, 1.3, 9, 0xd8c8ae, T(root.x, root.y + 0.25, root.z), { jitter: 0.08 });
  // the green: a longboat turned over on trestles, a dry place to sit
  const bx = -52.5, bz = 90.5, by = g(bx, bz);
  s.b.lathe([[0.05, 0], [0.9, 0.5], [1.35, 1.6], [1.45, 3.1], [1.25, 4.6], [0.95, 5.6]], 9, WOOD.red, T(bx, by + 1.75, bz - 2.8, Math.PI / 2, 0, 0, 1, 1, 0.75), { jitter: 0.06 });
  for (const [dx, dz] of [[-1.1, -1.4], [1.1, -1.4], [-1.1, 1.7], [1.1, 1.7]] as const) s.post(1.9, 0.09, T(bx + dx, by - 0.1, bz + dz), WOOD.drift, true);
  for (const dz of [-1.4, 1.7]) s.beam(V(bx - 1.3, by + 1.75, bz + dz), V(bx + 1.3, by + 1.75, bz + dz), 0.08, WOOD.drift);
  s.crate(0.7, T(bx - 0.5, by, bz - 0.9, 0, 0.4, 0)).lanternPost(T(bx + 2.2, by, bz + 2.4, 0, 1, 0), 2.2);
  coldFire(s, bx + 0.2, by, bz + 3.4);
  return s;
}

// ---------------------------------------------------------------- Lighthouse Rock: the Strand and the old light
/** A ramp winding up inside a round wall: flat-topped segments from `a0` round by `turn`, climbing `rise`. */
function windingRamp(s: Site, x: number, y: number, z: number, r: number, w: number, a0: number, turn: number, rise: number, color: number): void {
  const n = Math.ceil(Math.abs(turn) / 0.42), da = turn / n, L = Math.abs(2 * r * Math.sin(da / 2));
  for (let i = 0; i < n; i++) {
    const a = a0 + da * (i + 0.5), dir = a + (Math.PI / 2) * Math.sign(turn), h = rise / n;
    // (each slab overlaps the next at the outer edge, so no wedge opens between them)
    s.box(w, 0.3, L * (1 + w / (2 * r)) + 0.1, color, T(x + Math.sin(a) * r, y + h * (i + 0.5) - 0.15, z + Math.cos(a) * r, 0, dir, 0).multiply(T(0, 0, 0, -Math.atan2(h, L), 0, 0)), 0.04);
  }
}

export function lighthouseLow(g: G): Site {
  const s = new Site('lighthouse-low', 193);
  // the ribs of a lost ship, an aisle from the sea to the sand: what the ghost tide walks up through
  for (let i = 0; i < 6; i++) {
    const x = -169 + i * 3.5, zc = -100.5 - i * 0.35, h = [3.6, 5.4, 6.4, 6.6, 5.6, 3.2][i];
    for (const k of [1, -1]) {
      if (i === 5 && k === 1) continue; // one has fallen: it lies beside the aisle
      const z0 = zc + k * 3.4, y0 = g(x, z0) - 0.8;
      const p = [V(x, y0, z0), V(x + 0.15, y0 + h * 0.45 + 0.8, z0 + k * 0.75), V(x + 0.3, y0 + h * 0.8 + 0.8, z0 + k * 0.1), V(x + 0.4, y0 + h + 0.8, z0 - k * 1.3)];
      s.b.tube(p, 0.34, 0.15, 6, i % 2 ? WOOD.drift : WOOD.pale, { jitter: 0.08 });
      s.solidCyl(0.34, h * 0.5 + 0.8, along(p[0], p[1]), 6);
    }
  }
  s.b.tube([V(-149, g(-149, -95) + 0.15, -95), V(-151.5, g(-151.5, -94) + 0.5, -94), V(-154, g(-154, -94.5) + 0.2, -94.5)], 0.32, 0.14, 6, WOOD.drift, { jitter: 0.08 });
  // her stem still stands at the head of the aisle, and a lantern is hung on it
  { const x = -147.4, z = -102.4, y = g(x, z); trunk(s, [V(x, y - 0.6, z), V(x + 0.5, y + 2.6, z), V(x - 0.3, y + 5.4, z)], 0.42, 0.24, WOOD.dark, 7); s.light(x - 0.8, y + 4.0, z, 0x9fe8ff, 8); s.b.ico(0.2, 0, 0xbff4ff, T(x - 0.8, y + 4.0, z)).cyl(0.02, 0.02, 0.9, 3, WOOD.rope, T(x - 0.8, y + 4.1, z)); }
  // the old light: a round tower broken off at a third of its height, open to the sky, a ramp up inside to what is left of its floor
  const x = -131, z = -171, y = 5, R = 4, n = 14, door = 0; // (the door looks south, at the lamp that replaced it)
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283, off = Math.abs(Math.atan2(Math.sin(a - door), Math.cos(a - door)));
    const h = 6.4 + 1.8 * Math.cos(a - Math.PI) + 0.7 * ((i * 7) % 3 - 1);
    const m = (cy: number) => T(x + Math.sin(a) * R, cy, z + Math.cos(a) * R, 0, a, 0), W = 2 * R * Math.sin(Math.PI / n) + 0.32;
    if (off < 0.2) { s.box(W, h - 2.9, 0.75, STONE.white, m(y + 2.9 + (h - 2.9) / 2), 0.06); continue; }
    s.box(W, h + 0.6, 0.75, i % 2 ? STONE.white : STONE.a, m(y + h / 2 - 0.3), 0.06);
  }
  windingRamp(s, x, y, z, 2.75, 1.5, 0.75, 4.1, 4.4, STONE.b);
  s.box(2.6, 0.3, 2.7, STONE.b, T(x + Math.sin(5.42) * 2.6, y + 4.27, z + Math.cos(5.42) * 2.6, 0, 5.42 + Math.PI / 2, 0), 0.05); // the last of the lamp floor
  for (const [dx, dz, k] of [[5.6, 2.4, 1.1], [6.2, -0.4, 0.8], [-5.4, 3.6, 0.9], [4.9, 4.6, 0.6]] as const) s.b.box(1.5 * k, 0.9 * k, 0.8 * k, STONE.white, T(x + dx, g(x + dx, z + dz) + 0.2, z + dz, 0.3 * k, dx, 0.2), { jitter: 0.08 });
  s.lanternPost(T(x + 2.2, y, z + 5.2, 0, 0.6, 0), 2.4);
  // a jetty on the lee side
  s.dock(11, 2.2, T(-126.2, 1.9, -165.5, 0, Math.PI / 2, 0), 6);
  s.stairs(2.2, 2.55, 3.5, T(-121.7, 1.9, -165.5, 0, -Math.PI / 2, 0), WOOD.b); // up the bank it runs into
  s.lanternPost(T(-115.8, 1.9, -164.7), 2.1);
  s.anchor('oldLightDock', -115.6, 1.9, -165.5);
  return s;
}

// ---------------------------------------------------------------- the Shoals: the Hand
/** where the palm is: its middle, and the height of its walked floor */
export const HAND = { x: -69, z: -52, y: 7 };
/**
 * A stone hand as big as a house, held up out of the sand, palm to the sky. The forearm is a ramp out of the plain
 * (its elbow is under water at high tide), a broken slab leans up from the islet on the other side, and the palm is
 * a floor among the fingers.
 */
export function shoalsHand(g: G): Site {
  const s = new Site('shoals-hand', 195);
  const H = HAND, C = STONE.white, D = STONE.a;
  // the forearm, elbow in the plain, wrist under the palm
  const elbow = V(-60.5, -4.4, -33), wrist = V(-68.2, H.y - 1.4, -49.9), n = 4; // (its last edge runs in under the palm's)
  for (let i = 0; i < n; i++) {
    const p = elbow.clone().lerp(wrist, i / n), q = elbow.clone().lerp(wrist, (i + 1) / n), w = 4.4 - i * 0.35, L = p.distanceTo(q);
    const m = T((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2, 0, Math.atan2(q.x - p.x, q.z - p.z), 0).multiply(T(0, 0, 0, -Math.atan2(q.y - p.y, Math.hypot(q.x - p.x, q.z - p.z)), 0, 0));
    s.box(w, 3.2, L + 0.15, i % 2 ? C : D, m, 0.05);
    for (const k of [1, -1]) s.b.box(0.9, 2.2, L + 0.1, i % 2 ? D : C, m.clone().multiply(T(k * (w / 2 + 0.2), -0.2, 0, 0, 0, 0.35 * k)), { jitter: 0.08 }); // (rounds the arm off)
    if (i === n - 1) s.b.box(w + 1.0, 3.5, 0.9, 0x3f9a9a, m.clone().multiply(T(0, 0.02, -0.4)), { jitter: 0.04 }); // a bracelet
  }
  // the palm and its heel
  s.box(7.2, 1.7, 6.6, C, T(H.x, H.y - 0.85, H.z), 0.04);
  s.b.box(6.2, 2.0, 5.4, D, T(H.x, H.y - 2.3, H.z + 0.4), { jitter: 0.1 }).box(4.4, 1.8, 3.8, D, T(H.x + 0.5, H.y - 3.9, H.z + 1.6), { jitter: 0.1 });
  // four fingers stand up from the far edge and curl over; the thumb from the east side
  for (const [dx, h, lean, w] of [[-2.75, 4.0, 0.16, 1.45], [-0.95, 5.0, 0.12, 1.55], [0.9, 4.7, 0.15, 1.5], [2.7, 3.6, 0.2, 1.3]] as const) {
    let p = V(H.x + dx, H.y - 0.7, H.z - 3.0), a = -0.32;
    for (let k = 0; k < 3; k++) {
      const L = h * [0.42, 0.33, 0.25][k], q = p.clone().add(V(dx * 0.02, Math.cos(a) * L, Math.sin(a) * L));
      s.box(w * (1 - k * 0.1), L + 0.25, w * (0.98 - k * 0.12), k % 2 ? D : C, T((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2, a, 0, -dx * 0.02), 0.06);
      p = q; a += lean + 0.34;
    }
  }
  {
    let p = V(H.x + 3.5, H.y - 0.8, H.z + 0.9), a = -0.75;
    for (const L of [2.6, 2.0]) {
      const q = p.clone().add(V(-Math.sin(a) * L, Math.cos(a) * L, -0.25 * L));
      s.box(1.5, L + 0.2, 1.4, L > 2.3 ? C : D, T((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2, 0.1, 0, a), 0.06);
      p = q; a += 0.62;
    }
  }
  // the other way up: a slab off some older wall, leaning from the islet to the palm's west side
  {
    const a = V(-80.4, g(-80.4, -49.9) - 0.2, -49.9), c = V(H.x - 3.3, H.y + 0.02, H.z - 0.2), L = a.distanceTo(c), run = Math.hypot(c.x - a.x, c.z - a.z);
    s.box(2.6, 0.7, L, D, T((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2, 0, Math.atan2(c.x - a.x, c.z - a.z), 0).multiply(T(0, 0, 0, -Math.atan2(c.y - a.y, run), 0, 0)).multiply(T(0, -0.35, 0)), 0.05);
    s.b.box(1.6, 3.2, 1.4, C, T(-76, g(-76, -51.2) + 0.7, -51.2, 0.1, 0.4, 0.06), { jitter: 0.1 });
  }
  // steps cut up the Gull Table, and a flag on it
  {
    const top = g(-88, -38);
    s.stairsDown(1.5, -85.4, top - 0.1, -38, -Math.PI / 2, 0.62, g, STONE.b);
    s.post(2.6, 0.1, T(-88.8, top - 0.2, -39), WOOD.drift, true);
    s.b.quad(V(-88.8, top + 2.3, -39), V(-88.8, top + 1.6, -39), V(-87.4, top + 1.8, -39.4), V(-87.4, top + 2.2, -39.4), 0xe8483a, true);
  }
  // smaller things of the same stone, out where only low tide shows them: a finger, a broken bowl
  s.box(1.3, 1.2, 4.2, C, T(-76, g(-76, -33) + 0.35, -33, 0.12, 0.9, 0.1), 0.07);
  s.box(1.2, 1.1, 1.6, D, T(-73.6, g(-73.6, -30.6) + 0.3, -30.6, 0.3, 1.5, 0.1), 0.07);
  for (let i = 0; i < 7; i++) {
    const a = 0.4 + i * 0.62, x = -56 + Math.sin(a) * 2.6, z = -50 + Math.cos(a) * 2.6;
    s.box(1.7, 1.0 + 0.3 * (i % 3), 0.5, i % 2 ? C : D, T(x, g(x, z) + 0.3, z, 0.25, a, 0), 0.07);
  }
  return s;
}

// ---------------------------------------------------------------- Mossback: the sunken glade and the Old Fig
/**
 * A fig as old as the ruins, standing in a hole in the jungle. A stair of fungus shelves winds one and three quarter
 * times round its trunk from the glade's floor to a deck in its crown. A root bridges the hole from the ruins and meets
 * the stair on its first turn; a rope bridge joins the deck to the ledge that winds up the west peak.
 */
export function oldFig(g: G): Site {
  const s = new Site('old-fig', 197);
  const x = -1, z = 231, y = 8.5, R = 3.5, turn = Math.PI * 3.5, rise = 16.8, BARK = WOOD.dark, MOSS = 0x5a9a4a, LEAF = [0x4f9a3f, 0x63ad48, 0x3f8a44];
  // the trunk, and what it stands on
  trunk(s, [V(x, y - 1, z), V(x + 0.3, y + 8, z - 0.2), V(x - 0.2, y + 17, z + 0.2), V(x + 0.5, y + 25, z)], 2.45, 1.3, BARK, 9);
  for (let i = 0; i < 7; i++) {
    const a = 0.75 + i * 0.86, e = 5.4 + (i % 3) * 0.5, px = x + Math.sin(a) * e, pz = z + Math.cos(a) * e;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.7) continue; // (the stair's foot is clear)
    s.b.tube([V(x + Math.sin(a) * 1.9, y + 2.6, z + Math.cos(a) * 1.9), V(x + Math.sin(a) * 2.9, y + 0.9, z + Math.cos(a) * 2.9), V(px, g(px, pz) - 0.1, pz)], 0.62, 0.22, 6, BARK, { jitter: 0.08 });
  }
  // the stair
  windingRamp(s, x, y, z, R, 1.6, 0, turn, rise, WOOD.b);
  for (let i = 0; i < 26; i++) { const k = (i + 0.5) / 26, a = k * turn; s.b.cyl(0.95, 0.5, 0.34, 7, i % 2 ? 0xd98a4a : 0xe8b06a, T(x + Math.sin(a) * (R - 0.2), y + rise * k - 0.42, z + Math.cos(a) * (R - 0.2)), { jitter: 0.07 }); }
  // the deck at its head, with a rail of twigs on the outer side and a lamp
  const dy = y + rise;
  s.box(3.4, 0.3, 3.8, WOOD.a, T(x - 4.1, dy - 0.15, z + 1.7), 0.04);
  s.b.tube([V(x - 2.0, dy - 3.2, z + 0.4), V(x - 4.0, dy - 0.3, z + 1.8)], 0.3, 0.2, 5, BARK).tube([V(x - 2.0, dy - 3.4, z), V(x - 5.0, dy - 0.3, z + 3.2)], 0.3, 0.2, 5, BARK);
  s.lanternPost(T(x - 2.8, dy, z + 3.3, 0, 2.4, 0), 2.1);
  // the root over the hole, from the ruins' terrace to the stair's first turn
  const a = V(-1.2, g(-1.2, 220.8) + 0.1, 221.9), c = V(x, y + rise * (Math.PI / turn) + 0.1, z - R - 0.55), L = a.distanceTo(c), fall = Math.atan2(a.y - c.y, c.z - a.z);
  s.box(1.9, 0.55, L, BARK, T((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2, 0, Math.atan2(c.x - a.x, c.z - a.z), 0).multiply(T(0, 0, 0, fall, 0, 0)).multiply(T(0, -0.275, 0)), 0.05);
  s.box(1.9, 0.4, 1.4, BARK, T(a.x, a.y - 0.2, a.z - 0.65), 0.04); // (it lies over the lip, so nobody steps down to it)
  for (const k of [1, -1]) s.b.tube([V(a.x + k * 1.1, a.y - 0.6, a.z - 0.6), V((a.x + c.x) / 2 + k * 1.05, (a.y + c.y) / 2 - 0.25, (a.z + c.z) / 2), V(c.x + k * 0.9, c.y - 0.5, c.z + 0.2)], 0.34, 0.26, 6, k > 0 ? BARK : MOSS, { jitter: 0.08 });
  // the rope bridge to the ledge
  {
    const ly = g(-11.4, 227.7) + 0.1, yaw = Math.atan2(3.9, 3.4);
    s.box(1.9, 0.4, 1.7, WOOD.b, T(-11, ly - 0.2, 228, 0, yaw, 0), 0.04);
    s.ropeBridge(V(x - 5.5, dy, z + 0.9), V(-10.4, ly, 228.5), 1.8, 0.2);
  }
  // the crown: great flat clouds of leaf, kept over the head of whoever stands on the deck
  for (const [dx, h, dz, r] of [[0, 27, 0, 5.4], [5.2, 24.4, 2.4, 4.2], [-5.0, 26.6, -3.6, 4.0], [2.6, 25.2, -5.6, 3.8], [-3.4, 26.4, 5.2, 3.9], [6.0, 26.4, -2.4, 3.4]] as const) {
    s.b.ico(r, 1, LEAF[Math.round(r * 10) % 3], T(x + dx, y + h, z + dz, 0, dx, 0, 1, 0.5, 1), { jitter: 0.07, wobble: 0.16 });
    if (dx || dz) s.b.tube([V(x + 0.2, y + 20, z), V(x + dx * 0.6, y + 22.6, z + dz * 0.6), V(x + dx, y + h - 0.8, z + dz)], 0.6, 0.25, 5, BARK);
  }
  // vines hang from it to the glade
  for (let i = 0; i < 9; i++) { const v = 0.5 + i * 0.69, vx = x + Math.sin(v) * 6, vz = z + Math.cos(v) * 6; s.rope(V(vx, y + 24, vz), V(vx + 0.2, y + 11 + (i % 3) * 2.5, vz), 0, 0.06, MOSS); }
  // on the floor: something the ruins' people left, still lit
  s.crystalLamp(T(x + 4.6, y, z + 2.6), 0x9aff8a, 0.8); s.crystalLamp(T(x - 4.8, y, z - 2.8), 0x9aff8a, 0.8);
  return s;
}

// ---------------------------------------------------------------- Port Barnacle: Tarpot Lane and the Careenage
/**
 * The side of Port that visitors are not shown. Tarpot Lane leaves the plaza under a room built across it, bends along
 * the west terrace between tall houses and goes down a stair to the Careenage, where boats are hauled out and scraped:
 * a dredged basin behind a mole with a light at its end, and a ship's hull turned keel up for a boathouse.
 */
export function portBack(g: G): Site {
  const s = new Site('port-back', 199);
  // the lane's houses: [x, z, the way the door looks, width, roof]
  for (const [x, z, yaw, w, roof] of [
    [-22.2, -225.8, 0.2, 4.4, 0xd98a4a], [-27.2, -224.2, 0.42, 4.2, 0x3f9a9a], [-33.8, -219.6, 1.15, 4.4, 0xc9545a], [-34.9, -213.4, Math.PI / 2, 4.2, 0x4a7ad8],
    [-20.6, -216.4, Math.PI + 0.12, 4.4, 0xe8a84a], [-25.6, -213.2, -Math.PI / 2 - 0.1, 4.4, 0x7a8ad0],
  ] as const) house(s, x, g(x, z) - 0.1, z, yaw, w, 3.8, roof, true);
  // the room over the lane's mouth
  {
    const x = -17.4, z = -222, y = g(x, z);
    for (const e of [1, -1]) s.box(2.6, 4.4, 0.8, STONE.b, T(x, y + 1.6, z + e * 2.7), 0.06);
    s.box(3.0, 2.5, 6.4, 0xf0e4cc, T(x, y + 4.95, z), 0.04);
    s.b.box(3.2, 0.24, 6.6, WOOD.dark, T(x, y + 3.75, z)).box(0.1, 0.8, 0.8, glow(0xffd88a), T(x + 1.52, y + 5, z + 1.2)).box(0.1, 0.8, 0.8, glow(0xffd88a), T(x + 1.52, y + 5, z - 1.2)).box(0.1, 0.8, 0.8, glow(0xffd88a), T(x - 1.52, y + 5, z));
    for (const e of [1, -1]) s.box(2.1, 0.22, 7.0, 0xc9545a, T(x + e * 0.85, y + 6.85, z, 0, 0, -e * 0.62), 0.05);
    s.light(x, y + 3.2, z, 0xffd88a, 7);
  }
  for (const [x, z, r] of [[-23.4, -218.4, 1], [-28.4, -211.4, 2], [-32.4, -210.4, 0]] as const) s.lanternPost(T(x, g(x, z), z, 0, r, 0), 2.3);
  // washing between the houses
  for (const [a, c] of [[V(-23.0, 12.6, -224.0), V(-21.6, 12.4, -218.4)], [V(-31.8, 12.2, -218.6), V(-27.6, 12.0, -215.0)], [V(-32.9, 12.0, -213.0), V(-27.6, 12.2, -212.4)]] as const) {
    s.rope(a, c, 0.4, 0.025);
    for (let i = 1; i < 5; i++) { const p = a.clone().lerp(c, i / 5); s.b.box(0.62, 0.8, 0.04, [0xfff4e4, 0x7fd0e8, 0xe88a6a, 0xffd86a][i - 1], T(p.x, p.y - 0.75, p.z, 0, Math.atan2(c.x - a.x, c.z - a.z) + Math.PI / 2, 0), { jitter: 0.05 }); }
  }
  s.barrel(T(-23.6, g(-23.6, -222.9), -222.9)).barrel(T(-28.0, g(-28.0, -209.9), -209.9)).crate(0.9, T(-32.6, g(-32.6, -216.4), -216.4, 0, 0.4, 0));
  // ---- the Careenage: two jetties, a mole and its light
  s.dock(10, 2.2, T(-33.2, 1.9, -191.4), 8).dock(7, 1.8, T(-27.6, 1.9, -191.6), 8);
  s.lanternPost(T(-32.3, 1.9, -181.9), 2.2).anchor('careenage', -33.2, 1.9, -182.2);
  const mole = [V(-22.4, 1.55, -193.2), V(-21.6, 2.3, -188.6), V(-21.4, 2.3, -181.0), V(-23.4, 2.3, -175.4), V(-28.4, 2.3, -172.6)];
  for (let i = 0; i < mole.length - 1; i++) {
    const a = mole[i], c = mole[i + 1], flat = Math.hypot(c.x - a.x, c.z - a.z);
    s.box(2.8, 5, flat + 0.9, i % 2 ? STONE.a : STONE.b, T((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2, 0, Math.atan2(c.x - a.x, c.z - a.z), 0).multiply(T(0, 0, 0, -Math.atan2(c.y - a.y, flat), 0, 0)).multiply(T(0, -2.5, 0)), 0.04);
  }
  {
    const x = -29.9, z = -172.2;
    s.box(4.2, 6, 4.2, STONE.b, T(x, -0.7, z, 0, 0.5, 0), 0.05);
    s.tower(1.15, 5.6, T(x - 0.5, 2.3, z + 0.4), STONE.white, null, 9);
    s.b.cyl(1.32, 1.32, 1.1, 9, 0xe8483a, T(x - 0.5, 4.2, z + 0.4)).cyl(0.75, 0.75, 1.1, 8, glow(0xffe07a), T(x - 0.5, 7.9, z + 0.4)).cone(1.25, 1.1, 9, 0xe8483a, T(x - 0.5, 9.0, z + 0.4));
    s.light(x - 0.5, 8.4, z + 0.4, 0xffe07a, 22, true);
  }
  // a boat on the hard, on her side to be scraped
  { const m = T(-25.6, g(-25.6, -197.0) + 0.75, -197.0, 0, 1.1, 0.5); s.b.lathe([[0.001, -3.1], [0.85, -2.2], [1.25, 0], [1.05, 2.0], [0.5, 3.0]], 8, WOOD.b, m.clone().multiply(T(0, 0, 0, Math.PI / 2, 0, 0)), { jitter: 0.05 }); s.solid(2.1, 1.6, 5.4, m); s.post(1.7, 0.09, T(-24.2, g(-24.2, -196.2), -196.2, 0, 0, 0.4)); }
  // the Keel: a hull turned over for a roof, open toward the basin
  {
    const x = -39.2, z = -198.6, y = 2.0, r = 3.3, L = 11, M = T(x, y, z, 0, 0.66, 0), at = (m: THREE.Matrix4) => M.clone().multiply(m);
    s.box(6.4, 1.6, L - 0.6, STONE.b, at(T(0, -0.8, 0)), 0.04);
    for (let k = -4; k <= 4; k++) { const a = k * 0.36; s.box(1.28, 0.2, L, k % 2 ? WOOD.b : WOOD.drift, at(T(Math.sin(a) * r, 0.9 + Math.cos(a) * r, 0, 0, 0, -a)), 0.05); }
    for (const e of [1, -1]) s.box(0.3, 1.0, L, STONE.a, at(T(e * 3.25, 0.4, 0)), 0.05);
    s.box(0.5, 0.7, L + 1.6, WOOD.dark, at(T(0, 0.9 + r + 0.4, 0)), 0.04); // her keel
    s.box(5.8, 3.9, 0.3, WOOD.b, at(T(0, 1.9, -L / 2 + 0.2)), 0.04); // planked up behind
    for (const e of [1, -1]) s.b.box(0.18, 1.7, 1.2, WOOD.dark, at(T(e * 0.02, 0.9 + r + 0.3 + (e > 0 ? 0.4 : -0.1), -L / 2 - 0.7)), { jitter: 0.05 }); // and her rudder
    for (const d of [-3.4, 0, 3.4]) s.b.tube([-1.35, -0.7, 0, 0.7, 1.35].map((a) => V(Math.sin(a) * (r - 0.25), 0.9 + Math.cos(a) * (r - 0.25), d).applyMatrix4(M)), 0.13, 0.13, 5, WOOD.dark);
    const p = V(0, 3.2, 1.2).applyMatrix4(M); s.light(p.x, p.y, p.z, 0xffc86a, 9); s.b.ico(0.22, 0, glow(0xffd88a), T(p.x, p.y, p.z)).cyl(0.02, 0.02, 0.8, 3, WOOD.rope, T(p.x, p.y + 0.1, p.z));
    s.crate(0.9, at(T(2.1, 0, -3.6, 0, 0.3, 0))).barrel(at(T(-2.2, 0, -3.4))).barrel(at(T(-2.3, 0, -2.4)));
  }
  return s;
}

// ---------------------------------------------------------------- Stiltwick: the ring walk and the net loft
/** A platform on stilts, planked, its floor at y: posts at the corners (and the middle of a long one) down to the sea bed. */
function platform(s: Site, g: G, x: number, y: number, z: number, w: number, d: number, color: number = WOOD.a): void {
  s.deck(w, d, T(x, y, z), color, 0.24);
  const foot = (px: number, pz: number) => { const b = Math.max(-9, g(px, pz)) - 0.6; s.post(y - b, 0.17, T(px, b, pz), WOOD.dark, true); };
  for (const ex of w > 9 ? [-1, 0, 1] : [-1, 1]) for (const ez of [-1, 1]) foot(x + ex * (w / 2 - 0.35), z + ez * (d / 2 - 0.35));
}

/**
 * Stiltwick used to be five huts, each at the end of its own bridge. More platforms close them into a ring, so you
 * can walk right round the village over the water; the biggest, on the north side, is the net loft, with a crow's
 * nest wound round a mast over it. A low landing below the loft lets a boat in on that side.
 */
export function stiltwickRing(g: G): Site {
  const s = new Site('stiltwick-ring', 203);
  // ---- the net loft
  const lx = -222, lz = -28.6, ly = 5;
  platform(s, g, lx, ly, lz, 14, 9);
  s.hut(5, 3.6, 2.7, T(lx - 4, ly, lz - 0.9), { roof: 0xd8b04a, wall: WOOD.pale, thatch: true });
  s.rack(T(lx - 1.2, ly, lz - 3.4, 0, 0.2, 0)).barrel(T(lx - 6.4, ly, lz + 3.7)).crate(0.8, T(lx + 6.2, ly, lz + 3.6, 0, 0.3, 0)).lanternPost(T(lx - 2.6, ly, lz + 3.9), 2.2);
  { // the mast, the way up it, and the nest
    const mx = lx + 3.4, mz = lz - 0.9, rise = 8.2, R = 2.4, turn = rise / (0.45 * R), a0 = -Math.PI / 2, a1 = a0 + turn, ty = ly + rise;
    trunk(s, [V(mx, -7, mz), V(mx + 0.1, 8, mz), V(mx, ty + 7.4, mz)], 0.62, 0.3, WOOD.dark, 8);
    windingRamp(s, mx, ly, mz, R, 1.5, a0, turn, rise, WOOD.b);
    const nx = mx + Math.sin(a1) * R + Math.cos(a1) * 1.7, nz = mz + Math.cos(a1) * R - Math.sin(a1) * 1.7;
    s.deck(3.8, 3.4, T(nx, ty, nz), WOOD.a, 0.24);
    for (const e of [1, -1]) s.b.tube([V(mx, ty - 3.4, mz), V(nx + e * 1.3, ty - 0.2, nz + 0.8)], 0.17, 0.13, 5, WOOD.dark);
    s.awning(3.6, 3.0, 2.3, T(nx, ty, nz), 0xfff0d0, 0xe8483a);
    s.lanternPost(T(nx - 1.6, ty, nz + 1.4), 1.9);
    // what you see from the wreck: a long pennant, and nets hung out to dry from the mast to the deck's corners
    s.b.quad(V(mx, ty + 7.2, mz), V(mx, ty + 5.9, mz), V(mx + 4.6, ty + 6.2, mz - 0.7), V(mx + 4.6, ty + 6.7, mz - 0.7), 0xe8483a, true);
    for (const [px, pz] of [[lx + 6.7, lz - 4.2], [lx + 0.6, lz - 4.2]] as const) for (let i = 0; i < 4; i++) s.rope(V(mx, ty - 0.5 - i * 0.5, mz), V(px + i * 0.35 * Math.sign(mx - px), ly + 1.2, pz), 0.5, 0.025);
  }
  // to the land, and down to the water on the far side
  s.box(2.2, 0.24, 9.2, WOOD.a, T(lx, 4.42, -19.75, Math.atan2(0.94, 9), 0, 0), 0.04);
  for (const e of [1, -1]) s.post(6, 0.13, T(lx + e, -1.2, -20.4), WOOD.dark);
  s.stairs(2.2, ly - 1.8, 4.4, T(lx - 5.4, 1.8, lz - 8.85), WOOD.b);
  s.dock(7, 2.4, T(lx - 5.4, 1.8, lz - 8.7, 0, Math.PI, 0), 8);
  s.lanternPost(T(lx - 4.5, 1.8, lz - 15.2), 2.1).anchor('northLanding', lx - 5.4, 1.8, lz - 15.2);
  // ---- three smaller ones: [x, z, floor, width, depth, roof, the way the door looks]
  const small = [[-209.6, -28, 5.4, 6.4, 6.2, 0x3f9a9a, 0.6], [-238.4, -28.4, 5.4, 6.4, 6.2, 0xe8a84a, 0], [-244, -1, 5.2, 5.2, 6.6, 0x7a8ad0, Math.PI / 2]] as const;
  for (const [x, z, y, w, d, roof, yaw] of small) {
    platform(s, g, x, y, z, w, d);
    s.hut(3.0, 2.8, 2.3, T(x + (yaw > 1 ? -0.8 : 0), y, z - (yaw > 1 ? 0 : 1.2), 0, yaw, 0), { roof, wall: WOOD.pale, thatch: roof !== 0x3f9a9a });
  }
  // ---- the fish market, over the south shallows
  platform(s, g, -224, 5.2, 23, 8, 6);
  s.awning(3.0, 2.2, 2.3, T(-225.8, 5.2, 24.4, 0, Math.PI, 0), 0xfff0d0, 0x3f9a9a).awning(3.0, 2.2, 2.3, T(-222.2, 5.2, 24.4, 0, Math.PI, 0), 0xfff0d0, 0xe8a84a);
  s.lanternPost(T(-227.6, 5.2, 20.4), 2.1).barrel(T(-220.5, 5.2, 25.4));
  s.box(2.0, 0.24, 13.2, WOOD.a, T(-224, 4.52, 13.7, -Math.atan2(1.2, 13), 0, 0), 0.04);
  for (const z of [11, 16]) for (const e of [1, -1]) s.post(8, 0.13, T(-224 + e * 0.9, -3.4, z), WOOD.dark);
  // ---- the bridges that make a ring of them all
  const link = (a: [number, number, number], c: [number, number, number], sag = 0.5) => s.ropeBridge(V(...a), V(...c), 1.6, sag);
  link([-209.2, 5.6, -18.4], [-209.4, 5.4, -24.9], 0.3);
  link([-212.8, 5.4, -26.6], [-215.0, 5.0, -26.6], 0.05);
  link([-229.0, 5.0, -26.6], [-235.2, 5.4, -26.6], 0.25);
  platform(s, g, -243, 5.38, -17.1, 1.9, 6.2); // (a side deck: the west hut's own is too narrow to pass its walls)
  link([-240.8, 5.4, -25.3], [-243, 5.38, -20.2], 0.25);
  link([-243.1, 5.38, -14], [-242.4, 5.2, -4.3], 0.5);
  platform(s, g, -239.3, 5.98, 15, 1.9, 6.4); // (and the south hut's)
  link([-242.4, 5.2, 2.3], [-239.5, 5.98, 11.8], 0.5);
  link([-239, 5.98, 18.2], [-228.0, 5.2, 22.6], 0.5);
  link([-220.0, 5.2, 22.0], [-214.2, 5.2, 18.6], 0.3);
  return s;
}

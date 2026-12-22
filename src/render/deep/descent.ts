// Two places on the last road that were bare: the long dive down the Trench, and Maw's courtyard.
//
// The dive is 200 m of open water. A ship's great chain hangs down it beside the way to the palace, and every 28 m
// something is caught in it, each in its own colour, so there is always the next light below: floats, a rowing boat,
// a diving bell, a ship's wheel, a crowned stone head (the court's first herald), a bronze bell, and the anchor.
// (An unlit thing would be a black shape down there: each carries its own lamp.)
import * as THREE from 'three';
import { T, mixc } from '../geo';
import { glowc } from '../models/flora';
import { Site, WOOD } from '../models/kit';

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** the chain: down the shaft's north wall, clear of the dive line that winds round the middle and the riser on the east
 *  wall (world/currentLines.ts), and ending over the palace's colonnade; the heights of what hangs on it */
export const CHAIN = { x: 161, z: 148.5, top: -34, step: 28, foot: -212 };
const IRON = 0x5a6488, IRON_DK = 0x3e466a, BRONZE = 0xc8925a, CORAL = [0xff7a8a, 0xffb060, 0x7af0d0, 0xc08aff];

/** coral and weed grown on a thing at `m`: a few stubby fingers */
function grown(s: Site, m: THREE.Matrix4, n: number, r: number, seed: number): void {
  for (let i = 0; i < n; i++) { const a = i * 2.4 + seed, d = r * (0.4 + 0.6 * ((i * 0.618) % 1)), h = 0.5 + ((i * 0.37 + seed * 0.1) % 1) * 0.8; s.b.tube([V(Math.sin(a) * d, 0, Math.cos(a) * d), V(Math.sin(a) * d * 1.1, h * 0.6, Math.cos(a) * d * 1.1), V(Math.sin(a) * d * 1.35, h, Math.cos(a) * d * 1.35)].map((p) => p.applyMatrix4(m)), 0.13, 0.07, 5, CORAL[(i + seed) % 4]); }
}

export function trenchDescent(): Site {
  const s = new Site('descent', 411), { x, z, top, step, foot } = CHAIN;
  // the links: every other one turned; bold enough to follow by eye from 40 m
  const n = Math.floor((top - foot - 11.5) / 2.3);
  for (let i = 0; i < n; i++) {
    const y = top - i * 2.3 - 1, sw = Math.sin(i * 0.21) * 0.7, m = T(x + sw, y, z + Math.cos(i * 0.17) * 0.7, 0, i % 2 ? Math.PI / 2 : 0.1, 0), pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 5; k++) { const a = (k / 5) * 6.283; pts.push(V(Math.cos(a) * 0.62, Math.sin(a) * 1.45, 0).applyMatrix4(m)); }
    s.b.tube(pts, 0.21, 0.21, 4, i % 5 === 3 ? 0x6a8a8a : i % 2 ? IRON : IRON_DK, { jitter: 0.05 });
    s.solid(1.3, 2.3, 1.3, T(x + sw, y, z + Math.cos(i * 0.17) * 0.7));
  }
  const at = (k: number, ox: number, oz: number, ry = 0, rx = 0, rz = 0): THREE.Matrix4 => T(x + ox, top - k * step, z + oz, rx, ry, rz);
  const lamp = (m: THREE.Matrix4, c: number, r: number, reach: number): void => { s.b.ico(r, 2, glowc(c, 0.7), m, { jitter: 0 }); const p = V(0, 0, 0).applyMatrix4(m); s.light(p.x, p.y, p.z, c, reach, true); };

  // 0: glass floats in a net
  for (const [dx, dy, dz, r, c] of [[0, 1.4, 0, 1.5, 0x4ad0c0], [2.1, 0.3, 0.6, 1.1, 0x6ab8f0], [-1.7, 0.1, 1.0, 1.2, 0x8ae0a0], [0.4, -0.5, -1.7, 1.0, 0xf0c070]] as const) {
    const m = at(0, dx, dz).multiply(T(0, dy, 0));
    s.b.ico(r, 2, c, m, { jitter: 0.02 }); s.solid(r * 1.5, r * 1.5, r * 1.5, m);
    for (let k = 0; k < 3; k++) { const q: THREE.Vector3[] = []; for (let i = 0; i <= 8; i++) { const a = (i / 8) * 6.283; q.push(V(Math.cos(a) * r * 1.03, Math.sin(a) * r * 1.03, 0).applyMatrix4(m.clone().multiply(T(0, 0, 0, k === 2 ? Math.PI / 2 : 0, k * 1.57, 0)))); } s.b.tube(q, 0.05, 0.05, 3, WOOD.rope); }
  }
  lamp(at(0, 0.4, 0.4).multiply(T(0, -1.6, 0)), 0xffd890, 0.4, 22);

  // 1: a rowing boat, caught by its painter, its lantern still in it
  { const m = at(1, 3.0, 0.4, 0.7, 0.32, 0.4), L = 5.4, st = 7, sec: THREE.Vector3[][] = [];
    for (let i = 0; i <= st; i++) { const t = i / st, w = 1.15 * Math.pow(Math.sin(Math.PI * (0.12 + t * 0.86)), 0.6), zz = (t - 0.5) * L, lift = Math.pow(Math.abs(t - 0.5) * 2, 3) * 0.5; sec.push([V(-w, 0.7 + lift, zz), V(-w * 0.8, 0.12 + lift, zz), V(0, -0.2 + lift, zz), V(w * 0.8, 0.12 + lift, zz), V(w, 0.7 + lift, zz)].map((p) => p.applyMatrix4(m))); }
    for (let i = 0; i < st; i++) for (let k = 0; k < 4; k++) s.b.quad(sec[i][k], sec[i + 1][k], sec[i + 1][k + 1], sec[i][k + 1], k === 0 || k === 3 ? 0xe0584a : 0x9a7048, true);
    for (const zz of [-1.2, 0.5]) s.b.box(1.9, 0.09, 0.4, WOOD.pale, m.clone().multiply(T(0, 0.45, zz)));
    s.solid(2.3, 0.9, 5.2, m.clone().multiply(T(0, 0.3, 0)));
    s.b.tube([V(0, 1.1, -2.7).applyMatrix4(m), V(x + 1.2, top - step + 2, z), V(x, top - step + 3, z)], 0.07, 0.07, 5, WOOD.rope);
    lamp(m.clone().multiply(T(0, 0.95, 1.2)), 0xffc070, 0.34, 22); }

  // 2: a diving bell, one window lit
  { const m = at(2, -2.9, 1.2, 0.8, 0.05, -0.1);
    s.b.lathe([[1.7, -1.7], [1.85, -1.5], [1.75, -1.2], [1.6, 0.2], [1.25, 1.2], [0.6, 1.75], [0.2, 1.85], [0.001, 1.86]], 16, (p) => mixc(BRONZE, 0x3f9a8a, 0.35 + 0.35 * Math.sin(p.y * 2.1 + p.x)), m, { jitter: 0.03 });
    for (const y of [-1.1, 0.35]) s.b.lathe([[1.78 - (y + 1.1) * 0.12, -0.1], [1.88 - (y + 1.1) * 0.12, 0], [1.78 - (y + 1.1) * 0.12, 0.1]], 16, 0x8a5a3a, m.clone().multiply(T(0, y, 0)));
    for (const a of [0.8, 2.9, 5.0]) { const w = m.clone().multiply(T(Math.sin(a) * 1.6, -0.35, Math.cos(a) * 1.6, Math.PI / 2, 0, 0)).multiply(new THREE.Matrix4().makeRotationZ(-a)); s.b.cyl(0.52, 0.52, 0.2, 12, 0x8a5a3a, w).cyl(0.38, 0.38, 0.26, 12, glowc(0xffe0a0, 0.6), w); }
    s.solidCyl(1.75, 3.6, m.clone().multiply(T(0, -1.7, 0)), 8);
    s.b.tube([V(0, 1.8, 0).applyMatrix4(m), V(x, top - step * 2 + 3.4, z)], 0.1, 0.1, 5, IRON);
    const p = V(0, -0.3, 2.6).applyMatrix4(m); s.light(p.x, p.y, p.z, 0xffd890, 20, true); }

  // 3: a ship's wheel, turning for nobody
  { const m = at(3, 2.6, -0.4, -0.35, 0.12, 0.25);
    const ring = (r: number, w: number, c: number): void => { const q: THREE.Vector3[] = []; for (let i = 0; i <= 20; i++) { const a = (i / 20) * 6.283; q.push(V(Math.cos(a) * r, Math.sin(a) * r, 0).applyMatrix4(m)); } s.b.tube(q, w, w, 6, c); };
    ring(2.0, 0.17, 0xb07a48); ring(1.55, 0.09, 0xf0c060);
    for (let i = 0; i < 8; i++) s.b.box(0.17, 5.2, 0.17, WOOD.a, m.clone().multiply(T(0, 0, 0, 0, 0, (i / 8) * Math.PI)));
    s.solid(4.2, 4.2, 0.5, m);
    lamp(m.clone().multiply(T(0, 0, 0.15)), 0x7af0e0, 0.46, 22); }

  // 4: the first of them: a crowned stone head, asleep, bound in the chain
  { const m = at(4, -3.2, -0.6, 0.42, 0.24, -0.16), S = 0x8f86c4, D = 0x6c62a4;
    s.b.ico(2.1, 2, S, m.clone().multiply(T(0, 0, 0, 0, 0, 0, 0.84, 1.14, 0.94)), { jitter: 0.03 });
    s.b.cone(0.36, 1.35, 4, S, m.clone().multiply(T(0, -0.75, 1.9, -0.12, 0.785, 0))).box(0.9, 0.12, 0.3, D, m.clone().multiply(T(0, -1.35, 1.72, 0.2, 0, 0)));
    for (const q of [1, -1]) s.b.box(0.95, 0.13, 0.3, D, m.clone().multiply(T(q * 0.72, 0.02, 1.7, 0, q * 0.36, q * -0.1))).box(1.0, 0.2, 0.34, S, m.clone().multiply(T(q * 0.74, 0.55, 1.68, 0, q * 0.36, q * -0.18)));
    s.b.lathe([[1.82, 1.25], [1.98, 1.2], [1.95, 1.65], [1.78, 1.6]], 16, 0xe0a83c, m);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; s.b.cone(0.3, i % 2 ? 0.8 : 1.4, 4, 0xe0a83c, m.clone().multiply(T(Math.sin(a) * 1.86, 1.6, Math.cos(a) * 1.86, 0, a, 0))); }
    s.solid(3.4, 5, 3.5, m.clone().multiply(T(0, 0.2, 0)));
    grown(s, m.clone().multiply(T(-1.2, 1.5, -0.8)), 6, 0.6, 2);
    const p = V(0, -0.4, 4).applyMatrix4(m); s.light(p.x, p.y, p.z, 0xc8a0ff, 22, false); lamp(m.clone().multiply(T(1.5, -2.6, 1.6)), 0xd8a8ff, 0.32, 14); }

  // 5: a bronze bell with a garden on it
  { const m = at(5, 2.7, 0.8, 0.3, 0.1, 0.3);
    s.b.lathe([[1.65, -1.6], [1.5, -1.35], [1.15, -0.4], [0.95, 0.7], [0.6, 1.25], [0.001, 1.4]], 14, (p) => mixc(BRONZE, 0x5ab0a0, 0.25 + 0.25 * Math.sin(p.x * 3)), m, { jitter: 0.03 });
    s.solidCyl(1.4, 3, m.clone().multiply(T(0, -1.6, 0)), 8); grown(s, m.clone().multiply(T(0, 1.05, 0)), 8, 0.8, 1);
    s.b.tube([V(0, 1.4, 0).applyMatrix4(m), V(x, top - step * 5 + 3, z)], 0.1, 0.1, 5, IRON);
    lamp(m.clone().multiply(T(0, -1.7, 0)), 0xff9ad0, 0.42, 22); }

  // the end of it: the anchor, that never found the bottom, hung over the palace
  { const m = T(x, foot, z, 0.06, 0.2, 0.1);
    s.b.cyl(0.45, 0.6, 11, 8, IRON, m, { jitter: 0.05 }).box(6.4, 0.7, 0.7, WOOD.dark, m.clone().multiply(T(0, 9.2, 0)));
    for (const q of [1, -1]) { s.b.tube([V(0, 0.8, 0), V(q * 2.4, 1.1, 0), V(q * 3.9, 3.4, 0)].map((p) => p.applyMatrix4(m)), 0.62, 0.42, 7, IRON); s.b.cone(0.95, 2.1, 4, IRON, m.clone().multiply(T(q * 3.9, 3.0, 0, 0, 0, q * -0.25))); s.solid(3.4, 3, 1.2, m.clone().multiply(T(q * 2.2, 1.8, 0))); }
    s.solidCyl(0.7, 11, m, 6); grown(s, m.clone().multiply(T(0, 9.5, 0)), 7, 1.8, 3);
    lamp(m.clone().multiply(T(0, 6.4, 0.9)), 0xffd8f0, 0.5, 26); }
  return s;
}

/** Maw's courtyard, laid into the keep's own site: what a crew that never leaves does with a yard. The middle, where he
 *  is fought, takes only paint; everything solid is out by the wall. `cx`, `cz`: the yard's middle; `y0` its floor. */
export function mawsCourtyard(s: Site, cx: number, cz: number, y0: number): void {
  const P = (a: number, r: number, y = 0): THREE.Vector3 => V(cx + Math.sin(a) * r, y0 + y, cz + Math.cos(a) * r), M = (a: number, r: number): THREE.Matrix4 => T(cx + Math.sin(a) * r, y0, cz + Math.cos(a) * r, 0, a + Math.PI, 0);
  // painted on the flags: a ring, and the grinning gull (two eyes, a beak, the grin)
  const paint = (w: number, d: number, c: number, x: number, z: number, ry: number, over = 0): void => { s.b.box(w, 0.05, d, c, T(cx + x, y0 + 0.05 + over, cz + z, 0, ry, 0), { jitter: 0.05 }); }; // (`over`: paint on paint, or the two flicker)
  s.plain(() => {
  for (let i = 0; i < 28; i++) if (i % 7 !== 5) { const a = (i / 28) * 6.283; paint(1.9, 0.5, 0xc84a4a, Math.sin(a) * 9.6, Math.cos(a) * 9.6, a); }
  for (const q of [1, -1]) { paint(1.7, 1.7, 0xe8dcc8, q * 2.5, -2.4, 0.785); paint(0.7, 0.7, 0x2a2440, q * 2.3, -2.2, 0.785, 0.02); }
  for (let i = -4; i <= 4; i++) paint(0.95, 1.1, 0xe8dcc8, i * 1.05, 3.6 - i * i * 0.16, -i * 0.16);
  paint(1.5, 1.5, 0xf0a840, 0, 0.3, 0.785);
  });
  // pennants and green lamps on lines from tower to tower, over everybody's head
  const flags = [0xc84a4a, 0xe8dcc8, 0x3aa89a, 0xf0a840];
  for (let k = 0; k < 4; k++) {
    const a = P((k * 3 + 2) * 0.5236, 18, 10.6), c = P((k * 3 + 5) * 0.5236, 18, 10.6), N = 12, on = (t: number): THREE.Vector3 => a.clone().lerp(c, t).setY(a.y - 2.2 * Math.sin(Math.PI * t));
    s.rope(a, c, 2.2, 0.04);
    for (let i = 1; i < N; i++) { const p = on(i / N), q = on((i + 0.6) / N), mid = p.clone().lerp(q, 0.5).setY(p.y - 1.15); s.b.quad(p, mid, mid, q, flags[(i + k) % 4], true); }
    const l = on(0.5); s.b.octa(0.36, glowc(0x6af0b0, 0.7), T(l.x, l.y - 0.7, l.z, 0, 0, 0, 1, 1.5, 1), { jitter: 0 }); s.light(l.x, l.y - 1, l.z, 0x6af0b0, 12, true);
  }
  // the long table, mid-feast
  { const m = M(4.85, 16.4);
    s.box(4.4, 0.16, 1.2, WOOD.a, m.clone().multiply(T(0, 0.92, 0))); for (const q of [1, -1]) { s.box(0.2, 0.9, 1.0, WOOD.dark, m.clone().multiply(T(q * 1.8, 0.45, 0))); s.box(4.0, 0.12, 0.36, WOOD.b, m.clone().multiply(T(0, 0.48, q * 1.05))); }
    for (let i = 0; i < 6; i++) s.b.cyl(0.12, 0.09, 0.26, 7, i % 2 ? 0xf0c050 : 0xc8d0e0, m.clone().multiply(T(-1.9 + i * 0.75, 1.0, (i % 2 ? 0.3 : -0.32)))); 
    s.b.ico(0.36, 1, 0xd87a4a, m.clone().multiply(T(0.1, 1.2, 0, 0, 0.4, 0, 1.5, 0.7, 1))).cyl(0.5, 0.45, 0.06, 10, 0xc8d0e0, m.clone().multiply(T(0.1, 1.0, 0))); for (const q of [-1.3, 1.45]) s.b.cyl(0.05, 0.06, 0.3, 6, 0xf4ecd8, m.clone().multiply(T(q, 1.0, 0))).octa(0.07, glowc(0xffc060, 1), m.clone().multiply(T(q, 1.38, 0, 0, 0, 0, 1, 1.7, 1)), { jitter: 0 }); }
  // the hoard: everything they ever took and cannot spend
  { const m = M(0.66, 16.6);
    s.plain(() => { s.b.lathe([[2.4, 0], [1.9, 0.5], [1.1, 1.05], [0.4, 1.4], [0.001, 1.45]], 11, (p) => mixc(0xf6bc3c, 0xffe48a, 0.5 + 0.5 * Math.sin(p.x * 7 + p.z * 5)), m, { jitter: 0.08, wobble: 0.1 }); for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 1.2 + ((i * 0.618) % 1) * 1.7; s.b.cyl(0.13, 0.13, 0.04, 8, i % 3 ? 0xffd45a : 0xf0a83a, m.clone().multiply(T(Math.sin(a) * r, Math.max(0.03, 1.12 - r * 0.46), Math.cos(a) * r, 0.5 * Math.sin(i), 0, 0.5 * Math.cos(i)))); } });
    s.solidCyl(1.9, 0.9, m, 9); s.chest(m.clone().multiply(T(0.7, 0.75, 0.5, 0.2, 0.4, 0.12)), true); s.b.octa(0.26, 0xff5a7a, m.clone().multiply(T(-0.7, 1.2, 0.5))).octa(0.22, 0x5ad0ff, m.clone().multiply(T(-1.2, 0.85, 0.9))).octa(0.2, 0x7af090, m.clone().multiply(T(0.1, 1.55, -0.1)));
    const p = V(0, 2.4, 1.6).applyMatrix4(m); s.light(p.x, p.y, p.z, 0xffd070, 9, true); }
  // harpoons, stood ready
  s.rack(M(5.92, 17));
  // red banners down the curtain wall, a white grin on each
  for (const a of [0.26, 1.31, 4.45, 5.5]) { const m = M(a, 18.5); s.b.quad(...([[-0.95, 6.3], [-0.95, 2.6], [0.95, 2.6], [0.95, 6.3]].map(([x, y]) => V(x, y, 0.12).applyMatrix4(m)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]), 0xc03a48, true); s.b.box(2.2, 0.12, 0.12, WOOD.dark, m.clone().multiply(T(0, 6.35, 0.1))); for (let i = -2; i <= 2; i++) s.b.box(0.26, 0.42, 0.05, 0xf4ecd8, m.clone().multiply(T(i * 0.31, 4.15 + i * i * 0.07, 0.17, 0, 0, i * 0.14))); for (const q of [1, -1]) s.b.octa(0.17, 0xf4ecd8, m.clone().multiply(T(q * 0.4, 5.05, 0.17, 0, 0, 0, 1, 1, 0.3))); }
}

// Where the rock library stands in the Dry Deep (lane K2; tools/blender/sets/rocks.py; bible §5.6, §5.7): crags,
// fins, spires and shelves of jointed block set into the steep faces of the land, so a cliff reads as fractured
// rock and not as a smooth slope. Pure: a plan of kit placements from the ground function alone, which the Deep's
// sites lay into their own meshes (no draw is added). Rock is laid only where the land is too steep to walk
// (over 51 degrees, the walk limit is 50), standing in front of the slope from its foot, so it needs no collider
// and can close no path.
import * as THREE from 'three';
import { T } from './geo';

export type RockPlace = { name: string; m: THREE.Matrix4; tint: number };
type G = (x: number, z: number) => number;

/** the Deep's stone, as the land's own cliffs are tinted (the kit rock is baked near-white and takes the tint) */
const TINT = [0x6c6cb4, 0x7a74bc, 0x5e5c9c, 0x6a64ac];
const hash = (a: number, b: number, c: number): number => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };

/**
 * Rock for the steep faces inside the ring r0..r1 round (cx, cz), one try per `step` metres each way. `keep`
 * turns a spot down (a face another piece already covers). At most `max` pieces, the tallest faces first.
 */
export function cliffPlan(g: G, cx: number, cz: number, r0: number, r1: number, max: number, step = 7, keep?: (x: number, z: number) => boolean): RockPlace[] {
  const grad = (x: number, z: number): [number, number, number] => { const dx = (g(x + 1.5, z) - g(x - 1.5, z)) / 3, dz = (g(x, z + 1.5) - g(x, z - 1.5)) / 3; return [Math.hypot(dx, dz), dx, dz]; };
  const found: { rise: number; p: RockPlace }[] = [];
  const n = Math.ceil(r1 / step);
  for (let ix = -n; ix <= n; ix++) for (let iz = -n; iz <= n; iz++) {
    const x = cx + (ix + hash(ix, iz, 1) - 0.5) * step, z = cz + (iz + hash(ix, iz, 2) - 0.5) * step, r = Math.hypot(x - cx, z - cz);
    if (r < r0 || r > r1 || (keep && !keep(x, z))) continue;
    const [sl, dx, dz] = grad(x, z);
    if (sl < 1.25) continue;
    const ux = -dx / sl, uz = -dz / sl;                     // downhill
    // down the face to its foot, then how far it rises behind the foot
    let fx = x, fz = z;
    for (let k = 0; k < 14 && g(fx, fz) - g(fx + ux, fz + uz) > 0.8; k++) { fx += ux; fz += uz; }
    const fy = g(fx, fz), rise = g(fx - ux * 6, fz - uz * 6) - fy;
    if (rise < 2.6 || (keep && !keep(fx, fz))) continue;
    // is the face as steep to either side? (a long run of blocks wants a wide face)
    const tx = -uz, tz = ux, wide = grad(x + tx * 5, z + tz * 5)[0] > 0.9 && grad(x - tx * 5, z - tz * 5)[0] > 0.9;
    const yaw = Math.atan2(ux, uz), h = hash(ix, iz, 3), k = 0.9 + hash(ix, iz, 4) * 0.4, tint = TINT[Math.floor(hash(ix, iz, 5) * TINT.length)];
    let name: string, back: number, sink: number, sc = k;
    if (rise >= 5.2 && wide) { name = h < 0.74 ? 'crag-a' : 'crag-b'; back = 2.7 * k; sink = 0.5; }
    else if (rise >= 5.2) { name = h < 0.3 ? 'fin-a' : h < 0.55 ? 'fin-c' : h < 0.8 ? 'spire-b' : 'fin-b'; back = name === 'spire-b' ? 1.6 * k : 0.6 * k; sink = 0.5; }
    else { name = wide ? (h < 0.5 ? 'shelf-b' : 'shelf-a') : h < 0.5 ? 'slab-a' : 'boulder-b'; back = 1.4 * k; sink = 0.35; sc = k * (rise < 3.6 ? 0.9 : 1.2); }
    found.push({ rise: rise + hash(ix, iz, 6), p: { name, m: T(fx - ux * back, fy - sink, fz - uz * back, 0, yaw + (hash(ix, iz, 7) - 0.5) * 0.3, 0, sc), tint } });
  }
  found.sort((a, b) => b.rise - a.rise);
  return found.slice(0, max).map((f) => f.p);
}

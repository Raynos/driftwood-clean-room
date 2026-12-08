// The island cliffs (lane K3; tools/blender/sets/cliffs.py; bible §5.6, §5.7, §5.13): runs of chiselled buttresses
// laid over the faces of the land too steep to walk, in courses that step back up the face (the bed above
// stands on the ledge of the bed below), turf lips where a brow meets turf, and the big boulders of the shore.
//
// The plan is pure: placements from the ground function alone. The rock on a face is drawn here, in one mesh
// an island that holds two levels of detail, [near | far], and draws one of them by its distance from
// the lens (a far piece is three or four plain hulls of the same outline); it casts no shadow, standing in the
// face's own. It has no collider: every piece stands on ground over 50 degrees (the walk limit), its nose at
// the face's foot, clear of every trail. The shore's boulders do collide: the island sites lay them
// (`shoreRocks`, through Site.piece with a shadow proxy).
import * as THREE from 'three';
import { T } from './geo';
import { kitGeometry } from './kit/pieces';
import { toonMaterial } from './toon';
import { upperColor } from './terrainMesh';
import { pageTier } from './tier';
import { ISLES, TRAILS, type IsleId } from '../world/layout';
import type { Terrain } from '../world/terrain';

type G = (x: number, z: number) => number;
/** a kit piece laid on a cliff: `far` is the piece drawn in its place past the near range (none: not drawn there) */
export interface CliffPlace { name: string; far?: string; m: THREE.Matrix4; tint: number; x: number; z: number }

const hash = (a: number, b: number, c: number): number => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };

interface IsleCliffs {
  id: IsleId;
  /** how far from the isle's middle a face is looked for */
  reach: number;
  /** the stone, as the land's own faces are painted (render/terrainMesh.ts): the kit rock is baked near white */
  rock: number[];
  /** the turf at a brow, where the land's own colour is not asked */
  turf: number[];
  /** tall sheer faces stand in columns */
  columns?: boolean;
  /** a spot no rock is laid on (a built wall, a quay) */
  keep?: (x: number, z: number) => boolean;
  /** a brow that carries no turf (paving, bare rock) */
  bare?: (x: number, z: number, y: number) => boolean;
}

const CLIFFS: IsleCliffs[] = [
  // Driftwood Isle: warm sandstone under the camp's hill and the lookout
  { id: 'driftwood', reach: 62, rock: [0xffc890, 0xf6bc86, 0xeeb07c, 0xfcc48c], turf: [0x94c652, 0x86be50] },
  // Lighthouse Rock: pale limestone in tall columns
  { id: 'lighthouse', reach: 48, rock: [0xf6f0e2, 0xece4d4, 0xe2dac8, 0xf2ecdc], turf: [0xa4c858, 0xb4cc5c], columns: true },
  // Port Barnacle: tan sandstone on the headland and under the town; the quay's own dressed wall is left alone,
  // and a brow inside the town is paved
  { id: 'port', reach: 78, rock: [0xe6c09a, 0xdcb48e, 0xd0a680, 0xe0b890], turf: [0x7cba50, 0x6eb450],
    keep: (x, z) => !(Math.abs(x) < 30 && z > -192) && !(Math.abs(x) < 7 && z > -220 && z < -200),
    bare: (x, z, y) => y < 12 || (Math.abs(x) < 34 && z > -236 && z < -196) },
];

/** the slope under which a face is walked (tan 50 degrees) and the least a face rises to be dressed */
const WALK = 1.19, MIN_RISE = 2.6;
const W = 8, H_CLIFF = 6, H_PILLAR = 10.4, COURSE = 6.2;

const trailPts: [number, number][] = [];
for (const t of TRAILS) for (let i = 0; i < t.pts.length - 1; i++) {
  const [ax, az] = t.pts[i], [bx, bz] = t.pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 1.5));
  for (let k = 0; k <= n; k++) trailPts.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
}
const nearTrail = (x: number, z: number, r: number): boolean => trailPts.some(([tx, tz]) => (tx - x) * (tx - x) + (tz - z) * (tz - z) < r * r);

const FOOT = new THREE.Vector3();
interface Column { short?: boolean; fx: number; fz: number; bx: number; bz: number; ux: number; uz: number; rise: number; run: number; mx: number; mz: number }

/**
 * The rock for one island's steep faces. A column is a fall line from a face's foot to its brow; columns are
 * taken tallest first, about one module apart, and each carries one course of buttresses per 6 m of rise (10 m
 * of columns on a sheer face), every course set on the land at its own height, leaned back to the slope it
 * stands on and shifted along the face so no joint runs from foot to brow. A brow that meets turf gets lips.
 */
export function cliffPlan(g: G, isle: IsleCliffs, turf?: (x: number, z: number, y: number) => number): CliffPlace[] {
  const I = ISLES[isle.id], step = 1.6;
  const grad = (x: number, z: number): [number, number, number] => { const dx = (g(x + 1, z) - g(x - 1, z)) / 2, dz = (g(x, z + 1) - g(x, z - 1)) / 2; return [Math.hypot(dx, dz), dx, dz]; };
  const cols: Column[] = [];
  const n = Math.ceil(isle.reach / step);
  for (let ix = -n; ix <= n; ix++) for (let iz = -n; iz <= n; iz++) {
    const x = I.x + (ix + hash(ix, iz, 1) - 0.5) * step, z = I.z + (iz + hash(ix, iz, 2) - 0.5) * step;
    if (Math.hypot(x - I.x, z - I.z) > isle.reach || g(x, z) < -2.5) continue;
    const [sl, dx, dz] = grad(x, z);
    if (sl < 1.22) continue;
    const ux = -dx / sl, uz = -dz / sl;                    // downhill
    let fx = x, fz = z, bx = x, bz = z;
    for (let k = 0; k < 90 && g(fx, fz) > -3 && g(fx, fz) - g(fx + ux * 0.5, fz + uz * 0.5) > 0.52; k++) { fx += ux * 0.5; fz += uz * 0.5; }
    for (let k = 0; k < 90 && g(bx - ux * 0.5, bz - uz * 0.5) - g(bx, bz) > 0.52; k++) { bx -= ux * 0.5; bz -= uz * 0.5; }
    const rise = g(bx, bz) - g(fx, fz), run = Math.hypot(bx - fx, bz - fz);
    if (rise < MIN_RISE || rise / Math.max(run, 0.5) < WALK) continue;
    cols.push({ fx, fz, bx, bz, ux, uz, rise, run, mx: (fx + bx) / 2, mz: (fz + bz) / 2 });
  }
  cols.sort((a, b) => b.rise - a.rise || a.fx - b.fx || a.fz - b.fz);
  const taken: Column[] = [], out: CliffPlace[] = [];
  // (twice over: the tallest faces a long run apart, then short runs in the gaps that leaves)
  for (const short of [false, true]) for (const c of cols) {
    const sheer = !!isle.columns && c.rise > 9 && c.rise / Math.max(c.run, 0.5) > 2.1;
    // a course stands about 2 m proud of the face at its top, so a face that leans back is cut into more, lower courses
    const lean = c.run / c.rise, course = sheer ? H_PILLAR : Math.min(COURSE, Math.max(3, 2.2 / Math.max(0.06, lean - 0.2)));
    const courses = Math.max(1, Math.round(c.rise / course)), hc = c.rise / courses;
    const k0 = Math.min(1.25, Math.max(0.82, Math.sqrt((hc + 1) / (sheer ? H_PILLAR : H_CLIFF))));
    const wide = (short ? (sheer ? 3.6 : 4.5) : sheer ? 7 : W) * k0, gap = (short ? (sheer ? 5.3 : 6.2) : wide) * k0 * 0.7;
    if (taken.some((t) => t.ux * c.ux + t.uz * c.uz > 0.2 && Math.hypot(t.mx - c.mx, t.mz - c.mz) < (t.short && short ? wide * 0.75 : gap))) continue;
    if (isle.keep && !(isle.keep(c.fx, c.fz) && isle.keep(c.bx, c.bz))) continue;
    const tx = -c.uz, tz = c.ux;
    // (no rock within a stride of a trail's edge, across the module's whole width)
    if ([-0.45 * wide, 0, 0.45 * wide].some((s) => nearTrail(c.fx + tx * s, c.fz + tz * s, 3.1) || nearTrail(c.bx + tx * s, c.bz + tz * s, 3.1) || nearTrail(c.mx + tx * s, c.mz + tz * s, 3.1))) continue;
    c.short = short; taken.push(c);
    const id = taken.length, yF = g(c.fx, c.fz);
    /** the point of the face `side` metres along it at height `y`, by its own fall line from the foot */
    const at = (side: number, y: number): [number, number] | null => {
      let x = c.fx + tx * side + c.ux * 1.5, z = c.fz + tz * side + c.uz * 1.5;
      let best: [number, number] = [x, z], top = -1e9;
      for (let k = 0; k < 140; k++) { const h = g(x, z); if (h >= y) return [x, z]; if (h > top) { top = h; best = [x, z]; } x -= c.ux * 0.25; z -= c.uz * 0.25; }
      return top >= y - 1.6 ? best : null;                  // (a brow a little lower to this side: its own top)
    };
    for (let i = 0; i < courses; i++) {
      const side = i ? (hash(id, i, 3) - 0.5) * (short ? 1.6 : 3.4) : 0, yb = yF + i * hc;
      const p0 = at(side, yb), p1 = at(side, yb + hc);
      if (!p0 || !p1) continue;
      const d = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      if (hc / Math.max(d, 0.3) < 1.1) continue;         // a bench in the face: nothing stands on it
      const pitch = Math.min(0.5, Math.atan(Math.max(0, d - 1.7) / hc));   // (so its top stands about 1.7 m proud of the face)
      const hm = sheer ? H_PILLAR : H_CLIFF;
      // (the top course ends under the brow: the piece's tallest block is 1.08 of its height)
      const sy = Math.min(1.6, Math.max(0.5, (i < courses - 1 ? hc + 1.0 : (hc - 0.25) / 1.08) / (hm * Math.cos(pitch))));
      const k = Math.min(1.25, Math.max(0.82, Math.sqrt(sy))) * (0.94 + hash(id, i, 4) * 0.12);
      const back = 0.6 * k, flip = hash(id, i, 5) < 0.5 ? -1 : 1;
      const name = sheer ? (short ? 'pillars-c' : hash(id, i, 6) < 0.5 ? 'pillars-a' : 'pillars-b') : short ? (hash(id, i, 6) < 0.5 ? 'cliff-d' : 'cliff-e') : ['cliff-a', 'cliff-b', 'cliff-c'][Math.floor(hash(id, i, 6) * 3)];
      const yaw = Math.atan2(c.ux, c.uz) + (hash(id, i, 7) - 0.5) * 0.2;
      const ox = p0[0] - c.ux * back, oz = p0[1] - c.uz * back;
      // (YXZ would read better, but T is XYZ: lean the piece in its own frame, then turn and place it)
      const lay = (drop: number) => T(ox, yb - 0.35 - back * Math.sin(pitch) - drop, oz, 0, yaw, 0).multiply(T(0, 0, 0, -pitch, 0, 0, k * flip, sy, k));
      // its nose must not hang over the ground in front of it: the piece's foot is 1.4 under its origin, 1.3 out
      let m = lay(0);
      const foot = FOOT.set(0, -1.4, 1.3).applyMatrix4(m), over = foot.y - g(foot.x, foot.z);
      if (over > -0.2 && over < 2.4) m = lay(over + 0.2);
      out.push({ name, far: name + '_far', m, tint: isle.rock[Math.floor(hash(id, i, 8) * isle.rock.length)], x: ox, z: oz });
    }
    // turf rolling over the brow, two lips to a column, each on its own brow
    for (const side of short ? [0] : [-1.9, 1.9]) {
      let x = c.mx + tx * side, z = c.mz + tz * side, k = 0;
      for (; k < 90 && g(x - c.ux * 0.4, z - c.uz * 0.4) - g(x, z) > 0.34; k++) { x -= c.ux * 0.4; z -= c.uz * 0.4; }
      const y = g(x, z);
      if (k >= 90 || y < 3.2 || Math.abs(y - g(c.bx, c.bz)) > 2.5) continue;
      if (g(x - c.ux * 2.5, z - c.uz * 2.5) - y > 0.9 || y - g(x + c.ux * 2.2, z + c.uz * 2.2) < 1.5 || (isle.bare && isle.bare(x, z, y)) || nearTrail(x, z, 4)) continue;
      const s = 0.78 + hash(id, side, 9) * 0.2;
      out.push({
        name: hash(id, side, 10) < 0.7 ? 'turf-lip-a' : 'turf-lip-b',
        m: T(x + c.ux * 0.15, y + 0.04, z + c.uz * 0.15, 0, Math.atan2(c.ux, c.uz) + (hash(id, side, 11) - 0.5) * 0.24, 0, s * (hash(id, side, 12) < 0.5 ? -1 : 1), s * 1.15, s),
        tint: turf ? turf(x - c.ux * 1.2, z - c.uz * 1.2, y) : isle.turf[Math.floor(hash(id, side, 13) * isle.turf.length)], x, z,
      });
    }
  }
  return out;
}

/** every island's cliff plan, by island (the tests count and check them) */
export function cliffPlans(terrain: Terrain): { id: IsleId; places: CliffPlace[] }[] {
  let plans = planned.get(terrain);
  if (!plans) {
    const g: G = (x, z) => terrain.upperAt(x, z), c = new THREE.Color();
    // a lip takes the colour of the turf it hangs from (render/terrainMesh.ts, as lane G's grass does), a little lighter
    const turf = (x: number, z: number, y: number) => upperColor(x, z, y, 0.97, terrain.isleAt(x, z), c).multiplyScalar(1.1).getHex();
    planned.set(terrain, (plans = CLIFFS.map((isle) => ({ id: isle.id, places: cliffPlan(g, isle, turf) }))));
  }
  return plans;
}
const planned = new WeakMap<Terrain, { id: IsleId; places: CliffPlace[] }[]>();


// ---------------------------------------------------------------- the meshes
const UP = new THREE.Vector3(0, 1, 0);
/** the painted rock tile on the cliff's planes: off, the planes are clean cel tones as the targets paint them */
const TILED = false;

/** pieces merged into one non-indexed geometry: position, normal, colour (the piece's bake times its tint), aTile */
// (a lip's faces are lit as the turf they hang from: their normals stand up)
function merge(list: { name: string; m: THREE.Matrix4; tint: number }[], pos: number[], nor: number[], col: number[], tile: number[], cache: Map<string, THREE.BufferGeometry | null>): void {
  const v = new THREE.Vector3(), nm = new THREE.Matrix3(), tc = new THREE.Color();
  for (const p of list) {
    if (!cache.has(p.name)) cache.set(p.name, kitGeometry(p.name));
    const kg = cache.get(p.name);
    if (!kg) continue;
    const P = kg.getAttribute('position').array as Float32Array, N = kg.getAttribute('normal').array as Float32Array, C = kg.getAttribute('color').array as Float32Array, Tl = kg.getAttribute('aTile').array as Uint8Array;
    nm.getNormalMatrix(p.m); tc.set(p.tint);
    const lip = p.name.startsWith('turf');
    const flip = p.m.determinant() < 0;
    for (let i = 0; i < P.length; i += 9) for (let c = 0; c < 3; c++) {
      const s = i + (flip ? [0, 2, 1][c] : c) * 3;
      v.set(P[s], P[s + 1], P[s + 2]).applyMatrix4(p.m); pos.push(v.x, v.y, v.z);
      v.set(N[s], N[s + 1], N[s + 2]).applyMatrix3(nm).normalize();
      if (lip) v.multiplyScalar(0.3).add(UP).normalize();
      nor.push(v.x, v.y, v.z);
      col.push(C[s] * tc.r, C[s + 1] * tc.g, C[s + 2] * tc.b);
      tile.push(TILED ? Tl[s / 3] : 0);
    }
  }
}

/**
 * The cliff rock of every island as a group for the upper world, one mesh (one draw) an island. Empty
 * without the kit (`?look=old`, `?kit=0`, the tests): the land's own painted faces stand as before.
 */
export function buildCliffRocks(terrain: Terrain): THREE.Group {
  const group = new THREE.Group();
  group.name = 'cliffRocks';
  if (!kitGeometry('cliff-a')) return group;
  const near = pageTier().name === 'phone' ? 60 : 80;
  const mat = toonMaterial({ rim: 0.45, screenDoor: true, tiles: 'site' });
  const cache = new Map<string, THREE.BufferGeometry | null>();
  for (const { places: list } of cliffPlans(terrain)) {
    const pos: number[] = [], nor: number[] = [], col: number[] = [], tile: number[] = [];
    merge(list, pos, nor, col, tile, cache);
    const nNear = pos.length / 3;
    merge(list.filter((p) => p.far).map((p) => ({ name: p.far!, m: p.m, tint: p.tint })), pos, nor, col, tile, cache);
    const nFar = pos.length / 3 - nNear;
    if (!nNear) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
    geo.setAttribute('aTile', new THREE.BufferAttribute(new Uint8Array(tile), 1));
    geo.computeBoundingSphere(); geo.computeBoundingBox();
    const mesh = new THREE.Mesh(geo, mat), bs = geo.boundingSphere!;
    mesh.castShadow = false; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    geo.setDrawRange(0, nNear);
    mesh.onBeforeRender = (_r, _s, camera) => {
      if (camera.position.distanceTo(bs.center) - bs.radius < near) geo.setDrawRange(0, nNear); else geo.setDrawRange(nNear, nFar);
    };
    group.add(mesh);
  }
  for (const kg of cache.values()) kg?.dispose();
  return group;
}

// ---------------------------------------------------------------- the shore's boulders
/** a boulder for an island site: `r` and `h` are its collider (a cylinder on the piece's origin) */
export interface ShoreRock { name: string; m: THREE.Matrix4; tint: number; x: number; y: number; z: number; r: number; h: number }
const BOULDER: Record<string, [number, number]> = { 'shore-boulder-a': [1.25, 2.2], 'shore-boulder-b': [0.85, 1.4], 'shore-boulder-c': [1.3, 1.3] };
/** where the big boulders stand: [x, z, piece (a, b, c), scale, yaw], by island; each is set on the land there */
const SHORE: Partial<Record<IsleId, { tint: number[]; at: [number, number, string, number, number][] }>> = {
  // the camp's beach: the big grey boulder in the shallows west of the jetty, its two mates, and a pair by the east rocks
  driftwood: { tint: [0x9a94a8, 0x8c8698, 0xa8a0ae], at: [[-67.4, 115.0, 'a', 1.0, 0.6], [-70.6, 116.4, 'b', 0.8, 2.1], [-88, 113, 'c', 1.0, 1.2], [-90.5, 111.2, 'b', 0.8, 0.3], [-48.5, 106.5, 'c', 0.9, 2.6]] },
};

export function shoreRocks(g: G, isle: IsleId): ShoreRock[] {
  const S = SHORE[isle];
  if (!S) return [];
  return S.at.map(([x, z, v, s, yaw], i) => {
    const name = `shore-boulder-${v}`, y = Math.min(g(x - 0.8, z), g(x + 0.8, z), g(x, z - 0.8), g(x, z + 0.8)) - 0.12 * s, [r, h] = BOULDER[name];
    return { name, m: T(x, y, z, 0, yaw, 0, s), tint: S.tint[i % S.tint.length], x, y, z, r: r * s, h: h * s };
  });
}

// The land a long way off, on a phone. Every chunk of the islands was drawn whole at any distance: at the quay 170k
// triangles of a frame's 690k were land, most of it across the water. A phone's chip puts a frame's triangles in memory
// before it draws them, and its driver keeps what the worst frame so far asked for (measured: a page that went from a
// million a frame to a hundred thousand held on to all of it), so one heavy frame is paid for until the page is closed.
// Each chunk gets a second index list over the same corners, no more than FAR_ERR out of place, and is drawn from it
// past FAR_LAND metres. A chunk's own border is not touched, so there is no crack beside one drawn whole.
// Made behind the loading screen, before the first frame is drawn (Gfx.warm).

import * as THREE from 'three';
import type { Cut } from './farCut';
import { within } from './fetchPacked';

/** metres from the lens to the nearest of a chunk's ball, and how far a far chunk's face may stand from the true one (m) */
export const FAR_LAND = 75, FAR_ERR = 0.4;
/** the same line for a village, which is drawn far off as what casts its shadow (sites.ts): its plain shapes */
const FAR_VILLAGE = 130, VILLAGE_ERR = 0.1; // (its posts and spars are thin: at the land's own error the wreck was gone)
/** how far a chunk's face may stand from the true one where it only casts (m): well inside the shadow's own bias (sky.ts) */
const CAST_ERR = 0.08;
/** a chunk of fewer triangles is left as it is */
const FEW = 600;
/** how much sooner the far forms are drawn: under 1 on a phone that has closed the page before (game/phone.ts lighten) */
export const NEARER = { k: 1 };
/** the share of its surface a far form must still have: the simplifier may drop a whole thin sheet (a hull's side) and call it no error */
const SURFACE = 0.85;
/** a chunk that takes this long (ms) is not coming, and the rest is left whole */
const SLOW = 20_000;

/** the surface of some triangles (m²) */
export function surface(P: ArrayLike<number>, idx: ArrayLike<number>): number {
  let s = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[c] - P[a], v = P[c + 1] - P[a + 1], w = P[c + 2] - P[a + 2];
    s += Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u) / 2;
  }
  return s;
}

/** The far form of a still geometry (of its first `to` corners, the first `plain` of them kept as they are): the same
 *  corners, fewer triangles. Null where it would hardly gain, or lose what is seen. */
export async function farForm(cut: Cut, g: THREE.BufferGeometry, err = FAR_ERR, to = Infinity, plain = 0): Promise<THREE.BufferGeometry | null> {
  const P = g.attributes.position as THREE.BufferAttribute, C = g.attributes.color as THREE.BufferAttribute | undefined, n = P.count;
  if (!(P.array instanceof Float32Array) || P.itemSize !== 3 || (P as unknown as { isInterleavedBufferAttribute?: boolean }).isInterleavedBufferAttribute) return null;
  const whole = g.index ? new Uint32Array(g.index.array.slice(0, Math.min(to, g.index.count))) : Uint32Array.from({ length: Math.min(to, n) }, (_, i) => i);
  if (whole.length / 3 < FEW) return null;
  // (the paint counts as well as the shape: a beach's edge and a path stay where they are)
  const paint = new Float32Array(n * 3);
  if (C) for (let i = 0; i < n; i++) { paint[i * 3] = C.getX(i); paint[i * 3 + 1] = C.getY(i); paint[i * 3 + 2] = C.getZ(i); }
  const rest = whole.slice(plain), was = surface(P.array, rest), less = await cut(rest, P.array, paint, err); // (`rest` and `paint` may be handed over: not read again)
  if (surface(P.array, less) < was * SURFACE) return null;
  const idx = new Uint32Array(plain + less.length); idx.set(whole.subarray(0, plain)); idx.set(less, plain);
  if (!idx.length || idx.length > whole.length * 0.7) return null;
  const far = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) far.setAttribute(k, a);
  far.setIndex(new THREE.BufferAttribute(n > 65535 ? idx : new Uint16Array(idx), 1));
  far.boundingSphere = g.boundingSphere; far.boundingBox = g.boundingBox;
  return far;
}

/** The shadow pass asks for shape alone: a chunk casts from a plainer list of its own corners, kept behind the whole one
 *  in its index. Returns the triangles saved in that pass. */
export async function castPlain(cut: Cut, mesh: THREE.Mesh, err = CAST_ERR): Promise<number> {
  const g = mesh.geometry, P = g.attributes.position as THREE.BufferAttribute;
  if (!mesh.castShadow || !g.index || g.drawRange.start || g.drawRange.count !== Infinity || !(P.array instanceof Float32Array) || P.itemSize !== 3) return 0;
  const n = g.index.count;
  if (n / 3 < FEW) return 0;
  const idx = await cut(new Uint32Array(g.index.array), P.array, null, err);
  if (!idx.length || idx.length > n * 0.7) return 0;
  const both = new (g.index.array.constructor as Uint32ArrayConstructor)(n + idx.length);
  both.set(g.index.array); both.set(idx, n);
  g.setIndex(new THREE.BufferAttribute(both, 1)); g.setDrawRange(0, n);
  mesh.onBeforeShadow = () => { g.setDrawRange(n, idx.length); };
  mesh.onAfterShadow = () => { g.setDrawRange(0, n); };
  return (n - idx.length) / 3;
}

/** Draw `mesh` from `far` past `line` metres, and from its own geometry again a tenth closer in (no flicker at the line). */
export function swapFar(mesh: THREE.Mesh, far: THREE.BufferGeometry, line = FAR_LAND): void {
  const near = mesh.geometry, { center: c, radius: r } = near.boundingSphere!, was = mesh.onBeforeRender;
  let isFar = false;
  // (the geometry changes as it is drawn, so it shows a frame later. Nothing this far off is in the shadow map)
  mesh.onBeforeRender = function (...a) {
    was.apply(this, a);
    const e = a[2].matrixWorld.elements, want = Math.hypot(e[12] - c.x, e[13] - c.y, e[14] - c.z) - r > line * NEARER.k * (isFar ? 0.9 : 1);
    if (want !== isFar) { isFar = want; mesh.geometry = want ? far : near; }
  };
  mesh.userData.lod = { near, far }; // (lostContext.ts lets go of both)
}

const STILL = new THREE.Matrix4();

/** Every still chunk of the land under `groups`. Resolves with the triangles there were, those far off, and those the shadow pass is spared. */
export async function farLand(groups: THREE.Object3D[]): Promise<{ whole: number; far: number; cast: number }> {
  const w = new Worker(new URL('./farWorker.ts', import.meta.url), { type: 'module' });
  // (one at a time, so there is only ever one chunk's copy over there)
  const cut: Cut = (idx, pos, paint, err) => within(new Promise<Uint32Array>((yes, no) => {
    w.onmessage = (e: MessageEvent<Uint32Array>) => yes(e.data); w.onerror = (e) => no(new Error(e.message || 'the worker did not start'));
    w.postMessage({ idx, pos, paint, err }, paint ? [idx.buffer, paint.buffer] : [idx.buffer]);
  }), SLOW);
  try { return await each(groups, cut); } finally { w.terminate(); }
}

async function each(groups: THREE.Object3D[], cut: Cut): Promise<{ whole: number; far: number; cast: number }> {
  const sum = { whole: 0, far: 0, cast: 0 };
  for (const g of groups) for (const o of [...g.children]) {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || (m as unknown as THREE.SkinnedMesh).isSkinnedMesh || !m.geometry.attributes.color || !m.geometry.boundingSphere) continue;
    // (beside the land: the bridges, rides and ladders, in tiles like it, laid down where they stand. What moves is not here)
    if (g.parent?.type === 'Scene' && !g.name && (!m.geometry.attributes.aTile || !m.matrixWorld.equals(STILL))) continue;
    // (a site laid out of the kit is drawn by ranges, sites.ts: far off, up to the end of what casts)
    const castTo = m.geometry.userData.castTo as number | undefined;
    if (m.geometry.boundingSphere.radius > 150 || (castTo === undefined && (m.geometry.drawRange.start || m.geometry.drawRange.count !== Infinity))) continue;
    const far = await farForm(cut, m.geometry, castTo === undefined ? FAR_ERR : VILLAGE_ERR, castTo, castTo === undefined ? 0 : (m.geometry.userData.shadowOnly as number | undefined)); // (a village's stand-ins are plain already)
    if (castTo === undefined) sum.cast += await castPlain(cut, m);
    if (!far) continue;
    sum.whole += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; sum.far += far.index!.count / 3;
    swapFar(m, far, castTo === undefined ? FAR_LAND : FAR_VILLAGE);
  }
  return sum;
}

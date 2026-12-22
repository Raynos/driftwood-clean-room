// A phone holds the still land twice, once in the page and once on the graphics side. weld.ts says each corner once; here
// a corner is said in fewer bytes, and both are done to each part as soon as it is made (Game.create), so that the loose
// corners of the land, the sites and the cliffs are never all held at once.

import * as THREE from 'three';
import { weld } from './weld';

/** `a` as another kind of number, each corner padded to a multiple of four bytes (a chip that cannot step by 3 or 6 makes itself a second copy). */
function padded(a: THREE.BufferAttribute, T: Uint16ArrayConstructor | Int8ArrayConstructor, of: (v: number) => number, normalized: boolean): THREE.InterleavedBufferAttribute {
  const n = a.count, k = a.itemSize, W = 4, out = new T(n * W), src = a.array;
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) out[i * W + j] = of(src[i * k + j]);
  return new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(out, W), k, 0, normalized);
}

function bytesOf(g: THREE.BufferGeometry): number {
  let b = g.index?.array.byteLength ?? 0;
  for (const a of Object.values(g.attributes)) b += ((a as THREE.InterleavedBufferAttribute).data ?? (a as THREE.BufferAttribute)).array.byteLength;
  return b;
}

/**
 * A still geometry's directions in 8 bits and its paint in 16, where both were 32: 24 bytes a corner become 12. Paint that
 * glows (over 1) goes as half floats. A tile or a stair's nose that is nothing on every corner is left out (it reads as 0).
 * Places stay as they are: the camera's sight lines read them. For what is never written again. Returns the bytes saved.
 */
export function slim(g: THREE.BufferGeometry): number {
  const was = bytesOf(g);
  const plain = (n: string): THREE.BufferAttribute | null => { const a = g.attributes[n] as THREE.BufferAttribute | undefined; return a && ArrayBuffer.isView(a.array) && !(a as { isInterleavedBufferAttribute?: boolean }).isInterleavedBufferAttribute ? a : null; };
  const N = plain('normal'), C = plain('color');
  if (N?.itemSize === 3) {
    if (N.array instanceof Float32Array) g.setAttribute('normal', padded(N, Int8Array, (v) => Math.round(Math.max(-1, Math.min(1, v)) * 127), true));
    else if (N.array instanceof Int8Array && N.normalized) g.setAttribute('normal', padded(N, Int8Array, (v) => v, true));
  }
  if (C?.itemSize === 3 && C.array instanceof Float32Array) {
    let lo = 0, hi = 0;
    for (const v of C.array) { if (v < lo) lo = v; if (v > hi) hi = v; }
    if (lo >= 0 && hi <= 1) g.setAttribute('color', padded(C, Uint16Array, (v) => Math.round(v * 65535), true));
    else {
      const half = padded(C, Uint16Array, THREE.DataUtils.toHalfFloat, false);
      (half.data as unknown as { isFloat16BufferAttribute: boolean }).isFloat16BufferAttribute = true; // (what tells three.js that the 16 bits are a half float)
      g.setAttribute('color', half);
    }
  }
  for (const n of ['aTile', 'aNose']) { const a = plain(n); if (a && !(a.array as Uint8Array).some((v) => v !== 0)) g.deleteAttribute(n); }
  return was - bytesOf(g);
}

const tight = new WeakSet<THREE.BufferGeometry>();
/** Weld and slim every still mesh under `roots`, a few at a time: the loading screen moves on between them. One that is done already is passed over. */
export async function tighten(roots: Iterable<THREE.Object3D>): Promise<void> {
  const all = new Set<THREE.BufferGeometry>();
  for (const r of roots) r.traverse((o) => { const m = o as THREE.InstancedMesh; if (m.isMesh && !m.isInstancedMesh && !(o as THREE.SkinnedMesh).isSkinnedMesh && !tight.has(m.geometry)) all.add(m.geometry); });
  let t = performance.now();
  for (const g of all) {
    tight.add(g); weld(g); slim(g);
    if (performance.now() - t > 30) { await new Promise((f) => setTimeout(f)); t = performance.now(); }
  }
}

// What is built in code and what is laid out of the kit comes as loose triangles: three corners each, 49 bytes a corner,
// and most corners said three to six times. That was 160 MB for the land and its sites, once in the page and once on the
// graphics side. Here the corners that are the same to the bit are said once. What is drawn is the same: the same
// triangles in the same order (so a draw range that counts corners counts the same with an index), each corner shaded once.

import * as THREE from 'three';

/** Give a loose geometry an index. One that has one already, or would hardly gain, is left as it is. Returns the bytes saved. */
export function weld(g: THREE.BufferGeometry): number {
  if (g.index) return 0;
  const attrs = Object.entries(g.attributes) as [string, THREE.BufferAttribute][], n = attrs[0]?.[1].count ?? 0;
  if (n < 300 || attrs.some(([, a]) => !ArrayBuffer.isView(a.array) || a.count !== n)) return 0;
  // each corner as a row of words, all its attributes side by side: one array to hash and compare
  const parts = attrs.map(([, a]) => {
    const T = a.array as Float32Array, w = a.itemSize * T.BYTES_PER_ELEMENT, words = w % 4 === 0 && T.byteOffset % 4 === 0;
    return words ? { v: new Uint32Array(T.buffer, T.byteOffset, (n * w) / 4), k: w / 4, bytes: w } : { v: new Uint8Array(T.buffer, T.byteOffset, n * w), k: w, bytes: w };
  });
  const W = parts.reduce((s, p) => s + p.k, 0), R = new Uint32Array(n * W);
  let at = 0;
  for (const { v, k } of parts) { for (let j = 0; j < k; j++) for (let i = 0, s = j, o = at + j; i < n; i++, s += k, o += W) R[o] = v[s]; at += k; }
  let bits = 4; while (1 << bits < n * 1.5) bits++;
  const mask = (1 << bits) - 1, table = new Int32Array(1 << bits).fill(-1), of = new Uint32Array(n), first = new Uint32Array(n);
  let m = 0;
  for (let i = 0, r = 0; i < n; i++, r += W) {
    let h = 0x9e3779b9;
    for (let j = r, e = r + W; j < e; j++) { h = Math.imul(h ^ R[j], 0x85ebca6b); h ^= h >>> 15; }
    h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 13;
    for (let s = h & mask; ; s = (s + 1) & mask) {
      const q = table[s];
      if (q < 0) { table[s] = m; first[m] = i; of[i] = m++; break; }
      let a = r, b = first[q] * W; const e = r + W;
      while (a < e && R[a] === R[b]) { a++; b++; }
      if (a === e) { of[i] = q; break; }
    }
  }
  const size = parts.reduce((s, p) => s + p.bytes, 0), wide = m > 65535 ? 4 : 2, saved = (n - m) * size - n * wide;
  if (saved < 0.1 * n * size) return 0;
  for (const [name, a] of attrs) {
    const src = a.array as Float32Array, k = a.itemSize, dst = new (src.constructor as Float32ArrayConstructor)(m * k);
    for (let i = 0; i < m; i++) for (let j = 0, s = first[i] * k; j < k; j++) dst[i * k + j] = src[s + j];
    g.setAttribute(name, new THREE.BufferAttribute(dst, k, a.normalized));
  }
  g.setIndex(new THREE.BufferAttribute(wide === 4 ? of : new Uint16Array(of), 1));
  return saved;
}

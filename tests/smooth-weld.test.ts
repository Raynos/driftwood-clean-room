// The land and its sites said once a corner (src/render/weld.ts): the same triangles in the same order, to the bit, in less.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { weld } from '../src/render/weld';
import { rng } from '../src/world/noise';

const loose = (g: THREE.BufferGeometry): Record<string, number[]> => Object.fromEntries(Object.entries(g.attributes).map(([n, a]) => { const out: number[] = [], c = g.index ? g.index.count : a.count; for (let i = 0; i < c; i++) { const v = g.index ? g.index.getX(i) : i; for (let k = 0; k < a.itemSize; k++) out.push((a.array as Float32Array)[v * a.itemSize + k]); } return [n, out]; }));

describe('weld', () => {
  it('draws the same corners in the same order, and says each once', () => {
    const g = new THREE.TorusKnotGeometry(1, 0.3, 60, 12).toNonIndexed(), n = g.getAttribute('position').count, tile = new Uint8Array(n), R = rng(3);
    for (let i = 0; i < n; i += 3) tile[i] = tile[i + 1] = tile[i + 2] = Math.floor(R() * 2);
    g.setAttribute('aTile', new THREE.BufferAttribute(tile, 1)); g.setDrawRange(300, 900);
    const was = loose(g), bytes = weld(g);
    expect(bytes).toBeGreaterThan(0);
    expect(loose(g)).toEqual(was);
    expect(g.drawRange).toEqual({ start: 300, count: 900 });
    expect(g.index!.count).toBe(n); expect(g.getAttribute('position').count).toBeLessThan(n * 0.6);
    const seen = new Set<string>(), a = Object.values(g.attributes);
    for (let i = 0; i < a[0].count; i++) seen.add(a.map((q) => Array.from({ length: q.itemSize }, (_, k) => (q.array as Float32Array)[i * q.itemSize + k])).join('|'));
    expect(seen.size).toBe(a[0].count);
  });
  it('leaves what has an index or no corner twice', () => {
    const boxes = new THREE.BoxGeometry(); expect(weld(boxes)).toBe(0);
    const R = rng(8), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: 2700 }, () => R()), 3));
    expect(weld(g)).toBe(0); expect(g.index).toBeNull();
  });
});

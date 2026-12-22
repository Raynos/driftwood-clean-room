// The still land in fewer bytes (src/render/slim.ts): the same picture to a two-hundredth of a direction and a shade nobody can tell.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { slim, tighten } from '../src/render/slim';

const made = (glow: boolean): THREE.BufferGeometry => {
  const g = new THREE.TorusKnotGeometry(1, 0.3, 60, 12).toNonIndexed(), n = g.getAttribute('position').count, col = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) col[i] = ((i * 37) % 101) / 100 * (glow ? 2.4 : 1);
  g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aTile', new THREE.BufferAttribute(new Uint8Array(n).fill(3), 1)); g.setAttribute('aNose', new THREE.BufferAttribute(new Uint8Array(n), 1, true));
  return g;
};

describe('slim', () => {
  for (const glow of [false, true]) it(`says directions and ${glow ? 'glowing ' : ''}paint in half the bytes, four to a step`, () => {
    const g = made(glow), N = g.getAttribute('normal').clone(), C = g.getAttribute('color').clone(), P = g.getAttribute('position'), n = N.count;
    expect(slim(g)).toBe(n * (24 - 12 + 1)); // (and the stair's nose, which was nothing anywhere)
    const n2 = g.getAttribute('normal') as THREE.InterleavedBufferAttribute, c2 = g.getAttribute('color') as THREE.InterleavedBufferAttribute, half = !!(c2.data as unknown as { isFloat16BufferAttribute?: boolean }).isFloat16BufferAttribute;
    expect(half).toBe(glow); expect(g.getAttribute('position')).toBe(P); expect(g.getAttribute('aNose')).toBeUndefined(); expect(g.getAttribute('aTile')).toBeDefined();
    for (const a of [n2, c2]) { expect(a.itemSize).toBe(3); expect((a.data.stride * a.data.array.BYTES_PER_ELEMENT) % 4).toBe(0); }
    const paint = (i: number, k: number): number => { const v = c2.data.array[i * 4 + k]; return half ? THREE.DataUtils.fromHalfFloat(v) : v / 65535; };
    let dn = 0, dc = 0;
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { dn = Math.max(dn, Math.abs(n2.getComponent(i, k) - N.getComponent(i, k))); dc = Math.max(dc, Math.abs(paint(i, k) - C.getComponent(i, k)) / Math.max(1, C.getComponent(i, k))); }
    expect(dn).toBeLessThan(0.0045); expect(dc).toBeLessThan(0.001);
    expect(slim(g)).toBe(0); // (done once)
  });
  it('goes through everything still, once, and leaves crowds and bodies alone', async () => {
    const root = new THREE.Group(), a = new THREE.Mesh(made(false).deleteAttribute('color')), crowd = new THREE.InstancedMesh(made(false), undefined, 2), body = new THREE.SkinnedMesh(made(false));
    root.add(a, crowd, body); await tighten([root]);
    expect(a.geometry.index).not.toBeNull(); expect(a.geometry.getAttribute('normal')).toHaveProperty('isInterleavedBufferAttribute', true);
    for (const m of [crowd, body]) expect(m.geometry.index).toBeNull();
    const kept = a.geometry.getAttribute('normal'); await tighten([root]); expect(a.geometry.getAttribute('normal')).toBe(kept);
  });
});

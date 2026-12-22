import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { cutter, type Cut } from '../src/render/farCut';
import { castPlain, FAR_ERR, farForm, surface, swapFar } from '../src/render/farLand';
import { forgetLost } from '../src/render/lostContext';
import { weld } from '../src/render/weld';

/** a chunk of rolling ground, every triangle with its own paint, as terrainMesh.ts makes them */
function chunk(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], N = 40, h = (x: number, z: number): number => Math.sin(x * 0.12) * 1.5 + Math.cos(z * 0.09);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) for (const t of [[0, 0, 0, 1, 1, 1], [0, 0, 1, 1, 1, 0]]) for (let k = 0; k < 6; k += 2) { const x = i + t[k], z = j + t[k + 1], g = 0.4 + 0.02 * ((i * 7 + j * 3) % 3); pos.push(x, h(x, z), z); col.push(g, g, g); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  weld(g); g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

describe('the land far off (farLand.ts)', async () => {
  const cut = await cutter(), g = chunk(), far = (await farForm(cut, g))!;
  it('is a few of the same corners, near where they were', () => {
    expect(far.index!.count).toBeLessThan((g.index?.count ?? g.attributes.position.count) * 0.4);
    expect(far.attributes.position).toBe(g.attributes.position);
    const m = new THREE.Mesh(far, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster();
    for (let i = 0; i < 60; i++) {
      const x = 1 + ((i * 7.3) % 38), z = 1 + ((i * 3.1) % 38);
      ray.set(new THREE.Vector3(x, 50, z), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObject(m)[0]; expect(hit, `a hole at ${x}, ${z}`).toBeTruthy();
      expect(Math.abs(hit.point.y - (Math.sin(x * 0.12) * 1.5 + Math.cos(z * 0.09)))).toBeLessThan(FAR_ERR * 2);
    }
  });
  it('keeps its border to the corner, so no crack shows beside a whole one', () => {
    const edge = (q: THREE.BufferGeometry): Set<string> => { const P = q.attributes.position, s = new Set<string>(), ix = q.index!; for (let i = 0; i < ix.count; i++) { const k = ix.getX(i), x = P.getX(k), z = P.getZ(k); if (x === 0 || z === 0 || x === 40 || z === 40) s.add(`${x},${z}`); } return s; };
    expect([...edge(far)].sort()).toEqual([...edge(g)].sort());
  });
  it('keeps a village\'s plain stand-ins as they are, and is not made at all where the simplifier would drop what is seen', async () => {
    const q = chunk(), n = q.index!.count, plain = 300, f = (await farForm(cut, q, FAR_ERR, n, plain))!;
    expect([...f.index!.array.slice(0, plain)]).toEqual([...q.index!.array.slice(0, plain)]);
    expect(surface(f.attributes.position.array, f.index!.array)).toBeGreaterThan(surface(q.attributes.position.array, q.index!.array) * 0.85);
    // (a simplifier that loses half of it, as the real one lost the wreck's two sides)
    const bad: Cut = (ix) => ix.slice(0, Math.floor(ix.length / 6) * 3);
    expect(await farForm(bad, q)).toBeNull();
  });
  it('casts from a plainer list of the same corners, and is drawn from the whole one', async () => {
    const q = chunk(), m = new THREE.Mesh(q, new THREE.MeshBasicMaterial()), n = q.index!.count, whole = [...q.index!.array];
    expect(await castPlain(cut, m)).toBe(0); m.castShadow = true;
    expect(await castPlain(cut, m)).toBeGreaterThan(n / 3 / 2);
    expect(q.drawRange).toEqual({ start: 0, count: n }); expect([...q.index!.array.slice(0, n)]).toEqual(whole);
    m.onBeforeShadow(null as never, null as never, null as never, null as never, q, null as never, null as never);
    expect(q.drawRange.start).toBe(n); expect(q.drawRange.count).toBe(q.index!.count - n);
    m.onAfterShadow(null as never, null as never, null as never, null as never, q, null as never, null as never);
    expect(q.drawRange).toEqual({ start: 0, count: n });
  });
  it('is drawn past the line, whole again closer in, and both are let go with a lost context', () => {
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial()), cam = new THREE.PerspectiveCamera(), c = g.boundingSphere!.center, r = g.boundingSphere!.radius;
    swapFar(m, far, 75);
    const at = (d: number): THREE.BufferGeometry => { cam.position.set(c.x + r + d, c.y, c.z); cam.updateMatrixWorld(); m.onBeforeRender(null as never, null as never, cam, g, m.material as never, null as never); return m.geometry; };
    expect(at(60)).toBe(g); expect(at(80)).toBe(far); expect(at(72)).toBe(far); expect(at(60)).toBe(g);
    const told: unknown[] = []; for (const q of [g, far]) q.addEventListener('dispose', () => told.push(q));
    forgetLost(m); expect(new Set(told)).toEqual(new Set([g, far]));
  });
});

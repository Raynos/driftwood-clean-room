// A lost graphics context leaves nothing of itself behind (src/render/lostContext.ts): each thing drawn lets go of the old parts once.
import { expect, it } from 'vitest';
import * as THREE from 'three';
import { forgetLost } from '../src/render/lostContext';

it('tells every geometry, material and picture in the scene, hidden or shared, once', () => {
  const root = new THREE.Group(), g = new THREE.BufferGeometry(), map = new THREE.Texture(), own = new THREE.Texture(), n = new Map<unknown, number>();
  const a = new THREE.MeshBasicMaterial({ map }), b = new THREE.ShaderMaterial({ uniforms: { t: { value: own }, k: { value: 1 } } });
  const many = new THREE.InstancedMesh(g, [a, b], 2), one = new THREE.Mesh(g, a); one.visible = false; root.add(many, new THREE.Group().add(one));
  for (const x of [g, map, own, a, b, many] as THREE.EventDispatcher<{ dispose: object }>[]) x.addEventListener('dispose', () => n.set(x, (n.get(x) ?? 0) + 1));
  expect(forgetLost(root)).toBe(6);
  expect([...n.values()]).toEqual([1, 1, 1, 1, 1, 1]);
});

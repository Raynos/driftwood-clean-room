// One of each kind of thing that comes into the world in the middle of play, so that its shader is compiled behind the
// loading screen and not at the first sight of it (a phone stops 20 to 80 ms for each). What is drawn is a sliver at
// the lens's own place: the point is the program. They stay for good, unseen: three deletes a program with the last
// material that used it, and the last crab of a fight would take the crabs' shader with it.
//   tools/smooth/hitch.mjs names every program that is still compiled in play.

import * as THREE from 'three';
import { markFigure, toonMaterial } from './toon';
import { addScreenDoor } from './screenDoor';
import { charMaterial, faceUniforms, outlineMaterial } from './models/charMaterial';
import { charHull, charSkin } from './chars/charMat';
import { foeHull, foeSkin } from './foes/mat';

/** a triangle with every attribute a body has */
function sliver(skinned: boolean, extra: Record<string, number>): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), put = (n: string, k: number, v = 0): void => { g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(3 * k).fill(v), k)); };
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0.001, 0, 0, 0, 0.001, 0]), 3));
  put('normal', 3, 0.577);
  for (const [n, k] of Object.entries(extra)) put(n, k, 1);
  if (skinned) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(12), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), 4)); }
  return g;
}

export function specimens(): THREE.Group {
  const all = new THREE.Group(); all.name = 'specimens';
  const map = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); map.colorSpace = THREE.SRGBColorSpace; map.needsUpdate = true;
  const add = (mat: THREE.Material, g: THREE.BufferGeometry, o: { figure?: boolean; door?: boolean; how?: 'skin' | 'many' } = {}): void => {
    let m: THREE.Mesh;
    if (o.how === 'skin') { const b = new THREE.Bone(), s = new THREE.SkinnedMesh(g, mat); s.add(b); s.bind(new THREE.Skeleton([b])); m = s; } else if (o.how === 'many') { const i = new THREE.InstancedMesh(g, mat, 1); i.setMatrixAt(0, new THREE.Matrix4()); m = i; } else m = new THREE.Mesh(g, mat);
    if (o.figure) markFigure(m);
    if (o.door) addScreenDoor(mat);
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; all.add(m);
  };
  const skin = { how: 'skin', figure: true } as const;
  // V2's bodies: people and creatures, folk (cut where they stand before the lens), and the ones of glass
  const v2 = sliver(true, { color: 3, aChar: 4, aTex: 3, aBake: 2 }), body = (glass = false): THREE.Material => { const m = charMaterial(faceUniforms(null)); m.transparent = glass; return m; };
  add(body(), v2, skin); add(body(), v2, { ...skin, door: true }); add(body(true), v2, skin); add(outlineMaterial(), v2, skin);
  // V3's people and creatures
  const v3 = sliver(true, { uv: 2, _mark: 4, _hull: 4 }), painted = sliver(true, { uv: 2, _mark: 4, _hull: 4, color: 4 });
  for (const g of [v3, painted]) for (const door of [false, true]) add(charSkin(map, g === painted, true).material, g, { ...skin, door });
  add(charHull(map), v3, { how: 'skin' }); add(charHull(map, true), v3, { how: 'skin' });
  add(foeSkin(map, 20, 0xffffff).material, v3, skin); add(foeHull(map, 20, 0.02), v3, { how: 'skin' });
  // things held, thrown, dropped and built: painted by the vertex, one face or both, alone or by the hundred
  const prop = sliver(false, { color: 3 });
  for (const side of [THREE.FrontSide, THREE.DoubleSide] as const) for (const how of [undefined, 'many'] as const) for (const figure of [false, true]) add(toonMaterial({ side }), prop, { how, figure });
  return all;
}

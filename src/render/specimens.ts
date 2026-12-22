// One of each kind of thing that comes into the world in the middle of play, so that its shader is compiled behind the
// loading screen and not at the first sight of it (a phone stops 20 to 80 ms for each). What is drawn is a sliver at
// the lens's own place: the point is the program. They stay for good, unseen: three deletes a program with the last
// material that used it, and the last crab of a fight would take the crabs' shader with it.
//   tools/smooth/hitch.mjs names every program that is still compiled in play.

import * as THREE from 'three';
import { glowMaterial, markFigure, toonMaterial } from './toon';
import { markMaterial } from './fx/groundMarks';
import { currentMaterial } from './currentFx';
import { columnMat } from './worldFx';
import { Trail, type Vfx } from './vfx';
import { Signal } from '../game/life/signal';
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

type How = 'skin' | 'many' | 'many coloured';
function mesh(mat: THREE.Material, g: THREE.BufferGeometry, how?: How): THREE.Mesh {
  let m: THREE.Mesh;
  if (how === 'skin') { const b = new THREE.Bone(), s = new THREE.SkinnedMesh(g, mat); s.add(b); s.bind(new THREE.Skeleton([b])); m = s; } else if (how) { const i = new THREE.InstancedMesh(g, mat, 1); i.setMatrixAt(0, new THREE.Matrix4()); if (how === 'many coloured') i.setColorAt(0, new THREE.Color()); m = i; } else m = new THREE.Mesh(g, mat);
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  return m;
}
const white = (): THREE.DataTexture => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };

/**
 * The shadow pass has one material for everything, and three gives it a shader for each way a thing is made (alone, by
 * the hundred, on bones) and faced, and one more for each of those with a picture on it. Each is drawn here by a copy of its own.
 */
export function shadowSpecimens(): THREE.Group {
  const all = new THREE.Group(), map = white(); all.name = 'shadow specimens';
  for (const how of [undefined, 'many', 'many coloured', 'skin'] as const) for (const side of [THREE.FrontSide, THREE.BackSide, THREE.DoubleSide] as const) for (const pic of how === 'skin' ? [null, map] : [null]) {
    const m = mesh(new THREE.MeshBasicMaterial({ side, map: pic }), sliver(how === 'skin', { color: 3, uv: 2 }), how); m.customDepthMaterial = new THREE.MeshDepthMaterial(); all.add(m);
  }
  return all;
}

export function specimens(): THREE.Group {
  const all = new THREE.Group(); all.name = 'specimens';
  const map = white();
  const add = (mat: THREE.Material, g: THREE.BufferGeometry, o: { figure?: boolean; door?: boolean; how?: How } = {}): void => {
    const m = mesh(mat, g, o.how);
    if (o.figure) markFigure(m);
    if (o.door) addScreenDoor(mat);
    all.add(m);
  };
  const skin = { how: 'skin', figure: true } as const;
  // V2's bodies: people and creatures, folk (cut where they stand before the lens), and the ones of glass
  const v2 = sliver(true, { color: 3, aChar: 4, aTex: 3, aBake: 2 }), body = (glass = false): THREE.Material => { const m = charMaterial(faceUniforms(null)); m.transparent = glass; return m; };
  add(body(), v2, skin); add(body(), v2, { how: 'skin' }); add(body(), v2, { ...skin, door: true }); add(body(true), v2, skin); add(outlineMaterial(), v2, skin);
  // V3's people and creatures
  const v3 = sliver(true, { uv: 2, _mark: 4, _hull: 4 }), painted = sliver(true, { uv: 2, _mark: 4, _hull: 4, color: 4 });
  for (const g of [v3, painted]) for (const door of [false, true]) add(charSkin(map, g === painted, true).material, g, { ...skin, door });
  add(charHull(map), v3, { how: 'skin' }); add(charHull(map, true), v3, { how: 'skin' });
  for (const figure of [true, false]) add(foeSkin(map, 20, 0xffffff).material, v3, { how: 'skin', figure }); add(foeHull(map, 20, 0.02), v3, { how: 'skin' });
  // things held, thrown, dropped and built: painted by the vertex, one face or both, alone or by the hundred
  const prop = sliver(false, { color: 3 });
  for (const side of [THREE.FrontSide, THREE.DoubleSide] as const) for (const how of [undefined, 'many', 'many coloured'] as const) for (const figure of [false, true]) add(toonMaterial({ side }), prop, { how, figure });
  // lights: lamps, shots and sparks, of one colour or painted; bolts and threads, whose shape comes later
  for (const side of [THREE.FrontSide, THREE.DoubleSide] as const) for (const vertexColors of [false, true]) for (const transparent of [false, true]) add(glowMaterial({ side, vertexColors, transparent }), prop);
  const thread = new THREE.BufferGeometry(); thread.setAttribute('position', prop.getAttribute('position'));
  for (const g of [prop, thread]) for (const side of [THREE.FrontSide, THREE.DoubleSide] as const) for (const transparent of [false, true]) add(new THREE.MeshBasicMaterial({ side, transparent, depthWrite: !transparent }), g);
  add(columnMat(0, 0, 1, 1, 1, 1), thread); // (a vent's or a fall's column)
  const trail = new Trail().mesh; add(trail.material as THREE.Material, trail.geometry); // (the light a blade leaves)
  const call = new Signal({} as Vfx).mesh; add(call.material as THREE.Material, call.geometry); // (the pillar over a happening)
  // the net on the floor under a blow that is coming, and the ribbons of a current
  const v4 = () => ({ value: new THREE.Vector4() }), one = () => ({ value: 0 });
  add(markMaterial({ uAt: v4(), uShape: v4(), uColor: { value: new THREE.Color() }, uOut: one(), uGhost: one() }), thread);
  add(currentMaterial({ uT: one(), uK: one(), uSpeed: one(), uLen: one() }), thread);
  return all;
}

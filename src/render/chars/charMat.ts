// (first cut: the plain figure's skin; the drawn face, hair shine and warm skin edge follow with the hero)
import * as THREE from 'three';
import { toonMaterial } from '../toon';
import type { FaceRig } from './faceRig';

export interface SkinUniforms { uF0: { value: THREE.Vector4 } }
export function charSkin(map: THREE.Texture | null, vertexColors: boolean): { material: THREE.MeshLambertMaterial; uniforms: SkinUniforms } {
  const material = toonMaterial({ rim: 0.75, flat: false, vertexColors }); material.map = map;
  return { material, uniforms: { uF0: { value: new THREE.Vector4() } } };
}
export function charHull(_map: THREE.Texture | null): THREE.Material { return new THREE.MeshBasicMaterial({ color: 0x201010, side: THREE.BackSide }); }
export function faceBind(_u: SkinUniforms, _f: FaceRig): void { /* */ }

// A V3 creature's body in the scene: skeleton, skin, ink hull. It takes a Pose and shows it. It stands in for a V2 `Rig`
// where actors.ts asks for one (flash, tint, dispose).

import { worn } from '../worn';
import * as THREE from 'three';
import type { Pose } from '../chars/clips';
import type { FoeKit } from './load';
import { foeHull, foeSkin, type FoeUniforms } from './mat';

export class FoeBody {
  readonly root = new THREE.Group();
  readonly bones: THREE.Bone[] = [];
  readonly bone: Record<string, THREE.Bone> = {};
  readonly mesh: THREE.SkinnedMesh;
  readonly hull: THREE.SkinnedMesh;
  readonly material: THREE.MeshLambertMaterial;
  readonly uniforms: FoeUniforms;
  readonly geometry: THREE.BufferGeometry;
  private flashT = 0; private tint = new THREE.Color(0, 0, 0);

  /** `reach`: a sphere round every pose (m); `inkTo`: how far out it wears its own line; `ink`: the line's fattest (m) */
  constructor(kit: FoeKit, o: { reach: number; inkTo: number; ink: number; wound: THREE.ColorRepresentation }) {
    const { nodes, joints } = kit;
    joints.forEach((ni) => { const n = nodes[ni], b = new THREE.Bone(); b.name = n.name; b.position.fromArray(n.translation ?? [0, 0, 0]); this.bones.push(b); this.bone[n.name] = b; });
    joints.forEach((ni, i) => nodes[ni].children?.forEach((c) => { const j = joints.indexOf(c); if (j >= 0) this.bones[i].add(this.bones[j]); }));
    this.root.add(this.bones[0]); this.root.updateMatrixWorld(true);
    this.geometry = kit.geometry;
    const { material, uniforms } = foeSkin(kit.map, o.inkTo, o.wound); this.material = material; this.uniforms = uniforms;
    const skeleton = new THREE.Skeleton(this.bones), bounds = new THREE.Sphere(new THREE.Vector3(), o.reach);
    const mk = (m: THREE.Material): THREE.SkinnedMesh => { const s = new THREE.SkinnedMesh(kit.geometry, m); s.boundingSphere = bounds; s.frustumCulled = true; s.bind(skeleton); return s; };
    this.mesh = mk(material); this.mesh.castShadow = this.mesh.receiveShadow = true; this.root.add(this.mesh); worn.by(this.mesh, kit.map);
    this.hull = mk(foeHull(kit.map, o.inkTo, o.ink));
    const lod = new THREE.LOD(); lod.addLevel(this.hull, 0); lod.addLevel(new THREE.Object3D(), o.inkTo); this.root.add(lod);
  }

  setPose(p: Pose): void {
    for (let i = 0; i < p.n; i++) this.bones[i].quaternion.fromArray(p.q, i * 4);
    this.bones[0].position.fromArray(p.p);
  }

  /** The warm edge of a blow (k 0..1); it fades by itself. */
  flash(k = 1): void { this.flashT = Math.max(this.flashT, k); }
  setTint(c: THREE.ColorRepresentation, k = 1): void { this.tint.set(c).multiplyScalar(k); }

  update(dt: number): void {
    this.flashT = Math.max(0, this.flashT - dt * 7);
    const f = Math.min(1, this.flashT * this.flashT);
    this.material.emissive.setRGB(this.tint.r + f * 0.9, this.tint.g + f * 0.34, this.tint.b + f * 0.12);
  }

  dispose(): void { this.mesh.skeleton.dispose(); this.material.dispose(); (this.hull.material as THREE.Material).dispose(); }
}

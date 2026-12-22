// A V3 character's body in the scene: the skeleton and meshes from its GLB, the toon skin, the ink hull, the
// sockets gear hangs from, and the springs that swing hair and cloth. It takes a Pose and shows it.

import { worn } from '../worn';
import * as THREE from 'three';
import type { Pose } from './clips';
import type { CharKit } from './load';
import { FaceRig } from './faceRig';
import { charSkin, charHull, faceBind, type SkinUniforms } from './charMat';
import { Springs } from './springs';

export type Sock = 'handR' | 'handL' | 'back' | 'hip' | 'hipBack' | 'head';

/** the ink hull is drawn to here (m); past it the world's own line takes over (ink.ts) */
export const HULL_TO = 16;

const JAW = new THREE.Vector3(1, 0, 0);

export class CharBody {
  readonly root = new THREE.Group();
  readonly bones: THREE.Bone[] = [];
  readonly bone: Record<string, THREE.Bone> = {};
  /** rest places, model space */
  readonly rest: Record<string, THREE.Vector3> = {};
  readonly mesh: THREE.SkinnedMesh;
  readonly hull: THREE.SkinnedMesh | null = null;
  readonly material: THREE.MeshLambertMaterial;
  readonly skin: SkinUniforms;
  readonly face = new FaceRig();
  readonly springs: Springs;
  readonly sock = {} as Record<Sock, THREE.Group>;
  /** how many bones the clips drive */
  readonly animN: number;
  private readonly near: THREE.BufferGeometry; private readonly farG: THREE.BufferGeometry | null = null;
  private flashT = 0; private tint = new THREE.Color(0, 0, 0);

  constructor(kit: CharKit) {
    const nodes = kit.body.parser.json.nodes as { name: string; children?: number[]; translation?: number[]; mesh?: number }[];
    const joints = kit.body.parser.json.skins[0].joints as number[];
    joints.forEach((ni) => { const n = nodes[ni], b = new THREE.Bone(); b.name = n.name; b.position.fromArray(n.translation ?? [0, 0, 0]); this.bones.push(b); this.bone[n.name] = b; });
    joints.forEach((ni, i) => nodes[ni].children?.forEach((c) => { const j = joints.indexOf(c); if (j >= 0) this.bones[i].add(this.bones[j]); }));
    this.root.add(this.bones[0]); this.root.updateMatrixWorld(true);
    for (const b of this.bones) this.rest[b.name] = new THREE.Vector3().setFromMatrixPosition(b.matrixWorld);
    this.animN = kit.bank.bones.length;
    let bodyG: THREE.BufferGeometry | null = null;
    kit.body.scene.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh) bodyG = m.geometry; });
    const { material, uniforms } = charSkin(kit.map, !!bodyG!.getAttribute('color'), !!bodyG!.getAttribute('_mark'), kit.face);
    this.material = material; this.skin = uniforms;
    const skeleton = new THREE.Skeleton(this.bones);
    // one sphere round every pose (bible 7.10, the variant with no per-frame cost)
    const bounds = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 2.1);
    const mk = (g: THREE.BufferGeometry, m: THREE.Material): THREE.SkinnedMesh => { const s = new THREE.SkinnedMesh(g, m); s.boundingSphere = bounds; s.frustumCulled = true; s.bind(skeleton); return s; };
    this.mesh = mk(bodyG!, material); this.mesh.castShadow = this.mesh.receiveShadow = true; this.root.add(this.mesh);
    this.near = bodyG!; worn.by(this.mesh, kit.map);
    if (kit.far) { const g = this.farG = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(this.near.attributes)) g.setAttribute(n, a); g.setIndex(kit.far); }
    if (bodyG!.getAttribute('_hull')) {
      const h = this.hull = mk(bodyG!, charHull(kit.map, kit.face.mark === 'blank')), lod = new THREE.LOD(); lod.addLevel(h, 0); lod.addLevel(new THREE.Object3D(), HULL_TO); this.root.add(lod);
    }
    // ---- sockets. A held thing lies along its own +Z, its top +Y (models/weapons.ts)
    const out = THREE.MathUtils.degToRad(42);
    const sock = (name: Sock, on: string, at: THREE.Vector3, rot: THREE.Euler): void => { const g = new THREE.Group(); g.name = 'sock.' + name; g.position.copy(at).sub(this.rest[on]); g.rotation.copy(rot); this.bone[on].add(g); this.sock[name] = g; };
    for (const [S, s] of [['R', -1], ['L', 1]] as const) {
      const d = this.rest['hand' + S].clone().sub(this.rest['fore' + S]).normalize(), inw = new THREE.Vector3(-s * Math.cos(out), -Math.sin(out), 0);
      sock(`hand${S}`, 'hand' + S, this.rest['hand' + S].clone().addScaledVector(d, 0.082).addScaledVector(inw, 0.026).add(new THREE.Vector3(0, 0, 0.006)), new THREE.Euler(0, 0, s * out));
    }
    sock('back', this.bone.pack ? 'pack' : 'chest', new THREE.Vector3(0, this.rest.chest.y + 0.04, -0.30), new THREE.Euler());
    sock('hip', 'hips', new THREE.Vector3(-0.165, this.rest.hips.y + 0.015, 0.0), new THREE.Euler());
    sock('hipBack', 'hips', new THREE.Vector3(0.0, this.rest.hips.y + 0.045, -0.17), new THREE.Euler());
    sock('head', 'head', this.rest.head.clone(), new THREE.Euler());
    faceBind(this.skin, this.face);
    this.springs = new Springs(this);
  }

  /** the far model on or off (a character without one stays as it is) */
  lod(far: boolean): void { const g = far && this.farG ? this.farG : this.near; if (this.mesh.geometry !== g) this.mesh.geometry = g; }

  setPose(p: Pose): void {
    for (let i = 0; i < this.animN; i++) this.bones[i].quaternion.fromArray(p.q, i * 4);
    this.bones[0].position.fromArray(p.p);
  }
  /** still pictures: let hair and cloth come to rest in this pose */
  settle(): void { this.springs.settle(); this.jaw(); faceBind(this.skin, this.face); this.root.updateMatrixWorld(true); }

  /** the chin drops with an open mouth */
  private jaw(): void { this.bone.jaw?.quaternion.setFromAxisAngle(JAW, this.face.now.mo * 0.13); }

  /** The hot rim of a blow (k 0..1); it fades by itself. */
  flash(k = 1): void { this.flashT = Math.max(this.flashT, k); }
  setTint(c: THREE.ColorRepresentation, k = 1): void { this.tint.set(c).multiplyScalar(k); }

  /** after the bones are posed: springs, face, flash */
  update(dt: number): void {
    this.springs.update(dt); this.face.update(dt); this.jaw(); faceBind(this.skin, this.face);
    this.flashT = Math.max(0, this.flashT - dt * 7);
    const f = this.flashT * this.flashT * 1.6; this.material.emissive.setRGB(this.tint.r + f, this.tint.g + f, this.tint.b + f);
  }
}

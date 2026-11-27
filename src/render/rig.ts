// Rigid-skinned rigs: every creature is ONE draw call. Parts are faceted vertex-coloured
// geometry bound to a single bone each; animation is procedural bone rotation.

import * as THREE from 'three';
import { Builder } from './geo';
import { toonMaterial } from './toon';

interface BoneDef { name: string; parent: number; pos: THREE.Vector3 }

export class RigBuilder {
  private defs: BoneDef[] = [];
  private index = new Map<string, number>();
  private parts: { bone: number; geo: THREE.BufferGeometry }[] = [];

  /** Add a bone at an offset from its parent (rest pose has no rotation). */
  bone(name: string, parent: string | null, x = 0, y = 0, z = 0): this {
    const p = parent === null ? -1 : this.index.get(parent);
    if (p === undefined) throw new Error(`rig: no parent bone ${parent}`);
    this.index.set(name, this.defs.length);
    this.defs.push({ name, parent: p, pos: new THREE.Vector3(x, y, z) });
    return this;
  }

  /** Attach geometry modelled in the bone's local space. */
  part(bone: string, g: THREE.BufferGeometry | Builder, m?: THREE.Matrix4): this {
    const bi = this.index.get(bone);
    if (bi === undefined) throw new Error(`rig: no bone ${bone}`);
    let geo = g instanceof Builder ? g.build() : g;
    if (m) { geo = geo.clone(); geo.applyMatrix4(m); }
    this.parts.push({ bone: bi, geo });
    return this;
  }

  build(material?: THREE.Material): Rig {
    const rest: THREE.Vector3[] = [];
    this.defs.forEach((d, i) => { rest[i] = d.parent < 0 ? d.pos.clone() : rest[d.parent].clone().add(d.pos); });
    let n = 0;
    for (const p of this.parts) n += p.geo.getAttribute('position').count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    let o = 0;
    for (const p of this.parts) {
      const g = p.geo.index ? p.geo.toNonIndexed() : p.geo;
      const gp = g.getAttribute('position'), gn = g.getAttribute('normal'), gc = g.getAttribute('color');
      const r = rest[p.bone];
      for (let i = 0; i < gp.count; i++, o++) {
        pos[o * 3] = gp.getX(i) + r.x; pos[o * 3 + 1] = gp.getY(i) + r.y; pos[o * 3 + 2] = gp.getZ(i) + r.z;
        if (gn) { nor[o * 3] = gn.getX(i); nor[o * 3 + 1] = gn.getY(i); nor[o * 3 + 2] = gn.getZ(i); }
        if (gc) { col[o * 3] = gc.getX(i); col[o * 3 + 1] = gc.getY(i); col[o * 3 + 2] = gc.getZ(i); } else { col[o * 3] = col[o * 3 + 1] = col[o * 3 + 2] = 1; }
        si[o * 4] = p.bone; sw[o * 4] = 1;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    geo.computeBoundingSphere();
    return new Rig(geo, this.defs, material);
  }
}

export class Rig {
  readonly root = new THREE.Group();
  readonly mesh: THREE.SkinnedMesh;
  readonly bones: Record<string, THREE.Bone> = {};
  readonly material: THREE.MeshLambertMaterial;
  private flashT = 0;
  private tint = new THREE.Color(0, 0, 0);

  constructor(readonly geometry: THREE.BufferGeometry, private defs: BoneDef[], material?: THREE.Material) {
    this.material = (material as THREE.MeshLambertMaterial) ?? toonMaterial({ rim: 0.75 });
    const list: THREE.Bone[] = [];
    defs.forEach((d) => {
      const b = new THREE.Bone();
      b.name = d.name;
      b.position.copy(d.pos);
      list.push(b);
      this.bones[d.name] = b;
      if (d.parent < 0) this.root.add(b); else list[d.parent].add(b);
    });
    this.mesh = new THREE.SkinnedMesh(geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.root.add(this.mesh);
    this.root.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(list));
  }

  /** A second body sharing this rig's geometry (own skeleton and material). */
  clone(): Rig { return new Rig(this.geometry, this.defs); }

  /** White hit flash (k 0..1), fades by itself in update(). */
  flash(k = 1): void { this.flashT = Math.max(this.flashT, k); }
  /** Persistent emissive tint (rare glow, elite aura, burn, shock). */
  setTint(c: THREE.ColorRepresentation, k = 1): void { this.tint.set(c).multiplyScalar(k); }

  update(dt: number): void {
    this.flashT = Math.max(0, this.flashT - dt * 7);
    const f = this.flashT * this.flashT * 1.6;
    this.material.emissive.setRGB(this.tint.r + f, this.tint.g + f, this.tint.b + f);
  }

  dispose(): void { this.mesh.skeleton.dispose(); this.material.dispose(); }
}

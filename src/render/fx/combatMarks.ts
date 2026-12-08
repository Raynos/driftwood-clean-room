// Who is on the hero, readable through grass and behind trees (playtest p1: "lost 48 health to a crab I
// could barely see"). Every foe in the fight stands on a ground ring drawn over the world, and the ones
// holding an attack slot wear a small marker above the head; both turn hot red through a wind-up, so a
// heavy blow's tell shows even where the body cannot be seen. Two instanced draws, additive, no depth test.

import * as THREE from 'three';

export interface MarkFoe {
  readonly alive: boolean;
  readonly aggro: boolean;
  readonly boss: boolean;
  readonly radius: number;
  readonly height: number;
  readonly pos: { x: number; y: number; z: number };
  readonly vars: Record<string, number>;
}

const MAX = 24;
/** metres from the hero a foe keeps its marks */
export const MARK_RANGE = 32;

const IDLE = new THREE.Color(0xffb84a);
const SLOT = new THREE.Color(0xffd27a);
const HOT = new THREE.Color(0xff2a1a);

/** Mark brightness (0..1) and heat (0 calm .. 1 about to land) for one foe. Pure, for tests. */
export function markLook(slot: boolean, wind: number, t: number): { k: number; heat: number } {
  const heat = Math.max(0, Math.min(1, wind));
  const pulse = heat > 0 ? 0.75 + 0.25 * Math.sin(t * (10 + heat * 14)) : 1;
  return { k: (slot ? 0.55 : 0.3) * (1 - heat) + heat * pulse, heat };
}

export class CombatMarks {
  private rings: THREE.InstancedMesh;
  private heads: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  private p = new THREE.Vector3();
  private c = new THREE.Color();
  private t = 0;

  constructor(scene: THREE.Scene) {
    const ring = new THREE.RingGeometry(0.86, 1, 40);
    ring.rotateX(-Math.PI / 2);
    const mat = (): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    this.rings = new THREE.InstancedMesh(ring, mat(), MAX);
    // a downward chevron: a flattened octahedron, point down
    const head = new THREE.OctahedronGeometry(0.22, 0);
    head.scale(1, 1.5, 0.35);
    this.heads = new THREE.InstancedMesh(head, mat(), MAX);
    for (const im of [this.rings, this.heads]) {
      im.frustumCulled = false;
      im.renderOrder = 14;
      im.count = 0;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.setColorAt(0, IDLE);
      scene.add(im);
    }
  }

  /** groundAt: walkable height under a point (flyers' rings lie on the ground beneath them). */
  update(raw: number, foes: readonly MarkFoe[], hero: { x: number; y: number; z: number }, slotOf: (f: MarkFoe) => boolean, groundAt: (x: number, z: number, y: number) => number): void {
    this.t += raw;
    let nr = 0, nh = 0;
    for (const f of foes) {
      if (!f.alive || !f.aggro || nr >= MAX || f.vars.hidden || f.vars.intro) continue;
      const dx = f.pos.x - hero.x, dz = f.pos.z - hero.z;
      if (dx * dx + dz * dz > MARK_RANGE * MARK_RANGE) continue;
      const slot = f.boss || slotOf(f);
      const { k, heat } = markLook(slot, f.vars.wind ?? 0, this.t);
      this.c.copy(slot ? SLOT : IDLE).lerp(HOT, heat).multiplyScalar(k);
      let gy = groundAt(f.pos.x, f.pos.z, f.pos.y + 0.5);
      if (!Number.isFinite(gy) || gy > f.pos.y + 0.6) gy = f.pos.y;
      const r = Math.max(0.6, f.radius * 1.3) * (1 + heat * 0.15);
      this.p.set(f.pos.x, gy + 0.07, f.pos.z); this.s.set(r, 1, r);
      this.rings.setMatrixAt(nr, this.m.compose(this.p, this.q.identity(), this.s));
      this.rings.setColorAt(nr, this.c);
      nr++;
      if (slot && !f.boss && nh < MAX) {
        const bob = Math.sin(this.t * 4 + f.pos.x) * 0.08;
        const top = f.pos.y + (gy < f.pos.y - 0.6 ? f.radius : f.height) + 0.55 + bob;
        this.p.set(f.pos.x, top, f.pos.z); this.s.set(1, 1, 1);
        this.q.setFromAxisAngle(UP, this.t * 2);
        this.heads.setMatrixAt(nh, this.m.compose(this.p, this.q, this.s));
        this.heads.setColorAt(nh, this.c);
        nh++;
      }
    }
    for (const [im, n] of [[this.rings, nr], [this.heads, nh]] as const) {
      im.count = n;
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  }

  set visible(v: boolean) { this.rings.visible = this.heads.visible = v; }
}

const UP = new THREE.Vector3(0, 1, 0);

// Who is on the hero, readable through grass and behind trees (playtest p1: "lost 48 health to a crab I
// could barely see"). Every foe in the fight stands on a thin ground ring in its con colour, and the ones
// holding an attack slot wear a small marker above the head. Red is kept for one thing: both turn hot red
// and pulse through a wind-up, so a heavy blow's tell shows even where the body cannot be seen.
// Bible §9.3 (effects never bury a tell): the ring is a hairline, dim at rest, and drawn twice: full where
// nothing stands in front of it, and a faint ghost through grass and bodies (so it never paints over the
// hero or the foe it belongs to). Instanced, additive.
// Playtest p2 (a pack emptied the hero while the player watched one bar): every blow that lands within
// FEET_LEAD s also lays a red wedge at the hero's own feet, pointing at whoever throws it. (The wind-ups' own ground
// shapes, their bright rims and the faint ghost of those through leaves, are groundMarks.ts.)

import * as THREE from 'three';
import { conColor, type ConColor } from '../../data/balance';

export interface MarkFoe {
  readonly alive: boolean;
  readonly aggro: boolean;
  readonly boss: boolean;
  readonly radius: number;
  readonly height: number;
  readonly pos: { x: number; y: number; z: number };
  readonly vars: Record<string, number>;
  readonly level: number;
}

const MAX = 24;
/** metres from the hero a foe keeps its marks */
export const MARK_RANGE = 32;

/** Rest hues by con. The deadly con is rose, not red: red means "a blow is coming" and nothing else. */
export const CON_RING: Record<ConColor, number> = { grey: 0x9a9a9a, green: 0x62d65a, yellow: 0xffd94a, orange: 0xff9b3d, red: 0xff5c9a };
const CON = Object.fromEntries(Object.entries(CON_RING).map(([k, v]) => [k, new THREE.Color(v)])) as Record<ConColor, THREE.Color>;
const HOT = new THREE.Color(0xff2a1a);
/** the ghost drawn through whatever stands in front of a ring, as a share of its brightness */
export const GHOST = 0.35;

/** Mark brightness (0..1) and heat (0 calm .. 1 about to land) for one foe. Pure, for tests. */
export function markLook(slot: boolean, wind: number, t: number): { k: number; heat: number } {
  const heat = Math.max(0, Math.min(1, wind));
  const pulse = heat > 0 ? 0.75 + 0.25 * Math.sin(t * (10 + heat * 14)) : 1;
  return { k: (slot ? 0.45 : 0.25) * (1 - heat) + heat * pulse, heat };
}

/** seconds before it lands that a blow lays its wedge at the hero's feet */
export const FEET_LEAD = 0.6;
const FEET_MAX = 4;
/** A blow on its way (Combat.threats) */
export interface FeetThreat { readonly x: number; readonly z: number; readonly lands: number; readonly big: boolean }

/** Wedge look for a blow `lands` s off: 0 before FEET_LEAD, rising to 1 as it lands. Pure, for tests. */
export function feetLook(lands: number): number {
  return lands > FEET_LEAD || lands < 0 ? 0 : 0.45 + 0.55 * (1 - lands / FEET_LEAD);
}

export class CombatMarks {
  private rings: THREE.InstancedMesh;
  private ghosts: THREE.InstancedMesh;
  private heads: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  private p = new THREE.Vector3();
  private c = new THREE.Color();
  private t = 0;

  constructor(scene: THREE.Scene) {
    const ring = new THREE.RingGeometry(0.93, 1, 48);
    ring.rotateX(-Math.PI / 2);
    const mat = (depthTest: boolean, opacity = 1): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity, depthTest, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    this.rings = new THREE.InstancedMesh(ring, mat(true), MAX);
    this.ghosts = new THREE.InstancedMesh(ring, mat(false, GHOST), MAX);
    // a downward chevron: a flattened octahedron, point down
    const head = new THREE.OctahedronGeometry(0.22, 0);
    head.scale(1, 1.5, 0.35);
    this.heads = new THREE.InstancedMesh(head, mat(false), MAX);
    for (const im of [this.rings, this.ghosts, this.heads]) {
      im.frustumCulled = false;
      im.renderOrder = 14;
      im.count = 0;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.setColorAt(0, HOT);
      scene.add(im);
    }
    // the wedge at the hero's feet: a quarter of a ring, its middle along +z (turned to the blow)
    const wedge = new THREE.RingGeometry(0.7, 1.2, 12, 1, Math.PI / 2 - 0.6, 1.2);
    wedge.rotateX(-Math.PI / 2);
    wedge.rotateY(Math.PI);
    this.feet = new THREE.InstancedMesh(wedge, mat(true), FEET_MAX);
    this.feetGhost = new THREE.InstancedMesh(wedge, mat(false, 0.7), FEET_MAX);
    for (const im of [this.feet, this.feetGhost]) {
      im.frustumCulled = false; im.renderOrder = 15; im.count = 0;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.setColorAt(0, HOT);
      scene.add(im);
    }
  }

  private feet: THREE.InstancedMesh;
  private feetGhost: THREE.InstancedMesh;

  /** Each frame: the wedges at the hero's feet for blows landing within FEET_LEAD s. */
  updateTells(threats: readonly FeetThreat[], hero: { x: number; y: number; z: number }): void {
    let nf = 0;
    for (const t of threats) {
      const k = feetLook(t.lands);
      if (k <= 0 || nf >= FEET_MAX) continue;
      const yaw = Math.atan2(t.x - hero.x, t.z - hero.z);
      const s = (t.big ? 1.25 : 1) * (1 + 0.15 * (1 - t.lands / FEET_LEAD));
      this.p.set(hero.x, hero.y + 0.08, hero.z); this.s.set(s, 1, s);
      this.q.setFromAxisAngle(UP, yaw);
      this.m.compose(this.p, this.q, this.s);
      this.c.copy(HOT).multiplyScalar(1.6 * k);
      this.feet.setMatrixAt(nf, this.m); this.feet.setColorAt(nf, this.c);
      this.feetGhost.setMatrixAt(nf, this.m); this.feetGhost.setColorAt(nf, this.c);
      nf++;
    }
    for (const im of [this.feet, this.feetGhost]) {
      im.count = nf; im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  }

  /** groundAt: walkable height under a point (flyers' rings lie on the ground beneath them). */
  update(raw: number, foes: readonly MarkFoe[], hero: { x: number; y: number; z: number }, heroLevel: number, slotOf: (f: MarkFoe) => boolean, groundAt: (x: number, z: number, y: number) => number): void {
    this.t += raw;
    let nr = 0, nh = 0;
    for (const f of foes) {
      if (!f.alive || !f.aggro || nr >= MAX || f.vars.hidden || f.vars.intro) continue;
      const dx = f.pos.x - hero.x, dz = f.pos.z - hero.z;
      if (dx * dx + dz * dz > MARK_RANGE * MARK_RANGE) continue;
      const slot = f.boss || slotOf(f);
      const { k, heat } = markLook(slot, f.vars.wind ?? 0, this.t);
      this.c.copy(CON[conColor(f.level, heroLevel)]).lerp(HOT, heat).multiplyScalar(k);
      let gy = groundAt(f.pos.x, f.pos.z, f.pos.y + 0.5);
      if (!Number.isFinite(gy) || gy > f.pos.y + 0.6) gy = f.pos.y;
      const r = Math.max(0.6, f.radius * 1.3) * (1 + heat * 0.15);
      this.p.set(f.pos.x, gy + 0.07, f.pos.z); this.s.set(r, 1, r);
      this.rings.setMatrixAt(nr, this.m.compose(this.p, this.q.identity(), this.s));
      this.rings.setColorAt(nr, this.c);
      this.ghosts.setMatrixAt(nr, this.m);
      this.ghosts.setColorAt(nr, this.c);
      nr++;
      if (slot && !f.boss && nh < MAX) {
        const bob = Math.sin(this.t * 4 + f.pos.x) * 0.08;
        const top = f.pos.y + (gy < f.pos.y - 0.6 ? f.radius : f.height) + 0.55 + bob;
        const hs = 0.8 + heat * 0.35;
        this.p.set(f.pos.x, top, f.pos.z); this.s.set(hs, hs, hs);
        this.q.setFromAxisAngle(UP, this.t * 2);
        this.heads.setMatrixAt(nh, this.m.compose(this.p, this.q, this.s));
        this.heads.setColorAt(nh, this.c);
        nh++;
      }
    }
    for (const [im, n] of [[this.rings, nr], [this.ghosts, nr], [this.heads, nh]] as const) {
      im.count = n;
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  }

  set visible(v: boolean) { this.rings.visible = this.ghosts.visible = this.heads.visible = this.feet.visible = this.feetGhost.visible = v; }
}

const UP = new THREE.Vector3(0, 1, 0);

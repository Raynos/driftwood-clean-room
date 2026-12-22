// Captain Scuttle is beaten, not killed (story block mq09.talk). To the fight he is dead and gone in 2.5 s; in the
// drawing he is knocked off his feet, skids on the seat of his breeches to the nearest wood, loses his hat, and stays
// there, winded, looking at Kit and saying his piece, until Kit leaves the ship or hands the quest in.

import * as THREE from 'three';
import type { Viseme } from './faceRig';
import type { Foe } from './foe';

/** the ship he sits on: her pose now, and in her own space the walls a back can rest against */
export interface Deck { pos: THREE.Vector3; quat: THREE.Quaternion; /** is he still to be seen? */ stay(): boolean; seats(p: THREE.Vector3): { at: THREE.Vector3; out: THREE.Vector3 }[] }

/** seconds of the `beaten` clip in which he is off his feet and moving */
const SLIDE = [0.05, 0.96] as const;
const HAT = [0.22, 1.05] as const;

const v = new THREE.Vector3(), m = new THREE.Matrix4(), mi = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), X = new THREE.Vector3(1, 0, 0);

export class Beaten {
  t = 0;
  private readonly from = new THREE.Vector3(); private readonly to = new THREE.Vector3(); private readonly yaw0: number; private readonly yaw1: number;
  private readonly shipYaw: number;
  /** where the hat left his head (his own space), and where it lands */
  private hat0: THREE.Matrix4 | null = null;

  /** `at`, `yaw`: where he stood when he was beaten (world) */
  constructor(readonly foe: Foe, readonly deck: Deck, at: THREE.Vector3, yaw: number) {
    const inv = q.copy(deck.quat).invert(); this.shipYaw = headingOf(deck.quat);
    this.from.copy(at).sub(deck.pos).applyQuaternion(inv);
    const s = nearest(deck.seats(this.from), this.from);
    this.to.copy(s.at); this.yaw0 = yaw - this.shipYaw; const want = Math.atan2(s.out.x, s.out.z);
    this.yaw1 = this.yaw0 + Math.atan2(Math.sin(want - this.yaw0), Math.cos(want - this.yaw0));
  }

  update(dt: number, hero: THREE.Vector3, eye: THREE.Vector3, mouth: Viseme | null, talking: boolean): void {
    this.t += dt; const u = Math.min(1, Math.max(0, (this.t - SLIDE[0]) / (SLIDE[1] - SLIDE[0]))), k = 1 - (1 - u) * (1 - u), r = this.foe.root;
    v.lerpVectors(this.from, this.to, k); r.position.copy(v).applyQuaternion(this.deck.quat).add(this.deck.pos);
    const yaw = this.yaw0 + (this.yaw1 - this.yaw0) * Math.min(1, u * 1.6);
    r.quaternion.copy(this.deck.quat).multiply(q.setFromEuler(e.set(0, yaw, 0))); r.scale.setScalar(this.foe.size);
    r.updateWorldMatrix(true, false);
    this.foe.sit(dt, { hero, mouth, talking, yaw: yaw + headingOf(this.deck.quat), far: r.position.distanceTo(eye) }, () => this.hat());
  }

  /** the hat goes up off his head, turns over once, and lands on the planks by his left hand */
  private hat(): void {
    const b = this.foe.char.bones.find((x) => x.name === 'hat'); if (!b || this.t < HAT[0]) return;
    const root = this.foe.root, p = b.parent!; p.updateWorldMatrix(true, false); mi.copy(root.matrixWorld).invert();
    if (!this.hat0) this.hat0 = new THREE.Matrix4().multiplyMatrices(mi, m.multiplyMatrices(p.matrixWorld, m2.compose(this.foe.char.rest[b.name], q.identity(), one)));
    const u = Math.min(1, (this.t - HAT[0]) / (HAT[1] - HAT[0])), h0 = v.setFromMatrixPosition(this.hat0), x0 = h0.x, y0 = h0.y, z0 = h0.z;
    const bounce = u < 1 ? 0 : Math.max(0, Math.sin(Math.min(1, (this.t - HAT[1]) / 0.22) * Math.PI)) * 0.06;
    v.set(x0 + (0.62 - x0) * u, y0 + (0.10 - y0) * u + Math.sin(Math.PI * u) * 0.75 + bounce, z0 + (0.34 - z0) * u);
    q.setFromAxisAngle(X, -Math.PI * 2 * u).multiply(q2.setFromEuler(e.set(0.10 * u, 0.7 * u, -0.16 * u)));
    m.compose(v, q, one).premultiply(root.matrixWorld).premultiply(mi.copy(p.matrixWorld).invert()); m.decompose(b.position, b.quaternion, b.scale);
  }

  dispose(): void { this.foe.dispose(); }
}
const m2 = new THREE.Matrix4(), q2 = new THREE.Quaternion(), f = new THREE.Vector3();
function headingOf(quat: THREE.Quaternion): number { f.set(0, 0, 1).applyQuaternion(quat); return Math.atan2(f.x, f.z); }
export function nearest(s: { at: THREE.Vector3; out: THREE.Vector3 }[], p: THREE.Vector3): { at: THREE.Vector3; out: THREE.Vector3 } { return s.reduce((a, b) => (b.at.distanceToSquared(p) < a.at.distanceToSquared(p) ? b : a)); }

/** the Grinning Gull as somewhere to sit: her masts and her rail, clear of the guns, the net and the stairs */
export function gullSeats(g: { deckW(z: number): number; masts: readonly { z: number; base: number }[]; guns: readonly { z: number }[]; zQ: number; zF: number }, p: THREE.Vector3): { at: THREE.Vector3; out: THREE.Vector3 }[] {
  const out: { at: THREE.Vector3; out: THREE.Vector3 }[] = [];
  for (const m of g.masts) if (Math.abs(m.base - p.y) < 0.8) {
    // the side of the mast he is on, a back's depth off it
    const d = new THREE.Vector3(p.x, 0, p.z - m.z); if (d.lengthSq() < 1e-4) d.set(0, 0, 1); d.normalize();
    out.push({ at: new THREE.Vector3(d.x * (0.28 / Math.max(Math.abs(d.x), Math.abs(d.z)) + BACK), p.y, m.z + d.z * (0.28 / Math.max(Math.abs(d.x), Math.abs(d.z)) + BACK)), out: d });
  }
  const main = p.z > g.zQ && p.z < g.zF;
  for (const dz of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) for (const s of [1, -1]) {
    const z = p.z + dz; if (main && (z < g.zQ + 2.3 || z > g.zF - 1.7 || g.guns.some((q) => Math.abs(q.z - z) < 0.95))) continue; if (z < -9.2 || z > 9) continue; // (a barrel stands in the stern)
    out.push({ at: new THREE.Vector3(s * (g.deckW(z) / 2 - BACK), p.y, z), out: new THREE.Vector3(-s, 0, 0) });
  }
  return out.length ? out : [{ at: p.clone(), out: new THREE.Vector3(0, 0, 1) }];
}
/** from the middle of him to the wood his coat is against (m) */
const BACK = 0.34;

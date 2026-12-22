// Marin on the Throne: a figure from the existing character parts, behind a small surface (Sitter) so the hero lane's
// real character can take its place: write another function that returns a Sitter and name it in throneRing.ts.
import * as THREE from 'three';
import { Humanoid, type HumanLook } from '../models/humanoid';
import { markFigure } from '../toon';
import type { SitterPose } from './throneState';

export interface Sitter {
  /** feet at the origin when she stands, facing +z; the Throne moves it */
  root: THREE.Object3D;
  /** how far under the root's origin the seat is when she sits (m, up is positive) */
  seatY: number;
  /** half a second or so to change; 0 cuts */
  setPose(p: SitterPose, secs?: number): void;
  /** where a crown she holds sits, in the world */
  crownAt(out: THREE.Vector3, turn: THREE.Quaternion): void;
  /** 0: a dark shape, 1: her own colours */
  setPlain(k: number): void;
  update(dt: number): void;
}

/** Kit's sister: his hair and skin and the same red neckerchief, a sea-green deckhand's shirt with the sleeves rolled. */
export const MARIN_LOOK: HumanLook = {
  skin: 0xefb688, hair: 0x8a4a26, shirt: 0x1f7a80, pants: 0x34406e, boots: 0x6a3f2a, scarf: 0xe8483a, belt: 0xa8622e, buckle: 0xf0c860,
  build: 'slim', hairStyle: 'long', hat: 'none', legs: 'trousers', sleeves: 'rolled', top: 'shirt', seed: 13, mood: 'warm', gaze: false,
  face: { eye: 'round', iris: 0x7a4420, browCol: 0x5a2e18, blush: 0.5 },
};

/** joint angles: arms (forward, twist, out, elbow), legs (thigh forward, out, knee), hips' height, lean and head */
interface P { aF: number; aT: number; aS: number; e: number; l: number; ls: number; k: number; hip: number; sp: number; hd: number }
const POSES: Record<'crown' | 'bowed' | 'hold', P> = {
  crown: { aF: 2.3, aT: 0, aS: 0.7, e: 1.9, l: 1.38, ls: 0.1, k: 1.3, hip: -0.4, sp: 0.04, hd: 0.05 },
  bowed: { aF: 0.75, aT: 0, aS: 0.1, e: 0.7, l: 1.38, ls: 0.12, k: 1.3, hip: -0.4, sp: 0.42, hd: 0.5 },
  hold: { aF: 1.4, aT: 0, aS: 0.3, e: 0.5, l: 0.12, ls: 0.24, k: 0.14, hip: -0.02, sp: -0.1, hd: 0.02 },
};
/** where a crown's band sits over the head bone (m) */
const BROW = 0.33;
/** she is grown, and Kit is not: a little over his height */
const TALL = 1.12;
const KEYS = Object.keys(POSES.crown) as (keyof P)[];

class HumanoidSitter implements Sitter {
  readonly root = new THREE.Group();
  readonly body: Humanoid;
  seatY = 0;
  private cur: P; private from: P; private to: P;
  private k = 1; private dur = 1; private t = 0;
  private readonly a = new THREE.Vector3(); private readonly b = new THREE.Vector3();
  private readonly shade = new THREE.Color(0x0e1440); /** (the seat's lamps burn a figure this close: her colours are taken down to stand in them) */
  private readonly full = new THREE.Color(0xb4b0bc);

  constructor(look: HumanLook) {
    this.body = new Humanoid(look);
    this.root.add(this.body.root); this.body.root.scale.setScalar(TALL);
    markFigure(this.body.root);
    const poses = POSES;
    // the hands are put on the crown's two sides by search, so another build or another head still holds it
    this.cur = { ...poses.crown }; this.from = this.cur; this.to = this.cur;
    this.body.update(0.016); this.apply(this.cur);
    const head = this.body.headBone.getWorldPosition(new THREE.Vector3());
    this.reach(poses.crown, new THREE.Vector3(0.33, head.y + BROW, head.z + 0.02));
    this.apply(poses.hold); this.root.updateMatrixWorld(true);
    const h2 = this.body.headBone.getWorldPosition(new THREE.Vector3());
    this.reach(poses.hold, new THREE.Vector3(0.31, h2.y - 0.1, h2.z + 0.4));
    this.apply(poses.crown); this.root.updateMatrixWorld(true);
    this.seatY = this.body.rig.bones.legL.getWorldPosition(this.a).y - 0.09;
    this.cur = { ...poses.crown }; this.to = poses.crown; this.from = { ...poses.crown };
  }

  /** Search the arm's four angles for the ones that bring the wrist to `at` (the left hand, in the root's space), elbows out. */
  private reach(p: P, at: THREE.Vector3): void {
    const B = this.body.rig.bones, keys = ['aF', 'aT', 'aS', 'e'] as const, lim: [number, number][] = [[-0.4, 3.3], [-1.6, 1.6], [0, 2.2], [0.05, 2.5]];
    const cost = (): number => {
      this.apply(p); this.root.updateMatrixWorld(true);
      B.handL.getWorldPosition(this.a); B.foreL.getWorldPosition(this.b);
      return this.a.distanceTo(at) - Math.min(0.5, Math.abs(this.b.x)) * 0.12;
    };
    let best = cost();
    for (let step = 0.5; step > 0.01; step *= 0.7) for (let n = 0; n < 3; n++) keys.forEach((k, i) => {
      for (const d of [step, -step]) {
        const was = p[k]; p[k] = Math.max(lim[i][0], Math.min(lim[i][1], was + d));
        const c = cost(); if (c < best) best = c; else p[k] = was;
      }
    });
  }

  private apply(p: P): void {
    const B = this.body.rig.bones, sway = Math.sin(this.t * 1.1) * 0.012, hk = B.body.position.y;
    B.hips.position.y = p.hip * (hk / 0.74); B.hips.rotation.set(0, 0, 0);
    B.spine.rotation.set(p.sp + sway, 0, sway * 0.5, 'YXZ'); B.head.rotation.set(p.hd - sway, 0, 0, 'YXZ');
    B.armL.rotation.set(-p.aF, p.aT, p.aS, 'ZXY'); B.armR.rotation.set(-p.aF, -p.aT, -p.aS, 'ZXY');
    B.foreL.rotation.x = B.foreR.rotation.x = -p.e;
    B.legL.rotation.set(-p.l, 0, p.ls, 'ZXY'); B.legR.rotation.set(-p.l, 0, -p.ls, 'ZXY');
    B.shinL.rotation.x = B.shinR.rotation.x = p.k; B.footL.rotation.x = B.footR.rotation.x = -0.1;
  }

  setPose(p: SitterPose, secs = 0.8): void {
    this.root.visible = p !== 'none';
    if (p === 'none') return;
    this.from = { ...this.cur }; this.to = POSES[p]; this.k = secs > 0 ? 0 : 1; this.dur = Math.max(secs, 1e-3);
    if (secs <= 0) this.cur = { ...this.to };
  }

  crownAt(out: THREE.Vector3, turn: THREE.Quaternion): void {
    this.body.handL.getWorldPosition(out); this.body.handR.getWorldPosition(this.a);
    out.add(this.a).multiplyScalar(0.5);
    if (this.to === POSES.hold) this.root.getWorldQuaternion(turn); else this.body.headBone.getWorldQuaternion(turn);
  }

  setPlain(k: number): void { this.body.rig.material.color.copy(this.shade).lerp(this.full, k); }

  update(dt: number): void {
    if (!this.root.visible) return;
    this.t += dt;
    if (this.k < 1) {
      this.k = Math.min(1, this.k + dt / this.dur);
      const e = this.k * this.k * (3 - 2 * this.k);
      for (const n of KEYS) this.cur[n] = this.from[n] + (this.to[n] - this.from[n]) * e;
    }
    this.body.update(dt); this.apply(this.cur);
  }
}

export function makeMarin(): Sitter { return new HumanoidSitter(MARIN_LOOK); }

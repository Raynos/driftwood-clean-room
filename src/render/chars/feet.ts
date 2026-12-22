// Feet on the ground (V3): after a pose is on the bones, each foot is set on the ground under it. The hips come down
// for the lower foot, a planted foot stays where it landed until the clip lifts it, and lies along the slope.
// Works in the body's own space (the root only stands and turns), so it costs two leg solves and two ground reads.

import * as THREE from 'three';
import type { CharBody } from './body';
import type { Animator } from './animator';

export type GroundAt = (x: number, z: number, y: number) => number;

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), hip = new THREE.Vector3(), knee = new THREE.Vector3(), ank = new THREE.Vector3(), tgt = new THREE.Vector3(), nrm = new THREE.Vector3();
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qp = new THREE.Quaternion(), qf = new THREE.Quaternion(), inv = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);

interface Foot { s: 'L' | 'R'; /** where it was planted, world */ at: THREE.Vector3; held: boolean; w: number; dy: number; tilt: THREE.Quaternion; slip: number; /** a little step under way: 0..1, 1 = none */ step: number; from: THREE.Vector3; stray: number }

/** the most a held foot may trail the clip before it is dragged (m); past STRAY for a moment, it takes a little step to where the clip wants it */
export const FOOT_REACH = 0.30, STRAY = 0.07, STEP_T = 0.17;

export class Feet {
  /** the hips' drop now (m) */
  drop = 0;
  /** worst slide of a planted foot in the last frame (m), for the tests */
  slide = 0;
  private f: Foot[] = (['L', 'R'] as const).map((s) => ({ s, at: new THREE.Vector3(), held: false, w: 0, dy: 0, tilt: new THREE.Quaternion(), slip: 0, step: 1, from: new THREE.Vector3(), stray: 0 }));
  private on = 0;
  constructor(private body: CharBody) {}

  /** `dt` 0: at once */
  update(dt: number, an: Pick<Animator, 'footL' | 'footR'>, ground: GroundAt | null, on: boolean): void {
    const { body } = this, B = body.bone, root = body.root;
    this.on += ((on ? 1 : 0) - this.on) * (dt > 0 ? Math.min(1, dt * 14) : 1); this.slide = 0;
    if (this.on < 0.01) { this.drop = 0; for (const f of this.f) { f.held = false; f.step = 1; f.w = 0; f.dy = 0; f.tilt.identity(); } return; }
    root.updateWorldMatrix(true, false); B.hips.updateMatrixWorld(true); inv.copy(root.matrixWorld).invert();
    const y0 = root.position.y, k = dt > 0 ? Math.min(1, dt * 18) : 1;
    let low = 0;
    // where the clip puts each foot, and how high the ground is there
    for (const f of this.f) {
      const down = f.s === 'L' ? an.footL : an.footR, bone = B['foot' + f.s];
      ank.setFromMatrixPosition(bone.matrixWorld);
      if (down && on) {
        if (!f.held) { f.held = true; f.at.copy(ank); f.slip = 0; f.step = 1; f.stray = 0; }
        else if (f.step < 1) { // on its way: an arc from where it stood to where the clip has it now
          f.step = Math.min(1, f.step + dt / STEP_T); const u = f.step, e = u * u * (3 - 2 * u); f.at.lerpVectors(f.from, ank, e); f.stray = 0;
        } else {
          const d = Math.hypot(ank.x - f.at.x, ank.z - f.at.z), other = this.f[f === this.f[0] ? 1 : 0];
          f.stray = d > STRAY ? f.stray + dt : 0;
          if (f.stray > (d > 0.2 ? 0.02 : 0.14) && other.step >= 1) { f.step = 0; f.from.copy(f.at); }
          else if (d > FOOT_REACH) { const over = d - FOOT_REACH; f.at.x += (ank.x - f.at.x) * over / d; f.at.z += (ank.z - f.at.z) * over / d; f.slip = over; this.slide = Math.max(this.slide, over); }
        }
      } else { f.held = false; f.step = 1; f.stray = 0; }
      f.w += ((f.held ? 1 : 0) - f.w) * (f.held ? Math.min(1, dt > 0 ? dt * 40 : 1) : Math.min(1, dt > 0 ? dt * 16 : 1));
      const x = ank.x + (f.at.x - ank.x) * f.w, z = ank.z + (f.at.z - ank.z) * f.w;
      let dy = 0; nrm.copy(UP);
      if (ground) {
        const g = ground(x, z, y0 + 0.9);
        // a drop or a wall is not a step: the foot hangs level with the body
        if (Math.abs(g - y0) < 0.55) {
          dy = g - y0;
          if (down || f.w > 0.1) { const e = 0.12, gx = ground(x + e, z, y0 + 0.9) - g, gz = ground(x, z + e, y0 + 0.9) - g; if (Math.abs(gx) < 0.14 && Math.abs(gz) < 0.14) nrm.set(-gx, e, -gz).normalize(); }
        }
      }
      f.dy += (dy - f.dy) * k; f.tilt.slerp(q1.setFromUnitVectors(UP, nrm), k);
      low = Math.min(low, f.dy);
    }
    const both = Math.min(this.f[0].dy, this.f[1].dy), want = (an.footL || an.footR) ? Math.max(-0.42, Math.min(low, both)) : Math.min(0, (this.f[0].dy + this.f[1].dy) * 0.5);
    this.drop += (want - this.drop) * (dt > 0 ? Math.min(1, dt * 14) : 1);
    B.hips.position.y += this.drop * this.on; B.hips.updateMatrixWorld(true);
    for (const f of this.f) this.leg(f);
  }

  /** put one ankle where it belongs, by the thigh and the shin, the knee keeping its own way */
  private leg(f: Foot): void {
    const { body } = this, B = body.bone, th = B['leg' + f.s], sh = B['shin' + f.s], ft = B['foot' + f.s], on = this.on;
    hip.setFromMatrixPosition(th.matrixWorld); knee.setFromMatrixPosition(sh.matrixWorld); ank.setFromMatrixPosition(ft.matrixWorld);
    ft.getWorldQuaternion(qf);
    tgt.copy(ank); tgt.y += (f.dy - this.drop) * on; if (f.step < 1) tgt.y += Math.sin(f.step * Math.PI) * 0.055 * on;
    if (f.w > 0) { const w = f.w * on; tgt.x += (f.at.x - ank.x) * w; tgt.z += (f.at.z - ank.z) * w; }
    if (tgt.distanceToSquared(ank) < 1e-8 && f.tilt.w > 0.99999) return;
    const l1 = hip.distanceTo(knee), l2 = knee.distanceTo(ank), max = (l1 + l2) * 0.9995;
    v1.copy(tgt).sub(hip); let d = v1.length(); if (d > max) { v1.multiplyScalar(max / d); d = max; tgt.copy(hip).add(v1); } v1.divideScalar(d);
    // the knee's side: off the old hip-ankle line
    v2.copy(ank).sub(hip).normalize(); v3.copy(knee).sub(hip); v3.addScaledVector(v2, -v3.dot(v2));
    if (v3.lengthSq() < 1e-6) v3.set(0, 0, 1).transformDirection(body.root.matrixWorld);
    v3.addScaledVector(v1, -v3.dot(v1)).normalize();
    const ca = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), sa = Math.sqrt(1 - ca * ca);
    v2.copy(hip).addScaledVector(v1, ca * l1).addScaledVector(v3, sa * l1);          // the new knee
    turnTo(th, knee.sub(hip), v1.copy(v2).sub(hip)); th.updateMatrixWorld(true);
    knee.setFromMatrixPosition(sh.matrixWorld); ank.setFromMatrixPosition(ft.matrixWorld);
    turnTo(sh, ank.sub(knee), v1.copy(tgt).sub(knee)); sh.updateMatrixWorld(true);
    // the sole keeps the clip's own angle, laid along the slope
    sh.getWorldQuaternion(qp).invert();
    q2.identity().slerp(f.tilt, Math.max(f.w, 0.35) * on).multiply(qf);
    ft.quaternion.copy(qp).multiply(q2); ft.updateMatrixWorld(true);
  }
}

/** turn a bone in the world so that `from` lies along `to` */
function turnTo(b: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3): void {
  q1.setFromUnitVectors(from.normalize(), to.normalize());
  b.parent!.getWorldQuaternion(qp); b.getWorldQuaternion(q2).premultiply(q1);
  b.quaternion.copy(qp.invert()).multiply(q2);
}

// Bodies in motion (plan Phase 5, bible §8): what a body does on top of its pose, laid on the bones
// after Humanoid.update has set them. A landing spring scaled by the fall, a lean into turns, up slopes
// and against a change of speed, a shift of weight while standing, the head turned to whoever speaks,
// the ride poses (the tiller and the heel, the manta's bank, a zipline's swing), and the scarf's tails
// thrown about on a damped spring. Offsets only: the pose layer (models/humanoid.ts) is untouched and
// sets every bone afresh each frame, so nothing here accumulates.

import * as THREE from 'three';
import type { Humanoid, MoveAnim } from './models/humanoid';

/** what the body is doing this frame, beyond its pose */
export interface MotionIn {
  move: MoveAnim;
  /** ground speed (m/s) and vertical speed (m/s, + up) */
  speed: number; vy: number;
  /** signed turn (the pose layer's lean, -1..1) */
  turn: number;
  /** the ground's rise per metre along the way the body faces (+ uphill) */
  slope?: number;
  /** a ride: the craft's roll (+ = starboard down) and pitch, the helm (-1..1) */
  ride?: { roll: number; pitch: number; steer: number } | null;
  /** a world point to look at (whoever is speaking), or null */
  gaze?: THREE.Vector3 | null;
}

/** bible §8.3/8.4: the landing spring (stiffness, damping: 0.89 of critical) and the share of the fall it takes */
export const LANDING = { k: 120, c: 2 * 0.89 * Math.sqrt(120), perMps: 0.2, maxV: 3.2 } as const;
const AIR: ReadonlySet<MoveAnim> = new Set<MoveAnim>(['jump', 'doubleJump', 'fall', 'glide', 'updraft']);
const GROUND: ReadonlySet<MoveAnim> = new Set<MoveAnim>(['idle', 'run', 'sprint', 'land', 'roll', 'wade', 'hurt', 'stagger', 'aim', 'talk']);
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const _v = new THREE.Vector3(), _m = new THREE.Matrix4();
/** a damped spring toward `to` (stiffness k, damping c, `push` an acceleration), stepped at 1/120 s or finer: stable at any frame rate */
function spring(st: { x: number; v: number }, to: number, k: number, c: number, dt: number, push = 0): void {
  const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
  for (let i = 0; i < n; i++) { st.v += (k * (to - st.x) - c * st.v + push) * h; st.x += st.v * h; }
}

export class BodyMotion {
  /** the landing dip (m, < 0 down) and its rate */
  private dipS = { x: 0, v: 0 };
  get dip(): number { return this.dipS.x; }
  private airVy = 0; private wasAir = false;
  private roll = 0; private pitch = 0; private lastSpeed = 0; private acc = 0;
  /** a hanging body's swing (rad) about the grip */
  private swingS = { x: 0, v: 0 };
  get swing(): number { return this.swingS.x; }
  private headY = 0; private headP = 0; private look = 0;
  private shift = 0; private shiftTo = 0; private shiftT = 4;
  private sideS = { x: 0, v: 0 }; private flapS = { x: 0, v: 0 };
  private t = 0;

  /** off: the pose alone (for before/after strips) */
  on = true;

  constructor(private body: Humanoid) {}

  /** Lay this frame's motion on the bones; call right after body.update(dt). */
  apply(dt: number, s: MotionIn): void {
    if (dt <= 0 || !this.on) return;
    const B = this.body.rig.bones, m = s.move;
    this.t += dt;
    // ---- landing: the fall's speed, taken at touchdown, drives a spring the knees and hips ride
    const air = AIR.has(m);
    if (air) this.airVy = Math.min(this.airVy, s.vy);
    else if (this.wasAir && GROUND.has(m)) {
      const fall = Math.max(0, -this.airVy - 2);
      if (fall > 0) {
        this.dipS.v = Math.min(this.dipS.v, -Math.min(LANDING.maxV, fall * LANDING.perMps));
        this.body.squash = Math.max(this.body.squash, Math.min(0.2, fall * 0.018));
      }
      this.airVy = 0;
    }
    if (!air) this.airVy = 0;
    this.wasAir = air;
    spring(this.dipS, 0, LANDING.k, LANDING.c, dt);
    this.dipS.x = clamp(this.dipS.x, -0.26, 0.08);
    const d = -Math.min(0, this.dipS.x);
    if (d > 0.002) {
      B.body.position.y -= d;
      B.shinL.rotation.x += d * 4.2; B.shinR.rotation.x += d * 4.2;
      B.legL.rotation.x -= d * 2.2; B.legR.rotation.x -= d * 2.2;
      B.footL.rotation.x -= d * 1.6; B.footR.rotation.x -= d * 1.6;
      B.spine.rotation.x += d * 1.6;
      B.armL.rotation.z += d * 1.4; B.armR.rotation.z -= d * 1.4;
    }

    // ---- weight: lean into the turn and against a change of speed, forward up a slope
    const grounded = GROUND.has(m) && m !== 'roll';
    const run = clamp(s.speed / 6, 0, 1);
    this.acc += ((s.speed - this.lastSpeed) / dt - this.acc) * Math.min(1, dt * 8);
    this.lastSpeed = s.speed;
    const rollT = grounded ? -s.turn * 0.22 * run : 0;
    const pitchT = grounded ? clamp(this.acc * 0.025, -0.1, 0.14) + clamp((s.slope ?? 0) * 0.45, -0.12, 0.2) * clamp(s.speed / 2.5, 0, 1) : 0;
    this.roll += (rollT - this.roll) * Math.min(1, dt * 7);
    this.pitch += (pitchT - this.pitch) * Math.min(1, dt * 6);
    B.body.rotation.z += this.roll; B.body.rotation.x += this.pitch;
    B.head.rotation.z -= this.roll * 0.6; B.head.rotation.x -= this.pitch * 0.5;

    // ---- standing: the weight goes over to one leg and back now and then (§8.3: ~9 s)
    if (m === 'idle' || m === 'talk') {
      this.shiftT -= dt;
      if (this.shiftT < 0) { this.shiftT = 6 + ((this.t * 7.13) % 5); this.shiftTo = this.shiftTo > 0 ? -1 : 1; }
    } else this.shiftTo = 0;
    this.shift += (this.shiftTo - this.shift) * Math.min(1, dt * 1.6);
    if (Math.abs(this.shift) > 0.002) {
      const k = this.shift;
      B.hips.position.x += k * 0.028; B.hips.rotation.z += k * 0.05; B.spine.rotation.z -= k * 0.07; B.head.rotation.z += k * 0.03;
      (k > 0 ? B.shinR : B.shinL).rotation.x += Math.abs(k) * 0.16;
    }

    // ---- rides
    const r = s.ride;
    if (m === 'sail' && r) {
      // sat in the hull it heels with it, the upper body hiking out against it; the tiller hand works the helm
      B.body.rotation.z += r.roll * 0.7; B.spine.rotation.z -= r.roll * 0.55; B.head.rotation.z -= r.roll * 0.3;
      B.body.rotation.x -= r.pitch * 0.5;
      B.armR.rotation.z -= r.steer * 0.3; B.armR.rotation.x += Math.abs(r.steer) * 0.15; B.spine.rotation.y -= r.steer * 0.12;
    } else if (m === 'ride' && r) {
      // the manta banks: the rider goes with it and looks into the turn
      B.body.rotation.z += r.roll * 0.55; B.head.rotation.y += r.roll * 0.35;
      B.body.position.y += Math.sin(this.t * 2.3) * 0.02;
    }
    if (m === 'zip') {
      // hung from the grip, the legs swing on a pendulum the line's speed changes start (~1 m, a little damping)
      spring(this.swingS, 0, 9.5, 1.1, dt, clamp(this.acc, -12, 12) * 0.55);
      const sw = (this.swingS.x = clamp(this.swingS.x, -0.6, 0.6));
      B.body.rotation.x -= sw * 0.55;
      B.legL.rotation.x += sw * 0.6 + Math.sin(this.t * 2.7) * 0.06; B.legR.rotation.x += sw * 0.45 - Math.sin(this.t * 2.7) * 0.06;
      B.shinL.rotation.x += Math.max(0, -sw) * 0.5; B.shinR.rotation.x += Math.max(0, -sw) * 0.4;
    } else { this.swingS.x *= Math.max(0, 1 - dt * 4); this.swingS.v = 0; }

    // ---- the head to whoever speaks (bible §8.1: the head takes 86%, eased dt * 6)
    let wantY = 0, wantP = 0, on = 0;
    if (s.gaze && !air) {
      B.spine.updateWorldMatrix(true, false);
      _v.copy(s.gaze).applyMatrix4(_m.copy(B.spine.matrixWorld).invert());
      const yaw = Math.atan2(_v.x, _v.z);
      if (Math.abs(yaw) < 2.2) { on = 1; wantY = clamp(yaw * 0.86, -0.8, 0.8); wantP = clamp(-Math.atan2(_v.y - 0.45, Math.hypot(_v.x, _v.z)) * 0.6, -0.35, 0.35); }
    }
    this.look += (on - this.look) * Math.min(1, dt * 4);
    this.headY += (wantY - this.headY) * Math.min(1, dt * 6);
    this.headP += (wantP - this.headP) * Math.min(1, dt * 6);
    B.head.rotation.y += this.headY * this.look; B.head.rotation.x += this.headP * this.look;

    // ---- cloth: the scarf's tails thrown across by the turn, and up by the landing, on a damped spring
    if (B.tail) {
      const lat = clamp(s.turn * s.speed * 0.12, -0.7, 0.7) + this.roll * 0.8;
      spring(this.sideS, lat, 60, 7, dt);
      spring(this.flapS, -this.dipS.v * 0.25, 70, 8, dt);
      B.tail.rotation.z += clamp(this.sideS.x, -0.8, 0.8);
      B.tail.rotation.x += clamp(this.flapS.x, -0.5, 0.5);
    }
  }
}

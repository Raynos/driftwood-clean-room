// The first-person half of the camera: the raise from third person to the eyes and back, recoil and the
// aimed lens. Owned by the `aim` lane. CameraRig (camera.ts, `ground` lane) holds one, and each frame:
//   settle(dt, rig, lens, tg, cast)   recoil, the raise, and the held point; returns the blend f (0..1)
//   eye(tg, yaw)                      where the eyes are
//   place(lens, third, tg, f)         the lens between third person and the eyes
//   aimLook(look, lens, f)            the look, turned so the held point stays where it was on screen
//   lensFov(third, portrait, f)       the field of view
//
// The held point: the draw keeps what was under the middle of the screen there. The third-person lens stands
// behind and beside the hero, so the same yaw and pitch from the eyes looks somewhere else (5.9 degrees off
// on a desktop, 16.8 on a phone, before this). At the draw the point under the screen's middle is found, the
// aim is turned so the eyes look at it, and the lens travels in looking at it all the way. Holstering turns
// the orbit so the point stays on the screen's upright middle line, and gives back the tilt it had.
// The gun, aim help and the trigger are aim.ts.

import * as THREE from 'three';
import { FEELS, DEFAULT_FEEL, aimFov, type Feel } from './aimFeel';

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** m along a ray to the first thing in the way (solid or foe), or `far` */
export type Cast = (o: THREE.Vector3, d: THREE.Vector3, far: number) => number;
interface Rig { yaw: number; pitch: number; shoulder: number }
interface Body { pos: THREE.Vector3; eye: number }

export const FP_LIMITS = {
  /** the aim's pitch, down and up (rad): straight down and up are out of reach of the neck */
  down: -1.35, up: 1.3,
  /** the held point is never nearer the eyes than this, nor further (m) */
  near: 2.5, far: 200,
  /** seconds after a shot before the view comes back down */
  hang: 0.12,
} as const;

export class FirstPerson {
  /** 0 third person .. 1 first person */
  fp = 0;
  want = false;
  feel: Feel = FEELS[DEFAULT_FEEL];
  /** the gun's own zoom, the player's field-of-view setting (aim.ts sets both) */
  zoom = 1; extraFov = 0;
  /** world-space point the crosshair looks from */
  readonly eyePos = new THREE.Vector3();
  /** m along a ray to the nearest foe, or null: the held point may be on one (aim.ts sets it) */
  foeAt: ((o: THREE.Vector3, d: THREE.Vector3, far: number) => number | null) | null = null;

  // recoil: still to be applied, applied and not yet given back (rad), seconds since the last shot
  private kickP = 0; private kickY = 0; private climbP = 0; private climbY = 0; private since = 9;
  // the held point
  private was = false; private hold: 'in' | 'out' | null = null;
  private readonly point = new THREE.Vector3(); private holdL = 10;
  private readonly off = new THREE.Vector3(); private readonly from = new THREE.Vector3();
  private atYaw = 0; private atPitch = 0; private tpPitch = -0.2; private inPitch = 0;
  private readonly d = new THREE.Vector3(); private readonly v = new THREE.Vector3();

  /** the climb the view has not given back (rad) */
  get climb(): number { return this.climbP; }
  /** the lens is on its way in or out */
  get moving(): boolean { return this.hold !== null; }

  /** a cut to a new place: nothing is held, nothing springs back */
  cut(): void { this.hold = null; this.kickP = this.kickY = this.climbP = this.climbY = 0; }
  recoil(pitch: number, yaw = 0): void { this.kickP += pitch * this.feel.kick; this.kickY += yaw * this.feel.kick; this.since = 0; }
  /** The player turned the view: what they pull down comes off the climb, so it never drops below where they put it. */
  pulled(right: number, down: number): void {
    if (down > 0) this.climbP = Math.max(0, this.climbP - down);
    const y = -right;
    if (y * this.climbY < 0) this.climbY = Math.sign(this.climbY) * Math.max(0, Math.abs(this.climbY) - Math.abs(y));
  }

  settle(dt: number, rig: Rig, lens: THREE.Camera, tg: Body, cast: Cast): number {
    this.kickBack(dt, rig);
    if (this.want !== this.was) { this.was = this.want; if (this.want) this.goIn(rig, lens, tg, cast); else this.goOut(rig, tg, cast); }
    this.fp = clamp(this.fp + (this.want ? dt : -dt) / this.feel.raise, 0, 1);
    if (this.hold === 'in') this.keepIn(rig, tg);
    else if (this.hold === 'out') { this.turnPoint(wrap(rig.yaw - this.atYaw), rig.pitch - this.atPitch, tg); this.atYaw = rig.yaw; this.atPitch = rig.pitch; }
    if ((this.hold === 'in' && this.fp >= 1) || (this.hold === 'out' && this.fp <= 0)) this.hold = null;
    return smooth(this.fp);
  }

  private kickBack(dt: number, rig: Rig): void {
    this.since += dt;
    if (Math.abs(this.kickP) + Math.abs(this.kickY) > 1e-6) {
      const k = Math.min(1, dt * 28), p = this.kickP * k, y = this.kickY * k, up = Math.min(FP_LIMITS.up, rig.pitch + p) - rig.pitch;
      rig.pitch += up; rig.yaw += y; this.kickP -= p; this.kickY -= y; this.climbP += up; this.climbY += y;
    }
    if (this.since > FP_LIMITS.hang && (this.climbP > 0 || this.climbY)) {
      const k = 1 - Math.exp(-this.feel.recover * dt), p = this.climbP * k, y = this.climbY * k;
      rig.pitch -= p; rig.yaw -= y; this.climbP -= p; this.climbY -= y;
      if (this.climbP < 1e-5) this.climbP = 0; if (Math.abs(this.climbY) < 1e-5) this.climbY = 0;
    }
  }

  private dirOf(yaw: number, pitch: number, out: THREE.Vector3): THREE.Vector3 { const c = Math.cos(pitch); return out.set(Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c); }
  private far(o: THREE.Vector3, d: THREE.Vector3, cast: Cast): number {
    const w = cast(o, d, FP_LIMITS.far), f = this.foeAt?.(o, d, FP_LIMITS.far);
    return f != null && f < w ? f : w;
  }

  /** The draw: find what the screen's middle looks at and turn the aim so the eyes look at it too. */
  private goIn(rig: Rig, lens: THREE.Camera, tg: Body, cast: Cast): void {
    const f = smooth(this.fp), c = lens.position, d = this.d;
    if (f > 0.9) { this.hold = null; return; }
    lens.getWorldDirection(d);
    this.eye(tg, rig.yaw);
    // (from past the hero: what stands between the lens and the hero's back is not what the player looks at)
    const skip = Math.max(0, this.v.copy(this.eyePos).sub(c).dot(d)) + 0.5;
    const o = this.from.copy(c).addScaledVector(d, skip);
    this.point.copy(o).addScaledVector(d, this.far(o, d, cast));
    if (this.point.distanceTo(this.eyePos) < FP_LIMITS.near) this.point.copy(o).addScaledVector(d, FP_LIMITS.near);
    if (this.hold !== 'out') this.tpPitch = rig.pitch;
    // where the lens stands now, so that the blend starts from there and not from where the turned orbit would be
    this.off.copy(c).addScaledVector(this.eyePos, -f).divideScalar(1 - f).sub(tg.pos);
    this.solve(rig, tg);
    this.inPitch = rig.pitch;
    this.hold = 'in';
  }

  /** turn yaw and pitch so the eyes look at the held point */
  private solve(rig: Rig, tg: Body): void {
    for (let i = 0; i < 2; i++) {
      this.eye(tg, rig.yaw);
      const d = this.d.copy(this.point).sub(this.eyePos), h = Math.hypot(d.x, d.z);
      if (h > 0.05) rig.yaw += wrap(Math.atan2(d.x, d.z) - rig.yaw);
      rig.pitch = clamp(Math.atan2(d.y, h), FP_LIMITS.down, FP_LIMITS.up);
    }
    this.holdL = this.point.distanceTo(this.eyePos);
    this.atYaw = rig.yaw; this.atPitch = rig.pitch;
  }

  private keepIn(rig: Rig, tg: Body): void {
    // the player looked round on the way in: the held point goes with the aim
    if (Math.abs(rig.yaw - this.atYaw) + Math.abs(rig.pitch - this.atPitch) > 1e-7) this.point.copy(this.eyePos).addScaledVector(this.dirOf(rig.yaw, rig.pitch, this.d), this.holdL);
    this.solve(rig, tg);
  }

  /** The holster: the orbit turns so the lens over the shoulder has the point on its upright middle line. */
  private goOut(rig: Rig, tg: Body, cast: Cast): void {
    this.eye(tg, rig.yaw);
    const d = this.dirOf(rig.yaw, rig.pitch, this.d);
    this.holdL = Math.max(FP_LIMITS.near, this.far(this.eyePos, d, cast));
    this.point.copy(this.eyePos).addScaledVector(d, this.holdL);
    const x = this.point.x - tg.pos.x, z = this.point.z - tg.pos.z, D = Math.hypot(x, z);
    if (D > 1.5) rig.yaw += wrap(Math.atan2(x, z) + Math.asin(clamp(rig.shoulder / D, -0.6, 0.6)) - rig.yaw);
    rig.pitch = clamp(this.tpPitch + (rig.pitch - this.inPitch), -1.2, 0.5);
    this.kickP = this.kickY = this.climbP = this.climbY = 0;
    this.atYaw = rig.yaw; this.atPitch = rig.pitch;
    this.hold = 'out';
  }
  private turnPoint(dy: number, dp: number, tg: Body): void {
    if (!dy && !dp) return;
    this.eye(tg, this.atYaw);
    const d = this.d.copy(this.point).sub(this.eyePos), y = Math.atan2(d.x, d.z) + dy, p = clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)) + dp, -1.4, 1.4);
    this.point.copy(this.eyePos).addScaledVector(this.dirOf(y, p, this.d), this.holdL);
  }

  eye(tg: Body, yaw: number): void {
    this.eyePos.set(tg.pos.x + Math.sin(yaw) * 0.12, tg.pos.y + tg.eye, tg.pos.z + Math.cos(yaw) * 0.12);
  }

  place(out: THREE.Vector3, third: THREE.Vector3, tg: Body, f: number): void {
    if (this.hold === 'in') out.copy(tg.pos).add(this.off); else out.copy(third);
    out.lerp(this.eyePos, f);
  }

  /** `look` is the third-person look; what comes back is the look for the lens at `from`. */
  aimLook(look: THREE.Vector3, from: THREE.Vector3, rig: Rig, f: number): void {
    if (f <= 0) return;
    if (this.hold === 'in') look.copy(this.point).sub(from).normalize();
    else if (this.hold === 'out') look.lerp(this.v.copy(this.point).sub(from).normalize(), smooth(f)).normalize();
    else this.dirOf(rig.yaw, rig.pitch, look);
  }

  /** the aimed lens with nothing blended in */
  fov(portrait: number): number { return aimFov(this.feel, portrait, this.zoom, this.extraFov); }
  /** the third-person lens now (degrees), which the aimed look speed is measured against */
  third = 54;
  lensFov(third: number, portrait: number, f: number): number { this.third = third; return third + (this.fov(portrait) - third) * f; }
}

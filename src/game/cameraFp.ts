// The first-person half of the camera: the raise from third person to the eyes, recoil, the eye point and
// the aimed lens. Owned by the `aim` lane. CameraRig (camera.ts, `ground` lane) holds one, and each frame:
//   settle(dt, rig)      recoil into yaw and pitch, the raise 0..1; returns the blend f
//   eye(target, yaw)     where the eyes are
//   blendPos / blendFov  the third-person lens handed over to the eyes by f
// The gun, aim help and the trigger are aim.ts.

import * as THREE from 'three';

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

export const FP_TUNING = {
  /** seconds from third person to the eyes, and back */
  raise: 0.26,
  /** vertical field of view, wide screen and what portrait adds (deg) */
  fov: 68, fovPortrait: 16,
} as const;

export class FirstPerson {
  /** 0 third person .. 1 first person */
  fp = 0;
  want = false;
  /** world-space point the crosshair looks from */
  readonly eyePos = new THREE.Vector3();
  private recoilP = 0; private recoilY = 0;

  recoil(pitch: number, yaw = 0): void { this.recoilP += pitch; this.recoilY += yaw; }

  settle(dt: number, rig: { yaw: number; pitch: number }): number {
    const rp = this.recoilP * Math.min(1, dt * 14), ry = this.recoilY * Math.min(1, dt * 14);
    rig.pitch = Math.min(1.25, rig.pitch + rp); rig.yaw += ry; this.recoilP -= rp; this.recoilY -= ry;
    this.fp = Math.max(0, Math.min(1, this.fp + (this.want ? dt : -dt) / FP_TUNING.raise));
    return smooth(this.fp);
  }

  eye(tg: { pos: THREE.Vector3; eye: number }, yaw: number): void {
    this.eyePos.set(tg.pos.x + Math.sin(yaw) * 0.12, tg.pos.y + tg.eye, tg.pos.z + Math.cos(yaw) * 0.12);
  }

  blendPos(out: THREE.Vector3, third: THREE.Vector3, f: number): void { out.copy(third).lerp(this.eyePos, f); }
  blendFov(third: number, portrait: number, f: number): number { return third + (FP_TUNING.fov + portrait * FP_TUNING.fovPortrait - third) * f; }
}

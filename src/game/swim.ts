// Swimming and diving: afloat on the swell, 3D swimming along the camera, the breach hop, the ways in and
// out of the water. Owned by the `aim` lane. Fixed 60 Hz, headless.
//
// PlayerController owns the body and hands it over while its mode is 'swim':
//   enter(prevVy, fromBelow)   the body goes into the water
//   tick(dt, intent, dodgeReq) one fixed step in it
// SwimHost is everything this file touches of the body; nothing else in player.ts is its business.

import { Vector3 } from 'three';
import type { PlayerMode, ProgressApi, SfxName } from '../sim/api';
import type { GameWorld } from '../world/world';
import type { CharacterMover, MoveResult, Physics, Platform } from './physics';
import type { AirKind, PlayerEventType, PlayerIntent, Updraft } from './player';

export const SWIM_TUNING = {
  swimDashDist: 4.2,
  /** water depth at the feet beyond which you swim (with hysteresis on the way out) */
  swimDepth: 1.25,
  swimExitDepth: 1.05,
  /** feet sit this far under the surface when floating (head rides the waves) */
  floatDepth: 1.35,
  swimSurf: 4.2,
  swimSurfSprint: 6,
  swimUnder: 5,
  swimUnderSprint: 7.5,
  swimAccel: 16,
  swimDecel: 9,
  /** camPitch below this while swimming forward dives */
  diveLookPitch: -0.6,
  breachSpeed: 12.5,
} as const;
const K = SWIM_TUNING;

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** The body as the water sees it (PlayerController). */
export interface SwimHost {
  readonly body: { readonly eye: number; readonly dodgeTime: number };
  readonly pos: Vector3; readonly vel: Vector3;
  readonly world: GameWorld; readonly physics: Physics; readonly progress: ProgressApi;
  readonly mover: CharacterMover; readonly mres: MoveResult;
  mode: PlayerMode;
  grounded: boolean; platform: Platform | null; lockYaw: boolean;
  gliding: boolean; glideDiving: boolean;
  /** water at the feet and the surface over them, as sampleWater last read them */
  waterDepth: number; surfaceY: number;
  rootT: number; jumpBufT: number; jumpedNow: boolean;
  airKind: AirKind; airT: number; cutEnabled: boolean; doubleUsed: boolean; airDashUsed: boolean;
  dodgeT: number; dodgeCd: number; dodgeKind: 'roll' | 'air' | 'swim'; readonly dodgeDir: Vector3;
  readonly lng: { t: number };
  /** the dash's speed now, for a dash `dist` m long */
  dodgeSpeed(dist: number): number;
  startDodge(kind: 'roll' | 'air' | 'swim', mx: number, mz: number, mag: number, my?: number): void;
  turnToward(yaw: number, dt: number): void;
  sampleWater(): void;
  updraftAt(): Required<Updraft> | null;
  startGlide(): void;
  event(type: PlayerEventType, strength: number): void;
  sfx(name: SfxName, vol?: number): void;
}

export class Swimmer {
  /** under water (diving) vs floating on the surface */
  underwater = false;
  /** seconds the head has been under water */
  underwaterTime = 0;
  /** the surface under a floating swimmer at the last step (NaN when not floating) */
  private floatPrev = NaN;
  private autoSurface = false;
  private strokeT = 0;
  private readonly desired3 = new Vector3();

  constructor(private readonly h: SwimHost) {}

  /** The body went into the water at `prevVy` m/s (or up into it out of the Dry Deep). */
  enter(prevVy: number, fromBelow: boolean): void {
    const h = this.h, v = h.vel;
    const wasAir = h.mode === 'air';
    h.mode = 'swim';
    h.grounded = false;
    h.platform = null;
    h.gliding = h.glideDiving = false;
    h.dodgeT = h.dodgeKind === 'swim' ? h.dodgeT : -1;
    h.lng.t = 0;
    h.doubleUsed = false; h.airDashUsed = false; h.cutEnabled = false;
    h.mover.setSnap(false);
    if (fromBelow) {
      this.underwater = true;
      this.autoSurface = false;
      v.y *= 0.6;
    } else if (wasAir && prevVy < -3) {
      const sp = -prevVy;
      h.event('splash', sp);
      h.sfx(sp > 12 ? 'splash_big' : 'splash_small', clamp(sp / 25, 0.3, 1));
      if (sp > 9) {
        this.underwater = true; this.autoSurface = true;
        v.y = -Math.min(sp * 0.4, 10);
        h.event('dive', sp);
      } else {
        this.underwater = false;
        v.y = prevVy * 0.3;
      }
      v.x *= 0.6; v.z *= 0.6;
    } else {
      this.underwater = h.waterDepth > K.floatDepth + 1.2;
      v.y = Math.max(v.y, -2);
    }
    this.floatPrev = NaN;
    h.event('enterWater', Math.max(0, -prevVy));
  }

  /** One fixed step in the water. */
  tick(dt: number, I: PlayerIntent, dodgeReq: boolean): void {
    const h = this.h, v = h.vel;
    const S = h.world.sea;
    const sheet = h.progress.sheet;
    const rooted = h.rootT > 0;
    let mx = rooted ? 0 : I.moveX, mz = rooted ? 0 : I.moveZ;
    let mag = Math.hypot(mx, mz);
    if (mag > 1) { mx /= mag; mz /= mag; mag = 1; }
    const sy = Math.sin(I.camYaw), cyw = Math.cos(I.camYaw);
    const fwd = mx * sy + mz * cyw; // forward component along the camera
    const swimMult = sheet.swimMult || 1;
    const surf = h.surfaceY;

    // ---- surface swim
    if (!this.underwater) {
      const lookDive = mag > 0.3 && fwd > 0.5 * mag && I.camPitch < K.diveLookPitch;
      if (!rooted && (I.vertical < -0.3 || lookDive) && h.dodgeT < 0) {
        this.underwater = true;
        this.autoSurface = false;
        v.y = Math.min(v.y, -3);
        h.event('dive', 0);
        h.sfx('dive');
      } else if (h.jumpBufT > 0 && !rooted && h.waterDepth < K.floatDepth + 0.6) {
        // breach hop: out of the water and onto ledges / decks
        h.jumpBufT = 0;
        v.y = K.breachSpeed;
        h.jumpedNow = true;
        h.mode = 'air';
        h.airKind = 'breach';
        h.airT = 0;
        h.cutEnabled = false;
        h.doubleUsed = false;
        h.event('breach', K.breachSpeed);
        h.sfx('splash_small', 0.6);
        const r = h.mover.move(h.pos, v.x * dt, v.y * dt, v.z * dt, h.mres);
        if (r.ceiling) v.y = 0;
        h.event('exitWater', 0);
        return;
      }
    }

    if (dodgeReq && h.dodgeCd <= 0 && h.dodgeT < 0) {
      if (this.underwater) {
        this.desiredSwim(I, mx, mz, mag, fwd);
        const d = this.desired3;
        h.startDodge('swim', d.x, d.z, Math.hypot(d.x, d.z), d.y);
      } else h.startDodge('swim', mx, mz, mag, 0);
    }

    if (h.dodgeT >= 0) {
      const sp = h.dodgeSpeed(K.swimDashDist);
      v.x = h.dodgeDir.x * sp; v.z = h.dodgeDir.z * sp;
      if (this.underwater) v.y = h.dodgeDir.y * sp;
      h.dodgeT += dt;
      if (h.dodgeT >= h.body.dodgeTime) h.dodgeT = -1;
    }

    if (!this.underwater) {
      // ---- float on the animated surface
      if (h.dodgeT < 0) {
        const top = (I.sprint ? K.swimSurfSprint : K.swimSurf) * swimMult;
        this.accelH(mx * top, mz * top, mag, K.swimAccel, K.swimDecel, dt);
      }
      const target = surf - K.floatDepth;
      // (the swell's faces rise and fall at up to 2 m/s under a swimmer: she rides them, not lags them, so a crest
      // never closes over her head)
      const rise = Number.isFinite(this.floatPrev) && dt > 0 ? clamp((surf - this.floatPrev) / dt, -4, 4) : 0;
      this.floatPrev = surf;
      const want = clamp((target - h.pos.y) * 7 + rise, -5, 5);
      v.y += (want - v.y) * Math.min(1, 9 * dt);
    } else {
      this.floatPrev = NaN;
      // ---- 3D swim along the camera
      if (h.dodgeT < 0) {
        const top = (I.sprint ? K.swimUnderSprint : K.swimUnder) * swimMult;
        this.desiredSwim(I, mx, mz, mag, fwd);
        const d = this.desired3;
        const dl = d.length();
        if (dl > 0.05 || Math.abs(I.vertical) > 0.05) this.autoSurface = false;
        let tx = d.x * top, ty = d.y * top, tz = d.z * top;
        if (this.autoSurface) ty = 3;
        const ex = tx - v.x, ey = ty - v.y, ez = tz - v.z;
        const el = Math.hypot(ex, ey, ez);
        if (el > 1e-6) {
          const rate = dl > 0.05 || this.autoSurface ? K.swimAccel : K.swimDecel;
          const s = Math.min(el, rate * dt) / el;
          v.x += ex * s; v.y += ey * s; v.z += ez * s;
        }
      }
      // never rise past the floating height while diving: surface instead
      const head = h.pos.y + h.body.eye;
      if (head > surf - 0.15 && v.y > -0.5 && I.vertical >= -0.1) {
        this.underwater = false;
        this.autoSurface = false;
        if (this.underwaterTime > 0.6) { h.event('surface', this.underwaterTime); h.sfx(this.underwaterTime > 8 ? 'gasp' : 'surface'); }
      }
    }

    // updraft (risers) also push through water
    const draft = h.updraftAt();
    if (draft) { v.y += (draft.speed * 0.8 - v.y) * Math.min(1, 4 * dt); if (!this.underwater && h.pos.y < surf - K.floatDepth - 0.5) this.underwater = true; }

    // facing
    if (!h.lockYaw) {
      const hx = h.dodgeT >= 0 ? h.dodgeDir.x : mx, hz = h.dodgeT >= 0 ? h.dodgeDir.z : mz;
      if (Math.hypot(hx, hz) > 0.1) h.turnToward(Math.atan2(hx, hz), dt);
    }

    h.mover.setSnap(false);
    const r = h.mover.move(h.pos, v.x * dt, v.y * dt, v.z * dt, h.mres);
    if (r.wall) {
      const want = Math.hypot(v.x, v.z) * dt, got = Math.hypot(r.dx, r.dz);
      if (got < want - 1e-4) { const k = got / Math.max(want, 1e-6); v.x *= k; v.z *= k; }
    }
    if (r.ceiling && v.y > 0) v.y = 0;
    if (r.grounded && v.y < 0) v.y = 0;

    // strokes
    const hs = Math.hypot(v.x, v.z);
    if (hs > 1 || (this.underwater && v.length() > 1)) {
      this.strokeT += dt * (I.sprint ? 1.4 : 1);
      if (this.strokeT > 0.9) { this.strokeT = 0; h.event('stroke', hs); if (!this.underwater) h.sfx('swim_stroke', 0.5); }
    }

    // ---- transitions out of the water
    h.sampleWater();
    const cy = h.pos.y + 0.9;
    const x = h.pos.x, z = h.pos.z;
    if (!h.world.inWater(x, cy, z) && !h.world.inWater(x, h.pos.y + 0.1, z)) {
      const below = S.inHole(x, z) || cy < S.floorAt(x, z);
      if (below && h.surfaceY > cy || S.inHole(x, z) && h.pos.y < S.level - 2) {
        // out through the bottom of the held-up sea (or a hole's wall): bubble glide
        h.mode = 'air';
        this.underwater = false;
        h.event('exitWater', 0);
        h.startGlide();
        return;
      }
    }
    const ground = h.physics.groundAt(x, z, h.pos.y + 0.3);
    if (ground !== null && h.surfaceY - ground < K.swimExitDepth && h.pos.y - ground < 0.35 && h.pos.y - ground > -0.25) {
      // shallow enough to stand: wade out
      h.mode = 'ground';
      h.grounded = true;
      this.underwater = false;
      h.dodgeT = -1;
      h.event('exitWater', 0);
      return;
    }
    if (!this.underwater && h.waterDepth < 0.3) {
      // the water left us (tide, waves): fall
      h.mode = 'air';
      h.airKind = 'fall';
      h.event('exitWater', 0);
    }
  }

  private desiredSwim(I: PlayerIntent, mx: number, mz: number, mag: number, fwd: number): void {
    const sy = Math.sin(I.camYaw), cyw = Math.cos(I.camYaw);
    // side axis (perpendicular to the camera's horizontal forward)
    const rx = cyw, rz = -sy;
    const side = mx * rx + mz * rz;
    const cp = Math.cos(I.camPitch), sp = Math.sin(I.camPitch);
    const d = this.desired3.set(sy * cp * fwd + rx * side, sp * fwd + clamp(I.vertical, -1, 1), cyw * cp * fwd + rz * side);
    const l = d.length();
    if (l > 1) d.divideScalar(l);
  }

  private accelH(tx: number, tz: number, mag: number, accel: number, decel: number, dt: number): void {
    const v = this.h.vel;
    const dx = tx - v.x, dz = tz - v.z;
    const dl = Math.hypot(dx, dz);
    if (dl < 1e-6) return;
    const s = Math.min(dl, (mag > 0.05 ? accel : decel) * dt) / dl;
    v.x += dx * s; v.z += dz * s;
  }
}

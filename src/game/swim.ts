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
import { Currents, newFlow } from './currents';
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
  /** getting going: m/s² per m/s of top speed, and what a stroke against the way you are going adds */
  push: 5.6,
  brake: 1.7,
  /** hands off: the glide's drag (1/s) and the little that ends it (m/s²) */
  drag: 2,
  dragEnd: 0.7,
  /** a swimmer under water who does not mean to come up keeps the head this far under (m) */
  skim: 0.4,
  /** how much of a push up means it: the up button, or a stroke this steep */
  riseAt: 0.2,
  /** hauling out: how high over the water a ledge may be (m), how long pushed at it, how long it takes (s) */
  haulUp: 1.35,
  haulWait: 0.16,
  haulTime: 0.46,
  /** camPitch below this while swimming forward dives */
  diveLookPitch: -0.6,
  breachSpeed: 12.5,
} as const;
const K = SWIM_TUNING;

/**
 * The way a stroke goes for where the lens looks. The third-person lens rests a little above the hero looking
 * down, so a look near its rest is level: hands off the look never sinks (0.5 to 0.8 m/s before). From the
 * eyes, the stroke goes where they look, with a hair of level round the horizon.
 */
export function restPitch(pitch: number, eyes: boolean): number {
  if (eyes) return Math.abs(pitch) < 0.06 ? 0 : (pitch - Math.sign(pitch) * 0.06) * 1.05;
  return pitch > 0.02 ? (pitch - 0.02) * 1.25 : pitch < -0.34 ? (pitch + 0.34) * 1.3 : 0;
}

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
  yaw: number; waterDepth: number; surfaceY: number;
  rootT: number; jumpBufT: number; jumpedNow: boolean;
  airKind: AirKind; airT: number; cutEnabled: boolean; doubleUsed: boolean; airDashUsed: boolean;
  dodgeT: number; dodgeCd: number; dodgeKind: 'roll' | 'air' | 'swim'; readonly dodgeDir: Vector3;
  /** a swing's step (PlayerController.lunge); `dy` climbs or dives with it */
  readonly lng: { t: number; dx: number; dz: number; dy: number; speed: number };
  /** the dash's speed now, for a dash `dist` m long */
  dodgeSpeed(dist: number): number;
  startDodge(kind: 'roll' | 'air' | 'swim', mx: number, mz: number, mag: number, my?: number): void;
  turnToward(yaw: number, dt: number): void;
  sampleWater(): void;
  updraftAt(): Required<Updraft> | null;
  startGlide(): void;
  isOpenAt(x: number, z: number, g: number, flat?: number): boolean;
  event(type: PlayerEventType, strength: number): void;
  sfx(name: SfxName, vol?: number): void;
}

/** What the swimming animation needs, every step (the `hero` lane reads it as player.swim.motion). */
export interface SwimMotion {
  /** over all three axes, through the water: what a current adds is left out (m/s), and as a share of a sprint (0..1) */
  speed: number; effort: number;
  /** rad/s, + turning left; and the lean into it (rad, + left side down) */
  turnRate: number; bank: number;
  /** the body's nose: rad, + up */
  pitch: number;
  /** one arm cycle 0..1; it runs on at rest (treading water) and `event('stroke')` fires as it wraps on the move */
  stroke: number; strokeRate: number;
  under: boolean;
  /** just under the surface, held there */
  skim: boolean;
  /** 0..1 through a dash, -1 none */
  dash: number;
  /** 0..1 through hauling out onto a ledge, -1 none; the ledge's height over the water (m) */
  haul: number; haulHeight: number;
  /** seconds since the body went in, came up, went under, got out; and how it went in and out */
  sinceIn: number; sinceUp: number; sinceDive: number; sinceOut: number;
  inBy: 'wade' | 'drop' | 'plunge' | 'below'; outBy: 'wade' | 'hop' | 'haul' | 'fall' | 'left';
  /** the current it is in, '' none, and how hard it pulls (0..1) */
  current: string; carried: number;
}

export class Swimmer {
  /** under water (diving) vs floating on the surface */
  underwater = false;
  /** seconds the head has been under water */
  underwaterTime = 0;
  /** the surface under a floating swimmer at the last step (NaN when not floating) */
  private floatPrev = NaN;
  private autoSurface = false;
  /** the sea's currents (the game lays them; a bare rig has none) */
  currents: Currents | null = null;
  readonly motion: SwimMotion = {
    speed: 0, effort: 0, turnRate: 0, bank: 0, pitch: 0, stroke: 0, strokeRate: 0, under: false, skim: false, dash: -1, haul: -1, haulHeight: 0,
    sinceIn: 9, sinceUp: 9, sinceDive: 9, sinceOut: 9, inBy: 'wade', outBy: 'wade', current: '', carried: 0,
  };
  private readonly flow = newFlow();
  /** the current's share of the body's velocity */
  private readonly carry = new Vector3();
  private lastYaw = 0;
  private pushT = 0;
  /** hauling out: seconds into it (-1 none), from where to where */
  private haulT = -1; private readonly haulFrom = new Vector3(); private readonly haulTo = new Vector3();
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
    this.carry.set(0, 0, 0); this.pushT = 0; this.haulT = -1; this.lastYaw = h.yaw;
    const M = this.motion;
    M.sinceIn = 0; M.inBy = fromBelow ? 'below' : wasAir && prevVy < -9 ? 'plunge' : wasAir && prevVy < -3 ? 'drop' : 'wade';
    if (this.underwater) M.sinceDive = 0;
    h.event('enterWater', Math.max(0, -prevVy));
  }

  /** Put in the water by a teleport or a dismount: at rest, nothing held over. */
  reset(): void { this.carry.set(0, 0, 0); this.haulT = -1; this.pushT = 0; this.floatPrev = NaN; this.autoSurface = false; this.lastYaw = this.h.yaw; this.motion.haul = this.motion.dash = -1; }

  /** The body left the water on its own. */
  private left(by: SwimMotion['outBy']): void {
    const M = this.motion;
    M.sinceOut = 0; M.outBy = by; M.skim = false; M.dash = M.haul = -1; M.current = ''; M.carried = 0;
    this.carry.set(0, 0, 0); this.haulT = -1; this.pushT = 0;
    this.h.event('exitWater', 0);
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

    // ---- hauling out onto a ledge
    if (this.haulT >= 0) { this.haul(dt); return; }

    // ---- the current: the body swims in water that is itself moving, so take its share off, and back on at the end
    const C = this.carry, F = this.flow;
    v.sub(C);
    if (this.currents) this.currents.flow(h.pos.x, h.pos.y + 0.9, h.pos.z, F); else F.strength = 0;
    {
      const k = Math.min(1, dt * 3.2);
      let tx = F.vel.x, ty = this.underwater ? F.vel.y : 0, tz = F.vel.z;
      // hands off, it holds the swimmer near its middle
      if (F.strength > 0 && mag < 0.1) { const c = 0.9 * F.strength; tx += F.toHeart.x * c; tz += F.toHeart.z * c; if (this.underwater) ty += F.toHeart.y * c; }
      C.x += (tx - C.x) * k; C.y += (ty - C.y) * k; C.z += (tz - C.z) * k;
    }

    // ---- surface swim
    if (!this.underwater) {
      const lookDive = mag > 0.3 && fwd > 0.5 * mag && I.camPitch < K.diveLookPitch;
      if (!rooted && (I.vertical < -0.3 || lookDive) && h.dodgeT < 0) {
        this.underwater = true;
        this.autoSurface = false;
        v.y = Math.min(v.y, -3);
        this.motion.sinceDive = 0;
        h.event('dive', 0);
        h.sfx('dive');
      } else if (h.jumpBufT > 0 && !rooted && h.waterDepth < K.floatDepth + 0.6) {
        // breach hop: out of the water and onto ledges / decks
        h.jumpBufT = 0;
        v.add(C);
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
        this.left('hop');
        return;
      }
    }

    this.desiredSwim(I, mx, mz, mag, fwd);
    const d = this.desired3;
    if (dodgeReq && h.dodgeCd <= 0 && h.dodgeT < 0) {
      if (this.underwater) h.startDodge('swim', d.x, d.z, Math.hypot(d.x, d.z), d.y);
      else h.startDodge('swim', mx, mz, mag, 0);
    }

    if (h.dodgeT >= 0) {
      const sp = h.dodgeSpeed(K.swimDashDist);
      v.x = h.dodgeDir.x * sp; v.z = h.dodgeDir.z * sp;
      if (this.underwater) v.y = h.dodgeDir.y * sp;
      h.dodgeT += dt;
      if (h.dodgeT >= h.body.dodgeTime) h.dodgeT = -1;
    }
    // a swing carries the hero into its target, as it does on land
    const stroke = h.dodgeT < 0 && h.lng.t > 0;
    if (stroke) {
      const L = h.lng;
      v.x = L.dx * L.speed; v.z = L.dz * L.speed;
      if (this.underwater) v.y = L.dy * L.speed;
      L.t -= dt;
      if (L.t <= 0) v.multiplyScalar(0.3);
    }

    // (the swell's faces rise and fall at up to 2 m/s: a floating swimmer rides them, not lags them, so a crest
    // never closes over her head, and one skimming under them stays under)
    const swell = Number.isFinite(this.floatPrev) && dt > 0 ? clamp((surf - this.floatPrev) / dt, -4, 4) : 0;
    this.floatPrev = surf;
    let skim = false;
    if (!this.underwater) {
      // ---- float on the animated surface
      if (h.dodgeT < 0 && !stroke) {
        const top = (I.sprint ? K.swimSurfSprint : K.swimSurf) * swimMult;
        this.drive(mx * top, 0, mz * top, mag > 0.05, top, dt, false);
      }
      const want = clamp((surf - K.floatDepth - h.pos.y) * 7 + swell, -5, 5);
      v.y += (want - v.y) * Math.min(1, 9 * dt);
    } else {
      // ---- 3D swim along the camera
      const dl = d.length();
      if (dl > 0.05) this.autoSurface = false;
      if (h.dodgeT < 0 && !stroke) {
        const top = (I.sprint ? K.swimUnderSprint : K.swimUnder) * swimMult;
        if (this.autoSurface) this.drive(0, 3, 0, true, 2.1, dt, true); // (a plunge carries down before it turns)
        else this.drive(d.x * top, d.y * top, d.z * top, dl > 0.05, top, dt, true);
      }
      // near the surface: come up only when the player means it; else skim along just under
      const head = h.pos.y + h.body.eye;
      // (over a hole in the sea there is no surface, at -Infinity: nothing to skim under, the way out is below)
      const rise = !Number.isFinite(surf) || this.autoSurface || I.vertical > 0.3 || d.y > K.riseAt || (h.dodgeT >= 0 && h.dodgeDir.y > K.riseAt);
      if (head > surf - 0.15 && v.y > -0.5 && I.vertical >= -0.1 && (rise || h.mres.grounded)) {
        this.underwater = false;
        this.autoSurface = false;
        this.motion.sinceUp = 0;
        if (this.underwaterTime > 0.6) { h.event('surface', this.underwaterTime); h.sfx(this.underwaterTime > 8 ? 'gasp' : 'surface'); }
      } else if (!rise && head > surf - K.skim - 0.5) {
        const lid = (surf - K.skim - head) * 6 + swell - C.y;
        if (v.y > lid) v.y = lid;
        skim = head > surf - K.skim - 0.35;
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

    const own = v.length();
    v.add(C);
    h.mover.setSnap(false);
    const r = h.mover.move(h.pos, v.x * dt, v.y * dt, v.z * dt, h.mres);
    let blocked = false;
    if (r.wall) {
      const want = Math.hypot(v.x, v.z) * dt, got = Math.hypot(r.dx, r.dz);
      if (got < want - 1e-4) { const k = got / Math.max(want, 1e-6); v.x *= k; v.z *= k; blocked = k < 0.45; C.x *= k; C.z *= k; }
    }
    if (r.ceiling && v.y > 0) v.y = 0;
    if (r.grounded && v.y < 0) v.y = 0;
    // pushed at a ledge the arms can reach: haul out
    this.pushT = blocked && !this.underwater && mag > 0.5 && !rooted && h.dodgeT < 0 ? this.pushT + dt : 0;
    if (this.pushT > K.haulWait) { this.pushT = 0; if (this.findLedge(mx / mag, mz / mag, surf)) return; }

    this.feel(dt, I, own, d, mag, skim);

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
        this.left('left');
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
      this.left('wade');
      return;
    }
    if (!this.underwater && h.waterDepth < 0.3) {
      // the water left us (tide, waves): fall
      h.mode = 'air';
      h.airKind = 'fall';
      this.left('fall');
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

  /**
   * The stroke: speed up toward (tx, ty, tz), harder when that is against the way the body goes, or glide to a
   * stop with the hands off. `deep` steers up and down too (afloat, the swell owns the height).
   */
  private drive(tx: number, ty: number, tz: number, on: boolean, top: number, dt: number, deep: boolean): void {
    const v = this.h.vel, vy = deep ? v.y : 0, sp = Math.hypot(v.x, vy, v.z);
    if (!on) {
      if (sp < 1e-6) return;
      const k = Math.max(0, sp - (sp * K.drag + K.dragEnd) * dt) / sp;
      v.x *= k; v.z *= k; if (deep) v.y *= k;
      return;
    }
    const ex = tx - v.x, ey = ty - vy, ez = tz - v.z, el = Math.hypot(ex, ey, ez);
    if (el < 1e-6) return;
    const tl = Math.hypot(tx, ty, tz), against = sp > 0.3 && tl > 0.01 ? clamp(-(v.x * tx + vy * ty + v.z * tz) / (sp * tl), 0, 1) : 0;
    const s = Math.min(el, top * (K.push + K.brake * against) * dt) / el;
    v.x += ex * s; v.z += ez * s; if (deep) v.y += ey * s;
  }

  /** What the animation reads, and the strokes' sound and ripples. */
  private feel(dt: number, I: PlayerIntent, speed: number, d: Vector3, mag: number, skim: boolean): void {
    const h = this.h, M = this.motion, v = h.vel, C = this.carry, ease = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, k * dt);
    M.sinceIn += dt; M.sinceUp += dt; M.sinceDive += dt;
    M.speed = speed; M.effort = clamp(speed / K.swimUnderSprint, 0, 1); M.under = this.underwater; M.skim = skim;
    let dy = h.yaw - this.lastYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.lastYaw = h.yaw;
    M.turnRate = ease(M.turnRate, dt > 0 ? clamp(dy / dt, -14, 14) : 0, 12);
    M.bank = ease(M.bank, clamp(M.turnRate * (0.03 + 0.03 * M.effort), -0.7, 0.7), 9);
    M.pitch = ease(M.pitch, this.underwater && speed > 0.4 ? Math.atan2(v.y - C.y, Math.max(0.5, Math.hypot(v.x - C.x, v.z - C.z))) : 0, 8);
    M.dash = h.dodgeT >= 0 ? clamp(h.dodgeT / h.body.dodgeTime, 0, 1) : -1;
    M.current = this.flow.strength > 0.05 ? this.flow.id : ''; M.carried = this.flow.strength;
    const on = mag > 0.1 || d.lengthSq() > 0.02;
    M.strokeRate = ease(M.strokeRate, !on ? 0.45 : I.sprint ? 1.55 : 1.1, 6);
    M.stroke += dt * M.strokeRate;
    if (M.stroke >= 1) { M.stroke -= 1; if (on && speed > 1) { h.event('stroke', speed); if (!this.underwater) h.sfx('swim_stroke', 0.5); } }
  }

  /** A ledge ahead at arm's reach over the water, with room to stand on it: start the haul. */
  private findLedge(dx: number, dz: number, surf: number): boolean {
    const h = this.h, p = h.pos;
    for (const out of [0.6, 0.85, 1.1]) {
      const x = p.x + dx * out, z = p.z + dz * out, g = h.physics.groundAt(x, z, surf + K.haulUp + 0.1);
      if (g === null || g > surf + K.haulUp || g < p.y + 0.7 || g < surf - 0.6 || !h.isOpenAt(x, z, g, 0.7)) continue;
      // (nothing over the head on the way up)
      if (h.world.raycast(p.x, p.y + 1.2, p.z, 0, 1, 0, Math.max(0.3, g + 2 - p.y - 1.2))) continue;
      this.haulFrom.copy(p); this.haulTo.set(x, g + 0.05, z); this.haulT = 0;
      this.motion.haul = 0; this.motion.haulHeight = g - surf;
      h.vel.set(0, 0, 0); this.carry.set(0, 0, 0);
      h.event('haul', g - surf); h.sfx('surface', 0.7);
      return true;
    }
    return false;
  }
  /** Up over the edge, then in onto it. */
  private haul(dt: number): void {
    const h = this.h, a = this.haulFrom, b = this.haulTo;
    this.haulT += dt;
    const u = Math.min(1, this.haulT / K.haulTime), s = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
    const up = s(u / 0.7), over = s((u - 0.45) / 0.55);
    this.motion.haul = u;
    h.pos.set(a.x + (b.x - a.x) * over, a.y + (b.y - a.y) * up, a.z + (b.z - a.z) * over);
    h.mover.setFeet(h.pos);
    if (u < 1) return;
    const x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z) || 1;
    h.vel.set((x / l) * 2, 0, (z / l) * 2);
    h.mode = 'ground'; h.grounded = true; this.underwater = false; h.dodgeT = -1;
    this.left('haul');
  }
}

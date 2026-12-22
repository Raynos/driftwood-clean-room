// The Sandpiper: an arcade sailboat (~5 m hull) riding the animated sea. Headless.
//
// Frame: forward = (sin yaw, 0, cos yaw) (same as the player); pitch > 0 = bow up;
// roll > 0 = starboard (right) side down. `quat` = Euler YXZ (-pitch, yaw, roll).
// `pos` is the hull centre at the waterline.

import { Euler, Quaternion, Vector3 } from 'three';
import type { Bus, SfxName } from '../sim/api';
import type { GameWorld } from '../world/world';
import { EXTENT } from '../world/layout';
import type { Physics } from './physics';
import type { Mount } from './player';

export const BOAT_TUNING = {
  length: 5,
  beam: 2.1,
  /** deck height above the waterline */
  deck: 0.45,
  top: 13,
  topBigSail: 17,
  /** boost: multiplier on top speed and acceleration while held */
  boostMult: 1.25,
  reverse: 3,
  accel: 5.5,
  reverseAccel: 4,
  /** slowing when throttle is below the current speed */
  brake: 3,
  /** coasting drag: dv/dt = -(dragK + dragV * |v|) */
  dragK: 0.6,
  dragV: 0.25,
  /** rad/s at full steer */
  turn: 1.3,
  /** how fast the hull velocity follows the heading (1/s); lower = more drift */
  grip: 3.2,
  /** water needed under every hull probe */
  minDepth: 0.5,
  heel: 0.22,
  /** the most the hull pitches and rolls (rad), whatever the swell */
  maxPitch: 0.28, maxRoll: 0.22,
  heaveK: 55, heaveC: 7.5,
  tiltK: 70, tiltC: 10,
  hopGravity: 18,
  /** the surface under the hull must have been rising at least this fast (m/s) for a crest hop (a swell's face
   *  rises at 3 to 6 m/s under a hull at full sail: only a tall one throws her, two or three times a minute) */
  hopCrest: 3.5,
  hopBonus: 1.4,
  summonDepth: 1.5,
  summonRange: 40,
  exitRange: 6,
  /** rad/s the hull spins at (sculling round) while `pivot` is set, even at rest */
  pivotTurn: 2.2,
} as const;
const B = BOAT_TUNING;

export interface BoatInput {
  throttle: number;
  steer: number;
  boost: boolean;
  /** turn on the spot: steer spins the hull at pivotTurn whatever the speed (steer > 0 still turns right) */
  pivot?: boolean;
  /** the way the stick points, in the world (0..1 long): aground, she is poled off that way (SHOVE) */
  wantX?: number; wantZ?: number;
}

export type BoatEventType = 'hop' | 'splash' | 'beach' | 'bump' | 'sail';
export interface BoatEvent { type: BoatEventType; strength: number }

export interface BoatDeps { world: GameWorld; physics: Physics; bus?: Bus }

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const wrapPi = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };

/** pinned this long with the stick held, the hull starts to work itself free; it glides at this speed */
export const UNSTICK_T = 0.45;
const UNSTICK_V = 5;
/** how far (m) it looks for open water, and how long a longer glide there may take (s) */
/** less way (m) and less turn (rad) than this since she last made any, with the helm held, is pinned */
const PIN_WAY = 0.3, PIN_TURN = 0.4;
/** ...unless nothing has touched her for this long (s): then she is only gathering way */
const PIN_CLEAR = 0.2;
const UNSTICK_REACH = 40;
/** pinned again within AGAIN s of being freed, she is walked round (rad/s) to the stick's heading, to a spot this near (m) */
const TURN_REACH = 8, WALK_ROUND = 4, AGAIN = 4;
const UNSTICK_GLIDE = 3;
/** the way she has on (m/s) when she has been worked free */
const CAST_OFF = 2.5;

/**
 * Poling off: aground, or for `hold` s after, with the stick more than `off` rad from the bow, the hull is pushed
 * bodily the way the stick points, and away from the shallows under her, at up to `v` m/s, and the bow comes
 * round as she clears. (Reversing and turning at once, each barred by the shallows, held her up to 9 s.)
 */
const SHOVE = { v: 4.2, hold: 0.7, off: 0.35, lean: 0.9 } as const;

/** hull probe points in the boat frame: [forward, right] */
const PROBES: readonly [number, number][] = [
  [2.5, 0], [-2.4, 0], [1.3, 0.95], [1.3, -0.95], [-1.2, 1.0], [-1.2, -1.0], [0, 1.05], [0, -1.05],
];

const _e = new Euler(0, 0, 0, 'YXZ');
const _v = new Vector3();

export class Boat implements Mount {
  readonly kind = 'sail' as const;
  readonly pos = new Vector3();
  yaw = 0;
  pitch = 0;
  roll = 0;
  /** forward throttle speed (m/s, negative = reverse) */
  speed = 0;
  /** actual horizontal hull velocity (lags the heading in turns) */
  readonly vel = new Vector3();
  /** set by the game for currents (the Maelstrom spiral, rivers); added to the hull motion */
  readonly externalVel = new Vector3();
  readonly quat = new Quaternion();
  /** 0..1 sail fill for the view */
  sailAmount = 0;
  /** 0..1 wake strength for the view */
  wake = 0;
  /** blocked by shallows or a solid this step */
  grounded = false;
  /** in the air off a swell crest (or falling into a hole) */
  airborne = false;
  bigSail = false;
  /** handling from the Sandpiper's fittings (src/data/fittings.ts); 1 = as built */
  fit = { speed: 1, turn: 1, grip: 1, accel: 1, boost: 1 };
  /** the game allows sailing into holes (the Maelstrom descent); otherwise their rims block like shallows */
  allowHoles = false;
  /** held by something else (the diving bell): step() leaves pos and yaw alone and levels the hull */
  held = false;
  readonly onEvent: ((e: BoatEvent) => void)[] = [];
  /** emit 'sfx' bus events (needs a bus) */
  emitSfx = true;

  private readonly world: GameWorld;
  private readonly physics: Physics;
  private readonly bus: Bus | null;
  private heaveV = 0;
  private pitchV = 0;
  private rollV = 0;
  private yawRate = 0;
  private prevTarget = NaN;
  private svPrev = 0;
  private svPeak = 0;
  private hopCd = 0;
  private bonus = 0;
  private wasGrounded = false;
  /** seconds pinned (grounded and not moving); past UNSTICK_T the hull glides itself to open water */
  private pinnedT = 0;
  /** where she last made way (x, z) and her heading then (y) */
  private readonly pinAt = new Vector3();
  private readonly free = new Vector3(NaN, 0, NaN);
  private freedT = 1e9;
  private clearT = 0;
  private freeV: number = UNSTICK_V;
  private shoveT = 0;
  private readonly pole = new Vector3();
  private wasSailing = false;
  private readonly probeDepth = new Float64Array(PROBES.length);

  constructor(deps: BoatDeps, x = 0, z = 0, yaw = 0) {
    this.world = deps.world;
    this.physics = deps.physics;
    this.bus = deps.bus ?? null;
    this.place(x, z, yaw);
  }

  // ---- Mount ----------------------------------------------------------------------------
  /** the helm, at the stern on deck */
  seat(out: Vector3): Vector3 {
    return this.local(-1.0, 0, B.deck, out);
  }

  /** a point in the boat frame (forward, right, up) to world */
  local(f: number, r: number, u: number, out: Vector3): Vector3 {
    // local axes: +z forward, -x right, +y up
    out.set(-r, u, f).applyQuaternion(this.quat);
    return out.add(this.pos);
  }

  get deckY(): number { return this.pos.y + B.deck; }
  get inHole(): boolean { return this.world.sea.inHole(this.pos.x, this.pos.z); }

  // ---- placement ---------------------------------------------------------------------------
  place(x: number, z: number, yaw = this.yaw): void {
    const s = this.world.sea.surfaceAt(x, z);
    this.pos.set(x, Number.isFinite(s) ? s : this.world.sea.level, z);
    this.yaw = wrapPi(yaw);
    this.speed = 0; this.vel.set(0, 0, 0);
    this.pitch = this.roll = 0;
    this.heaveV = this.pitchV = this.rollV = 0;
    this.yawRate = 0; this.bonus = 0;
    this.airborne = false; this.grounded = false;
    this.prevTarget = NaN;
    this.free.x = NaN; this.pinnedT = 0; this.freedT = 1e9; this.shoveT = 0; this.wasGrounded = false; // (a glide under way belongs to where she was)
    this.updateQuat();
  }

  /** Water depth (surface - sea floor) at a point; -Infinity in holes (unless allowed) and on land. */
  depthAt(x: number, z: number): number {
    const S = this.world.sea;
    if (S.inHole(x, z)) return this.allowHoles ? Infinity : -Infinity;
    if (Math.abs(x) > EXTENT - 3 || Math.abs(z) > EXTENT - 3) return -Infinity;
    return S.surfaceAt(x, z) - S.floorAt(x, z);
  }

  /** Find the nearest spot with >= 1.5 m of water within 40 m and put the boat there. */
  summonNear(playerPos: Vector3): boolean {
    const px = playerPos.x, pz = playerPos.z;
    let best = -1, bx = 0, bz = 0;
    for (let r = 0; r <= B.summonRange; r += 2) {
      const n = r === 0 ? 1 : Math.max(8, Math.round((Math.PI * 2 * r) / 2.5));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const x = px + Math.sin(a) * r, z = pz + Math.cos(a) * r;
        if (this.depthAt(x, z) < B.summonDepth) continue;
        const yaw = r > 0.5 ? a : this.yaw;
        if (!this.fits(x, z, yaw)) continue;
        best = r; bx = x; bz = z;
        break;
      }
      if (best >= 0) break;
    }
    if (best < 0) return false;
    // point the bow away from the player (out to sea)
    const yaw = best > 0.5 ? Math.atan2(bx - px, bz - pz) : this.yaw;
    this.place(bx, bz, yaw);
    return true;
  }

  /** she floats at (x, z) on this heading, clear of the ground and of every solid */
  fits(x: number, z: number, yaw: number): boolean {
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -fz, rz = fx;
    for (const [f, r] of PROBES) {
      if (this.depthAt(x + fx * f + rx * r, z + fz * f + rz * r) < B.minDepth + 0.3) return false;
    }
    const s = this.world.sea.surfaceAt(x, z);
    return !this.physics.overlapSphere(x, s + 0.9, z, 1.3) && !this.physics.overlapSphere(x + fx * 1.6, s + 0.9, z + fz * 1.6, 1.0) && !this.physics.overlapSphere(x - fx * 1.6, s + 0.9, z - fz * 1.6, 1.0);
  }

  /** Close enough to climb aboard (swimming alongside or standing on a dock). */
  canBoardFrom(p: Vector3): boolean {
    const dx = p.x - this.pos.x, dz = p.z - this.pos.z;
    if (dx * dx + dz * dz > 3.6 * 3.6) return false;
    // from a quay over her at low water you drop in (whistleHigh): up to 6.5 m over the deck
    const dy = p.y - this.deckY;
    return dy > -2.6 && dy < 6.5;
  }

  /** A safe dismount spot: walkable dry land within 6 m if any, else the water beside the hull. */
  exitPoint(out: Vector3): Vector3 {
    const S = this.world.sea, P = this.physics;
    const deck = this.deckY;
    let bestD = Infinity;
    for (let r = 2.5; r <= B.exitRange + 1e-6; r += 0.75) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + this.yaw;
        const x = this.pos.x + Math.sin(a) * r, z = this.pos.z + Math.cos(a) * r;
        const g = P.groundAt(x, z, deck + 2);
        if (g === null || g > deck + 2 || g < S.surfaceAt(x, z) + 0.15) continue;
        // walkable: the ground around is not much higher or lower
        let ok = true;
        for (const [ox, oz] of [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]] as const) {
          const h = P.groundAt(x + ox, z + oz, g + 1);
          if (h === null || Math.abs(h - g) > 0.6) { ok = false; break; }
        }
        if (!ok || P.overlapSphere(x, g + 1.0, z, 0.35)) continue;
        if (r < bestD) { bestD = r; out.set(x, g + 0.05, z); }
      }
      if (bestD < Infinity) return out;
    }
    // water beside the hull (starboard, or port if starboard is blocked)
    for (const side of [1, -1]) {
      this.local(0, 2.6 * side, 0, out);
      if (this.depthAt(out.x, out.z) > 1.4) { out.y = S.surfaceAt(out.x, out.z) - 1.35; return out; }
    }
    this.local(0, 2.6, 0, out);
    out.y = Math.max(S.surfaceAt(out.x, out.z) - 1.35, (P.groundAt(out.x, out.z, this.deckY) ?? -Infinity) + 0.05);
    return out;
  }

  /** Throw the hull up off the water at `vy` m/s (waterspouts, cannon near-misses). Ignored while held. */
  launch(vy: number): void {
    if (this.held || !(vy > 0)) return;
    this.airborne = true;
    this.heaveV = Math.max(this.heaveV, vy);
  }

  // ---- stepping ---------------------------------------------------------------------------------
  step(dt: number, input: BoatInput): void {
    dt = Math.min(Math.max(dt, 0), 0.1);
    if (dt <= 0) return;
    if (this.held) {
      const k = Math.exp(-4 * dt);
      this.pitch *= k; this.roll *= k;
      this.speed = 0; this.vel.set(0, 0, 0);
      this.heaveV = this.pitchV = this.rollV = this.yawRate = 0;
      this.sailAmount *= k; this.wake *= k;
      this.airborne = false; this.grounded = false;
      this.prevTarget = NaN;
      this.updateQuat();
      return;
    }
    const n = Math.max(1, Math.ceil(dt / (1 / 60) - 1e-4));
    for (let i = 0; i < n; i++) this.tick(dt / n, input);
  }

  private tick(dt: number, I: BoatInput): void {
    const S = this.world.sea;
    const throttle = clamp(I.throttle || 0, -1, 1), steer = clamp(I.steer || 0, -1, 1);
    const boost = !!I.boost && throttle > 0;
    const F = this.fit;
    const top = (this.bigSail ? B.topBigSail : B.top) * F.speed * (boost ? B.boostMult * F.boost : 1);
    this.hopCd -= dt;
    this.bonus = Math.max(0, this.bonus - 0.6 * dt);

    // ---- throttle
    const target = throttle >= 0 ? throttle * top : throttle * B.reverse;
    let sp = this.speed;
    if (Math.abs(throttle) < 0.02) {
      const d = (B.dragK + B.dragV * Math.abs(sp)) * dt;
      sp = Math.abs(sp) <= d ? 0 : sp - Math.sign(sp) * d;
    } else if (sp < target) {
      sp = Math.min(target, sp + (sp < 0 ? B.reverseAccel + B.brake : B.accel * F.accel * (boost ? 1.6 : 1)) * dt);
    } else if (sp > target) {
      sp = Math.max(target, sp - (sp > 0 ? Math.max(B.brake, (B.dragK + B.dragV * sp)) : B.reverseAccel) * dt);
    }
    if (this.grounded) sp *= Math.exp(-2 * dt);
    this.speed = sp;
    const eff = sp + (sp > 0 ? this.bonus : 0);

    // ---- steering: scaled by speed, reversed when backing
    const as = Math.abs(sp);
    let rate = B.turn * F.turn * (0.3 + 0.7 * clamp(as / 6, 0, 1)) * (1 - 0.25 * clamp((as - 10) / 7, 0, 1));
    if (sp < -0.1) rate = -rate;
    let wantRate = -steer * rate; // steer > 0 turns right (yaw decreases)
    if (I.pivot) wantRate = -steer * Math.max(Math.abs(rate), B.pivotTurn);
    this.yawRate += (wantRate - this.yawRate) * Math.min(1, 6 * dt);
    if (this.airborne) this.yawRate *= 0.98;

    // ---- hull velocity follows the heading with a little drift
    const newYaw = wrapPi(this.yaw + this.yawRate * dt);
    const fx = Math.sin(newYaw), fz = Math.cos(newYaw);
    const k = Math.min(1, (this.airborne ? 0.3 : B.grip * F.grip) * dt);
    this.vel.x += (fx * eff - this.vel.x) * k;
    this.vel.z += (fz * eff - this.vel.z) * k;
    this.shoveT = this.wasGrounded ? SHOVE.hold : Math.max(0, this.shoveT - dt);
    const pole = this.shoveT > 0 && !this.airborne && this.poleOff(I.wantX ?? 0, I.wantZ ?? 0, this.pole);
    if (pole) { const c = Math.min(1, 6 * dt); this.vel.x += (this.pole.x - this.vel.x) * c; this.vel.z += (this.pole.z - this.vel.z) * c; }
    const mx = (this.vel.x + this.externalVel.x) * dt, mz = (this.vel.z + this.externalVel.z) * dt;

    // ---- collide: shallows (terrain vs surface) and registered solids
    this.grounded = false;
    let nx = this.pos.x + mx, nz = this.pos.z + mz, ny = newYaw;
    if (!this.poseOk(nx, nz, ny)) {
      this.grounded = true;
      if (this.poseOk(nx, nz, this.yaw)) ny = this.yaw;
      else if (this.poseOk(this.pos.x, this.pos.z, ny)) { nx = this.pos.x; nz = this.pos.z; }
      else if (this.poseOk(nx, this.pos.z, this.yaw)) { nz = this.pos.z; ny = this.yaw; }
      else if (this.poseOk(this.pos.x, nz, this.yaw)) { nx = this.pos.x; ny = this.yaw; }
      else { nx = this.pos.x; nz = this.pos.z; ny = this.yaw; }
    }
    if (this.grounded) {
      // soft stop: bleed the velocity that pushed us in
      const ax = (nx - this.pos.x) / dt, az = (nz - this.pos.z) / dt;
      this.vel.x += (ax - this.externalVel.x - this.vel.x) * Math.min(1, 10 * dt);
      this.vel.z += (az - this.externalVel.z - this.vel.z) * Math.min(1, 10 * dt);
      if (ny === this.yaw) this.yawRate *= 0.5;
      if (!this.wasGrounded && Math.abs(this.speed) > 1.5) {
        this.emit(this.lastBlockSolid ? 'bump' : 'beach', Math.abs(this.speed));
        this.sfx(this.lastBlockSolid ? 'hit_wood' : 'boat_beach', clamp(Math.abs(this.speed) / 10, 0.2, 1));
      }
    }
    this.wasGrounded = this.grounded;
    // pinned with the stick held: after a moment the hull works itself free, gliding to the nearest pose with
    // water under every probe and nothing round the hull (findFree). Driven on at a beach she is beached, and
    // stays put; driven on at a bar or a reef with water past it, she comes over or round it.
    // (net way from where she was last seen moving: a bow that bobs on and off a bar is pinned all the same)
    const leaving = throttle < -0.02 || Math.abs(steer) > 0.02, trying = leaving || throttle > 0.02;
    const P = this.pinAt;
    if (!trying || this.airborne || Math.hypot(nx - P.x, nz - P.z) > PIN_WAY || Math.abs(wrapPi(ny - P.y)) > PIN_TURN) { this.pinnedT = 0; P.set(nx, ny, nz); }
    else if (this.grounded) { this.pinnedT += dt; this.clearT = 0; }
    else if (this.pinnedT > 0) { this.clearT += dt; if (this.clearT > PIN_CLEAR) this.pinnedT = 0; else this.pinnedT += dt; }
    this.freedT += dt;
    const again = this.freedT < AGAIN;
    if (this.pinnedT > (again ? UNSTICK_T / 2 : UNSTICK_T) && !Number.isFinite(this.free.x)) {
      const wx = I.wantX ?? 0, wz = I.wantZ ?? 0;
      if (again && leaving && Math.hypot(wx, wz) > 0.1) this.findFree(this.free, false, Math.atan2(wx, wz));
      if (!Number.isFinite(this.free.x)) this.findFree(this.free, !leaving);
      if (Number.isFinite(this.free.x)) this.freeV = Math.max(UNSTICK_V, Math.hypot(this.free.x - this.pos.x, this.free.z - this.pos.z) / UNSTICK_GLIDE);
      else this.pinnedT = 0; // nowhere to go: look again in a moment, not every tick
    }
    if (Number.isFinite(this.free.x)) {
      const fx0 = this.free.x - this.pos.x, fz0 = this.free.z - this.pos.z, d = Math.hypot(fx0, fz0), st = Math.min(d, this.freeV * dt), turn = wrapPi(this.free.y - this.yaw);
      if (d < 0.05 && Math.abs(turn) < 0.03) {
        this.freedT = 0; this.free.x = NaN; this.pinnedT = 0; this.grounded = false;
        // pushed off with way on, when she lies the way the stick points
        const wx = I.wantX ?? 0, wz = I.wantZ ?? 0;
        if (Math.hypot(wx, wz) > 0.1 && Math.abs(wrapPi(Math.atan2(wx, wz) - this.yaw)) < 0.5) { this.speed = CAST_OFF; this.vel.set(Math.sin(this.yaw) * CAST_OFF, 0, Math.cos(this.yaw) * CAST_OFF); }
      }
      else { nx = this.pos.x + (fx0 / (d || 1)) * st; nz = this.pos.z + (fz0 / (d || 1)) * st; ny = wrapPi(this.yaw + clamp(turn, -WALK_ROUND * dt, WALK_ROUND * dt)); this.speed = 0; this.vel.set(0, 0, 0); }
    }
    this.pos.x = nx; this.pos.z = nz; this.yaw = ny;

    // ---- ride the surface: heave, pitch, roll springs (underdamped: a little overshoot)
    const fx2 = Math.sin(this.yaw), fz2 = Math.cos(this.yaw), rx = -fz2, rz = fx2;
    const surf = (f: number, r: number) => {
      const x = this.pos.x + fx2 * f + rx * r, z = this.pos.z + fz2 * f + rz * r;
      const s = S.surfaceAt(x, z);
      const u = this.world.terrain.upperAt(x, z);
      // resting on the sand when the tide leaves us
      return Math.max(Number.isFinite(s) ? s : S.level - 40, u + 0.3);
    };
    const hb = surf(2.2, 0), hs = surf(-2.2, 0), hp = surf(0, -1.0), hr = surf(0, 1.0), hc = surf(0, 0);
    const holeHere = S.inHole(this.pos.x, this.pos.z);
    let targetY = (hb + hs + hp + hr + 2 * hc) / 6;
    if (holeHere) targetY = -Infinity;
    const heelT = clamp(-this.yawRate / B.turn, -1, 1) * B.heel * clamp(Math.abs(this.speed) / B.top, 0, 1) * Math.sign(this.speed || 1);
    // the bow lifts a little under way
    const pitchT = Math.atan2(hb - hs, 4.4) + 0.05 * clamp(this.speed / B.top, 0, 1);
    const rollT = Math.atan2(hp - hr, 2.0) + heelT;

    if (this.airborne) {
      this.heaveV -= B.hopGravity * dt;
      this.pos.y += this.heaveV * dt;
      if (this.pos.y <= targetY) {
        this.pos.y = targetY;
        this.emit('splash', Math.abs(this.heaveV));
        this.sfx(this.heaveV < -7 ? 'splash_big' : 'splash_small', clamp(Math.abs(this.heaveV) / 8, 0.2, 1));
        this.heaveV *= -0.25;
        this.airborne = false;
        this.prevTarget = targetY;
      }
      this.pitchV += (-1.2 * this.pitchV - 0.6 * this.pitch) * dt; // nose drops gently in the air
    } else if (!Number.isFinite(targetY)) {
      // over a hole: fall
      this.airborne = true;
      this.heaveV = Math.min(this.heaveV, 0);
    } else {
      // crest hop: the surface under us was rising fast and has turned to fall away
      const sv = Number.isFinite(this.prevTarget) ? (targetY - this.prevTarget) / dt : 0;
      this.prevTarget = targetY;
      if (sv > 0) this.svPeak = Math.max(this.svPeak, sv); else if (this.svPrev <= 0) this.svPeak *= Math.exp(-3 * dt);
      if (this.svPrev > 0 && sv <= 0 && this.svPeak > B.hopCrest && this.speed > 9 && this.hopCd <= 0 && !this.grounded) {
        this.airborne = true;
        this.heaveV = Math.min(5, Math.max(this.heaveV, 0) * 0.5 + 0.8 + 0.45 * this.svPeak + 0.05 * (this.speed - 9));
        this.hopCd = 1.5;
        this.bonus = Math.min(this.bonus + B.hopBonus, 3);
        this.pitchV += 0.6;
        this.svPeak = 0;
        this.emit('hop', this.heaveV);
      } else {
        this.heaveV += (B.heaveK * (targetY - this.pos.y) - B.heaveC * this.heaveV) * dt;
        this.pos.y += this.heaveV * dt;
      }
      this.svPrev = sv;
      this.pitchV += (B.tiltK * (pitchT - this.pitch) - B.tiltC * this.pitchV) * dt;
    }
    this.rollV += (B.tiltK * (rollT - this.roll) - B.tiltC * this.rollV) * dt;
    // (capped, so a swell never throws the helm about: the sea rides under her, not through the lens)
    this.pitch = clamp(this.pitch + this.pitchV * dt, -B.maxPitch, B.maxPitch);
    this.roll = clamp(this.roll + this.rollV * dt, -B.maxRoll, B.maxRoll);
    this.updateQuat();

    // ---- view values
    const sailT = this.speed > 0 ? clamp(Math.max(throttle, this.speed / top), 0, 1) : 0;
    this.sailAmount += (sailT - this.sailAmount) * Math.min(1, 3 * dt);
    const sailing = throttle > 0.5;
    if (sailing && !this.wasSailing) { this.emit('sail', throttle); this.sfx('sail_catch', 0.6); }
    this.wasSailing = sailing;
    const hsp = Math.hypot(this.vel.x, this.vel.z);
    const wakeT = this.airborne ? 0 : clamp(hsp / B.top, 0, 1);
    this.wake += (wakeT - this.wake) * Math.min(1, 4 * dt);
  }

  private lastBlockSolid = false;

  /**
   * The nearest spot (same heading, within UNSTICK_REACH m) with water under every probe and no solid round the
   * hull. One she can reach over water comes first, then one over sand; through a solid only when it lies
   * within 6 m and nothing else does (she is jammed in it). `ahead`: only what lies past the bow, over water.
   * `to`: another heading she is to lie on there, over water, within TURN_REACH m: in a cove too narrow to swing
   * round in, she is walked round. (out.y: the heading.)
   */
  private findFree(out: Vector3, ahead: boolean, to?: number): void {
    const yaw = to ?? this.yaw, reach = to === undefined ? UNSTICK_REACH : TURN_REACH;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -fz, rz = fx, y = this.pos.y + 0.75;
    out.y = yaw;
    let sand: [number, number] | null = null, through: [number, number] | null = null;
    for (let r = 0.5; r <= reach; r += r < 6 ? 0.5 : 1.5) {
      const n = Math.max(8, Math.round(Math.min(r * 6, 12 + r * 3)));
      let best = -1, bx = 0, bz = 0;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a), x = this.pos.x + dx * r, z = this.pos.z + dz * r;
        if (ahead && dx * fx + dz * fz < 0.5) continue;
        let shallow = Infinity;
        for (const [f, s] of PROBES) { shallow = Math.min(shallow, this.depthAt(x + fx * f + rx * s, z + fz * f + rz * s)); if (shallow < B.minDepth + 0.2) break; }
        if (shallow < B.minDepth + 0.2 || shallow <= best) continue;
        if (this.physics.overlapSphere(x + fx * 1.5, y, z + fz * 1.5, 1.0) || this.physics.overlapSphere(x - fx * 1.4, y, z - fz * 1.4, 1.0) || this.physics.overlapSphere(x, y, z, 1.0)) continue;
        // the way there: a solid across it, or sand
        const h = this.physics.sphereCast(this.pos.x, y, this.pos.z, dx, 0, dz, 0.6, r, false);
        if (h && Math.abs(h.ny) < 0.6) { if (r <= 6) through ??= [x, z]; continue; }
        let wet = true;
        for (let d = 1; d < r && wet; d += 1) wet = this.depthAt(this.pos.x + dx * d, this.pos.z + dz * d) > 0.1;
        if (!wet) { sand ??= [x, z]; continue; }
        best = shallow; bx = x; bz = z;
      }
      if (best >= 0) { out.set(bx, yaw, bz); return; }
    }
    const last = ahead || to !== undefined ? null : sand ?? through;
    if (last) out.set(last[0], yaw, last[1]);
  }

  /** The way to pole her off (m/s, into `out`), or false when the stick is on the bow or points up the beach. */
  private poleOff(wx: number, wz: number, out: Vector3): boolean {
    const m = Math.min(1, Math.hypot(wx, wz));
    if (m < 0.1 || Math.abs(wrapPi(Math.atan2(wx, wz) - this.yaw)) < SHOVE.off) return false;
    // away from the shallow probes
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    let gx = 0, gz = 0;
    for (const [f, r] of PROBES) {
      const ox = fx * f - fz * r, oz = fz * f + fx * r;
      if (this.depthAt(this.pos.x + ox, this.pos.z + oz) < B.minDepth + 0.3) { gx -= ox; gz -= oz; }
    }
    const l = Math.hypot(wx, wz), g = Math.hypot(gx, gz);
    let x = wx / l, z = wz / l;
    if (g > 0.1) {
      if ((x * gx + z * gz) / g < -0.5) return false;
      x += (gx / g) * SHOVE.lean; z += (gz / g) * SHOVE.lean;
    }
    const n = Math.hypot(x, z) || 1;
    out.set((x / n) * SHOVE.v * m, 0, (z / n) * SHOVE.v * m);
    return true;
  }

  /** can the hull occupy this pose? probes only block if they get shallower (so you can always back off) */
  private poseOk(x: number, z: number, yaw: number): boolean {
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -fz, rz = fx;
    const cfx = Math.sin(this.yaw), cfz = Math.cos(this.yaw), crx = -cfz, crz = cfx;
    for (let i = 0; i < PROBES.length; i++) {
      const [f, r] = PROBES[i];
      const dNew = this.depthAt(x + fx * f + rx * r, z + fz * f + rz * r);
      if (dNew >= B.minDepth) continue;
      const dOld = this.depthAt(this.pos.x + cfx * f + crx * r, this.pos.z + cfz * f + crz * r);
      if (dNew < dOld - 1e-4 || dNew === -Infinity) { this.lastBlockSolid = false; return false; }
    }
    // turning: the bow and stern may not swing into a solid they were clear of (so you can always get out)
    if (yaw !== this.yaw) {
      const y = this.pos.y + 0.75;
      for (const f of [1.7, -1.6]) {
        if (this.physics.overlapSphere(x + fx * f, y, z + fz * f, 0.8) && !this.physics.overlapSphere(this.pos.x + cfx * f, y, this.pos.z + cfz * f, 0.8)) { this.lastBlockSolid = true; return false; }
      }
    }
    // registered solids (docks, ships, rocks): sweep spheres along the move from bow and stern
    const dx = x - this.pos.x, dz = z - this.pos.z;
    const dl = Math.hypot(dx, dz);
    if (dl > 1e-5) {
      const y = this.pos.y + 0.75;
      for (const f of [1.5, -1.4, 0]) {
        const ox = this.pos.x + cfx * f, oz = this.pos.z + cfz * f;
        const h = this.physics.sphereCast(ox, y, oz, dx / dl, 0, dz / dl, 0.95, dl + 0.05, false);
        // walls only: a deck or beam overhead (ny < -0.6) is not something the hull runs into; and a hull
        // already touching a wall may always draw away from it (the way it came in under a jetty)
        if (h && Math.abs(h.ny) < 0.6 && !(h.dist < 0.03 && h.nx * dx + h.nz * dz > 0)) { this.lastBlockSolid = true; return false; }
      }
    }
    return true;
  }

  private updateQuat(): void {
    _e.set(-this.pitch, this.yaw, this.roll, 'YXZ');
    this.quat.setFromEuler(_e);
  }

  private emit(type: BoatEventType, strength: number): void {
    if (!this.onEvent.length) return;
    const e = { type, strength };
    for (const fn of this.onEvent) fn(e);
  }

  private sfx(name: SfxName, vol: number): void {
    if (this.emitSfx) this.bus?.emit('sfx', { name, pos: _v.copy(this.pos).clone(), vol });
  }
}

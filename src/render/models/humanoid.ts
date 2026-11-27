// The humanoid: player, NPCs, pirates, drowned sailors. Chunky, big-headed, faceted.
// One skinned draw call, fully procedural animation (poses are arrays of joint channels).
// Model faces +Z; its left is +X.

import * as THREE from 'three';
import { Builder, T, mixc } from '../geo';
import { Rig, RigBuilder } from '../rig';

export interface HumanLook {
  skin?: number; hair?: number; shirt?: number; pants?: number; boots?: number; trim?: number; scarf?: number | null;
  hairStyle?: 'tousled' | 'bun' | 'bald' | 'long' | 'mohawk' | 'tuft';
  hat?: 'none' | 'bandana' | 'tricorn' | 'straw' | 'hood' | 'helmet' | 'captain' | 'crown';
  hatColor?: number;
  beard?: number | null;
  eyepatch?: boolean;
  coat?: number | null;      // long coat tails
  skirt?: number | null;
  pack?: boolean;
  /** overall build: 1 = hero, >1 stockier */
  bulk?: number;
  /** eye colour; glowing if > 0xffffff-ish handled via glowEyes */
  eyes?: number;
  glowEyes?: number | null;
  /** drowned / ghostly: desaturated skin tone handled by caller's colours */
  seed?: number;
}

// ---- pose channels ----------------------------------------------------------------
export const enum C {
  hipY, hipP, hipYaw, hipR,           // hips: height offset, pitch, yaw, roll
  bodyP, bodyR, bodyYaw, bodyY, bodyZ, // whole body about its centre (rolls, swimming) + offset
  spP, spY, spR,                      // chest
  hdP, hdY, hdR,                      // head
  aLf, aLs, aLt, eL,                  // left arm: forward raise, side raise, twist, elbow
  aRf, aRs, aRt, eR, wR,              // right arm + wrist pitch
  lLf, lLs, kL, fL,                   // left leg: forward swing, spread, knee, foot
  lRf, lRs, kR, fR,
  N,
}
export type Pose = Float32Array;
export const newPose = (): Pose => new Float32Array(C.N);

type PP = Partial<Record<keyof typeof CN, number>>;
const CN = {
  hipY: C.hipY, hipP: C.hipP, hipYaw: C.hipYaw, hipR: C.hipR, bodyP: C.bodyP, bodyR: C.bodyR, bodyYaw: C.bodyYaw, bodyY: C.bodyY, bodyZ: C.bodyZ,
  spP: C.spP, spY: C.spY, spR: C.spR, hdP: C.hdP, hdY: C.hdY, hdR: C.hdR,
  aLf: C.aLf, aLs: C.aLs, aLt: C.aLt, eL: C.eL, aRf: C.aRf, aRs: C.aRs, aRt: C.aRt, eR: C.eR, wR: C.wR,
  lLf: C.lLf, lLs: C.lLs, kL: C.kL, fL: C.fL, lRf: C.lRf, lRs: C.lRs, kR: C.kR, fR: C.fR,
} as const;

function P(p: PP): Pose {
  const o = newPose();
  for (const k in p) o[CN[k as keyof typeof CN]] = p[k as keyof typeof CN]!;
  return o;
}
function lerpPose(out: Pose, a: Pose, b: Pose, t: number): Pose {
  for (let i = 0; i < C.N; i++) out[i] = a[i] + (b[i] - a[i]) * t;
  return out;
}
const ease = (t: number) => t * t * (3 - 2 * t);
const easeOut = (t: number) => 1 - (1 - t) * (1 - t) * (1 - t);
const easeIn = (t: number) => t * t;
const sat = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);

// ---- guard / rest poses -----------------------------------------------------------
const REST = P({ aLs: 0.1, aRs: 0.1, eL: 0.15, eR: 0.15 });
const GUARD = P({ aRf: 0.5, aRs: 0.25, eR: 1.1, wR: -0.5, aLf: 0.25, aLs: 0.2, eL: 0.9, spY: -0.25, hipP: 0.06, lLf: 0.2, lRf: -0.2, kL: 0.25, kR: 0.3, hipY: -0.04 });

// ---- attacks: [wound-up pose, strike-end pose] ------------------------------------
// The view plays: guard -> K1 over the windup, K1 -> K2 over the active window (fast), K2 -> guard on recover.
export type AttackName = 'slash1' | 'slash2' | 'slash3' | 'slam' | 'sweep' | 'thrust' | 'cast' | 'shoot' | 'spin' | 'punch' | 'throw' | 'uppercut';
const ATK: Record<AttackName, [Pose, Pose, number]> = {
  // right-to-left diagonal cut
  slash1: [
    P({ aRf: 1.5, aRs: 1.25, eR: 1.0, wR: -0.9, spY: -0.75, hipYaw: -0.3, aLf: 0.5, aLs: 0.3, eL: 0.8, lLf: 0.35, lRf: -0.3, kL: 0.3, kR: 0.2, hipY: -0.05, hdY: 0.4 }),
    P({ aRf: 1.0, aRs: -0.85, eR: 0.25, wR: 0.2, spY: 0.85, hipYaw: 0.35, spP: 0.2, aLf: -0.4, aLs: 0.5, eL: 0.5, lLf: 0.55, lRf: -0.5, kL: 0.5, kR: 0.15, hipY: -0.1, hdY: -0.4 }), 0],
  // backhand left-to-right
  slash2: [
    P({ aRf: 1.2, aRs: -0.9, eR: 1.3, wR: -0.3, spY: 0.8, hipYaw: 0.3, aLf: 0.2, aLs: 0.5, eL: 0.6, lLf: -0.25, lRf: 0.35, kR: 0.3, kL: 0.2, hipY: -0.05, hdY: -0.4 }),
    P({ aRf: 1.15, aRs: 1.35, eR: 0.15, wR: 0.1, spY: -0.8, hipYaw: -0.35, spP: 0.15, aLf: 0.4, aLs: 0.7, eL: 0.4, lLf: -0.45, lRf: 0.55, kR: 0.5, kL: 0.15, hipY: -0.1, hdY: 0.4 }), 0],
  // leaping overhead finisher
  slash3: [
    P({ aRf: 2.9, aRs: 0.15, eR: 0.7, wR: -1.1, aLf: 2.7, aLs: 0.15, eL: 0.8, spP: -0.35, hipP: -0.1, hipY: 0.22, lLf: 0.5, kL: 1.1, lRf: -0.2, kR: 0.9, hdP: -0.3 }),
    P({ aRf: 0.75, aRs: 0.0, eR: 0.1, wR: 0.5, aLf: 0.7, aLs: 0.1, eL: 0.3, spP: 0.6, hipP: 0.3, hipY: -0.26, lLf: 0.8, kL: 1.0, lRf: -0.55, kR: 0.55, hdP: 0.1 }), 0],
  // two-handed overhead slam
  slam: [
    P({ aRf: 3.0, aRs: 0.1, eR: 0.5, wR: -1.2, aLf: 3.0, aLs: 0.1, eL: 0.5, spP: -0.45, hipP: -0.12, hipY: 0.06, lLf: 0.3, lRf: -0.3, kL: 0.2, kR: 0.3, hdP: -0.35 }),
    P({ aRf: 0.6, aRs: 0.0, eR: 0.1, wR: 0.6, aLf: 0.6, aLs: 0.0, eL: 0.1, spP: 0.75, hipP: 0.35, hipY: -0.3, lLf: 0.7, lRf: -0.5, kL: 0.95, kR: 0.6, hdP: 0.15 }), 0],
  // wide two-handed sweep
  sweep: [
    P({ aRf: 1.3, aRs: 1.5, eR: 0.5, wR: -0.4, aLf: 1.2, aLs: -0.7, eL: 1.1, spY: -1.05, hipYaw: -0.45, hipY: -0.12, lLf: 0.4, lRf: -0.35, kL: 0.5, kR: 0.4, hdY: 0.6 }),
    P({ aRf: 1.2, aRs: -1.0, eR: 0.2, wR: 0.1, aLf: 0.9, aLs: 1.1, eL: 0.6, spY: 1.1, hipYaw: 0.5, hipY: -0.16, lLf: 0.55, lRf: -0.5, kL: 0.6, kR: 0.3, hdY: -0.5 }), 0],
  // spear / trident thrust
  thrust: [
    P({ aRf: 0.2, aRs: 0.35, eR: 1.9, wR: 1.35, aLf: 1.2, aLs: 0.0, eL: 0.4, spY: -0.7, hipYaw: -0.3, hipY: -0.1, lLf: 0.3, lRf: -0.5, kL: 0.35, kR: 0.5, hdY: 0.5 }),
    P({ aRf: 1.5, aRs: -0.1, eR: 0.0, wR: 1.5, aLf: -0.5, aLs: 0.5, eL: 0.4, spY: 0.6, hipYaw: 0.3, spP: 0.3, hipY: -0.2, lLf: 0.9, lRf: -0.7, kL: 0.9, kR: 0.2, hdY: -0.4 }), 0],
  // raise the weapon and call it down
  cast: [
    P({ aRf: 2.2, aRs: 0.3, eR: 0.9, wR: 0.9, aLf: 0.6, aLs: 0.5, eL: 1.0, spP: -0.2, hipY: -0.08, kL: 0.3, kR: 0.3, hdP: -0.25 }),
    P({ aRf: 3.05, aRs: 0.1, eR: 0.05, wR: 1.45, aLf: -0.3, aLs: 0.8, eL: 0.3, spP: -0.35, hipY: 0.08, hdP: -0.45 }), 0],
  // aim and fire a pistol / crossbow
  shoot: [
    P({ aRf: 1.45, aRs: 0.05, eR: 0.15, wR: 0.0, aLf: 0.3, aLs: 0.2, eL: 0.9, spY: 0.25, hdY: -0.2, lLf: 0.2, lRf: -0.25, kL: 0.15, kR: 0.2 }),
    P({ aRf: 1.85, aRs: 0.05, eR: 0.55, wR: -0.5, aLf: 0.2, aLs: 0.3, eL: 0.9, spY: 0.2, spP: -0.15, hdY: -0.2, lLf: 0.15, lRf: -0.3, kL: 0.1, kR: 0.3 }), 0],
  // whirl
  spin: [
    P({ aRf: 1.3, aRs: 1.4, eR: 0.3, aLf: 1.0, aLs: 1.2, eL: 0.4, spY: -0.9, hipY: -0.14, kL: 0.5, kR: 0.5, lLs: 0.2, lRs: 0.2 }),
    P({ aRf: 1.4, aRs: 1.3, eR: 0.1, aLf: 1.2, aLs: 1.3, eL: 0.2, spY: 0.3, hipY: -0.1, kL: 0.4, kR: 0.4, lLs: 0.25, lRs: 0.25, bodyYaw: 6.283 }), 0],
  punch: [
    P({ aRf: 0.3, aRs: 0.4, eR: 2.0, spY: -0.6, aLf: 0.8, eL: 1.4, hipY: -0.08, lLf: 0.3, lRf: -0.3, kL: 0.3, kR: 0.3 }),
    P({ aRf: 1.5, aRs: -0.15, eR: 0.05, spY: 0.6, aLf: 0.2, aLs: 0.3, eL: 1.5, hipY: -0.12, spP: 0.2, lLf: 0.6, lRf: -0.5, kL: 0.6, kR: 0.2 }), 0],
  throw: [
    P({ aRf: 2.6, aRs: 0.5, eR: 1.4, wR: -0.8, spY: -0.6, spP: -0.25, aLf: 1.2, eL: 0.3, lLf: 0.4, lRf: -0.4, kL: 0.3, kR: 0.3 }),
    P({ aRf: 1.0, aRs: -0.3, eR: 0.1, wR: 0.5, spY: 0.6, spP: 0.4, aLf: -0.4, aLs: 0.4, eL: 0.4, lLf: 0.6, lRf: -0.6, kL: 0.6, kR: 0.2, hipY: -0.1 }), 0],
  uppercut: [
    P({ aRf: -0.4, aRs: 0.5, eR: 0.6, wR: 0.6, spY: -0.5, spP: 0.45, hipY: -0.3, kL: 0.9, kR: 0.9, lLf: 0.4, lRf: -0.2, aLf: 0.5, eL: 1.0 }),
    P({ aRf: 2.8, aRs: 0.1, eR: 0.1, wR: -0.7, spY: 0.4, spP: -0.3, hipY: 0.2, kL: 0.1, kR: 0.4, lLf: 0.1, lRf: -0.5, aLf: -0.5, aLs: 0.5, eL: 0.4, hdP: -0.3 }), 0],
};

// ---- locomotion -------------------------------------------------------------------
export type MoveAnim = 'idle' | 'run' | 'sprint' | 'jump' | 'doubleJump' | 'fall' | 'land' | 'roll' | 'wade' | 'swim' | 'swimIdle' | 'dive' | 'diveIdle'
  | 'glide' | 'updraft' | 'sail' | 'ride' | 'zip' | 'grapple' | 'hurt' | 'dead' | 'sit' | 'cheer' | 'talk' | 'work' | 'aim' | 'stagger' | 'float';

export interface AnimParams {
  /** horizontal speed m/s (drives the stride) */
  speed: number;
  /** vertical speed, pitch of travel for swimming (radians, + up) */
  vy: number;
  pitch: number;
  /** signed turn rate for leaning */
  lean: number;
  /** seconds in this state */
  t: number;
  /** stride phase accumulator (radians) */
  phase: number;
  /** global seconds */
  time: number;
  armed: boolean;
}

function loco(name: MoveAnim, a: AnimParams, o: Pose): void {
  o.fill(0);
  const t = a.time, ph = a.phase, s = Math.sin(ph), c = Math.cos(ph);
  switch (name) {
    case 'idle': case 'talk': case 'work': case 'aim': {
      const b = Math.sin(t * 1.9), b2 = Math.sin(t * 0.83);
      o[C.hipY] = -0.012 + b * 0.008; o[C.spP] = 0.03 + b * 0.022; o[C.hdP] = -0.02 - b * 0.02; o[C.hdY] = b2 * 0.12;
      o[C.aLs] = 0.13 + b * 0.02; o[C.aRs] = 0.13 + b * 0.02; o[C.eL] = 0.22; o[C.eR] = 0.22; o[C.aLf] = 0.05; o[C.aRf] = 0.05;
      o[C.lLs] = 0.07; o[C.lRs] = 0.07; o[C.hipR] = b2 * 0.02;
      if (a.armed) { o[C.aRf] = 0.32; o[C.eR] = 0.75; o[C.wR] = -0.35; o[C.aRs] = 0.22; o[C.spY] = -0.14; o[C.lLf] = 0.12; o[C.lRf] = -0.12; }
      if (name === 'talk') { const g = Math.sin(t * 3.1); o[C.aRf] = 0.5 + g * 0.2; o[C.eR] = 1.2 + g * 0.3; o[C.aLf] = 0.3; o[C.eL] = 0.9 - g * 0.2; o[C.hdP] += Math.sin(t * 4.3) * 0.05; }
      if (name === 'work') { const g = Math.sin(t * 5); o[C.aRf] = 0.9 + g * 0.5; o[C.eR] = 1.0 - g * 0.5; o[C.aLf] = 0.7; o[C.eL] = 1.1; o[C.spP] = 0.3 + g * 0.08; o[C.hipP] = 0.12; }
      if (name === 'aim') { o[C.aRf] = 1.45; o[C.aRs] = 0.05; o[C.eR] = 0.15; o[C.aLf] = 1.2; o[C.aLs] = -0.45; o[C.eL] = 0.7; o[C.spY] = 0.2; }
      break;
    }
    case 'run': case 'sprint': case 'wade': {
      const k = name === 'sprint' ? 1.25 : name === 'wade' ? 0.7 : 1;
      o[C.lLf] = s * 0.95 * k; o[C.lRf] = -s * 0.95 * k;
      o[C.kL] = Math.max(0, -c) * 1.35 * k + 0.15; o[C.kR] = Math.max(0, c) * 1.35 * k + 0.15;
      o[C.fL] = -Math.max(0, s) * 0.4; o[C.fR] = -Math.max(0, -s) * 0.4;
      o[C.hipY] = -0.045 + Math.abs(c) * 0.075 * k;
      o[C.hipP] = name === 'sprint' ? 0.34 : 0.17; o[C.spP] = name === 'sprint' ? 0.14 : 0.06; o[C.hdP] = name === 'sprint' ? -0.3 : -0.14;
      o[C.hipYaw] = s * 0.16; o[C.spY] = -s * 0.36; o[C.hipR] = -a.lean * 0.3 + c * 0.03;
      o[C.aLf] = -s * 0.95 * k; o[C.aRf] = s * 0.95 * k; o[C.eL] = 1.25 + Math.max(0, -s) * 0.4; o[C.eR] = 1.25 + Math.max(0, s) * 0.4;
      o[C.aLs] = 0.16; o[C.aRs] = 0.16;
      if (a.armed) { o[C.aRf] = 0.25 + s * 0.3; o[C.eR] = 0.9; o[C.aRs] = 0.35; o[C.wR] = -0.3; }
      if (name === 'sprint' && !a.armed) { o[C.aLf] = -0.75 - s * 0.2; o[C.aRf] = -0.75 + s * 0.2; o[C.eL] = 0.35; o[C.eR] = 0.35; o[C.aLs] = 0.42; o[C.aRs] = 0.42; }
      break;
    }
    case 'jump': case 'doubleJump': {
      const u = sat(a.t / 0.18);
      o[C.lLf] = 0.75; o[C.kL] = 1.35; o[C.lRf] = -0.25; o[C.kR] = 0.75; o[C.aLf] = 2.3 * u; o[C.aRf] = 2.1 * u; o[C.aLs] = 0.5; o[C.aRs] = 0.5; o[C.eL] = 0.5; o[C.eR] = 0.5;
      o[C.spP] = -0.14; o[C.hdP] = -0.12; o[C.hipP] = 0.08;
      if (name === 'doubleJump') { o[C.bodyP] = ease(sat(a.t / 0.42)) * Math.PI * 2; o[C.kL] = 1.9; o[C.kR] = 1.9; o[C.lLf] = 1.2; o[C.lRf] = 1.2; o[C.aLf] = 1.0; o[C.aRf] = 1.0; o[C.eL] = 1.6; o[C.eR] = 1.6; o[C.bodyY] = 0; }
      break;
    }
    case 'fall': case 'float': {
      const w = Math.sin(t * 9) * 0.08;
      o[C.lLf] = 0.25 + w; o[C.kL] = 0.6; o[C.lRf] = -0.3 - w; o[C.kR] = 0.85; o[C.aLf] = 0.5; o[C.aRf] = 0.5; o[C.aLs] = 1.25 + w; o[C.aRs] = 1.25 - w; o[C.eL] = 0.4; o[C.eR] = 0.4;
      o[C.spP] = 0.1; o[C.hdP] = 0.15; o[C.hipP] = 0.1;
      break;
    }
    case 'land': {
      const u = 1 - sat(a.t / 0.22);
      o[C.hipY] = -0.3 * u; o[C.kL] = 1.2 * u; o[C.kR] = 1.2 * u; o[C.lLf] = 0.65 * u; o[C.lRf] = 0.65 * u; o[C.spP] = 0.5 * u; o[C.aLs] = 0.3 + 0.6 * u; o[C.aRs] = 0.3 + 0.6 * u; o[C.aLf] = -0.3 * u; o[C.aRf] = -0.3 * u; o[C.eL] = 0.4; o[C.eR] = 0.4;
      break;
    }
    case 'roll': {
      const u = sat(a.t / 0.42);
      o[C.bodyP] = (u < 0.85 ? ease(u / 0.85) : 1) * Math.PI * 2; o[C.bodyY] = -0.38 * Math.sin(Math.PI * Math.min(u / 0.85, 1));
      const tuck = Math.sin(Math.PI * Math.min(u / 0.85, 1));
      o[C.kL] = 2.0 * tuck; o[C.kR] = 2.0 * tuck; o[C.lLf] = 1.5 * tuck; o[C.lRf] = 1.5 * tuck; o[C.spP] = 0.7 * tuck; o[C.hdP] = 0.5 * tuck; o[C.aLf] = 1.1 * tuck; o[C.aRf] = 1.1 * tuck; o[C.eL] = 1.7 * tuck; o[C.eR] = 1.7 * tuck;
      break;
    }
    case 'swim': case 'dive': {
      // breaststroke: horizontal body, sweeping arms, frog kick
      const st = Math.sin(t * 5.2), sc = Math.cos(t * 5.2), reach = st * 0.5 + 0.5;
      o[C.bodyP] = 1.32 - a.pitch; o[C.bodyY] = name === 'swim' ? -0.42 : -0.3; o[C.hdP] = -0.95;
      o[C.aLf] = 2.9 - reach * 1.5; o[C.aRf] = 2.9 - reach * 1.5; o[C.aLs] = 0.15 + reach * 1.2; o[C.aRs] = 0.15 + reach * 1.2; o[C.eL] = 0.2 + Math.max(0, sc) * 0.9; o[C.eR] = 0.2 + Math.max(0, sc) * 0.9;
      o[C.lLf] = -0.1 + Math.max(0, sc) * 0.5; o[C.lRf] = -0.1 + Math.max(0, sc) * 0.5; o[C.kL] = Math.max(0, sc) * 1.3; o[C.kR] = Math.max(0, sc) * 1.3; o[C.lLs] = 0.15 + Math.max(0, -sc) * 0.35; o[C.lRs] = 0.15 + Math.max(0, -sc) * 0.35;
      o[C.spP] = -0.12; o[C.bodyR] = -a.lean * 0.5;
      break;
    }
    case 'swimIdle': case 'diveIdle': {
      const w = Math.sin(t * 3.2), w2 = Math.cos(t * 3.2);
      o[C.bodyY] = name === 'swimIdle' ? -0.05 + w * 0.025 : 0; o[C.bodyP] = name === 'diveIdle' ? 0.25 : 0.1;
      o[C.aLf] = 0.7; o[C.aRf] = 0.7; o[C.aLs] = 0.9 + w * 0.3; o[C.aRs] = 0.9 - w * 0.3; o[C.eL] = 0.7; o[C.eR] = 0.7;
      o[C.lLf] = w * 0.45; o[C.lRf] = -w * 0.45; o[C.kL] = 0.5 + w2 * 0.3; o[C.kR] = 0.5 - w2 * 0.3;
      break;
    }
    case 'glide': {
      const w = Math.sin(t * 2.3) * 0.08;
      o[C.bodyP] = 1.15; o[C.bodyY] = -0.3; o[C.hdP] = -0.8; o[C.aLf] = 1.5; o[C.aRf] = 1.5; o[C.aLs] = 1.35 + w; o[C.aRs] = 1.35 - w; o[C.eL] = 0.25; o[C.eR] = 0.25;
      o[C.lLf] = -0.2; o[C.lRf] = -0.2; o[C.lLs] = 0.45; o[C.lRs] = 0.45; o[C.kL] = 0.5 + w; o[C.kR] = 0.5 - w; o[C.bodyR] = -a.lean * 0.6;
      break;
    }
    case 'updraft': {
      const w = Math.sin(t * 7) * 0.1;
      o[C.aLf] = 2.7; o[C.aRf] = 2.7; o[C.aLs] = 0.5 + w; o[C.aRs] = 0.5 - w; o[C.lLf] = 0.2 + w; o[C.lRf] = -0.2 - w; o[C.kL] = 0.4; o[C.kR] = 0.6; o[C.hdP] = -0.5; o[C.bodyYaw] = t * 2.4;
      break;
    }
    case 'sail': case 'sit': {
      o[C.hipY] = -0.4; o[C.lLf] = 1.35; o[C.lRf] = 1.35; o[C.kL] = 1.25; o[C.kR] = 1.25; o[C.lLs] = 0.2; o[C.lRs] = 0.2; o[C.spP] = 0.08 + Math.sin(t * 1.4) * 0.03;
      o[C.aLf] = 0.5; o[C.eL] = 0.8; o[C.aRf] = 0.4; o[C.eR] = 0.9; o[C.aLs] = 0.2; o[C.aRs] = 0.25;
      if (name === 'sail') { o[C.aRf] = -0.35; o[C.aRs] = 0.5; o[C.eR] = 0.5; o[C.aLf] = 1.1; o[C.eL] = 0.6; o[C.spY] = -0.25; o[C.hdY] = 0.25; o[C.hipR] = -a.lean * 0.4; }
      break;
    }
    case 'ride': {
      o[C.bodyP] = 1.0 - a.pitch * 0.7; o[C.bodyY] = -0.5; o[C.hdP] = -0.8; o[C.aLf] = 2.5; o[C.aRf] = 2.5; o[C.aLs] = 0.3; o[C.aRs] = 0.3; o[C.eL] = 0.3; o[C.eR] = 0.3;
      o[C.lLf] = -0.15; o[C.lRf] = -0.15; o[C.kL] = 0.3; o[C.kR] = 0.3; o[C.lLs] = 0.3; o[C.lRs] = 0.3; o[C.bodyR] = -a.lean * 0.7;
      break;
    }
    case 'zip': {
      const w = Math.sin(t * 3) * 0.12;
      o[C.aLf] = 3.0; o[C.aRf] = 3.0; o[C.eL] = 0.2; o[C.eR] = 0.2; o[C.lLf] = 0.5 + w; o[C.lRf] = 0.3 - w; o[C.kL] = 0.6; o[C.kR] = 0.9; o[C.hipP] = -0.2; o[C.bodyY] = 0;
      break;
    }
    case 'grapple': {
      o[C.bodyP] = 0.9; o[C.bodyY] = -0.3; o[C.aRf] = 2.6; o[C.eR] = 0.05; o[C.aLf] = -0.3; o[C.aLs] = 0.4; o[C.lLf] = -0.3; o[C.lRf] = -0.5; o[C.kL] = 0.3; o[C.kR] = 0.6; o[C.hdP] = -0.7;
      break;
    }
    case 'hurt': case 'stagger': {
      const u = 1 - sat(a.t / 0.35);
      o[C.spP] = -0.5 * u; o[C.hdP] = -0.4 * u; o[C.hipY] = -0.1 * u; o[C.aLs] = 0.3 + 0.9 * u; o[C.aRs] = 0.3 + 0.9 * u; o[C.aLf] = -0.3 * u; o[C.aRf] = -0.3 * u; o[C.kL] = 0.5 * u; o[C.kR] = 0.5 * u; o[C.lLf] = -0.3 * u; o[C.lRf] = 0.2 * u; o[C.eL] = 0.5; o[C.eR] = 0.5;
      break;
    }
    case 'dead': {
      const u = easeOut(sat(a.t / 0.55));
      o[C.bodyP] = -1.5 * u; o[C.bodyY] = -0.52 * u; o[C.bodyZ] = -0.3 * u; o[C.aLs] = 1.2 * u; o[C.aRs] = 1.0 * u; o[C.lLs] = 0.3 * u; o[C.lRs] = 0.2 * u; o[C.hdR] = 0.4 * u; o[C.kL] = 0.3 * u; o[C.eR] = 0.6 * u;
      break;
    }
    case 'cheer': {
      const w = Math.abs(Math.sin(t * 7));
      o[C.hipY] = w * 0.12; o[C.aLf] = 2.9; o[C.aRf] = 2.9; o[C.aLs] = 0.35; o[C.aRs] = 0.35; o[C.eL] = 0.2 + w * 0.3; o[C.eR] = 0.2 + w * 0.3; o[C.hdP] = -0.3; o[C.kL] = 0.3 - w * 0.3; o[C.kR] = 0.3 - w * 0.3;
      break;
    }
  }
}

// ---- the mesh ---------------------------------------------------------------------
function buildRig(L: Required<Omit<HumanLook, 'scarf' | 'beard' | 'coat' | 'skirt' | 'glowEyes'>> & Pick<HumanLook, 'scarf' | 'beard' | 'coat' | 'skirt' | 'glowEyes'>): Rig {
  const rb = new RigBuilder();
  const k = L.bulk;
  rb.bone('root', null, 0, 0, 0)
    .bone('body', 'root', 0, 0.74, 0)       // pivot for whole-body rolls
    .bone('hips', 'body', 0, 0, 0)
    .bone('spine', 'hips', 0, 0.08, 0)
    .bone('head', 'spine', 0, 0.4, 0)
    .bone('eyes', 'head', 0, 0.24, 0.215)
    .bone('armL', 'spine', 0.235 * k, 0.3, 0).bone('foreL', 'armL', 0, -0.22, 0).bone('handL', 'foreL', 0, -0.2, 0)
    .bone('armR', 'spine', -0.235 * k, 0.3, 0).bone('foreR', 'armR', 0, -0.22, 0).bone('handR', 'foreR', 0, -0.2, 0)
    .bone('legL', 'hips', 0.11 * k, -0.04, 0).bone('shinL', 'legL', 0, -0.33, 0).bone('footL', 'shinL', 0, -0.3, 0)
    .bone('legR', 'hips', -0.11 * k, -0.04, 0).bone('shinR', 'legR', 0, -0.33, 0).bone('footR', 'shinR', 0, -0.3, 0)
    .bone('tail', 'spine', 0, 0.36, -0.14);  // scarf / hair tail / cape

  const b = (seed = L.seed) => new Builder(seed);
  const shirtD = mixc(L.shirt, 0x000000, 0.22), pantsD = mixc(L.pants, 0x000000, 0.2), skinD = mixc(L.skin, 0x8a3a2a, 0.22);

  // hips + belt
  rb.part('hips', b().cyl(0.17 * k, 0.15 * k, 0.2, 6, L.pants, T(0, -0.1, 0, 0, 0, 0, 1, 1, 0.8), { jitter: 0.04 }).cyl(0.185 * k, 0.185 * k, 0.065, 6, L.trim, T(0, 0.05, 0, 0, 0, 0, 1, 1, 0.82)));
  if (L.skirt != null) rb.part('hips', b().cyl(0.19 * k, 0.3 * k, 0.34, 7, (p) => mixc(L.skirt!, 0x000000, p.y < -0.2 ? 0.18 : 0), T(0, -0.3, 0, 0, 0, 0, 1, 1, 0.85), { jitter: 0.05 }));
  if (L.coat != null) rb.part('hips', b().box(0.36 * k, 0.5, 0.05, L.coat, T(0, -0.3, -0.13, 0.12, 0, 0), { jitter: 0.05 }).box(0.07, 0.46, 0.2, L.coat, T(0.18 * k, -0.28, -0.03, 0, 0, -0.06)).box(0.07, 0.46, 0.2, L.coat, T(-0.18 * k, -0.28, -0.03, 0, 0, 0.06)));
  // chest
  const chest = b().lathe([[0.15 * k, 0], [0.2 * k, 0.12], [0.225 * k, 0.28], [0.16 * k, 0.38], [0.07, 0.42]], 6, (p) => (p.y > 0.3 ? L.shirt : p.y < 0.1 ? shirtD : L.shirt), T(0, 0, 0, 0, Math.PI / 6, 0, 1, 1, 0.78), { jitter: 0.05 });
  chest.cyl(0.07, 0.08, 0.07, 5, L.skin, T(0, 0.37, 0));
  if (L.coat != null) chest.box(0.47 * k, 0.4, 0.3, L.coat, T(0, 0.2, -0.03), { jitter: 0.04 }).box(0.1, 0.34, 0.03, L.trim, T(0.1 * k, 0.2, 0.135)).box(0.1, 0.34, 0.03, L.trim, T(-0.1 * k, 0.2, 0.135));
  if (L.pack) chest.box(0.26, 0.26, 0.14, 0x8a5a36, T(0, 0.2, -0.2), { jitter: 0.06 }).cyl(0.075, 0.075, 0.28, 5, 0xd9c7a0, T(0, 0.36, -0.2, 0, 0, Math.PI / 2));
  if (L.scarf != null) chest.cyl(0.13, 0.15, 0.09, 6, L.scarf, T(0, 0.36, 0.0, 0.1, 0, 0), { jitter: 0.05 });
  rb.part('spine', chest);
  if (L.scarf != null) rb.part('tail', b().box(0.1, 0.035, 0.3, L.scarf, T(0.03, 0, -0.14, 0.25, 0.2, 0), { jitter: 0.06 }).box(0.085, 0.03, 0.24, mixc(L.scarf, 0x000000, 0.15), T(-0.04, -0.03, -0.3, 0.5, -0.25, 0)));

  // head
  const head = b();
  head.ico(0.25, 1, (p) => (p.y < 0.12 ? skinD : L.skin), T(0, 0.24, 0, 0, 0, 0, 1, 0.96, 0.95), { jitter: 0.02 });
  head.ico(0.05, 0, skinD, T(0.245, 0.22, 0)).ico(0.05, 0, skinD, T(-0.245, 0.22, 0));               // ears
  head.cone(0.035, 0.07, 4, skinD, T(0, 0.2, 0.25, Math.PI / 2, 0, 0));                               // nose
  head.box(0.07, 0.014, 0.02, 0x7a3030, T(0, 0.125, 0.225));                                           // mouth
  head.ico(0.045, 0, 0xff9a8a, T(0.15, 0.165, 0.185, 0, 0, 0, 1, 0.6, 0.4)).ico(0.045, 0, 0xff9a8a, T(-0.15, 0.165, 0.185, 0, 0, 0, 1, 0.6, 0.4)); // cheeks
  const hairD = mixc(L.hair, 0x000000, 0.25);
  if (L.hairStyle !== 'bald') {
    head.ico(0.268, 1, (p) => (p.y > 0.36 ? L.hair : hairD), T(0, 0.275, -0.035, 0, 0, 0, 1.02, 0.88, 1.0), { jitter: 0.06, wobble: 0.02 });
    if (L.hairStyle === 'tousled') {
      const sp: [number, number, number, number, number][] = [[0, 0.5, 0.12, -0.9, 0], [0.13, 0.49, 0.06, -0.6, -0.5], [-0.13, 0.49, 0.06, -0.6, 0.5], [0.07, 0.52, -0.08, 0.3, -0.3], [-0.08, 0.51, -0.1, 0.4, 0.4], [0.2, 0.36, 0.1, -0.3, -1.1], [-0.2, 0.36, 0.1, -0.3, 1.1], [0, 0.4, -0.25, 1.5, 0], [0.14, 0.33, -0.2, 1.3, -0.6], [-0.14, 0.33, -0.2, 1.3, 0.6]];
      for (const [x, y, z, rx, rz] of sp) head.cone(0.085, 0.2, 4, L.hair, T(x, y, z, rx, 0, rz), { jitter: 0.07 });
      head.cone(0.07, 0.17, 4, L.hair, T(0.06, 0.4, 0.2, -1.9, 0, -0.3)).cone(0.07, 0.15, 4, L.hair, T(-0.07, 0.41, 0.2, -1.9, 0, 0.4));
    } else if (L.hairStyle === 'bun') head.ico(0.11, 0, L.hair, T(0, 0.5, -0.14), { jitter: 0.06 });
    else if (L.hairStyle === 'long') head.box(0.4, 0.34, 0.12, hairD, T(0, 0.12, -0.2, 0.15, 0, 0), { jitter: 0.06 });
    else if (L.hairStyle === 'mohawk') for (let i = 0; i < 5; i++) head.cone(0.06, 0.2, 4, L.hair, T(0, 0.5 - i * 0.02, 0.14 - i * 0.085, -0.5 + i * 0.3, 0, 0));
    else if (L.hairStyle === 'tuft') head.cone(0.08, 0.2, 4, L.hair, T(0, 0.52, 0.05, -0.4, 0, 0));
  }
  if (L.beard != null) head.cone(0.17, 0.26, 5, L.beard, T(0, 0.12, 0.13, Math.PI * 0.94, 0, 0), { jitter: 0.06 });
  const hc = L.hatColor;
  if (L.hat === 'bandana') head.cyl(0.262, 0.262, 0.1, 7, hc, T(0, 0.34, -0.01, -0.12, 0, 0), { jitter: 0.04 }).cone(0.05, 0.2, 4, hc, T(0.1, 0.33, -0.3, 1.9, 0, 0.3));
  else if (L.hat === 'straw') head.cyl(0.46, 0.5, 0.03, 9, hc, T(0, 0.4, 0, -0.08, 0, 0), { jitter: 0.06 }).cone(0.24, 0.2, 8, mixc(hc, 0xffffff, 0.12), T(0, 0.42, 0, -0.08, 0, 0), { jitter: 0.05 });
  else if (L.hat === 'tricorn' || L.hat === 'captain') {
    head.cyl(0.2, 0.27, 0.15, 6, hc, T(0, 0.41, 0), { jitter: 0.04 }).cone(0.42, 0.1, 3, hc, T(0, 0.4, -0.03, Math.PI, Math.PI / 6, 0), { jitter: 0.04 });
    if (L.hat === 'captain') head.cone(0.03, 0.4, 4, 0xff5a4a, T(0.16, 0.5, -0.05, -0.5, 0, -0.4)).octa(0.05, 0xffd24a, T(0, 0.45, 0.22));
  } else if (L.hat === 'hood') head.ico(0.3, 1, hc, T(0, 0.27, -0.05, 0, 0, 0, 1, 0.98, 1.02), { jitter: 0.05 }).cone(0.12, 0.25, 4, hc, T(0, 0.5, -0.2, 1.1, 0, 0));
  else if (L.hat === 'helmet') head.ico(0.275, 1, hc, T(0, 0.3, -0.01, 0, 0, 0, 1, 0.8, 1), { jitter: 0.04 }).cone(0.05, 0.16, 4, mixc(hc, 0xffffff, 0.3), T(0, 0.55, 0)).box(0.05, 0.16, 0.04, hc, T(0, 0.22, 0.25));
  else if (L.hat === 'crown') { head.cyl(0.2, 0.19, 0.08, 7, hc, T(0, 0.46, 0)); for (let i = 0; i < 5; i++) head.cone(0.045, 0.12, 4, hc, T(Math.cos(i * 1.2566) * 0.18, 0.5, Math.sin(i * 1.2566) * 0.18)); }
  rb.part('head', head);

  // eyes: on their own bone so they can blink
  const eyes = b();
  const ec = L.glowEyes != null ? new THREE.Color(1 + ((L.glowEyes >> 16) & 255) / 255 * 1.4, 1 + ((L.glowEyes >> 8) & 255) / 255 * 1.4, 1 + (L.glowEyes & 255) / 255 * 1.4) : new THREE.Color(L.eyes);
  eyes.ico(0.05, 1, ec, T(0.098, 0, 0, 0, 0, 0, 0.82, 1.2, 0.3), { jitter: 0 });
  if (!L.eyepatch) eyes.ico(0.05, 1, ec, T(-0.098, 0, 0, 0, 0, 0, 0.82, 1.2, 0.3), { jitter: 0 });
  else eyes.box(0.12, 0.1, 0.03, 0x1a1a22, T(-0.1, 0, 0.0)).box(0.5, 0.025, 0.02, 0x1a1a22, T(0, 0.045, -0.02, 0, 0, 0.18));
  if (L.glowEyes == null) { eyes.octa(0.018, 0xffffff, T(0.112, 0.022, 0.016), { jitter: 0 }); if (!L.eyepatch) eyes.octa(0.018, 0xffffff, T(-0.084, 0.022, 0.016), { jitter: 0 }); }
  eyes.box(0.085, 0.018, 0.02, hairD, T(0.1, 0.085, 0.0, 0, 0, 0.12)).box(0.085, 0.018, 0.02, hairD, T(-0.1, 0.085, 0.0, 0, 0, -0.12));
  rb.part('eyes', eyes);

  // arms (sleeve, forearm, hand)
  for (const s of ['L', 'R'] as const) {
    rb.part('arm' + s, b().cyl(0.062 * k, 0.085 * k, 0.24, 5, (p) => (p.y > -0.15 ? L.shirt : L.skin), T(0, -0.24, 0), { jitter: 0.04 }).ico(0.095 * k, 0, L.shirt, T(0, -0.01, 0)));
    rb.part('fore' + s, b().cyl(0.06 * k, 0.058 * k, 0.2, 5, L.skin, T(0, -0.2, 0), { jitter: 0.03 }).cyl(0.07 * k, 0.07 * k, 0.05, 5, L.trim, T(0, -0.19, 0)));
    rb.part('hand' + s, b().ico(0.082 * k, 0, L.skin, T(0, -0.045, 0, 0, 0, 0, 1, 1.1, 1), { jitter: 0.03 }));
    rb.part('leg' + s, b().cyl(0.085 * k, 0.105 * k, 0.33, 5, (p) => (p.y > -0.27 ? L.pants : pantsD), T(0, -0.33, 0), { jitter: 0.04 }));
    rb.part('shin' + s, b().cyl(0.066 * k, 0.076 * k, 0.3, 5, L.skin, T(0, -0.3, 0), { jitter: 0.03 }).cyl(0.082 * k, 0.086 * k, 0.13, 5, L.boots, T(0, -0.3, 0), { jitter: 0.04 }));
    rb.part('foot' + s, b().box(0.14 * k, 0.1, 0.27, L.boots, T(0, -0.0, 0.055), { jitter: 0.04 }).box(0.13 * k, 0.07, 0.1, mixc(L.boots, 0xffffff, 0.12), T(0, -0.015, 0.2)));
  }
  return rb.build();
}

const LOOK_DEFAULT = {
  skin: 0xf2c49a, hair: 0x7a4a2a, shirt: 0xf4ecd8, pants: 0x3f7f8a, boots: 0x8a5a36, trim: 0xd9a03a, hairStyle: 'tousled' as const, hat: 'none' as const, hatColor: 0xc23a3a,
  eyepatch: false, pack: false, bulk: 1, eyes: 0x241c2c, seed: 7,
};

const rigCache = new Map<string, Rig>();

export class Humanoid {
  readonly rig: Rig;
  readonly root: THREE.Group;
  /** attach weapons / props here (hand space: +Z forward out of the fist, +Y up the arm) */
  readonly handR: THREE.Bone;
  readonly handL: THREE.Bone;
  readonly back = new THREE.Group();
  readonly hip = new THREE.Group();
  readonly headBone: THREE.Bone;

  move: MoveAnim = 'idle';
  readonly params: AnimParams = { speed: 0, vy: 0, pitch: 0, lean: 0, t: 0, phase: 0, time: 0, armed: false };

  private cur = newPose(); private from = newPose(); private target = newPose(); private atk = newPose(); private tmp = newPose();
  private blend = 1; private blendDur = 0.12;
  private atkName: AttackName | null = null; private atkPhase = 0; private atkU = 0; private atkW = 0; private atkLegs = true;
  private blinkT = 2; private stride = 0;
  /** extra spring-driven squash (land, hit) */
  squash = 0; private squashV = 0;
  private tailV = 0; private tailA = 0; private lastX = 0; private lastZ = 0; private first = true;

  constructor(look: HumanLook = {}) {
    const L = { ...LOOK_DEFAULT, scarf: null, beard: null, coat: null, skirt: null, glowEyes: null, ...look };
    const key = JSON.stringify(L);
    let proto = rigCache.get(key);
    if (!proto) { proto = buildRig(L); rigCache.set(key, proto); this.rig = proto.clone(); }
    else this.rig = proto.clone();
    this.root = this.rig.root;
    const B = this.rig.bones;
    this.handR = B.handR; this.handL = B.handL; this.headBone = B.head;
    this.back.position.set(0, 0.22, -0.17); B.spine.add(this.back);
    this.hip.position.set(0.19, 0.02, 0); B.hips.add(this.hip);
    this.cur.set(REST);
  }

  /** Switch the base (locomotion) animation with a cross-fade. */
  setMove(m: MoveAnim, fade = 0.12): void {
    if (m === this.move) return;
    this.from.set(this.cur); this.blend = 0; this.blendDur = Math.max(fade, 0.001);
    this.move = m; this.params.t = 0;
  }

  /**
   * Drive an attack pose. phase 0 = windup, 1 = strike, 2 = recover; u = 0..1 within the phase.
   * Call every frame while attacking; call clearAttack() (or stop calling) to release.
   */
  setAttack(name: AttackName, phase: number, u: number, fullBody = true): void {
    this.atkName = name; this.atkPhase = phase; this.atkU = sat(u); this.atkLegs = fullBody;
  }
  clearAttack(): void { this.atkName = null; }

  update(dt: number): void {
    const a = this.params, B = this.rig.bones;
    a.t += dt; a.time += dt;
    // stride phase follows ground speed so feet do not slide
    const strideLen = this.move === 'sprint' ? 3.4 : 2.5;
    a.phase += (dt * Math.max(a.speed, this.move === 'wade' ? 2 : 3) / strideLen) * Math.PI * 2;
    loco(this.move, a, this.target);
    if (this.blend < 1) { this.blend = Math.min(1, this.blend + dt / this.blendDur); lerpPose(this.cur, this.from, this.target, ease(this.blend)); }
    else this.cur.set(this.target);

    // attack layer
    const want = this.atkName ? 1 : 0;
    this.atkW += (want - this.atkW) * Math.min(1, dt * (want ? 30 : 9));
    if (this.atkName) {
      const [k1, k2] = ATK[this.atkName];
      if (this.atkPhase === 0) lerpPose(this.atk, GUARD, k1, easeOut(this.atkU));
      else if (this.atkPhase === 1) lerpPose(this.atk, k1, k2, easeIn(this.atkU) * 0.35 + ease(this.atkU) * 0.65);
      else { lerpPose(this.atk, k2, GUARD, ease(sat(this.atkU * 1.15))); }
    }
    const p = this.tmp;
    if (this.atkW > 0.002) {
      for (let i = 0; i < C.N; i++) {
        const legs = i >= C.lLf || i === C.hipY || i === C.hipP;
        const w = legs && (!this.atkLegs || a.speed > 1.5) ? 0 : this.atkW;
        p[i] = this.cur[i] + (this.atk[i] - this.cur[i]) * w;
      }
    } else p.set(this.cur);

    // squash spring
    this.squashV += (-this.squash * 190 - this.squashV * 16) * dt; this.squash += this.squashV * dt;
    const sq = this.squash;

    B.body.position.set(0, 0.74 + p[C.bodyY], p[C.bodyZ]);
    B.body.rotation.set(p[C.bodyP], p[C.bodyYaw], p[C.bodyR], 'YXZ');
    B.hips.position.set(0, p[C.hipY] - sq * 0.25, 0);
    B.hips.rotation.set(p[C.hipP], p[C.hipYaw], p[C.hipR], 'YXZ');
    B.hips.scale.set(1 + sq * 0.35, 1 - sq * 0.5, 1 + sq * 0.35);
    B.spine.rotation.set(p[C.spP], p[C.spY], p[C.spR], 'YXZ');
    B.head.rotation.set(p[C.hdP], p[C.hdY], p[C.hdR], 'YXZ');
    B.armL.rotation.set(-p[C.aLf], p[C.aLt], p[C.aLs], 'ZXY');
    B.armR.rotation.set(-p[C.aRf], p[C.aRt], -p[C.aRs], 'ZXY');
    B.foreL.rotation.x = -p[C.eL]; B.foreR.rotation.x = -p[C.eR];
    B.handR.rotation.x = p[C.wR];
    B.legL.rotation.set(-p[C.lLf], 0, p[C.lLs], 'ZXY'); B.legR.rotation.set(-p[C.lRf], 0, -p[C.lRs], 'ZXY');
    B.shinL.rotation.x = p[C.kL]; B.shinR.rotation.x = p[C.kR];
    B.footL.rotation.x = p[C.fL] - p[C.kL] * 0.25; B.footR.rotation.x = p[C.fR] - p[C.kR] * 0.25;

    // blink
    this.blinkT -= dt;
    if (this.blinkT < -0.11) this.blinkT = 1.5 + Math.random() * 3.5;
    B.eyes.scale.y = this.move === 'dead' ? 0.12 : this.blinkT < 0 ? 0.12 : 1;

    // scarf / tail: lags behind motion
    const wx = this.root.position.x, wz = this.root.position.z;
    if (this.first) { this.lastX = wx; this.lastZ = wz; this.first = false; }
    const sp = Math.min(Math.hypot(wx - this.lastX, wz - this.lastZ) / Math.max(dt, 1e-4), 14);
    this.lastX = wx; this.lastZ = wz;
    const tgt = -0.5 + Math.min(sp, 12) * 0.075 + Math.sin(a.time * (3 + sp * 0.8)) * (0.06 + sp * 0.012);
    this.tailV += ((tgt - this.tailA) * 90 - this.tailV * 9) * dt; this.tailA += this.tailV * dt;
    B.tail.rotation.set(-this.tailA, Math.sin(a.time * 2.3) * 0.15, 0);
    this.stride = a.phase;

    this.rig.update(dt);
  }

  /** Footfall phase 0..1 (two steps per cycle) for dust and sound. */
  get stridePhase(): number { return (this.stride / Math.PI) % 1; }
  bump(k: number): void { this.squashV += k * 5; }
}

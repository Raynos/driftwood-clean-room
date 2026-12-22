// The humanoid: player, NPCs, pirates, drowned sailors. One smooth skinned body (models/body.ts:
// five builds, a painted anime face, sculpted hair, layered costume) on nineteen bones, with fully
// procedural animation (poses are arrays of joint channels), a face that blinks, talks and smiles,
// and eyes and a head that find the lens. `?look=old` draws the first, faceted body instead.
// Model faces +Z; its left is +X.

import * as THREE from 'three';
import type { Rig } from '../rig';
import { LOOK_NEW } from '../look';
import { buildBody, type Body, type Build, type BuildName } from './body';
import type { BandName, EmblemName, PrintName } from './costume';
import type { FaceUniforms } from './charMaterial';
import { CELL, type FaceLook } from './face';
import { buildRigV1 } from './humanoidV1';

export interface HumanLook {
  skin?: number; hair?: number; shirt?: number; pants?: number; boots?: number; trim?: number; scarf?: number | null;
  hairStyle?: 'tousled' | 'bun' | 'bald' | 'long' | 'mohawk' | 'tuft' | 'spiky';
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
  // ---- the remastered body (models/body.ts); every field has a default drawn from the ones above
  /** the frame: people do not share one body */
  build?: BuildName;
  /** a rounder middle, 0..0.4 */
  belly?: number;
  top?: 'shirt' | 'blouse' | 'tunic' | 'bare';
  sleeves?: 'short' | 'puff' | 'long' | 'rolled' | 'none';
  legs?: 'shorts' | 'trousers' | 'bare';
  /** a long robe of this colour over everything (a coat that closes and reaches the ankles) */
  robe?: number | null;
  apron?: number | null;
  sash?: number | null;
  pouch?: boolean; pouchCol?: number;
  bracelets?: number | null;
  earrings?: number | null;
  hairband?: number | null;
  belt?: number; buckle?: number;
  barefoot?: boolean;
  bootH?: number;
  skirtLen?: number; skirtFlare?: number;
  hairline?: number; hairSpike?: number; hairLen?: number; bunY?: number; beardLen?: number;
  hatShape?: 'cone' | 'flat'; hatBand?: number; feather?: number;
  headSkin?: number;
  /** costume paint (costume.ts): a print over the top's cloth, the band round a hem, an emblem on the chest */
  print?: PrintName | null; band?: BandName; emblem?: EmblemName | null;
  /** the painted face; what is left out follows the build, the hair and the seed */
  face?: Partial<FaceLook>;
  /** how the face rests and whether it warms to the player */
  mood?: 'warm' | 'plain' | 'stern' | 'hostile';
  /** the head and eyes find the lens (everyone but the hero) */
  gaze?: boolean;
}

type Opt = 'print' | 'band' | 'emblem' | 'scarf' | 'beard' | 'coat' | 'skirt' | 'glowEyes' | 'robe' | 'apron' | 'sash' | 'bracelets' | 'earrings' | 'hairband' | 'belt' | 'buckle' | 'bootH' | 'skirtLen' | 'skirtFlare'
  | 'hairline' | 'hairSpike' | 'hairLen' | 'bunY' | 'beardLen' | 'hatShape' | 'hatBand' | 'feather' | 'headSkin' | 'pouchCol' | 'belly' | 'face';
/** a look with its defaults settled */
export type FullLook = Required<Omit<HumanLook, Opt>> & Pick<HumanLook, Exclude<Opt, 'face'>> & { face: FaceLook };

/** what a face is asked to do; null leaves it to the body's own state (talking, cheering, hurt, a blink now and then) */
export type Expression = 'idle' | 'talk' | 'smile' | 'surprise' | 'blink';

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
      o[C.aLs] = 0.2 + b * 0.02; o[C.aRs] = 0.2 + b * 0.02; o[C.eL] = 0.3; o[C.eR] = 0.3; o[C.aLf] = 0.05; o[C.aRf] = 0.05;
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

// ---- the mesh: models/body.ts (and models/humanoidV1.ts under `?look=old`) ------------
const LOOK_DEFAULT = {
  skin: 0xf2c49a, hair: 0x7a4a2a, shirt: 0xf4ecd8, pants: 0x3f7f8a, boots: 0x8a5a36, trim: 0xd9a03a, hairStyle: 'tousled' as const, hat: 'none' as const, hatColor: 0xc23a3a,
  eyepatch: false, pack: false, bulk: 1, eyes: 0x241c2c, seed: 7,
};

const IRIS = [0x6a3a1e, 0x3a6a4a, 0x2f5a8a, 0x7a4a22, 0x4a3a6a, 0x8a5a1e];
const lum = (hex: number): number => (((hex >> 16) & 255) * 0.3 + ((hex >> 8) & 255) * 0.59 + (hex & 255) * 0.11) / 255;

/** Settle a look: the body's frame, its clothes and its face each follow from what the look does say. */
export function fullLook(look: HumanLook): FullLook {
  const L = { ...LOOK_DEFAULT, scarf: null, beard: null, coat: null, skirt: null, glowEyes: null, ...look };
  const build: BuildName = look.build ?? (L.bulk >= 1.2 ? 'broad' : 'teen');
  const seed = L.seed, pick = <T,>(a: readonly T[], k = 0): T => a[Math.abs(seed * 7 + k * 13) % a.length];
  const lady = L.skirt != null || look.top === 'blouse';
  const f = look.face ?? {};
  const face: FaceLook = {
    skin: look.headSkin ?? L.skin,
    iris: f.iris ?? (look.eyes !== undefined && look.eyes !== 0x241c2c ? look.eyes : pick(IRIS)),
    eye: f.eye ?? (build === 'child' ? 'round' : build === 'elder' ? 'droop' : build === 'broad' ? 'narrow' : build === 'slim' ? 'sharp' : pick(['round', 'soft', 'sharp'] as const, 1)),
    lash: f.lash ?? (lady ? 0.75 : build === 'child' ? 0.3 : 0.15),
    brow: f.brow ?? (build === 'broad' ? 'thick' : build === 'elder' ? 'bushy' : lady ? 'arched' : pick(['soft', 'thick', 'soft'] as const, 2)),
    browCol: f.browCol ?? (lum(L.hair) > 0.75 && build !== 'elder' ? 0x8a7a6a : L.hairStyle === 'bald' && L.beard != null ? L.beard : L.hair),
    mouthW: f.mouthW ?? (build === 'child' ? 0.9 : build === 'broad' ? 1.15 : 1),
    blush: f.blush ?? (L.glowEyes != null ? 0.25 : build === 'broad' ? 0.35 : 0.7),
    age: f.age ?? (build === 'elder' ? 2 : 0),
    freckles: f.freckles ?? false,
    marks: f.marks ?? null,
    glow: f.glow !== undefined ? f.glow : L.glowEyes,
    scar: f.scar ?? false,
    eyeScale: f.eyeScale ?? (build === 'child' ? 1.08 : build === 'broad' ? 0.84 : build === 'slim' ? 0.94 : 1),
    eyeGap: f.eyeGap ?? 1, eyeY: f.eyeY ?? 1,
  };
  return {
    ...L, build,
    top: look.top ?? 'shirt',
    sleeves: look.sleeves ?? (L.coat != null || look.robe != null ? 'long' : 'short'),
    legs: look.legs ?? (L.skirt != null ? 'bare' : L.coat != null || look.robe != null ? 'trousers' : 'shorts'),
    pouch: look.pouch ?? false, barefoot: look.barefoot ?? false,
    mood: look.mood ?? 'plain', gaze: look.gaze ?? look.mood !== 'hostile',
    face,
  };
}

const rigCache = new Map<string, Rig>();
const bodyCache = new Map<string, Body>();
const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();
/** bones cloth hangs from, when the costume has them (body.ts); springs outside this file may swing them */
export const CLOTH = ['sashL', 'sashR', 'knot', 'hairTail'] as const;
const TAU2 = Math.PI * 2;
const frac = (x: number): number => x - Math.floor(x);
const _fl = { z: 0, y: 0, toe: 0, down: false }, _fr = { z: 0, y: 0, toe: 0, down: false };
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const OPEN_LID = CELL.open, STERN_LID = CELL.stern;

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

  /** hold the face in one expression; null lets the body's state choose (see Expression) */
  expression: Expression | null = null;
  /** seconds to the next blink (a tool that wants open eyes sets it high) */
  nextBlink = 2;

  private cur = newPose(); private from = newPose(); private target = newPose(); private atk = newPose(); private tmp = newPose();
  private blend = 1; private blendDur = 0.12;
  private atkName: AttackName | null = null; private atkPhase = 0; private atkU = 0; private atkW = 0; private atkLegs = true;
  private stride = 0;
  /** extra spring-driven squash (land, hit) */
  squash = 0; private squashV = 0;
  private tailV = 0; private tailA = 0; private lastX = 0; private lastZ = 0; private first = true;
  /** the hips' height (0.74 on the first body; each build has its own) and its share of that */
  private hipH = 0.74; private hk = 1;
  private build: Build | null = null; private plantW = 0; private skirted = false;
  private browL = 0; private browT = 0;
  // the painted face and the gaze (the remastered body only)
  private face: FaceUniforms | null = null;
  private mood: FullLook['mood'] = 'plain'; private gazeOn = false;
  private neck = 0.4; private headY = 0.24;
  private lens = new THREE.Vector3(); private lensT = -1; private attend = 0; private headAim = 0; private headTilt = 0;
  private glance = new THREE.Vector2(); private glanceT = 1; private gx = 0; private gy = 0;

  constructor(look: HumanLook = {}) {
    const L = fullLook(look);
    const key = JSON.stringify(L);
    if (LOOK_NEW) {
      let body = bodyCache.get(key);
      if (!body) { body = buildBody(L); bodyCache.set(key, body); }
      this.rig = body.rig.clone();
      this.face = this.rig.material.userData.face as FaceUniforms;
      this.mood = L.mood; this.gazeOn = L.gaze;
      const b = body.build;
      this.build = b; this.skirted = L.skirt != null || L.robe != null;
      this.hipH = b.hipH; this.hk = b.hipH / 0.74; this.neck = b.neck; this.headY = b.headY;
      this.back.position.set(0, b.shY - 0.08, -(b.chest[2] + 0.05)); this.hip.position.set(b.hips[0] + 0.03, 0.02, 0);
      // where the lens is, for the gaze: told by the body's own draw
      this.rig.mesh.onBeforeRender = (_r, _s, camera) => { this.lens.setFromMatrixPosition(camera.matrixWorld); this.lensT = this.params.time; };
    } else {
      let proto = rigCache.get(key);
      if (!proto) { proto = buildRigV1(L); rigCache.set(key, proto); }
      this.rig = proto.clone();
      this.back.position.set(0, 0.22, -0.17); this.hip.position.set(0.19, 0.02, 0);
    }
    this.root = this.rig.root;
    const B = this.rig.bones;
    this.handR = B.handR; this.handL = B.handL; this.headBone = B.head;
    B.spine.add(this.back); B.hips.add(this.hip);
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

  /** Hold an expression (idle, talk, smile, surprise, blink), or null to hand the face back to the body. */
  setExpression(e: Expression | null): void { this.expression = e; }
  /** the shape of a speaking mouth (chars/lips.ts), over whatever the face is doing; null leaves it be */
  mouth: import('../chars/faceRig').Viseme | null = null;

  update(dt: number): void {
    const a = this.params, B = this.rig.bones;
    a.t += dt; a.time += dt;
    // stride phase follows ground speed so feet do not slide
    const strideLen = (this.move === 'sprint' ? 3.4 : 2.5) * this.hk;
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
    const sq = this.squash, hk = this.hk;

    B.body.position.set(0, this.hipH + p[C.bodyY] * hk, p[C.bodyZ] * hk);
    B.body.rotation.set(p[C.bodyP], p[C.bodyYaw], p[C.bodyR], 'YXZ');
    B.hips.position.set(0, (p[C.hipY] - sq * 0.25) * hk, 0);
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
    // planted feet, in a run on the remastered body
    const plant = this.build != null && (this.move === 'run' || this.move === 'sprint') && !(this.atkName && this.atkLegs && a.speed <= 1.5);
    this.plantW += ((plant ? 1 : 0) - this.plantW) * Math.min(1, dt * (plant ? 12 : 16));
    if (this.plantW > 0.01 && this.build) this.plantLegs(p, this.plantW, sq);

    // blink
    this.nextBlink -= dt;
    if (this.nextBlink < -0.15) this.nextBlink = 1.6 + Math.random() * 3.6;
    if (this.face) this.faceTick(dt);
    else B.eyes.scale.y = this.move === 'dead' ? 0.12 : this.nextBlink < 0 ? 0.12 : 1;

    // scarf / tail: lags behind motion
    const wx = this.root.position.x, wz = this.root.position.z;
    if (this.first) { this.lastX = wx; this.lastZ = wz; this.first = false; }
    const sp = Math.min(Math.hypot(wx - this.lastX, wz - this.lastZ) / Math.max(dt, 1e-4), 14);
    this.lastX = wx; this.lastZ = wz;
    const tgt = -0.5 + Math.min(sp, 12) * 0.075 + Math.sin(a.time * (3 + sp * 0.8)) * (0.06 + sp * 0.012);
    this.tailV += ((tgt - this.tailA) * 90 - this.tailV * 9) * dt; this.tailA += this.tailV * dt;
    // the new scarf hangs at rest and lifts with speed; the first one was modelled held out
    B.tail.rotation.set(this.face ? (this.tailA + 0.5) * 0.9 : -this.tailA, Math.sin(a.time * 2.3) * 0.15, 0);
    this.stride = a.phase;
    // cloth with a bone of its own rests here each frame (a spring adds its swing after): a sash's tails, a bandana's
    // knot, long hair; a coat's back panels go back with whichever leg is behind them, so no heel comes through
    if (this.face) {
      const C2 = B as Record<string, THREE.Bone | undefined>;
      for (const n of CLOTH) C2[n]?.rotation.set(0, 0, 0);
      C2.coatL?.rotation.set(Math.max(0, B.legL.rotation.x) * 0.75 + Math.max(0, B.shinL.rotation.x - 0.6) * 0.25, 0, 0);
      C2.coatR?.rotation.set(Math.max(0, B.legR.rotation.x) * 0.75 + Math.max(0, B.shinR.rotation.x - 0.6) * 0.25, 0, 0);
    }

    this.rig.update(dt);
  }

  /**
   * Planted feet (bible 8.2): in a run each foot holds its place on the ground while the body passes over it, then
   * swings through to the next. The step is as long as this build's legs reach, so the share of the stride a foot is
   * down (the duty) falls as the speed rises: a walk has both feet down at times, a run flies between steps. The legs
   * are solved in closed form (two bones, the law of cosines) in the hips' own frame, so the lean, the twist and the
   * bob of the hips move the knees and never the planted foot.
   */
  private plantLegs(p: Pose, w: number, sq: number): void {
    const a = this.params, B = this.rig.bones, b = this.build!, hk = this.hk;
    const sprint = this.move === 'sprint';
    const strideLen = (sprint ? 3.4 : 2.5) * hk;
    const D = (strideLen * a.speed) / Math.max(a.speed, 3) / (this.root.scale.x || 1); // the ground covered in one cycle, in the body's own units
    const L = b.legU + b.legL, fast = sat((a.speed - 1.5) / 2.5);
    const drop = (sprint ? 0.12 : 0.05 + 0.05 * fast) * hk;
    // (under a skirt or a robe the steps are shorter and lower, so no knee comes through the cloth)
    const zmax = Math.sqrt(Math.max(0, (0.965 * L) ** 2 - (L - drop) ** 2)) * (this.skirted ? 0.72 : 1), liftK = this.skirted ? 0.5 : 1;
    const duty = D > 0.05 ? clamp((2 * zmax) / D, 0.1, 0.62) : 0.62, S = D * duty;
    const uL = frac(a.phase / TAU2 - 0.25 + duty * 0.3), uR = frac(uL + 0.5);
    // each foot, where the root sees it: z along the run, y over the ground, the toe's droop
    const foot = (u: number, o: { z: number; y: number; toe: number; down: boolean }): void => {
      if (u < duty) { o.z = S * 0.5 - D * u; o.y = 0; o.toe = 0; o.down = true; return; }
      const t = (u - duty) / (1 - duty), ws = t * t * (3 - 2 * t);
      o.z = S * 0.5 - D * u + D * ws;
      o.y = hk * liftK * (0.07 + 0.17 * fast + (sprint ? 0.05 : 0)) * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.9);
      o.toe = 0.75 * fast * Math.sin(Math.PI * Math.min(1, t * 1.7)) - 0.22 * sat((t - 0.72) / 0.28);
      o.down = false;
    };
    foot(uL, _fl); foot(uR, _fr);
    // the hips: low through each step, up in the flight between; never higher than the planted leg can reach
    let hy = -drop - 0.02 * hk + 0.05 * hk * fast * (0.5 - 0.5 * Math.cos(2 * TAU2 * (uL - duty * 0.5)));
    for (const f of [_fl, _fr]) if (f.down) hy = Math.min(hy, Math.sqrt(Math.max(0.01, (0.965 * L) ** 2 - f.z * f.z)) - L);
    B.hips.position.y += (hy - sq * 0.25 * hk - B.hips.position.y) * w;
    B.body.updateMatrix(); B.hips.updateMatrix();
    _m.multiplyMatrices(B.body.matrix, B.hips.matrix).invert();
    const pitch = p[C.bodyP] + p[C.hipP];
    const leg = (side: number, f: typeof _fl, legB: THREE.Bone, shinB: THREE.Bone, footB: THREE.Bone): void => {
      _v.set(side * b.hipW * 0.82, 0.07 + f.y, f.z + 0.015).applyMatrix4(_m);
      _v.x -= side * b.hipW; _v.y += 0.04;
      const spread = Math.atan2(_v.x, -_v.y), down = Math.hypot(_v.x, _v.y), fwd = _v.z;
      const d = clamp(Math.hypot(down, fwd), Math.abs(b.legU - b.legL) + 0.02, L * 0.998);
      const knee = Math.PI - Math.acos(clamp((b.legU * b.legU + b.legL * b.legL - d * d) / (2 * b.legU * b.legL), -1, 1));
      const thigh = Math.atan2(fwd, down) + Math.acos(clamp((b.legU * b.legU + d * d - b.legL * b.legL) / (2 * b.legU * d), -1, 1));
      legB.rotation.x += (-thigh - legB.rotation.x) * w; legB.rotation.z += (spread - legB.rotation.z) * w;
      shinB.rotation.x += (knee - shinB.rotation.x) * w;
      footB.rotation.x += (thigh - knee - pitch + f.toe - footB.rotation.x) * w;
    };
    leg(1, _fl, B.legL, B.shinL, B.footL); leg(-1, _fr, B.legR, B.shinR, B.footR);
  }

  /** The face for this frame (lids, whites, mouth) and the gaze: the head takes most of a look, the eyes the rest (bible 8.1). */
  private faceTick(dt: number): void {
    const f = this.face!, a = this.params, B = this.rig.bones, m = this.move;
    const still = m === 'idle' || m === 'talk' || m === 'sit' || m === 'work' || m === 'cheer' || m === 'aim' || m === 'sail';
    // where the lens is from the head, in the chest's frame as posed this frame
    let yaw = 0, pitch = 0, at = 0, near = false;
    if (this.gazeOn && still && a.time - this.lensT < 0.25) {
      B.spine.updateWorldMatrix(true, false);
      B.spine.worldToLocal(_v.copy(this.lens));
      _v.y -= this.neck + this.headY;
      const d = _v.length() * this.root.scale.x;
      yaw = Math.atan2(_v.x, _v.z); pitch = Math.atan2(_v.y, Math.hypot(_v.x, _v.z));
      at = d < 11 && Math.abs(yaw) < 1.75 ? 1 : 0; near = d < 7.5;
    }
    this.attend += (at - this.attend) * Math.min(1, dt * 3);
    this.headAim += (clamp(yaw * 0.72, -0.7, 0.7) * this.attend - this.headAim) * Math.min(1, dt * 6);
    this.headTilt += (clamp(pitch * 0.6, -0.3, 0.4) * this.attend - this.headTilt) * Math.min(1, dt * 6);
    B.head.rotation.y += this.headAim; B.head.rotation.x -= this.headTilt;
    // the eyes: the rest of the way to the lens, or a glance about now and then
    this.glanceT -= dt;
    if (this.glanceT < 0) { this.glanceT = 1.5 + Math.random() * 3.5; this.glance.set((Math.random() - 0.5) * 0.09, (Math.random() - 0.5) * 0.03); }
    const ex = clamp((yaw - this.headAim) * 0.14, -0.085, 0.085) * this.attend + this.glance.x * (1 - this.attend);
    const ey = clamp((pitch - this.headTilt) * 0.1, -0.04, 0.05) * this.attend + this.glance.y * (1 - this.attend);
    const k = 1 - Math.exp(-dt * 36);
    this.gx += (ex - this.gx) * k; this.gy += (ey - this.gy) * k;
    f.uFaceGaze.value.x = this.gx; f.uFaceGaze.value.y = this.gy;

    // the expression: asked for, or read from what the body is doing
    const hostile = this.mood === 'hostile', rest = hostile || this.mood === 'stern' ? STERN_LID : OPEN_LID;
    const warm = this.mood === 'warm';
    let lid: number = rest, wh: number = CELL.wOpen, mo: number = warm ? CELL.mSmile : CELL.mIdle;
    // the brow: lift (cell units) and tilt (+ = the inner end up, a worried brow; - = a frown)
    let bl = 0, bt = hostile ? -0.2 : this.mood === 'stern' ? -0.1 : 0;
    const e = this.expression ?? (m === 'dead' ? 'blink' : m === 'talk' ? 'talk' : null);
    if (e === 'blink') { lid = CELL.closed; wh = CELL.blank; bl = -0.05; }
    else if (e === 'talk') {
      // syllables: a mouth shape every ninth of a second, by a fixed shuffle
      const s = Math.floor(a.time * 9), h = ((s * 2654435761) >>> 0) % 7;
      mo = h < 2 ? CELL.mTalkB : h < 5 ? CELL.mTalkA : warm ? CELL.mSmile : CELL.mIdle;
      bl = 0.03 + (h < 2 ? 0.07 : h < 5 ? 0.03 : 0) + (warm ? 0.03 : 0);
    } else if (e === 'smile') { mo = CELL.mGrin; bl = 0.1; bt = Math.max(bt, 0.06); }
    else if (e === 'surprise') { lid = CELL.wide; wh = CELL.wWide; mo = CELL.mO; bl = 0.24; bt = 0.1; }
    else if (e === null) {
      if (m === 'hurt' || m === 'stagger') { lid = CELL.closed; wh = CELL.blank; mo = CELL.mO; bl = 0.06; bt = 0.34; }
      else if (m === 'cheer') { lid = CELL.happy; wh = CELL.blank; mo = CELL.mGrin; bl = 0.14; }
      else if (this.atkName) { lid = STERN_LID; mo = this.atkPhase === 1 ? CELL.mTalkA : CELL.mIdle; bl = -0.06; bt = -0.26; }
      else if (warm && near && this.attend > 0.5) { mo = CELL.mGrin; bl = 0.09; }
      else if (m === 'jump' || m === 'doubleJump' || m === 'updraft' || m === 'zip') { mo = CELL.mTalkA; bl = 0.1; }
      else if (m === 'fall') { lid = CELL.wide; wh = CELL.wWide; mo = CELL.mO; bl = 0.22; bt = 0.12; }
      else if (m === 'sprint') { bl = -0.04; bt = -0.14; }
    }
    if (this.mouth && m !== 'dead') { const v = this.mouth; mo = v === 'AA' || v === 'EH' ? CELL.mTalkB : v === 'OH' || v === 'UW' ? CELL.mO : v === 'rest' || v === 'MBP' ? (warm ? CELL.mSmile : CELL.mIdle) : CELL.mTalkA; if (v === 'AA' || v === 'OH') bl += 0.05; }
    if (this.nextBlink < 0 && (lid === OPEN_LID || lid === STERN_LID || lid === CELL.wide)) {
      const t = -this.nextBlink, shut = t > 0.04 && t < 0.11;
      lid = shut ? CELL.closed : CELL.half; wh = shut ? CELL.blank : CELL.wHalf;
    }
    f.uFaceSt.value.x = lid; f.uFaceSt.value.y = wh; f.uFaceSt.value.z = mo;
    const kb = Math.min(1, dt * 16);
    this.browL += (bl - this.browL) * kb; this.browT += (bt - this.browT) * kb;
    f.uFaceBrow.value.y = this.browL; f.uFaceBrow.value.z = this.browT;
  }

  /** Footfall phase 0..1 (two steps per cycle) for dust and sound. */
  get stridePhase(): number { return (this.stride / Math.PI) % 1; }
  bump(k: number): void { this.squashV += k * 5; }
}

// Creature rigs for every non-humanoid archetype: crab, blob, flyer, fish, jelly, plant, beast.
// Each is one skinned draw call with a procedural animator. Models face +Z. Unit scale matches
// the roster radius/height; the view scales for rares/elites.

import * as THREE from 'three';
import type { EnemyState } from '../../sim/api';
import { Builder, T, mixc } from '../geo';
import { Rig, RigBuilder } from '../rig';
import { glowc } from './flora';
import { LOOK_NEW } from '../look';
import { crab } from './crab';
import { blob, jelly } from './jelly';
import { FISH as SCULPTED_FISH, fish } from './fish';
import { FLYERS as SCULPTED_FLYERS, flyer } from './flyer';
import { BEASTS as SCULPTED_BEASTS, beast } from './beast';
import { PLANTS as SCULPTED_PLANTS, plant } from './plant';

export interface CreatureInput {
  /** the foe itself (the V3 bodies read it: foes/view.ts) */
  e?: EnemyState;
  /** horizontal speed m/s */
  speed: number;
  /** attack animation tag, or null */
  atk: string | null;
  /** 0 windup, 1 strike, 2 recover */
  atkPhase: number;
  atkU: number;
  /** seconds since death, or -1 */
  dead: number;
  /** recently hit 0..1 (decays) */
  hurt: number;
  aggro: boolean;
  /** vertical look/travel pitch (swimmers, flyers) */
  pitch: number;
  /** turn rate (rad/s) for banking */
  turn: number;
  /** archetype-specific: ai special state active */
  special: boolean;
  /** stagger */
  stagger: boolean;
  /** the sim's special state by name ('dazed', 'tuck', 'flop', 'grounded', 'hopback', 'rout' ...) and seconds in it */
  sp?: string; spT?: number;
  /** on its back (a crab knocked over) */
  flip?: boolean;
  /** an elite's ward is up; a frenzied elite has turned */
  ward?: boolean; frenzy?: boolean;
  /** a blob's droplet; a blob that two droplets ran back into */
  small?: boolean; merged?: boolean;
  time: number;
}

export interface Creature {
  rig: Rig;
  root: THREE.Group;
  /** approximate top of the model at scale 1, for name plates */
  height: number;
  update(dt: number, s: CreatureInput): void;
  /** how wide it stands, where its rest geometry does not say (a part kept folded away): the lineup frames by it */
  span?: number;
  /** where its middle lies along z (a fish hangs behind its origin), and how wide a close look at its face is */
  mid?: number;
  faceSpan?: number;
  /** how high its face is, where that is not near half its height (a hound's head on its neck) */
  faceY?: number;
  /** the Pearl Warden: its brow (the pearl), in the rest pose, which the sim's weak point follows */
  brow?: THREE.Vector3;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const sat = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const ease = (t: number) => t * t * (3 - 2 * t);
const easeOut = (t: number) => 1 - (1 - t) * (1 - t);
const cache = new Map<string, Rig>();
function cached(key: string, f: () => Rig): Rig {
  let r = cache.get(key);
  if (!r) { r = f(); cache.set(key, r); }
  return r.clone();
}
/** windup/strike/recover -> a single "drive" curve: 0 rest, -1 fully wound, +1 struck */
function drive(s: CreatureInput): number {
  if (!s.atk) return 0;
  if (s.atkPhase === 0) return -easeOut(s.atkU);
  if (s.atkPhase === 1) return -1 + 2 * ease(sat(s.atkU * 1.6));
  return 1 - ease(s.atkU);
}

// =====================================================================================
// crab
// =====================================================================================
interface CrabLook { shell: number; shell2: number; belly: number; claw: number; leg: number; eye?: number; clawL?: number; clawR?: number; legLen?: number; flat?: number; deco?: 'barnacles' | 'crystals' | 'cracks' | 'crown' | 'hull' | 'lures' | 'spots'; glow?: number }
const CRABS: Record<string, CrabLook> = {
  sand: { shell: 0xf0a060, shell2: 0xd97a48, belly: 0xffe6c0, claw: 0xff8a5a, leg: 0xe08a58, deco: 'spots' },
  barnacle: { shell: 0x6f8098, shell2: 0x55657e, belly: 0xb8c4d0, claw: 0x8a9ab4, leg: 0x5f6f88, clawL: 1.5, clawR: 1.5, deco: 'barnacles' },
  glowback: { shell: 0x3a3a7a, shell2: 0x2a2a5c, belly: 0x5a5aa0, claw: 0x4a4a92, leg: 0x34346c, deco: 'crystals', glow: 0x5ff0ff },
  cinder: { shell: 0x3a2c30, shell2: 0x241a20, belly: 0x5a3a34, claw: 0x4a3034, leg: 0x2c2226, deco: 'cracks', glow: 0xff7a2a },
  stalker: { shell: 0x6a4a9a, shell2: 0x4a3078, belly: 0x9a7ac8, claw: 0x7a5ab0, leg: 0x54387e, legLen: 1.9, flat: 0.75, deco: 'lures', glow: 0xff5ad0, clawL: 0.8, clawR: 0.8 },
  kingcrab: { shell: 0xe8483a, shell2: 0xb8322e, belly: 0xffd8a8, claw: 0xff6a4a, leg: 0xc23a30, clawR: 2.2, clawL: 0.9, deco: 'crown' },
  rustjaw: { shell: 0xa85a38, shell2: 0x7a3e2a, belly: 0xd9a878, claw: 0x6a7890, leg: 0x8a4a30, clawR: 1.9, clawL: 1.5, deco: 'hull' },
  cindermaw: { shell: 0x2c2024, shell2: 0x1a1216, belly: 0x6a2a20, claw: 0x3a2428, leg: 0x241a1e, clawR: 1.7, clawL: 1.7, deco: 'cracks', glow: 0xff5a1a },
  mother: { shell: 0x4a2a7a, shell2: 0x30185a, belly: 0x8a5ac0, claw: 0x6a3aa0, leg: 0x3a2068, legLen: 2.1, flat: 0.8, deco: 'lures', glow: 0xff60c0, clawL: 1.1, clawR: 1.1 },
};
const RARE_SHELL = { shell: 0xffd24a, shell2: 0xe0a020, claw: 0xffe07a, leg: 0xd9a03a, belly: 0xfff4c8 };

/** the crab as it was before the remaster (`?look=old`) */
function crabOld(lookKey: string, rare: boolean): Creature {
  const L0 = CRABS[lookKey] ?? CRABS.sand;
  const L: CrabLook = rare ? { ...L0, ...RARE_SHELL, glow: L0.glow ?? 0xffe07a } : L0;
  const legLen = L.legLen ?? 1, flat = L.flat ?? 1;
  const bodyY = 0.3 * legLen + 0.04;
  const rig = cached(`crab:${lookKey}:${rare}`, () => {
    const rb = new RigBuilder();
    rb.bone('root', null).bone('body', 'root', 0, bodyY, 0).bone('eyes', 'body', 0, 0.2 * flat, 0.3);
    for (const s of [1, -1]) {
      const n = s > 0 ? 'L' : 'R';
      rb.bone('claw' + n, 'body', 0.36 * s, 0.02, 0.26).bone('fore' + n, 'claw' + n, 0.1 * s, 0, 0.26).bone('pin' + n, 'fore' + n, 0, 0.05, 0.1);
      for (let i = 0; i < 3; i++) rb.bone(`leg${n}${i}`, 'body', 0.36 * s, -0.04, 0.12 - i * 0.2);
    }
    const g = L.glow !== undefined ? glowc(L.glow, 1.1) : null;
    const body = new Builder(3);
    body.ico(0.5, 1, (p) => (p.y > 0.03 ? mixc(L.shell2, L.shell, sat(p.y * 4 + 0.2)) : L.belly), T(0, 0, 0, 0, 0, 0, 1, 0.5 * flat, 0.82), { jitter: 0.05, wobble: 0.03 });
    body.ico(0.3, 0, L.shell2, T(0, 0.1 * flat, -0.2, 0, 0, 0, 1.2, 0.5, 0.9), { jitter: 0.05 });
    if (L.deco === 'spots') { body.ico(0.07, 0, L.belly, T(0.18, 0.21, 0.02, 0, 0, 0, 1, 0.4, 1)).ico(0.06, 0, L.belly, T(-0.15, 0.22, -0.12, 0, 0, 0, 1, 0.4, 1)).ico(0.05, 0, L.belly, T(0.02, 0.24, -0.2, 0, 0, 0, 1, 0.4, 1)); }
    if (L.deco === 'barnacles') for (let i = 0; i < 6; i++) { const a = i * 1.1 + 0.4, r = 0.12 + (i % 3) * 0.1; body.cone(0.08, 0.13, 5, 0xd8e0ec, T(Math.cos(a) * r, 0.2 + (0.3 - r) * 0.2, Math.sin(a) * r * 0.8 - 0.05, Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4), { jitter: 0.06 }); }
    if (L.deco === 'crystals') for (let i = 0; i < 5; i++) { const a = i * 1.3, r = i === 0 ? 0 : 0.2; body.cone(0.07, i === 0 ? 0.36 : 0.22, 5, g!, T(Math.cos(a) * r, 0.2, Math.sin(a) * r * 0.8 - 0.06, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5), { jitter: 0.08 }); }
    if (L.deco === 'cracks') for (let i = 0; i < 6; i++) { const a = i * 1.05; body.box(0.035, 0.03, 0.26, g!, T(Math.cos(a) * 0.2, 0.2 - Math.abs(Math.cos(a)) * 0.03, Math.sin(a) * 0.17 - 0.03, 0.1, a + 0.6, 0)); }
    if (L.deco === 'crown') for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45; body.cone(0.06, 0.22, 4, 0xffd24a, T(Math.sin(a) * 0.3, 0.22, -0.12 - Math.cos(a) * 0.08, -0.3, 0, -a * 0.6)); }
    if (L.deco === 'hull') { body.box(0.7, 0.07, 0.5, 0x7a5a40, T(0, 0.24, -0.08, 0.1, 0.2, 0), { jitter: 0.08 }).box(0.5, 0.06, 0.2, 0x8a6a48, T(0.1, 0.3, -0.1, 0.1, -0.5, 0.1), { jitter: 0.08 }).cyl(0.04, 0.04, 0.5, 5, 0x5a4030, T(-0.1, 0.27, -0.1, 0.2, 0, 0.1)).cone(0.1, 0.16, 4, 0x6a7890, T(0.25, 0.3, 0.1)); }
    if (L.deco === 'lures') for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.17; body.cyl(0.012, 0.02, 0.4, 3, L.shell2, T(x, 0.18, 0.1 - Math.abs(x) * 0.5, 0.5, 0, -x)).ico(0.055, 0, g!, T(x * 1.55, 0.5, 0.31 - Math.abs(x) * 0.5)); }
    body.box(0.16, 0.03, 0.03, 0x2a1a20, T(0, -0.05, 0.4));
    rb.part('body', body);
    const eyes = new Builder(4);
    for (const s of [1, -1]) eyes.cyl(0.02, 0.028, 0.16, 4, L.shell, T(0.11 * s, -0.04, 0)).ico(0.06, 1, 0xffffff, T(0.11 * s, 0.14, 0), { jitter: 0 }).ico(0.032, 0, L.eye ?? (L.glow !== undefined ? glowc(L.glow, 1.4) : 0x1a1420), T(0.11 * s, 0.145, 0.04), { jitter: 0 });
    rb.part('eyes', eyes);
    for (const s of [1, -1]) {
      const n = s > 0 ? 'L' : 'R', k = (s > 0 ? L.clawL : L.clawR) ?? 1;
      rb.part('claw' + n, new Builder(5).cyl(0.055 * k, 0.07 * k, 0.3, 5, L.leg, T(0.05 * s, 0, 0, Math.PI / 2, 0, -0.35 * s), { jitter: 0.05 }));
      rb.part('fore' + n, new Builder(6).ico(0.17 * k, 1, (p) => mixc(L.claw, L.shell2, sat(-p.y * 4)), T(0, 0, 0.12 * k, 0, 0, 0, 0.8, 0.85, 1.25), { jitter: 0.06, wobble: 0.015 }).cone(0.075 * k, 0.26 * k, 4, mixc(L.claw, 0xffffff, 0.2), T(0, -0.06 * k, 0.3 * k, Math.PI / 2 - 0.15, 0, 0), { jitter: 0.05 }));
      rb.part('pin' + n, new Builder(7).cone(0.065 * k, 0.24 * k, 4, mixc(L.claw, 0xffffff, 0.3), T(0, 0.02, 0.1 * k, Math.PI / 2 + 0.2, 0, 0), { jitter: 0.05 }));
      for (let i = 0; i < 3; i++) {
        const b = new Builder(8 + i);
        const out = 0.28 * legLen, a = (0.5 - i * 0.5) * 0.6;
        const k1 = V(Math.cos(a) * out * s, 0.16 * legLen, Math.sin(a) * out), k2 = V(Math.cos(a) * out * 1.75 * s, -bodyY + 0.04, Math.sin(a) * out * 1.75);
        b.tube([V(0, 0, 0), k1], 0.05, 0.04, 4, L.leg, { jitter: 0.05 }).tube([k1, k2], 0.04, 0.012, 4, mixc(L.leg, 0x000000, 0.2), { jitter: 0.05 });
        rb.part(`leg${n}${i}`, b);
      }
    }
    return rb.build();
  });
  const B = rig.bones;
  let ph = 0;
  return {
    rig, root: rig.root, height: bodyY + 0.55,
    update(dt, s) {
      const d = drive(s);
      ph += dt * (4 + s.speed * 3.2);
      const mv = sat(s.speed / 1.5), t = s.time;
      let by = bodyY + Math.sin(t * 2.2) * 0.012 + Math.abs(Math.sin(ph)) * 0.03 * mv, pitch = 0, roll = Math.sin(ph) * 0.05 * mv, yaw = 0;
      let cL = s.aggro ? 0.55 : 0.15, cR = cL, oL = 0.25 + Math.sin(t * 3) * 0.1, oR = 0.25 + Math.cos(t * 2.6) * 0.1, fL = 0, fR = 0, inL = 0.25, inR = 0.25;
      if (s.atk) {
        const w = Math.max(0, -d), st = Math.max(0, d);
        if (s.atk === 'heavy' || s.atk === 'slam' || s.atk === 'special1') { cL = cR = 0.55 + w * 1.3 - st * 0.9; pitch = -w * 0.35 + st * 0.3; by += w * 0.14 - st * 0.1; oL = oR = 0.6 * w; }
        else if (s.atk === 'spin' || s.atk === 'special2') { yaw = (s.atkPhase === 1 ? ease(s.atkU) : s.atkPhase === 2 ? 1 : 0) * Math.PI * 2; cL = cR = 0.3; inL = inR = -0.9; oL = oR = 0.7; by -= 0.05; }
        else if (s.atk === 'charge' || s.atk === 'lunge') { pitch = 0.18; by -= 0.06 * w; fL = fR = 0.5 * st - 0.3 * w; cL = cR = 0.3; oL = oR = 0.8 * w; }
        else if (s.atk === 'ranged' || s.atk === 'cast' || s.atk === 'burst' || s.atk === 'special3') { cL = cR = 0.9 + w * 0.6; pitch = -0.25 * w + 0.2 * st; oL = oR = 0.9 * w; by += 0.05 * w; }
        else { // quick pinch: right then both
          cR = 0.5 + w * 0.5; fR = -0.5 * w + 0.9 * st; oR = 0.9 * w; inR = 0.25 + st * 0.3; yaw = -w * 0.3 + st * 0.35;
        }
      }
      if (s.stagger) { pitch = -0.4; by += 0.05; cL = cR = 1.2; }
      if (s.hurt > 0) by -= s.hurt * 0.06;
      let flip = 0;
      if (s.dead >= 0) { const u = sat(s.dead / 0.45); flip = ease(u) * Math.PI; by = bodyY + Math.sin(u * Math.PI) * 0.5 - u * (bodyY - 0.24); cL = cR = 0.9; oL = oR = 0.1; }
      B.body.position.y = by;
      B.body.rotation.set(pitch, yaw, roll + flip, 'YXZ');
      B.eyes.rotation.x = Math.sin(t * 1.3) * 0.12 - pitch * 0.5; B.eyes.scale.y = s.dead >= 0 ? 0.5 : 1;
      B.clawL.rotation.set(-cL, -inL, 0); B.clawR.rotation.set(-cR, inR, 0);
      B.foreL.rotation.set(cL * 0.6 - fL, inL * 1.4, 0); B.foreR.rotation.set(cR * 0.6 - fR, -inR * 1.4, 0);
      B.foreL.position.z = 0.26 + fL * 0.2; B.foreR.position.z = 0.26 + fR * 0.2;
      B.pinL.rotation.x = -oL; B.pinR.rotation.x = -oR;
      for (let i = 0; i < 3; i++) {
        const curl = s.dead >= 0 ? sat(s.dead / 0.5) : 0;
        for (const n of ['L', 'R'] as const) {
          const sgn = n === 'L' ? 1 : -1, p = ph + i * 2.1 + (n === 'L' ? 0 : Math.PI);
          const b = B[`leg${n}${i}`];
          b.rotation.set(0, Math.sin(p) * 0.4 * mv * sgn, (Math.max(0, Math.cos(p)) * 0.35 * mv + curl * 0.9 + Math.sin(t * 2 + i) * 0.02) * sgn);
        }
      }
      rig.update(dt);
    },
  };
}

// =====================================================================================
// blob
// =====================================================================================
function blobOld(lookKey: string, rare: boolean): Creature {
  const rig = cached(`blob:${lookKey}:${rare}`, () => {
    const rb = new RigBuilder();
    rb.bone('root', null).bone('body', 'root', 0, 0, 0).bone('eyes', 'body', 0, 0.42, 0.42);
    const c1 = rare ? 0xff8ad8 : 0x5fe0d8, c2 = rare ? 0xffe07a : 0x2fa8c8, c3 = rare ? 0x9aff8a : 0xbffff0;
    const b = new Builder(11);
    b.ico(0.6, 2, (p) => mixc(c2, p.y > 0.5 ? c3 : c1, sat(p.y * 1.5 + 0.1)), T(0, 0.4, 0, 0, 0, 0, 1, 0.78, 1), { jitter: 0.05, wobble: 0.02 });
    b.ico(0.2, 1, glowc(rare ? 0xffe0f8 : 0xdffff8, 0.25), T(0.1, 0.5, -0.05), { jitter: 0.03 });               // inner glow core
    b.cone(0.07, 0.2, 4, 0xff8a5a, T(0.2, 0.82, 0, 0, 0, -0.5)).cone(0.07, 0.2, 4, 0xff8a5a, T(0.07, 0.86, 0.12, 0.5, 0, 0)).cone(0.07, 0.2, 4, 0xff8a5a, T(0.07, 0.86, -0.12, -0.5, 0, 0)).cone(0.07, 0.2, 4, 0xff8a5a, T(0.28, 0.76, 0.14, 0.6, 0, -1.1)).cone(0.07, 0.2, 4, 0xff8a5a, T(0.28, 0.76, -0.14, -0.6, 0, -1.1)); // a starfish hat
    rb.part('body', b);
    const e = new Builder(12);
    for (const s of [1, -1]) e.ico(0.085, 1, 0x1a1a2a, T(0.17 * s, 0, 0, 0, 0, 0, 0.8, 1.15, 0.4), { jitter: 0 }).octa(0.028, 0xffffff, T(0.19 * s, 0.035, 0.03), { jitter: 0 });
    e.box(0.1, 0.022, 0.02, 0x1a1a2a, T(0, -0.13, 0.03));
    rb.part('eyes', e);
    return rb.build();
  });
  const B = rig.bones;
  let ph = 0, sq = 0, sqv = 0;
  return {
    rig, root: rig.root, height: 1.0,
    update(dt, s) {
      const d = drive(s), mv = sat(s.speed / 1.2);
      ph += dt * (2.2 + s.speed * 1.6);
      // hop cycle: squash at contact, stretch in the air
      const hop = Math.max(0, Math.sin(ph)) * mv, contact = Math.max(0, -Math.sin(ph)) * mv;
      let y = hop * 0.42, target = hop * 0.22 - contact * 0.3 + Math.sin(s.time * 2.4) * 0.035;
      if (s.atk) { const w = Math.max(0, -d), st = Math.max(0, d); target = w * 0.5 - st * 0.55; y = w * 0.5 + (s.atkPhase === 1 ? Math.sin(s.atkU * Math.PI) * 0.9 : 0); if (s.atk === 'spin') B.body.rotation.y = s.atkPhase === 1 ? ease(s.atkU) * 6.283 : 0; }
      if (s.hurt > 0) target -= s.hurt * 0.3;
      if (s.dead >= 0) { target = -0.85 * ease(sat(s.dead / 0.4)); y = 0; }
      sqv += ((target - sq) * 160 - sqv * 13) * dt; sq += sqv * dt;
      const st = sq;
      B.body.position.y = y;
      B.body.scale.set(1 - st * 0.45, 1 + st, 1 - st * 0.45);
      B.eyes.scale.y = s.dead >= 0 ? 0.15 : (Math.sin(s.time * 0.7) > 0.985 ? 0.15 : 1);
      rig.update(dt);
    },
  };
}

// =====================================================================================
// flyer
// =====================================================================================
interface FlyLook { body: number; body2: number; wing: number; wingTip: number; beak: number; span: number; kind: 'bird' | 'moth'; glow?: number; hat?: number }
const FLYERS: Record<string, FlyLook> = {
  gull: { body: 0xffffff, body2: 0xd8e0ec, wing: 0xc8d0e0, wingTip: 0x3a3a4a, beak: 0xffb23a, span: 1, kind: 'bird', hat: 0xc23a3a },
  hawk: { body: 0x4a3a3a, body2: 0x2c2224, wing: 0x5a3030, wingTip: 0xff6a2a, beak: 0x2a2a2a, span: 1.25, kind: 'bird', glow: 0xff6a2a },
  moth: { body: 0xd8c8f0, body2: 0x9a8ac8, wing: 0x7a6ad8, wingTip: 0x5ff0ff, beak: 0x000000, span: 1.1, kind: 'moth', glow: 0x8fe8ff },
  galerider: { body: 0x4a5a8a, body2: 0x2c3460, wing: 0x5a70b0, wingTip: 0xbfe8ff, beak: 0xffd24a, span: 1.5, kind: 'bird', glow: 0x9fd8ff },
};
function flyerOld(lookKey: string, rare: boolean): Creature {
  const L0 = FLYERS[lookKey] ?? FLYERS.gull;
  const L: FlyLook = rare ? { ...L0, body: 0xffe8a0, wing: 0xffd24a, wingTip: 0xffffff, glow: L0.glow ?? 0xffe07a } : L0;
  const rig = cached(`fly:${lookKey}:${rare}`, () => {
    const rb = new RigBuilder();
    rb.bone('root', null).bone('body', 'root', 0, 0.3, 0).bone('head', 'body', 0, 0.1, 0.3).bone('tail', 'body', 0, 0.02, -0.32);
    for (const s of [1, -1]) { const n = s > 0 ? 'L' : 'R'; rb.bone('w1' + n, 'body', 0.12 * s, 0.08, 0.05).bone('w2' + n, 'w1' + n, 0.5 * L.span * s, 0, 0); }
    const tip = L.glow !== undefined ? glowc(L.glow, 0.9) : new THREE.Color(L.wingTip);
    const body = new Builder(21);
    if (L.kind === 'bird') {
      body.ico(0.26, 1, (p) => (p.y > 0 ? L.body2 : L.body), T(0, 0, 0, 0, 0, 0, 0.8, 0.75, 1.5), { jitter: 0.04 });
      body.cone(0.035, 0.16, 3, L.beak, T(0.07, -0.22, 0, Math.PI, 0, 0)).cone(0.035, 0.16, 3, L.beak, T(-0.07, -0.22, 0, Math.PI, 0, 0));
    } else {
      body.ico(0.2, 1, (p) => mixc(L.body2, L.body, sat(p.z * 2 + 0.5)), T(0, 0, 0, 0, 0, 0, 0.8, 0.8, 1.7), { jitter: 0.06, wobble: 0.02 });
      body.ico(0.11, 0, glowc(L.glow!, 1.2), T(0, -0.02, -0.3));
    }
    rb.part('body', body);
    const head = new Builder(22);
    if (L.kind === 'bird') {
      head.ico(0.17, 1, L.body, T(0, 0.05, 0.02), { jitter: 0.03 }).cone(0.065, 0.26, 4, L.beak, T(0, 0.02, 0.26, Math.PI / 2, 0, 0)).cone(0.04, 0.08, 3, mixc(L.beak, 0xff4a3a, 0.5), T(0, -0.03, 0.34, Math.PI / 2 + 0.6, 0, 0));
      for (const s of [1, -1]) head.ico(0.035, 0, L.glow !== undefined ? glowc(L.glow, 1.4) : 0x1a1420, T(0.11 * s, 0.09, 0.1), { jitter: 0 });
      if (L.hat !== undefined && !rare) head.cyl(0.175, 0.175, 0.07, 6, L.hat, T(0, 0.14, 0.0, -0.15, 0, 0)).cone(0.04, 0.14, 3, L.hat, T(0.1, 0.12, -0.2, 1.9, 0, 0.3));
      if (rare) head.cyl(0.17, 0.2, 0.08, 6, 0x2a3a6a, T(0, 0.17, 0)).cone(0.3, 0.07, 3, 0x2a3a6a, T(0, 0.16, 0, Math.PI, 0.5, 0));
    } else {
      head.ico(0.13, 1, L.body, T(0, 0.0, 0.0), { jitter: 0.04 });
      for (const s of [1, -1]) head.ico(0.06, 0, glowc(L.glow!, 1.3), T(0.08 * s, 0.03, 0.08), { jitter: 0 }).tube([V(0.04 * s, 0.1, 0.04), V(0.12 * s, 0.26, 0.14), V(0.2 * s, 0.3, 0.28)], 0.012, 0.006, 3, L.body2);
    }
    rb.part('head', head);
    rb.part('tail', L.kind === 'bird' ? new Builder(23).quad(V(-0.1, 0, 0), V(0.1, 0, 0), V(0.17, 0.02, -0.3), V(-0.17, 0.02, -0.3), L.wing, true) : new Builder(23).ico(0.06, 0, L.body2, T(0, 0, -0.05)));
    for (const s of [1, -1]) {
      const n = s > 0 ? 'L' : 'R', sp = L.span;
      const w1 = new Builder(24), w2 = new Builder(25);
      if (L.kind === 'bird') {
        w1.quad(V(0, 0, 0.18), V(0.5 * sp * s, 0, 0.2), V(0.5 * sp * s, 0, -0.16), V(0, 0, -0.2), L.wing, true).quad(V(0, 0.03, 0.18), V(0.5 * sp * s, 0.02, 0.2), V(0.5 * sp * s, 0, 0.05), V(0, 0, 0.02), L.body2, true);
        w2.quad(V(0, 0, 0.2), V(0.55 * sp * s, 0, 0.02), V(0.5 * sp * s, 0, -0.14), V(0, 0, -0.16), L.wing, true).quad(V(0.28 * sp * s, 0.01, 0.12), V(0.62 * sp * s, 0.01, -0.02), V(0.5 * sp * s, 0.01, -0.16), V(0.26 * sp * s, 0.01, -0.16), tip, true);
      } else {
        w1.quad(V(0, 0, 0.1), V(0.5 * sp * s, 0, 0.42), V(0.5 * sp * s, 0, -0.1), V(0, 0, -0.08), L.wing, true);
        w2.quad(V(0, 0, 0.42), V(0.42 * sp * s, 0, 0.5), V(0.36 * sp * s, 0, -0.2), V(0, 0, -0.1), mixc(L.wing, 0xffffff, 0.2), true).ico(0.09, 0, tip, T(0.2 * sp * s, 0.0, 0.2, 0, 0, 0, 1, 0.25, 1)).quad(V(0, 0, -0.1), V(0.3 * sp * s, 0, -0.2), V(0.24 * sp * s, 0, -0.48), V(-0.2 * sp * s, 0, -0.34), L.body2, true);
      }
      rb.part('w1' + n, w1); rb.part('w2' + n, w2);
    }
    return rb.build();
  });
  const B = rig.bones;
  let ph = 0;
  return {
    rig, root: rig.root, height: 0.9,
    update(dt, s) {
      const d = drive(s);
      const fast = L.kind === 'moth' ? 16 : 7 + s.speed * 0.5;
      ph += dt * fast;
      let flap = Math.sin(ph), amp = L.kind === 'moth' ? 0.9 : 0.6, base = 0.1, pitch = -s.pitch, fold = 0;
      if (s.atk) {
        const w = Math.max(0, -d), st = Math.max(0, d);
        if (s.atk === 'lunge' || s.atk === 'charge' || s.atk === 'quick') { fold = st * 0.9; base = w * 0.9 - st * 0.2; amp *= 1 - st; pitch += -w * 0.5 + st * 0.6; }
        else { base = w * 1.0; amp *= 1 + w; pitch -= w * 0.4; }
      }
      if (s.stagger) { amp *= 0.3; base = -0.5; }
      let roll = -s.turn * 0.25, y = 0.3 + Math.sin(ph) * -0.04;
      if (s.dead >= 0) { amp = 0; base = 0.9; fold = 0.6; roll = s.dead * 9; pitch = 0.6; }
      B.body.position.y = y; B.body.rotation.set(pitch, 0, roll, 'YXZ');
      B.head.rotation.x = -pitch * 0.6 + Math.sin(s.time * 1.7) * 0.06;
      B.tail.rotation.x = Math.sin(ph) * 0.15 - 0.1;
      const a1 = base + flap * amp, a2 = Math.sin(ph - 0.9) * amp * 0.8 - fold * 1.6;
      B.w1L.rotation.set(0, -fold * 0.9, a1); B.w1R.rotation.set(0, fold * 0.9, -a1);
      B.w2L.rotation.set(0, -fold * 0.8, a2); B.w2R.rotation.set(0, fold * 0.8, -a2);
      rig.update(dt);
    },
  };
}

// =====================================================================================
// fish
// =====================================================================================
interface FishLook { a: number; b: number; belly: number; fin: number; len: number; tall: number; wide: number; segs: number; jaw: number; teeth?: boolean; kind?: 'puffer' | 'eel' | 'shark' | 'angler' | 'leafy' | 'warden' | 'leviathan'; glow?: number; stripes?: number }
const FISH: Record<string, FishLook> = {
  snapper: { a: 0xff6a4a, b: 0xd9483a, belly: 0xffe0c0, fin: 0xffb23a, len: 1.0, tall: 0.55, wide: 0.3, segs: 2, jaw: 1.2, teeth: true },
  puffer: { a: 0xffd84a, b: 0xe0a82a, belly: 0xfff8d8, fin: 0xff8a3a, len: 0.9, tall: 0.75, wide: 0.7, segs: 1, jaw: 0.5, kind: 'puffer' },
  eel: { a: 0x5aa85a, b: 0x3a7a4a, belly: 0xe8e08a, fin: 0x8ad85a, len: 2.6, tall: 0.32, wide: 0.22, segs: 5, jaw: 1.0, teeth: true, kind: 'eel' },
  shark: { a: 0x6a7a9a, b: 0x4a5a7a, belly: 0xe8eef8, fin: 0x4a5a7a, len: 3.0, tall: 0.75, wide: 0.6, segs: 3, jaw: 1.0, teeth: true, kind: 'shark', stripes: 0xffa23a },
  stalker: { a: 0x7a8f2a, b: 0x4a6a2a, belly: 0xc9c54a, fin: 0x9ac84a, len: 1.8, tall: 0.6, wide: 0.3, segs: 3, jaw: 0.8, teeth: true, kind: 'leafy' },
  angler: { a: 0x3a2a5a, b: 0x241a40, belly: 0x5a3a7a, fin: 0x4a3070, len: 2.0, tall: 1.1, wide: 0.9, segs: 2, jaw: 1.6, teeth: true, kind: 'angler', glow: 0x8fffe0 },
  warden: { a: 0xe8e0f8, b: 0xb8a8e0, belly: 0xfff4fa, fin: 0xff9ad8, len: 5.6, tall: 1.9, wide: 1.5, segs: 4, jaw: 1.1, teeth: true, kind: 'warden', glow: 0xffc8f0 },
  tideeater: { a: 0x6a3ab0, b: 0x2c1668, belly: 0xc8a8ff, fin: 0xff6ab8, len: 16, tall: 5.2, wide: 4.6, segs: 5, jaw: 1.5, teeth: true, kind: 'leviathan', glow: 0x5ff0ff },
};
function fishOld(lookKey: string, rare: boolean): Creature {
  const L0 = FISH[lookKey] ?? FISH.snapper;
  const L: FishLook = rare ? { ...L0, a: 0xffd24a, b: 0xe0a020, fin: 0xfff0a0, glow: L0.glow ?? 0xffe07a } : L0;
  const N = L.segs, segLen = (L.len * 0.62) / N, headLen = L.len * 0.38;
  const rig = cached(`fish:${lookKey}:${rare}`, () => {
    const rb = new RigBuilder();
    rb.bone('root', null).bone('body', 'root', 0, 0, 0).bone('jaw', 'body', 0, -L.tall * 0.12, headLen * 0.45).bone('finL', 'body', L.wide * 0.45, -L.tall * 0.15, headLen * 0.1).bone('finR', 'body', -L.wide * 0.45, -L.tall * 0.15, headLen * 0.1);
    for (let i = 0; i < N; i++) rb.bone('s' + i, i === 0 ? 'body' : 's' + (i - 1), 0, 0, i === 0 ? -headLen * 0.25 : -segLen);
    if (L.kind === 'angler' || L.kind === 'leviathan') rb.bone('lure', 'body', 0, L.tall * 0.5, headLen * 0.3);
    const g = L.glow !== undefined ? glowc(L.glow, 1.3) : null;
    const col = (p: THREE.Vector3) => (p.y < -L.tall * 0.12 ? L.belly : L.stripes !== undefined && Math.sin(p.z * 9) > 0.55 && p.y > 0 ? L.stripes : mixc(L.a, L.b, sat(p.y / L.tall + 0.5)));
    const head = new Builder(31);
    if (L.kind === 'puffer') {
      head.ico(0.42, 1, col, T(0, 0, 0.1, 0, 0, 0, 1, 1, 1.1), { jitter: 0.04 });
      for (let i = 0; i < 14; i++) { const a = i * 2.4, e = 0.4 + (i % 5) * 0.5; head.cone(0.045, 0.14, 4, 0xfff0c0, T(Math.cos(a) * Math.sin(e) * 0.4, Math.cos(e) * 0.4, 0.1 + Math.sin(a) * Math.sin(e) * 0.42, Math.sin(a) * e, 0, -Math.cos(a) * e)); }
    } else {
      head.ico(0.5, 1, col, T(0, 0, headLen * 0.12, 0, 0, 0, L.wide, L.tall, headLen * 1.15), { jitter: 0.05, wobble: L.kind === 'leviathan' ? 0.25 : 0.015 });
      if (L.kind === 'shark' || L.kind === 'warden' || L.kind === 'leviathan') head.cone(L.wide * 0.16, L.tall * 0.8, 4, L.fin, T(0, L.tall * 0.62, -headLen * 0.2, -0.5, 0, 0, 0.4, 1, 1.6), { jitter: 0.05 });
      if (L.kind === 'warden') for (let i = 0; i < 5; i++) head.ico(L.tall * 0.14, 1, glowc(0xfff0fa, 0.5), T((i - 2) * L.wide * 0.14, L.tall * 0.42, headLen * (0.3 - Math.abs(i - 2) * 0.12)), { jitter: 0.02 });
      if (L.kind === 'leviathan') { for (let i = 0; i < 7; i++) head.cone(L.wide * 0.07, L.tall * 0.4, 4, 0x8fa8d8, T((i - 3) * L.wide * 0.11, L.tall * 0.5, headLen * (0.1 - Math.abs(i - 3) * 0.06), -0.4, 0, (i - 3) * -0.15), { jitter: 0.08 }); for (let i = 0; i < 6; i++) head.ico(L.tall * 0.05, 0, g!, T(L.wide * 0.3 * (i % 2 ? 1 : -1), L.tall * (0.2 - i * 0.03), headLen * (0.5 - i * 0.12))); }
      if (L.kind === 'leviathan') { for (let i = 0; i < 11; i++) { const x = (i - 5) * L.wide * 0.085; head.cone(L.wide * 0.05, L.tall * (i % 2 ? 0.2 : 0.3), 4, glowc(0xfff4e0, 0.25), T(x, -L.tall * 0.1, headLen * (0.62 - Math.abs(x) * 0.42), Math.PI, 0, 0)); } }
      else if (L.teeth) for (let i = 0; i < 6; i++) { const x = (i - 2.5) * L.wide * 0.11; head.cone(L.wide * 0.05, L.tall * 0.2, 3, 0xffffff, T(x, -L.tall * 0.1, headLen * (0.62 - Math.abs(x) * 0.4), Math.PI, 0, 0)); }
    }
    for (const s of [1, -1]) {
      if (L.kind === 'leviathan') head.ico(L.tall * 0.15, 1, glowc(0xffb020, 1.7), T(L.wide * 0.37 * s, L.tall * 0.17, headLen * 0.34, 0, 0, 0, 0.7, 1, 1.2), { jitter: 0 }).box(L.tall * 0.03, L.tall * 0.24, L.tall * 0.1, 0x120818, T(L.wide * 0.45 * s, L.tall * 0.17, headLen * 0.38, 0, 0.5 * s, 0)).box(L.tall * 0.34, L.tall * 0.07, L.tall * 0.3, 0x1c0e48, T(L.wide * 0.37 * s, L.tall * 0.33, headLen * 0.36, 0.25, 0, -0.45 * s));
      else head.ico(L.tall * 0.13, 1, 0xffffff, T(L.wide * 0.36 * s, L.tall * 0.16, headLen * 0.36), { jitter: 0 }).ico(L.tall * 0.075, 0, g ?? new THREE.Color(0x1a1420), T(L.wide * 0.41 * s, L.tall * 0.16, headLen * 0.4), { jitter: 0 });
      if (L.teeth && L.kind !== 'leviathan') head.box(L.tall * 0.2, L.tall * 0.03, L.tall * 0.04, mixc(L.b, 0x000000, 0.4), T(L.wide * 0.36 * s, L.tall * 0.32, headLen * 0.38, 0, 0, -0.5 * s)); // angry brow
      if (L.kind === 'leviathan') for (let i = 0; i < 4; i++) head.box(L.tall * 0.02, L.tall * 0.22, L.tall * 0.05, g!, T(L.wide * 0.49 * s, -L.tall * 0.02, headLen * (0.05 - i * 0.13), 0, 0, 0.25 * s)); // glowing gills
    }
    rb.part('body', head);
    const jaw = new Builder(32);
    if (L.kind !== 'puffer') {
      jaw.ico(0.5, 0, L.belly, T(0, -L.tall * 0.1, headLen * 0.02, 0, 0, 0, L.wide * 0.8, L.tall * 0.3, headLen * 0.6), { jitter: 0.05 });
      if (L.kind === 'leviathan') { for (let i = 0; i < 9; i++) { const x = (i - 4) * L.wide * 0.085; jaw.cone(L.wide * 0.05, L.tall * (i % 2 ? 0.3 : 0.2), 4, glowc(0xfff4e0, 0.25), T(x, -L.tall * 0.02, headLen * (0.24 - Math.abs(x) * 0.42))); } jaw.ico(0.5, 0, glowc(0xff5a8a, 0.9), T(0, -L.tall * 0.04, -headLen * 0.05, 0, 0, 0, L.wide * 0.5, L.tall * 0.1, headLen * 0.5)); }
      else if (L.teeth) for (let i = 0; i < 5; i++) { const x = (i - 2) * L.wide * 0.11; jaw.cone(L.wide * 0.05, L.tall * (L.kind === 'angler' ? 0.34 : 0.18), 3, 0xffffff, T(x, -L.tall * 0.02, headLen * (0.22 - Math.abs(x) * 0.4))); }
    } else jaw.box(0.14, 0.04, 0.04, 0xff7a6a, T(0, 0, 0.36));
    rb.part('jaw', jaw);
    for (const s of [1, -1]) rb.part(s > 0 ? 'finL' : 'finR', new Builder(33).quad(V(0, 0, 0.05), V(L.wide * 0.9 * s, -L.tall * 0.1, -L.len * 0.1), V(L.wide * 0.6 * s, -L.tall * 0.15, -L.len * 0.2), V(0, 0, -L.len * 0.08), L.fin, true));
    for (let i = 0; i < N; i++) {
      const b = new Builder(34 + i), k0 = 1 - (i / N) * 0.75, k1 = 1 - ((i + 1) / N) * 0.75;
      if (L.kind !== 'puffer') b.cyl(L.tall * 0.42 * k0, L.tall * 0.42 * k1, segLen * 1.08, 6, col, T(0, 0, -segLen * 1.04, Math.PI / 2, 0, 0, L.wide / L.tall, 1, 1).premultiply(T(0, 0, 0)), { jitter: 0.05 });
      if (L.kind === 'eel' || L.kind === 'leafy' || L.kind === 'leviathan') b.quad(V(0, L.tall * 0.4 * k0, 0), V(0, L.tall * 0.75 * k0, -segLen * 0.5), V(0, L.tall * 0.4 * k1, -segLen), V(0, L.tall * 0.38 * k0, -segLen * 0.5), L.kind === 'leviathan' ? g! : L.fin, true);
      if (L.kind === 'leafy') b.quad(V(0, 0, -segLen * 0.3), V(L.wide * 1.2, L.tall * 0.3, -segLen * 0.6), V(L.wide * 1.6, 0, -segLen), V(L.wide * 0.6, -L.tall * 0.2, -segLen * 0.7), 0x9ac84a, true).quad(V(0, 0, -segLen * 0.3), V(-L.wide * 1.2, -L.tall * 0.3, -segLen * 0.6), V(-L.wide * 1.6, 0, -segLen), V(-L.wide * 0.6, L.tall * 0.2, -segLen * 0.7), 0x7aa83a, true);
      if (L.kind === 'leviathan') b.ico(L.tall * 0.05, 0, g!, T(L.wide * 0.4 * k0, 0, -segLen * 0.5)).ico(L.tall * 0.05, 0, g!, T(-L.wide * 0.4 * k0, 0, -segLen * 0.5));
      if (i === N - 1) b.quad(V(0, 0, -segLen * 0.8), V(0, L.tall * 0.8, -segLen * 1.9), V(0, 0, -segLen * 1.45), V(0, -L.tall * 0.7, -segLen * 1.9), L.fin, true);
      rb.part('s' + i, b);
    }
    if (L.kind === 'angler' || L.kind === 'leviathan') rb.part('lure', new Builder(39).tube([V(0, 0, 0), V(0, L.tall * 0.5, headLen * 0.25), V(0, L.tall * 0.45, headLen * 0.75)], L.tall * 0.035, L.tall * 0.02, 4, L.b).ico(L.tall * 0.13, 1, g!, T(0, L.tall * 0.4, headLen * 0.8), { jitter: 0.02 }));
    return rb.build();
  });
  const B = rig.bones;
  let ph = 0, puff = 0;
  return {
    rig, root: rig.root, height: L.tall * 0.8,
    update(dt, s) {
      const d = drive(s);
      ph += dt * (3 + s.speed * 1.6);
      const amp = (0.12 + sat(s.speed / 4) * 0.3) * (L.kind === 'eel' ? 1.5 : 1) * (L.kind === 'leviathan' ? 0.5 : 1);
      let jaw = 0.08 + Math.sin(s.time * 2.1) * 0.05, pitch = -s.pitch, yaw = 0, zoff = 0;
      if (s.atk) { const w = Math.max(0, -d), st = Math.max(0, d); jaw = w * L.jaw * 0.8 + (s.atkPhase === 1 ? (1 - s.atkU) * L.jaw * 0.8 : 0); zoff = (-w * 0.25 + st * 0.35) * Math.min(L.len, 4) * 0.3; if (s.atk === 'spin') yaw = s.atkPhase === 1 ? ease(s.atkU) * 6.283 : 0; }
      if (L.kind === 'puffer') { const want = s.atk || s.aggro ? (s.atk ? 1 : 0.35) : 0; puff += (want - puff) * Math.min(1, dt * 8); const k = 1 + puff * 0.55 + Math.sin(s.time * 12) * 0.02 * puff; B.body.scale.setScalar(k); }
      let roll = -s.turn * 0.2;
      if (s.dead >= 0) { roll = ease(sat(s.dead / 0.6)) * Math.PI; jaw = 0.5; }
      if (s.stagger) roll += Math.sin(s.time * 30) * 0.2;
      B.body.position.z = zoff;
      B.body.rotation.set(pitch, yaw + Math.sin(ph) * amp * 0.25, roll, 'YXZ');
      B.jaw.rotation.x = jaw;
      B.finL.rotation.z = Math.sin(ph * 0.8) * 0.3 - 0.2; B.finR.rotation.z = -Math.sin(ph * 0.8) * 0.3 + 0.2;
      for (let i = 0; i < N; i++) B['s' + i].rotation.y = Math.sin(ph - (i + 1) * (L.kind === 'eel' ? 0.9 : 0.7)) * amp * (s.dead >= 0 ? 0.2 : 1);
      if (B.lure) B.lure.rotation.set(Math.sin(s.time * 1.9) * 0.2, 0, Math.sin(s.time * 2.7) * 0.25);
      rig.update(dt);
    },
  };
}

// =====================================================================================
// jelly
// =====================================================================================
function jellyOld(lookKey: string, rare: boolean): Creature {
  const wisp = lookKey === 'wisp';
  const P = rare ? { a: 0xffe07a, b: 0xff8ad8, g: 0xfff0a0 } : lookKey === 'abyss' ? { a: 0x4a2a8a, b: 0x2a1a5a, g: 0xc070ff } : wisp ? { a: 0xbfe8ff, b: 0x6fa8e0, g: 0xdff6ff } : { a: 0xff9a8a, b: 0xff6aa0, g: 0xffd88a };
  const R = lookKey === 'abyss' ? 1.0 : 0.6, NT = wisp ? 0 : 5;
  const rig = cached(`jelly:${lookKey}:${rare}`, () => {
    const rb = new RigBuilder();
    rb.bone('root', null).bone('bell', 'root', 0, 0, 0);
    for (let i = 0; i < NT; i++) { const a = (i / NT) * 6.283; rb.bone('t' + i, 'bell', Math.cos(a) * R * 0.5, -R * 0.1, Math.sin(a) * R * 0.5).bone('u' + i, 't' + i, 0, -R * 0.7, 0); }
    if (wisp) for (let i = 0; i < 3; i++) rb.bone('o' + i, 'bell', 0, 0, 0);
    const b = new Builder(41);
    if (wisp) {
      b.octa(0.3, glowc(P.g, 1.0), T(0, 0, 0, 0, 0, 0, 1, 1.4, 1), { jitter: 0.05 }).ico(0.42, 0, P.b, T(0, 0, 0, 0.4, 0.3, 0, 1, 1.2, 1), { jitter: 0.1 });
    } else {
      b.lathe([[0.001, R * 0.62], [R * 0.5, R * 0.52], [R * 0.9, R * 0.2], [R, -R * 0.05], [R * 0.82, -R * 0.12], [R * 0.4, R * 0.05], [0.001, R * 0.1]], 8, (p) => mixc(P.b, P.a, sat(p.y / R + 0.3)), undefined, { jitter: 0.06 });
      b.ico(R * 0.32, 1, glowc(P.g, 1.1), T(0, R * 0.22, 0), { jitter: 0.03 });
      for (let i = 0; i < 6; i++) { const a = i * 1.047; b.ico(R * 0.08, 0, glowc(P.g, 0.9), T(Math.cos(a) * R * 0.72, R * 0.2, Math.sin(a) * R * 0.72)); }
      for (const s of [1, -1]) b.ico(R * 0.1, 0, 0x1a1430, T(R * 0.25 * s, R * 0.08, R * 0.82, 0, 0, 0, 1, 1.3, 0.5), { jitter: 0 });
    }
    rb.part('bell', b);
    for (let i = 0; i < NT; i++) {
      rb.part('t' + i, new Builder(42 + i).cyl(R * 0.07, R * 0.05, R * 0.7, 4, P.a, T(0, -R * 0.7, 0), { jitter: 0.06 }));
      rb.part('u' + i, new Builder(48 + i).cyl(R * 0.05, R * 0.015, R * 0.75, 4, P.b, T(0, -R * 0.75, 0), { jitter: 0.06 }).octa(R * 0.06, glowc(P.g, 1.2), T(0, -R * 0.78, 0)));
    }
    if (wisp) for (let i = 0; i < 3; i++) rb.part('o' + i, new Builder(55 + i).octa(0.09, glowc(P.g, 1.4), T(0.62, 0, 0, 0, 0, 0, 1, 1.6, 1)).octa(0.05, glowc(P.g, 1.0), T(-0.5, 0.2, 0.2)));
    return rb.build();
  });
  const B = rig.bones;
  return {
    rig, root: rig.root, height: R * 0.9,
    update(dt, s) {
      const d = drive(s), t = s.time;
      const pulse = Math.sin(t * (2.4 + s.speed * 0.6));
      let sx = 1 + pulse * 0.1, sy = 1 - pulse * 0.14, flare = 0.25 + pulse * 0.18;
      if (s.atk) { const w = Math.max(0, -d), st = Math.max(0, d); sx = 1 - w * 0.25 + st * 0.5; sy = 1 + w * 0.35 - st * 0.35; flare = 0.1 + st * 1.2; }
      if (s.dead >= 0) { const u = ease(sat(s.dead / 0.5)); sy = 1 - u * 0.7; sx = 1 + u * 0.3; flare = 0.05; }
      B.bell.scale.set(sx, sy, sx);
      B.bell.position.y = Math.sin(t * 1.3) * 0.08;
      B.bell.rotation.set(-s.pitch * 0.5 + Math.sin(t * 0.9) * 0.06, wisp ? t * 0.8 : 0, Math.cos(t * 0.7) * 0.06);
      for (let i = 0; i < NT; i++) {
        const a = (i / NT) * 6.283, w = Math.sin(t * 2.4 - 0.8 + i) * 0.2;
        B['t' + i].rotation.set(Math.sin(a) * (flare + w), 0, -Math.cos(a) * (flare + w));
        B['u' + i].rotation.set(-Math.sin(a) * (flare * 1.3 + Math.sin(t * 2.4 - 1.7 + i) * 0.3), 0, Math.cos(a) * (flare * 1.3 + Math.sin(t * 2.4 - 1.7 + i) * 0.3));
      }
      if (wisp) for (let i = 0; i < 3; i++) B['o' + i].rotation.set(i * 1.1, t * (2.2 + i * 0.7) * (s.atk ? 2.5 : 1), i * 0.9 + t * 0.4);
      rig.update(dt);
    },
  };
}

// =====================================================================================
// plant
// =====================================================================================
function plantOld(lookKey: string, rare: boolean): Creature {
  const big = lookKey === 'greatmaw';
  const K = big ? 1.75 : 1;
  const P = rare ? { stalk: 0x3a9a8a, head: 0x9a5aff, in: 0xffd24a, leaf: 0x5fd8b0 } : big ? { stalk: 0x3a7a3a, head: 0x8a2a5a, in: 0xffb23a, leaf: 0x2f8a4a } : { stalk: 0x4a9a3a, head: 0xd9483a, in: 0xffe08a, leaf: 0x5fc84a };
  const rig = cached(`plant:${lookKey}:${rare}`, () => {
    const rb = new RigBuilder();
    rb.bone('root', null).bone('s0', 'root', 0, 0.1 * K, 0).bone('s1', 's0', 0, 0.5 * K, 0).bone('s2', 's1', 0, 0.5 * K, 0).bone('head', 's2', 0, 0.45 * K, 0).bone('jaw', 'head', 0, -0.02, -0.12 * K).bone('top', 'head', 0, 0.02, -0.12 * K);
    rb.bone('leafL', 'root', 0.2 * K, 0.1, 0).bone('leafR', 'root', -0.2 * K, 0.1, 0);
    const base = new Builder(61);
    base.ico(0.42 * K, 1, (p) => mixc(0x3a6a2a, P.leaf, sat(p.y * 3)), T(0, 0.05, 0, 0, 0, 0, 1, 0.42, 1), { jitter: 0.07, wobble: 0.04 });
    for (let i = 0; i < 6; i++) { const a = i * 1.047; base.quad(V(0, 0.08, 0), V(Math.cos(a - 0.3) * 0.5 * K, 0.2, Math.sin(a - 0.3) * 0.5 * K), V(Math.cos(a) * 0.9 * K, 0.03, Math.sin(a) * 0.9 * K), V(Math.cos(a + 0.3) * 0.5 * K, 0.2, Math.sin(a + 0.3) * 0.5 * K), i % 2 ? P.leaf : mixc(P.leaf, 0x000000, 0.18), true); }
    rb.part('root', base);
    for (let i = 0; i < 3; i++) rb.part('s' + i, new Builder(62 + i).cyl(0.085 * K * (1 - i * 0.12), 0.1 * K * (1 - i * 0.12), 0.52 * K, 5, (p) => mixc(P.stalk, 0x000000, Math.sin(p.y * 20) > 0.6 ? 0.2 : 0), undefined, { jitter: 0.05 }).cone(0.05 * K, 0.16 * K, 3, P.leaf, T(0.1 * K, 0.25 * K, 0, 0, 0, -1.2)));
    const half = (s: number) => {
      const b = new Builder(66);
      b.ico(0.36 * K, 1, (p) => (p.y * s > 0.02 ? mixc(P.head, 0x000000, Math.sin(p.x * 22 / K) > 0.5 ? 0.22 : 0) : P.in), T(0, 0.1 * K * s, 0.3 * K, 0, 0, 0, 0.95, 0.42, 1.25), { jitter: 0.05 });
      for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4; b.cone(0.04 * K, 0.17 * K, 3, 0xfff8e0, T(Math.sin(a) * 0.3 * K, 0.0, 0.3 * K + Math.cos(a) * 0.4 * K, s > 0 ? Math.PI : 0, 0, 0)); }
      if (s > 0) for (const e of [1, -1]) b.ico(0.07 * K, 0, glowc(0xfff07a, 0.9), T(0.17 * K * e, 0.27 * K, 0.36 * K), { jitter: 0 });
      return b;
    };
    rb.part('top', half(1)); rb.part('jaw', half(-1));
    rb.part('head', new Builder(67).ico(0.13 * K, 0, P.stalk, T(0, 0, -0.1 * K)).cone(0.04 * K, 0.3 * K, 3, 0xff6a8a, T(0, -0.02, 0.2 * K, Math.PI / 2, 0, 0)));
    for (const s of [1, -1]) rb.part(s > 0 ? 'leafL' : 'leafR', new Builder(68).tube([V(0, 0, 0), V(0.3 * K * s, 0.5 * K, 0.1), V(0.7 * K * s, 0.7 * K, 0.3 * K)], 0.05 * K, 0.02 * K, 4, P.stalk).cone(0.09 * K, 0.3 * K, 4, P.leaf, T(0.78 * K * s, 0.74 * K, 0.36 * K, 0.9, 0, -0.6 * s)));
    return rb.build();
  });
  const B = rig.bones;
  return {
    rig, root: rig.root, height: 1.9 * K,
    update(dt, s) {
      const d = drive(s), t = s.time;
      const sway = Math.sin(t * 1.5) * 0.08;
      let bend = 0.25 + sway, open = 0.22 + Math.sin(t * 2.2) * 0.08, side = Math.sin(t * 0.9) * 0.12, whip = 0.2;
      if (s.aggro) { bend = 0.35; open = 0.4 + Math.sin(t * 6) * 0.1; }
      if (s.atk) {
        const w = Math.max(0, -d), st = Math.max(0, d);
        if (s.atk === 'spin' || s.atk === 'heavy' || s.atk === 'special1') { whip = 0.2 + w * 0.9 - st * 1.3; bend = 0.1 - w * 0.2; open = 0.7; side = (s.atkPhase === 1 ? ease(s.atkU) * 2 - 1 : -w) * 0.9; }
        else if (s.atk === 'ranged' || s.atk === 'cast') { bend = -0.25 * w + 0.3 * st; open = 0.2 + w * 0.1 + st * 1.0; }
        else { bend = -0.3 * w + 0.85 * st; open = w * 1.0 + (s.atkPhase === 1 ? (1 - s.atkU) : 0) * 0.9; }
      }
      if (s.stagger) { bend = -0.5; open = 0.9; }
      if (s.dead >= 0) { const u = ease(sat(s.dead / 0.7)); bend = 0.25 + u * 0.85; open = 0.1; whip = -0.6 * u; }
      B.s0.rotation.set(bend * 0.6, 0, side * 0.5); B.s1.rotation.set(bend * 0.8, 0, side * 0.6); B.s2.rotation.set(bend * 0.9, 0, side * 0.4);
      B.head.rotation.set(-bend * 1.1 + 0.2, side * 0.6, 0);
      B.top.rotation.x = -open; B.jaw.rotation.x = open * 0.8;
      B.leafL.rotation.set(-whip * 0.5, 0, -whip + Math.sin(t * 1.8) * 0.1); B.leafR.rotation.set(-whip * 0.5, 0, whip - Math.sin(t * 1.8 + 1) * 0.1);
      rig.update(dt);
    },
  };
}

// =====================================================================================
// beast (quadruped)
// =====================================================================================
function beastOld(lookKey: string, rare: boolean): Creature {
  const hound = lookKey === 'hound';
  const P = rare ? { a: 0x5fd8b0, b: 0x2f9a8a, belly: 0xdffff0, g: 0x9affe0 } : hound ? { a: 0xe0dcec, b: 0xb0a8c8, belly: 0x2a2440, g: 0x8a7aff } : { a: 0x5aa84a, b: 0x3a7a3a, belly: 0xe8e0a0, g: 0xffe07a };
  const legH = hound ? 0.55 : 0.28, len = hound ? 1.1 : 1.3;
  const rig = cached(`beast:${lookKey}:${rare}`, () => {
    const rb = new RigBuilder();
    rb.bone('root', null).bone('body', 'root', 0, legH + 0.12, 0).bone('head', 'body', 0, 0.08, len * 0.45).bone('jaw', 'head', 0, -0.06, 0.08).bone('t0', 'body', 0, 0.02, -len * 0.45).bone('t1', 't0', 0, 0, -0.4).bone('t2', 't1', 0, 0, -0.4);
    for (const [n, x, z] of [['FL', 1, 1], ['FR', -1, 1], ['BL', 1, -1], ['BR', -1, -1]] as const) rb.bone('l' + n, 'body', 0.2 * x, -0.04, len * 0.32 * z);
    const body = new Builder(71);
    if (hound) {
      // rib cage with a glowing heart
      body.ico(0.2, 1, glowc(P.g, 1.3), T(0, 0, 0.12), { jitter: 0.03 });
      for (let i = 0; i < 5; i++) { const z = 0.36 - i * 0.16; for (const s of [1, -1]) body.tube([V(0, 0.2, z), V(0.24 * s, 0.1, z), V(0.2 * s, -0.16, z + 0.03), V(0.04 * s, -0.22, z + 0.05)], 0.03, 0.02, 4, P.a, { jitter: 0.05 }); }
      body.cyl(0.05, 0.05, len, 5, P.b, T(0, 0.2, -len / 2, Math.PI / 2, 0, 0), { jitter: 0.05 }).ico(0.2, 0, P.a, T(0, 0.02, -len * 0.38, 0, 0, 0, 1, 0.9, 1), { jitter: 0.05 });
    } else {
      body.ico(0.5, 1, (p) => (p.y < -0.05 ? P.belly : mixc(P.b, P.a, sat(p.y * 4))), T(0, 0, 0, 0, 0, 0, 0.62, 0.48, len), { jitter: 0.05, wobble: 0.02 });
      for (let i = 0; i < 5; i++) body.ico(0.11, 0, i % 2 ? 0x8fd85a : 0x4a9a4a, T((i % 2 - 0.5) * 0.2, 0.22, 0.36 - i * 0.2), { jitter: 0.08 });
      body.ico(0.045, 0, 0xff9ac4, T(0.1, 0.3, 0.1)).ico(0.045, 0, 0xffffff, T(-0.08, 0.31, -0.2));
    }
    rb.part('body', body);
    const head = new Builder(72);
    head.ico(0.24, 1, (p) => (p.y < -0.04 && !hound ? P.belly : P.a), T(0, 0.02, 0.2, 0, 0, 0, hound ? 0.75 : 0.95, 0.7, 1.4), { jitter: 0.05 });
    for (const s of [1, -1]) {
      head.ico(0.055, 0, hound ? glowc(P.g, 1.5) : 0xffe07a, T(0.14 * s, 0.1, 0.3), { jitter: 0 });
      if (!hound) head.ico(0.025, 0, 0x1a1420, T(0.165 * s, 0.1, 0.33), { jitter: 0 });
      if (hound) head.cone(0.06, 0.2, 3, P.b, T(0.11 * s, 0.2, 0.05, -0.4, 0, -0.3 * s));
      for (let i = 0; i < 3; i++) head.cone(0.025, 0.08, 3, 0xffffff, T(0.09 * s, -0.08, 0.34 + i * 0.06, Math.PI, 0, 0));
    }
    rb.part('head', head);
    rb.part('jaw', new Builder(73).box(hound ? 0.2 : 0.3, 0.06, 0.36, hound ? P.b : P.belly, T(0, -0.03, 0.2), { jitter: 0.05 }).cone(0.025, 0.08, 3, 0xffffff, T(0.08, 0.03, 0.34)).cone(0.025, 0.08, 3, 0xffffff, T(-0.08, 0.03, 0.34)));
    for (let i = 0; i < 3; i++) rb.part('t' + i, new Builder(74 + i).cyl((hound ? 0.035 : 0.12) * (1 - i * 0.3), (hound ? 0.045 : 0.16) * (1 - i * 0.28), 0.42, 5, i % 2 ? P.b : P.a, T(0, 0, -0.42, Math.PI / 2, 0, 0), { jitter: 0.05 }));
    for (const n of ['FL', 'FR', 'BL', 'BR']) rb.part('l' + n, new Builder(78).cyl(hound ? 0.035 : 0.06, hound ? 0.05 : 0.09, legH + 0.06, 4, P.b, T(0, -legH - 0.06, 0), { jitter: 0.05 }).box(0.13, 0.06, 0.18, hound ? P.a : P.b, T(0, -legH - 0.04, 0.04), { jitter: 0.05 }));
    return rb.build();
  });
  const B = rig.bones;
  let ph = 0;
  return {
    rig, root: rig.root, height: legH + 0.6,
    update(dt, s) {
      const d = drive(s), t = s.time, mv = sat(s.speed / 2);
      ph += dt * (3 + s.speed * 2.2);
      const run = s.speed > 4.5;
      let by = legH + 0.12 + Math.abs(Math.sin(ph)) * 0.04 * mv, pitch = run ? Math.sin(ph) * 0.12 : 0, jaw = 0.1 + (hound ? Math.sin(t * 5) * 0.06 : 0), headP = -0.1, zoff = 0;
      if (s.atk) {
        const w = Math.max(0, -d), st = Math.max(0, d);
        if (s.atk === 'spin') { B.body.rotation.y = s.atkPhase === 1 ? ease(s.atkU) * 6.283 : 0; }
        else { by -= w * 0.1; pitch = w * 0.2 - st * 0.25; zoff = -w * 0.25 + st * 0.5; jaw = w * 0.9 + (s.atkPhase === 1 ? (1 - s.atkU) * 0.8 : 0); headP = -0.3 * w + 0.2 * st; }
      } else B.body.rotation.y = 0;
      let roll = 0;
      if (s.dead >= 0) { const u = ease(sat(s.dead / 0.5)); roll = u * 1.5; by = legH + 0.12 - u * (legH - 0.12); jaw = 0.4; }
      if (s.stagger) { pitch = -0.3; headP = -0.5; }
      B.body.position.set(0, by, zoff); B.body.rotation.x = pitch; B.body.rotation.z = roll;
      B.head.rotation.set(headP + Math.sin(t * 1.3) * 0.05, Math.sin(t * 0.8) * 0.15 * (s.aggro ? 0.2 : 1), 0);
      B.jaw.rotation.x = jaw;
      for (let i = 0; i < 3; i++) B['t' + i].rotation.set(i === 0 ? (hound ? -0.5 : 0.15) : 0.1, Math.sin(ph * 0.7 - i * 0.8) * (0.25 + mv * 0.2), 0);
      const sw = (0.25 + (run ? 0.55 : 0.3)) * mv, k = s.dead >= 0 ? 0 : 1;
      B.lFL.rotation.x = Math.sin(ph) * sw * k; B.lBR.rotation.x = Math.sin(ph + (run ? 0.6 : 0)) * sw * k;
      B.lFR.rotation.x = Math.sin(ph + (run ? 0.3 : Math.PI)) * sw * k; B.lBL.rotation.x = Math.sin(ph + (run ? 0.9 : Math.PI)) * sw * k;
      rig.update(dt);
    },
  };
}

export function makeCreature(archetype: string, look: string, rare: boolean): Creature | null {
  switch (archetype) {
    case 'crab': return LOOK_NEW ? crab(look, rare) : crabOld(look, rare);
    case 'blob': return LOOK_NEW ? blob(look, rare) : blobOld(look, rare);
    // (the Gale-Rider keeps its old body until the boss pass)
    case 'flyer': return LOOK_NEW && SCULPTED_FLYERS[look] ? flyer(look, rare) : flyerOld(look, rare);
    // (the two fish bosses keep their old bodies until the boss pass)
    case 'fish': return LOOK_NEW && SCULPTED_FISH[look] ? fish(look, rare) : fishOld(look, rare);
    case 'jelly': return LOOK_NEW ? jelly(look, rare) : jellyOld(look, rare);
    case 'plant': return LOOK_NEW && SCULPTED_PLANTS[look] ? plant(look, rare) : plantOld(look, rare);
    case 'beast': return LOOK_NEW && SCULPTED_BEASTS[look] ? beast(look, rare) : beastOld(look, rare);
    default: return null;
  }
}

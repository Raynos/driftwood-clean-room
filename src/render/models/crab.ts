// Crabs, sculpted: a domed shell with a scalloped rim hanging over a pale round body that carries the
// face, big eyes on stalks, two-part arms with a palm, a fixed finger and a moving one, three-part legs
// with pointed feet, and what each kind wears on its back. One skinned body with a far body and an ink
// line (creatureKit); the bake paints its creases and edges.
//
// Combat states come in through CreatureInput: `flip` (on its back, legs kicking), `ward` and `frenzy`
// (a rim of light), `sp` 'dazed' (wobbling, eyes rolling), 'tuck' (down behind its claws) and 'rout' (running
// with its claws thrown up, once its boss is down). Bosun Rustjaw has two moves of his own: the barnacle lob
// (`ranged`: the small claw tears a clump off his hull and throws it overarm) and the chain haul (`cast`: the
// great claw thrown out, shut on the chain and hauled back).

import * as THREE from 'three';
import { RigBuilder, type Rig } from '../rig';
import type { Creature, CreatureInput } from './creatures';
import { M, Sculpt, lerp, mix, sstep } from './sculpt';
import { ease, easeOut, frame, glowOf, hot, sat, sculptRig, toward, type Lod } from './creatureKit';
import { PAINT } from './creaturePaint';

type Deco = 'barnacles' | 'crystals' | 'cracks' | 'crown' | 'hull' | 'lures' | 'spots';
export interface CrabLook {
  shell: number; shell2: number; belly: number; claw: number; leg: number; eye?: number;
  clawL?: number; clawR?: number; legLen?: number; flat?: number; deco?: Deco; glow?: number;
  /** how far out to its sides it carries its claws at rest (rad): great claws held before the body hide it head-on */
  spread?: number;
  /** the face: a cheeky open smile, or a scowl with two fangs */
  mood?: 'cheeky' | 'grim';
  /** jagged spikes along the back */
  spikes?: number;
  /** how many lures (deco 'lures'), and a clutch of eggs under the shell */
  lures?: number; eggs?: boolean;
  /** leg thickness */
  thick?: number;
  /** eye stalk length and eyeball size (1 = the sand crab's) */
  stalk?: number; eyeR?: number;
  /** two tusks at the mouth's corners; a brass bell on a cord under it */
  tusks?: boolean; bell?: boolean;
  /** claw tips: pale (a soft crab), or the claw's own colour, lighter or darker by this much */
  tips?: number;
}
export const CRABS: Record<string, CrabLook> = {
  sand: { shell: 0xf08a50, shell2: 0xd96a3c, belly: 0xffe8c4, claw: 0xee6e5e, leg: 0xee8a5c, deco: 'spots', clawL: 1.32, clawR: 1.32, eyeR: 1.16, stalk: 1.05 },
  barnacle: { shell: 0x5f77a8, shell2: 0x455a88, belly: 0xb9c6e6, claw: 0x6f84c8, leg: 0x5a6c9c, clawL: 1.85, clawR: 1.85, spread: 0.75, deco: 'barnacles', mood: 'grim', thick: 1.25, stalk: 0.3, eyeR: 0.8, tips: 0.12 },
  glowback: { shell: 0x3a3a7a, shell2: 0x2a2a5c, belly: 0x6a6ab0, claw: 0x4a4a92, leg: 0x34346c, deco: 'crystals', glow: 0x5ff0ff, mood: 'grim', stalk: 0.55, eyeR: 0.85, tips: 0.3 },
  cinder: { shell: 0x3a2c30, shell2: 0x241a20, belly: 0x5a3a34, claw: 0x4a3034, leg: 0x2c2226, deco: 'cracks', glow: 0xff7a2a, mood: 'grim', clawL: 1.3, clawR: 1.3, stalk: 0.45, eyeR: 0.8, tips: -0.25 },
  stalker: { shell: 0x7a4a9a, shell2: 0x553078, belly: 0x9a7ac8, claw: 0x8a5ab0, leg: 0x64387e, legLen: 1.9, flat: 0.62, deco: 'lures', glow: 0xff5ad0, clawL: 0.8, clawR: 0.8, mood: 'grim', stalk: 0.12, eyeR: 0.85, tips: 0.45, thick: 0.85 },
  kingcrab: { shell: 0xe8483a, shell2: 0xb8322e, belly: 0xffd8a8, claw: 0xff6a4a, leg: 0xc23a30, clawR: 2.2, clawL: 0.9, deco: 'crown', mood: 'grim', stalk: 0.7, eyeR: 0.9 },
  rustjaw: { shell: 0xc8643a, shell2: 0x8a4228, belly: 0xe8b888, claw: 0x7a88a8, leg: 0xb8542e, clawR: 2.0, clawL: 1.3, deco: 'hull', mood: 'grim', thick: 1.2, stalk: 0.3, eyeR: 0.85, tips: 0.2, tusks: true, bell: true },
  cindermaw: { shell: 0x2c2024, shell2: 0x1a1216, belly: 0x6a2a20, claw: 0x3a2428, leg: 0x241a1e, clawR: 1.7, clawL: 1.7, deco: 'cracks', glow: 0xff5a1a, mood: 'grim', spikes: 7, thick: 1.2, stalk: 0.4, eyeR: 0.8, tips: -0.25 },
  mother: { shell: 0x5a2a8a, shell2: 0x3a1866, belly: 0x8a5ac0, claw: 0x7a3ab0, leg: 0x4a2078, legLen: 2.1, flat: 0.7, deco: 'lures', glow: 0xff60c0, clawL: 1.1, clawR: 1.1, mood: 'grim', lures: 7, eggs: true, stalk: 0.25, eyeR: 0.65, tips: 0.45, thick: 0.9 },
};
const RARE_SHELL = { shell: 0xffd24a, shell2: 0xe0a020, claw: 0xffe07a, leg: 0xd9a03a, belly: 0xfff4c8 };

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const cache = new Map<string, Rig>();
/** windup/strike/recover as one curve: 0 rest, -1 fully wound, +1 struck */
function drive(s: CreatureInput): number {
  if (!s.atk) return 0;
  if (s.atkPhase === 0) return -easeOut(s.atkU);
  if (s.atkPhase === 1) return -1 + 2 * ease(sat(s.atkU * 1.6));
  return 1 - ease(s.atkU);
}

export function crab(lookKey: string, rare: boolean): Creature {
  const L0 = CRABS[lookKey] ?? CRABS.sand;
  const L: CrabLook = rare ? { ...L0, ...RARE_SHELL, glow: L0.glow ?? 0xffe07a } : L0;
  const stalk = 0.3 * (L.stalk ?? 1), er = 0.115 * (L.eyeR ?? 1);
  const legLen = L.legLen ?? 1, flat = L.flat ?? 1, kL = L.clawL ?? 1, kR = L.clawR ?? 1, thick = (L.thick ?? 1) * (legLen > 1.5 ? 1.0 : 1.3);
  const mood = L.mood ?? 'cheeky';
  /** the body bone's height: the legs stand it this far off the ground */
  const by = 0.3 * legLen + 0.07;
  // the shell (half sizes and centre, from the body bone) and the pale body under it
  const RX = 0.5, RY = 0.3 * flat, RZ = 0.42, CY = 0.07, CZ = -0.02;
  const BX = 0.42, BY = 0.235, BZ = 0.36, BCY = -0.045, BCZ = 0.01;
  const shellH = (x: number, z: number): number => Math.pow(Math.sqrt(Math.max(0.02, 1 - (x / RX) ** 2 - ((z - CZ) / RZ) ** 2)), 0.86) * RY;
  const eyY = CY + shellH(0.13, 0.2), foreZ = 0.24, out = 0.25 * legLen;
  const legA = (i: number): number => (0.5 - i * 0.5) * 0.7;

  let rig = cache.get(`${lookKey}:${rare}`);
  if (rig) rig = rig.clone();
  else {
    const rb = new RigBuilder();
    rb.bone('root', null).bone('body', 'root', 0, by, 0).bone('eyes', 'body', 0, eyY, 0.2).bone('eyeL', 'eyes', 0.13, 0, 0).bone('eyeR', 'eyes', -0.13, 0, 0).bone('lure', 'body', 0, CY + RY * 0.8, 0.1);
    for (const s of [1, -1]) {
      const n = s > 0 ? 'L' : 'R', k = s > 0 ? kL : kR;
      rb.bone('claw' + n, 'body', 0.33 * s, -0.07, 0.2).bone('fore' + n, 'claw' + n, 0.13 * s, 0, foreZ).bone('pin' + n, 'fore' + n, 0, 0.07 * k, 0.19 * k);
      for (let i = 0; i < 3; i++) {
        const a = legA(i);
        rb.bone(`leg${n}${i}`, 'body', 0.3 * s, -0.13, 0.14 - i * 0.17).bone(`knee${n}${i}`, `leg${n}${i}`, Math.cos(a) * out * 0.95 * s, 0.13 * legLen, Math.sin(a) * out * 0.95);
      }
    }
    const make = (q: number, lod: Lod): THREE.BufferGeometry => {
      const S = new Sculpt(q), near = lod === 'near', hull = lod === 'hull', fine = near && q > 0.7;
      const B = (n: string): number => rb.boneIndex(n), BODY = B('body'), EYES = B('eyes');
      const shell1 = L.shell, shell2 = L.shell2, shellL = mix(shell1, 0xffffff, 0.3), shellD = mix(shell2, 0x2a1020, 0.4);
      const belly = L.belly, bellyD = mix(belly, shell2, 0.32);
      const glowHex = L.glow ?? 0xffffff, warm = L.deco === 'cracks', g = hot(glowHex, warm ? 0.45 : 1.1), gDim = warm ? mix(glowHex, shell2, 0.35) : hot(glowHex, 0.45), gHot = warm ? hot(mix(glowHex, 0xffd040, 0.35), 0.8) : hot(mix(glowHex, 0xffffff, 0.3), 1.5);
      const plates = false, molten = L.deco === 'cracks';
      /** a point on the shell over (x, z), `lift` off it, and the way the shell faces there */
      const shellPt = (x: number, z: number, lift = 0): { p: THREE.Vector3; n: THREE.Vector3 } => {
        const u = x / RX, w = (z - CZ) / RZ, h = Math.sqrt(Math.max(0.02, 1 - u * u - w * w));
        const n = V(u / RX, h / RY, w / RZ).normalize();
        return { p: V(x, by + CY + shellH(x, z), z).addScaledVector(n, lift), n };
      };
      const on = (x: number, z: number, lift = 0, spin = 0, lean?: THREE.Vector3): THREE.Matrix4 => { const sp = shellPt(x, z, lift); return frame(sp.p, lean ? sp.n.add(lean) : sp.n, spin); };

      // ---- the shell: a dome whose rim hangs down in scallops; flat and dark underneath
      S.ball([0, by + CY, CZ], [RX, RY, RZ], S.n(30, 14), S.n(14, 7), {
        skin: BODY, facet: plates,
        tex: L.deco === 'hull' ? (_p, u, v, o) => { o.set(u * 5, v * 2.5, PAINT.rust); } : undefined,
        shape: (d, p) => {
          const th = Math.atan2(d.x, d.z), rim = Math.exp(-(d.y * d.y) / 0.035), wave = Math.cos(th * 7);
          const k = 1 + rim * 0.03 * wave + 0.05 * Math.max(0, d.z) * (1 - Math.abs(d.y));
          p.x = d.x * RX * k; p.z = d.z * RZ * k;
          p.y = (d.y > 0 ? Math.pow(d.y, 0.86) * RY : d.y * 0.04) + rim * (-0.04 + 0.02 * wave);
        },
        col: (p) => {
          const y = p.y - by - CY;
          if (y < -0.04) return shellD;
          if (y < 0.006) return shell2;
          const t = sstep(0, RY, y);
          let c = mix(mix(shell2, shell1, sstep(0, 0.3, t)), shellL, sstep(0.55, 1, t) * 0.42);
          // basalt: each plate its own dark
          if (plates) { const h = Math.sin(p.x * 91.7 + p.z * 57.3 + p.y * 33.1) * 43758.5; c = mix(c, h - Math.floor(h) > 0.5 ? 0x000000 : 0x6a5058, 0.22); }
          return c;
        },
      });
      // ---- the body: pale, round, the face on its front; a flap under the tail for when it lies on its back
      S.ball([0, by + BCY, BCZ], [BX, BY, BZ], S.n(22, 10), S.n(11, 6), { skin: BODY, shape: (d, p) => { if (d.y < 0) p.y *= 0.82; }, col: (p) => (p.y - by - BCY < -0.09 ? bellyD : belly) });
      if (!hull) {
        S.rbox([0, by + BCY - 0.158, -0.1], [0.13, 0.022, 0.17], 3, S.n(8, 5), S.n(4, 3), { skin: BODY, col: (p) => (Math.abs(p.x) > 0.09 || Math.abs((p.z * 9) % 1) < 0.16 ? bellyD : mix(belly, shell1, 0.14)) });
        const front = (x: number, y: number): number => BCZ + BZ * Math.sqrt(Math.max(0, 1 - (x / BX) ** 2 - ((y - BCY) / BY) ** 2));
        const mz = (x: number, y: number, o = 0.005): THREE.Vector3 => V(x, by + y, front(x, y) + o);
        const ink = mix(shell2, 0x2a0c10, 0.6);
        if (mood === 'cheeky') {
          // a smile with its corners turned up, open: a dark half moon and a tongue
          S.tube([mz(-0.14, -0.04), mz(-0.08, -0.082), mz(0, -0.096), mz(0.08, -0.082), mz(0.14, -0.04)], () => 0.0085, 4, S.n(10, 4), { col: ink, skin: BODY });
          S.ball([0, by - 0.112, front(0, -0.112) - 0.003], [0.066, 0.036, 0.014], S.n(10, 6), S.n(5, 3), { skin: BODY, col: 0x7a2230, shape: (_d, p) => { p.y = Math.min(p.y, 0.014); } });
          S.ball([0, by - 0.131, front(0, -0.131) + 0.005], [0.038, 0.016, 0.01], 6, 3, { skin: BODY, col: 0xf0909a });
        } else {
          // a scowl, and two fangs under it
          S.tube([mz(-0.13, -0.125), mz(-0.065, -0.092), mz(0, -0.082), mz(0.065, -0.092), mz(0.13, -0.125)], () => 0.009, 4, S.n(10, 4), { col: ink, skin: BODY });
          for (const s of [1, -1]) S.ball([0.055 * s, by - 0.118, front(0.055, -0.118) + 0.006], [0.015, 0.03, 0.012], 5, 3, { col: 0xfff4e0, skin: BODY, shape: (d, p) => { if (d.y < 0) p.x *= 1 + d.y * 0.8; } });
        }
      }

      if (L.tusks && !hull) {
        const fr = (x: number, y: number): number => BCZ + BZ * Math.sqrt(Math.max(0, 1 - (x / BX) ** 2 - ((y - BCY) / BY) ** 2));
        for (const s of [1, -1]) S.tube([V(0.16 * s, by - 0.13, fr(0.16, -0.13) - 0.015), V(0.235 * s, by - 0.12, fr(0.16, -0.13) + 0.07), V(0.27 * s, by - 0.03, fr(0.16, -0.13) + 0.13), V(0.25 * s, by + 0.05, fr(0.16, -0.13) + 0.15)], (t) => 0.046 * Math.pow(1 - t, 0.75) + 0.002, S.n(7, 5), S.n(6, 3), { col: (_p, _u, v) => (v < 0.25 ? 0xd8b890 : 0xfff2d8), skin: BODY });
      }
      if (L.bell && !hull) {
        const fr = (x: number, y: number): number => BCZ + BZ * Math.sqrt(Math.max(0, 1 - (x / BX) ** 2 - ((y - BCY) / BY) ** 2));
        // a bosun's brass bell on a cord
        S.tube([V(-0.24, by - 0.1, fr(0.24, -0.1) + 0.004), V(-0.12, by - 0.18, fr(0.12, -0.18) + 0.006), V(0, by - 0.205, fr(0, -0.205) + 0.008), V(0.12, by - 0.18, fr(0.12, -0.18) + 0.006), V(0.24, by - 0.1, fr(0.24, -0.1) + 0.004)], () => 0.009, 4, S.n(10, 5), { col: 0xc8a870, skin: BODY });
        const bm = M(0, by - 0.205, fr(0, -0.205) + 0.03);
        S.loft([{ y: 0.004, rx: 0.01 }, { y: -0.008, rx: 0.026 }, { y: -0.05, rx: 0.036 }, { y: -0.078, rx: 0.052 }, { y: -0.086, rx: 0.056 }, { y: -0.08, rx: 0.04 }], S.n(10, 6), { exact: true, skin: BODY, col: (_p, _u, v) => (v > 0.9 ? 0x7a5210 : v > 0.72 ? 0xfff0a8 : v < 0.2 ? 0xb07a1c : 0xe2aa38), m: bm });
        S.ball([0, -0.09, 0], 0.016, 5, 3, { col: 0x8a5a14, skin: BODY, m: bm });
      }

      // ---- eyes: a stalk each, a big ball, iris, pupil and two lights; a heavy lid on a grim one
      // (a lure crab's eyes are white with a dark iris and a round pupil: lit pink like its lures, nobody could tell which pair looked back)
      const lured = L.deco === 'lures';
      const eyeWhite = lured ? 0xfff6fa : L.glow !== undefined ? mix(glowHex, 0xffffff, 0.75) : 0xfff6e4, eyeShade = mix(eyeWhite, shell1, 0.3);
      const iris = L.eye ?? (lured ? mix(glowHex, 0x4a0a50, 0.55) : L.glow !== undefined ? g : mix(shell2, 0x5a2a10, 0.6));
      for (const s of [1, -1]) {
        const eb = B(s > 0 ? 'eyeL' : 'eyeR'), b0 = V(0.13 * s, by + eyY - 0.03, 0.2), c = V(0.15 * s, by + eyY + stalk - 0.03 + er * 0.6, 0.25);
        S.tube([b0, V(0.136 * s, by + eyY + stalk * 0.35, 0.215), c], (t) => lerp(0.04, 0.032, t), S.n(7, 5), S.n(4, 2), { col: (p) => (p.y > c.y - er * 1.4 ? mix(shell1, shellL, 0.5) : shell1), skin: (p, o) => { o.a = eb; o.b = EYES; o.w = sstep(b0.y, b0.y + 0.1, p.y); } });
        S.ball([c.x, c.y, c.z], er, S.n(16, 8), S.n(10, 5), { col: (p) => (p.y < c.y - er * 0.5 ? eyeShade : eyeWhite), skin: eb });
        if (!hull) {
          S.ball([c.x - 0.012 * s, c.y - 0.004, c.z + er * 0.62], [er * 0.68, er * 0.72, er * 0.42], S.n(10, 6), S.n(5, 3), { col: iris, skin: eb });
          if (L.glow !== undefined && !lured) S.ball([c.x - 0.014 * s, c.y - 0.004, c.z + er * 0.84], [er * 0.14, er * 0.5, er * 0.24], 6, 3, { col: 0x140a14, skin: eb });
          else S.ball([c.x - 0.014 * s, c.y - 0.004, c.z + er * 0.8], [er * 0.44, er * 0.5, er * 0.28], S.n(10, 6), S.n(5, 3), { col: 0x1a0c10, skin: eb });
          if (near) {
            S.ball([c.x - 0.014 * s + er * 0.27, c.y + er * 0.3, c.z + er * 0.99], er * 0.16, 6, 3, { col: hot(0xffffff, 0.15), skin: eb });
            S.ball([c.x - 0.014 * s - er * 0.2, c.y - er * 0.27, c.z + er * 1.03], er * 0.075, 5, 3, { col: hot(0xffffff, 0.15), skin: eb });
          }
        }
        if (mood === 'grim') S.ball([c.x, c.y + er * 0.06, c.z], er * 1.09, S.n(12, 7), S.n(4, 3), { v0: 0, v1: 0.36, col: (p) => (p.y < c.y + er * 0.7 ? shellD : shell2), skin: eb, m: M(c.x, c.y, c.z, 0.3, 0, 0.45 * s).multiply(M(-c.x, -c.y, -c.z)) });
      }

      // ---- arms and claws
      for (const s of [1, -1]) {
        const n = s > 0 ? 'L' : 'R', k = s > 0 ? kL : kR, kk = Math.sqrt(k);
        const CB = B('claw' + n), FB = B('fore' + n), PB = B('pin' + n);
        const Sh = rb.rest('claw' + n), E = rb.rest('fore' + n), Pn = rb.rest('pin' + n);
        const iron = L.deco === 'hull' && s < 0;
        const claw = L.claw, clawD = mix(claw, shell2, 0.5), clawTip = L.tips === undefined ? mix(claw, 0xfff0e8, 0.62) : L.tips < 0 ? mix(claw, 0x000000, -L.tips) : mix(claw, 0xffffff, L.tips), arm = L.leg, armD = mix(arm, shell2, 0.5), armL = mix(arm, 0xffffff, 0.22);
        const sw = (t: number): number => 1 + 0.28 * Math.sin(t * Math.PI);
        S.ball([Sh.x, Sh.y, Sh.z], 0.075 * kk, S.n(7, 5), S.n(4, 3), { col: armD, skin: CB });
        S.tube([Sh, V((Sh.x + E.x) / 2, Sh.y + 0.02, (Sh.z + E.z) / 2), E], (t) => [0.06 * kk * sw(t), 0.054 * kk * sw(t)], S.n(8, 5), S.n(5, 3), { col: (_p, _u, v) => (v > 0.84 ? armD : arm), skin: CB });
        S.ball([E.x, E.y, E.z], 0.078 * kk, S.n(7, 5), S.n(4, 3), { col: armL, skin: FB });
        // the palm: deep at the back, drawn down toward the fixed finger
        const pc = V(E.x, E.y + 0.02 * k, E.z + 0.17 * k);
        S.ball([pc.x, pc.y, pc.z], [(k > 1.4 ? 0.145 : 0.125) * k, 0.15 * k, 0.2 * k], S.n(14, 8), S.n(10, 5), {
          skin: FB, tex: iron ? (_p, u, v, o) => { o.set(u * 4, v * 2, PAINT.rust); } : undefined, shape: (d, p) => { p.y *= 1 + 0.18 * d.y * (d.z < 0 ? 1 : 0.4); if (d.z > 0.2) p.y -= 0.03 * k * d.z; },
          col: (p) => { const y = (p.y - pc.y) / (0.15 * k); return y < -0.45 ? clawD : y > 0.5 ? mix(claw, 0xffffff, 0.24) : claw; },
        });
        if (molten && !hull) for (const sx of [1, -1]) S.tube([V(pc.x + sx * 0.128 * k, pc.y + 0.1 * k, pc.z - 0.08 * k), V(pc.x + sx * 0.15 * k, pc.y + 0.02 * k, pc.z - 0.01 * k), V(pc.x + sx * 0.135 * k, pc.y - 0.02 * k, pc.z + 0.08 * k), V(pc.x + sx * 0.1 * k, pc.y - 0.09 * k, pc.z + 0.14 * k)], (t) => 0.012 * k * Math.sin(t * Math.PI) + 0.002, 4, S.n(8, 4), { col: g, skin: FB });
        const tap = (t: number, p = 0.72): number => Math.pow(Math.max(0, 1 - t), p);
        S.tube([V(E.x, E.y - 0.07 * k, E.z + 0.3 * k), V(E.x, E.y - 0.095 * k, E.z + 0.44 * k), V(E.x, E.y + (iron ? 0.04 : 0) * k, E.z + 0.58 * k)], (t) => [0.078 * k * tap(t) + 0.002, 0.066 * k * tap(t) + 0.002], S.n(8, 5), S.n(6, 3), { col: (_p, _u, v) => (v > 0.34 ? clawTip : claw), skin: FB });
        // the moving finger, hooked down to meet it
        S.ball([Pn.x, Pn.y, Pn.z], 0.062 * k, S.n(7, 5), 4, { col: clawD, skin: PB });
        S.tube(iron ? [Pn.clone(), V(Pn.x, Pn.y + 0.1 * k, Pn.z + 0.14 * k), V(Pn.x, Pn.y + 0.09 * k, Pn.z + 0.31 * k), V(Pn.x, Pn.y - 0.03 * k, Pn.z + 0.42 * k), V(Pn.x, Pn.y - 0.1 * k, Pn.z + 0.4 * k)] : [Pn.clone(), V(Pn.x, Pn.y + 0.075 * k, Pn.z + 0.15 * k), V(Pn.x, Pn.y + 0.05 * k, Pn.z + 0.3 * k), V(Pn.x, Pn.y - 0.06 * k, Pn.z + 0.4 * k)], (t) => { const a = t < 0.15 ? lerp(0.6, 1, t / 0.15) : tap((t - 0.15) / 0.85, 0.75); return [0.082 * k * a + 0.002, 0.07 * k * a + 0.002]; }, S.n(8, 5), S.n(7, 4), { col: (_p, _u, v) => (v > 0.4 ? clawTip : claw), skin: PB });
        if (fine) {
          // knuckles along the top of the palm
          for (let i = 0; i < 2; i++) S.ball([pc.x, pc.y + 0.15 * k, pc.z - 0.09 * k + i * 0.1 * k], [0.03 * k, 0.045 * k, 0.034 * k], 6, 3, { col: molten ? g : clawTip, skin: FB, shape: (d, p) => { if (d.y > 0) { p.x *= 1 - d.y * 0.6; p.z *= 1 - d.y * 0.6; } } });
        }
        if (iron && !hull) {
          // an iron claw: two plate seams round the palm and a cuff at the wrist, each with its row of rivets; a chain round the arm
          const steel = 0x525c70, rivet = 0xd0d8e4;
          for (const [dz, r] of [[-0.07, 0.99], [0.075, 0.9]] as const) {
            const rm = M(pc.x, pc.y + 0.012 * k, pc.z + dz * k, Math.PI / 2, 0, 0), rx = 0.146 * k * r, ry = 0.156 * k * r;
            S.torus([rx, ry], [0.011 * k, 0.016 * k], S.n(16, 10), 4, { col: steel, skin: FB, m: rm });
            if (fine) for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; S.ball([Math.sin(a) * (rx + 0.008 * k), 0, Math.cos(a) * (ry + 0.008 * k)], 0.017 * k, 5, 3, { col: rivet, skin: FB, m: rm }); }
          }
          S.torus(0.092 * kk, [0.02, 0.03], S.n(10, 6), 4, { col: steel, skin: FB, m: M(E.x, E.y, E.z + 0.03 * k, Math.PI / 2, 0, 0) });
          const dir = E.clone().sub(Sh).normalize();
          for (let i = 0; i < 6; i++) S.torus([0.08 * kk, 0.086 * kk], [0.017, 0.022], S.n(9, 6), 4, { col: i % 2 ? 0x3a4250 : 0x66707e, skin: CB, tex: (_p, u, v, o) => { o.set(u * 3, v, PAINT.rust); }, m: frame(Sh.clone().lerp(E, 0.14 + i * 0.145), dir.clone().add(V(0, i % 2 ? 0.55 : -0.55, i % 2 ? 0.2 : -0.2))) });
          // and three links of it hanging
          if (fine) for (let i = 0; i < 3; i++) S.torus([0.03, 0.04], [0.011, 0.011], 7, 4, { col: i % 2 ? 0x66707e : 0x3a4250, skin: CB, m: M((Sh.x + E.x) / 2, Sh.y - 0.1 * kk - i * 0.055, (Sh.z + E.z) / 2, Math.PI / 2, i % 2 ? Math.PI / 2 : 0, 0) });
        }

        // ---- legs: thigh, shin and a pointed foot, a pale joint between each
        for (let i = 0; i < 3; i++) {
          const LB = B(`leg${n}${i}`), KB = B(`knee${n}${i}`), H = rb.rest(`leg${n}${i}`), K1 = rb.rest(`knee${n}${i}`), a = legA(i);
          const dx = Math.cos(a) * s, dz = Math.sin(a);
          const K2 = V(H.x + dx * out * 1.62, H.y * 0.52, H.z + dz * out * 1.62), tip = V(H.x + dx * out * 1.92, 0, H.z + dz * out * 1.92);
          const leg = L.leg, legD = mix(leg, shell2, 0.45), legL = mix(leg, 0xffffff, 0.25), tipD = mix(shell2, 0x3a1410, 0.55), side = V(-dz, 0, dx), th = thick;
          if (!hull) S.ball([H.x, H.y, H.z], 0.062 * th, S.n(7, 5), 3, { col: legD, skin: LB });
          S.tube([H, H.clone().lerp(K1, 0.5).add(V(0, 0.015, 0)), K1], (t) => [0.055 * th * sw(t), 0.045 * th * sw(t)], S.n(7, 4), S.n(4, 2), { col: leg, skin: LB, side });
          S.ball([K1.x, K1.y, K1.z], 0.05 * th, S.n(7, 5), S.n(4, 3), { col: molten ? g : legL, skin: KB });
          S.tube([K1, K1.clone().lerp(K2, 0.5).add(V(dx * 0.02, 0.01, dz * 0.02)), K2], (t) => [lerp(0.05, 0.038, t) * th * sw(t), lerp(0.042, 0.032, t) * th * sw(t)], S.n(7, 4), S.n(4, 2), { col: (_p, _u, v) => (v > 0.7 ? legD : leg), skin: KB, side });
          if (!hull) S.ball([K2.x, K2.y, K2.z], 0.039 * th, S.n(6, 4), 3, { col: legL, skin: KB });
          S.tube([K2, K2.clone().lerp(tip, 0.55).add(V(dx * 0.025, 0, dz * 0.025)), tip], (t) => 0.036 * th * tap(t, 0.8) + 0.003, S.n(6, 4), S.n(4, 2), { col: (_p, _u, v) => (v > 0.4 ? tipD : legD), skin: KB });
        }
      }

      // ---- what it wears on its back
      /** a low disc lying on the shell */
      const lens = (x: number, z: number, r: number, col: number | THREE.Color): void => { S.ball([0, 0, 0], [r, 0.016, r * 0.84], S.n(9, 6), 3, { col, skin: BODY, v1: 0.6, m: on(x, z, -0.005) }); };
      /** a barnacle: a ringed cone with a dark mouth */
      const barnAt = (m: THREE.Matrix4, r: number): void => { S.loft([{ y: 0, rx: r }, { y: r * 0.7, rx: r * 0.8 }, { y: r * 1.05, rx: r * 0.5 }, { y: r * 0.8, rx: r * 0.3 }, { y: r * 0.5, rx: 0.004 }], S.n(8, 5), { exact: true, skin: BODY, col: (_p, _u, v) => (v > 0.7 ? 0x4a4450 : v > 0.42 ? 0xf6f8fc : 0xcfd6e2), m }); };
      const barnacle = (x: number, z: number, r: number): void => barnAt(on(x, z, -0.008, x * 9), r);
      /** a line of light (or of ink) drawn on the shell */
      const seam = (pts: [number, number][], r: number, col: number | THREE.Color): void => { S.tube(pts.map(([x, z]) => shellPt(x, z, 0.001).p), (t) => [r * 1.7 * (0.4 + 0.6 * Math.sin(t * Math.PI)), r], 4, S.n(pts.length * 3, pts.length), { col, skin: BODY }); };
      if (L.deco === 'spots') {
        const pale = mix(belly, shell1, 0.12);
        for (const [x, z, r] of [[0, -0.02, 0.115], [0.21, 0.09, 0.06], [-0.2, 0.1, 0.065], [0.17, -0.2, 0.07], [-0.18, -0.19, 0.06], [0.02, 0.22, 0.05], [0.33, -0.06, 0.045], [-0.33, -0.05, 0.045]] as const) if (near || r > 0.06) lens(x, z, r, pale);
      }
      if (L.deco === 'barnacles') {
        for (const [x, z, r] of [[0.05, -0.05, 0.1], [-0.17, 0.05, 0.075], [0.22, 0.1, 0.07], [-0.08, -0.24, 0.08], [0.2, -0.2, 0.06], [-0.3, -0.12, 0.055], [0.33, -0.04, 0.05], [-0.02, 0.2, 0.05]] as const) if (near || r > 0.06) barnacle(x, z, r);
        // a tuft of weed caught behind them
        if (!hull) for (let i = 0; i < 3; i++) { const b = shellPt(-0.2 + i * 0.05, -0.27, 0).p; S.tube([b, b.clone().add(V(-0.03 + i * 0.03, 0.12, -0.05)), b.clone().add(V(-0.08 + i * 0.08, 0.2 + i * 0.03, -0.14))], (t) => [0.028 * (1 - t * 0.8), 0.006], 4, S.n(5, 3), { col: i === 1 ? 0x5ab06a : 0x3a8a56, skin: BODY }); }
      }
      if (L.deco === 'crystals') {
        const crystal = (x: number, z: number, h: number, r: number, lean: THREE.Vector3): void => {
          S.loft([{ y: 0, rx: r * 0.8 }, { y: h * 0.55, rx: r }, { y: h * 0.82, rx: r * 0.72 }, { y: h, rx: 0.003 }], 6, { exact: true, facet: true, skin: BODY, col: (_p, u, v) => (v < 0.25 ? mix(shell2, glowHex, 0.45) : Math.floor(u * 6) % 2 ? gHot : g), m: on(x, z, -0.012, x * 5, lean) });
        };
        crystal(0, -0.04, 0.36, 0.07, V(0, 0, -0.1)); crystal(0.14, 0.02, 0.24, 0.055, V(0.5, 0, 0.1)); crystal(-0.15, 0.0, 0.26, 0.055, V(-0.5, 0, 0.05));
        crystal(0.07, -0.18, 0.22, 0.05, V(0.25, 0, -0.5)); crystal(-0.09, -0.17, 0.2, 0.05, V(-0.3, 0, -0.5));
        if (near) { crystal(0.25, -0.1, 0.13, 0.04, V(0.7, 0, -0.2)); crystal(-0.26, -0.1, 0.14, 0.04, V(-0.7, 0, -0.2)); crystal(0.02, 0.12, 0.13, 0.04, V(0, 0, 0.6)); }
        if (!hull) { seam([[-0.42, 0.08], [-0.27, 0.16], [-0.12, 0.13], [0, 0.2], [0.12, 0.13], [0.27, 0.16], [0.42, 0.08]], 0.007, gDim); seam([[-0.4, -0.16], [-0.24, -0.26], [0, -0.31], [0.24, -0.26], [0.4, -0.16]], 0.007, gDim); }
      }
      if (L.deco === 'cracks') {
        if (!hull) {
          seam([[-0.4, 0.1], [-0.26, 0.04], [-0.12, 0.1], [0.02, 0.02], [0.16, 0.1], [0.28, 0.02], [0.41, 0.09]], 0.011, g);
          seam([[-0.12, 0.1], [-0.17, -0.08], [-0.08, -0.2], [-0.13, -0.33]], 0.01, g); seam([[0.16, 0.1], [0.2, -0.1], [0.1, -0.22], [0.15, -0.34]], 0.01, g);
          seam([[0.02, 0.02], [-0.01, -0.14], [0.03, -0.26]], 0.009, gHot); seam([[0.02, 0.02], [0.05, 0.2], [0, 0.33]], 0.009, g);
          if (near) { seam([[-0.26, 0.04], [-0.33, -0.12], [-0.28, -0.24]], 0.008, gDim); seam([[0.28, 0.02], [0.34, -0.13], [0.3, -0.25]], 0.008, gDim); }
        }
        const ns = L.spikes ?? 0;
        // jagged obsidian along the back, lit from its roots
        for (let i = 0; i < ns; i++) { const a = Math.PI * (0.62 + (0.76 * i) / Math.max(1, ns - 1)), x = Math.sin(a) * 0.33, z = Math.cos(a) * 0.24 - 0.04, h = 0.2 + 0.12 * Math.sin((i / Math.max(1, ns - 1)) * Math.PI) + (i % 2) * 0.04; S.loft([{ y: 0, rx: 0.07 }, { y: h * 0.5, rx: 0.05 }, { y: h, rx: 0.003 }], 5, { exact: true, facet: true, skin: BODY, col: (_p, _u, v) => (v < 0.3 ? g : v < 0.5 ? mix(shell1, glowHex, 0.4) : shellD), m: on(x, z, -0.01, i, V(x * 1.2, 0, -0.5)) }); }
      }
      if (L.deco === 'crown') {
        const gold = 0xffd24a, goldL = 0xfff0a8, goldD = 0xc8901c, fm = on(0, -0.03, -0.006);
        S.loft([{ y: 0, rx: 0.14 }, { y: 0.014, rx: 0.15 }, { y: 0.028, rx: 0.14 }, { y: 0.075, rx: 0.132 }, { y: 0.085, rx: 0.14 }], S.n(16, 8), { exact: true, skin: BODY, col: (_p, _u, v) => (v < 0.3 || v > 0.9 ? goldL : gold), m: fm });
        S.loft([{ y: 0.085, rx: 0.128 }, { y: 0.0, rx: 0.12 }], S.n(16, 8), { exact: true, skin: BODY, col: goldD, m: fm });
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU, pm = fm.clone().multiply(M(Math.sin(a) * 0.132, 0.078, Math.cos(a) * 0.132, 0, a, 0));
          S.loft([{ y: 0, rx: 0.045, rz: 0.014 }, { y: 0.06, rx: 0.03, rz: 0.012 }, { y: 0.115, rx: 0.004 }], 4, { exact: true, facet: true, skin: BODY, col: (_p, _u, v) => (v > 0.6 ? goldL : gold), m: pm });
          if (near) S.ball([0, 0.128, 0], 0.02, 6, 4, { col: goldL, skin: BODY, m: pm });
        }
        if (!hull) for (let i = 0; i < 5; i++) { const a = ((i + 0.5) / 5) * TAU; S.ball([Math.sin(a) * 0.142, 0.048, Math.cos(a) * 0.142], [0.02, 0.024, 0.014], 6, 3, { col: i % 2 ? hot(0xff3a4a, 0.3) : hot(0x4ad0ff, 0.3), skin: BODY, m: fm }); }
        // old scars
        if (near) { seam([[0.2, 0.16], [0.27, 0.06], [0.3, -0.06]], 0.006, shellD); seam([[-0.3, 0.1], [-0.22, -0.02]], 0.006, shellD); }
      }
      if (L.deco === 'hull') {
        // the wreck he wears: a tub of the Marigold's staves wider than he is, two riveted iron bands round it,
        // its front broken low so he can see out, a stub of mast with rope, barnacles in clusters
        const woods = [0x7a5a40, 0x8a6a48, 0x6a4c34, 0x84633f, 0x70523a], N = 18, y0 = by + CY + RY * 0.42, H = 0.46, hz = -0.15;
        const ring = (a: number, f: number, off = 0): THREE.Vector3 => { const sx = Math.sin(a), cz2 = Math.cos(a), bulge = Math.sin(f * Math.PI) * 0.035 + off; return V(sx * (lerp(0.47, 0.65, f) + bulge), y0 + f * H, hz + cz2 * ((cz2 >= 0 ? lerp(0.25, 0.31, f) : lerp(0.4, 0.53, f)) + bulge)); };
        const tall = (i: number): number => { const a = (i / N) * TAU, front = Math.cos(a) > 0.55; const h = Math.sin(i * 12.9898) * 43758.5453, r = h - Math.floor(h); return front ? 0.34 + r * 0.12 : i === 11 || i === 12 ? 0.42 + r * 0.1 : 0.84 + r * 0.3; };
        // the phone's ink line takes the tub as one wall, open at the front
        const thin = hull && q < 0.5;
        if (thin) S.loft([{ y: y0, rx: 0.47, rz: 0.25, rb: 0.4, cz: hz }, { y: y0 + H * 0.5, rx: 0.6, rz: 0.31, rb: 0.5, cz: hz }, { y: y0 + H * 0.92, rx: 0.64, rz: 0.31, rb: 0.52, cz: hz }], S.n(22, 10), { exact: true, arc: [0.17, 0.83], col: woods[0], skin: BODY });
        else for (let i = 0; i < N; i++) {
          const a = (i / N) * TAU, f1 = tall(i), w = 0.108 + (i % 3) * 0.006;
          S.tube([ring(a, 0), ring(a, f1 * 0.5), ring(a, f1)], (t) => (t > 0.95 ? [w * 0.55, 0.006] : [w, 0.019]), 4, S.n(7, 4), { facet: true, skin: BODY, side: V(Math.cos(a), 0, -Math.sin(a)), col: (_p, _u, v) => (v > 0.86 ? mix(woods[i % 5], 0xd8c098, 0.45) : v < 0.1 ? mix(woods[i % 5], 0x2a1a10, 0.4) : woods[i % 5]), tex: (_p, u, v, o) => { o.set(v * 1.6 + i * 0.37, u * 2 + i * 0.21, PAINT.wood); } });
        }
        // the deck inside, in shadow
        S.ball([0, y0 + 0.07, hz - 0.04], [0.5, 0.03, 0.37], S.n(12, 8), 3, { col: 0x3a2a20, skin: BODY, v1: 0.5 });
        if (!thin) for (const [f, a0, a1] of [[0.22, 0, TAU], [0.7, 1.05, TAU - 1.05]] as const) {
          const pts: THREE.Vector3[] = [], n = 26;
          for (let i = 0; i <= n; i++) pts.push(ring(lerp(a0, a1, i / n), f, 0.024));
          S.tube(pts, () => [0.03, 0.009], 4, S.n(40, 20), { col: 0x4a5464, skin: BODY, side: V(0, 1, 0), tex: (_p, u, v, o) => { o.set(v * 9, u * 2, PAINT.rust); } });
          if (fine) for (let i = 0; i < N; i++) { const a = ((i + 0.5) / N) * TAU; if (a > a0 && a < a1) { const q = ring(a, f, 0.036); S.ball([q.x, q.y, q.z], 0.016, 5, 3, { col: 0xd0d8e4, skin: BODY }); } }
        }
        const mm = M(0.03, y0 + 0.04, hz - 0.02, -0.12, 0, 0.06);
        S.loft([{ y: 0, rx: 0.075 }, { y: 0.5, rx: 0.062 }, { y: 0.58, rx: 0.05 }, { y: 0.53, rx: 0.014 }], S.n(9, 6), { exact: true, skin: BODY, wave: (u, v) => (v > 0.6 ? 1 + 0.28 * Math.sin(u * TAU * 3) : 1), col: (_p, _u, v) => (v > 0.7 ? 0xc0a070 : 0x6a4a30), tex: (_p, u, v, o) => { o.set(v * 2, u * 3, PAINT.wood); }, m: mm });
        for (let i = 0; i < 3; i++) S.torus(0.078, [0.017, 0.019], S.n(10, 6), 4, { col: i % 2 ? 0xc4aa78 : 0xdcc494, skin: BODY, m: mm.clone().multiply(M(0, 0.3 + i * 0.034, 0, 0.1 * (i - 1), 0, 0)) });
        if (!hull) for (const [i, f] of [[4, 0.45], [5, 0.3], [14, 0.5], [9, 0.55]] as const) {
          const a = ((i + 0.3) / N) * TAU, c0 = ring(a, f, 0.012), nrm = V(Math.sin(a), 0.15, Math.cos(a)), tng = V(Math.cos(a), 0, -Math.sin(a));
          for (const [dt, dy, r] of [[0, 0, 0.05], [0.075, 0.03, 0.04], [-0.06, 0.045, 0.036], [0.01, 0.085, 0.032], [0.07, -0.05, 0.03]] as const) if (fine || r > 0.045) barnAt(frame(c0.clone().addScaledVector(tng, dt).add(V(0, dy, 0)), nrm, i + dt * 40), r);
        }
      }
      if (L.deco === 'lures') {
        const nl = L.lures ?? 4, LU = B('lure');
        for (let i = 0; i < nl; i++) {
          // (the lures arc up and out over the shell, the outer pair longest: well clear of the eyes below them)
          const f = nl > 1 ? i / (nl - 1) - 0.5 : 0, x = Math.sign(f) * (Math.abs(f) * 0.6 + (f ? 0.1 : 0)), b = shellPt(x, 0.1 - Math.abs(f) * 0.16, -0.01).p, top = by + CY + RY, rise = 0.3 + Math.abs(f) * 0.5 + (i % 2) * 0.05;
          const end = V(x * 1.5, top + rise * 0.85, 0.3 - Math.abs(f) * 0.1);
          S.tube([b, V(x * 1.1, top + rise * 0.7, 0.14), V(x * 1.35, top + rise, 0.34), end], (t) => lerp(0.02, 0.009, t), S.n(5, 4), S.n(8, 4), { col: (_p, _u, v) => (v > 0.8 ? gDim : shell2), skin: (p, o) => { o.a = LU; o.b = BODY; o.w = sstep(b.y, b.y + 0.3, p.y) * 0.9; } });
          S.ball([end.x, end.y - 0.03, end.z], [0.042, 0.05, 0.042], S.n(8, 5), S.n(5, 3), { col: (p) => (p.y > end.y - 0.015 ? gHot : g), skin: (_p, o) => { o.a = LU; o.b = BODY; o.w = 0.9; } });
        }
        if (L.eggs && !hull) for (let i = 0; i < 9; i++) { const a = Math.PI + (i - 4) * 0.2; S.ball([Math.sin(a) * 0.34, by - 0.04 - (i % 2) * 0.05, Math.cos(a) * 0.3 - 0.03], 0.05 - (i % 3) * 0.006, 6, 4, { col: i % 2 ? hot(0xffd0e8, 0.35) : hot(glowHex, 0.4), skin: BODY }); }
      }
      return S.build();
    };
    const big = Math.max(1, kL, kR, legLen);
    const built = sculptRig(rb, make, { bounds: new THREE.Sphere(V(0, by, 0.1), 1.35 * big), reach: 0.22, phoneQ: 0.45, farQ: 0.3 });
    cache.set(`${lookKey}:${rare}`, built);
    rig = built.clone();
  }

  const Bn = rig.bones, glow = glowOf(rig), drop = (by - 0.24) * 0.8;
  let ph = 0, flipK = 0, dazeK = 0, tuckK = 0, routK = 0;
  const wreck = L.deco === 'hull';
  return {
    rig, root: rig.root, height: by + CY + RY + 0.42,
    update(dt, s) {
      const d = drive(s), alive = s.dead < 0, frenzy = !!s.frenzy && alive;
      ph += dt * (4 + s.speed * 3.2) * (frenzy ? 1.4 : 1);
      const mv = sat(s.speed / 1.5), t = s.time;
      flipK = toward(flipK, s.flip && alive ? 1 : 0, 4.5, dt);
      dazeK = toward(dazeK, (s.sp === 'dazed' || s.stagger) && alive && !s.flip ? 1 : 0, 5, dt);
      tuckK = toward(tuckK, (s.sp === 'tuck' || s.sp === 'shut') && alive ? 1 : 0, 5, dt);
      let y = by + Math.sin(t * 2.2) * 0.012 + Math.abs(Math.sin(ph)) * 0.03 * mv, pitch = 0, roll = Math.sin(ph) * 0.05 * mv, yaw = 0;
      routK = toward(routK, s.sp === 'rout' && alive ? 1 : 0, 6, dt);
      let cL = s.aggro ? 0.55 : 0.2, cR = cL, oL = 0.25 + Math.sin(t * 3) * 0.1, oR = 0.25 + Math.cos(t * 2.6) * 0.1, fL = 0, fR = 0, inL = 0.25, inR = 0.25, xL = 0, xR = 0;
      if (s.atk) {
        const w = Math.max(0, -d), st = Math.max(0, d);
        if (s.atk === 'heavy' || s.atk === 'slam' || s.atk === 'special1') { cL = cR = 0.55 + w * 1.3 - st * 0.9; pitch = -w * 0.35 + st * 0.3; y += w * 0.14 - st * 0.1; oL = oR = 0.6 * w; }
        else if (s.atk === 'spin' || s.atk === 'special2') { yaw = (s.atkPhase === 1 ? ease(s.atkU) : s.atkPhase === 2 ? 1 : 0) * TAU; cL = cR = 0.3; inL = inR = -0.9; oL = oR = 0.7; y -= 0.05; }
        else if (s.atk === 'charge' || s.atk === 'lunge') { pitch = 0.18; y -= 0.06 * w; fL = fR = 0.5 * st - 0.3 * w; cL = cR = 0.3; oL = oR = 0.8 * w; }
        else if (wreck && s.atk === 'ranged') {
          // Rustjaw's barnacle lob: the small claw reaches up and back over his hull, shuts on a clump and throws it overarm, the arm ending out
          // ahead and low, its open pincer clear of the ground; the great claw is held across his front, out of the way
          const grip = sstep(0.45, 0.8, w);
          cL = 0.4 + w * 1.9 - st * 0.25; inL = 0.25 + w * 0.5 - st * 0.25; oL = 0.7 * sat(w * 3) * (1 - grip) + st * 0.7; fL = -w * 0.25 - st * 0.1; xL = st * 0.22;
          cR = 0.35; inR = 0.7; oR = 0.1; pitch = -w * 0.15 + st * 0.15; yaw = w * 0.2 - st * 0.2; y += w * 0.05 - st * 0.04;
        } else if (wreck && s.atk === 'cast') {
          // the chain haul: the great claw is drawn back, thrown out level at full reach with the pincer wide, shuts on the chain and hauls it in
          // high, the body leaning back against the weight
          const out2 = s.atkPhase === 2 ? 1 - ease(s.atkU) : 1, u = s.atkPhase === 1 ? s.atkU : s.atkPhase === 2 ? 1 : 0;
          const thrown = s.atkPhase === 0 ? 0 : easeOut(sat(u / 0.18)), haul = s.atkPhase === 0 ? 0 : ease(sat((u - 0.22) / 0.78)) * out2;
          cR = lerp(lerp(0.55 + w * 1.1, 0.12, thrown), 0.95, haul) * out2 + 0.3 * (1 - out2); inR = lerp(0.25 - w * 0.5, 0.05, thrown) + haul * 0.3; fR = lerp(-0.1 * thrown, 0.5, haul) * out2; xR = (thrown * (1 - haul) * 0.32 - haul * 0.05) * out2;
          oR = s.atkPhase === 0 ? 0.9 * w : lerp(0.9, 0.05, sat((u - 0.14) / 0.1));
          cL = 0.35 + haul * 0.2; inL = 0.25 + haul * 0.6; oL = 0.1;
          pitch = -w * 0.15 + thrown * (1 - haul) * 0.2 - haul * 0.65; yaw = -w * 0.4 + thrown * 0.5 * out2 - haul * 0.1 + Math.sin(t * 26) * 0.02 * haul; y -= haul * 0.1;
        }
        else if (s.atk === 'ranged' || s.atk === 'cast' || s.atk === 'burst' || s.atk === 'special3') { cL = cR = 0.9 + w * 0.6; pitch = -0.25 * w + 0.2 * st; oL = oR = 0.9 * w; y += 0.05 * w; }
        else { cR = 0.5 + w * 0.5; fR = -0.5 * w + 0.9 * st; oR = 0.9 * w; inR = 0.25 + st * 0.3; yaw = -w * 0.3 + st * 0.35; } // a quick pinch with the right
      }
      if (frenzy) { y += Math.sin(t * 31) * 0.007; pitch += 0.08; cL += 0.15; cR += 0.15; }
      if (routK > 0) {
        // routed (its boss is down): it runs with both claws thrown up over its head, waving, pincers wide
        const k = routK;
        cL = lerp(cL, 1.55 + Math.sin(t * 17) * 0.25, k); cR = lerp(cR, 1.55 + Math.cos(t * 15) * 0.25, k); inL = lerp(inL, -0.35, k); inR = lerp(inR, -0.35, k);
        oL = lerp(oL, 0.8, k); oR = lerp(oR, 0.8, k); pitch += 0.14 * k; y += Math.abs(Math.sin(t * 13)) * 0.03 * k;
      }
      if (dazeK > 0) {
        // dazed: the body reels round, the claws hang open
        const k = dazeK;
        pitch += (-0.1 + Math.sin(t * 4.2) * 0.15) * k; roll += Math.cos(t * 4.2) * 0.17 * k; y -= 0.04 * k;
        cL = lerp(cL, -0.3, k); cR = lerp(cR, -0.3, k); oL = lerp(oL, 0.6, k); oR = lerp(oR, 0.6, k); inL = lerp(inL, -0.15, k); inR = lerp(inR, -0.15, k);
      }
      if (tuckK > 0) {
        // tucked: down on the ground behind crossed claws
        const k = tuckK;
        y -= drop * k; pitch += 0.1 * k + Math.sin(t * 38) * 0.005 * k;
        cL = lerp(cL, 0.5, k); cR = lerp(cR, 0.5, k); inL = lerp(inL, 1.2, k); inR = lerp(inR, 1.2, k); oL = lerp(oL, 0.04, k); oR = lerp(oR, 0.04, k);
      }
      if (s.hurt > 0) y -= s.hurt * 0.06;
      let flip = 0, curl = 0;
      if (!alive) { const u = sat(s.dead / 0.45); curl = sat(s.dead / 0.5); flip = ease(u) * Math.PI; y = lerp(by, CY + RY, u) + Math.sin(u * Math.PI) * 0.5; cL = cR = lerp(0.9, -0.5, u); oL = oR = 0.1; }
      else if (flipK > 0) {
        // on its back: rocking on the dome, claws and legs working at the air
        const k = ease(flipK);
        flip = k * Math.PI + Math.sin(t * 6) * 0.15 * k; y = lerp(y, CY + RY + 0.01, k) + Math.sin(flipK * Math.PI) * 0.32; pitch *= 1 - k; yaw *= 1 - k;
        cL = lerp(cL, -0.8 + Math.sin(t * 9) * 0.45, k); cR = lerp(cR, -0.8 + Math.cos(t * 8) * 0.45, k); oL = lerp(oL, 0.5 + Math.sin(t * 12) * 0.3, k); oR = lerp(oR, 0.5 + Math.cos(t * 11) * 0.3, k);
      }
      Bn.body.position.y = y;
      Bn.body.rotation.set(pitch, yaw, roll + flip, 'YXZ');
      // on its back the stalks fold forward along the sand, the eyes looking up past the rim
      const over = !alive ? ease(sat(s.dead / 0.45)) : ease(flipK);
      Bn.eyes.rotation.x = Math.sin(t * 1.3) * 0.12 - pitch * 0.5 + over * 2.05;
      Bn.eyes.scale.y = !alive ? 0.6 : 1 - 0.55 * tuckK;
      // each stalk on its own: a slow sway, and a roll when dazed
      Bn.eyeL.rotation.set(dazeK * Math.cos(t * 9) * 0.3, 0, Math.sin(t * 1.7) * 0.06 + dazeK * Math.sin(t * 9) * 0.34 - (s.aggro ? 0.08 : 0));
      Bn.eyeR.rotation.set(-dazeK * Math.cos(t * 9) * 0.3, 0, Math.sin(t * 1.9 + 1) * 0.06 + dazeK * Math.sin(t * 9) * 0.34 + (s.aggro ? 0.08 : 0));
      Bn.lure.rotation.set(Math.sin(t * 1.6) * 0.07 + (s.aggro ? 0.12 : 0), 0, Math.sin(t * 1.1) * 0.06);
      // (the spread turns the whole arm out from the shoulder and leaves the forearm a little open, the pincers ahead and out)
      const spr = (L.spread ?? 0) * (1 - tuckK) * (alive ? 1 : 0);
      Bn.clawL.rotation.set(-cL, -inL + spr, 0); Bn.clawR.rotation.set(-cR, inR - spr, 0);
      Bn.foreL.rotation.set(cL * 0.6 - fL, inL * 1.4 - spr * 0.6, 0); Bn.foreR.rotation.set(cR * 0.6 - fR, -inR * 1.4 + spr * 0.6, 0);
      Bn.foreL.position.z = foreZ + fL * 0.2 + xL; Bn.foreR.position.z = foreZ + fR * 0.2 + xR;
      Bn.pinL.rotation.x = -oL; Bn.pinR.rotation.x = -oR;
      const reach = out * 1.9, tuckLift = Math.atan2(drop, reach) * tuckK;
      for (let i = 0; i < 3; i++) {
        for (const n of ['L', 'R'] as const) {
          const sgn = n === 'L' ? 1 : -1, p = ph + i * 2.1 + (n === 'L' ? 0 : Math.PI);
          const lift = Math.max(0, Math.cos(p)) * 0.35 * mv;
          let rz = lift + Math.sin(t * 2 + i) * 0.02 + tuckLift, kz = -lift * 0.6;
          if (flipK > 0) { const k = ease(flipK), q = t * 13 + i * 1.7 + (n === 'L' ? 0 : 1.1); rz = lerp(rz, -0.25 + Math.sin(q) * 0.45, k); kz = lerp(kz, -0.6 + Math.cos(q) * 0.5, k); }
          if (curl > 0) { rz = lerp(rz, -0.85, curl); kz = lerp(kz, -1.3, curl); }
          Bn[`leg${n}${i}`].rotation.set(0, Math.sin(p) * 0.4 * mv * sgn * (1 - flipK), rz * sgn);
          Bn[`knee${n}${i}`].rotation.z = kz * sgn;
        }
      }
      // a ward is a cool rim that breathes; a frenzy a hot one that beats
      if (s.ward && alive) glow.set(0.4, 0.85, 1.0, 0.55 + 0.2 * Math.sin(t * 3));
      else if (frenzy) glow.set(1.0, 0.22, 0.08, 0.65 + 0.35 * Math.sin(t * 14));
      else glow.w = 0;
      rig.update(dt);
    },
  };
}

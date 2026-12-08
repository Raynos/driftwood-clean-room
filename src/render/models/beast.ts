// Beasts, sculpted: the Mossback Skink (a wide, low lizard: a flat smiling head with a cream jaw, two
// small fangs and a blue tongue, yellow eyes under green lids, stubby clawed legs, a thick tail, and a
// mound of moss on its back with ferns and a pink mushroom) and the Bone Hound (a lean dark hound on long
// legs wearing pale bone: a skull mask with lit teal eyes and fangs, ribs round its chest, a ridge of
// vertebrae down its back and tail, bone claws; tall ears, pink inside). One skinned body with a far
// body and an ink line (creatureKit), on the old skeleton (body, head, jaw, t0-t2, four legs).
//
// States through CreatureInput: dazed (`sp` 'dazed', or a stagger that lasts past .3 s, which is how a run into
// a wall arrives: legs spread, body swaying, head hanging and rolling, jaw slack), the pounce, the tail whip ('spin'), the charge (head down), the
// hound's howl ('cast': muzzle to the sky), stagger, dead (on its side); `ward` and `frenzy` are a rim.

import * as THREE from 'three';
import { RigBuilder, type Rig } from '../rig';
import type { Creature } from './creatures';
import { M, Sculpt, cr, lerp, mix, sstep, type Skin } from './sculpt';
import { affixGlow, drive, ease, easeOut, frame, glowOf, hot, sat, sculptRig, toward, type Lod } from './creatureKit';

const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const cache = new Map<string, Rig>();

export interface BeastLook {
  hound: boolean;
  /** hide (back and under), belly or jaw, bone, the eye's light, and what grows on it */
  a: number; b: number; belly: number; bone: number; g: number; moss: number;
  legH: number; len: number; legX: number;
  /** the body: half width, back and belly (m), each drawn by its outline nose to tail */
  w: number; up: number; dn: number; hw: number[]; ups: number[]; dns: number[];
}
export const BEASTS: Record<string, BeastLook> = {
  skink: { hound: false, a: 0x628a3a, b: 0x446a30, belly: 0xeadfb2, bone: 0xfff6e2, g: 0xf2c020, moss: 0x6aa832, legH: 0.28, len: 1.3, legX: 0.32, w: 0.43, up: 0.2, dn: 0.3,
    hw: [0.62, 0.92, 1, 1, 0.9, 0.7, 0.42], ups: [0.6, 0.86, 1, 1, 0.88, 0.68, 0.45], dns: [0.6, 0.9, 1, 1, 0.85, 0.6, 0.4] },
  hound: { hound: true, a: 0x4e2c38, b: 0x341d2a, belly: 0x2c1824, bone: 0xf0e2c4, g: 0x48e0c8, moss: 0, legH: 0.55, len: 1.1, legX: 0.17, w: 0.17, up: 0.2, dn: 0.25,
    hw: [0.6, 0.95, 1, 0.9, 0.74, 0.62, 0.5], ups: [0.7, 0.95, 1, 0.95, 0.9, 0.85, 0.7], dns: [0.6, 0.95, 1, 0.82, 0.56, 0.5, 0.45] },
};

export function beast(lookKey: string, rare: boolean): Creature {
  const L0 = BEASTS[lookKey] ?? BEASTS.skink;
  const L: BeastLook = !rare ? L0 : L0.hound ? { ...L0, a: 0x3a3060, b: 0x241c44, belly: 0x1c1638, bone: 0xfff0b0, g: 0xffc04a } : { ...L0, a: 0x38d8a8, b: 0x1e9a86, belly: 0xdffff0, g: 0x9affe0, moss: 0x5fe0c0 };
  const hound = L.hound, legH = L.legH, len = L.len, BY = legH + 0.12, zF = len * 0.44, zB = -len * 0.45, legZ = len * 0.32, legLen = legH + 0.08;
  // the hound carries its head up on a neck; the skink's lies flat before its shoulders
  const headAt = hound ? V(0, BY + 0.28, len * 0.45 + 0.12) : V(0, BY + 0.08, len * 0.45);
  const key = `beast:${lookKey}:${rare}`;
  let rig = cache.get(key);
  if (rig) rig = rig.clone();
  else {
    const rb = new RigBuilder();
    rb.bone('root', null).bone('body', 'root', 0, BY, 0).bone('head', 'body', 0, headAt.y - BY, headAt.z).bone('jaw', 'head', 0, -0.06, 0.08).bone('t0', 'body', 0, 0.02, zB).bone('t1', 't0', 0, 0, -0.4).bone('t2', 't1', 0, 0, -0.4);
    for (const [n, x, z] of [['FL', 1, 1], ['FR', -1, 1], ['BL', 1, -1], ['BR', -1, -1]] as const) rb.bone('l' + n, 'body', L.legX * x, -0.04, legZ * z);
    const make = (q: number, lod: Lod): THREE.BufferGeometry => {
      const S = new Sculpt(q), near = lod === 'near', hull = lod === 'hull', small = near; // (claws, teeth and the like: on the near body only)
      const BODY = rb.boneIndex('body'), HEAD = rb.boneIndex('head'), JAW = rb.boneIndex('jaw'), T = [0, 1, 2].map((i) => rb.boneIndex('t' + i));
      const sOf = (z: number): number => sat((zF - z) / (zF - zB));
      const HW = (s: number): number => cr(L.hw, sat(s)) * L.w, UP = (s: number): number => cr(L.ups, sat(s)) * L.up, DN = (s: number): number => cr(L.dns, sat(s)) * L.dn;
      /** the tail's weights for a point, by how far back it is */
      const tailSkin: Skin = (p, o) => { const j = Math.min(2, Math.max(0, Math.round((zB - p.z) / 0.4))), zj = zB - j * 0.4, h = 0.12; o.a = T[j]; o.b = j === 0 ? BODY : T[j - 1]; o.w = sstep(zj + h, zj - h, p.z); };
      const mouth = hound ? 0x7a2038 : 0xb04a5a;
      const eye = (c: THREE.Vector3, d: THREE.Vector3, er: number, white: number | THREE.Color, iris: number | THREE.Color, slit: boolean): void => {
        S.ball([c.x, c.y, c.z], er, S.n(12, 7), S.n(8, 4), { col: white, skin: HEAD });
        S.ball([0, 0, 0], [er * 0.76, er * 0.3, er * 0.76], S.n(10, 6), 2, { col: iris, skin: HEAD, m: frame(c.clone().addScaledVector(d, er * 0.74), d), v1: 0.5 });
        S.ball([0, 0, 0], [er * (slit ? 0.2 : 0.4), er * 0.3, er * 0.46], 6, 2, { col: 0x140a0c, skin: HEAD, m: frame(c.clone().addScaledVector(d, er * 0.83), d), v1: 0.5 });
        if (near) S.ball([c.x + d.x * er * 0.9 - 0.25 * er, c.y + d.y * er * 0.9 + er * 0.36, c.z + d.z * er * 0.9], er * 0.2, 5, 3, { col: hot(0xffffff, 0.15), skin: HEAD });
      };
      const cone = (at: THREE.Vector3, dir: THREE.Vector3, h: number, r: number, col: number, skin: Skin): void => { S.loft([{ y: -h * 0.15, rx: r }, { y: h * 0.5, rx: r * 0.62 }, { y: h, rx: r * 0.05 }], 5, { exact: true, col, skin, m: frame(at, dir) }); };

      // ---- the body, shoulders to hips (laid along y and turned to lie along z: a ring's front is the belly)
      const rows = S.n(18, 9), rings = Array.from({ length: rows + 1 }, (_, i) => { const s = i / rows, e = Math.sqrt(sat(s / 0.05 + 0.3)) * Math.sqrt(sat((1 - s) / 0.05 + 0.3)); return { y: lerp(zF, zB, s), rx: HW(s) * e, rz: DN(s) * e, rb: UP(s) * e }; });
      S.loft(rings, S.n(18, 9), {
        exact: true, m: M(0, BY, 0, Math.PI / 2, 0, 0), skin: (p, o) => { o.a = T[0]; o.b = BODY; o.w = sstep(zB + 0.2, zB - 0.02, p.z) * 0.6; },
        col: (p) => { const up = -p.z, s = sOf(p.y); return hound ? mix(L.a, L.b, sstep(0, -DN(s) * 0.8, up)) : mix(mix(L.b, L.a, sstep(0, UP(s) * 0.9, up)), L.belly, sstep(-0.01, -0.05, up + 0.035 * Math.sin(p.y * 21))); },
      });

      // ---- the tail
      if (hound) {
        const pts = [V(0, BY + 0.1, zB + 0.08), V(0, BY + 0.06, zB - 0.3), V(0, BY + 0.02, zB - 0.7), V(0, BY - 0.02, zB - 1.1)];
        S.tube(pts, (t) => lerp(0.04, 0.012, t), 6, S.n(10, 5), { col: L.b, skin: tailSkin });
        const curve = new THREE.CatmullRomCurve3(pts), n = small ? (q > 0.7 ? 10 : 7) : 5;
        for (let i = 0; i < n; i++) { const t = (i + 0.6) / n, c = curve.getPoint(t), r = lerp(0.06, 0.022, t); S.ball([c.x, c.y, c.z], [r, r, r * 0.8], q > 0.7 ? 7 : 6, q > 0.7 ? 4 : 3, { col: L.bone, skin: tailSkin, shape: (d, p) => { if (d.y > 0.3) p.y *= 1 + d.y * 0.7; } }); }
      } else {
        S.tube([V(0, BY - 0.02, zB + 0.16), V(0, BY - 0.06, zB - 0.3), V(0, BY - 0.14, zB - 0.75), V(0, BY - 0.22, zB - 1.18)], (t) => [lerp(0.25, 0.02, Math.pow(t, 0.8)), lerp(0.19, 0.02, Math.pow(t, 0.8))], S.n(12, 7), S.n(14, 7), {
          skin: tailSkin, col: (p, u) => mix(mix(L.a, L.b, sat((zB - p.z) * 0.6)), L.belly, sstep(0.3, 0.75, Math.cos(u * TAU) + 0.12 * Math.sin(p.z * 21))),
        });
      }

      // ---- four legs, a bone each
      for (const [n, sx, sz] of [['FL', 1, 1], ['FR', -1, 1], ['BL', 1, -1], ['BR', -1, -1]] as const) {
        const LB = rb.boneIndex('l' + n), x = L.legX * sx, z = legZ * sz, top = BY - 0.04;
        const hip: Skin = (p, o) => { o.a = LB; o.b = BODY; o.w = sstep(top + 0.07, top - 0.07, p.y); };
        if (hound) {
          // one bone swings a bent limb: behind, a haunch down to the stifle, back to a sprung hock, a long cannon
          // forward to the paw; in front, the elbow back under the shoulder, a straight forearm, a pastern
          const fx = x + sx * 0.012, hind = sz < 0, fz = hind ? z - 0.02 : z + 0.04;
          const pts = hind ? [V(x, top + 0.02, z + 0.02), V(x, top - 0.25, z + 0.13), V(x, 0.3, z - 0.13), V(fx, 0.075, fz - 0.02)] : [V(x, top + 0.02, z - 0.01), V(x, top - 0.24, z - 0.075), V(fx, 0.2, z + 0.03), V(fx, 0.075, fz - 0.035)];
          S.ball([x, top - 0.1, z + (hind ? 0.06 : -0.03)], hind ? [0.08, 0.2, 0.15] : [0.075, 0.2, 0.11], S.n(9, 6), S.n(7, 4), { col: L.a, skin: hip });
          S.tube(pts, (t) => [lerp(0.062, 0.032, sstep(0.1, 0.7, t)), lerp(hind ? 0.09 : 0.07, 0.036, sstep(0.1, 0.6, t))], q > 0.7 ? 7 : 5, S.n(12, 6), { col: (_p, _u, v) => mix(L.a, L.b, sstep(0.2, 0.8, v)), skin: hip });
          if (!hull) S.ball([pts[2].x, pts[2].y, pts[2].z - (hind ? 0.015 : 0)], hind ? [0.04, 0.05, 0.05] : [0.038, 0.04, 0.04], 6, 4, { col: hind ? L.bone : mix(L.a, L.b, 0.6), skin: LB });
          S.ball([fx, 0.045, fz + 0.03], [0.062, 0.045, 0.095], 8, 5, { col: L.b, skin: LB });
          if (small) for (const k of [-1, 0, 1]) cone(V(fx + k * 0.04, 0.03, fz + 0.1 - Math.abs(k) * 0.015), V(k * 0.25, -0.25, 1), 0.07, 0.02, L.bone, LB);
        } else {
          // a lizard's sprawl: the upper limb out from the body to an elbow (turned back) or a knee (turned forward)
          // as high as the shoulder, then down to a broad foot turned out
          const hind = sz < 0, ex = x + sx * 0.25, ez = z + (hind ? 0.12 : -0.09), fx = x + sx * 0.3, fz = z + (hind ? -0.03 : 0.1), out = sx * (hind ? 0.75 : 0.45);
          S.ball([x + sx * 0.04, top - 0.01, z], [0.14, 0.13, 0.15], S.n(9, 6), S.n(7, 4), { col: L.a, skin: hip });
          S.tube([V(x + sx * 0.02, top - 0.02, z), V(ex, top + 0.01, ez), V(fx - sx * 0.01, 0.16, fz - 0.01), V(fx, 0.05, fz)], (t) => lerp(0.1, 0.066, sstep(0.2, 0.9, t)), 7, S.n(10, 5), { col: (_p, _u, v) => mix(L.a, L.b, sstep(0.3, 0.9, v) * 0.5), skin: (p, o) => { o.a = LB; o.b = BODY; o.w = sstep(x * sx + 0.02, x * sx + 0.14, p.x * sx); } });
          if (!hull) S.ball([ex, top + 0.015, ez], 0.085, 7, 4, { col: mix(L.a, L.b, 0.25), skin: LB });
          const fm = M(fx, 0.04, fz, 0, out, 0);
          S.ball([0, 0, 0.05], [0.1, 0.04, 0.13], 8, 5, { col: L.a, skin: LB, m: fm });
          if (small) for (const k of [-1.5, -0.5, 0.5, 1.5]) { const c = V(k * 0.048, -0.01, 0.15 - Math.abs(k) * 0.012).applyMatrix4(fm), dir = V(k * 0.25, -0.2, 1).transformDirection(fm); cone(c, dir, 0.065, 0.021, L.bone, LB); }
        }
      }

      if (hound) {
        // ---- neck and head: dark hide under a skull of bone
        const hc = headAt.clone().add(V(0, 0.03, 0.08)), tip = V(0, hc.y - 0.07, hc.z + 0.34);
        S.tube([V(0, BY + 0.06, zF - 0.1), V(0, BY + 0.18, zF + 0.04), hc.clone().add(V(0, -0.02, -0.04))], (t) => [lerp(0.13, 0.095, t), lerp(0.15, 0.1, t)], S.n(10, 6), S.n(8, 4), { col: L.a, skin: (p, o) => { o.a = HEAD; o.b = BODY; o.w = sstep(BY + 0.08, hc.y - 0.06, p.y); } });
        S.ball([hc.x, hc.y, hc.z], [0.115, 0.11, 0.14], S.n(12, 7), S.n(8, 5), { col: L.b, skin: HEAD });
        S.tube([hc.clone().add(V(0, -0.03, 0.06)), V(0, hc.y - 0.06, hc.z + 0.2), tip.clone().add(V(0, -0.005, -0.02))], (t) => [lerp(0.08, 0.05, t), lerp(0.06, 0.04, t)], S.n(8, 5), S.n(6, 4), { col: L.b, skin: HEAD });
        // the mask: cranium, brow, a long muzzle plate, fangs along its edge
        S.ball([hc.x, hc.y + 0.02, hc.z - 0.01], [0.128, 0.12, 0.16], S.n(14, 8), S.n(7, 4), { col: L.bone, skin: HEAD, v1: 0.6 });
        S.tube([hc.clone().add(V(0, 0.03, 0.07)), V(0, hc.y - 0.005, hc.z + 0.21), tip.clone().add(V(0, 0.03, 0.01))], (t) => [lerp(0.1, 0.05, t), lerp(0.065, 0.035, t)], S.n(10, 6), S.n(8, 5), { col: (_p, u) => mix(L.bone, mix(L.bone, 0x7a5a48, 0.5), sstep(0.5, 1, Math.cos(u * TAU))), skin: HEAD });
        if (!hull) for (const sd of [1, -1]) {
          const ec = V(sd * 0.072, hc.y + 0.03, hc.z + 0.115);
          S.ball([ec.x, ec.y, ec.z], [0.04, 0.042, 0.05], 8, 4, { col: 0x1a0c14, skin: HEAD });
          S.ball([ec.x + sd * 0.014, ec.y, ec.z + 0.022], 0.03, 8, 5, { col: hot(L.g, 0.4), skin: HEAD });
          S.ball([ec.x + sd * 0.028, ec.y, ec.z + 0.044], [0.008, 0.02, 0.01], 5, 3, { col: 0x08060a, skin: HEAD });
          // brow ridge over the socket
          S.ball([0, 0, 0], [0.04, 0.022, 0.08], 7, 4, { col: L.bone, skin: HEAD, m: M(sd * 0.078, hc.y + 0.078, hc.z + 0.115, 0.4, -sd * 0.35, -sd * 0.2) });
          if (small) for (let i = 0; i < 4; i++) { const t = 0.3 + i * 0.2; cone(V(sd * lerp(0.075, 0.04, t), hc.y - 0.035 - t * 0.04, hc.z + 0.07 + t * 0.27), V(sd * 0.1, -1, 0.1), i === 3 ? 0.06 : 0.035, 0.014, 0xfff6e2, HEAD); }
        }
        // tall ears, pink inside
        for (const sd of [1, -1]) {
          const em = M(sd * 0.085, hc.y + 0.2, hc.z - 0.08, -0.12, 0, -sd * 0.22), earShape = (d: THREE.Vector3, p: THREE.Vector3): void => { if (d.y > -0.4) { const k = (d.y + 0.4) / 1.4; p.x *= 1 - k * 0.85; p.z *= 1 - k * 0.6; } };
          S.ball([0, 0, 0], [0.065, 0.2, 0.035], S.n(8, 5), S.n(7, 4), { col: L.a, skin: HEAD, m: em, shape: earShape });
          if (!hull) S.ball([0, -0.01, 0.014], [0.045, 0.16, 0.028], 7, q > 0.7 ? 4 : 3, { col: 0xb06a80, skin: HEAD, m: em, shape: earShape });
        }
        // the lower jaw: dark, a bone plate under it, fangs standing
        const jp = headAt.clone().add(V(0, -0.06, 0.08));
        S.tube([jp.clone().add(V(0, 0.005, 0.02)), V(0, jp.y - 0.015, jp.z + 0.16), V(0, jp.y - 0.01, tip.z - 0.02)], (t) => [lerp(0.07, 0.04, t), lerp(0.03, 0.02, t)], S.n(8, 5), S.n(6, 4), { col: (_p, u) => (Math.cos(u * TAU) > 0.2 ? L.bone : mouth), skin: JAW });
        if (small) for (const sd of [1, -1]) for (let i = 0; i < 3; i++) cone(V(sd * lerp(0.055, 0.03, i / 2), jp.y + 0.005, jp.z + 0.12 + i * 0.075), V(sd * 0.1, 1, 0.05), i === 2 ? 0.05 : 0.03, 0.012, 0xfff6e2, JAW);

        // ---- ribs round the chest, a ridge of vertebrae down the back
        if (!hull || q > 0.3) for (let i = 0; i < 5; i++) {
          const z = zF - 0.16 - i * 0.14, s = sOf(z), hw = HW(s) + 0.03, up = UP(s), dn = DN(s);
          for (const sd of [1, -1]) S.tube([V(0, BY + up + 0.01, z + 0.02), V(sd * hw * 0.8, BY + up * 0.7, z), V(sd * hw, BY - dn * 0.15, z - 0.02), V(sd * hw * 0.7, BY - dn * 0.8, z + 0.02), V(sd * 0.03, BY - dn - 0.02, z + 0.05)], (t) => lerp(0.032, 0.02, t), q > 0.7 ? 6 : 5, S.n(10, 5), { col: (_p, _u, v) => mix(L.bone, mix(L.bone, 0x8a6a58, 0.5), sstep(0.6, 1, v)), skin: BODY });
        }
        const nv = small ? (q > 0.7 ? 9 : 6) : 5;
        for (let i = 0; i < nv; i++) { const z = lerp(zF - 0.04, zB + 0.04, i / (nv - 1)), s = sOf(z); S.ball([0, BY + UP(s) + 0.012, z], [0.05, 0.045, 0.05], q > 0.7 ? 7 : 6, q > 0.7 ? 4 : 3, { col: L.bone, skin: (p, o) => { o.a = T[0]; o.b = BODY; o.w = sstep(zB + 0.2, zB - 0.02, p.z) * 0.6; }, shape: (d, p) => { if (d.y > 0.3) { p.y *= 1 + d.y * 0.9; p.z -= d.y * 0.02; } } }); }
      } else {
        // ---- the skink's head: wide and flat, the upper half green, a cream lip and jaw
        const hc = headAt.clone().add(V(0, 0, 0.2)), hx = 0.34, hz = 0.33;
        S.ball([hc.x, hc.y - 0.02, hc.z], [hx, 0.17, hz], S.n(18, 9), S.n(10, 6), {
          skin: (p, o) => { o.a = HEAD; o.b = BODY; o.w = sstep(headAt.z - 0.12, headAt.z + 0.04, p.z); }, shape: (d, p) => { if (d.y < 0) p.y *= 0.35; },
          col: (p) => (p.y < hc.y - 0.076 ? mouth : mix(mix(L.b, L.a, sstep(hc.y, hc.y + 0.12, p.y)), L.belly, sstep(hc.y - 0.005, hc.y - 0.045, p.y + 0.02 * Math.sin(Math.atan2(p.x, p.z - hc.z) * 9)))),
        });
        const jp = headAt.clone().add(V(0, -0.06, 0.08));
        S.ball([hc.x, hc.y - 0.08, hc.z - 0.005], [hx * 0.95, 0.14, hz * 0.94], S.n(18, 9), S.n(8, 5), {
          skin: (p, o) => { o.a = JAW; o.b = BODY; o.w = sstep(jp.z - 0.1, jp.z + 0.06, p.z); }, shape: (d, p) => { if (d.y > 0) p.y *= 0.12; },
          col: (p) => (p.y > hc.y - 0.078 ? mouth : mix(L.belly, mix(L.belly, 0xb8a878, 0.5), sstep(hc.y - 0.1, hc.y - 0.22, p.y))),
        });
        if (!hull) {
          for (const sd of [1, -1]) {
            const ec = V(sd * 0.2, hc.y + 0.105, hc.z + 0.1), d = V(sd * 0.45, 0.35, 0.8).normalize();
            eye(ec, d, 0.085, mix(L.g, 0xffffff, 0.25), mix(L.g, 0xe07a10, 0.45), false);
            // a green lid over it, heavier to the outside: a sleepy, pleased look
            S.ball([0, 0, 0], [0.1, 0.035, 0.1], 8, 4, { col: mix(L.a, L.b, 0.3), skin: HEAD, m: M(ec.x + d.x * 0.01, ec.y + 0.078, ec.z + d.z * 0.01 - 0.015, 0.2, -sd * 0.3, -sd * 0.15) });
            S.ball([sd * 0.07, hc.y + 0.085, hc.z + hz * 0.86], [0.016, 0.01, 0.02], 5, 3, { col: 0x1e3a18, skin: HEAD });
            cone(V(sd * 0.17, hc.y - 0.045, hc.z + hz * 0.74), V(sd * 0.05, -1, 0.1), 0.055, 0.02, L.bone, HEAD);
          }
          // the tongue: pink at its root and blue at its tip, lolling out over the lip and down, a groove along it
          const ty = hc.y - 0.072, tz = hc.z + hz;
          S.tube([V(0, ty, tz - 0.2), V(0, ty + 0.004, tz - 0.06), V(0, ty - 0.012, tz + 0.03), V(0, ty - 0.05, tz + 0.075)], (t) => [0.052 * Math.sqrt(Math.max(0.02, 1 - Math.pow(t, 4))) * (1 + 0.15 * t), 0.013], S.n(8, 6), S.n(8, 5), {
            skin: JAW, side: V(1, 0, 0), col: (p, _u, v) => mix(mix(0xe8859c, 0x4f86e8, sstep(0.45, 0.8, v)), 0x2a3a8a, sstep(0.012, 0, Math.abs(p.x)) * 0.5),
          });
        }

        // ---- what grows on it: a mound of moss, ferns, a mushroom
        const tuft = (n: number, k: number) => (d: THREE.Vector3, p: THREE.Vector3): void => { p.multiplyScalar(1 + k * Math.sin(Math.atan2(d.x, d.z) * n + d.y * 4)); if (d.y < 0) p.y *= 0.3; };
        // a mantle of uneven cushions: a row down the spine from the shoulders to the tail's root, two rows
        // spilling down each flank (the low ones lean out and droop)
        const mound: [number, number, number, number][] = [];
        for (let i = 0; i < 9; i++) { const z = lerp(0.36, zB + 0.02, i / 8); mound.push([0.04 * Math.sin(i * 2.3), z, 0.17 + 0.04 * Math.sin(i * 1.7 + 0.5) - (i > 6 ? 0.04 : 0), 0]); }
        if (!hull) for (const sd of [1, -1]) for (let i = 0; i < 6; i++) {
          const z = lerp(0.3, -0.5, i / 5) + 0.05 * sd * Math.sin(i * 1.9), hw = HW(sOf(z));
          // (the phone keeps every other cushion of the upper flank row and none of the low one)
          if (q < 0.8 && i % 2) continue;
          mound.push([sd * hw * (0.62 + 0.06 * Math.sin(i * 2.7)), z, (0.14 + 0.03 * Math.sin(i * 2.1 + sd)) * (q < 0.8 ? 1.2 : 1), 0.3]);
          if (q >= 0.8 && (i % 2 === (sd > 0 ? 0 : 1) || i === 2)) mound.push([sd * hw * 0.9, z - 0.06, 0.1 + 0.02 * Math.sin(i * 3.1), 0.65]);
        }
        const mossSkin: Skin = (p, o) => { o.a = T[0]; o.b = BODY; o.w = sstep(zB + 0.2, zB - 0.02, p.z) * 0.6; };
        mound.forEach(([x, z, r, droop], i) => {
          const s = sOf(z), y = BY + UP(s) * Math.sqrt(Math.max(0.1, 1 - (x / HW(s)) ** 2)) - 0.03 - droop * 0.06;
          S.ball([x, y, z], [r, r * (0.62 + droop * 0.2), r], droop ? S.n(7, 5) : S.n(9, 6), droop ? S.n(5, 3) : S.n(6, 4), { col: (p) => mix(mix(L.moss, 0x3c6a22, 0.45), mix(L.moss, 0xd8e86a, 0.35), sstep(y - r * 0.1, y + r * 0.6, p.y)), skin: mossSkin, shape: tuft(5 + (i % 3), 0.11) });
        });
        if (!hull) {
          const ferns: [number, number, number, number, number][] = [[0.03, 0.34, 0.2, 0.5, 0.36], [-0.1, 0.1, -0.5, 0.2, 0.32], [0.12, -0.12, 0.5, -0.3, 0.32], [-0.04, -0.34, -0.2, -0.5, 0.28], [0.2, 0.22, 0.7, 0.2, 0.26], [-0.2, -0.2, -0.7, -0.25, 0.26], [0.05, -0.56, 0.3, -0.6, 0.22]];
          for (const [x, z, dx, dz, fl] of ferns) {
            const s = sOf(z), y = BY + UP(s) + 0.05, pinnae = 6, rowsF = pinnae * 2, pts: THREE.Vector3[] = [], ws: number[] = [], side = V(dz, 0, -dx).normalize();
            for (let i = 0; i <= rowsF; i++) { const t = i / rowsF; pts.push(V(x + dx * fl * t, y + fl * (t * 0.9 - t * t * 0.55), z + dz * fl * t)); ws.push(Math.max(0.004, 0.07 * Math.pow(Math.sin(Math.PI * (0.08 + t * 0.92)), 0.7) * (i % 2 ? 1 : 0.4))); }
            S.tube(pts, (t) => [ws[Math.round(t * rowsF)], 0.006], 6, rowsF, { col: (_p, u) => mix(mix(L.moss, 0x8ad84a, 0.4), mix(L.moss, 0x2a5a1c, 0.5), 1 - Math.abs(Math.sin(u * TAU))), skin: BODY, side });
          }
          // a pink mushroom (the rare's glows)
          const mz = 0.02, ms = sOf(mz), my = BY + UP(ms) + 0.1, cap = rare ? hot(L.g, 0.35) : new THREE.Color(0xf29ab4);
          S.tube([V(0.17, my - 0.08, mz), V(0.18, my + 0.03, mz)], () => 0.02, 6, 2, { col: 0xfff2dc, skin: BODY });
          S.ball([0.18, my + 0.03, mz], [0.065, 0.05, 0.065], S.n(10, 6), S.n(5, 3), { col: (p) => (p.y > my + 0.06 ? mix(cap, 0xffffff, 0.35) : cap), skin: BODY, v1: 0.55 });
        }
      }
      return S.build();
    };
    const built = sculptRig(rb, make, { bounds: new THREE.Sphere(V(0, BY, -0.3), len * 0.5 + 1.1), reach: 0.3, phoneQ: hound ? 0.38 : 0.6, farQ: 0.35 });
    cache.set(key, built);
    rig = built.clone();
  }

  const B = rig.bones, glow = glowOf(rig), front = len * 0.45 + (hound ? 0.5 : 0.56), back = -len * 0.45 - 1.2;
  let ph = 0, dz = 0, reel = 0;
  return {
    rig, root: rig.root, height: legH + 0.6, span: (front - back) * 1.08, mid: (front + back) / 2, faceSpan: hound ? 0.85 : 1.15, faceY: hound ? BY + 0.3 : BY + 0.04,
    update(dt, s) {
      const d = drive(s), t = s.time, mv = sat(s.speed / 2), alive = s.dead < 0;
      ph += dt * (3 + s.speed * 2.2);
      // (the sim's wall daze reaches a model as a long stagger, with no `sp`: a beast flinches for a moment, then stands dazed for as long as the stagger lasts)
      reel = s.stagger && alive ? reel + dt : 0;
      dz = toward(dz, (s.sp === 'dazed' || reel > 0.3) && alive ? 1 : 0, 6, dt);
      const run = s.speed > 4.5;
      let by = BY + Math.abs(Math.sin(ph)) * 0.04 * mv, pitch = run ? Math.sin(ph) * 0.12 : 0, jaw = hound ? 0.1 + Math.sin(t * 5) * 0.06 : 0.02;
      let headP = hound ? 0 : -0.1, headY = Math.sin(t * 0.8) * 0.15 * (s.aggro ? 0.2 : 1), headR = 0, zoff = 0, yaw = 0, roll = 0, splay = 0, tail0 = hound ? -0.5 : 0.15;
      if (s.atk) {
        const w = Math.max(0, -d), st = Math.max(0, d);
        if (s.atk === 'spin') yaw = s.atkPhase === 1 ? ease(s.atkU) * TAU : 0;
        else if (s.atk === 'cast' && hound) {
          // the howl: sits back on its haunches, muzzle to the sky
          const k = s.atkPhase === 0 ? easeOut(s.atkU) : s.atkPhase === 1 ? 1 : 1 - ease(s.atkU);
          headP = -1.0 * k + Math.sin(t * 22) * 0.02 * k; jaw = 0.75 * k; pitch = -0.2 * k; by -= 0.05 * k; tail0 = lerp(tail0, 0.2, k);
        } else if (s.atk === 'charge') {
          // the charge: head down, driving
          const k = Math.max(w, st);
          by -= w * 0.08; pitch = w * 0.15 + st * 0.1; headP = 0.4 * k; jaw = 0.15; zoff = -w * 0.2 + st * 0.3;
        } else { by -= w * 0.1; pitch = w * 0.2 - st * 0.25; zoff = -w * 0.25 + st * 0.5; jaw = w * 0.9 + (s.atkPhase === 1 ? (1 - s.atkU) * 0.8 : 0); headP = -0.3 * w + 0.2 * st; }
      }
      if (!alive) { const u = ease(sat(s.dead / 0.5)); roll = u * 1.5; by = lerp(BY, hound ? 0.2 : 0.3, u); jaw = 0.4; headP = 0.2 * u; }
      if (s.stagger && dz === 0 && alive) { pitch = -0.3; headP = -0.5; }
      if (dz > 0) {
        // it ran into a wall: legs spread, body swaying, head hanging and rolling, jaw slack
        const k = ease(dz);
        splay = 0.5 * k; by = lerp(by, BY - legLen * 0.12, k); roll = Math.sin(t * 2.6) * 0.12 * k; pitch = lerp(pitch, 0.08, k) + Math.cos(t * 2.6) * 0.05 * k;
        headP = lerp(headP, 0.45, k) + Math.cos(t * 4.4) * 0.12 * k; headR = Math.sin(t * 4.4) * 0.4 * k; headY = lerp(headY, Math.sin(t * 2.2) * 0.3, k); jaw = lerp(jaw, 0.55, k); tail0 = lerp(tail0, hound ? -0.9 : -0.1, k);
      }
      // routed (its boss is down): it runs low with its tail tucked under, looking back over its shoulder
      if (s.sp === 'rout' && alive) { tail0 = hound ? -1.4 : -0.35; headP = 0.3; headY = Math.sin(t * 3.2) * 0.55; jaw = 0.05; by -= 0.05; }
      B.body.position.set(0, by, zoff); B.body.rotation.set(pitch, yaw, roll);
      B.head.rotation.set(headP + Math.sin(t * 1.3) * 0.05, headY, headR);
      B.jaw.rotation.x = jaw;
      for (let i = 0; i < 3; i++) B['t' + i].rotation.set(i === 0 ? tail0 : hound ? 0.12 : 0.1, Math.sin(ph * 0.7 - i * 0.8) * (0.25 + mv * 0.2) * (1 - dz * 0.7), 0);
      const sw = (0.25 + (run ? 0.55 : 0.3)) * mv, k = alive ? 1 - dz : 0;
      B.lFL.rotation.set(Math.sin(ph) * sw * k, 0, splay); B.lBR.rotation.set(Math.sin(ph + (run ? 0.6 : 0)) * sw * k, 0, -splay);
      B.lFR.rotation.set(Math.sin(ph + (run ? 0.3 : Math.PI)) * sw * k, 0, -splay); B.lBL.rotation.set(Math.sin(ph + (run ? 0.9 : Math.PI)) * sw * k, 0, splay);
      affixGlow(glow, s);
      rig.update(dt);
    },
  };
}

// The Snapvine, sculpted: a red flytrap head (a domed upper lip with two eyes standing on it, a bowl of
// a lower jaw, long cream teeth round both, a pink tongue on a yellow floor, a gum line between the
// halves) on a thick thorned stalk, rising from a bulb in a rosette of broad leaves and a ring of roots,
// with two thorned vine whips that end in a leaf. One skinned body with a far body and an ink line
// (creatureKit), on the old skeleton (s0-s2, head, top, jaw, leafL, leafR) plus two more joints down
// each whip (wL1, wL2, wR1, wR2), `cup` (the leaf tips) and `ring` (the root tips).
//
// States through CreatureInput: the spit ('ranged': rears back with its mouth shut, then throws its head
// forward open), the bite ('lunge'), the tangle ('cast': its roots rear out of the soil, open, while the
// whips rise, then the ring snaps shut as the whips slam down and the jaws clamp), `sp` 'duck' (the
// stalk draws down into the bulb and the leaves close round the head, its eyes left peeking over them),
// stagger, dead (wilted over, head on the ground, whips fallen).
//
// The Greatmaw (the Vine That Walks, an elite of Mossback) is built the same way 1.75 times over: a crimson
// head crowned with two horn crystals and no eyes, glowing sap pooled in its mouth that strings between its
// jaws as they open, a trunk of three vines twisted round each other, hibiscus at its shoulders, a second
// pair of thorned arms off the trunk (uL1, uL2, uR1, uR2) and a skirt of twelve roots.

import * as THREE from 'three';
import { RigBuilder, type Rig } from '../rig';
import type { Creature } from './creatures';
import { M, Sculpt, lerp, mix, sstep, type Skin } from './sculpt';
import { affixGlow, basis, drive, ease, easeOut, frame, glowOf, hot, sat, sculptRig, toward, type Lod } from './creatureKit';

const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const cache = new Map<string, Rig>();

export interface PlantLook {
  /** the stalk (lit and shaded), the head (lit, body, shaded), the gum line, the mouth's floor, the tongue */
  stalk: number; stalkDark: number; headLit: number; head: number; headDark: number; gum: number; floor: number; tongue: number;
  leaf: number; leafDark: number; root: number; iris: number;
  /** the rare's collar of petals behind its head, or 0 */
  petal: number;
  /** how many times the Snapvine's size it is built (the Greatmaw) */
  big?: number;
}
export const PLANTS: Record<string, PlantLook> = {
  vine: { stalk: 0x58b83a, stalkDark: 0x2f7f30, headLit: 0xff8a70, head: 0xe2302e, headDark: 0xa01a2a, gum: 0xc8c040, floor: 0xffe070, tongue: 0xf28aa2, leaf: 0x5cc03a, leafDark: 0x2f8a34, root: 0x7a6238, iris: 0xf0921e, petal: 0 },
};
PLANTS.greatmaw = { stalk: 0x62b23e, stalkDark: 0x2c6a2a, headLit: 0xf0708e, head: 0xb4285a, headDark: 0x64123a, gum: 0x7a1438, floor: 0xffb81e, tongue: 0xf28aa2, leaf: 0x5cbc3c, leafDark: 0x2a7a30, root: 0x8a7040, iris: 0xf0921e, petal: 0, big: 1.75 };
const BLOOM: Partial<PlantLook> = { stalk: 0x3fb89a, stalkDark: 0x1f7a78, headLit: 0xd0a8ff, head: 0x9a5aff, headDark: 0x5a2ab0, gum: 0xffd24a, floor: 0xffe08a, leaf: 0x5fd8b0, leafDark: 0x2a9a86, iris: 0x48e0c8, petal: 0xffd24a };

/** where the old skeleton stands at rest */
const Y0 = 0.1, Y1 = 0.6, Y2 = 1.1, YH = 1.55;
/** the head, in its own bone's frame: half width, each half's height, length; the halves' middle along z */
const HX = 0.42, HY = 0.27, HZ = 0.44, HC = 0.2;
const WHIP: [number, number, number][] = [[0.16, 0.12, 0], [0.4, 0.44, 0.04], [0.66, 0.62, 0.08], [0.92, 0.8, 0.1]];
/** the Greatmaw's upper arms, off the trunk at the shoulder (on s1) */
const ARM: [number, number, number][] = [[0.08, 0.98, 0.04], [0.34, 1.16, 0.08], [0.6, 1.26, 0.1], [0.86, 1.3, 0.08]];
const LEAVES = 8, ROOTS = 8;
/** how much longer the Greatmaw's trunk is drawn than the Snapvine's stalk (its trunk, arms and head are raised through stretchY) */
const GM_DY = 0.4;
const stretchY = (y: number, dy: number): number => y + dy * sstep(0.25, 1.25, y);

export function plant(lookKey: string, rare: boolean): Creature {
  const L0 = PLANTS[lookKey] ?? PLANTS.vine, L: PlantLook = rare ? { ...L0, ...BLOOM } : L0;
  const K = L0.big ?? 1, gm = K > 1;
  // (the Greatmaw's trunk is drawn longer than the Snapvine's stalk: every height on it, its arms and its head go through Z;
  // its whips and roots, rooted at the bulb, are not stretched, so its hibiscus sits at the trunk's middle)
  const Z = (y: number): number => (gm ? stretchY(y, GM_DY) : y), ZH = Z(YH);
  const key = `plant:${lookKey}:${rare}`;
  let rig = cache.get(key);
  if (rig) rig = rig.clone();
  else {
    const rb = new RigBuilder();
    // (built at the Snapvine's size and scaled by K, bones and body alike)
    rb.bone('root', null).bone('s0', 'root', 0, Y0 * K, 0).bone('s1', 's0', 0, (Z(Y1) - Z(Y0)) * K, 0).bone('s2', 's1', 0, (Z(Y2) - Z(Y1)) * K, 0).bone('head', 's2', 0, (ZH - Z(Y2)) * K, 0).bone('jaw', 'head', 0, -0.02 * K, -0.12 * K).bone('top', 'head', 0, 0.02 * K, -0.12 * K);
    rb.bone('leafL', 'root', 0.2 * K, 0.1 * K, 0).bone('leafR', 'root', -0.2 * K, 0.1 * K, 0);
    for (const [n, sd] of [['L', 1], ['R', -1]] as const) rb.bone(`w${n}1`, 'leaf' + n, (WHIP[1][0] - 0.2) * sd * K, (WHIP[1][1] - 0.1) * K, WHIP[1][2] * K).bone(`w${n}2`, `w${n}1`, (WHIP[2][0] - WHIP[1][0]) * sd * K, (WHIP[2][1] - WHIP[1][1]) * K, (WHIP[2][2] - WHIP[1][2]) * K);
    rb.bone('cup', 'root', 0, 0, 0).bone('ring', 'root', 0, 0, 0);
    if (gm) for (const [n, sd] of [['L', 1], ['R', -1]] as const) rb.bone(`u${n}1`, 's1', ARM[1][0] * sd * K, (Z(ARM[1][1]) - Z(Y1)) * K, ARM[1][2] * K).bone(`u${n}2`, `u${n}1`, (ARM[2][0] - ARM[1][0]) * sd * K, (Z(ARM[2][1]) - Z(ARM[1][1])) * K, (ARM[2][2] - ARM[1][2]) * K);
    const make = (q: number, lod: Lod): THREE.BufferGeometry => {
      const S = new Sculpt(q), near = lod === 'near', hull = lod === 'hull', fine = near && q > 0.7;
      const ROOT = rb.boneIndex('root'), S0 = rb.boneIndex('s0'), S1 = rb.boneIndex('s1'), S2 = rb.boneIndex('s2'), HEAD = rb.boneIndex('head'), JAW = rb.boneIndex('jaw'), TOP = rb.boneIndex('top'), CUP = rb.boneIndex('cup'), RING = rb.boneIndex('ring');
      const HM = M(0, ZH, 0), hp = (x: number, y: number, z: number): THREE.Vector3 => V(x, ZH + y, z);
      const cone = (at: THREE.Vector3, dir: THREE.Vector3, h: number, r: number, col: number | THREE.Color, skin: Skin, seg = 5): void => { S.loft([{ y: -h * 0.15, rx: r }, { y: h * 0.45, rx: r * 0.66 }, { y: h, rx: r * 0.05 }], seg, { exact: true, col, skin, m: frame(at, dir) }); };
      /** a leaf: a flat blade from `a` along `dir`, `len` long and `w` wide at its widest, its face toward `up` */
      const blade = (pts: THREE.Vector3[], w: number, side: THREE.Vector3, skin: Skin, rows: number): void => {
        S.tube(pts, (t) => [Math.max(0.003, w * Math.pow(Math.sin(Math.PI * Math.pow(0.05 + t * 0.95, 0.6)), 0.8)), 0.016], 6, rows, {
          side, skin, col: (_p, u, v) => { const top = Math.cos(u * TAU); return top > 0.9 ? mix(L.leaf, 0xd8f08a, 0.45) : top < -0.2 ? mix(L.leafDark, 0x1a4a2a, 0.3) : mix(L.leafDark, L.leaf, sstep(0, 0.5, v) * 0.5 + 0.5); },
        });
      };

      // ---- the bulb, the rosette of leaves round it, the ring of roots under them
      S.ball([0, 0.1, 0], [0.3, 0.2, 0.3], S.n(14, 8), S.n(7, 4), { skin: ROOT, shape: (d, p) => { p.multiplyScalar(1 + 0.06 * Math.cos(Math.atan2(d.x, d.z) * 6)); if (d.y < 0) p.y *= 0.4; }, col: (p) => mix(L.leafDark, L.stalk, sstep(0.08, 0.28, p.y)) });
      for (let i = 0; i < LEAVES; i++) {
        const a = (i / LEAVES) * TAU + 0.2, dx = Math.sin(a), dz = Math.cos(a), big = i % 2 === 0, len = big ? 0.84 : 0.66, rise = big ? 0.15 : 0.26, rows = gm && hull ? 3 : S.n(8, 5), pts: THREE.Vector3[] = [];
        for (let j = 0; j <= rows; j++) { const t = j / rows, r = 0.12 + len * t; pts.push(V(dx * r, 0.1 + rise * Math.sin(Math.PI * Math.pow(t, 0.8)) - 0.04 * t + (big ? 0 : 0.08 * t), dz * r)); }
        blade(pts, big ? 0.25 : 0.2, V(dz, 0, -dx), (_p, o, _u, v) => { o.a = CUP; o.b = ROOT; o.w = sstep(0.18, 1, v); }, rows);
      }
      const NR = gm ? 12 : ROOTS;
      for (let i = 0; i < NR; i++) {
        // (the Greatmaw's are a skirt it walks on: more of them, thicker, a knee each, long and short by turns)
        const a = ((i + 0.5) / NR) * TAU + 0.2, dx = Math.sin(a), dz = Math.cos(a), wig = i % 2 ? 0.07 : -0.07, far = gm ? (i % 2 ? 0.9 : 1.12) : 1, knee = gm ? 0.08 : 0, at = (r: number, y: number, k: number): THREE.Vector3 => V(dx * r * far + dz * wig * k, y, dz * r * far - dx * wig * k);
        S.tube([at(0.26, 0.06 + knee * 0.5, 0), at(0.5, 0.1 + knee, 1), at(0.76, 0.05 + knee * 0.3, -0.6), at(1.0, 0.012, 0.4)], (t) => lerp(gm ? 0.08 : 0.062, 0.014, Math.pow(t, 0.8)), 5, gm && hull ? 3 : S.n(gm ? 6 : 7, 4), {
          skin: (_p, o, _u, v) => { o.a = RING; o.b = ROOT; o.w = sstep(0.2, 1, v); }, col: (_p, u, v) => mix(mix(L.root, 0x3c2c20, 0.5 - 0.5 * Math.cos(u * TAU)), mix(L.root, 0xe0c890, 0.5), sstep(0.6, 1, v)),
        });
      }

      // ---- the stalk, thorned
      const stalkSkin: Skin = (p, o) => {
        if (p.y < Z(0.85)) { o.a = S1; o.b = S0; o.w = sstep(Z(Y1 - 0.14), Z(Y1 + 0.14), p.y); }
        else if (p.y < Z(1.33)) { o.a = S2; o.b = S1; o.w = sstep(Z(Y2 - 0.14), Z(Y2 + 0.14), p.y); }
        else { o.a = HEAD; o.b = S2; o.w = sstep(ZH - 0.13, ZH + 0.01, p.y); }
      };
      if (!gm) S.tube([V(0, 0.12, 0), V(0, 0.55, 0), V(0, 1.0, 0), V(0, YH - 0.17, 0)], (t) => lerp(0.13, 0.1, t) + 0.05 * Math.pow(1 - t, 5), S.n(12, 7), S.n(14, 8), {
        skin: stalkSkin, col: (_p, u) => mix(L.stalkDark, mix(L.stalk, 0xc8f08a, 0.25 * sstep(0.8, 1, -Math.cos(u * TAU))), sstep(-0.7, 0.6, -Math.cos(u * TAU))),
      });
      else {
        // the Greatmaw's trunk: a dark core with three thick vines wound round it, a turn and three quarters from the bulb to the head
        S.tube([V(0, 0.12, 0), V(0, Z(0.55), 0), V(0, Z(1.0), 0), V(0, ZH - 0.17, 0)], (t) => lerp(0.12, 0.09, t), S.n(6, 4), S.n(6, 4), { skin: stalkSkin, col: L.stalkDark });
        for (let k = 0; k < 3; k++) {
          const a0 = (k / 3) * TAU, n = hull ? 8 : 12, pts: THREE.Vector3[] = [];
          for (let j = 0; j <= n; j++) { const t = j / n, y = Z(lerp(0.1, YH - 0.15, t)), a = a0 + t * TAU * 1.75, r = lerp(0.125, 0.09, t) + 0.03 * Math.pow(1 - t, 4); pts.push(V(Math.sin(a) * r, y, Math.cos(a) * r)); }
          const lit = [0, 0.12, -0.1][k];
          S.tube(pts, (t) => lerp(0.09, 0.062, t) + 0.035 * Math.pow(1 - t, 5), S.n(7, 5), S.n(n * 1.5, n), {
            skin: stalkSkin, col: (_p, u) => { const c = -Math.cos(u * TAU); return mix(mix(L.stalkDark, 0x183a18, 0.3), mix(mix(L.stalk, 0xc8f08a, lit > 0 ? lit : 0), 0x2a6a28, lit < 0 ? -lit * 2 : 0), sstep(-0.6, 0.7, c)); },
          });
        }
      }
      if (!hull) [[0.42, 2.2], [0.66, -0.9], [0.88, 1.1], [1.08, -2.3], [1.26, 0.2]].forEach(([y, a]) => cone(V(Math.sin(a) * (gm ? 0.15 : 0.105), Z(y), Math.cos(a) * (gm ? 0.15 : 0.105)), V(Math.sin(a), 0.7, Math.cos(a)), 0.12, 0.038, mix(L.stalk, 0xd8f08a, 0.3), stalkSkin));

      // ---- the two whips: thorned, a leaf at the tip
      for (const sd of [1, -1]) {
        const n = sd > 0 ? 'L' : 'R', LB = rb.boneIndex('leaf' + n), W1 = rb.boneIndex(`w${n}1`), W2 = rb.boneIndex(`w${n}2`);
        const pts = WHIP.map(([x, y, z]) => V(x * sd, y, z)), curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
        const at = (v: number, o: { a: number; b: number; w: number }): void => { if (v < 0.5) { o.a = W1; o.b = LB; o.w = sstep(1 / 3 - 0.09, 1 / 3 + 0.09, v); } else { o.a = W2; o.b = W1; o.w = sstep(2 / 3 - 0.09, 2 / 3 + 0.09, v); } };
        S.tube(pts, (t) => lerp(gm ? 0.05 : 0.046, gm ? 0.026 : 0.022, t), S.n(7, 5), S.n(12, 6), { skin: (_p, o, _u, v) => at(v, o), col: (_p, u) => mix(L.stalkDark, L.stalk, sstep(-0.6, 0.6, Math.cos(u * TAU))) });
        if (near) [0.22, 0.42, 0.6, 0.78].forEach((v, i) => { const c = curve.getPoint(v), up = i % 2 === 0; cone(c, V(sd * (up ? -0.5 : 0.7), up ? 1 : -0.8, 0.2), 0.07, 0.022, mix(L.stalk, 0xd8f08a, 0.3), v < 1 / 3 ? LB : v < 2 / 3 ? W1 : W2, 4); });
        const tip = pts[3], dir = V(sd * 0.6, 0.8, 0.05).normalize(), rows = S.n(6, 4);
        blade(Array.from({ length: rows + 1 }, (_, j) => tip.clone().addScaledVector(dir, (j / rows) * 0.34 - 0.02)), 0.1, V(sd * 0.8, -0.6, 0), W2, rows);
      }

      if (gm) for (const sd of [1, -1]) {
        // ---- the Greatmaw's upper arms, thorned, a broad leaf at the end; a hibiscus at each shoulder
        const n = sd > 0 ? 'L' : 'R', U1 = rb.boneIndex(`u${n}1`), U2 = rb.boneIndex(`u${n}2`);
        const pts = ARM.map(([x, y, z]) => V(x * sd, Z(y), z)), curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
        const at = (v: number, o: { a: number; b: number; w: number }): void => { if (v < 0.5) { o.a = U1; o.b = S1; o.w = sstep(1 / 3 - 0.09, 1 / 3 + 0.09, v); } else { o.a = U2; o.b = U1; o.w = sstep(2 / 3 - 0.09, 2 / 3 + 0.09, v); } };
        S.tube(pts, (t) => lerp(0.05, 0.026, t), S.n(7, 5), S.n(12, 6), { skin: (_p, o, _u, v) => at(v, o), col: (_p, u) => mix(L.stalkDark, L.stalk, sstep(-0.6, 0.6, Math.cos(u * TAU))) });
        if (near) [0.25, 0.45, 0.65, 0.82].forEach((v, i) => { const c = curve.getPoint(v), up = i % 2 === 0; cone(c, V(sd * (up ? -0.4 : 0.6), up ? 1 : -0.8, 0.25), 0.07, 0.022, mix(L.stalk, 0xd8f08a, 0.3), v < 1 / 3 ? S1 : v < 2 / 3 ? U1 : U2, 4); });
        const tip = pts[3], dir = V(sd * 0.75, 0.45, 0.2).normalize(), rows = S.n(6, 4);
        blade(Array.from({ length: rows + 1 }, (_, j) => tip.clone().addScaledVector(dir, (j / rows) * 0.36 - 0.02)), 0.12, V(sd * 0.5, -0.8, 0.2), U2, rows);
        if (!hull && !L.petal) {
          // the hibiscus (the rare wears its collar of petals instead): five broad petals, coral going gold to the eye, and a stamen standing out of it
          const c = V(sd * 0.22, 0.9, 0.07), face = V(sd * 0.8, 0.15, 0.6).normalize(), fm = basis(c, face, V(0, 1, 0));
          for (let k = 0; k < 5; k++) {
            const a = (k / 5) * TAU + 0.3, pd = V(Math.cos(a), 0, Math.sin(a));
            S.ball([0, 0, 0], [0.12, 0.024, 0.085], S.n(7, 5), S.n(4, 3), { col: (p) => mix(0xffd44a, mix(0xf03a64, 0xff5a6e, 0.5 + 0.5 * Math.sin(a * 3)), sstep(-0.06, 0.04, p.x)), skin: S1, m: fm.clone().multiply(M(pd.x * 0.1, 0.01, pd.z * 0.1, 0, -a, 0.25)), shape: (d, p) => { p.z *= 1 - 0.35 * Math.max(0, -d.x); } });
          }
          S.tube([c.clone().addScaledVector(face, 0.01), c.clone().addScaledVector(face, 0.09).add(V(0, 0.02, 0))], (t) => lerp(0.01, 0.006, t), 5, 2, { col: hot(0xffe070, 0.15), skin: S1 });
          if (near) S.ball([0, 0, 0], 0.018, 6, 3, { col: hot(0xffc030, 0.3), skin: S1, m: M(c.x + face.x * 0.095, c.y + face.y * 0.095 + 0.02, c.z + face.z * 0.095) });
        }
      }

      // ---- the head. A green calyx where the stalk meets it, the hinge knobs
      S.ball([0, -0.18, -0.08], [0.2, 0.14, 0.18], S.n(10, 6), S.n(6, 4), { col: (p) => mix(L.stalkDark, L.stalk, sstep(-0.3, -0.1, p.y)), skin: HEAD, m: HM });
      if (!hull) for (const sd of [1, -1]) S.ball([sd * HX * 0.84, 0, -0.06], 0.055, 7, 4, { col: L.gum, skin: HEAD, m: HM });
      if (L.petal) for (let i = 0; i < 7; i++) {
        // the Bloomvine's collar: petals standing round the back of its head
        const a = (i / 7) * TAU, dir = V(Math.sin(a), Math.cos(a), -0.35).normalize();
        S.ball([0, 0.2, 0], [0.12, 0.24, 0.03], S.n(8, 5), S.n(6, 4), { col: (p) => mix(hot(L.petal, 0.1), 0xff7ab0, sstep(0.1, 0.42, p.y)), skin: HEAD, m: frame(hp(dir.x * 0.16, dir.y * 0.16, -0.16), dir), shape: (d, p) => { if (d.y > 0) p.x *= 1 - d.y * 0.7; } });
      }
      // (the Greatmaw's mouth is lined with glowing sap)
      const floor = gm ? hot(L.floor, 0.5) : new THREE.Color(L.floor);
      // the upper lip: a dome, its underside the roof of the mouth
      S.ball([0, 0, HC], [HX, HY, HZ], S.n(26, 12), S.n(13, 7), {
        skin: TOP, m: HM, shape: (d, p) => { if (d.y < 0) p.y *= 0.1; else p.y *= 1 + 0.14 * (1 - Math.abs(d.x)) * (1 - 0.4 * d.z); },
        col: (p) => {
          const dy = p.y / HY, fz = (p.z - HC) / HZ, rr = Math.hypot(p.x / HX, fz);
          if (dy < -0.002) return rr > 0.9 ? new THREE.Color(L.head) : gm ? mix(hot(0xffd040, 0.35), mix(L.head, 0x5a0a28, 0.4), sstep(0.7, 0.88, rr)) : mix(mix(0xe0607a, 0x7a1836, sstep(0.2, -0.7, fz)), floor, sstep(0.62, 0.86, rr));
          const sheen = sstep(0.5, 0.62, dy) * (1 - sstep(0.8, 0.94, dy)) * sstep(-0.3, 0.5, fz + (p.x / HX) * 0.5);
          return mix(mix(L.headDark, L.head, sstep(0.02, 0.4, dy)), L.headLit, 0.6 * sheen);
        },
      });
      // (the Greatmaw's ink line leaves out what its lips hide or what stands inside them: the gum, the sap, the teeth)
      const inner = !(gm && hull);
      if (inner) S.torus([HX * 0.985, HZ * 0.985], [0.024, 0.024], S.n(26, 12), 5, { col: L.gum, skin: TOP, m: M(0, ZH + 0.002, HC) });
      // the lower jaw: a bowl, its top the floor of the mouth; the tongue
      const JX = 0.4, JY = 0.25, JZ = 0.42, JC = 0.19;
      S.ball([0, -0.02, JC], [JX, JY, JZ], S.n(26, 12), S.n(13, 7), {
        skin: JAW, m: HM, shape: (d, p) => { if (d.y > 0) p.y *= 0.1; },
        col: (p) => {
          const dy = (p.y + 0.02) / JY, fz = (p.z - JC) / JZ, rr = Math.hypot(p.x / JX, fz);
          return dy > 0.002 ? (rr > 0.9 ? new THREE.Color(L.head) : gm ? mix(floor, hot(0xffe890, 0.5), sstep(0.5, 0.05, rr)) : mix(mix(0xe0607a, 0x7a1836, sstep(0.2, -0.7, fz)), floor, sstep(0.5, 0.84, rr))) : mix(L.head, L.headDark, sstep(-0.25, -0.95, dy));
        },
      });
      if (!gm) S.ball([0, 0.012, JC + 0.04], [0.2, 0.065, 0.3], S.n(12, 7), S.n(6, 4), { skin: JAW, m: HM, col: (p) => mix(mix(L.tongue, 0xffc0cc, sstep(0.25, 0.5, p.z)), 0xc85a7a, sstep(0.03, 0, Math.abs(p.x)) * 0.7) });
      else {
        // a pool of sap in the bowl, and strings of it from the roof to the floor that draw out long as the jaws part
        if (!hull) S.ball([0, 0.004, JC + 0.02], [0.28, 0.05, 0.3], S.n(12, 7), S.n(6, 4), { skin: JAW, m: HM, col: (p) => mix(hot(0xffe070, 0.6), hot(0xffa018, 0.35), sstep(0.1, 0.28, Math.hypot(p.x, p.z - JC))) });
        if (!hull) for (const [x, z, r] of [[-0.2, 0.34, 0.016], [0.06, 0.46, 0.012], [0.22, 0.3, 0.018]] as const)
          S.tube([hp(x, -0.012, z), hp(x * 1.02, 0, z), hp(x, 0.012, z)], (t) => r * (0.75 + 0.6 * Math.pow(Math.abs(t - 0.5) * 2, 2)), 6, 6, { col: hot(0xffc838, 0.45), skin: (_p, o, _u, v) => { o.a = TOP; o.b = JAW; o.w = v; } });
      }
      // teeth: long and short by turns, the upper row hanging, the lower standing between them
      const tooth = 0xfff4dc, nU = hull ? 5 : gm ? 11 : 9, nL = hull ? 4 : gm ? 10 : 8, tk = gm ? 1.2 : 1;
      if (inner) for (let i = 0; i < nU; i++) { const a = lerp(-1.75, 1.75, i / (nU - 1)), long = i % 2 === 0; cone(hp(Math.sin(a) * HX * 0.84, 0, HC + Math.cos(a) * HZ * 0.84), V(Math.sin(a) * 0.14, -1, Math.cos(a) * 0.14), (long ? 0.21 : 0.13) * tk * (1 - 0.2 * Math.abs(a) / 1.75), 0.045, tooth, TOP, fine ? 6 : 5); }
      if (inner) for (let i = 0; i < nL; i++) { const a = lerp(-1.55, 1.55, i / (nL - 1)), long = i % 2 === 1; cone(hp(Math.sin(a) * JX * 0.82, -0.02, JC + Math.cos(a) * JZ * 0.82), V(Math.sin(a) * 0.1, 1, Math.cos(a) * 0.1), (long ? 0.22 : 0.15) * tk, 0.046, tooth, JAW, fine ? 6 : 5); }
      // the Greatmaw's crown: two horn crystals on the dome, pale, cut in six faces
      if (gm) for (const sd of [1, -1]) {
        const at = hp(sd * 0.17, HY * 0.96, HC - 0.06), up = V(sd * 0.22, 1, -0.1).normalize();
        S.loft([{ y: -0.03, rx: 0.07 }, { y: 0.05, rx: 0.085 }, { y: 0.12, rx: 0.075 }, { y: 0.2, rx: 0.006 }], 6, { exact: true, col: (p) => mix(0xd8c49a, 0xfff6e2, sstep(-0.02, 0.12, p.y)), skin: TOP, m: frame(at, up, sd * 0.4) });
      }
      // two eyes standing on the lip (none on the Greatmaw)
      if (!gm) for (const sd of [1, -1]) {
        const c = hp(sd * 0.16, HY + 0.125, 0.2), d = V(sd * 0.2, 0.12, 0.97).normalize(), er = 0.095;
        S.ball([c.x, c.y - er * 0.85, c.z - 0.01], [er * 0.95, er * 1.0, er * 0.95], S.n(9, 6), S.n(5, 3), { col: L.head, skin: TOP });
        S.ball([c.x, c.y, c.z], er, S.n(14, 8), S.n(9, 5), { col: 0xfff6ee, skin: TOP });
        if (hull) continue;
        S.ball([0, 0, 0], [er * 0.7, er * 0.3, er * 0.74], S.n(12, 7), 3, { col: (p) => mix(L.iris, 0x7a1c14, sstep(0.3, 0.7, Math.hypot(p.x, p.z) / er)), skin: TOP, m: frame(c.clone().addScaledVector(d, er * 0.76), d), v1: 0.5 });
        S.ball([0, 0, 0], [er * 0.34, er * 0.3, er * 0.4], 8, 2, { col: 0x1a0a0c, skin: TOP, m: frame(c.clone().addScaledVector(d, er * 0.85), d), v1: 0.5 });
        if (near) S.ball([c.x + d.x * er * 0.92 + 0.028, c.y + d.y * er * 0.92 + 0.034, c.z + d.z * er * 0.92], er * 0.2, 5, 3, { col: hot(0xffffff, 0.15), skin: TOP });
      }
      const g = S.build();
      if (K !== 1) g.scale(K, K, K);
      return g;
    };
    const built = sculptRig(rb, make, { bounds: new THREE.Sphere(V(0, (0.9 + (ZH - YH) / 2) * K, 0.3 * K), (2.2 + (ZH - YH) / 2) * K), reach: 0.3 * K, phoneQ: gm ? 0.46 : 0.62, farQ: 0.35, hullQ: gm ? 0.42 : 0.6, farAt: 18 * Math.sqrt(K), outlineTo: 16 * Math.sqrt(K) });
    cache.set(key, built);
    rig = built.clone();
  }

  const B = rig.bones, glow = glowOf(rig);
  let duck = 0;
  return {
    rig, root: rig.root, height: (1.9 + ZH - YH) * K, span: 2.7 * K, mid: 0.2 * K, faceSpan: 1.5 * K, faceY: (1.4 + ZH - YH) * K,
    update(dt, s) {
      const d = drive(s), t = s.time, alive = s.dead < 0;
      duck = toward(duck, alive && s.sp === 'duck' ? 1 : 0, 3.5, dt);
      // (the Greatmaw's head is drawn a fifth bigger on its bone: the concept's head is a third of its height)
      let bend = 0.22 + Math.sin(t * 1.5) * 0.06, open = 0.34 + Math.sin(t * 2.2) * 0.06, side = Math.sin(t * 0.9) * 0.12, headP = 0, headR = 0, puff = gm ? 1.22 : 1;
      // the whips: lift (up is +), fwd (swung to the front), curl (their ends turned in); the root ring's rise and width
      let lift = 0, fwd = 0, curl = 0, sway = 1, ringUp = 0, ringW = 1, ringTurn = 0;
      if (s.aggro) { bend = 0.3; open = 0.5 + Math.sin(t * 6) * 0.08; lift = 0.12; }
      // (the Greatmaw's chomp is the bite, its vine lash a two-armed slam ahead, its thorns a burst)
      const atk = gm && s.atk ? ({ heavy: 'lunge', slam: 'lash', burst: 'thorns' } as Record<string, string>)[s.atk] ?? s.atk : s.atk;
      if (atk) {
        const w = Math.max(0, -d), st = Math.max(0, d);
        if (atk === 'lash') {
          // every arm drawn up and back, then brought down together ahead of it, the head thrown after them
          lift = 0.95 * w - 1.1 * st; fwd = -0.3 * w + 0.95 * st; curl = -0.35 * w + 0.6 * st; sway = 1 - Math.max(w, st);
          bend = -0.25 * w + 0.45 * st; headP = -0.2 * w + 0.3 * st; open = lerp(open, 0.8, w) - 0.5 * st;
        } else if (atk === 'thorns') {
          // drawn in tight, then flung open: arms out, roots reared and spread, the mouth wide
          lift = -0.5 * w + 0.55 * st; curl = 0.6 * w - 0.5 * st; fwd = -0.4 * st; sway = 1 - Math.max(w, st);
          ringUp = 0.3 * st; ringW = lerp(lerp(1, 0.8, w), 1.3, st); ringTurn = 0.3 * st; bend = 0.1 * w - 0.2 * st; headP = -0.4 * st; open = lerp(open, 0.05, w) + st * 0.9; puff *= 1 - 0.06 * w + 0.08 * st;
        } else if (atk === 'cast') {
          // the tangle: roots rear out of the soil, open, while the whips rise; then the ring snaps shut, the whips slam down, the jaws clamp
          const up = s.atkPhase === 0 ? easeOut(s.atkU) : s.atkPhase === 1 ? 1 : 1 - ease(s.atkU), shut = s.atkPhase === 0 ? 0 : s.atkPhase === 1 ? easeOut(sat(s.atkU * 2.5)) : 1 - ease(sat(s.atkU * 1.4));
          ringUp = 0.5 * up + 0.08 * shut; ringW = lerp(lerp(1, 1.15, up), 0.4, shut); ringTurn = 0.5 * shut;
          lift = lerp(0.75 * up, -1.0, shut); fwd = 0.5 * shut; curl = lerp(-0.25 * up, 0.7, shut); sway = 1 - up;
          bend = lerp(lerp(bend, 0.08, up), 0.5, shut); headP = 0.3 * up + 0.5 * shut; open = lerp(lerp(open, 0.75, up), 0.03, shut);
        } else if (atk === 'ranged') {
          // the spit: rears back, mouth shut and full, then throws its head forward, open
          bend = -0.3 * w + 0.38 * st; headP = -0.25 * w + 0.2 * st; open = lerp(open, 0.08, w) + st * 0.95; puff *= 1 + 0.1 * w; lift = 0.3 * w - 0.2 * st;
        } else if (atk === 'spin' || atk === 'heavy' || atk === 'special1') {
          lift = 0.7 * w - 1.0 * st; fwd = 0.6 * st; bend = 0.1 - w * 0.2; open = 0.7; side = (s.atkPhase === 1 ? ease(s.atkU) * 2 - 1 : -w) * 0.9;
        } else {
          // the bite: back, wide open, then down on the hero and shut
          bend = -0.3 * w + 0.85 * st; headP = 0.65 * st - 0.2 * w; open = w * 1.0 + (s.atkPhase === 1 ? 1 - s.atkU : 0) * 0.9; lift = 0.5 * w - 0.4 * st;
        }
      }
      if (s.stagger && alive) { bend = -0.5; headP = -0.6; open = 0.9; lift = 0.35; headR = Math.sin(t * 9) * 0.1; }
      let b0 = bend * 0.6, b1 = bend * 0.8, b2 = bend * 0.9, hx = -bend * 1.9 + 0.1 + headP, cupY = 0, cupW = 1, cupH = 1, sy = 1, wide = 1, hs = puff;
      if (!alive) {
        // wilted: the stalk over, the head on the ground, the whips fallen
        const u = ease(sat(s.dead / 0.7));
        b0 = lerp(b0, 0.8, u); b1 = lerp(b1, 0.7, u); b2 = lerp(b2, 0.4, u); hx = lerp(hx, -1.4, u); headR = 0.25 * u; open = lerp(open, 0.12, u); side *= 1 - u;
        lift = lerp(lift, -1.15, u); curl = 0.3 * u; sway = 1 - u; cupH = 1 - 0.5 * u;
      }
      if (duck > 0) {
        // into the bulb: the stalk draws down, the leaves close round the head
        const k = ease(duck), kk = k * k;
        b0 *= 1 - k; b1 *= 1 - k; b2 *= 1 - k; side *= 1 - k; hx = lerp(hx, 0, k); open = lerp(open, 0.02, k);
        sy = lerp(1, 0.28, kk); wide = 1 + 0.2 * kk; hs *= lerp(1, 0.62, k) * (1 + 0.025 * k * Math.sin(t * 3)); cupY = 0.5 * k; cupW = lerp(1, 0.5, k); lift = lerp(lift, -0.7, k); sway *= 1 - 0.6 * k;
      }
      B.s0.rotation.set(b0, 0, side * 0.5); B.s1.rotation.set(b1, 0, side * 0.6); B.s2.rotation.set(b2, 0, side * 0.4);
      B.s0.scale.set(wide, sy, wide);
      B.head.rotation.set(hx, side * 0.6, headR); B.head.scale.set(hs / wide, hs / sy, hs / wide);
      B.top.rotation.x = -open; B.jaw.rotation.x = open * 0.8;
      for (const sd of [1, -1]) {
        const n = sd > 0 ? 'L' : 'R', ph = t * 1.8 + (sd > 0 ? 0 : 1.3);
        B['leaf' + n].rotation.set(0, -sd * fwd, sd * (lift + Math.sin(ph) * 0.08 * sway));
        B[`w${n}1`].rotation.set(0, -sd * fwd * 0.5, sd * (curl * 0.7 + Math.sin(ph - 0.9) * 0.12 * sway));
        B[`w${n}2`].rotation.set(0, 0, sd * (curl + Math.sin(ph - 1.8) * 0.18 * sway));
        // (the Greatmaw's upper arms move with the whips, a beat behind)
        if (gm) { B[`u${n}1`].rotation.set(0, -sd * fwd * 0.8, sd * (lift * 0.8 + Math.sin(ph - 0.6) * 0.1 * sway)); B[`u${n}2`].rotation.set(0, 0, sd * (curl * 0.8 + Math.sin(ph - 1.5) * 0.16 * sway)); }
      }
      B.cup.position.y = cupY * K; B.cup.scale.set(cupW, cupH, cupW);
      B.ring.position.y = ringUp * K; B.ring.scale.set(ringW, 1, ringW); B.ring.rotation.y = ringTurn;
      affixGlow(glow, s);
      rig.update(dt);
    },
  };
}

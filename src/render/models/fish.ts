// Fish, sculpted: one body lofted nose to tail over the old spine (body, s0..sN), a lower jaw that opens
// on a real mouth with teeth in both rows, ball eyes under a brow (painted ones on the Pufferpop), bladed
// fins with thickness, and what each kind is known by: the Snapjaw's underbite and spined back, the
// Pufferpop's ball of spines, the Reef Eel's frill, the Tigerfin's stripes and tall fin, the Kelp
// Stalker's leaves, the Trench Angler's needle teeth and lure. One skinned body with a far body and an
// ink line (creatureKit).
//
// The two fish bosses are built the same way. The Pearl Warden, Last Guard of the Drowned Kings: a great
// coelacanth in mother-of-pearl, a beaked spear of a snout, a ruff of pearl shells round its head under a
// tall pink crystal crest, a great pearl set in its brow in gold, pearl plates down its back, gold bands, and
// long fins in pink and violet that trail like banners. Old Hunger, the Tide-Eater: a leviathan, half
// angler and half whale, dark teal and barnacled, a vast maw of uneven ivory teeth over a pleated throat,
// three small pale eyes a side under heavy brows, glowing sea-green scars, a cluster of glowing lures off its
// brow, a ridge of violet spines, torn fins and a whale's flukes.
//
// States through CreatureInput: `sp` 'flop' (on its side on the sand, slapping, gasping), 'hopback' (the
// arc home to the water), 'reel' (thrashing on the line), the breach ('lunge': coiled, then thrown
// straight with the jaw wide), stagger, dead (belly up); `ward` and `frenzy` are a rim of light.

import * as THREE from 'three';
import { RigBuilder, type Rig } from '../rig';
import type { Creature } from './creatures';
import { M, Sculpt, cr, lerp, mix, sstep, type Col, type Skin } from './sculpt';
import { affixGlow, basis, drive, ease, fan as kitFan, frame, glowOf, hot, paintedEye, sat, sculptRig, toward, type FanOpts, type Lod, type Surf } from './creatureKit';

const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const cache = new Map<string, Rig>();

type Kind = 'snapper' | 'puffer' | 'eel' | 'shark' | 'leafy' | 'angler' | 'warden' | 'leviathan';
export interface FishLook {
  kind: Kind;
  a: number; b: number; belly: number; fin: number; fin2: number;
  /** length, height and width (m), and how many bones the tail swims on */
  len: number; tall: number; wide: number; segs: number;
  /** how far the jaw drops (rad at full gape) */
  jaw: number;
  /** the body's outline nose to tail: half width (of wide / 2), back and belly (of tall / 2) */
  hw: number[]; up: number[]; dn: number[];
  /** the mouth: where it starts and where the jaw hinges (0 nose .. 1 tail), how far under the middle its line lies (of tall), how far the jaw juts past the nose */
  snout: number; hinge: number; mouthY: number; jut: number;
  /** teeth a side in each row, their length (of tall), and the lower row's against the upper's */
  teeth: number; tooth: number; lower: number;
  eye: number; eyeR: number; eyeS: number; brow: number;
  glow?: number;
}
export const FISH: Record<string, FishLook> = {
  snapper: { kind: 'snapper', a: 0x2fae5c, b: 0x147a4a, belly: 0xf8c822, fin: 0x1e9a78, fin2: 0xf2d23a, len: 1.0, tall: 0.55, wide: 0.48, segs: 2, jaw: 1.2,
    hw: [0.5, 0.92, 1.0, 0.95, 0.72, 0.4, 0.16], up: [0.42, 0.85, 1.0, 0.95, 0.7, 0.38, 0.18], dn: [0.5, 0.9, 1.0, 0.92, 0.66, 0.34, 0.16],
    snout: 0, hinge: 0.24, mouthY: 0.06, jut: 0.07, teeth: 4, tooth: 0.1, lower: 1.5, eye: 0xf08a1e, eyeR: 0.115, eyeS: 0.15, brow: 0.6 },
  puffer: { kind: 'puffer', a: 0xf8d04a, b: 0xe8a82e, belly: 0xfff6e0, fin: 0xf6b03a, fin2: 0xffe08a, len: 0.9, tall: 0.75, wide: 0.72, segs: 1, jaw: 0.5,
    hw: [0.42, 0.86, 1.0, 1.0, 0.86, 0.56, 0.2], up: [0.42, 0.86, 1.0, 1.0, 0.84, 0.52, 0.2], dn: [0.42, 0.86, 1.0, 1.0, 0.84, 0.52, 0.2],
    snout: 0, hinge: 0.06, mouthY: 0.1, jut: 0, teeth: 0, tooth: 0, lower: 1, eye: 0xe8962c, eyeR: 0.13, eyeS: 0.1, brow: 0 },
  eel: { kind: 'eel', a: 0x4a6cd0, b: 0x2c4aa6, belly: 0xa9c4f4, fin: 0xf6c63a, fin2: 0xffe27a, len: 2.6, tall: 0.34, wide: 0.24, segs: 5, jaw: 1.0,
    hw: [0.5, 1.25, 0.95, 0.92, 0.86, 0.7, 0.3], up: [0.5, 1.3, 0.98, 0.92, 0.85, 0.68, 0.3], dn: [0.62, 1.2, 0.95, 0.9, 0.85, 0.68, 0.3],
    snout: 0, hinge: 0.1, mouthY: 0.08, jut: -0.004, teeth: 4, tooth: 0.12, lower: 0.6, eye: 0xf2b23a, eyeR: 0.2, eyeS: 0.07, brow: 0.5 },
  shark: { kind: 'shark', a: 0x6b76ac, b: 0x4a548c, belly: 0xf2f2fa, fin: 0x4f5a92, fin2: 0x6b76ac, len: 3.0, tall: 0.75, wide: 0.62, segs: 3, jaw: 1.0,
    hw: [0.28, 0.82, 1.0, 0.96, 0.74, 0.42, 0.14], up: [0.2, 0.74, 1.0, 0.98, 0.76, 0.42, 0.14], dn: [0.24, 0.84, 1.0, 0.94, 0.7, 0.38, 0.13],
    snout: 0.055, hinge: 0.2, mouthY: 0.2, jut: -0.045, teeth: 7, tooth: 0.065, lower: 0.8, eye: 0x20222e, eyeR: 0.085, eyeS: 0.12, brow: 0.6 },
  stalker: { kind: 'leafy', a: 0x7c8630, b: 0x4a5a20, belly: 0xbdb656, fin: 0x62742a, fin2: 0x98a63a, len: 1.8, tall: 0.5, wide: 0.3, segs: 3, jaw: 0.8,
    hw: [0.22, 0.6, 0.95, 1.0, 0.86, 0.56, 0.2], up: [0.16, 0.5, 0.92, 1.0, 0.84, 0.5, 0.18], dn: [0.2, 0.56, 0.92, 1.0, 0.82, 0.48, 0.18],
    snout: 0, hinge: 0.2, mouthY: 0.03, jut: 0.004, teeth: 6, tooth: 0.07, lower: 0.9, eye: 0xf0b020, eyeR: 0.1, eyeS: 0.225, brow: 0.7 },
  angler: { kind: 'angler', a: 0x3c2c70, b: 0x221848, belly: 0x4c3280, fin: 0x5a3c8c, fin2: 0x7a58b0, len: 2.0, tall: 1.1, wide: 0.92, segs: 2, jaw: 1.6,
    hw: [0.62, 0.98, 1.0, 0.9, 0.62, 0.36, 0.2], up: [0.5, 0.92, 1.0, 0.9, 0.6, 0.36, 0.26], dn: [0.62, 1.0, 1.02, 0.9, 0.58, 0.34, 0.24],
    snout: 0, hinge: 0.27, mouthY: 0.03, jut: 0.03, teeth: 6, tooth: 0.13, lower: 1.0, eye: 0x9adcd0, eyeR: 0.06, eyeS: 0.2, brow: 0.8, glow: 0x5af0d8 },
  warden: { kind: 'warden', a: 0xdccaf6, b: 0x9682d2, belly: 0xfff4fa, fin: 0xff8cc8, fin2: 0xa478e6, len: 5.6, tall: 1.9, wide: 1.5, segs: 4, jaw: 0.6,
    hw: [0.4, 0.86, 1.0, 0.96, 0.76, 0.46, 0.22], up: [0.36, 0.84, 1.0, 0.96, 0.74, 0.44, 0.24], dn: [0.44, 0.88, 1.0, 0.94, 0.7, 0.4, 0.2],
    snout: 0.02, hinge: 0.17, mouthY: 0.16, jut: -0.02, teeth: 0, tooth: 0, lower: 1, eye: 0xb24ad8, eyeR: 0.11, eyeS: 0.13, brow: 0.45, glow: 0xffd0f4 },
  tideeater: { kind: 'leviathan', a: 0x2e5260, b: 0x1a2c3c, belly: 0x8c88aa, fin: 0x5a62b4, fin2: 0xa48ae6, len: 16, tall: 5.2, wide: 4.6, segs: 5, jaw: 0.9,
    hw: [0.74, 0.98, 1.0, 0.86, 0.6, 0.34, 0.18], up: [0.56, 0.92, 1.0, 0.86, 0.56, 0.32, 0.2], dn: [0.82, 1.0, 1.0, 0.8, 0.5, 0.28, 0.16],
    snout: 0, hinge: 0.33, mouthY: 0.02, jut: 0.03, teeth: 8, tooth: 0.085, lower: 1.0, eye: 0xf2ead0, eyeR: 0.095, eyeS: 0.1, brow: 0.9, glow: 0x6af0b0 },
};

/** how far the Pearl Warden leans back from level (rad, nose up): upright, but tipped level and a little down through its charge */
export const WARDEN_UPRIGHT = 0.95;
export function wardenLean(atk: string | null, phase: number, u: number): number {
  if (atk !== 'charge') return WARDEN_UPRIGHT;
  if (phase === 0) return lerp(WARDEN_UPRIGHT, -0.12, sstep(0.3, 1, u));
  if (phase === 1) return -0.12;
  return lerp(-0.12, WARDEN_UPRIGHT, sstep(0.15, 1, u));
}

export function fish(lookKey: string, rare: boolean): Creature {
  const L0 = FISH[lookKey] ?? FISH.snapper;
  const L: FishLook = rare ? { ...L0, a: 0xffd24a, b: 0xe0a020, fin: 0xf0b030, fin2: 0xfff0a0, glow: L0.glow ?? 0xffe07a } : L0;
  const N = L.segs, segLen = (L.len * 0.62) / N, headLen = L.len * 0.38, kind = L.kind;
  // nose to tail root, along z; s runs 0..1 over it
  const zN = headLen * 0.7, zT = -(headLen * 0.25 + N * segLen), zAt = (s: number): number => lerp(zN, zT, s);
  const ends = (s: number): number => Math.sqrt(sat(s / 0.045)) * Math.sqrt(sat((1 - s) / 0.03));
  const HW = (s: number): number => Math.max(1e-3, cr(L.hw, sat(s)) * L.wide * 0.5 * ends(s));
  const UP = (s: number): number => Math.max(1e-3, cr(L.up, sat(s)) * L.tall * 0.5 * ends(s));
  const DN0 = (s: number): number => Math.max(1e-3, cr(L.dn, sat(s)) * L.tall * 0.5 * ends(s));
  const my = L.mouthY * L.tall, puffer = kind === 'puffer';
  /** the belly line, cut away to the roof of the mouth between the snout and the hinge */
  const DN = (s: number): number => (puffer ? DN0(s) : lerp(DN0(s), Math.max(my, 0.004), sstep(L.snout - 0.03, L.snout + 0.015, s) * (1 - sstep(L.hinge - 0.02, L.hinge + 0.06, s))));
  const J0 = -headLen * 0.25, sFin = 0.3, zJaw = zAt(L.hinge + 0.03), VAULT = 0.42;
  const warden = kind === 'warden', lev = kind === 'leviathan';
  /** how far Old Hunger's nose and upper lip are drawn up over its maw, at s */
  const noseUp = (s: number): number => (lev ? L.tall * 0.14 * (1 - sstep(0, 0.08, s)) : 0);
  const pec = L.tall * (kind === 'shark' ? 0.95 : kind === 'leafy' ? 0.7 : kind === 'eel' ? 0.5 : puffer ? 0.36 : warden ? 0.95 : lev ? 0.72 : 0.62);
  const tailLen = kind === 'shark' ? L.tall : kind === 'leafy' ? L.len * 0.5 : kind === 'eel' ? L.tall * 1.5 : puffer ? L.tall * 0.36 : warden ? L.tall * 1.05 : lev ? L.tall * 1.2 : L.tall * 0.8;
  const key = `fish:${lookKey}:${rare}`;
  let rig = cache.get(key);
  if (rig) rig = rig.clone();
  else {
    const rb = new RigBuilder();
    rb.bone('root', null).bone('body', 'root', 0, 0, 0).bone('jaw', 'body', 0, -my, zJaw)
      .bone('finL', 'body', HW(sFin) * 0.85, -DN0(sFin) * 0.45, zAt(sFin)).bone('finR', 'body', -HW(sFin) * 0.85, -DN0(sFin) * 0.45, zAt(sFin));
    for (let i = 0; i < N; i++) rb.bone('s' + i, i === 0 ? 'body' : 's' + (i - 1), 0, 0, i === 0 ? J0 : -segLen);
    rb.bone('tail', 's' + (N - 1), 0, 0, -segLen);
    if (kind === 'angler' || lev) rb.bone('lure', 'body', 0, UP(0.2) * 0.9, zAt(0.2));
    const make = (q: number, lod: Lod): THREE.BufferGeometry => {
      const S = new Sculpt(q), near = lod === 'near', hull = lod === 'hull', fine = near && q > 0.7;
      const BODY = rb.boneIndex('body'), JAW = rb.boneIndex('jaw'), TAIL = rb.boneIndex('tail'), SEG = Array.from({ length: N }, (_, i) => rb.boneIndex('s' + i));
      /** the spine's weights for a point, by how far back it is */
      const spine: Skin = (p, o) => {
        const j = Math.min(N - 1, Math.max(0, Math.round((J0 - p.z) / segLen))), zj = J0 - j * segLen, h = segLen * 0.3;
        o.a = SEG[j]; o.b = j === 0 ? BODY : SEG[j - 1]; o.w = sstep(zj + h, zj - h, p.z);
      };
      const dark = mix(L.b, 0x0c0a18, 0.5), pale = mix(L.a, 0xffffff, 0.3), mouth = kind === 'angler' ? 0x5a1838 : lev ? 0x6a3050 : warden ? 0x4a2a6a : 0x8a2030, toothCol = kind === 'snapper' ? 0xf2e2b8 : kind === 'angler' ? 0xe8e0d0 : lev ? 0xf0dcae : 0xfff6e2;
      const gold = 0xe8b64a, pearl = (k: number): THREE.Color => mix(mix(0xfff8ff, 0xd8f0ff, 0.5 + 0.5 * Math.sin(k * 7.3)), 0xffd8f0, 0.5 + 0.5 * Math.sin(k * 4.1 + 1));
      const g = L.glow !== undefined ? hot(L.glow, 0.25) : hot(0xffffff, 0.2);
      /** a point on the body at s and round it (0 the back, toward +x), lifted, and the way it faces */
      const raw = (s: number, ang: number, out: THREE.Vector3): THREE.Vector3 => { const c = Math.cos(ang); return out.set(Math.sin(ang) * HW(s), c * (c >= 0 ? UP(s) : DN(s)), zAt(s)); };
      const _a = V(), _b = V(), _c = V(), _d = V();
      const surf = (s: number, ang: number, lift = 0): Surf => {
        raw(s, ang + 0.02, _a); raw(s, ang - 0.02, _b); raw(Math.min(0.999, s + 0.008), ang, _c); raw(Math.max(0.001, s - 0.008), ang, _d);
        const n = _a.sub(_b).cross(_c.sub(_d)).normalize().clone();
        return { p: raw(s, ang, V()).addScaledVector(n, lift), n };
      };
      /** a patch of paint over the body: from s0 to s1 along it and a0 to a1 round it, drawn to points at its ends */
      const patch = (s0: number, s1: number, aa: number, ab: number, col: Col, n = 6, lift = 0.004, skin: Skin = spine): void => {
        const a0 = Math.min(aa, ab), a1 = Math.max(aa, ab);
        S.grid(2, S.n(n, 3), (u, w, out) => { const k = Math.pow(Math.sin(Math.PI * Math.min(0.96, Math.max(0.04, u))), 0.6); out.copy(surf(lerp(s0, s1, 0.5 + (w - 0.5) * k), lerp(a0, a1, u), lift * (w === 0.5 ? 1 : 0.3)).p); }, { col, skin, flip: true });
      };
      /** a fin with thickness: `h` tall along its frame's y, `len` along z, swept back and drawn to a point; `spines` scallops its edge */
      const blade = (m: THREE.Matrix4, h: number, len: number, thick: number, sweep: number, col: Col, skin: Skin, spines = 0, seg = 8): void => {
        S.ball([0, h * 0.3, 0], [thick, h * 0.7, len], S.n(seg, 5), S.n(6, 4), {
          col, skin, m,
          shape: (d, p) => { if (d.y > 0) { const k = 1 - d.y * 0.78; p.x *= k; if (spines) p.y *= 1 + 0.22 * Math.abs(Math.sin((p.z / len) * spines)) * d.y; p.z = p.z * k - d.y * d.y * len * sweep; } },
        });
      };
      const fan = (m: THREE.Matrix4, len: number, spread: number, thick: number, lo: number, hi: number, skin: Skin, o: FanOpts = {}): void => kitFan(S, m, len, spread, thick, lo, hi, skin, o);
      /** a fin along the back from s0 to s1, `h(t)` tall, in `n` spines: its edge stands up at each and dips between */
      const crest = (s0: number, s1: number, h: (t: number) => number, n: number, lo: number, hi: number, dip = 0.66, sink = 0.05): void => {
        const rowsN = hull ? Math.max(4, n) : n * 2, pts: THREE.Vector3[] = [], hs: number[] = [];
        for (let k = 0; k <= rowsN; k++) { const t = k / rowsN, s = lerp(s0, s1, t), hh = Math.max(0.004, h(t) * (!hull && k % 2 === 0 ? dip : 1)); hs.push(hh); pts.push(V(0, UP(s) + hh * 0.5 - sink * L.tall, zAt(s))); }
        S.tube(pts, (t) => [L.tall * 0.03, hs[Math.round(t * rowsN)] * 0.5 + sink * L.tall], S.n(6, 4), rowsN, { col: (_p, u) => mix(lo, hi, sat(0.5 + 0.9 * Math.cos(u * TAU))), skin: spine, side: V(1, 0, 0) });
      };
      /** a kelp leaf: from `at` out along `dir`, trailing back, `len` long and `w` wide, thin along `face` */
      const leaf = (at: THREE.Vector3, dir: THREE.Vector3, len: number, w: number, wav: number, skin: Skin, face: THREE.Vector3, trail = 0.75): void => {
        const pts: THREE.Vector3[] = [], d = dir.clone().normalize(), rib = mix(L.fin, 0x2a3410, 0.45);
        for (let k = 0; k <= 5; k++) { const t = k / 5, q0 = at.clone().addScaledVector(d, len * t * (1 - 0.3 * t)); q0.z -= len * trail * t * t; q0.addScaledVector(face, Math.sin(t * 5 + wav) * len * 0.07 * t); pts.push(q0); }
        S.tube(pts, (t) => [0.008 + w * 0.05, Math.max(0.004, w * Math.pow(Math.sin(Math.PI * (0.04 + Math.pow(t, 0.72) * 0.96)), 1.15))], 8, S.n(10, 5), { col: (_p, u, v) => mix(mix(L.fin, L.fin2, v), rib, (1 - Math.abs(Math.cos(u * TAU))) * 0.6), skin, side: face });
      };
      const tooth = (at: THREE.Vector3, dir: THREE.Vector3, h: number, r: number, skin: Skin): void => {
        S.loft([{ y: -h * 0.15, rx: r }, { y: h * 0.5, rx: r * 0.66 }, { y: h, rx: r * 0.06 }], 5, { exact: true, col: (_p, _u, v) => (v < 0.3 ? mix(toothCol, mouth, kind === 'snapper' ? 0.8 : 0.25) : toothCol), skin, m: frame(at, dir) });
      };

      // ---- the body, nose to tail
      const rows = S.n(30, 12);
      const bodyCol = (x: number, y: number, z: number): THREE.Color | number => {
        const s = (zN - z) / (zN - zT), up = UP(s), dn = DN0(s);
        if (!puffer && s > L.snout - 0.01 && s < L.hinge + 0.02 && y < -my * 0.6 && Math.abs(x) < HW(s) * 0.9) return mouth;
        const bellyK = puffer ? sstep(dn * 0.05, -dn * 0.6, y) : sstep(-dn * 0.2, -dn * 0.55, y);
        const back = mix(L.a, L.b, sstep(up * 0.15, up * 0.85, y));
        // (Old Hunger's throat is pleated, pale grooves running nose to tail)
        if (lev) return mix(back, mix(L.belly, 0x5a5878, sstep(0.3, 0.9, Math.abs(Math.sin((x / L.wide) * 26)))), bellyK);
        return mix(back, L.belly, bellyK);
      };
      const rings = Array.from({ length: rows + 1 }, (_, i) => { const s = Math.pow(i / rows, 1.25); return { y: zAt(s), rx: HW(s), rz: DN(s), rb: UP(s) }; });
      // laid along y and turned to lie along z: a ring's front is the belly, its back the back
      const along = M(0, 0, 0, Math.PI / 2, 0, 0);
      if (!lev) S.loft(rings, S.n(22, 10), { exact: true, col: (p) => bodyCol(p.x, -p.z, p.y), skin: spine, m: along });
      else {
        // (Old Hunger's maw is a deep arched cavity: the roof of its mouth is vaulted up into its head, an arch from one
        // corner of its lips to the other, so the upper lip stands high over the jaw and its palate shows, ridged, darkening
        // back to the throat; the vault comes down to the jaw again at the hinge)
        const at = (k: 'y' | 'rx' | 'rz' | 'rb', v: number): number => { const x = v * rows, i = Math.min(rows - 1, Math.floor(x)); return lerp(rings[i][k], rings[i + 1][k], x - i); };
        const roof = (u: number, v: number): number => {
          const s = Math.pow(v, 1.25), x = Math.sin(u * TAU) * at('rx', v), ax = sat(1 - Math.pow(x / (HW(s) * 0.8), 2));
          return Math.cos(u * TAU) < 0 ? 0 : (1 - sstep(L.hinge - 0.14, L.hinge + 0.02, s)) * Math.pow(ax, 0.55) * UP(s) * VAULT;
        };
        // (its nose is drawn up to the top of the arch, so the upper lip stands over the maw as an arch seen head-on, and
        // the corners of its lips rise toward the nose: the front of the mouth gapes open from the side too)
        const yOf = (u: number, v: number): number => {
          const c = Math.cos(u * TAU), cy = noseUp(Math.pow(v, 1.25));
          return c < 0 ? cy - c * (Math.max(at('rb', v), cy) - cy) : Math.max(cy - c * at('rz', v), roof(u, v));
        };
        S.grid(rows, S.n(22, 10), (u, v, out) => { out.set(Math.sin(u * TAU) * at('rx', v), at('y', v), -yOf(u, v)); }, {
          skin: spine, m: along,
          col: (p, u, v) => {
            const s = Math.pow(v, 1.25);
            if (Math.cos(u * TAU) < 0 || Math.max(roof(u, v), noseUp(s) * 0.7) < L.tall * 0.02) return bodyCol(p.x, -p.z, p.y);
            return mix(mix(0xd07890, 0x8a3a5a, 0.6 * sstep(0.55, 0.9, Math.abs(Math.sin(s * 70)))), 0x2a0c1c, sstep(0.06, L.hinge + 0.02, s) * 0.85);
          },
        });
      }

      // ---- the lower jaw, hinged, with the floor of the mouth on it
      if (!puffer) {
        const tip = -L.jut / (zN - zT) + L.snout, n = S.n(12, 6), jr = Array.from({ length: n + 1 }, (_, i) => {
          const t = i / n, s = lerp(L.hinge + 0.05, tip, t), sc = Math.max(L.snout + 0.02, s), round = Math.sqrt(Math.max(0, 1 - Math.pow(t, lev ? 6 : 3.2)));
          return { y: zAt(s), rx: Math.max(1e-3, HW(sc) * (1.02 + L.jut * 2) * round), rz: Math.max(1e-3, (DN0(sc) - my) * lerp(1, 0.75, t) * round), rb: 0.012, cz: my };
        });
        // (Old Hunger's is a broad pale bowl, pleated from lip to chin)
        S.loft(jr, S.n(18, 8), { exact: true, col: (p) => (p.z < my - 0.003 ? (lev ? mix(0x9a4a6a, mouth, sstep(0.25, 0.75, Math.abs(p.x) / L.wide)) : mouth) : lev ? mix(L.belly, 0x5a5878, 0.7 * sstep(0.5, 0.95, Math.abs(Math.sin((p.x / L.wide) * 22)))) : mix(L.belly, L.b, sstep(my + (DN0(0.2) - my) * 0.5, my, p.z) * (kind === 'snapper' || kind === 'angler' ? 0.0 : 0.25))), skin: JAW, m: along });
        // the Snapjaw's scowl: a thick roll of lower lip arching under its teeth, folding back up into both cheeks
        if (kind === 'snapper') {
          const pts: THREE.Vector3[] = [], rr = L.tall * 0.055;
          const W = HW(L.hinge * 0.75) * (1.0 + L.jut * 2), zB = zAt(L.hinge * 0.8), zF = zAt(tip + 0.01) + rr * 0.3;
          for (let i = 0; i <= 14; i++) {
            const ph = (i / 14 - 0.5) * (Math.PI + 0.6), out = Math.max(0, Math.abs(ph) - Math.PI / 2), c = Math.cos(Math.min(Math.abs(ph), Math.PI / 2));
            pts.push(V(Math.sin(ph) * W * (1 - out * 0.4), -my - rr * 0.9 + (1 - c) * rr * 1.3 + out * rr * 2.6, lerp(zB, zF, c) - out * rr * 1.6));
          }
          S.tube(pts, (v) => rr * (0.45 + 0.75 * Math.pow(Math.sin(Math.PI * v), 0.6)), S.n(8, 6), S.n(16, 8), { col: mix(L.belly, 0xfff2a0, 0.25), skin: JAW });
        }
        // the eel's two fangs at the front of its muzzle, so its mouth reads head-on: a few spaced teeth, the dark mouth between
        if (!hull && kind === 'eel') for (const sd of [1, -1]) {
          const h = L.tooth * L.tall, s0 = L.snout + 0.004;
          tooth(V(HW(s0) * 0.5 * sd, -my * 0.5, zAt(s0) - 0.004), V(0.05 * sd, -1, 0.22), h * 1.3, h * 0.24, BODY);
        }
        if (!hull) for (const sd of [1, -1]) for (let k = 0; k < L.teeth; k++) {
          const f = (k + 0.5) / L.teeth, s = lerp(L.snout + 0.012, L.hinge * 0.82, lev ? Math.pow(f, 1.5) : f), big = kind === 'snapper' ? (k === 1 ? 1.5 : 1) : kind === 'angler' ? 1 + 0.25 * Math.sin(k * 2.4) : lev ? 0.75 + 0.5 * Math.abs(Math.sin(k * 2.9 + (sd > 0 ? 0 : 1.3))) : 1, h = L.tooth * L.tall, fat = kind === 'snapper' ? 0.66 : kind === 'shark' ? 0.42 : kind === 'angler' ? 0.2 : kind === 'eel' ? 0.22 : lev ? 0.36 : 0.29;
          // the upper row hangs from the lip, the lower stands on the jaw's rim
          tooth(V(HW(s) * 0.86 * sd, -my * 0.5 + noseUp(s), zAt(s)), V(0.12 * sd, -1, 0.1), h * (kind === 'snapper' ? 0.45 : lev ? big : 1) * (0.8 + 0.4 * ((k * 7) % 3) / 2), h * fat, BODY);
          const sl = lerp(tip + 0.02, L.hinge * 0.8, f);
          tooth(V(HW(Math.max(L.snout + 0.02, sl)) * (kind === 'snapper' ? 0.9 : 0.9 + L.jut * 2) * sd * Math.sqrt(Math.max(0.1, 1 - Math.pow(1 - f, 3) * 0.6)), -my - 0.004, zAt(sl)), V(0.1 * sd, 1, 0.12), h * L.lower * big * (0.8 + 0.4 * ((k * 5) % 3) / 2), h * fat * 1.15, JAW);
        }
      } else if (!hull) {
        // a small round mouth
        const mo = surf(0.03, Math.PI * 0.72);
        S.ball([0, 0, 0], [0.03, 0.012, 0.036], 8, 2, { col: 0xb04a3a, skin: JAW, m: frame(V(0, mo.p.y, zN - 0.004), V(0, -0.25, 1)), v1: 0.5 });
        S.ball([0, 0.004, 0], [0.014, 0.012, 0.02], 6, 2, { col: 0x5a1a1a, skin: JAW, m: frame(V(0, mo.p.y, zN - 0.002), V(0, -0.25, 1)), v1: 0.5 });
      }

      // ---- eyes
      const er0 = L.eyeR * L.tall, eAng = puffer ? 0.82 : kind === 'shark' ? 1.15 : kind === 'angler' ? 0.72 : kind === 'eel' ? 1.08 : lev ? 0.62 : 0.92;
      // (Old Hunger has three a side, small, in a cluster under one heavy brow)
      const eyes: [number, number, number][] = lev ? [[0, 0, 1], [0.022, 0.2, 0.8], [-0.016, 0.22, 0.66]] : [[0, 0, 1]];
      if (!hull) for (const sd of [1, -1]) for (const [ds, da, ek] of eyes) {
        const er = er0 * ek;
        if (puffer) { paintedEye(S, surf(L.eyeS, eAng * sd), { w: er * 1.0, h: er * 1.12, rim: 0x6a3a1c, white: 0xfffaf0, lid: 0x3a1a0c, iris: mix(L.eye, 0x7a3a10, 0.35), low: mix(L.eye, 0xffd87a, 0.5), pupil: 0x2a1208, skin: BODY }, near); continue; }
        const s = surf(L.eyeS + ds, (eAng + da) * sd, -er * 0.4), d = s.n.clone().add(V(0, 0, 1)).normalize(), c = s.p, shark = kind === 'shark';
        S.ball([c.x, c.y, c.z], er, S.n(12, 7), S.n(8, 4), { col: L.glow !== undefined ? mix(L.eye, 0xffffff, 0.4) : kind === 'snapper' || kind === 'leafy' ? 0xffe9a0 : 0xfff8ea, skin: BODY });
        S.ball([0, 0, 0], [er * (shark ? 0.6 : 0.72), er * 0.3, er * (shark ? 0.6 : 0.72)], S.n(10, 6), 2, { col: L.eye, skin: BODY, m: frame(c.clone().addScaledVector(d, er * 0.74), d), v1: 0.5 });
        if (!shark) S.ball([0, 0, 0], [er * (kind === 'leafy' || lev ? 0.18 : 0.4), er * 0.3, er * (lev ? 0.6 : 0.44)], 6, 2, { col: 0x140a0c, skin: BODY, m: frame(c.clone().addScaledVector(d, er * 0.82), d), v1: 0.5 });
        if (near) S.ball([c.x + d.x * er * 0.9 - 0.25 * er, c.y + d.y * er * 0.9 + er * 0.34, c.z + d.z * er * 0.9], er * 0.2, 5, 3, { col: hot(0xffffff, 0.15), skin: BODY });
        // a heavy brow, slanted down and in to the nose
        if (lev && ek === 1) S.ball([0, 0, 0], [er * 2.6, er * 0.55, er * 1.6], S.n(10, 6), S.n(5, 3), { col: 0x2a2c7a, skin: BODY, m: M(c.x + d.x * er * 0.4 + sd * er * 0.5, c.y + d.y * er * 0.5 + er * 1.15, c.z + d.z * er * 0.5 - er * 0.2, 0.3, -sd * 0.5, -sd * 0.28), shape: (dd, p) => { p.y += dd.x * dd.x * er * 0.5 * -1; } });
        else if (L.brow > 0 && !lev) S.ball([0, 0, 0], [er * 1.15, er * 0.4, er * 1.3], S.n(8, 5), S.n(5, 3), { col: mix(L.b, 0x101018, 0.4), skin: BODY, m: M(c.x + d.x * er * 0.5 - sd * er * 0.05, c.y + d.y * er * 0.5 + er * (1.02 - L.brow * 0.3), c.z + d.z * er * 0.5 + er * 0.1, L.brow * 0.4, -sd * 0.4, -sd * 0.5) });
      }

      // ---- fins: pectorals on their own bones, the tail on its own
      const finCol = (lo: number, hi: number): Col => (p) => mix(lo, hi, sat(p.y * 3));
      const th = L.tall * 0.035, ragged = kind === 'angler' ? 0.32 : lev ? 0.45 : warden ? 0.07 : 0.12;
      /** a banner's paint: lavender at the root, pink, violet at the edge (the Warden's fins) */
      const banner = (r: number): THREE.Color => mix(mix(mix(L.a, L.fin, sstep(0.08, 0.4, r)), L.fin2, sstep(0.55, 0.95, r)), 0xffffff, sstep(0.9, 1, r) * 0.25);
      for (const sd of [1, -1]) {
        const F = rb.boneIndex(sd > 0 ? 'finL' : 'finR'), at = V(HW(sFin) * 0.85 * sd, -DN0(sFin) * 0.45, zAt(sFin));
        if (kind === 'shark') blade(M(at.x, at.y, at.z, -0.25, 0, -sd * (Math.PI / 2 + 0.25)).multiply(M(0, 0, 0, 0, -sd * 0.3, 0)), pec * 0.85, pec * 0.4, th, 0.9, finCol(L.fin2, L.fin), F);
        else if (kind === 'leafy') leaf(at, V(sd, -0.2, -0.1), pec * 1.9, pec * 0.27, sd, F, V(0, 0.3, 0.95), 0.25);
        else if (kind === 'eel') fan(basis(at, V(sd * 0.4, -0.5, -0.78), V(sd * 0.3, 0.25, 1)), pec * 0.85, 0.7, th, L.fin, L.fin2, F, { scallop: ragged }); // (swept back and down: stood out sideways they read as ears head-on)
        else if (warden) fan(basis(at, V(sd * 0.62, -0.42, -0.66), V(sd * 0.35, 0.3, 1)), pec * 1.15, 0.36, th, L.fin, L.fin2, F, { scallop: ragged, seg: 18, rows: 7, col: banner });
        else fan(basis(at, V(sd * 0.9, -0.15, -0.42), V(sd * 0.3, 0.25, 1)), pec, puffer ? 0.6 : 0.8, th, L.fin, L.fin2, F, { scallop: ragged });
        // the small pair under the belly (the Warden's long, banners)
        if (warden) fan(basis(V(HW(0.5) * 0.5 * sd, -DN0(0.5) * 0.85, zAt(0.5)), V(sd * 0.25, -0.7, -0.68), V(sd * 0.7, 0.2, 0.7)), L.tall * 0.62, 0.4, th * 0.8, L.fin, L.fin2, spine, { scallop: ragged, seg: 16, col: banner });
        if (kind === 'snapper' || kind === 'angler' || lev) fan(basis(V(HW(0.55) * 0.5 * sd, -DN0(0.55) * 0.85, zAt(0.55)), V(sd * 0.3, -0.6, -0.75), V(sd * 0.7, 0.2, 0.7)), L.tall * 0.22, 0.55, th * 0.8, L.fin, L.fin2, spine, { scallop: ragged, seg: 12 });
        if (kind === 'shark') blade(M(HW(0.6) * 0.5 * sd, -DN0(0.6) * 0.85, zAt(0.6), -0.5, 0, -sd * 2.4), L.tall * 0.3, L.tall * 0.14, L.tall * 0.03, 0.6, L.fin, spine, 0, 6);
      }
      // (the angler's fan is set well into a thick tail stalk: set at the end of a pointed body it stood off it)
      const tailAt = V(0, 0, zT + segLen * (kind === 'angler' || lev || warden ? 0.3 : 0.12));
      if (kind === 'shark') { blade(M(0, 0, tailAt.z, -0.85, 0, 0), L.tall * 1.25, L.tall * 0.3, th, 0.5, L.fin, TAIL); blade(M(0, 0, tailAt.z, -2.25, 0, 0), L.tall * 0.72, L.tall * 0.24, th, 0.4, L.fin, TAIL); }
      else if (kind === 'leafy') { if (!hull || q > 0.5) for (const [ry, len, dy] of [[0, 1.0, 0.1], [0.3, 0.8, -0.06], [-0.28, 0.7, 0.02]] as const) { const pts: THREE.Vector3[] = []; for (let k = 0; k <= 6; k++) pts.push(V(Math.sin(ry) * k * 0.1 * L.len * len * 0.5, dy * L.tall + Math.sin(k * 1.3 + ry * 9) * 0.07 * L.tall * k * 0.4, tailAt.z - k * L.len * 0.085 * len)); S.tube(pts, (t) => [0.012, L.tall * 0.3 * Math.sin(Math.PI * (0.12 + t * 0.86))], 8, S.n(10, 6), { col: (_p, u, v) => mix(mix(L.fin, L.fin2, v), mix(L.fin, 0x2a3410, 0.45), (1 - Math.abs(Math.cos(u * TAU))) * 0.6), skin: TAIL, side: V(1, 0, 0) }); } }
      // (Old Hunger's tail is a whale's flukes, flat across; the Warden's a coelacanth's, a small lobe standing out of its middle)
      else if (lev) fan(basis(tailAt, V(0, 0, -1), V(0, 1, 0)), tailLen, 0.95, th * 2.2, L.fin, L.fin2, TAIL, { fork: 0.5, scallop: ragged, root: 0.3, seg: 24 });
      else if (warden) fan(basis(tailAt, V(0, 0, -1), V(1, 0, 0)), tailLen, 0.95, th, L.fin, L.fin2, TAIL, { fork: -0.12, scallop: ragged, root: 0.06, seg: 18, rows: 7, col: banner });
      else fan(basis(tailAt, V(0, 0, -1), V(1, 0, 0)), tailLen, kind === 'eel' ? 0.42 : puffer ? 0.6 : 0.85, th, L.fin, L.fin2, TAIL, { fork: kind === 'eel' || puffer ? 0 : kind === 'angler' ? 0.2 : 0.32, scallop: ragged, root: kind === 'angler' ? 0.34 : 0.2 });

      // ---- what each kind is known by
      const top = (s: number, sink = 0.02): THREE.Matrix4 => M(0, UP(s) - sink * L.tall, zAt(s));
      if (kind === 'snapper') {
        // a spined back in two runs, and one fin under the tail
        crest(0.24, 0.8, (t) => L.tall * lerp(0.5, 0.2, t) * Math.min(1, 0.45 + t * 5) * (1 - 0.6 * sstep(0.85, 1, t)), 8, L.fin, L.fin2);
        fan(basis(V(0, -DN0(0.72) + 0.02, zAt(0.72)), V(0, -0.75, -0.65), V(1, 0, 0)), L.tall * 0.26, 0.5, th * 0.8, L.fin, L.fin2, spine, { seg: 12 });
        // scales, hinted in rows of pale arcs
        if (fine) for (let i = 0; i < 4; i++) for (const sd of [1, -1]) for (let k = 0; k < 3; k++) patch(0.36 + i * 0.11 + k * 0.012, 0.39 + i * 0.11 + k * 0.012, sd * (0.45 + k * 0.42), sd * (0.8 + k * 0.42), mix(L.a, 0xd8f28a, 0.4), 4, 0.003);
      } else if (kind === 'puffer') {
        // spines over the whole ball, and brown spots down the back
        if (!hull || q > 0.3) for (let i = 0; i < (hull ? 14 : 30); i++) {
          const s = 0.1 + ((i * 0.618) % 1) * 0.74, ang = ((i * 2.399) % TAU) - Math.PI;
          if (s < 0.26 && ang > -1.6 && ang < 1.6) continue; // not in its face
          const at = surf(s, ang, -0.004), h = L.tall * (0.1 + (i % 3) * 0.025);
          S.loft([{ y: 0, rx: h * 0.3 }, { y: h * 0.45, rx: h * 0.16 }, { y: h, rx: h * 0.02 }], 5, { exact: true, col: (_p, _u, v) => (v > 0.5 ? 0xfffaf0 : 0xf2dcae), skin: BODY, m: frame(at.p, at.n) });
        }
        if (!hull) for (const [s, a, k] of [[0.3, 0, 1.2], [0.42, 0.3, 1], [0.42, -0.3, 1], [0.55, 0, 1.1], [0.36, 0.62, 0.8], [0.36, -0.62, 0.8], [0.66, 0.25, 0.8], [0.66, -0.25, 0.8], [0.2, 0.3, 0.6], [0.2, -0.3, 0.6]] as const) patch(s - 0.045 * k, s + 0.045 * k, a - 0.16 * k, a + 0.16 * k, 0xb4651c, 6, 0.004, BODY);
        fan(basis(V(0, UP(0.74) - 0.02, zAt(0.74)), V(0, 0.75, -0.65), V(1, 0, 0)), L.tall * 0.24, 0.6, th, L.fin, L.fin2, BODY, { seg: 12 });
      } else if (kind === 'eel') {
        // the frill: a sail that stands tallest just behind the head and tapers down the whole back to the tail, thin
        const pts: THREE.Vector3[] = [], n = 14, hf = (t: number): number => L.tall * lerp(0.8, 0.16, Math.pow(t, 0.5)) * sstep(0, 0.1, t) * (1 - 0.5 * sstep(0.9, 1, t)) * (1 + 0.12 * Math.sin(t * 46));
        for (let k = 0; k <= n; k++) { const t = k / n, s = lerp(0.07, 0.99, t); pts.push(V(0, UP(s) + hf(t) * 0.75, zAt(s))); }
        S.tube(pts, (t) => [0.008, hf(t)], S.n(6, 4), S.n(40, 20), { col: (_p, u) => (Math.abs(u - 0.5) < 0.25 ? L.fin : L.fin2), skin: spine, side: V(1, 0, 0) });
        // darker saddles down the back
        if (!hull) for (let i = 0; i < 9; i++) for (const sd of [1, -1]) patch(0.16 + i * 0.09, 0.2 + i * 0.09, sd * 0.35, sd * 1.5, L.b, 5, 0.003);
      } else if (kind === 'shark') {
        blade(top(0.4, 0.04), L.tall * 0.78, L.len * 0.085, th * 1.3, 0.75, L.fin, spine);
        blade(top(0.8, 0.02), L.tall * 0.2, L.len * 0.03, th, 0.7, L.fin, spine);
        blade(M(0, -DN0(0.8) + 0.01, zAt(0.8), Math.PI, 0, 0), L.tall * 0.18, L.len * 0.03, th, -0.7, L.fin, spine);
        if (!hull) {
          // tiger stripes over the back, orange blazes on the head, three gill slits a side
          for (let i = 0; i < 8; i++) for (const sd of [1, -1]) patch(0.34 + i * 0.075, 0.368 + i * 0.075, sd * 0.06, sd * (1.25 - (i % 2) * 0.2), mix(L.b, 0x1c2048, 0.55), 6, 0.004);
          for (const sd of [1, -1]) { patch(0.07, 0.2, sd * 0.25, sd * 0.95, 0xf5a623, 6, 0.004, BODY); for (let k = 0; k < 3; k++) patch(0.25 + k * 0.022, 0.258 + k * 0.022, sd * 1.25, sd * 1.9, dark, 4, 0.003); }
        }
      } else if (kind === 'leafy') {
        // leaves down the back, darker bands, a ridge of them behind the head
        for (const [s, h] of [[0.27, 1.0], [0.45, 0.72], [0.63, 0.6], [0.82, 0.48]] as const) leaf(V(0, UP(s) - 0.02, zAt(s)), V(0, 1, -0.45), L.tall * h * 1.5, L.tall * h * 0.26, s * 9, spine, V(1, 0, 0), 1.0);
        for (const sd of [1, -1]) leaf(V(HW(0.62) * 0.7 * sd, -DN0(0.62) * 0.6, zAt(0.62)), V(sd * 0.5, -1, -0.2), L.tall * 0.8, L.tall * 0.16, 2, spine, V(sd, 0.5, 0));
        if (!hull) for (let i = 0; i < 9; i++) for (const sd of [1, -1]) patch(0.22 + i * 0.082, 0.255 + i * 0.082 + (i % 2) * 0.02, sd * 0.1, sd * (1.3 + (i % 3) * 0.15), mix(L.b, 0x2a3410, 0.4), 6, 0.003);
      } else if (warden) {
        // ---- the Pearl Warden. A beaked spear of a snout, pale pearl with a gold band at its root
        const sy = DN0(0.04) * 0.1, tipZ = zN + L.tall * 0.78;
        S.tube([V(0, UP(0.08) * 0.45, zAt(0.08)), V(0, UP(0.04) * 0.3 + sy, zN), V(0, sy, zN + L.tall * 0.4), V(0, -L.tall * 0.03, tipZ)], (t) => [lerp(L.wide * 0.17, L.wide * 0.01, Math.pow(t, 0.9)), lerp(L.tall * 0.13, L.tall * 0.01, Math.pow(t, 0.9))], S.n(10, 6), S.n(10, 5), {
          skin: BODY, col: (p, _u, v) => (v > 0.2 && v < 0.27 ? new THREE.Color(gold) : mix(pearl(p.z), 0xc8b0e8, sstep(0.4, -0.2, p.y / L.tall) * 0.5)),
        });
        // the great pearl in its brow, set in gold
        const bp = surf(0.1, 0, L.tall * 0.04), pr = L.tall * 0.12;
        S.ball([bp.p.x, bp.p.y, bp.p.z], pr, S.n(14, 8), S.n(10, 6), { skin: BODY, col: (p) => mix(hot(0xfff4fc, 0.2), mix(0xffc8ec, 0xc8e8ff, 0.5 + 0.5 * Math.sin(p.x * 9)), sstep(bp.p.y + pr * 0.3, bp.p.y - pr * 0.9, p.y) * 0.6) });
        S.torus(pr * 1.02, pr * 0.16, S.n(16, 8), 5, { col: gold, skin: BODY, m: frame(bp.p.clone().addScaledVector(bp.n, -pr * 0.25), bp.n) });
        // a ruff of pearl shells round the back of its head, gold at their lips
        const nShell = hull ? 5 : 9;
        for (let i = 0; i < nShell; i++) {
          const a = lerp(-2.0, 2.0, i / (nShell - 1)), at = surf(0.23, a, -L.tall * 0.02), out = at.n.clone().add(V(0, 0, -0.55)).normalize(), k = 1 - 0.22 * Math.abs(a) / 2;
          S.ball([0, L.tall * 0.12 * k, 0], [L.tall * 0.15 * k, L.tall * 0.17 * k, L.tall * 0.05], S.n(10, 6), S.n(6, 4), {
            skin: BODY, m: frame(at.p, out, 0), shape: (d, p) => { p.z += L.tall * 0.06 * k * (1 - d.y * d.y); p.x *= 1 + 0.06 * Math.cos(Math.atan2(d.x, d.y) * 9); },
            col: (p) => mix(pearl(i + p.x * 3), gold, sstep(0.7, 0.9, Math.hypot(p.x / (L.tall * 0.15 * k), (p.y - L.tall * 0.12 * k) / (L.tall * 0.17 * k)))),
          });
        }
        // the crest: a tall pink crystal standing out of the crown, cut in four faces
        const cr0 = top(0.17, 0.04);
        S.loft([{ y: -L.tall * 0.05, rx: L.tall * 0.1 }, { y: L.tall * 0.18, rx: L.tall * 0.11 }, { y: L.tall * 0.95, rx: L.tall * 0.01 }], 4, { exact: true, skin: BODY, m: cr0.clone().multiply(M(0, 0, 0, -0.32, Math.PI / 4, 0)), col: (p) => mix(hot(0xff70c0, 0.12), hot(0xffd0f0, 0.25), sstep(0, L.tall * 0.8, p.y) * 0.7 + (p.x > 0 ? 0.25 : 0)) });
        // pearl plates down its back and flanks, each edged in gold; gold bands behind the head
        if (!hull) {
          for (let i = 0; i < 5; i++) {
            const s0 = 0.32 + i * 0.085, s1 = s0 + 0.07, w = 1 - i * 0.1;
            for (const sd of [1, -1]) { patch(s0 - 0.006, s1 + 0.006, sd * 0.25, sd * 1.4 * w, gold, 6, 0.006); patch(s0, s1, sd * 0.3, sd * 1.35 * w, pearl(i * 2 + sd), 6, 0.012); }
          }
          patch(0.285, 0.3, -2.7, 2.7, gold, 10, 0.008);
          patch(0.58, 0.595, -2.5, 2.5, gold, 10, 0.008);
        }
        for (let i = 0; i < 5; i++) {
          const at = surf(0.33 + i * 0.085, 0, -L.tall * 0.01), r = L.tall * (0.13 - i * 0.015);
          S.ball([at.p.x, at.p.y, at.p.z], [r * 0.7, r * 0.45, r * 1.1], S.n(10, 6), S.n(6, 4), { skin: spine, col: (p) => mix(pearl(i), gold, sstep(r * 0.85, r * 1.05, Math.abs(p.z - at.p.z))) });
        }
        // the knight's helm: a pointed visor of pearl over the root of the snout, rimmed in gold
        {
          const v0 = surf(0.06, 0, L.tall * 0.01), vr = L.tall * 0.1;
          S.ball([0, 0, 0], [L.wide * 0.21, vr * 0.55, L.tall * 0.34], S.n(12, 8), S.n(8, 5), {
            skin: BODY, m: M(0, v0.p.y - vr * 0.25, v0.p.z + L.tall * 0.12, -0.2, 0, 0),
            shape: (d, p) => { const f = sstep(-0.2, 1, d.z); p.x *= 1 - 0.85 * f; p.y *= 1 - 0.5 * f; if (d.y < 0) p.y *= 0.35; },
            col: (p) => mix(pearl(p.x * 4), gold, sstep(0.78, 0.92, Math.hypot(p.x / (L.wide * 0.21), p.z / (L.tall * 0.34)))),
          });
        }
        // a shell plate over the chest, gold at its rim, and two clawed arms hanging under it
        patch(0.13, 0.36, Math.PI - 0.95, Math.PI + 0.95, gold, 10, 0.012);
        patch(0.145, 0.345, Math.PI - 0.85, Math.PI + 0.85, (p) => mix(pearl(p.x * 3 + p.z), 0xfff4fa, 0.3), 10, 0.022);
        for (const sd of [1, -1]) {
          const sh = surf(0.24, sd * (Math.PI - 0.95), -L.tall * 0.04).p, el = sh.clone().add(V(sd * L.tall * 0.1, -L.tall * 0.3, L.tall * 0.05)), wr = el.clone().add(V(-sd * L.tall * 0.04, -L.tall * 0.12, L.tall * 0.26));
          S.tube([sh, el, wr], (t) => lerp(L.tall * 0.09, L.tall * 0.06, t), S.n(8, 5), S.n(8, 5), { col: (_p, _u, v) => mix(L.a, L.b, 0.3 + 0.3 * v), skin: BODY });
          if (!hull) for (let k = 0; k < 3; k++) {
            const dir = V(sd * (k - 1) * 0.35, -0.55, 0.8).normalize();
            S.loft([{ y: -L.tall * 0.01, rx: L.tall * 0.035 }, { y: L.tall * 0.06, rx: L.tall * 0.025 }, { y: L.tall * 0.12, rx: L.tall * 0.004 }], 5, { exact: true, col: (_p, _u, v) => (v > 0.5 ? 0xfff0f8 : mix(L.a, L.b, 0.4)), skin: BODY, m: frame(wr.clone().addScaledVector(dir, L.tall * 0.04), dir) });
          }
        }
        // a long banner of a dorsal fin behind the plates, and a small one by the tail
        fan(basis(V(0, UP(0.62) - 0.04 * L.tall, zAt(0.62)), V(0, 0.55, -0.83), V(1, 0, 0)), L.tall * 0.62, 0.45, th, L.fin, L.fin2, spine, { scallop: ragged, seg: 16, col: banner });
        fan(basis(V(0, -DN0(0.74) + 0.03 * L.tall, zAt(0.74)), V(0, -0.6, -0.8), V(1, 0, 0)), L.tall * 0.4, 0.4, th, L.fin, L.fin2, spine, { scallop: ragged, seg: 12, col: banner });
      } else if (lev) {
        // ---- Old Hunger. A ridge of violet spines from behind the head down the back
        crest(0.2, 0.72, (t) => L.tall * 0.34 * Math.sin(Math.PI * (0.08 + t * 0.86)) * (1 + 0.2 * Math.sin(t * 31)), 11, L.fin, L.fin2, 0.18, 0.04);
        // a cluster of lures off the brow: one long stalk over the maw, four short ones arching out to the sides, glowing drops at their ends
        const LU = rb.boneIndex('lure'), g2 = hot(mix(L.glow ?? 0x6af0b0, 0xffffff, 0.35), 0.5);
        const stalk = (pts: THREE.Vector3[], r: number, drop: number): void => {
          const b0 = pts[0], end = pts[pts.length - 1];
          S.tube(pts, (t) => lerp(r, r * 0.4, t), S.n(6, 4), S.n(12, 6), { col: (_p, _u, v) => (v > 0.88 ? mix(0x3a2a7a, L.glow ?? 0xffffff, 0.5) : 0x3a2a7a), skin: (p, o) => { o.a = LU; o.b = BODY; o.w = sstep(b0.y, b0.y + 0.15 * L.tall, p.y); } });
          S.ball([end.x, end.y - drop * 0.9, end.z], [drop * 0.75, drop, drop * 0.75], S.n(10, 6), S.n(6, 4), { col: (p) => (p.y > end.y - drop * 0.5 ? g : g2), skin: LU, shape: (d, p) => { if (d.y > 0) { p.x *= 1 - d.y * 0.6; p.z *= 1 - d.y * 0.6; } } });
        };
        const b0 = V(0, UP(0.2) * 0.9, zAt(0.2));
        stalk([b0, V(L.tall * 0.05, L.tall * 1.0, zAt(0.14)), V(L.tall * 0.2, L.tall * 1.12, zN - L.tall * 0.1), V(L.tall * 0.42, L.tall * 0.95, zN + L.tall * 0.12), V(L.tall * 0.5, L.tall * 0.72, zN + L.tall * 0.18)], L.tall * 0.04, L.tall * 0.13);
        if (!hull) for (const sd of [1, -1]) for (const [s0, out, up, k] of [[0.1, 0.42, 0.24, 1], [0.16, 0.62, 0.3, 0.8]] as const) {
          const a = surf(s0, sd * 0.55, -L.tall * 0.02).p;
          stalk([a, a.clone().add(V(sd * L.tall * out * 0.4, L.tall * up, L.tall * 0.05)), a.clone().add(V(sd * L.tall * out * 0.8, L.tall * up * 0.9, L.tall * 0.08)), a.clone().add(V(sd * L.tall * out, L.tall * up * 0.35, L.tall * 0.06))], L.tall * 0.022 * k, L.tall * 0.085 * k);
        }
        // barnacles in clusters over its head and flanks, each a pale cone open at the top
        if (!hull) {
          const clusters: [number, number][] = [[0.08, 1.05], [0.18, 1.5], [0.3, 0.75], [0.42, 1.3], [0.24, 2.1], [0.55, 1.0], [0.12, 1.85]];
          for (const sd of [1, -1]) clusters.forEach(([cs, ca], ci) => {
            for (let k = 0; k < 2; k++) {
              const at = surf(cs + (k - 1) * 0.018 * ((ci % 2) * 2 - 1), sd * (ca + (k % 2 ? 0.12 : -0.06) * (k ? 1 : 0)), -L.tall * 0.005), r = L.tall * (0.045 - k * 0.008), h = r * 1.1;
              S.loft([{ y: 0, rx: r }, { y: h * 0.7, rx: r * 0.78 }, { y: h, rx: r * 0.45 }], 5, { exact: true, skin: spine, m: frame(at.p, at.n, k), col: (p) => mix(0xb8a888, 0xeee2c4, sstep(0, h, p.y)) });
              S.ball([0, 0, 0], [r * 0.38, r * 0.1, r * 0.38], 5, 2, { col: 0x2a1c22, skin: spine, m: frame(at.p.clone().addScaledVector(at.n, h * 0.98), at.n), v1: 0.5 });
            }
          });
          // glowing sea-green scars, jagged, across the hide
          for (const [s0, a0, ds, da, n] of [[0.06, 0.3, 0.03, 0.14, 4], [0.14, -0.2, 0.028, -0.16, 5], [0.34, 0.5, 0.032, 0.18, 4], [0.36, -0.9, 0.03, -0.15, 4], [0.5, 0.2, 0.03, 0.16, 4], [0.5, -0.4, 0.028, -0.18, 3], [0.62, 1.1, 0.026, 0.14, 3], [0.22, 1.3, -0.026, 0.16, 3]] as const) {
            for (let k = 0; k < n; k++) { const ss = s0 + ds * 1.5 * k, aa = a0 + da * 1.3 * k + (k % 2 ? 0.06 : -0.06); patch(Math.min(ss, ss + ds * 1.7), Math.max(ss, ss + ds * 1.7), aa, aa + da * 0.45, hot(L.glow ?? 0x6af0b0, 0.45), 4, 0.006); }
          }
        }
      } else {
        // the angler: a ragged crest, and a lure on a stalk that hangs before its teeth
        crest(0.42, 0.8, (t) => L.tall * 0.42 * Math.sin(Math.PI * (0.12 + t * 0.8)) * (1 + 0.25 * Math.sin(t * 23)), 6, L.fin, L.fin2, 0.5);
        const LU = rb.boneIndex('lure'), b0 = V(0, UP(0.2) * 0.9, zAt(0.2)), end = V(0, L.tall * 0.42, zN + L.tall * 0.3);
        S.tube([b0, V(0, L.tall * 0.95, zAt(0.16)), V(0, L.tall * 1.0, zN - L.tall * 0.05), V(0, L.tall * 0.72, zN + L.tall * 0.26), end], (t) => lerp(0.04, 0.016, t) * L.tall, S.n(6, 4), S.n(12, 7), { col: (_p, _u, v) => (v > 0.85 ? mix(L.b, L.glow ?? 0xffffff, 0.5) : L.b), skin: (p, o) => { o.a = LU; o.b = BODY; o.w = sstep(b0.y, b0.y + 0.2 * L.tall, p.y); } });
        S.ball([end.x, end.y - L.tall * 0.07, end.z], [L.tall * 0.075, L.tall * 0.1, L.tall * 0.075], S.n(10, 6), S.n(6, 4), { col: (p) => (p.y > end.y - L.tall * 0.05 ? g : hot(mix(L.glow ?? 0xffffff, 0xffffff, 0.3), 0.4)), skin: LU, shape: (d, p) => { if (d.y > 0) { p.x *= 1 - d.y * 0.55; p.z *= 1 - d.y * 0.55; } } });
      }
      return S.build();
    };
    // (a boss many metres long keeps its near body and ink line farther out)
    const farAt = Math.max(18, L.len * 5);
    const built = sculptRig(rb, make, { bounds: new THREE.Sphere(V(0, 0, (zN + zT) / 2 - segLen * 0.3), (zN - zT) * 0.72 + L.tall), reach: Math.min(0.25, L.tall * 0.3), phoneQ: 0.55, farQ: 0.35, farAt, outlineTo: farAt - 2 });
    cache.set(key, built);
    rig = built.clone();
  }

  const B = rig.bones, glow = glowOf(rig), eel = kind === 'eel', fore = kind === 'angler' ? L.tall * 0.4 : L.jut > 0 ? L.jut : 0;
  // the Warden swims upright like a seahorse: its head level, its body curled down under it from behind the
  // head, so its brow (the pearl, the sim's weak point) only moves with the swim pitch
  const brow = warden ? V(0, UP(0.1) + L.tall * 0.04, zAt(0.1)) : undefined, CURL = [0.34, 0.3, 0.22, 0.14];
  let curl = 0;
  let ph = 0, puff = 0, flopK = 0, hopK = 0;
  return {
    rig, root: rig.root, brow, height: L.tall * 0.8, span: (zN + fore - zT + tailLen) * 1.2, mid: (zN + fore + zT - tailLen) / 2, faceSpan: Math.max(L.tall * 1.8, (L.wide + pec * 1.2) * 1.05),
    update(dt, s) {
      const d = drive(s), t = s.time, alive = s.dead < 0;
      ph += dt * (3 + s.speed * 1.6);
      const reel = s.sp === 'reel' && alive;
      flopK = toward(flopK, s.sp === 'flop' && alive ? 1 : 0, 6, dt);
      hopK = toward(hopK, s.sp === 'hopback' && alive ? 1 : 0, 8, dt);
      let amp = (0.12 + sat(s.speed / 4) * 0.3) * (eel ? 1.5 : 1), wave = eel ? 0.9 : 0.7;
      let jaw = (lev ? 0.17 : 0.08) + Math.sin(t * 2.1) * 0.05, pitch = -s.pitch, yaw = 0, zoff = 0, y = 0, bend = 0;
      if (s.atk) {
        const w = Math.max(0, -d), st = Math.max(0, d);
        jaw = w * L.jaw * 0.8 + (s.atkPhase === 1 ? (1 - s.atkU) * L.jaw * 0.8 : 0);
        zoff = (-w * 0.25 + st * 0.35) * Math.min(L.len, 4) * 0.3;
        if (s.atk === 'spin') yaw = s.atkPhase === 1 ? ease(s.atkU) * TAU : 0;
        // the breach: coiled like a spring, then thrown straight, nose up, jaw wide
        if (s.atk === 'lunge') { bend = w * 0.8; pitch -= st * 0.7 - w * 0.25; jaw = s.atkPhase === 0 ? w * L.jaw * 0.25 : Math.max(jaw, st * L.jaw * 0.9); amp *= 1 - st; }
      }
      if (kind === 'puffer') { const want = s.atk || s.aggro ? (s.atk ? 1 : 0.35) : 0; puff += (want - puff) * Math.min(1, dt * 8); B.body.scale.setScalar(1 + puff * 0.55 + Math.sin(t * 12) * 0.02 * puff); }
      let roll = -s.turn * 0.2;
      if (reel) { yaw += Math.sin(t * 17) * 0.5; amp = 0.5; roll += Math.sin(t * 11) * 0.5; jaw = 0.5 * L.jaw; }
      if (s.stagger && flopK === 0) { roll += Math.sin(t * 30) * 0.2; jaw = Math.max(jaw, 0.35 * L.jaw); }
      if (flopK > 0) {
        // out of the water: on its side, slapping the sand head and tail, gasping
        const k = ease(flopK), slap = Math.sin(t * 13);
        roll = lerp(roll, Math.PI / 2 + slap * 0.12, k); pitch = lerp(pitch, 0, k); yaw = lerp(yaw, slap * 0.1, k);
        y = Math.abs(slap) * L.tall * 0.12 * k; // (the sim rests it on the sand at its own half width)
        amp = lerp(amp, 0.55, k); wave = lerp(wave, 1.1, k); ph += dt * 10 * k;
        jaw = lerp(jaw, (0.45 + 0.3 * Math.sin(t * 7)) * L.jaw * 0.6, k);
      }
      if (hopK > 0) {
        // the hop home: nose up, over, and down into the water, curled
        const u = sat((s.spT ?? 0) / 0.6), k = ease(hopK);
        pitch = lerp(pitch, lerp(-1.0, 1.0, u), k); roll = lerp(roll, 0, k); bend += 0.3 * k * Math.sin(u * Math.PI); jaw = lerp(jaw, 0.1, k);
      }
      if (!alive) { roll = ease(sat(s.dead / 0.6)) * Math.PI; jaw = 0.5; amp *= 0.2; }
      B.body.position.set(0, y, zoff);
      // (upright, straightened through the charge's windup into a level lunge, curled again in the recover)
      if (brow) { curl = alive ? wardenLean(s.atk, s.atkPhase, s.atkU) : 0; amp *= 1 - 0.6 * sat(curl); }
      B.body.rotation.set(pitch, yaw + Math.sin(ph) * amp * 0.25, roll, 'YXZ');
      B.jaw.rotation.x = jaw;
      const fl = flopK > 0 ? Math.sin(t * 13) * 0.6 * flopK : 0;
      B.finL.rotation.set(0, Math.sin(ph * 0.8 + 1) * 0.15, Math.sin(ph * 0.8) * 0.3 - 0.1 + fl);
      B.finR.rotation.set(0, -Math.sin(ph * 0.8 + 1) * 0.15, -Math.sin(ph * 0.8) * 0.3 + 0.1 + fl);
      for (let i = 0; i < N; i++) B['s' + i].rotation.y = Math.sin(ph - (i + 1) * wave) * amp + bend * (i % 2 ? -1 : 1) * (N > 1 ? 1 : 0.5);
      if (brow) for (let i = 0; i < N; i++) B['s' + i].rotation.x = -curl * 1.75 * (CURL[i] ?? 0.1);
      // an eel is never straight: a slow wave rides down it in its own height too, so its side view is a curve
      if (eel) for (let i = 0; i < N; i++) B['s' + i].rotation.x = alive && flopK === 0 ? Math.sin(t * 1.3 - i * 1.25) * 0.2 : 0;
      B.tail.rotation.y = Math.sin(ph - (N + 1) * wave) * amp * 1.3;
      if (B.lure) B.lure.rotation.set(Math.sin(t * 1.9) * 0.2 + (s.atk ? 0.35 : 0), 0, Math.sin(t * 2.7) * 0.25);
      affixGlow(glow, s);
      rig.update(dt);
    },
  };
}

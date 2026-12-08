// Flyers, sculpted: the Biscuit Gull (plump and white under a fluffy crest, a red headband knotted behind,
// grey wings with dark tips, orange beak and webbed feet), the Ash Hawk (lean and charcoal, a hooked beak
// under a hard brow, embers along the edge of every wing and tail feather, talons) and the Lantern Moth
// (a fuzzy lilac body with a ruff, glassy violet eyes, feathered antennae, a lit amber abdomen in rings,
// four wings in violet and teal with an eye-spot on each). One skinned body with a far body and an ink
// line (creatureKit), on the old skeleton (body, head, tail, w1/w2 a side) plus `feet`.
//
// The Gale-Rider (the Storm That Hunts, an elite of Stormwatch) is the hawk's build 1.75 times over in
// slate blue with a white breast and face: a crest of long plumes swept back from its crown, a gold hooked
// beak, glowing white eyes under white brows, a yellow bolt of lightning zigzagging down each wing, wing tips
// that crackle, gold talons, and long pale streamers trailing from its tail.
//
// States through CreatureInput: `sp` 'grounded' (knocked out of the air: down on its breast, wings fallen
// half open and trembling, head rolling), the dive (wings folded back, feet thrown forward), stagger, dead
// (tumbling); `ward` and `frenzy` are a rim of light.

import * as THREE from 'three';
import { RigBuilder, type Rig } from '../rig';
import type { Creature } from './creatures';
import { M, Sculpt, cr, lerp, mix, sstep, type Skin } from './sculpt';
import { affixGlow, basis, drive, ease, fan, frame, glassy, glowOf, hot, sat, sculptRig, toward, type Lod } from './creatureKit';

const TAU = Math.PI * 2, Y0 = 0.3;
const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const cache = new Map<string, Rig>();

export interface FlyLook {
  kind: 'bird' | 'moth';
  body: number; back: number; wing: number; wingTip: number; beak: number; foot: number; eye: number;
  /** a wing's length (of 1.05 m), the body's width and height, the head's radius */
  span: number; wide: number; tall: number; headR: number;
  /** the roster's radius: grounded, the sim rests its origin 0.6 of this over the ground */
  rad: number;
  band?: number; glow?: number;
  /** how many times the hawk's size it is built (the Gale-Rider) */
  big?: number;
}
export const FLYERS: Record<string, FlyLook> = {
  gull: { kind: 'bird', body: 0xffffff, back: 0xd2d8e6, wing: 0xaeb6c8, wingTip: 0x3a3a50, beak: 0xffa52a, foot: 0xff9a2a, eye: 0xc8641e, span: 1, wide: 0.52, tall: 0.48, headR: 0.19, rad: 0.5, band: 0xc8322e },
  hawk: { kind: 'bird', body: 0x6e464c, back: 0x4a3038, wing: 0x583a42, wingTip: 0xe8601e, beak: 0x3a3238, foot: 0x3a3036, eye: 0xff8a1e, span: 1.25, wide: 0.36, tall: 0.34, headR: 0.17, rad: 0.6, glow: 0xff7a2a },
  galerider: { kind: 'bird', body: 0xeef0fa, back: 0x4a5690, wing: 0x5866a6, wingTip: 0xffde3a, beak: 0xf4c232, foot: 0xe8b42e, eye: 0xe8f6ff, span: 1.3, wide: 0.46, tall: 0.46, headR: 0.23, rad: 1.6, glow: 0xbfe8ff, big: 1.75 },
  moth: { kind: 'moth', body: 0xdccdf6, back: 0xb49ae0, wing: 0x8f6ad8, wingTip: 0x62ccc4, beak: 0, foot: 0xcdbdf0, eye: 0x7a4ae0, span: 1.1, wide: 0.34, tall: 0.32, headR: 0.125, rad: 0.55, glow: 0xffc070 },
};

export function flyer(lookKey: string, rare: boolean): Creature {
  const L0 = FLYERS[lookKey] ?? FLYERS.gull;
  const L: FlyLook = rare ? { ...L0, body: 0xffe8a0, back: 0xf0c050, wing: 0xffd24a, wingTip: L0.kind === 'moth' ? 0xfff0a0 : 0xffffff, glow: L0.glow ?? 0xffe07a } : L0;
  const bird = L.kind === 'bird', gull = lookKey === 'gull', gale = lookKey === 'galerider', hawk = lookKey === 'hawk', K = L0.big ?? 1, Lw = 1.05 * L.span, xe = 0.12 + 0.5 * L.span, hr = L.headR;
  const key = `fly:${lookKey}:${rare}`;
  let rig = cache.get(key);
  if (rig) rig = rig.clone();
  else {
    const rb = new RigBuilder();
    // (built at the hawk's size and scaled by K, bones and body alike)
    rb.bone('root', null).bone('body', 'root', 0, Y0 * K, 0).bone('head', 'body', 0, 0.1 * K, 0.3 * K).bone('tail', 'body', 0, 0.02 * K, -0.32 * K).bone('feet', 'body', 0, -0.12 * K, -0.06 * K);
    for (const s of [1, -1]) { const n = s > 0 ? 'L' : 'R'; rb.bone('w1' + n, 'body', 0.12 * s * K, 0.08 * K, 0.05 * K).bone('w2' + n, 'w1' + n, 0.5 * L.span * s * K, 0, 0); }
    const make = (q: number, lod: Lod): THREE.BufferGeometry => {
      const S = new Sculpt(q), near = lod === 'near', hull = lod === 'hull', fine = near && q > 0.7;
      const BODY = rb.boneIndex('body'), HEAD = rb.boneIndex('head'), TAIL = rb.boneIndex('tail'), FEET = rb.boneIndex('feet');
      const W1 = (sd: number): number => rb.boneIndex(sd > 0 ? 'w1L' : 'w1R'), W2 = (sd: number): number => rb.boneIndex(sd > 0 ? 'w2L' : 'w2R');
      /** a wing bends at the elbow: the arm on w1, the hand on w2 */
      const wingSkin = (sd: number): Skin => { const a = W2(sd), b = W1(sd); return (p, o) => { o.a = a; o.b = b; o.w = sstep(xe - 0.07, xe + 0.07, Math.abs(p.x)); }; };
      const ember = L.glow !== undefined ? hot(L.glow, 0.5) : new THREE.Color(L.wingTip), emberTip = hot(mix(L.glow ?? L.wingTip, 0xffd24a, 0.5), 0.45);
      const eye = (c: THREE.Vector3, d: THREE.Vector3, er: number, white: number | THREE.Color, lid: number | null, sd: number): void => {
        S.ball([c.x, c.y, c.z], er, S.n(12, 7), S.n(8, 4), { col: white, skin: HEAD });
        S.ball([0, 0, 0], [er * 0.74, er * 0.3, er * 0.74], S.n(10, 6), 2, { col: bird && L.glow !== undefined ? hot(L.eye, 0.3) : L.eye, skin: HEAD, m: frame(c.clone().addScaledVector(d, er * 0.74), d), v1: 0.5 });
        // (the Gale-Rider's eyes are lit white through, a pale blue spark for a pupil)
        S.ball([0, 0, 0], [er * 0.4, er * 0.3, er * 0.4], 6, 2, { col: gale ? hot(0x8ac8ff, 0.4) : 0x140a0c, skin: HEAD, m: frame(c.clone().addScaledVector(d, er * 0.83), d), v1: 0.5 });
        if (near) S.ball([c.x + d.x * er * 0.9 - 0.25 * er, c.y + d.y * er * 0.9 + er * 0.36, c.z + d.z * er * 0.9], er * 0.2, 5, 3, { col: hot(0xffffff, 0.15), skin: HEAD });
        // a brow that slants down to the beak (the hawk's a hard ridge, its inner end lowest, the eye round under it)
        if (lid !== null) S.ball([0, 0, 0], [er * (hawk ? 1.4 : 1.2), er * (hawk ? 0.3 : bird && L.glow === undefined ? 0.2 : 0.34), er * 1.25], S.n(8, 5), S.n(5, 3), { col: lid, skin: HEAD, m: M(c.x + d.x * er * (hawk ? 0.62 : 0.45) - sd * er * (hawk ? 0.2 : 0.05), c.y + d.y * er * 0.45 + er * (hawk ? 0.84 : bird && L.glow === undefined ? 1.0 : 0.9), c.z + d.z * er * (hawk ? 0.62 : 0.45), 0.35, -sd * 0.4, sd * (hawk ? 0.42 : -0.5)) });
      };

      if (bird) {
        // ---- the body: a plump drop, breast forward, drawn out to the tail
        const zF = 0.3, zB = -0.4, rows = S.n(18, 9), W = L.wide / 2, H = L.tall / 2;
        const hw = [0.45, 0.9, 1, 0.92, 0.68, 0.42, 0.2], up = [0.4, 0.86, 1, 0.9, 0.66, 0.42, 0.24], dn = [0.5, 0.96, 1, 0.84, 0.54, 0.3, 0.14];
        const ends = (s: number): number => Math.sqrt(sat(s / 0.07)) * Math.sqrt(sat((1 - s) / 0.04));
        const rings = Array.from({ length: rows + 1 }, (_, i) => { const s = i / rows, e = ends(s); return { y: lerp(zF, zB, s), rx: Math.max(1e-3, cr(hw, s) * W * e), rz: Math.max(1e-3, cr(dn, s) * H * e), rb: Math.max(1e-3, cr(up, s) * H * e) }; });
        // (laid along y and turned to lie along z: a ring's front is the belly, its back the back)
        S.loft(rings, S.n(18, 9), { exact: true, m: M(0, Y0, 0, Math.PI / 2, 0, 0), col: (p) => mix(L.body, L.back, sstep(H * 0.2, H * 0.75, -p.z) * sstep(zF - 0.05, zF - 0.3, p.y)), skin: (p, o) => { o.a = TAIL; o.b = BODY; o.w = sstep(-0.2, -0.38, p.z) * 0.7; } });
        // breast feathers: three rows of soft scallops
        if (fine) for (let r = 0; r < 3; r++) for (let k = -2; k <= 2; k++) {
          const a = k * 0.36 + (r % 2) * 0.18, zz = zF - 0.07 - r * 0.07, rr = W * (0.62 + r * 0.14);
          S.ball([Math.sin(a) * rr, Y0 - H * (0.25 + r * 0.2) * Math.cos(a * 0.7), zz + (Math.cos(a) - 1) * 0.1], [0.06, 0.05, 0.03], 6, 3, { col: mix(L.body, L.back, gull ? 0.1 : gale ? 0.16 : 0.35), skin: BODY });
        }

        // ---- the head, on a short neck
        const hc = V(0, Y0 + 0.15 + (gull ? 0.02 : 0), 0.3);
        S.loft([{ y: Y0 - 0.02, rx: hr * 1.05, cz: 0.17 }, { y: Y0 + 0.07, rx: hr * 0.96, cz: 0.24 }, { y: hc.y, rx: hr * 0.9, cz: hc.z - 0.01 }], S.n(12, 7), { exact: true, col: gale ? (p) => mix(L.back, L.body, sstep(0.16, 0.3, p.z)) : L.body, skin: (p, o) => { o.a = HEAD; o.b = BODY; o.w = sstep(Y0, hc.y - 0.02, p.y); } });
        S.ball([hc.x, hc.y, hc.z], [hr, hr * 0.96, hr * 1.04], S.n(16, 8), S.n(10, 6), { col: (p) => (gale ? mix(L.back, L.body, sstep(hc.z + hr * 0.05, hc.z + hr * 0.5, p.z) * sstep(hc.y + hr * 0.35, hc.y - hr * 0.05, p.y) + sstep(hc.y + hr * 0.2, hc.y - hr * 0.6, p.y) * 0.8) : mix(L.body, L.back, gull ? 0 : sstep(hc.y, hc.y + hr * 0.7, p.y) * 0.8)), skin: HEAD });
        // the beak: the upper half hooks over the lower
        const bz = hc.z + hr * 0.78, k = hr / 0.17, cere = mix(L.beak, 0x000000, 0.2);
        if (gull) {
          S.tube([V(0, hc.y - 0.02, bz), V(0, hc.y - 0.03, bz + 0.14 * k), V(0, hc.y - 0.075, bz + 0.25 * k)], (t) => [lerp(0.062, 0.012, Math.pow(t, 1.3)) * k, lerp(0.042, 0.01, Math.pow(t, 1.3)) * k], S.n(8, 5), S.n(6, 4), { col: (_p, _u, v) => mix(L.beak, 0xe8781e, sstep(0.6, 1, v)), skin: HEAD });
          S.tube([V(0, hc.y - 0.07, bz), V(0, hc.y - 0.085, bz + 0.1 * k), V(0, hc.y - 0.095, bz + 0.19 * k)], (t) => [lerp(0.05, 0.01, t) * k, lerp(0.024, 0.006, t) * k], S.n(8, 5), S.n(5, 3), { col: mix(L.beak, 0xe8781e, 0.35), skin: HEAD });
        } else {
          S.tube([V(0, hc.y - 0.005, bz), V(0, hc.y - 0.012, bz + 0.085 * k), V(0, hc.y - 0.06, bz + 0.135 * k), V(0, hc.y - 0.1, bz + 0.12 * k)], (t) => [lerp(0.05, 0.006, Math.pow(t, 1.2)) * k, lerp(0.042, 0.006, Math.pow(t, 1.2)) * k], S.n(8, 5), S.n(8, 5), { col: (_p, _u, v) => (v < 0.34 ? cere : L.beak), skin: HEAD });
          S.tube([V(0, hc.y - 0.055, bz), V(0, hc.y - 0.07, bz + 0.07 * k), V(0, hc.y - 0.08, bz + 0.1 * k)], (t) => [lerp(0.04, 0.008, t) * k, lerp(0.02, 0.005, t) * k], S.n(8, 5), S.n(4, 3), { col: L.beak, skin: HEAD });
        }
        if (!hull) for (const sd of [1, -1]) {
          const d = V(sd * 0.62, 0.1, 0.78).normalize();
          eye(V(sd * hr * 0.6, hc.y + hr * (gull ? 0.02 : 0.16), hc.z + hr * 0.62), d, hr * (gull ? 0.27 : 0.28), gull ? 0xfff8ea : gale ? hot(0xe8f4ff, 0.35) : 0x241418, gull ? null : gale ? L.body : L.back, sd);
          // the gull's brow is one dark stroke
          if (gull) { const er = hr * 0.27, c = V(sd * hr * 0.6, hc.y + hr * 0.02, hc.z + hr * 0.62); S.ball([0, 0, 0], [er * 1.0, er * 0.12, er * 0.5], 6, 3, { col: 0x2a2a36, skin: HEAD, m: M(c.x + d.x * er * 0.8, c.y + d.y * er * 0.8 + er * 0.95, c.z + d.z * er * 0.8, 0, -sd * 0.6, sd * 0.35) }); }
        }
        if (gull) {
          // a fluffy crest swept back, over a headband knotted behind with two tails
          if (!rare) for (const [x, y, z, s] of [[0, 1.0, 0.12, 1], [0.34, 0.9, 0.04, 0.8], [-0.34, 0.9, 0.04, 0.8], [0.16, 1.05, -0.26, 0.9], [-0.16, 1.05, -0.26, 0.9], [0, 0.94, -0.56, 0.8]] as const)
            S.ball([0, 0, 0], [hr * 0.36 * s, hr * 0.36 * s, hr * 0.6 * s], S.n(8, 5), S.n(6, 4), { col: L.body, skin: HEAD, m: M(hc.x + x * hr, hc.y + y * hr, hc.z + z * hr, -0.5, 0, 0), shape: (dd, p) => { if (dd.z < 0) { p.x *= 1 + dd.z * 0.6; p.y *= 1 + dd.z * 0.6; p.y -= dd.z * hr * 0.12; } } });
          if (rare) {
            // the Admiral's hat: a navy bicorne worn athwart over the headband, gold along its ridge, a gold badge in front
            const navy = 0x26366e, gold = hot(0xffd24a, 0.12), hatM = M(hc.x, hc.y + hr * 0.86, hc.z - hr * 0.05, -0.1, 0, 0);
            S.ball([0, 0, 0], [hr * 1.3, hr * 0.62, hr * 0.62], S.n(16, 8), S.n(8, 5), { col: navy, skin: HEAD, m: hatM, shape: (dd, p) => { p.y += dd.x * dd.x * hr * 0.32; if (dd.y > 0) p.z *= 1 - dd.y * 0.65; else p.y *= 0.45; } });
            const ridge = Array.from({ length: 9 }, (_, i) => { const a = lerp(-1.45, 1.45, i / 8), x = Math.sin(a); return V(x * hr * 1.3, (Math.cos(a) * 0.62 + x * x * 0.32) * hr, 0); });
            S.tube(ridge, () => hr * 0.05, 5, S.n(14, 7), { col: gold, skin: HEAD, m: hatM });
            if (!hull) S.ball([0, hr * 0.2, hr * 0.44], [hr * 0.16, hr * 0.16, hr * 0.06], 8, 4, { col: gold, skin: HEAD, m: hatM });
          }
          if (L.band !== undefined) {
            const by = hc.y + hr * 0.56, bandM = M(hc.x, by, hc.z, -0.1, 0, 0);
            S.torus([hr * 0.85, hr * 0.9], [hr * 0.07, hr * 0.16], S.n(18, 9), 6, { col: L.band, skin: HEAD, m: bandM });
            if (!hull) {
              S.ball([0, by + hr * 0.08, hc.z - hr * 0.95], hr * 0.15, 6, 4, { col: mix(L.band, 0x000000, 0.15), skin: HEAD });
              for (const sd of [1, -1]) S.ball([0, -hr * 0.3, 0], [hr * 0.12, hr * 0.34, hr * 0.04], 6, 4, { col: L.band, skin: HEAD, m: M(sd * hr * 0.06, by + hr * 0.06, hc.z - hr * 1.0, 0.5, 0, sd * 0.45), shape: (dd, p) => { if (dd.y < 0) p.x *= 1 - dd.y * 0.5; } });
            }
          }
        } else if (gale) {
          // the Gale-Rider's crest: long plumes from the crown, swept up and back and curling down at their ends, gold-tipped
          for (const [x, up, len, w] of [[0, 1.0, 1.0, 1], [0.32, 0.8, 0.85, 0.85], [-0.32, 0.8, 0.85, 0.85], [0.6, 0.45, 0.7, 0.7], [-0.6, 0.45, 0.7, 0.7], [0.15, 1.2, 0.75, 0.75], [-0.15, 1.2, 0.75, 0.75]] as const) {
            const L2 = hr * 3.4 * len, b0 = V(x * hr * 0.7, hc.y + hr * 0.7, hc.z - hr * 0.1);
            const pts = [b0, b0.clone().add(V(x * L2 * 0.25, up * L2 * 0.35, -L2 * 0.25)), b0.clone().add(V(x * L2 * 0.5, up * L2 * 0.48, -L2 * 0.62)), b0.clone().add(V(x * L2 * 0.75, up * L2 * 0.32, -L2 * 0.95))];
            S.tube(pts, (t) => [hr * 0.26 * w * Math.sin(Math.PI * (0.15 + 0.85 * Math.pow(t, 0.8))), hr * 0.05], 6, hull ? 4 : S.n(10, 5), { side: V(1, 0, 0.2), skin: HEAD, col: (_p, _u, v) => mix(mix(L.back, 0x8a98d8, sstep(0.2, 0.7, v)), hot(L.wingTip, 0.1), sstep(0.8, 0.97, v)) });
          }
        } else if (!hull) {
          // the hawk: brows of three flat feathers a side, swept back and up from over each eye like flames, ember at their ends
          for (const sd of [1, -1]) for (const [dx, dy, len, w] of [[0, 0, 1, 1], [0.25, -0.22, 0.86, 0.8], [0.45, -0.46, 0.7, 0.62]] as const) {
            const b0 = V(sd * hr * (0.3 + dx * 0.55), hc.y + hr * (0.52 + dy * 0.5), hc.z + hr * (0.72 - dx * 0.7)), l = hr * 1.65 * len;
            const pts = [b0, b0.clone().add(V(sd * l * 0.22, l * 0.05, -l * 0.42)), b0.clone().add(V(sd * l * 0.38, l * 0.13, -l * 0.8)), b0.clone().add(V(sd * l * 0.48, l * 0.27, -l * 1.0))];
            S.tube(pts, (t) => [hr * 0.26 * w * Math.sin(Math.PI * (0.18 + 0.82 * Math.pow(t, 0.75))), hr * 0.05], 5, S.n(8, 4), { side: V(sd * 0.5, 1, 0.1).normalize(), skin: HEAD, col: (_p, _u, v) => (v > 0.78 ? ember : mix(L.back, 0x1a1014, 0.25)) });
          }
          // and two pointed cheek feathers a side, swept back under each eye
          for (const sd of [1, -1]) for (const [dy, len] of [[0, 1], [-0.28, 0.8]] as const) {
            const b0 = V(sd * hr * 0.62, hc.y + hr * (-0.05 + dy), hc.z + hr * 0.38), l = hr * 0.95 * len;
            S.tube([b0, b0.clone().add(V(sd * l * 0.32, -l * 0.1, -l * 0.5)), b0.clone().add(V(sd * l * 0.42, -l * 0.22, -l * 0.95))], (t) => [hr * 0.17 * Math.sin(Math.PI * (0.2 + 0.8 * Math.pow(t, 0.7))), hr * 0.04], 5, S.n(5, 3), { side: V(0, 1, 0.2).normalize(), skin: HEAD, col: (_p, _u, v) => (v > 0.82 ? ember : mix(L.body, L.back, 0.2)) });
          }
          // a ragged nape of ember-edged feathers
          for (const [x, s] of [[0, 1], [0.5, 0.8], [-0.5, 0.8]] as const) fan(S, basis(V(x * hr, hc.y + hr * 0.5, hc.z - hr * 0.6), V(x * 0.4, 0.45, -1), V(0, 1, 0.4)), hr * 1.1 * s, 0.4, 0.012, L.back, L.wingTip, HEAD, { seg: 8, rows: 4, scallop: 0.3, root: 0.3, col: (r) => (r > 0.8 ? ember : L.back) });
        }

        // ---- wings: one feathered blade a side, the trailing edge cut into feathers, deeper between the primaries
        for (const sd of [1, -1]) {
          const feathers = 11, per = gull || gale ? 3 : 4, rowsW = hull ? feathers : feathers * per, pts: THREE.Vector3[] = [], half: number[] = [];
          for (let i = 0; i <= rowsW; i++) {
            const t = i / rowsW, lead = 0.2 + 0.07 * Math.sin(Math.PI * Math.min(1, t * 1.6)) - 0.5 * Math.pow(t, 2.4);
            // (the hawk's hand tapers to splayed primaries, cut deep between them: a broad square end read as a board)
            const chord = lerp(0.42, 0.36, t) * (1 - 0.97 * Math.pow(t, 8)) * (1 + 0.5 * sstep(0.5, 0.95, t) * (1 - t)) * (gull ? 1 : 1 - (gale ? 0.55 : 0.6) * sstep(0.25, 1, t)) * (gale ? 1.35 : 1);
            // (the hawk's hand: each primary's tip overhangs the root of the next, a stepped trailing edge, not a smooth one)
            // (its last four primaries are split apart, a deep notch to the leading edge between each and the next)
            const split = t > 0.6 ? [0.1, 0.6, 1, 1.1][i % per] ?? 1 : 1;
            const c = !gull && !gale && !hull && t > 0.45 ? chord * lerp(0.5, 1.22, (i % per) / (per - 1)) * lerp(1, 1.08, sstep(0.45, 0.8, t)) * split : chord * (hull || i % per ? 1 : lerp(0.88, gull ? 0.6 : gale ? 0.4 : 0.3, t));
            half.push(Math.max(0.004, c / 2)); pts.push(V(sd * (0.08 + t * Lw), Y0 + 0.08 + 0.03 * Math.sin(Math.PI * t), lead - c / 2));
          }
          const tip0 = gull ? 0.58 : -1;
          S.tube(pts, (t) => [half[Math.round(t * rowsW)], lerp(0.036, 0.01, t)], S.n(10, 6), rowsW, {
            side: V(0, 0, 1), skin: wingSkin(sd),
            col: (_p, u, v) => {
              const back = -Math.sin(u * TAU), base = mix(mix(L.wing, L.back, sstep(-0.1, -0.9, back)), mix(L.wing, 0x000000, 0.18), sstep(0.3, 0.9, back) * 0.6);
              if (gull) return mix(base, L.wingTip, sstep(tip0, tip0 + 0.18, v + back * 0.08));
              // the Gale-Rider's: pale trailing feathers, and tips that crackle
              if (gale) return mix(mix(base, 0xb8c4ee, sstep(0.55, 0.95, back) * 0.7), hot(0xf0f6ff, 0.35), sstep(0.9, 0.99, v) * sstep(0.2, 0.8, back));
              return back > 0.8 ? emberTip : mix(base, L.wingTip, sstep(0.15, 0.6, back));
            },
          });
          if (gale && !hull) {
            // a bolt of lightning laid along the wing, top and underside: zigzag from the shoulder to the hand, across the middle of the chord
            const at = (t: number, f: number, up: number): THREE.Vector3 => {
              const lead = 0.2 + 0.07 * Math.sin(Math.PI * Math.min(1, t * 1.6)) - 0.5 * Math.pow(t, 2.4), c = lerp(0.42, 0.36, t) * (1 - 0.97 * Math.pow(t, 8)) * (1 + 0.5 * sstep(0.5, 0.95, t) * (1 - t)) * (1 - 0.55 * sstep(0.25, 1, t)) * 1.35;
              const th = lerp(0.036, 0.01, t) * Math.sqrt(Math.max(0, 1 - Math.pow(1 - 2 * f, 2))) + 0.014;
              return V(sd * (0.08 + t * Lw), Y0 + 0.08 + 0.03 * Math.sin(Math.PI * t) + up * th, lead - c * f);
            };
            const zz: [number, number][] = [[0.1, 0.3], [0.22, 0.62], [0.3, 0.4], [0.44, 0.72], [0.52, 0.48], [0.68, 0.78]];
            // (straight runs between sharp turns: each run is laid through points near its ends)
            const runs: [number, number][] = [];
            for (let k = 0; k < zz.length - 1; k++) for (const q of k === 0 ? [0, 0.12, 0.88] : [0.12, 0.88]) runs.push([lerp(zz[k][0], zz[k + 1][0], q), lerp(zz[k][1], zz[k + 1][1], q)]);
            runs.push(zz[zz.length - 1]);
            for (const up of [1, -1]) S.tube(runs.map(([t, f]) => at(t, f, up)), (t) => [lerp(0.06, 0.022, t) * (t > 0.96 ? (1 - t) * 25 : 1), 0.004], 4, S.n(40, 20), { side: V(0, 0, 1), skin: wingSkin(sd), col: (_p, _u, v) => hot(mix(0xfff27a, L.wingTip, v), 0.35) });
          }
          // coverts: a paler row laid over the arm
          if (fine) for (let i = 0; i < 5; i++) { const t = 0.08 + i * 0.1; S.ball([sd * (0.08 + t * Lw), Y0 + 0.1 + 0.03 * Math.sin(Math.PI * t), 0.06], [0.07 * L.span, 0.022, 0.11], 6, 3, { col: mix(L.wing, L.back, gull ? 0.6 : 0.3), skin: wingSkin(sd) }); }
        }

        // ---- the tail: a fan of feathers
        fan(S, basis(V(0, Y0 + 0.02, -0.28), V(0, 0.06, -1), V(0, 1, 0)), gull ? 0.36 : 0.44, 0.42, 0.016, L.wing, L.wingTip, TAIL, { seg: 20, scallop: 0.2, root: 0.3, col: (r) => (gull ? mix(L.back, L.body, sstep(0.3, 0.8, r)) : gale ? mix(L.back, 0xb8c4ee, sstep(0.4, 0.95, r)) : r > 0.86 ? emberTip : mix(L.back, L.wingTip, sstep(0.45, 0.86, r))) });
        if (gale) for (const [x, len, dy] of [[0, 1.0, 0], [0.09, 0.85, 0.04], [-0.09, 0.85, 0.04], [0.17, 0.66, 0.08], [-0.17, 0.66, 0.08]] as const) {
          // the streamers: long and pale, falling away behind the tail in an S, gold at their ends
          const z0 = -0.36, Ls = 1.35 * len, pts = [V(x, Y0 + 0.01, z0), V(x * 1.4, Y0 - 0.02 - dy * 0.5, z0 - Ls * 0.3), V(x * 1.8, Y0 - 0.1 - dy, z0 - Ls * 0.62), V(x * 2.1, Y0 - 0.12 - dy, z0 - Ls)];
          S.tube(pts, (t) => [lerp(0.045, 0.012, t), 0.008], 5, hull ? 4 : S.n(12, 6), { side: V(1, 0, 0), skin: TAIL, col: (_p, _u, v) => mix(mix(0xdfe4fa, 0xa8b2e6, sstep(0.1, 0.8, v)), hot(L.wingTip, 0.2), sstep(0.9, 1, v)) });
        }

        // ---- feet: the gull's webbed and trailing, the hawk's taloned
        for (const sd of [1, -1]) {
          if (gull) {
            const end = V(sd * 0.085, Y0 - 0.25, -0.2);
            S.tube([V(sd * 0.07, Y0 - 0.12, -0.05), V(sd * 0.08, Y0 - 0.2, -0.11), end], () => 0.017, 5, 3, { col: L.foot, skin: FEET });
            fan(S, basis(end, V(0, -0.3, -1), V(0, 1, -0.3)), 0.12, 0.55, 0.008, L.foot, L.foot, FEET, { seg: 12, rows: 4, scallop: 0.3, root: 0.2, line: 0.25 });
          } else {
            const end = V(sd * 0.08, Y0 - 0.25, -0.08);
            S.ball([sd * 0.075, Y0 - 0.13, -0.05], [0.055, 0.08, 0.06], 7, 4, { col: L.back, skin: FEET });
            S.tube([V(sd * 0.075, Y0 - 0.16, -0.05), end], () => 0.016, 5, 2, { col: L.foot, skin: FEET });
            if (!hull) for (const [a, len] of [[-0.6, 0.09], [0, 0.1], [0.6, 0.09], [Math.PI, 0.07]] as const) {
              const dir = V(Math.sin(a) * 0.9, -0.25, Math.cos(a)), mid = end.clone().addScaledVector(dir, len), tip = mid.clone().add(V(dir.x * 0.03, -0.045, dir.z * 0.03));
              S.tube([end, mid, tip], (t) => lerp(0.014, 0.003, t), 5, 4, { col: (_p, _u, v) => (v > 0.6 ? 0x1a1418 : L.foot), skin: FEET });
            }
          }
        }
      } else {
        // ---- the moth: a furred thorax under a ruff, a lit abdomen in rings
        const tuft = (n: number, k: number) => (dd: THREE.Vector3, p: THREE.Vector3): void => { p.multiplyScalar(1 + k * Math.sin(Math.atan2(dd.x, dd.y) * n + dd.z * 5)); };
        S.ball([0, Y0, 0.02], [L.wide * 0.5, L.tall * 0.5, 0.2], S.n(18, 9), S.n(10, 6), { col: (p) => mix(L.body, L.back, sstep(Y0 + 0.02, Y0 - 0.12, p.y) * 0.5), skin: BODY, shape: tuft(9, 0.06) });
        S.ball([0, Y0 + 0.03, 0.15], [L.wide * 0.6, L.tall * 0.58, 0.1], S.n(20, 10), S.n(8, 5), { col: mix(L.body, 0xffffff, 0.45), skin: BODY, shape: tuft(11, 0.1) });
        const lamp = hot(mix(L.glow ?? 0xffc070, 0xff9a3a, 0.35), 0.22), lamp2 = hot(mix(L.glow ?? 0xffc070, 0xff6a1e, 0.6), 0.05);
        S.ball([0, Y0 - 0.03, -0.3], [0.13, 0.125, 0.25], S.n(14, 8), S.n(14, 8), {
          col: (p) => mix(lamp, lamp2, sstep(0.3, 0.9, Math.abs(Math.sin((p.z + 0.3) * 30)))), skin: (p, o) => { o.a = TAIL; o.b = BODY; o.w = sstep(-0.14, -0.32, p.z); },
          shape: (dd, p) => { const b = 1 + 0.07 * Math.cos((p.z) * 30 * 2); p.x *= b; p.y *= b; if (dd.z < 0) { p.x *= 1 - 0.4 * dd.z * dd.z; p.y *= 1 - 0.4 * dd.z * dd.z; } },
        });
        // ---- head: big glassy eyes, two small fangs, feathered antennae
        const hc = V(0, Y0 + 0.07, 0.25);
        S.ball([hc.x, hc.y, hc.z], [hr, hr * 0.95, hr], S.n(14, 8), S.n(9, 5), { col: L.body, skin: HEAD });
        if (!hull) for (const sd of [1, -1]) {
          const c = V(sd * hr * 0.56, hc.y + hr * 0.08, hc.z + hr * 0.6), er = hr * 0.5, from = S.pos.length / 3;
          S.ball([c.x, c.y, c.z], er, S.n(12, 7), S.n(8, 5), { col: (p) => mix(mix(L.eye, 0xc8a8ff, 0.45), mix(L.eye, 0x12062e, 0.6), sstep(c.y - er * 0.5, c.y + er * 0.6, p.y)), skin: HEAD });
          glassy(S, from, 0.5);
          if (near) { S.ball([c.x - er * 0.3, c.y + er * 0.36, c.z + er * 0.8], er * 0.22, 5, 3, { col: hot(0xffffff, 0.2), skin: HEAD }); S.ball([c.x + er * 0.3, c.y - er * 0.3, c.z + er * 0.86], er * 0.1, 4, 2, { col: hot(0xffffff, 0.1), skin: HEAD }); }
          S.loft([{ y: 0, rx: 0.014 }, { y: 0.03, rx: 0.01 }, { y: 0.07, rx: 0.002 }], 5, { exact: true, col: 0xfff6ea, skin: HEAD, m: frame(V(sd * hr * 0.2, hc.y - hr * 0.5, hc.z + hr * 0.82), V(sd * 0.15, -1, 0.25)) });
        }
        for (const sd of [1, -1]) {
          const barbs = hull ? 4 : 13, rowsA = barbs * 2, pts: THREE.Vector3[] = [], ws: number[] = [];
          const path = [V(sd * 0.05, hc.y + hr * 0.7, hc.z), V(sd * 0.14, hc.y + hr * 1.6, hc.z + 0.04), V(sd * 0.32, hc.y + hr * 2.0, hc.z + 0.06), V(sd * 0.5, hc.y + hr * 1.75, hc.z + 0.04)], curve = new THREE.CatmullRomCurve3(path);
          for (let i = 0; i <= rowsA; i++) { const t = i / rowsA; pts.push(curve.getPoint(t)); ws.push(Math.max(0.004, 0.036 * Math.pow(Math.sin(Math.PI * (0.06 + t * 0.94)), 0.8) * (hull || i % 2 ? 1 : 0.62))); }
          S.tube(pts, (t) => [0.008, ws[Math.round(t * rowsA)]], 6, rowsA, { col: (_p, u) => mix(L.wing, mix(L.wing, 0x2a1460, 0.5), 1 - Math.abs(Math.cos(u * TAU))), skin: HEAD, side: V(0, 0, 1) });
        }
        // ---- six thin legs, hanging
        if (!hull && q > 0.5) for (const sd of [1, -1]) for (const z of [0.12, 0.02, -0.08]) S.tube([V(sd * 0.08, Y0 - 0.1, z), V(sd * 0.19, Y0 - 0.2, z + 0.04), V(sd * 0.16, Y0 - 0.38, z + 0.07)], (t) => lerp(0.016, 0.007, t), 5, 5, { col: L.foot, skin: FEET });

        // ---- wings: a forewing that bends at the elbow and a hindwing on the arm, an eye-spot on each
        const ring = mix(0xfff2b0, L.body, 0.2), spotHot = hot(L.glow ?? 0xffc070, 0.35);
        for (const sd of [1, -1]) {
          const paint = (r: number, w: number): THREE.Color => mix(mix(mix(L.wing, L.wingTip, sstep(0.22, 0.5, r) * (1 - sstep(0.8, 0.93, r)) * (1 - 0.5 * sstep(0.3, 0.9, Math.abs(w)))), 0xf4e6ff, sstep(0.93, 0.99, r) * 0.8), L.back, sstep(0.25, 0.05, r));
          const wing = (at: THREE.Vector3, dir: THREE.Vector3, len: number, spread: number, skin: Skin, spotR: number, spotA: number, spot: number): void => {
            const m = basis(at, dir, V(0, 1, 0));
            fan(S, m, len, spread, 0.014, L.wing, L.wingTip, skin, { seg: 20, rows: 9, scallop: 0.07, root: 0.1, line: 0.3, col: paint });
            if (hull) return;
            const mm = m.clone().multiply(M(0, Math.cos(spotA) * spotR * len, Math.sin(spotA) * spotR * len));
            S.ball([0, 0, 0], [0.013, spot, spot], S.n(12, 7), 4, { col: ring, skin, m: mm });
            S.ball([0, 0, 0], [0.016, spot * 0.66, spot * 0.66], S.n(10, 6), 4, { col: mix(L.wing, 0x3a1a80, 0.25), skin, m: mm });
            S.ball([0, 0, 0], [0.019, spot * 0.32, spot * 0.32], 8, 4, { col: spotHot, skin, m: mm });
          };
          wing(V(sd * 0.1, Y0 + 0.07, 0.06), V(sd, 0, 0.2), Lw * 0.98, 0.5, wingSkin(sd), 0.66, -sd * 0.04, 0.115 * L.span);
          wing(V(sd * 0.1, Y0 + 0.05, -0.04), V(sd * 0.7, 0, -0.72), Lw * 0.66, 0.56, W1(sd), 0.62, 0, 0.1 * L.span);
        }
      }
      const g = S.build();
      if (K !== 1) g.scale(K, K, K);
      return g;
    };
    const built = sculptRig(rb, make, { bounds: new THREE.Sphere(V(0, Y0 * K, -0.05 * K), (0.2 + Lw + (gale ? 0.4 : 0)) * K), reach: 0.3 * K, phoneQ: 0.6, farQ: 0.35, farAt: 18 * Math.sqrt(K), outlineTo: 16 * Math.sqrt(K) });
    cache.set(key, built);
    rig = built.clone();
  }

  const B = rig.bones, glow = glowOf(rig), moth = !bird, groundY = L.tall * 0.5 * K - L.rad * 0.6;
  // perched, the sim holds its origin max(0.5, 0.8 radius) over its spot: the body stands its feet there
  const perchY = (L.tall * 0.5 + 0.16) * K - Math.max(0.5, L.rad * 0.8);
  let ph = 0, gk = 0, pk = 0;
  return {
    rig, root: rig.root, height: 0.9 * K, span: (0.12 + Lw) * 2.05 * K,
    update(dt, s) {
      const d = drive(s), t = s.time, alive = s.dead < 0;
      gk = toward(gk, s.sp === 'grounded' && alive ? 1 : 0, 7, dt);
      // perched, or the first beat of its take-off (the screech): standing on its spot
      const lift = s.sp === 'lift' ? (s.spT ?? 0) : -1, scream = lift >= 0 ? 1 - sstep(0.16, 0.3, lift) : 0;
      pk = toward(pk, (s.sp === 'perch' || (lift >= 0 && lift < 0.24)) && alive ? 1 : 0, lift >= 0 ? 9 : 4, dt);
      ph += dt * (moth ? 16 : 7 + s.speed * 0.5) * (1 - gk * 0.9);
      let flap = Math.sin(ph), amp = moth ? 0.9 : 0.6, base = 0.1, pitch = -s.pitch, fold = 0, feet = moth ? 0 : 0.5, headX = 0, headZ = 0, tail = Math.sin(ph) * 0.15 - 0.1;
      if (s.atk) {
        const w = Math.max(0, -d), st = Math.max(0, d);
        // the dive: wings drawn up, then folded back with the feet thrown forward
        if (s.atk === 'lunge' || s.atk === 'charge' || s.atk === 'quick') { fold = st * 0.9; base = w * 0.9 - st * 0.2; amp *= 1 - st; pitch += -w * 0.5 + st * 0.6; feet = lerp(feet, -1.2, st); }
        else { base = w * 1.0; amp *= 1 + w; pitch -= w * 0.4; }
      }
      if (s.stagger && gk === 0) { amp *= 0.3; base = -0.5; }
      let roll = -s.turn * 0.25, y = (Y0 + Math.sin(ph) * -0.04) * K;
      if (gk > 0) {
        // knocked out of the air: down on its breast, wings fallen half open and trembling, head rolling
        const k = ease(gk);
        y = lerp(y, groundY, k); pitch = lerp(pitch, 0.1, k); roll = lerp(roll, Math.sin(t * 2.3) * 0.06, k);
        base = lerp(base, -0.1, k); amp = lerp(amp, 0.05, k); flap = lerp(flap, Math.sin(t * 19), k); fold = lerp(fold, moth ? 0.1 : 0.32, k);
        headX = (0.2 + Math.cos(t * 4.2) * 0.16) * k; headZ = Math.sin(t * 4.2) * 0.42 * k; feet = lerp(feet, moth ? 0.9 : 1.2, k); tail = lerp(tail, 0.35, k);
      }
      let headY = 0;
      if (pk > 0) {
        // perched: upright on its feet, wings folded down its sides, looking about
        const k = ease(pk);
        y = lerp(y, perchY, k); pitch = lerp(pitch, -0.45, k); roll = lerp(roll, 0, k);
        amp = lerp(amp, 0, k); fold = lerp(fold, 0, k); feet = lerp(feet, 0.45, k); tail = lerp(tail, 0.06, k);
        headY = Math.sin(t * 0.55) * 0.6 * k * (1 - scream); headX = Math.sin(t * 0.9) * 0.08 * k;
      }
      if (lift >= 0) {
        // the take-off tell: wings thrown up and wide, head flung back, a screech; then hard beats up
        base = lerp(base, 1.1, scream); fold *= 1 - scream; amp = lerp(amp * 1.5, 0.15, scream); headX -= 0.55 * scream; tail = lerp(tail, -0.3, scream);
      }
      if (!alive) { amp = 0; base = 0.9; fold = 0.6; roll = s.dead * 9; pitch = 0.6; headZ = 0.5; }
      B.body.position.y = y; B.body.rotation.set(pitch, 0, roll, 'YXZ');
      B.head.rotation.set(-pitch * 0.6 + Math.sin(t * 1.7) * 0.06 + headX, headY, headZ);
      B.tail.rotation.x = tail;
      B.feet.rotation.x = feet + (moth ? Math.sin(t * 3.1) * 0.08 : 0);
      const a1 = base + flap * amp, a2 = Math.sin(ph - 0.9) * amp * 0.8 * (1 - gk) - fold * 1.6 * (1 - gk * 0.7);
      B.w1L.rotation.set(0, -fold * 0.9, a1); B.w1R.rotation.set(0, fold * 0.9, -a1);
      B.w2L.rotation.set(0, -fold * 0.8, a2); B.w2R.rotation.set(0, fold * 0.8, -a2);
      if (pk > 0) {
        // perched, the wings hang folded down its flanks, the hands reaching back toward the talons
        const k = ease(pk) * (alive && lift < 0 ? 1 : 0), lr = (r: THREE.Euler, x: number, y: number, z: number): void => { r.set(lerp(r.x, x, k), lerp(r.y, y, k), lerp(r.z, z, k)); };
        // (turned down the flank with its top, and its marking, facing out, then swept back toward the talons)
        lr(B.w1L.rotation, 1.1, 0, -1.25); lr(B.w1R.rotation, 1.1, 0, 1.25);
        lr(B.w2L.rotation, 0.12, 0, 0.1); lr(B.w2R.rotation, 0.12, 0, -0.1);
      }
      affixGlow(glow, s);
      rig.update(dt);
    },
  };
}

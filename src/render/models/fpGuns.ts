// The guns and hands seen from the hero's own eyes. The models in weapons.ts are made for a figure eight
// metres off; half a metre from the lens they were plain boxes. These are the same guns at the same size and
// with the same muzzle (weapons.ts `tip`), turned and rounded, held by real hands: a palm, four fingers and
// a thumb closed round the grip, a bare forearm and the hero's gold cuff (docs/v3/art/hero/hero-b-sailor.jpg).
//
// Weapon space as weapons.ts: grip at the origin, muzzle along +Z, up +Y; the player's right is -X.
// Owned by the `aim` lane (src/game/aim.ts draws them). One draw call each, two for the harpoon (its bolt
// leaves the gun when it is fired).

import * as THREE from 'three';
import type { RangedId } from '../../data/items';
import { Builder, T, mixc, type ColorSpec } from '../geo';
import { markFigure, toonMaterial } from '../toon';
import { HERO_LOOK } from './looks';

type P = readonly [number, number, number];
const V = (p: P) => new THREE.Vector3(p[0], p[1], p[2]);

export interface FpGun {
  group: THREE.Group;
  /** the muzzle, weapon space */
  tip: THREE.Vector3;
  /** what leaves the gun with a shot and comes back with the reload (the harpoon) */
  bolt: THREE.Object3D | null;
}

interface LimbOpts {
  /** the ring's height over its width along the way (1 round) */
  flat?: readonly number[];
  /** the ring's squareness: 2 an ellipse, 4 a rounded box */
  square?: number;
  /** the ends: rounded like a fingertip, or cut flat */
  round0?: boolean; round1?: boolean;
  seg?: number; rings?: number; jitter?: number;
}
const at = (a: readonly number[], t: number): number => {
  if (a.length === 1) return a[0];
  const k = t * (a.length - 1), i = Math.min(a.length - 2, Math.floor(k)), u = k - i, s = u * u * (3 - 2 * u);
  return a[i] + (a[i + 1] - a[i]) * s;
};

/** A smooth solid along a curve through `pts`, its half-widths eased between `radii`: fingers, arms, stocks. */
export function limb(b: Builder, pts: readonly P[], radii: readonly number[], color: ColorSpec, o: LimbOpts = {}): void {
  const curve = new THREE.CatmullRomCurve3(pts.map(V), false, 'centripetal'), L = curve.getLength();
  const seg = o.seg ?? 10, N = o.rings ?? Math.max(6, pts.length * 4), sq = 2 / (o.square ?? 2), flat = o.flat ?? [1];
  const r0 = radii[0], r1 = radii[radii.length - 1], ts: number[] = [];
  // more rings where an end is rounded
  if (o.round0) for (const a of [0, 0.35, 0.7, 1.1]) ts.push(((1 - Math.cos(a)) * r0) / L);
  for (let i = 0; i <= N; i++) { const t = i / N; if ((!o.round0 || t * L > r0 * 0.75) && (!o.round1 || (1 - t) * L > r1 * 0.75)) ts.push(t); }
  if (o.round1) for (const a of [1.1, 0.7, 0.35, 0]) ts.push(1 - ((1 - Math.cos(a)) * r1) / L);
  const side = new THREE.Vector3(1, 0, 0), t0 = curve.getTangentAt(0);
  if (Math.abs(t0.x) > 0.9) side.set(0, 0, 1);
  const rings: THREE.Vector3[][] = [], up = new THREE.Vector3();
  for (const t of ts) {
    const c = curve.getPointAt(t), d = curve.getTangentAt(t);
    side.addScaledVector(d, -side.dot(d)).normalize(); up.crossVectors(d, side);
    let r = at(radii, t);
    const e0 = t * L, e1 = (1 - t) * L;
    if (o.round0 && e0 < r) r *= Math.sqrt(Math.max(0, 1 - (1 - e0 / r) ** 2));
    if (o.round1 && e1 < r) r *= Math.sqrt(Math.max(0, 1 - (1 - e1 / r) ** 2));
    const f = at(flat, t), ring: THREE.Vector3[] = [];
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a);
      ring.push(c.clone().addScaledVector(side, Math.sign(x) * Math.abs(x) ** sq * r).addScaledVector(up, Math.sign(y) * Math.abs(y) ** sq * r * f));
    }
    rings.push(ring);
  }
  const pos: number[] = [], tri = (a: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => pos.push(a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z);
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < seg; k++) {
    const q = (k + 1) % seg, a = rings[i][k], c = rings[i][q], d = rings[i + 1][q], e = rings[i + 1][k];
    tri(a, c, d); tri(a, d, e);
  }
  for (const [ring, flip] of [[rings[0], true], [rings[rings.length - 1], false]] as const) {
    const m = ring.reduce((s, v) => s.add(v), new THREE.Vector3()).multiplyScalar(1 / seg);
    for (let k = 0; k < seg; k++) { const q = (k + 1) % seg; if (flip) tri(m, ring[q], ring[k]); else tri(m, ring[k], ring[q]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  b.add(g, color, undefined, { jitter: o.jitter ?? 0.012 });
  g.dispose();
}

// ---- palette: lit warm, because the gun is mostly seen from its shaded back
const WOOD = 0xa8623a, WOOD_D = 0x7c4228, ROSE = 0x9a4a34, ROSE_D = 0x6e2e26, TEAL = 0x3f8f8c, TEAL_D = 0x2a6a70, BRASS = 0xe6ac3e, BRASS_L = 0xffdc7a, STEEL = 0x8b9ab4, STEEL_L = 0xc9d6ea, STEEL_D = 0x5c6980;
const SKIN = HERO_LOOK.skin ?? 0xefb688, GOLD = HERO_LOOK.bracelets ?? 0xe0a83a;
const skin = mixc(SKIN, 0xffffff, 0.06), blush = mixc(SKIN, 0xf07a5a, 0.24), nail = mixc(SKIN, 0xfff2ea, 0.62);
/** grain running down the stock */
const grain = (base: number, dark: number): ColorSpec => (p) => mixc(base, dark, Math.max(0, Math.sin(p.x * 170 + Math.sin(p.z * 21) * 1.6 + p.y * 95)) * 0.38);

const along = (z: number, y = 0, x = 0) => T(x, y, z, Math.PI / 2, 0, 0);

function finger(b: Builder, pts: readonly P[], r: number, tipR = r * 0.82): void {
  const tip = V(pts[pts.length - 1]);
  limb(b, pts, [r, r * 1.04, r * 0.93, tipR], (p) => mixc(skin, blush, Math.max(0, 1 - p.distanceTo(tip) / 0.03) * 0.85), { round0: true, round1: true, seg: 9, rings: 13 });
}
/** a nail on the outside of a fingertip: at p, facing n, along d */
function nailAt(b: Builder, p: P, n: P, d: P, r: number): void {
  const z = V(d).normalize(), y = V(n), x = new THREE.Vector3(); y.addScaledVector(z, -y.dot(z)).normalize(); x.crossVectors(y, z);
  b.ico(1, 1, nail, new THREE.Matrix4().makeBasis(x.multiplyScalar(r * 0.72), y.multiplyScalar(r * 0.22), z.multiplyScalar(r * 0.95)).setPosition(V(p)), { jitter: 0 });
}

/** The gold cuff of the hero's picture: a broad band, a raised rim each side, a row of studs. */
function cuff(b: Builder, p: P, dir: P, r: number, flat: number): void {
  const m = new THREE.Matrix4().compose(V(p), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), V(dir).normalize()), new THREE.Vector3(1, 1, flat));
  const w = 0.021;
  b.lathe([[r * 0.98, -w], [r * 1.17, -w], [r * 1.21, -w * 0.82], [r * 1.12, -w * 0.62], [r * 1.12, w * 0.62], [r * 1.21, w * 0.82], [r * 1.17, w], [r * 0.98, w]], 18, (_q, n) => mixc(GOLD, BRASS_L, 0.25 + 0.35 * Math.max(0, n.y)), m, { jitter: 0.02 });
  for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; b.octa(0.0052, BRASS_L, m.clone().multiply(T(Math.cos(a) * r * 1.13, 0, Math.sin(a) * r * 1.13))); }
}

/** The right hand closed round a grip that runs down from the origin, tilted `rake` back; trigger finger at `trig`. */
function rightHand(rake: number, trig: P, size = 1): Builder {
  const h = new Builder(91); h.crease = 80;
  // the hand's back and heel, on the right of the grip and round behind it
  limb(h, [[-0.026, 0.004, 0.022], [-0.037, -0.022, -0.002], [-0.034, -0.052, -0.024], [-0.026, -0.078, -0.052]], [0.021, 0.031, 0.033, 0.029], skin, { flat: [1.1, 1.35, 1.35, 1.1], round0: true, round1: true, seg: 14 });
  limb(h, [[0.02, 0.0, -0.036], [-0.008, -0.018, -0.05], [-0.026, -0.058, -0.052]], [0.017, 0.024, 0.03], skin, { round0: true, round1: true, seg: 12 });
  // three fingers round the front, tips back on the near side
  for (let i = 0; i < 3; i++) {
    const y = -0.034 - i * 0.0262, r = 0.0146 - i * 0.0009, z = -0.004 * i;
    finger(h, [[-0.044, y + 0.004, 0.006 + z], [-0.046, y, 0.042 + z], [-0.014, y - 0.002, 0.066 + z], [0.026, y - 0.001, 0.058 + z], [0.043, y + 0.002, 0.03 + z], [0.0415, y + 0.003, 0.006 + z]], r);
    nailAt(h, [0.0415 + r * 0.72, y + 0.003, 0.013 + z], [1, 0.15, 0], [-0.1, 0, -1], r);
  }
  // the thumb lies along the near side
  finger(h, [[-0.004, 0.0, -0.052], [0.028, 0.013, -0.05], [0.047, 0.018, -0.02], [0.049, 0.015, 0.018]], 0.0185, 0.0135);
  nailAt(h, [0.0545, 0.0225, 0.012], [0.72, 0.7, 0], [0, -0.06, 1], 0.0145);
  // forearm and cuff
  const arm: P[] = [[-0.026, -0.066, -0.05], [-0.036, -0.092, -0.1], [-0.056, -0.128, -0.18], [-0.1, -0.2, -0.34], [-0.15, -0.28, -0.52]];
  limb(h, arm, [0.03, 0.0275, 0.031, 0.043, 0.05], (p) => mixc(skin, blush, Math.max(0, Math.min(1, (-p.z - 0.3) * 1.5)) * 0.35), { flat: [0.95, 0.86, 0.9, 1, 1], seg: 16, rings: 16 });
  cuff(h, [-0.047, -0.113, -0.146], [-0.24, -0.43, -0.87], 0.0325, 0.92);
  // the trigger finger is placed by the gun, not by the grip: undo the rake for its end
  const M = T(0, 0, 0, rake, 0, 0, size), inv = M.clone().invert(), t = V(trig).applyMatrix4(inv), k: P = [t.x, t.y, t.z];
  finger(h, [[-0.042, -0.006, 0.01], [-0.05, 0.004, 0.045], [-0.038, k[1] + 0.006, k[2] - 0.006], [-0.012, k[1] + 0.001, k[2] + 0.006], [0.012, k[1], k[2] + 0.002]], 0.0142);
  const out = new Builder(92); out.crease = 80;
  return out.merge(h, M);
}

/** The left hand under a fore-end at z, `half` wide and `under` below the bore: palm up, thumb along the near side. */
function leftHand(z: number, half: number, under: number, top: number): Builder {
  const h = new Builder(93); h.crease = 80;
  const y = under - 0.016, w = half;
  limb(h, [[w * 0.95, y - 0.004, z - 0.045], [w * 0.55, y - 0.004, z - 0.005], [w * 0.4, y - 0.003, z + 0.05]], [0.034, 0.041, 0.034], skin, { flat: [0.66, 0.52, 0.5], round0: true, round1: true, seg: 14 });
  for (let i = 0; i < 4; i++) {
    const q = z - 0.026 + i * 0.0268, r = i === 3 ? 0.0128 : 0.0142 - Math.abs(i - 1.4) * 0.0004, up = top - (i === 3 || i === 0 ? 0.006 : 0);
    finger(h, [[w * 0.55, y - 0.002, q], [-w * 0.35, y - 0.004, q + 0.002], [-w - 0.012, y + 0.02, q + 0.004], [-w - 0.013, up - 0.026, q + 0.004], [-w + 0.006, up + 0.008, q + 0.002]], r);
    nailAt(h, [-w + 0.002, up + 0.013, q + 0.002], [-0.35, 1, 0], [1, 0.35, 0], r);
  }
  finger(h, [[w * 0.75, y + 0.004, z - 0.05], [w + 0.017, y + 0.028, z - 0.028], [w + 0.017, top - 0.03, z + 0.012], [w + 0.01, top - 0.014, z + 0.05]], 0.0185, 0.0135);
  nailAt(h, [w + 0.018, top - 0.006, z + 0.044], [0.8, 0.6, 0], [-0.1, 0.25, 1], 0.0145);
  const a: P[] = [[w * 0.95, y - 0.004, z - 0.04], [w + 0.03, y - 0.03, z - 0.085], [w + 0.08, y - 0.075, z - 0.165], [w + 0.19, y - 0.175, z - 0.33], [w + 0.31, y - 0.3, z - 0.52], [w + 0.45, y - 0.46, z - 0.8]];
  limb(h, a, [0.031, 0.0275, 0.031, 0.043, 0.051, 0.055], (p) => mixc(skin, blush, Math.max(0, Math.min(1, (z - 0.3 - p.z) * 1.5)) * 0.35), { flat: [0.8, 0.86, 0.9, 1, 1, 1], seg: 16, rings: 20 });
  cuff(h, [w + 0.058, y - 0.055, z - 0.13], [0.49, -0.44, -0.75], 0.0325, 0.92);
  return h;
}

/** a trigger and the brass bow round it, hung under y at z */
function guard(b: Builder, y: number, z: number): void {
  b.tube([[0, y, z - 0.052], [0, y - 0.03, z - 0.042], [0, y - 0.043, z], [0, y - 0.03, z + 0.043], [0, y + 0.002, z + 0.06]].map((p) => V(p as unknown as P)), 0.0052, 0.0052, 7, BRASS);
  b.tube([[0, y + 0.004, z - 0.006], [0, y - 0.014, z + 0.002], [0, y - 0.028, z - 0.004]].map((p) => V(p as unknown as P)), 0.0048, 0.0034, 6, STEEL_L);
}
/** The end of a stock at (y, z): a brass plate with a raised rim, an oval boss and two screws, facing the player. */
function butt(b: Builder, y: number, z: number, r: number, flat: number): void {
  const lean = -0.12, f = (dy: number, dz: number): P => [0, y + dy, z + dz];
  limb(b, [f(0.0025, 0.016), f(0, 0)], [r * 1.05, r * 1.07], BRASS, { flat: [flat], square: 2.5, seg: 22, rings: 2 });
  limb(b, [f(0, 0.001), f(-0.0008, -0.006)], [r * 0.98, r * 0.86], (_p, n) => mixc(BRASS, BRASS_L, Math.max(0, n.y) * 0.8 + 0.15), { flat: [flat], square: 2.5, seg: 22, rings: 2 });
  limb(b, [f(-0.0006, -0.004), f(-0.001, -0.0085)], [r * 0.6, r * 0.5], (_p, n) => mixc(BRASS_L, 0xffffff, Math.max(0, n.y) * 0.4), { flat: [flat * 0.86], square: 2.2, seg: 18, rings: 2 });
  for (const s of [1, -1]) b.cyl(0.0052, 0.0062, 0.004, 10, BRASS_L, T(0, y + s * r * flat * 0.76, z - 0.005, -Math.PI / 2 + lean, 0, 0)).box(0.0085, 0.0015, 0.0016, 0x7a4e1c, T(0, y + s * r * flat * 0.76, z - 0.0095, 0, 0, 0.5 * s));
}
/** A flint lock on the near side of the breech: plate, screws, cock with its flint, pan. */
function lock(b: Builder, x: number, y: number, z: number, k = 1): void {
  limb(b, [[x, y, z - 0.055 * k], [x, y + 0.004, z], [x, y + 0.002, z + 0.06 * k]], [0.006, 0.0075, 0.005], STEEL, { flat: [2.6, 3.2, 1.8], round0: true, round1: true, seg: 12 });
  for (const q of [-0.034, 0.036]) b.cyl(0.0052 * k, 0.0052 * k, 0.006, 8, BRASS_L, T(x + 0.004, y + 0.002, z + q * k, 0, 0, -Math.PI / 2));
  limb(b, [[x + 0.008, y + 0.004, z - 0.012 * k], [x + 0.012, y + 0.032 * k, z - 0.026 * k], [x + 0.011, y + 0.056 * k, z - 0.014 * k], [x + 0.008, y + 0.062 * k, z + 0.006 * k]], [0.0095, 0.0075, 0.0068, 0.0085], STEEL_D, { round0: true, round1: true, seg: 9 });
  b.box(0.01, 0.011, 0.018, 0xe8e2d6, T(x + 0.007, y + 0.062 * k, z + 0.02 * k, 0.25, 0, 0));
  b.tube([V([x + 0.011, y + 0.055 * k, z - 0.022 * k]), V([x + 0.013, y + 0.074 * k, z - 0.034 * k]), V([x + 0.012, y + 0.086 * k, z - 0.026 * k])], 0.0045, 0.003, 6, STEEL_D);
  b.cyl(0.013, 0.009, 0.01, 10, BRASS, T(x + 0.006, y + 0.026 * k, z + 0.035 * k));
}
/** a curl of inlaid brass on the near side */
function scroll(b: Builder, x: number, y: number, z: number, s: number): void {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 12; i++) { const a = i * 0.62, r = s * (1 - i / 15); pts.push(V([x, y + Math.sin(a) * r * 0.6, z + Math.cos(a) * r])); }
  b.tube(pts, 0.0026, 0.0018, 5, BRASS_L);
}

function flintlock(): Builder[] {
  const b = new Builder(101); b.crease = 58;
  // the stock: one piece of wood from the fore-end back over the hand and down into the grip
  limb(b, [[0, 0.02, 0.36], [0, 0.014, 0.24], [0, 0.018, 0.1], [0, 0.018, 0.0], [0, -0.012, -0.045], [0, -0.075, -0.066], [0, -0.135, -0.092]], [0.02, 0.028, 0.032, 0.034, 0.031, 0.028, 0.033], grain(WOOD, WOOD_D), { flat: [0.9, 1.15, 1.4, 1.35, 1.25, 1.25, 1.2], square: 2.6, round0: true, seg: 16, rings: 30 });
  b.lathe([[0.001, 0.03], [0.02, 0.026], [0.036, 0.008], [0.04, -0.006], [0.036, -0.012], [0.03, -0.014]], 16, (_p, n) => mixc(BRASS, BRASS_L, Math.max(0, n.y)), T(0, -0.139, -0.094, Math.PI - 0.42, 0, 0), { jitter: 0.02 });
  // twin barrels: brass for powder over sea-glass for water, banded
  const band = (z: number, r: number): [number, number][] => [[r, z], [r + 0.0045, z + 0.003], [r + 0.0045, z + 0.011], [r, z + 0.014]];
  b.lathe([[0.0001, 0], [0.031, 0], [0.032, 0.02], [0.029, 0.03], ...band(0.05, 0.028), [0.0265, 0.2], ...band(0.24, 0.026), [0.0245, 0.42], [0.03, 0.436], [0.031, 0.452], [0.025, 0.458], [0.017, 0.458], [0.016, 0.38], [0.0001, 0.38]], 18, (p) => (p.z > 0.458 && Math.hypot(p.x, p.y - 0.092) < 0.018 ? 0x3a2a24 : mixc(BRASS, BRASS_L, 0.15 + Math.max(0, p.y - 0.09) * 14)), along(0.04, 0.092), { jitter: 0.015 });
  b.lathe([[0.0001, 0], [0.026, 0], ...band(0.05, 0.025), [0.024, 0.2], ...band(0.24, 0.0235), [0.0225, 0.42], [0.028, 0.436], [0.029, 0.45], [0.022, 0.456], [0.015, 0.456], [0.014, 0.38], [0.0001, 0.38]], 16, (p) => (p.z > 0.456 && Math.hypot(p.x, p.y - 0.044) < 0.016 ? 0x12444a : mixc(0x35b5a8, 0x9af2e2, 0.2 + Math.max(0, p.z - 0.3) * 1.4)), along(0.04, 0.044), { jitter: 0.015 });
  // breech, tang, sights
  limb(b, [[0, 0.098, -0.035], [0, 0.104, 0.0], [0, 0.1, 0.05]], [0.012, 0.019, 0.022], BRASS, { flat: [0.8, 0.9, 1], round0: true, seg: 12 });
  for (const s of [1, -1]) b.box(0.0065, 0.017, 0.009, BRASS_L, T(s * 0.0085, 0.128, 0.052));
  b.ico(0.0065, 1, 0xfff6d8, T(0, 0.1275, 0.462)).box(0.004, 0.01, 0.008, BRASS, T(0, 0.12, 0.462));
  lock(b, 0.036, 0.042, 0.045);
  scroll(b, 0.0335, 0.012, 0.17, 0.026);
  guard(b, -0.018, 0.075);
  return [b, rightHand(0.42, [0, -0.034, 0.078])];
}

function blunderbuss(): Builder[] {
  const b = new Builder(102); b.crease = 58;
  limb(b, [[0, 0.03, 0.46], [0, 0.026, 0.32], [0, 0.03, 0.14], [0, 0.03, 0.02], [0, 0.002, -0.06], [0, -0.022, -0.14], [0, -0.042, -0.21], [0, -0.055, -0.27]], [0.028, 0.041, 0.043, 0.04, 0.031, 0.033, 0.036, 0.037], grain(ROSE, ROSE_D), { flat: [0.9, 1.0, 1.15, 1.2, 1.15, 1.3, 1.5, 1.62], square: 2.7, round0: true, seg: 18, rings: 36 });
  butt(b, -0.0555, -0.274, 0.037, 1.62);
  // the bell: turned brass, a rolled lip, dark inside
  b.lathe([[0.0001, -0.012], [0.012, -0.012], [0.016, -0.004], [0.03, -0.003], [0.033, 0.004], [0.042, 0.005], [0.046, 0.014], [0.046, 0.034], [0.04, 0.045], [0.039, 0.16], [0.044, 0.165], [0.044, 0.18], [0.039, 0.186], [0.041, 0.36], [0.05, 0.46], [0.068, 0.54], [0.1, 0.605], [0.121, 0.63], [0.13, 0.64], [0.132, 0.652], [0.124, 0.66], [0.112, 0.652], [0.075, 0.56], [0.034, 0.46], [0.0001, 0.44]], 26, (p, n) => (n.z > 0.1 && p.z < 0.705 ? 0x5a3420 : mixc(BRASS, BRASS_L, 0.12 + Math.max(0, n.y) * 0.45)), along(0.06, 0.082), { jitter: 0.012 });
  for (const z of [0.2, 0.4]) b.lathe([[0.043, 0], [0.047, 0.004], [0.047, 0.018], [0.043, 0.022]], 20, STEEL_L, along(z, 0.082), { jitter: 0.01 });
  // the barnacles it is named for, crowded on the near shoulder of the bell
  for (const [a, z, r, s] of [[0.5, 0.56, 0.055, 1], [0.95, 0.585, 0.062, 0.8], [0.15, 0.6, 0.074, 0.7], [0.75, 0.52, 0.05, 0.7], [1.5, 0.555, 0.053, 0.65], [0.35, 0.5, 0.047, 0.55]] as const) {
    const n = new THREE.Vector3(Math.cos(a), Math.sin(a), -0.35).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    b.lathe([[0.02 * s, 0], [0.017 * s, 0.009 * s], [0.0105 * s, 0.0185 * s], [0.0075 * s, 0.0185 * s], [0.004 * s, 0.01 * s], [0.0001, 0.009 * s]], 9, (_p, m) => mixc(0xe9e4ee, 0xb7a9c6, m.dot(n) < 0.35 ? 0.25 : 0), new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * r, 0.082 + Math.sin(a) * r, z), q, new THREE.Vector3(1, 1, 1)), { jitter: 0.05 });
  }
  limb(b, [[0, 0.098, 0.062], [0, 0.083, 0.02], [0, 0.056, -0.03], [0, 0.036, -0.075]], [0.0125, 0.0125, 0.0105, 0.007], STEEL, { flat: [0.4], round1: true, seg: 10 });
  b.ico(0.0075, 1, 0xfff6d8, T(0, 0.219, 0.695)).box(0.02, 0.012, 0.016, BRASS, T(0, 0.13, 0.075));
  lock(b, 0.045, 0.05, 0.04, 1.2);
  scroll(b, 0.0355, -0.034, -0.175, 0.026);
  guard(b, -0.022, 0.07);
  return [b, rightHand(0.5, [0, -0.038, 0.072]), leftHand(0.33, 0.042, -0.012, 0.062)];
}

function harpoon(): Builder[] {
  const b = new Builder(103); b.crease = 58;
  limb(b, [[0, 0.03, 0.44], [0, 0.026, 0.3], [0, 0.028, 0.14], [0, 0.028, 0.02], [0, 0.002, -0.06], [0, -0.02, -0.14], [0, -0.04, -0.21], [0, -0.052, -0.27]], [0.026, 0.037, 0.041, 0.04, 0.031, 0.033, 0.0355, 0.0365], grain(TEAL, TEAL_D), { flat: [0.8, 0.95, 1.1, 1.2, 1.15, 1.3, 1.5, 1.6], square: 2.7, round0: true, seg: 18, rings: 36 });
  butt(b, -0.0525, -0.274, 0.0365, 1.6);
  // an open steel trough the harpoon lies in, on brass saddles
  for (const s of [1, -1]) limb(b, [[s * 0.021, 0.07, 0.0], [s * 0.021, 0.07, 0.25], [s * 0.019, 0.07, 0.48]], [0.0085, 0.0085, 0.007], STEEL, { flat: [1.5], round0: true, round1: true, seg: 9 });
  for (const z of [0.03, 0.22, 0.4]) limb(b, [[-0.034, 0.05, z], [-0.026, 0.078, z], [0, 0.056, z], [0.026, 0.078, z], [0.034, 0.05, z]], [0.0085, 0.008, 0.008, 0.008, 0.0085], BRASS, { round0: true, round1: true, seg: 8 });
  // the bow: sprung steel swept back, brass tips, a taut cord to the catch
  for (const s of [1, -1]) {
    limb(b, [[0, 0.046, 0.43], [s * 0.07, 0.05, 0.445], [s * 0.15, 0.055, 0.42], [s * 0.205, 0.06, 0.36]], [0.013, 0.012, 0.0095, 0.0065], STEEL_D, { flat: [1.7, 1.6, 1.4, 1.2], round1: true, seg: 10 });
    b.ico(0.0125, 1, BRASS_L, T(s * 0.206, 0.0605, 0.357));
    b.tube([V([s * 0.204, 0.062, 0.358]), V([s * 0.11, 0.075, 0.215]), V([s * 0.018, 0.085, 0.075])], 0.0036, 0.0036, 5, 0xf2e6cc);
  }
  b.box(0.03, 0.026, 0.036, BRASS, T(0, 0.074, 0.056));
  // the reel, on the near side: a drum of rope between two brass cheeks, a crank and its knob
  const R = T(0.046, 0.012, 0.13, 0, 0, -Math.PI / 2);
  b.lathe([[0.0001, 0], [0.05, 0], [0.052, 0.003], [0.052, 0.008], [0.03, 0.01], [0.03, 0.044], [0.052, 0.046], [0.052, 0.052], [0.046, 0.056], [0.014, 0.058], [0.0001, 0.06]], 22, (_p, n) => mixc(BRASS, BRASS_L, Math.max(0, n.x) * 0.5), R, { jitter: 0.015 });
  for (let i = 0; i < 5; i++) b.add(new THREE.TorusGeometry(0.0375, 0.0058, 6, 20), i % 2 ? 0xe9d6ac : 0xd9c08e, R.clone().multiply(T(0, 0.0145 + i * 0.0066, 0, Math.PI / 2, 0, 0)), { jitter: 0.02 });
  b.tube([V([0.106, 0.012, 0.13]), V([0.112, 0.03, 0.112]), V([0.112, 0.048, 0.096])], 0.0062, 0.005, 7, STEEL_L).ico(0.0125, 1, WOOD_D, T(0.122, 0.05, 0.094));
  b.tube([V([0.07, 0.048, 0.14]), V([0.05, 0.066, 0.2]), V([0.02, 0.078, 0.3])], 0.0048, 0.0048, 6, 0xe9d6ac);
  scroll(b, 0.035, -0.032, -0.175, 0.026);
  guard(b, -0.022, 0.07);
  return [b, rightHand(0.5, [0, -0.038, 0.072]), leftHand(0.31, 0.038, -0.01, 0.058)];
}
/** the harpoon itself */
function dart(): Builder {
  const b = new Builder(104); b.crease = 50;
  b.cyl(0.0095, 0.0105, 0.6, 10, (p) => mixc(STEEL, STEEL_L, 0.3 + p.y * 2), along(0.09, 0.084), { jitter: 0.02 });
  for (const z of [0.12, 0.5, 0.62]) b.cyl(0.0135, 0.0135, 0.014, 12, BRASS, along(z, 0.084));
  b.lathe([[0.012, 0], [0.024, 0.02], [0.02, 0.05], [0.0001, 0.17]], 4, (_p, n) => mixc(STEEL_L, 0xffffff, Math.max(0, n.y) * 0.8), along(0.69, 0.084), { jitter: 0.01, facet: true });
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i * Math.PI * 2) / 3, c = Math.cos(a), s = Math.sin(a);
    limb(b, [[c * 0.012, 0.084 + s * 0.012, 0.73], [c * 0.034, 0.084 + s * 0.034, 0.695], [c * 0.046, 0.084 + s * 0.046, 0.655]], [0.0085, 0.0065, 0.002], STEEL_L, { round1: true, seg: 6, rings: 6 });
  }
  return b;
}

const TIP: Record<RangedId, P> = { flintlock: [0, 0.07, 0.5], harpoon: [0, 0.084, 0.86], blunderbuss: [0, 0.082, 0.72] };
const made = new Map<RangedId, FpGun>();
let mat: THREE.Material | null = null;

/** The gun in the hands, built once. */
export function fpGun(id: RangedId): FpGun {
  let g = made.get(id);
  if (g) return g;
  mat ??= toonMaterial({ rim: 0.55, noWater: true });
  const add = (parts: Builder[]) => { const all = new Builder(100); all.crease = 60; for (const p of parts) all.merge(p); const m = new THREE.Mesh(all.build(), mat!); m.frustumCulled = false; group.add(m); return m; };
  const group = new THREE.Group();
  add(id === 'flintlock' ? flintlock() : id === 'blunderbuss' ? blunderbuss() : harpoon());
  const bolt = id === 'harpoon' ? add([dart()]) : null;
  markFigure(group);
  g = { group, tip: V(TIP[id]), bolt };
  made.set(id, g);
  return g;
}

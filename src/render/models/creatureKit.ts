// What every sculpted creature shares: its three bodies (near, far, the ink line's hull), the bake, a
// material of its own with a rim glow, and a few frames for laying parts on a surface.

import * as THREE from 'three';
import { RigBuilder, type Rig } from '../rig';
import { pageTier } from '../tier';
import { charMaterial, faceUniforms, outlineMaterial } from './charMaterial';
import { BakeJob, bakeLater } from './bake';
import { creatureAtlas } from './creaturePaint';
import { lerp, type FormOpts, type Sculpt, type Skin } from './sculpt';
import type { CreatureInput } from './creatures';

export type Lod = 'near' | 'far' | 'hull';

export interface KitOpts {
  /** a sphere round every pose, in model space */
  bounds: THREE.Sphere;
  /** how far the bake's rays look for a neighbour (m) */
  reach?: number;
  /** the far body takes over here (m) */
  farAt?: number;
  /** the ink line is drawn out to here (m) */
  outlineTo?: number;
  /** detail of the phone's near body and of the far body (defaults 0.6 and 0.4) */
  phoneQ?: number; farQ?: number;
  /** detail of the ink line's hull (default 0.6, phone 0.4 or less): a big body with many parts can take less */
  hullQ?: number;
  /** a glass body: how much shows through where it faces the lens (see `glassy`); blended, so only where GLASS is on */
  glass?: number;
}

const ASK = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('glass') : null;
/** see-through glass bodies: desktop only (one blended draw each, sorted with the other blended things); `?glass=0` turns it off */
export const GLASS = typeof document !== 'undefined' && ASK !== '0' && pageTier().name !== 'phone';

/** mark the vertices a form laid since `from` (S.pos.length / 3 before it) as glass, by `k` (0..1) */
export function glassy(S: Sculpt, from: number, k: number | ((i: number) => number)): void {
  for (let i = from, n = S.pos.length / 3; i < n; i++) S.chr[i * 4 + 3] = -(typeof k === 'number' ? k : k(i - from));
}
/** move the triangles laid since `from` (S.idx.length before them) to the end, so a blended body draws them over what is inside */
export function drawLast(S: Sculpt, from: number, to: number): void {
  S.idx.push(...S.idx.splice(from, to - from));
}

/** detail by body: near 1 (phone 0.6), far 0.4, hull 0.6 (phone 0.4) */
export function sculptRig(rb: RigBuilder, make: (q: number, lod: Lod) => THREE.BufferGeometry, o: KitOpts): Rig {
  const phone = pageTier().name === 'phone';
  const near = make(phone ? o.phoneQ ?? 0.6 : 1, 'near'), far = make(o.farQ ?? 0.4, 'far'), hull = make(phone ? Math.min(0.4, o.phoneQ ?? 0.4, (o.hullQ ?? 0.6) * 0.67) : o.hullQ ?? 0.6, 'hull');
  const reach = o.reach ?? 0.25;
  if (typeof document === 'undefined') { new BakeJob(near); new BakeJob(far); }
  else { bakeLater(near, { rays: phone ? 10 : 16, reach }); bakeLater(far, { rays: 8, reach }); }
  return rb.skinned(near, {
    material: () => {
      const f = faceUniforms(null);
      f.uGlow = { value: new THREE.Vector4(0, 0, 0, 0) };
      f.uCostMap.value = creatureAtlas(phone ? 256 : 512);
      if (o.glass && GLASS) f.uGlassA = { value: o.glass };
      const m = charMaterial(f);
      if (o.glass && GLASS) m.transparent = true;
      m.userData.glow = f.uGlow.value;
      return m;
    },
    far, farAt: o.farAt ?? 18, outline: outlineMaterial(), outlineTo: o.outlineTo ?? 16, hull, bounds: o.bounds,
  });
}

/** the rim glow of a body made by sculptRig: rgb and strength (a ward, a frenzy) */
export function glowOf(rig: Rig): THREE.Vector4 { return rig.material.userData.glow as THREE.Vector4; }

const _q = new THREE.Quaternion(), _y = new THREE.Vector3(0, 1, 0), _s = new THREE.Vector3(1, 1, 1), _n = new THREE.Vector3();
/** a frame at `pos` whose y axis lies along `n` (a part standing on a surface), turned by `spin` about it */
export function frame(pos: THREE.Vector3, n: THREE.Vector3, spin = 0, scale = 1): THREE.Matrix4 {
  _q.setFromUnitVectors(_y, _n.copy(n).normalize());
  if (spin) _q.multiply(new THREE.Quaternion().setFromAxisAngle(_y, spin));
  return new THREE.Matrix4().compose(pos, _q, _s.set(scale, scale, scale));
}

export const sat = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);
export const ease = (t: number): number => t * t * (3 - 2 * t);
export const easeOut = (t: number): number => 1 - (1 - t) * (1 - t);
/** x moves toward `to` at `rate` a second */
export const toward = (x: number, to: number, rate: number, dt: number): number => (x < to ? Math.min(to, x + rate * dt) : Math.max(to, x - rate * dt));

/**
 * A colour that gives off its own light and keeps its hue: the toon shader takes what is above 1 as glow,
 * so the colour is scaled up whole (its strong channels glow, its weak ones stay paint).
 */
export function hot(hex: number | THREE.Color, k = 1): THREE.Color {
  const c = new THREE.Color(hex);
  return c.multiplyScalar(1 + k);
}

/** where an attack is: -1 wound up, +1 struck, back to 0 */
export function drive(s: CreatureInput): number {
  if (!s.atk) return 0;
  if (s.atkPhase === 0) return -easeOut(s.atkU);
  if (s.atkPhase === 1) return -1 + 2 * ease(sat(s.atkU * 1.6));
  return 1 - ease(s.atkU);
}

/** an elite's state as a rim of light: a ward is a cool rim that breathes, a frenzy a hot one that beats */
export function affixGlow(glow: THREE.Vector4, s: CreatureInput): boolean {
  if (s.dead >= 0) { glow.w = 0; return false; }
  if (s.ward) { glow.set(0.4, 0.85, 1.0, 0.55 + 0.2 * Math.sin(s.time * 3)); return true; }
  if (s.frenzy) { glow.set(1.0, 0.22, 0.08, 0.65 + 0.35 * Math.sin(s.time * 14)); return true; }
  glow.w = 0;
  return false;
}

/** a frame at `at` whose y lies along `y` and whose x (a fin's or feather's thickness) is as near `x` as that allows */
export function basis(at: THREE.Vector3, y: THREE.Vector3, x: THREE.Vector3): THREE.Matrix4 {
  const Y = y.clone().normalize(), Z = x.clone().cross(Y).normalize(), X = Y.clone().cross(Z);
  return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(at);
}

export interface FanOpts { fork?: number; scallop?: number; root?: number; seg?: number; rows?: number; line?: number; col?: (r: number, w: number) => THREE.Color | number }
/**
 * A rayed fan with thickness (a fin, a tail of feathers, a moth's wing): opened `spread` rad either side
 * of its frame's y, `len` long, its edge scalloped between the rays; `fork` notches its middle. `col`
 * paints it by how far out (r 0..1) and across (w -1..1) a point is.
 */
export function fan(S: Sculpt, m: THREE.Matrix4, len: number, spread: number, thick: number, lo: number, hi: number, skin: Skin, o: FanOpts = {}): void {
  const TAU = Math.PI * 2, seg = Math.max(8, Math.round(S.n(o.seg ?? 20, 8) / 4) * 4), root = o.root ?? 0.16, sc = o.scallop ?? 0.12, line = new THREE.Color(lo).lerp(new THREE.Color(0x141428), 0.3);
  const wOf = (u: number): number => (u < 0.5 ? 1 - 4 * u : 4 * u - 3), rayOf = (w: number): number => 0.5 + 0.5 * Math.cos(w * seg * 0.25 * Math.PI);
  const c = new THREE.Color();
  S.ball([0, 0, 0], 1, seg, S.n(o.rows ?? 7, 4), {
    skin, m,
    col: (_p, u, v) => {
      const r = (1 + Math.cos(v * Math.PI)) / 2, w = wOf(u);
      if (o.col) c.set(o.col(r, w)); else c.set(lo).lerp(new THREE.Color(hi), sat((r - 0.3) * 1.6));
      return c.lerp(line, (1 - rayOf(w)) * (o.line ?? 0.4) * sat(r * 2.5));
    },
    shape: (d, p) => {
      const a0 = Math.atan2(d.x, d.z), u = (a0 < 0 ? a0 + TAU : a0) / TAU, w = wOf(u), r = (1 + d.y) / 2;
      const R = len * lerp(root, 1, r) * (1 - (o.fork ?? 0) * Math.pow(1 - Math.abs(w), 1.5) * r) * (1 - 0.1 * w * w) * (1 - sc * (1 - rayOf(w)) * r), a = w * spread * lerp(0.5, 1, r);
      p.set(thick * Math.sin(a0) * Math.sqrt(Math.max(0, 1 - Math.pow(r, 6))) * lerp(1, 0.4, r), Math.cos(a) * R, Math.sin(a) * R);
    },
  });
}

export interface Surf { p: THREE.Vector3; n: THREE.Vector3 }
export interface Dome {
  /** the point at `az` round (0 the front, toward +x) and `v` along the profile, lifted off the surface, and the way it faces */
  at(az: number, v: number, lift?: number): Surf;
  /** lay the surface (or a band of it, v0..v1) into a sculpt */
  add(S: Sculpt, seg: number, rows: number, o: FormOpts, v0?: number, v1?: number): void;
}
/**
 * A body turned on a wheel: `prof(v)` gives [radius, height] from its top (v 0) down and round to its foot or
 * the middle of its underside (v 1); `warp` may push each point (a frilled rim, a scalloped skirt). Parts laid
 * on it (eyes, veins, fins) ask `at` for their place.
 */
export function dome(prof: (v: number) => [number, number], warp?: (az: number, v: number, p: THREE.Vector3) => void): Dome {
  const raw = (az: number, v: number, out: THREE.Vector3): THREE.Vector3 => {
    const [r, y] = prof(v);
    out.set(Math.sin(az) * Math.max(1e-4, r), y, Math.cos(az) * Math.max(1e-4, r));
    if (warp) warp(az, v, out);
    return out;
  };
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3();
  return {
    at(az, v, lift = 0) {
      const e = 0.006;
      raw(az, Math.min(1, v + e), a); raw(az, Math.max(0, v - e), b); raw(az + e * 3, v, c); raw(az - e * 3, v, d);
      const n = a.sub(b).cross(c.sub(d)).normalize().clone();
      return { p: raw(az, v, new THREE.Vector3()).addScaledVector(n, lift), n };
    },
    add(S, seg, rows, o, v0 = 0, v1 = 1) { S.grid(rows, seg, (u, v, out) => { raw(u * Math.PI * 2, lerp(v0, v1, v), out); }, o); },
  };
}

export interface EyeLook {
  /** half width and half height (m) */
  w: number; h: number;
  rim: number | THREE.Color; iris: number | THREE.Color;
  /** the iris low down (paler), the pupil */
  low?: number | THREE.Color; pupil?: number | THREE.Color;
  skin?: Skin;
  /** turned about the way it faces (an angry slant) */
  tilt?: number;
  /** which side the big light sits (+1 toward +x; the default -1 is the viewer's left) */
  light?: number;
  /** a white round the iris: the iris goes tall and narrow inside it, the white showing either side and below */
  white?: number | THREE.Color;
  /** an upper lid line along the top of the white, thick in the middle and tapering to both corners */
  lid?: number | THREE.Color;
}
/** An anime eye painted on a surface in layers: a dark rim, the iris (paler low down), the pupil, two lights. */
export function paintedEye(S: Sculpt, at: Surf, e: EyeLook, lights = true): void {
  const t = Math.min(e.w, e.h) * 0.3, ls = e.light ?? -1;
  const layer = (k: number): THREE.Matrix4 => frame(at.p.clone().addScaledVector(at.n, -t * 0.55 + k * t * 0.2), at.n, e.tilt ?? 0);
  const o = (col: FormOpts['col'], k: number): FormOpts & { v1: number } => ({ col, skin: e.skin, m: layer(k), v1: 0.5 });
  S.ball([0, 0, 0], [e.w, t, e.h], S.n(20, 10), 3, o(e.rim, 0));
  const low = e.low ?? e.iris;
  if (e.white !== undefined) {
    // the white, then a tall iris under the lid, the pupil, the lid line, the lights
    S.ball([0, 0, e.h * 0.02], [e.w * 0.92, t, e.h * 0.93], S.n(20, 10), 3, o(e.white, 1));
    S.ball([0, 0, -e.h * 0.03], [e.w * 0.7, t, e.h * 0.86], S.n(18, 9), 3, o((p) => (p.z > e.h * 0.12 ? low : e.iris), 2));
    if (e.pupil !== undefined) S.ball([0, 0, -e.h * 0.08], [e.w * 0.34, t, e.h * 0.44], S.n(14, 7), 2, o(e.pupil, 3));
    if (e.lid !== undefined) {
      const arc: THREE.Vector3[] = [];
      for (let i = 0; i <= 8; i++) { const a = Math.PI + 0.12 - (i / 8) * (Math.PI + 0.24); arc.push(new THREE.Vector3(Math.cos(a) * e.w * 1.0, 0, -Math.sin(a) * e.h * 0.97)); }
      S.tube(arc, (u) => e.h * (0.025 + 0.085 * Math.pow(Math.sin(Math.PI * u), 0.8)), S.n(6, 4), S.n(12, 8), { col: e.lid, skin: e.skin, m: layer(4) });
    }
    if (lights) {
      S.ball([e.w * 0.22 * ls, 0, -e.h * 0.36], [e.w * 0.24, t, e.h * 0.2], S.n(10, 6), 2, o(hot(0xffffff, 0.12), 5));
      S.ball([-e.w * 0.2 * ls, 0, e.h * 0.38], [e.w * 0.12, t, e.h * 0.09], 5, 2, o(hot(0xffffff, 0.12), 5));
    }
    return;
  }
  S.ball([0, 0, e.h * 0.03], [e.w * 0.8, t, e.h * 0.83], S.n(18, 9), 3, o((p) => (p.z > e.h * 0.22 ? low : e.iris), 1));
  if (e.pupil !== undefined) S.ball([0, 0, -e.h * 0.04], [e.w * 0.5, t, e.h * 0.52], S.n(14, 7), 2, o(e.pupil, 2));
  if (lights) {
    S.ball([e.w * 0.3 * ls, 0, -e.h * 0.42], [e.w * 0.33, t, e.h * 0.25], S.n(10, 6), 2, o(hot(0xffffff, 0.12), 3));
    S.ball([-e.w * 0.3 * ls, 0, e.h * 0.42], [e.w * 0.15, t, e.h * 0.11], 5, 2, o(hot(0xffffff, 0.12), 3));
  }
}

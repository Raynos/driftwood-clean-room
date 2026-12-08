// Soft bodies, sculpted: the Puddle Jelly (a glossy dome on a scalloped skirt, a paler cap run down over
// it, a row of fins, a painted face) and the three jellyfish (a bell with a frilled rim and an underside,
// ribbon arms, bead-strung tentacles; the Lantern's warm heart, the Abyss's crown, veins and slit eyes,
// the Stormglass Wisp's lightning and its ring of shards). One skinned body each with a far body and an
// ink line (creatureKit). Nothing is see-through: the gloss, the heart and the bubbles are painted.
//
// States through CreatureInput: a blob's `small` (a droplet: a teardrop, no fins, flung out stretched,
// trembling when it is about to run back) and `merged` (two lobes pulling into one); a jelly's shock
// (the strike of any attack flares the rim and lights its edge), `sp` 'blink' (drawn in to a spark of
// light, whole, and out again) and 'fade'; stagger reels both; `ward` and `frenzy` are a rim of light.

import * as THREE from 'three';
import { RigBuilder, type Rig } from '../rig';
import type { Creature } from './creatures';
import { M, Sculpt, cr, lerp, mix, sstep, type FormOpts, type Skin } from './sculpt';
import { GLASS, affixGlow, dome, drawLast, drive, ease, frame, glassy, glowOf, hot, paintedEye, sat, sculptRig, toward, type Dome, type Lod } from './creatureKit';

const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const cache = new Map<string, Rig>();

/** a lens of paint lying on a dome: `daz` wide round it and `dv` tall along it at its middle */
function lens(S: Sculpt, D: Dome, az: number, v: number, daz: number, dv: number, lift: number, n: number, o: FormOpts): void {
  S.grid(2, n, (u, w, out) => { const k = Math.pow(Math.sin(Math.PI * Math.min(0.96, Math.max(0.04, u))), 0.6); out.copy(D.at(az + (u - 0.5) * daz, v + (w - 0.5) * dv * k, lift * (w === 0.5 ? 1 : 0.4)).p); }, o);
}
/** a line of paint along a dome through (az, v) points */
function vein(S: Sculpt, D: Dome, pts: (readonly [number, number])[], r0: number, r1: number, o: FormOpts): void {
  S.tube(pts.map(([az, v]) => D.at(az, v, r0 * 0.3).p), (t) => lerp(r0, r1, t), 4, Math.max(2, S.n(pts.length * 2, pts.length)), o);
}

// =====================================================================================
// the Puddle Jelly
// =====================================================================================
const BR = 0.56, BH = 0.74, LOBE_X = 1.6;
/** seconds a droplet lives before it runs back (the sim's MERGE_T), for the tremble that warns of it */
const RUN_BACK = 3.5;

export function blob(lookKey: string, rare: boolean): Creature {
  const key = `blob:${lookKey}:${rare}`;
  let rig = cache.get(key);
  if (rig) rig = rig.clone();
  else {
    const rb = new RigBuilder();
    rb.bone('root', null).bone('body', 'root', 0, 0, 0).bone('top', 'body', 0, BH * 0.55, 0).bone('crest', 'top', 0, BH * 0.4, 0).bone('eyes', 'body', 0, 0.36, 0.5).bone('lobe', 'root', LOBE_X, 0, 0);
    // from the top (v 0) down to the foot, with more rows low down where the skirt turns
    const prof = (v: number): [number, number] => {
      const t = Math.pow(1 - v, 1.5), a = (t * Math.PI) / 2;
      const flare = 0.17 * Math.exp(-(((t - 0.035) / 0.075) ** 2)) - 0.035 * Math.exp(-(((t - 0.2) / 0.09) ** 2));
      return [BR * (Math.pow(Math.cos(a), 0.6) + flare), BH * Math.pow(Math.sin(a), 1.08)];
    };
    const D = dome(prof, (az, v, p) => { const t = Math.pow(1 - v, 1.5), k = 1 + (0.085 * Math.cos(az * 7 + 0.6) + 0.04 * Math.cos(az * 3 + 1)) * Math.exp(-((t / 0.13) ** 2)); p.x *= k; p.z *= k; });
    const make = (q: number, lod: Lod): THREE.BufferGeometry => {
      const S = new Sculpt(q), near = lod === 'near', hull = lod === 'hull', fine = near && q > 0.7;
      const BODY = rb.boneIndex('body'), TOP = rb.boneIndex('top'), CREST = rb.boneIndex('crest'), EYES = rb.boneIndex('eyes'), LOBE = rb.boneIndex('lobe');
      const c1 = rare ? 0xff8ad8 : 0x4ed8c0, c2 = rare ? 0xd0508a : 0x1ea0a8, c3 = rare ? 0xfff0c0 : 0xc8fff0;
      const deep = mix(c1, c2, 0.62), pale = mix(c1, c3, 0.5), ink = mix(c2, 0x08283a, 0.72), white = hot(0xffffff, 0.15);
      const soft: Skin = (p, o) => { o.a = TOP; o.b = BODY; o.w = sstep(BH * 0.5, BH * 0.92, p.y); };
      const vb = S.pos.length / 3;
      D.add(S, S.n(30, 14), S.n(16, 9), { col: (p) => { const y = p.y / BH; return mix(mix(c1, deep, sstep(0.52, 0.14, y)), pale, sstep(0.1, 0.02, y)); }, skin: soft });
      glassy(S, vb, 0.8);
      S.ball([0, 0.012, 0], [BR * 1.1, 0.012, BR * 1.1], S.n(14, 8), 2, { col: deep, skin: BODY, v0: 0.5 });
      // the paler cap, run down over the dome in drips
      const edge = (az: number): number => 0.43 + 0.05 * Math.sin(az * 5 + 0.4) + 0.035 * Math.sin(az * 3 + 2) + 0.018 * Math.sin(az * 8);
      S.grid(S.n(7, 4), S.n(30, 14), (u, v, out) => { const az = u * TAU, vv = Math.min(1, v * 1.12); out.copy(D.at(az, vv * edge(az), vv >= 1 ? -0.008 : 0.013).p); }, { col: (p) => mix(pale, c3, sstep(BH * 0.6, BH, p.y) * 0.6), skin: soft });
      // a row of fins over the top, swept back
      const fin = rare ? 0xffe07a : 0xff9a4a;
      const slant = 2.5;
      for (const [az, v, h, len] of [[slant + Math.PI, 0.2, 0.13, 0.085], [slant + Math.PI, 0.07, 0.2, 0.11], [slant, 0.08, 0.22, 0.12], [slant, 0.2, 0.17, 0.1], [slant, 0.3, 0.11, 0.075]] as const) {
        const s = D.at(az, v, -0.004);
        S.ball([0, h * 0.3, 0], [0.05, h * 0.7, len], S.n(8, 5), S.n(6, 4), {
          col: (p) => (p.y > h * 0.6 ? mix(fin, 0xfff0c0, 0.45) : p.y < h * 0.08 ? mix(fin, 0xc04a20, 0.4) : fin), skin: CREST, m: frame(s.p, s.n, slant + Math.PI),
          shape: (d, p) => { if (d.y > 0) { const k = 1 - d.y * 0.75; p.x *= k; p.z = p.z * k - d.y * d.y * len * 0.6; } },
        });
      }
      // the second lobe of a blob that has just run back together (held shrunk to nothing otherwise)
      S.ball([LOBE_X, 0.24, 0], [0.42, 0.32, 0.42], S.n(14, 8), S.n(7, 4), { col: (p) => (p.y > 0.4 ? pale : p.y < 0.12 ? deep : c1), skin: LOBE, v1: 0.72 });
      if (!hull) {
        for (const sd of [1, -1]) {
          paintedEye(S, D.at(0.37 * sd, 0.52), { w: 0.07, h: 0.108, rim: ink, iris: mix(c2, 0x0a4a5a, 0.4), low: mix(c1, 0xffffff, 0.3), pupil: mix(ink, 0x000000, 0.35), skin: EYES }, near);
          if (near) S.tube([D.at(0.24 * sd, 0.4, 0.004).p, D.at(0.37 * sd, 0.375, 0.004).p, D.at(0.5 * sd, 0.395, 0.004).p], (t) => 0.012 * Math.sin(Math.PI * (0.15 + t * 0.7)), 4, 4, { col: ink, skin: BODY });
        }
        // an open smile with its tongue
        const mo = D.at(0, 0.645);
        S.ball([0, 0, 0], [0.06, 0.016, 0.052], S.n(10, 6), 2, { col: rare ? 0x8a1e4a : 0x7a1e2a, skin: BODY, m: frame(mo.p.clone().addScaledVector(mo.n, -0.006), mo.n), v1: 0.5, shape: (_d, p) => { if (p.z < 0) p.z *= 0.3; } });
        S.ball([0, 0, 0.024], [0.036, 0.016, 0.022], 8, 2, { col: 0xff8a9a, skin: BODY, m: frame(mo.p.clone().addScaledVector(mo.n, -0.002), mo.n), v1: 0.5 });
        // the gloss: a long light and a dot on the cap, a soft one low on the side
        lens(S, D, -0.86, 0.25, 0.62, 0.075, 0.024, S.n(10, 5), { col: white, skin: soft });
        lens(S, D, -0.36, 0.3, 0.13, 0.05, 0.024, 5, { col: white, skin: soft });
        lens(S, D, 1.05, 0.58, 0.34, 0.06, 0.006, S.n(8, 5), { col: mix(c1, 0xffffff, 0.5), skin: BODY });
        // bubbles in it
        if (near) for (const [az, v, r] of [[0.95, 0.66, 0.036], [-1.1, 0.72, 0.028], [0.62, 0.79, 0.02], [-0.6, 0.76, 0.018], [2.4, 0.68, 0.032], [-2.3, 0.6, 0.026], [3.3, 0.74, 0.022]] as const) {
          const s = D.at(az, v, 0.002), m = frame(s.p, s.n);
          S.torus(r, r * 0.22, fine ? 9 : 6, 4, { col: mix(pale, 0xffffff, 0.55), skin: BODY, m });
          if (fine) S.ball([r * 0.3, 0.001, -r * 0.3], [r * 0.3, 0.004, r * 0.22], 5, 2, { col: white, skin: BODY, m, v1: 0.5 });
        }
      }
      return S.build();
    };
    const built = sculptRig(rb, make, { bounds: new THREE.Sphere(V(0, 0.5, 0), 1.0), reach: 0.2, phoneQ: 0.55, farQ: 0.35 });
    cache.set(key, built);
    rig = built.clone();
  }

  const B = rig.bones, glow = glowOf(rig);
  let ph = 0, sq = 0, sqv = 0, age = 0, dazeK = 0, was = false;
  return {
    rig, root: rig.root, height: 1.0, span: 1.5,
    update(dt, s) {
      // a droplet's and a merged blob's clocks start when the sim says so
      const now = !!s.small || !!s.merged;
      if (now !== was) { was = now; age = 0; }
      age += dt;
      const d = drive(s), mv = sat(s.speed / 1.2), alive = s.dead < 0, t = s.time, small = !!s.small;
      ph += dt * (2.2 + s.speed * 1.6);
      // hop cycle: squash at contact, stretch in the air
      const hop = Math.max(0, Math.sin(ph)) * mv, contact = Math.max(0, -Math.sin(ph)) * mv;
      let y = hop * 0.42, target = hop * 0.22 - contact * 0.3 + Math.sin(t * 2.4) * 0.035, yaw = 0, roll = 0;
      if (s.atk) { const w = Math.max(0, -d), st = Math.max(0, d); target = w * 0.5 - st * 0.55; y = w * 0.5 + (s.atkPhase === 1 ? Math.sin(s.atkU * Math.PI) * 0.9 : 0); if (s.atk === 'spin') yaw = s.atkPhase === 1 ? ease(s.atkU) * TAU : 0; }
      if (s.hurt > 0) target -= s.hurt * 0.3;
      dazeK = toward(dazeK, (s.stagger || s.sp === 'dazed') && alive ? 1 : 0, 5, dt);
      if (dazeK > 0) { roll = Math.sin(t * 5.5) * 0.16 * dazeK; target += Math.sin(t * 11) * 0.07 * dazeK - 0.1 * dazeK; }
      // a droplet: flung out stretched, and trembling when it is about to run back to its twin
      const born = small ? 1 - ease(sat(age / 0.5)) : 0, back = small && alive ? sat((age - (RUN_BACK - 0.7)) / 0.7) : 0;
      if (born > 0) { target += born * 0.5; roll += Math.sin(age * 20) * 0.12 * born; }
      if (back > 0) { target += Math.sin(t * 26) * 0.07 * back; roll += Math.sin(t * 19) * 0.07 * back; }
      // run back together: this body and a second lobe pull into one, and it rings
      const mk = s.merged && alive ? 1 - ease(sat(age / 0.6)) : 0, ring = s.merged && alive ? Math.sin(sat(age / 1.1) * Math.PI * 4) * (1 - sat(age / 1.1)) : 0;
      target += ring * 0.3;
      if (!alive) { target = -0.85 * ease(sat(s.dead / 0.4)); y = 0; roll = 0; }
      sqv += ((target - sq) * 160 - sqv * 13) * dt; sq += sqv * dt;
      const st = Math.max(-0.9, Math.min(0.9, sq));
      B.body.position.set(-0.3 * mk, y, 0);
      B.body.rotation.set(0, yaw, roll);
      B.body.scale.set(1 - st * 0.45, 1 + st, 1 - st * 0.45);
      B.lobe.position.set(0.12 + 0.5 * mk, 0, 0);
      B.lobe.scale.setScalar(mk > 0.02 ? lerp(0.3, 0.9, mk) : 0.001);
      // the top lags the squash; a droplet's is drawn up to a point
      const wob = Math.max(-0.22, Math.min(0.22, sqv * 0.035)), tk = small ? 0.5 : 1;
      B.top.position.y = BH * 0.55 + (small ? 0.09 : 0);
      B.top.scale.set(tk - wob * 0.4, (small ? 1.45 : 1) + wob, tk - wob * 0.4);
      B.top.rotation.z = Math.sin(t * 3.1) * 0.025 - roll * 0.5;
      B.crest.scale.setScalar(small ? 0.001 : 1);
      B.crest.rotation.x = -wob * 0.6;
      // the face keeps most of its own shape while the body stretches and squashes round it (a living blob's does; a dead one's flattens with it)
      const keep = alive ? 0.8 : 0, lid = !alive ? 0.12 : dazeK > 0.5 ? 0.4 : s.hurt > 0.5 ? 0.3 : Math.sin(t * 0.7) > 0.985 ? 0.12 : 1;
      B.eyes.scale.set(lerp(1, 1 / (1 - st * 0.45), keep), lid * lerp(1, 1 / (1 + st), keep), 1);
      if (!affixGlow(glow, s)) { if (back > 0) glow.set(0.75, 1, 0.95, 0.5 * back * (0.6 + 0.4 * Math.sin(t * 22))); else if (mk > 0) glow.set(0.75, 1, 0.95, mk * 0.7); }
      rig.update(dt);
    },
  };
}

// =====================================================================================
// jellyfish
// =====================================================================================
interface JellyLook {
  R: number;
  /** the bell's profile in R: radius and height from the crown round the rim to the middle of the underside */
  r: number[]; y: number[];
  /** the key (index into r) of the rim's lip, where the frill hangs */
  lip: number;
  frill: number; frillN: number;
  a: number; b: number; g: number;
  arms: number; armLen: number; tentLen: number; strands: number;
  /** how much shows through the bell where it faces the lens (0: a dark bell, glass in its shading only) */
  glass: number;
}
const JELLIES: Record<string, JellyLook> = {
  lantern: { R: 0.6, r: [0, 0.42, 0.78, 0.97, 1.0, 0.92, 0.62, 0.3, 0], y: [1.0, 0.94, 0.72, 0.36, 0.02, -0.12, -0.02, 0.03, 0.05], lip: 5, frill: 0.085, frillN: 8, a: 0xff8a94, b: 0xf0568a, g: 0xffd87a, arms: 4, armLen: 2.0, tentLen: 1.7, strands: 2, glass: 0.5 },
  abyss: { R: 1.0, r: [0, 0.06, 0.14, 0.36, 0.74, 0.96, 1.0, 0.9, 0.6, 0.3, 0], y: [1.5, 1.25, 1.02, 0.82, 0.6, 0.3, -0.02, -0.17, -0.06, 0, 0.02], lip: 7, frill: 0.05, frillN: 10, a: 0x3a2c7c, b: 0x1a1440, g: 0x4af0e0, arms: 4, armLen: 1.9, tentLen: 2.3, strands: 2, glass: 0 },
  wisp: { R: 0.38, r: [0, 0.5, 0.88, 1.0, 0.98, 0.86, 0.55, 0.25, 0], y: [1.3, 1.2, 0.88, 0.4, -0.02, -0.2, -0.1, -0.04, 0], lip: 5, frill: 0.07, frillN: 8, a: 0x9fd0ff, b: 0x5f98e0, g: 0xdff6ff, arms: 0, armLen: 0, tentLen: 0.9, strands: 1, glass: 0.55 },
};
const NT = 5;

export function jelly(lookKey: string, rare: boolean): Creature {
  const kind = lookKey === 'abyss' ? 'abyss' : lookKey === 'wisp' ? 'wisp' : 'lantern';
  const L0 = JELLIES[kind], L: JellyLook = rare ? { ...L0, a: 0xffe07a, b: 0xff8ad8, g: 0xfff0a0 } : L0;
  const R = L.R, nk = L.r.length - 1, vLip = L.lip / nk, top = L.y[0] * R;
  const key = `jelly:${lookKey}:${rare}`;
  const eyeAz = kind === 'abyss' ? 0.3 : 0.42, eyeV = kind === 'lantern' ? 0.47 : kind === 'abyss' ? 0.545 : 0.37;
  let rig = cache.get(key);
  if (rig) rig = rig.clone();
  else {
    const D = dome((v) => [cr(L.r, v) * R, cr(L.y, v) * R], (az, v, p) => {
      const w = Math.exp(-(((v - vLip) / 0.075) ** 2)), s = Math.sin(az * L.frillN + Math.PI / 2);
      const k = 1 + L.frill * s * w; p.x *= k; p.z *= k; p.y -= L.frill * 0.7 * R * (kind === 'abyss' ? Math.abs(s) * 1.6 : s) * w;
    });
    const eyeC = D.at(0, eyeV).p;
    const rb = new RigBuilder();
    rb.bone('root', null).bone('bell', 'root', 0, 0, 0).bone('rim', 'bell', 0, 0, 0).bone('eyes', 'rim', 0, eyeC.y, eyeC.z * 0.9);
    const tY = -0.03 * R, tR = 0.62 * R, tL = L.tentLen * R, aL = L.armLen * R;
    for (let i = 0; i < NT; i++) { const a = (i / NT) * TAU; rb.bone('t' + i, 'bell', Math.cos(a) * tR, tY, Math.sin(a) * tR).bone('u' + i, 't' + i, 0, -tL / 2, 0); }
    for (let i = 0; i < L.arms; i++) { const a = (i / L.arms) * TAU + Math.PI / 4; rb.bone('a' + i, 'bell', Math.cos(a) * 0.2 * R, 0, Math.sin(a) * 0.2 * R).bone('b' + i, 'a' + i, 0, -aL / 2, 0); }
    if (kind === 'wisp') for (let i = 0; i < 3; i++) rb.bone('o' + i, 'bell', 0, 0, 0);
    const make = (q: number, lod: Lod): THREE.BufferGeometry => {
      const S = new Sculpt(q), near = lod === 'near', hull = lod === 'hull', fine = near && q > 0.7;
      const BELL = rb.boneIndex('bell'), RIM = rb.boneIndex('rim'), EYES = rb.boneIndex('eyes');
      const g = hot(L.g, kind === 'abyss' ? 0.55 : 0.3), gSoft = hot(L.g, kind === 'abyss' ? 0.25 : 0.12), white = hot(0xffffff, 0.15);
      const pale = mix(L.a, 0xffffff, kind === 'abyss' ? 0.22 : 0.45), dark = mix(L.b, 0x10081c, kind === 'abyss' ? 0.5 : 0.25);
      const heart = V(0, top * 0.5, 0.2 * R);
      // the bell breathes from under its crown; the face sits where the rim's pull is whole, so it rides the surface
      const rimW = (v: number): number => sstep(eyeV - 0.3, eyeV - 0.1, v) * (1 - sstep(vLip + 0.12, vLip + 0.34, v));
      const bellSkin: Skin = (_p, o, _u, v) => { o.a = RIM; o.b = BELL; o.w = rimW(v); };
      /** the same weights for a part lying on the bell at v */
      const on = (v: number): Skin => (_p, o) => { o.a = RIM; o.b = BELL; o.w = rimW(v); };
      const see = GLASS && L.glass > 0 && !hull, bv = S.pos.length / 3, bi = S.idx.length, bSeg = S.n(L.frillN * 4, L.frillN * 2), bRows = S.n(nk * 2, nk + 2);
      D.add(S, bSeg, bRows, {
        col: (p, _u, v) => {
          if (v > vLip + 0.1) return dark;
          if (kind === 'abyss') return mix(mix(L.b, L.a, sstep(0.1, vLip - 0.1, v)), pale, sstep(vLip - 0.07, vLip, v) * 0.5);
          // the warm heart (or the storm) showing through the crown
          const body = mix(L.a, L.b, sstep(0.12, vLip, v) * 0.55);
          const k = sstep((kind === 'wisp' ? 0.8 : 0.95) * R, 0.4 * R, p.distanceTo(heart));
          return mix(mix(body, pale, sstep(vLip - 0.1, vLip, v) * 0.6), kind === 'wisp' ? hot(0xf4fbff, 0.12) : hot(L.g, 0.12), k * (kind === 'wisp' ? 0.6 : 0.9));
        }, skin: bellSkin,
      });
      const be = S.idx.length;
      glassy(S, bv, (i) => (Math.floor(i / (bSeg + 1)) / bRows < vLip + 0.08 ? (L.glass > 0 ? 1 : 0.6) : 0));
      // seen through the bell: the inside of its far wall, paler, the heart on it
      if (see) S.grid(S.n(nk, 5), S.n(L.frillN * 3, L.frillN * 2), (u, v, out) => { out.copy(D.at(u * TAU, v * (vLip + 0.03), -0.025 * R).p); }, {
        col: (p) => mix(mix(L.a, 0xffffff, 0.5), kind === 'wisp' ? 0xffffff : L.g, sstep(0.9 * R, 0.3 * R, p.distanceTo(heart)) * 0.85),
        skin: (_p, o, _u, v) => { o.a = RIM; o.b = BELL; o.w = rimW(v * (vLip + 0.03)); }, flip: true,
      });
      // a floor inside the rim, seen through the glass: without it the lens looked down through the front wall and out
      // of the bell's open underside, a slit of whatever lay behind cut across the face
      if (see) S.ball([0, -0.05 * R, 0], [0.93 * R, 0.05 * R, 0.93 * R], S.n(16, 8), 3, { col: mix(mix(L.a, 0xffffff, 0.55), kind === 'wisp' ? 0xffffff : L.g, 0.4), skin: on(vLip), v1: 0.5 });
      // and what lives in it: the lantern's warm heart, the wisp's white knot of storm
      if (see) S.ball([0, top * (kind === 'wisp' ? 0.5 : 0.47), 0], [0.5 * R, top * 0.3, 0.5 * R], S.n(12, 7), S.n(8, 5), { col: (p) => (kind === 'wisp' ? hot(0xeaf6ff, 0.3) : p.y > top * 0.5 ? hot(mix(L.g, 0xffffff, 0.3), 0.3) : hot(L.g, 0.18)), skin: BELL });
      // ---- what each kind carries on its bell
      if (kind === 'abyss') {
        // a crown of horns round the spire
        for (let i = 0; i < 6; i++) {
          const az = ((i + 0.5) / 6) * TAU, v = i % 2 ? 0.36 : 0.31, s = D.at(az, v, -0.03 * R), o = V(Math.sin(az), 0, Math.cos(az)), h = (i % 2 ? 0.34 : 0.48) * R;
          S.tube([s.p, s.p.clone().addScaledVector(o, 0.2 * R).add(V(0, h * 0.3, 0)), s.p.clone().addScaledVector(o, 0.26 * R).add(V(0, h * 0.75, 0)), s.p.clone().addScaledVector(o, 0.2 * R).add(V(0, h * 1.15, 0))], (t) => lerp(0.085, 0.008, Math.pow(t, 0.8)) * R, S.n(7, 4), S.n(7, 4), { col: (_p, _u, w) => (w > 0.75 ? pale : w < 0.2 ? L.b : L.a), skin: BELL });
        }
        if (!hull) {
          // veins up the front and the back like a leaf's, spots down the flanks
          for (const az0 of [0, Math.PI]) {
            vein(S, D, [[az0, 0.2], [az0, 0.3], [az0, 0.4], [az0, az0 ? 0.52 : 0.47]], 0.016 * R, 0.01 * R, { col: g, skin: BELL });
            if (near) for (const [v, da] of [[0.28, 0.4], [0.35, 0.36], [0.42, 0.3]] as const) for (const sd of [1, -1]) vein(S, D, [[az0, v], [az0 + da * 0.5 * sd, v - 0.035], [az0 + da * sd, v - 0.05]], 0.011 * R, 0.004 * R, { col: gSoft, skin: BELL });
          }
          for (const sd of [1, -1]) for (const [az, v, k] of [[0.95, 0.4, 1], [1.3, 0.47, 0.8], [1.9, 0.44, 0.9], [2.5, 0.48, 0.7]] as const) lens(S, D, az * sd, v, 0.16 * k, 0.085 * k, 0.012 * R, 5, { col: g, skin: on(v) });
        }
      } else if (!hull) {
        // the gloss on the crown
        lens(S, D, -0.9, 0.2, 0.7, 0.07, 0.012 * R + 0.004, S.n(8, 4), { col: white, skin: BELL });
        lens(S, D, -0.42, 0.27, 0.16, 0.045, 0.012 * R + 0.004, 5, { col: white, skin: BELL });
      }
      if (kind === 'wisp' && !hull) {
        // the storm in the glass: a forked bolt from a white knot, front and back
        const bolt = { col: hot(0xffffff, 0.45), skin: BELL };
        for (const [az0, n] of [[0, 6], [Math.PI, 4]] as const) {
          const c: readonly [number, number] = [az0 + 0.05, 0.2];
          const ends: (readonly [number, number, number])[] = [[0.75, 0.1, 0.3], [1.05, 0.31, -0.2], [0.36, 0.33, 0.25], [-0.5, 0.31, -0.25], [-0.95, 0.17, 0.2], [-0.25, 0.05, 0.3]];
          for (let i = 0; i < n; i++) { const [da, v, kink] = ends[i]; vein(S, D, [c, [az0 + da * 0.4 + kink * 0.2, lerp(c[1], v, 0.42) + kink * 0.03], [az0 + da * 0.72 - kink * 0.12, lerp(c[1], v, 0.7)], [az0 + da, v]], 0.016 * R * 2, 0.004 * R * 2, bolt); }
          const s = D.at(c[0], c[1], 0.004);
          if (near) S.ball([0, 0, 0], [0.085 * R, 0.02 * R, 0.085 * R], 7, 2, { ...bolt, m: frame(s.p, s.n), v1: 0.5 });
        }
        // a ring of glass shards, two to a bone
        for (let i = 0; i < 3; i++) for (const [x, y, z, k] of [[0.62, 0.1, 0, 1], [-0.54, 0.38, 0.2, 0.7]] as const) {
          S.ball([0, 0, 0], [0.05 * k, 0.12 * k, 0.045 * k], 4, 2, { facet: true, col: (p) => (p.x > 0 ? hot(0xf2fbff, 0.1) : mix(L.b, 0xffffff, 0.45)), skin: rb.boneIndex('o' + i), m: M(x, y, z, 0.3 * (i - 1), i * 1.3, 0.35 - i * 0.3) });
        }
      }
      // ---- a ruffled collar under the rim
      if (kind !== 'abyss') {
        const C = dome((v) => [lerp(0.8, 0.97, Math.pow(v, 0.7)) * R, lerp(0.0, -0.24, v) * R], (az, v, p) => { const s = Math.sin(az * L.frillN * 1.5 + 1), k = 1 + 0.06 * s * v; p.x *= k; p.z *= k; p.y += 0.05 * R * Math.cos(az * L.frillN * 1.5 + 1) * v; });
        C.add(S, S.n(L.frillN * 6, L.frillN * 3), 3, { col: (_p, _u, v) => mix(mix(L.a, L.g, kind === 'wisp' ? 0.2 : 0.45), pale, v), skin: RIM });
      }
      // ---- the face, low on the bell
      if (!hull) {
        if (kind === 'abyss') {
          for (const sd of [1, -1]) {
            const s = D.at(eyeAz * sd, eyeV, 0.004), m = frame(s.p, s.n, 0.42 * sd);
            S.ball([0, 0, 0], [0.13 * R, 0.014 * R, 0.046 * R], S.n(10, 6), 2, { col: mix(L.b, 0x05030c, 0.6), skin: EYES, m, v1: 0.5 });
            S.ball([0, 0.006 * R, 0], [0.105 * R, 0.014 * R, 0.03 * R], S.n(10, 6), 2, { col: g, skin: EYES, m, v1: 0.5 });
            if (near) S.ball([0, 0.012 * R, 0], [0.018 * R, 0.014 * R, 0.03 * R], 5, 2, { col: 0x08040e, skin: EYES, m, v1: 0.5 });
          }
        } else {
          const wisp = kind === 'wisp', w = wisp ? 0.07 : 0.074, h = wisp ? 0.09 : 0.078;
          for (const sd of [1, -1]) paintedEye(S, D.at(eyeAz * sd, eyeV), { w, h, rim: wisp ? mix(L.b, 0x1a2a6a, 0.6) : 0x3a1030, iris: wisp ? mix(L.b, 0x2a4aa0, 0.3) : 0x5a1c48, low: wisp ? 0x8fd0ff : 0x9a3a70, pupil: wisp ? 0x1c3478 : 0x1a0816, skin: EYES }, near);
          if (wisp) { const s = D.at(0, eyeV + 0.1, 0.002); S.ball([0, 0, 0], [0.016, 0.006, 0.012], 8, 2, { col: mix(L.b, 0x1a2a6a, 0.7), skin: on(eyeV + 0.1), m: frame(s.p, s.n), v1: 0.5 }); }
        }
      }
      // ---- ribbon arms from the middle of the underside
      for (let i = 0; i < L.arms; i++) {
        const a = (i / L.arms) * TAU + Math.PI / 4, A = rb.boneIndex('a' + i), Bb = rb.boneIndex('b' + i), y0 = 0.03 * R, yJ = y0 - aL / 2;
        const pts: THREE.Vector3[] = [], n = 11;
        for (let k = 0; k <= n; k++) { const f = (k / n) * 6, rr = (0.24 + 0.2 * (k / n) + 0.1 * Math.sin(f * 1.9 + i * 1.3)) * R, tg = 0.2 * R * Math.sin(f * 1.5 + i * 2) * Math.min(1, f); pts.push(V(Math.cos(a) * rr - Math.sin(a) * tg, y0 - (k / n) * aL, Math.sin(a) * rr + Math.cos(a) * tg)); }
        const rag = kind === 'abyss' ? 0.4 : 0.22;
        S.tube(pts, (t) => [lerp(0.3, 0.08, t) * R * (1 + rag * Math.sin(t * 15 + i)), 0.03 * R], S.n(6, 4), S.n(22, 11), {
          col: (_p, u, v) => mix(mix(kind === 'abyss' ? L.a : pale, kind === 'abyss' ? dark : mix(L.a, L.g, 0.35), v), L.b, Math.abs(Math.sin(u * TAU)) * 0.25), side: V(-Math.sin(a), 0, Math.cos(a)),
          skin: (p, o) => { if (p.y > yJ + 0.1 * aL) { o.a = A; o.b = BELL; o.w = sstep(y0, y0 - 0.14 * aL, p.y); } else { o.a = Bb; o.b = A; o.w = sstep(yJ + 0.1 * aL, yJ - 0.1 * aL, p.y); } },
        });
      }
      // ---- tentacles from under the rim, strung with beads of light
      for (let i = 0; i < NT; i++) for (let j = 0; j < L.strands; j++) {
        const a = (i / NT) * TAU + (L.strands > 1 ? (j - 0.5) * 0.5 : 0), T = rb.boneIndex('t' + i), U = rb.boneIndex('u' + i), len = tL * (j ? 0.78 : 1), yJ = tY - tL / 2;
        const skin: Skin = (p, o) => { if (p.y > yJ + 0.1 * tL) { o.a = T; o.b = BELL; o.w = sstep(tY + 0.02, tY - 0.12 * tL, p.y); } else { o.a = U; o.b = T; o.w = sstep(yJ + 0.1 * tL, yJ - 0.1 * tL, p.y); } };
        const pts: THREE.Vector3[] = [], n = 5, jag = kind === 'wisp' ? 0.06 : 0.045;
        for (let k = 0; k <= n; k++) { const rr = tR + jag * R * (kind === 'wisp' ? (k % 2 ? 1 : -1) : Math.sin(k * 2.1 + i)), tg = jag * R * Math.sin(k * 1.3 + i * 2 + j * 3) * Math.min(1, k); pts.push(V(Math.cos(a) * rr - Math.sin(a) * tg, tY - (k / n) * len, Math.sin(a) * rr + Math.cos(a) * tg)); }
        // too thin to carry an ink line
        if (!hull) S.tube(pts, (t) => lerp(0.024, 0.011, t) * R, 4, S.n(10, 5), { col: (_p, _u, v) => mix(pale, kind === 'abyss' ? L.a : mix(L.a, L.g, 0.4), v * 0.8), skin });
        if (!hull) for (let k = near ? 2 : n; k <= n; k++) if (k === n || (k + j) % 2 === 0) S.ball([pts[k].x, pts[k].y, pts[k].z], (k === n ? 0.05 : 0.036) * R, 5, 3, { col: k === n ? g : gSoft, skin });
      }
      // a blended bell is drawn over what is inside it
      if (see) drawLast(S, bi, be);
      if (fine && kind === 'lantern') for (let i = 0; i < 8; i++) { const s = D.at((i + 0.5) * (TAU / 8), vLip - 0.07, 0.004); S.ball([s.p.x, s.p.y, s.p.z], 0.022 * R, 5, 3, { col: gSoft, skin: on(vLip - 0.07) }); }
      return S.build();
    };
    const built = sculptRig(rb, make, { bounds: new THREE.Sphere(V(0, (top - tL) / 2, 0), (top + tL) * 0.62 + R * 0.5), reach: 0.25 * R, phoneQ: 0.55, farQ: 0.35, glass: L.glass });
    cache.set(key, built);
    rig = built.clone();
  }

  const B = rig.bones, glow = glowOf(rig), gc = new THREE.Color(L.g);
  let dazeK = 0, routK = 0;
  return {
    rig, root: rig.root, height: Math.max(R * 0.9, top + 0.25 * R),
    update(dt, s) {
      const d = drive(s), t = s.time, alive = s.dead < 0, beat = t * (2.4 + s.speed * 0.6);
      const pulse = Math.sin(beat), late = Math.sin(beat - 0.9);
      let sx = 1 + pulse * 0.05, sy = 1 - pulse * 0.08, rim = 1 - late * 0.085, flare = 0.25 + pulse * 0.18, shock = 0, roll = Math.cos(t * 0.7) * 0.06;
      if (s.atk) { const w = Math.max(0, -d), st = Math.max(0, d); sx = 1 - w * 0.14 + st * 0.1; sy = 1 + w * 0.2 - st * 0.14; rim = 1 - w * 0.2 + st * 0.2; flare = 0.1 + st * 0.75; shock = st; }
      dazeK = toward(dazeK, (s.stagger || s.sp === 'dazed') && alive ? 1 : 0, 5, dt);
      if (dazeK > 0) { roll += Math.sin(t * 5) * 0.3 * dazeK; flare = lerp(flare, 0.02, dazeK); rim = lerp(rim, 1.12, dazeK); }
      // routed (its boss is down): drawn in narrow and tall, tentacles trailing straight, tipped over into its flight, beating fast
      routK = toward(routK, s.sp === 'rout' && alive ? 1 : 0, 5, dt);
      if (routK > 0) { const q = Math.sin(t * 11); sx = lerp(sx, 0.86 + q * 0.05, routK); sy = lerp(sy, 1.16 - q * 0.08, routK); rim = lerp(rim, 0.9 - q * 0.06, routK); flare = lerp(flare, 0.03, routK); }
      if (!alive) { const u = ease(sat(s.dead / 0.5)); sy = 1 - u * 0.6; sx = 1 + u * 0.25; rim = 1 + u * 0.3; flare = 0.05; }
      // a blink draws it in to a spark of light, whole (its depth kept, a little tall), and out again; a fade lets it go
      let thin = 1, all = 1;
      if (alive && s.sp === 'blink') { const u = s.spT ?? 0, k = ease(sat(u < 0.35 ? u / 0.35 : 1 - (u - 0.35) / 0.35)); thin = 1 - 0.95 * k; shock = Math.max(shock, k); }
      if (alive && s.sp === 'fade') all = 1 - 0.98 * ease(sat((s.spT ?? 0) / 1.5));
      B.bell.scale.set(sx * thin * all, sy * thin * (1 + (1 - thin) * 0.6) * all, sx * thin * all);
      B.bell.position.y = Math.sin(t * 1.3) * 0.08;
      B.bell.rotation.set(-s.pitch * 0.5 + Math.sin(t * 0.9) * 0.06 + routK * 0.4, 0, roll);
      B.rim.scale.set(rim, 1, rim);
      B.eyes.scale.y = !alive ? 0.15 : dazeK > 0.5 ? 0.4 : Math.sin(t * 0.63 + 3) > 0.988 ? 0.15 : 1;
      for (let i = 0; i < NT; i++) {
        const a = (i / NT) * TAU, w = Math.sin(t * 2.4 - 0.8 + i) * 0.2, w2 = flare * 1.3 + Math.sin(t * 2.4 - 1.7 + i) * 0.3;
        B['t' + i].rotation.set(Math.sin(a) * (flare + w), 0, -Math.cos(a) * (flare + w));
        B['u' + i].rotation.set(-Math.sin(a) * w2, 0, Math.cos(a) * w2);
      }
      for (let i = 0; i < L.arms; i++) {
        const a = (i / L.arms) * TAU + Math.PI / 4, w = flare * 0.35 + Math.sin(t * 1.9 - 0.4 + i * 1.7) * 0.12, w2 = flare * 0.5 + Math.sin(t * 1.9 - 1.5 + i * 1.7) * 0.22;
        B['a' + i].rotation.set(Math.sin(a) * w, Math.sin(t * 1.1 + i) * 0.2, -Math.cos(a) * w);
        B['b' + i].rotation.set(-Math.sin(a) * w2, 0, Math.cos(a) * w2);
      }
      if (kind === 'wisp') for (let i = 0; i < 3; i++) B['o' + i].rotation.set(i * 1.1, t * (2.2 + i * 0.7) * (s.atk ? 2.5 : 1), i * 0.9 + t * 0.4);
      if (!affixGlow(glow, s) && alive && shock > 0) glow.set(gc.r, gc.g, gc.b, shock * 0.42);
      rig.update(dt);
    },
  };
}

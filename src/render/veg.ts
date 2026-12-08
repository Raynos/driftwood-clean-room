// The cel look's plants (docs/LOOK.md "Vegetation"; bible §6.3 to §6.5). Crowns are heaps of round
// lobes that shade as one mass, palms and ferns carry feathered fronds, bushes flower in clumps, grass
// stands in tufts with bright tips. Every normal here is chosen, not computed: a crown's lobes lean
// toward the crown's own outward direction and a blade's toward the sky, so one light step crosses
// a whole plant the way it crosses a painted one (§6.3 trap: flat normals shade a crown like stone).
// scatter.ts uses these in place of models/flora.ts under the look; `?look=old` never calls them.

import * as THREE from 'three';
import { rng } from '../world/noise';
import { Builder, T, mixc } from './geo';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const _n = new THREE.Vector3(), _m = new THREE.Vector3();

/** Triangles with their own colours and normals. */
class Soup {
  pos: number[] = []; col: number[] = []; nrm: number[] = [];
  v(p: THREE.Vector3, c: THREE.Color, n: THREE.Vector3): void {
    this.pos.push(p.x, p.y, p.z); this.col.push(c.r, c.g, c.b); this.nrm.push(n.x, n.y, n.z);
  }
  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, ca: THREE.Color, cb: THREE.Color, cc: THREE.Color, na: THREE.Vector3, nb = na, nc = na): void {
    this.v(a, ca, na); this.v(b, cb, nb); this.v(c, cc, nc);
  }
  /** trunks, nuts and other hard parts come from the kit, with its creased normals */
  kit(b: Builder): this {
    const g = b.build();
    this.pos.push(...(g.getAttribute('position').array as Float32Array));
    this.col.push(...(g.getAttribute('color').array as Float32Array));
    this.nrm.push(...(g.getAttribute('normal').array as Float32Array));
    g.dispose();
    return this;
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

const BALL = [0, 1, 2].map((d) => new THREE.IcosahedronGeometry(1, d).toNonIndexed().getAttribute('position').array as Float32Array);

/** Three greens up a crown: shade at the skirt, body, sunlit top. */
type Greens = [number, number, number];
const ramp = (g: Greens, t: number): THREE.Color => (t < 0.5 ? mixc(g[0], g[1], t * 2) : mixc(g[1], g[2], t * 2 - 1));

/**
 * One round lobe of a crown. Its normals lean `bend` of the way from the lobe's own to the crown's
 * outward direction (from `heart`), so the lobes scallop the light step without breaking the mass.
 * Colour runs up the crown between y0 and y1.
 */
function lobe(s: Soup, c: THREE.Vector3, r: number, squash: number, detail: number, heart: THREE.Vector3, bend: number, g: Greens, y0: number, y1: number, seed: number, tone = 1): void {
  const P = BALL[detail];
  const p = V(0, 0, 0), n = V(0, 0, 0), u = V(0, 0, 0);
  for (let i = 0; i < P.length; i += 3) {
    u.set(P[i], P[i + 1], P[i + 2]);
    // a slow wobble, the same at a shared corner, so the lobe is a lump and not a ball
    const w = 1 + 0.11 * Math.sin(u.x * 3.1 + seed) * Math.sin(u.y * 2.7 + seed * 1.3) + 0.07 * Math.sin(u.z * 4.3 + seed * 0.7) * Math.sin(u.x * 3.7 - seed);
    p.set(c.x + u.x * r * w, c.y + u.y * r * w * squash, c.z + u.z * r * w);
    n.set(u.x, u.y / squash, u.z).normalize().lerp(_m.copy(p).sub(heart).normalize(), bend).normalize();
    const t = THREE.MathUtils.clamp((p.y - y0) / (y1 - y0), 0, 1);
    const k = ramp(g, t * 0.8 + 0.2 * (n.y * 0.5 + 0.5)).multiplyScalar(tone);
    // never past 1: a colour over 1 glows (toon.ts)
    s.v(p, k.setRGB(Math.min(k.r, 0.98), Math.min(k.g, 0.98), Math.min(k.b, 0.98)), n);
  }
}

/** A crown (§6.3, the lobed crown): a few big lobes round a heart and small lit ones over the top. */
function crown(s: Soup, r: () => number, heart: THREE.Vector3, R: number, big: number, small: number, squash: number, g: Greens, seed: number, drift = 0, fineHeart = false): void {
  const y0 = heart.y - R * 0.75, y1 = heart.y + R * 0.95;
  for (let i = 0; i < big; i++) {
    const a = (i / Math.max(1, big - 1)) * Math.PI * 2 + r() * 0.9;
    const d = i === 0 ? 0 : R * (0.5 + r() * 0.16);
    const rad = R * (i === 0 ? 0.78 : 0.58 + r() * 0.16);
    const c = V(heart.x + Math.cos(a) * d + drift * i, heart.y + (i === 0 ? R * 0.16 : (r() - 0.62) * R * 0.32), heart.z + Math.sin(a) * d);
    lobe(s, c, rad, squash, i === 0 && fineHeart ? 2 : 1, heart, 0.45, g, y0, y1, seed + i * 3.7);
  }
  for (let i = 0; i < small; i++) {
    const a = r() * Math.PI * 2, e = 0.3 + r() * 0.95;
    const d = R * (0.72 + r() * 0.14);
    const c = V(heart.x + Math.cos(a) * Math.cos(e) * d + drift * (big - 1) * r(), heart.y + Math.sin(e) * d * squash, heart.z + Math.sin(a) * Math.cos(e) * d);
    lobe(s, c, R * (0.3 + r() * 0.12), squash + 0.1, 1, heart, 0.3, g, y0, y1, seed + 40 + i * 2.3, 1.04);
  }
}

/**
 * A feathered frond: leaflets in pairs along a rib that rises and droops. Each leaflet is one
 * triangle on the rib; together they give the leaf its combed edge. Normals lean to the sky and away
 * from `heart`, so a crown of fronds is lit on top and on its sunward side.
 */
function frond(s: Soup, base: THREE.Vector3, d: THREE.Vector3, L: number, rise: number, droop: number, w: number, pairs: number, c0: number, c1: number, heart: THREE.Vector3, r: () => number): void {
  const side = V(-d.z, 0, d.x);
  const at = (t: number) => base.clone().addScaledVector(d, L * t * (1 - 0.14 * t)).add(V(0, L * (rise * t - droop * t * t), 0));
  const nAt = (p: THREE.Vector3, lean: THREE.Vector3 | null) => {
    _n.copy(p).sub(heart); _n.y = 0;
    if (_n.lengthSq() > 1e-6) _n.normalize();
    _n.multiplyScalar(0.5).addScaledVector(UP, 0.8);
    if (lean) _n.addScaledVector(lean, 0.35);
    return _n.clone().normalize();
  };
  const tw = (r() - 0.5) * 0.5; // each frond twists a little on its rib
  for (let k = 0; k < pairs; k++) {
    const t0 = k / pairs, t1 = (k + 1) / pairs, tm = (t0 + t1) / 2;
    // each leaflet's foot runs half way under its neighbours': the leaf is whole near the rib and combed at its edge
    const a = at(Math.max(0, t0 - 0.5 / pairs)), b = at(Math.min(1, t1 + 0.5 / pairs)), mid = at(tm);
    const len = w * (0.4 + 0.6 * Math.sin(Math.PI * Math.pow(tm, 0.75))) * (1 - 0.35 * tm * tm);
    const ca = mixc(c0, c1, 0.1 + t0 * 0.6), cb = mixc(c0, c1, 0.1 + t1 * 0.6), ct = mixc(c0, c1, 0.42 + tm * 0.5);
    for (const sg of [1, -1]) {
      const tip = mid.clone().addScaledVector(side, sg * len * 0.9).addScaledVector(d, len * (0.3 + 0.25 * tm)).add(V(0, -len * (0.06 + 0.2 * tm) + sg * tw * len, 0));
      // one normal a side: half a frond takes the light as one piece, not leaflet by leaflet
      const nn = nAt(mid, side.clone().multiplyScalar(sg * 0.45));
      if (sg > 0) s.tri(a, tip, b, ca, ct, cb, nn);
      else s.tri(a, b, tip, ca, cb, ct, nn);
    }
  }
}

/** Coconut palm: a ringed trunk, a full head of fronds in two tiers, nuts under the bud. */
export function palm(seed: number, height = 7, lean = 0.9): THREE.BufferGeometry {
  const r = rng(seed);
  const b = new Builder(seed);
  const dirA = r() * Math.PI * 2;
  const lx = Math.cos(dirA) * lean, lz = Math.sin(dirA) * lean;
  const pts: THREE.Vector3[] = [];
  const N = 6;
  for (let i = 0; i <= N; i++) { const t = i / N; pts.push(V(lx * height * 0.32 * t * t, height * t, lz * height * 0.32 * t * t)); }
  // the trunk's rings: old leaf scars, a band every stride
  b.tube(pts, 0.3, 0.16, 6, (p) => mixc(0x8a6a4a, 0xcbaa7c, p.y / height).multiplyScalar(Math.sin(p.y * 5.2) > 0.2 ? 1 : 0.86), { jitter: 0.03 });
  b.cone(0.48, 0.7, 6, 0x7d5f43, T(0, 0, 0));
  const top = pts[N];
  b.ico(0.32, 0, 0x7a9a40, T(top.x, top.y + 0.02, top.z));
  for (let i = 0; i < 3; i++) { const a = r() * 6.28; b.ico(0.18, 0, 0x6b4a2f, T(top.x + Math.cos(a) * 0.3, top.y - 0.24, top.z + Math.sin(a) * 0.3)); }
  const s = new Soup().kit(b);
  const heart = top.clone().add(V(0, -0.6, 0));
  const outer = 8, inner = 5;
  for (let i = 0; i < outer + inner; i++) {
    const up = i >= outer;
    const a = (i / (up ? inner : outer)) * Math.PI * 2 + r() * 0.5 + (up ? 0.4 : 0);
    const d = V(Math.cos(a), 0, Math.sin(a));
    const L = height * (up ? 0.3 + r() * 0.06 : 0.4 + r() * 0.1);
    frond(s, top.clone().add(V(0, 0.12, 0)), d, L, up ? 1.0 + r() * 0.3 : 0.42 + r() * 0.36, up ? 0.95 + r() * 0.3 : 0.95 + r() * 0.6, L * 0.27, up ? 11 : 14, up ? 0x3cae4c : 0x2c9648, up ? 0xc4ec62 : 0xa6e05a, heart, r);
  }
  return s.build();
}

/** Round-canopy tree. kind 0 = island broadleaf, 1 = jungle giant, 2 = wind-bent cypress. */
export function tree(seed: number, kind = 0): THREE.BufferGeometry {
  const r = rng(seed);
  const b = new Builder(seed);
  const h = kind === 1 ? 9 : kind === 2 ? 5.5 : 5;
  const bend = kind === 2 ? 1.6 : 0.4;
  const R = kind === 1 ? 2.9 : kind === 2 ? 1.5 : 2.0;
  const bark = (p: THREE.Vector3) => mixc(0x6b4a35, 0x9a7650, p.y / h);
  b.tube([V(0, 0, 0), V(bend * 0.15, h * 0.35, 0.1), V(bend * 0.5, h * 0.68, -0.1), V(bend, h, 0)], kind === 1 ? 0.55 : 0.32, 0.16, 6, bark, { jitter: 0.04 });
  b.cone(kind === 1 ? 0.95 : 0.55, 0.9, 6, 0x5e4130);
  // two boughs fork into the crown, so the lobes sit on wood
  for (let i = 0; i < 2; i++) {
    const a = r() * 6.28, f = 0.55 + i * 0.12;
    const from = V(bend * f * f, h * f, 0);
    b.tube([from, from.clone().add(V(Math.cos(a) * R * 0.3, h * 0.2, Math.sin(a) * R * 0.3)), V(bend + Math.cos(a) * R * 0.55, h + R * 0.1, Math.sin(a) * R * 0.55)], 0.14, 0.06, 5, bark, { jitter: 0.04 });
  }
  const s = new Soup().kit(b);
  const g: Greens = kind === 1 ? [0x1c8650, 0x2fae5a, 0x7ad65c] : kind === 2 ? [0x286f52, 0x3c9a5e, 0x7cc866] : [0x38a04c, 0x6fcf52, 0xb8e862];
  crown(s, r, V(bend, h + R * 0.22, 0), R, kind === 1 ? 5 : kind === 2 ? 3 : 4, kind === 1 ? 7 : kind === 2 ? 4 : 5, kind === 2 ? 0.6 : 0.74, g, seed, kind === 2 ? 0.75 : 0, kind === 1);
  return s.build();
}

/** A five-petalled bloom lying on a surface whose outward direction is `out`. */
function bloom(s: Soup, p: THREE.Vector3, out: THREE.Vector3, rad: number, petal: THREE.Color, eye: THREE.Color, spin: number): void {
  const t1 = Math.abs(out.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
  t1.cross(out).normalize();
  const t2 = out.clone().cross(t1);
  const n = out.clone().addScaledVector(UP, 0.7).normalize();
  const at = (a: number, k: number, lift: number) => p.clone().addScaledVector(t1, Math.cos(a) * rad * k).addScaledVector(t2, Math.sin(a) * rad * k).addScaledVector(out, lift);
  const deep = petal.clone().multiplyScalar(0.8);
  for (let i = 0; i < 5; i++) {
    const a = spin + (i / 5) * Math.PI * 2;
    s.tri(at(0, 0, 0.02), at(a - 0.5, 1, 0.05), at(a + 0.5, 1, 0.05), deep, petal, petal, n);
  }
  for (let i = 0; i < 3; i++) {
    const a = spin + (i / 3) * Math.PI * 2;
    s.tri(at(0, 0, 0.07), at(a, 0.3, 0.06), at(a + 2.094, 0.3, 0.06), eye, eye, eye, n);
  }
}

const PETALS: [number, number][] = [[0xff4658, 0xffd23a], [0xfff4f0, 0xffc83a], [0xff86c0, 0xfff0a0], [0xffc23a, 0xff7a2a]];

/** A bush: a low mound of lobes with leaves standing out of it; `flowers` picks a petal colour (0..3) or none (-1). */
export function bush(seed: number, flowers = -1): THREE.BufferGeometry {
  const r = rng(seed);
  const s = new Soup();
  const g: Greens = [0x2a8a46, 0x58bc50, 0xa6e25e];
  const heart = V(0, 0.2, 0);
  const lobes: [THREE.Vector3, number][] = [];
  const n = 4 + (seed % 2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28 + r() * 0.8, d = i === 0 ? 0 : 0.34 + r() * 0.2, rad = i === 0 ? 0.62 : 0.4 + r() * 0.16;
    const c = V(Math.cos(a) * d, rad * 0.6 + (i === 0 ? 0.12 : 0), Math.sin(a) * d);
    lobes.push([c, rad]);
    lobe(s, c, rad, 0.76, 1, heart, 0.4, g, 0, 1.0, seed + i * 5.1);
  }
  // leaves that stand out of the mound and break its edge
  for (let i = 0; i < 9; i++) {
    const [c, rad] = lobes[i % n];
    const a = r() * 6.28, e = 0.25 + r() * 1.0;
    const out = V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
    const root = c.clone().add(V(out.x * rad * 0.86, out.y * rad * 0.66, out.z * rad * 0.86));
    const side = V(-out.z, 0, out.x).normalize().multiplyScalar(0.07 + r() * 0.03);
    const tip = root.clone().addScaledVector(out, 0.26 + r() * 0.14).add(V(0, 0.04, 0));
    const nn = out.clone().addScaledVector(UP, 0.6).normalize();
    s.tri(root.clone().add(side), root.clone().sub(side), tip, mixc(g[1], g[2], 0.3), mixc(g[1], g[2], 0.3), new THREE.Color(0xd4f47a), nn);
  }
  if (flowers >= 0) {
    const [pc, ec] = PETALS[flowers % PETALS.length];
    // blooms in threes and fours, the way a bush flowers on its sunny shoulders
    for (let k = 0; k < 4; k++) {
      const [c, rad] = lobes[k % n];
      const a0 = r() * 6.28, e0 = 0.45 + r() * 0.7;
      const m = 2 + Math.floor(r() * 2.5);
      for (let j = 0; j < m; j++) {
        const a = a0 + (r() - 0.5) * 0.9, e = e0 + (r() - 0.5) * 0.5;
        const out = V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
        const p = c.clone().add(V(out.x * rad * 1.05, out.y * rad * 0.82, out.z * rad * 1.05));
        bloom(s, p, out, 0.1 + r() * 0.045, new THREE.Color(pc).multiplyScalar(0.94 + r() * 0.06), new THREE.Color(ec), r() * 6.28);
      }
    }
  }
  return s.build();
}

/** A fern: a rosette of feathered fronds from the ground. */
export function fern(seed: number, big = false): THREE.BufferGeometry {
  const r = rng(seed);
  const s = new Soup();
  const n = big ? 8 : 7;
  const heart = V(0, -0.3, 0);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28 + r() * 0.4, L = (big ? 1.7 : 0.85) * (0.8 + r() * 0.4);
    frond(s, V(0, 0.04, 0), V(Math.cos(a), 0, Math.sin(a)), L, 0.85 + r() * 0.3, 0.75 + r() * 0.25, L * 0.24, big ? 10 : 8, big ? 0x1f8a52 : 0x2c9648, big ? 0x8cdc62 : 0xb4e866, heart, r);
  }
  return s.build();
}

/**
 * A tuft of grass: tapered blades that curve out from one root, dark at the foot and bright at the
 * tip (white-ish: scatter tints it per instance). Normals lean to the sky, so a lawn takes the light
 * as the ground under it does and no blade is a shard (§6.1 trap). `spread` opens the rosette.
 */
export function grassTuft(seed: number, blades = 7, tall = 0.4, spread = 0.3): THREE.BufferGeometry {
  const r = rng(seed);
  const s = new Soup();
  const foot = new THREE.Color(0x4aa03e), body = new THREE.Color(0x96d856), tipC = new THREE.Color(0xf4ffa6);
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * 6.28 + r() * 0.9, d = r() * spread * 0.45;
    const h = tall * (0.55 + r() * 0.6), w = 0.07 + r() * 0.045, lean = h * (0.25 + r() * 0.5) + spread * 0.3;
    const out = V(Math.cos(a), 0, Math.sin(a)), sd = V(-out.z, 0, out.x);
    const root = out.clone().multiplyScalar(d);
    const mid = root.clone().addScaledVector(out, lean * 0.38).add(V(0, h * 0.58, 0));
    const tip = root.clone().addScaledVector(out, lean).add(V(0, h, 0));
    const n = out.clone().multiplyScalar(0.3).add(UP).normalize();
    const b0 = root.clone().addScaledVector(sd, w), b1 = root.clone().addScaledVector(sd, -w);
    const m0 = mid.clone().addScaledVector(sd, w * 0.72), m1 = mid.clone().addScaledVector(sd, -w * 0.72);
    s.tri(b0, b1, m1, foot, foot, body, n);
    s.tri(b0, m1, m0, foot, body, body, n);
    s.tri(m0, m1, tip, body, body, tipC, n);
  }
  return s.build();
}

/** Wildflowers: three stems, each with an open bloom turned to the sky. White petals: scatter tints them. */
export function flower(seed: number): THREE.BufferGeometry {
  const r = rng(seed);
  const s = new Soup();
  const stem = new THREE.Color(0x7fc24a), white = new THREE.Color(0xffffff), eye = new THREE.Color(0xffd23a);
  for (let i = 0; i < 3; i++) {
    const x = (r() - 0.5) * 0.4, z = (r() - 0.5) * 0.4, h = 0.22 + r() * 0.22;
    const a = r() * 6.28, sd = V(Math.cos(a) * 0.014, 0, Math.sin(a) * 0.014);
    const foot = V(x, 0, z), head = V(x + (r() - 0.5) * 0.08, h, z + (r() - 0.5) * 0.08);
    s.tri(foot.clone().add(sd), foot.clone().sub(sd), head, stem, stem, stem, UP);
    // a leaf at the foot
    s.tri(foot, foot.clone().add(V(sd.z * 6, h * 0.35, -sd.x * 6)), foot.clone().add(V(sd.x * 5, h * 0.2, sd.z * 5)), stem, stem, stem, UP);
    const out = V((r() - 0.5) * 0.7, 1, (r() - 0.5) * 0.7).normalize();
    bloom(s, head, out, 0.085 + r() * 0.035, white, eye, r() * 6.28);
  }
  return s.build();
}

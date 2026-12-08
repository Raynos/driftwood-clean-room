// Sculpt: smooth, rounded, vertex-coloured forms for characters (the anime cel look: no facets).
// Everything is a grid of points (a loft round an axis, a ball, a tube along a curve) with shared
// vertices, normals smoothed across each form, a colour per vertex, up to two bones per vertex,
// and `aChar` (face plane x, y, face mask, hair phase) for the character material.
// Forms are modelled in the rig's rest pose, in model space.

import * as THREE from 'three';

export type Col = number | THREE.Color | ((p: THREE.Vector3, u: number, v: number) => number | THREE.Color);
export interface SkinOut { a: number; b: number; w: number }
/** one bone, or a function that fills (bone a, bone b, weight of a) for a model-space point */
export type Skin = number | ((p: THREE.Vector3, o: SkinOut, u: number, v: number) => void);

export interface FormOpts {
  col: Col;
  skin?: Skin;
  /** placed by this matrix (after the form's own shape) */
  m?: THREE.Matrix4;
  /** hair: takes the shine band; the phase runs round the form */
  hair?: boolean;
  /** face plane: fills x, y (head units) and the mask for a model-space point */
  face?: (p: THREE.Vector3, out: THREE.Vector4) => void;
  /** one colour per quad (weave, checks) instead of per vertex; normals stay smooth */
  facet?: boolean;
  flip?: boolean;
  /**
   * costume paint: fills out.x, out.y (the tile's own coordinates) and out.z (the tile, -1 for none) for a
   * point; `q` is the quad's centre in a faceted form (so a tile starts and stops on quad edges)
   */
  tex?: (p: THREE.Vector3, u: number, v: number, out: THREE.Vector3, q: THREE.Vector3) => void;
  /** multiply the colour by lerp(lo, hi) from v = 1 to v = 0 (a soft gradient inside the colour) */
  grad?: [number, number];
}

export interface Ring {
  y: number;
  /** half width (x) */
  rx: number;
  /** half depth to the front (+z); the same as rx if left out */
  rz?: number;
  /** half depth to the back, if it differs from the front */
  rb?: number;
  cx?: number; cz?: number;
}

const _p = new THREE.Vector3(), _q = new THREE.Vector3(), _c = new THREE.Color(), _ch = new THREE.Vector4();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3(), _t = new THREE.Vector3();
const _so: SkinOut = { a: 0, b: 0, w: 1 };

export const sstep = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Catmull-Rom through numbers at t in 0..1 over the whole list */
export function cr(v: number[], t: number): number {
  const n = v.length - 1, x = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(x), f = x - i;
  const p0 = v[Math.max(0, i - 1)], p1 = v[i], p2 = v[i + 1], p3 = v[Math.min(n, i + 2)];
  return 0.5 * (2 * p1 + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f);
}

export class Sculpt {
  pos: number[] = []; col: number[] = []; chr: number[] = []; tex: number[] = []; si: number[] = []; sw: number[] = []; grp: number[] = []; idx: number[] = [];
  private g = 0;
  /** q: detail, 1 near, about 0.5 for the far body */
  constructor(readonly q = 1) {}

  get tris(): number { return this.idx.length / 3; }
  /** a segment count at this detail */
  n(count: number, min = 3): number { return Math.max(min, Math.round(count * this.q)); }

  /** A (rows+1) x (cols+1) grid of points f(u, v); u runs round, v runs along. */
  grid(rows: number, cols: number, f: (u: number, v: number, out: THREE.Vector3) => void, o: FormOpts): this {
    const g = ++this.g, base = this.pos.length / 3, m = o.m, flip = (o.flip ?? false) !== (m ? m.determinant() < 0 : false);
    const skin = o.skin ?? 0;
    const vert = (i: number, j: number, cu: number, cv: number): void => {
      const u = j / cols, v = i / rows;
      f(u, v, _p);
      const c0 = typeof o.col === 'function' ? (o.facet ? o.col(_q, cu, cv) : o.col(_p, u, v)) : o.col;
      if (typeof c0 === 'number') _c.set(c0); else _c.copy(c0);
      if (o.grad) _c.multiplyScalar(lerp(o.grad[1], o.grad[0], v));
      _t.set(0, 0, -1);
      if (o.tex) o.tex(_p, u, v, _t, o.facet ? _q : _p);
      this.tex.push(_t.x, _t.y, _t.z);
      if (m) _p.applyMatrix4(m);
      this.pos.push(_p.x, _p.y, _p.z);
      this.col.push(_c.r, _c.g, _c.b);
      _ch.set(0, 0, 0, o.hair ? 1 + u * 0.999 : 0);
      if (o.face) o.face(_p, _ch);
      this.chr.push(_ch.x, _ch.y, _ch.z, _ch.w);
      if (typeof skin === 'number') { this.si.push(skin, 0); this.sw.push(1, 0); }
      else { _so.a = 0; _so.b = 0; _so.w = 1; skin(_p, _so, u, v); const w = Math.min(1, Math.max(0, _so.w)); this.si.push(_so.a, _so.b); this.sw.push(w, 1 - w); }
      this.grp.push(g);
    };
    const tri = (a: number, b: number, c: number): void => { if (flip) this.idx.push(a, c, b); else this.idx.push(a, b, c); };
    if (o.facet) {
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
        const k = this.pos.length / 3, cu = (j + 0.5) / cols, cv = (i + 0.5) / rows;
        f(cu, cv, _q);
        vert(i, j, cu, cv); vert(i + 1, j, cu, cv); vert(i + 1, j + 1, cu, cv); vert(i, j + 1, cu, cv);
        tri(k, k + 1, k + 3); tri(k + 1, k + 2, k + 3);
      }
      return this;
    }
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) vert(i, j, 0, 0);
    const W = cols + 1;
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const a = base + i * W + j, b = a + W, c = b + 1, d = a + 1;
      tri(a, b, d); tri(b, c, d);
    }
    return this;
  }

  /**
   * A loft round the y axis through rings (top to bottom or bottom to top), the profile smoothed
   * through them. `rows` rows in all (default: 2 per ring gap); `wave(u, v)` scales the radius
   * (pleats, scallops); `arc` keeps a part of the round (in turns, 0 = front, 0.25 = the +x side).
   */
  loft(rings: Ring[], seg: number, o: FormOpts & { rows?: number; wave?: (u: number, v: number) => number; arc?: [number, number]; exact?: boolean }): this {
    const ys = rings.map((r) => r.y), rxs = rings.map((r) => r.rx), rzs = rings.map((r) => r.rz ?? r.rx), rbs = rings.map((r) => r.rb ?? r.rz ?? r.rx);
    const cxs = rings.map((r) => r.cx ?? 0), czs = rings.map((r) => r.cz ?? 0);
    const rows = o.exact ? rings.length - 1 : o.rows ?? this.n((rings.length - 1) * 2, rings.length - 1);
    const down = ys[0] > ys[ys.length - 1];
    const a0 = (o.arc?.[0] ?? 0) * Math.PI * 2, a1 = (o.arc?.[1] ?? 1) * Math.PI * 2;
    const at = o.exact ? (v: number[], t: number) => { const x = t * (v.length - 1), i = Math.min(v.length - 2, Math.floor(x)); return lerp(v[i], v[i + 1], x - i); } : cr;
    return this.grid(rows, seg, (u, v, out) => {
      const th = lerp(a0, a1, u), s = Math.sin(th), c = Math.cos(th), k = o.wave ? o.wave(u, v) : 1;
      out.set(at(cxs, v) + s * Math.max(1e-4, at(rxs, v)) * k, at(ys, v), at(czs, v) + c * Math.max(1e-4, c >= 0 ? at(rzs, v) : at(rbs, v)) * k);
    }, { ...o, flip: (o.flip ?? false) !== !down });
  }

  /** A ball (ellipsoid) at c; `shape` may push each point (given its unit direction) before it is placed. */
  ball(c: [number, number, number], r: number | [number, number, number], seg: number, rows: number, o: FormOpts & { shape?: (d: THREE.Vector3, p: THREE.Vector3) => void; v0?: number; v1?: number }): this {
    const rx = typeof r === 'number' ? r : r[0], ry = typeof r === 'number' ? r : r[1], rz = typeof r === 'number' ? r : r[2];
    const v0 = o.v0 ?? 0, v1 = o.v1 ?? 1, d = new THREE.Vector3();
    return this.grid(rows, seg, (u, v, out) => {
      const ph = lerp(v0, v1, v) * Math.PI, th = u * Math.PI * 2, sr = Math.max(1e-4, Math.sin(ph));
      d.set(Math.sin(th) * sr, Math.cos(ph), Math.cos(th) * sr);
      out.set(d.x * rx, d.y * ry, d.z * rz);
      if (o.shape) o.shape(d, out);
      out.x += c[0]; out.y += c[1]; out.z += c[2];
    }, o);
  }

  /** A rounded box: a ball pushed toward its corners (n = 2 is a ball, 5 nearly a box). */
  rbox(c: [number, number, number], half: [number, number, number], n: number, seg: number, rows: number, o: FormOpts): this {
    const e = 2 / n, f = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), e);
    return this.ball([0, 0, 0], 1, seg, rows, { ...o, shape: (d, p) => { p.set(f(d.x) * half[0], f(d.y) * half[1], f(d.z) * half[2]); }, m: o.m ? o.m.clone().multiply(new THREE.Matrix4().makeTranslation(c[0], c[1], c[2])) : new THREE.Matrix4().makeTranslation(c[0], c[1], c[2]) });
  }

  /**
   * A tube along a curve through `pts`: width and thickness from `r(t)` ([w, t] or one number),
   * `side` the direction the width lies along. A radius near 0 at an end closes it to a point.
   */
  tube(pts: THREE.Vector3[], r: (t: number) => number | [number, number], seg: number, rows: number, o: FormOpts & { side?: THREE.Vector3 }): this {
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const side = o.side ?? new THREE.Vector3(1, 0, 0), T = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3(), C = new THREE.Vector3();
    return this.grid(rows, seg, (u, v, out) => {
      curve.getPoint(v, C); curve.getTangent(v, T);
      B.copy(side).addScaledVector(T, -side.dot(T));
      if (B.lengthSq() < 1e-6) B.set(0, 0, 1).addScaledVector(T, -T.z);
      B.normalize(); N.crossVectors(T, B);
      const rr = r(v), w = Math.max(1e-4, typeof rr === 'number' ? rr : rr[0]), t = Math.max(1e-4, typeof rr === 'number' ? rr : rr[1]);
      const th = u * Math.PI * 2;
      out.copy(C).addScaledVector(B, Math.sin(th) * w).addScaledVector(N, Math.cos(th) * t);
    }, o);
  }

  /** A torus round the y axis (bracelets, bands, rope turns). */
  torus(R: number | [number, number], r: number | [number, number], seg: number, tseg: number, o: FormOpts): this {
    const Rx = typeof R === 'number' ? R : R[0], Rz = typeof R === 'number' ? R : R[1], rr = typeof r === 'number' ? r : r[0], rh = typeof r === 'number' ? r : r[1];
    return this.grid(tseg, seg, (u, v, out) => {
      const th = u * Math.PI * 2, ph = v * Math.PI * 2, k = Math.cos(ph) * rr;
      out.set(Math.sin(th) * (Rx + k), Math.sin(ph) * rh, Math.cos(th) * (Rz + k));
    }, { ...o, flip: !(o.flip ?? false) });
  }

  /** Append another sculpt (same bone numbering). */
  merge(s: Sculpt): this {
    const base = this.pos.length / 3, g0 = this.g;
    this.pos.push(...s.pos); this.col.push(...s.col); this.chr.push(...s.chr); this.tex.push(...s.tex); this.si.push(...s.si); this.sw.push(...s.sw);
    for (const g of s.grp) this.grp.push(g + g0);
    for (const i of s.idx) this.idx.push(i + base);
    this.g += s.g;
    return this;
  }

  /** The mesh: indexed, normals smoothed over each form (points of one form at one place share a normal). */
  build(): THREE.BufferGeometry {
    const n = this.pos.length / 3, P = this.pos, nor = new Float32Array(n * 3);
    const key = new Int32Array(n), map = new Map<string, number>();
    for (let i = 0; i < n; i++) {
      const k = `${this.grp[i]}:${Math.round(P[i * 3] * 4000)}:${Math.round(P[i * 3 + 1] * 4000)}:${Math.round(P[i * 3 + 2] * 4000)}`;
      let id = map.get(k);
      if (id === undefined) { id = map.size; map.set(k, id); }
      key[i] = id;
    }
    const acc = new Float32Array(map.size * 3), I = this.idx, keep: number[] = [];
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t], b = I[t + 1], c = I[t + 2];
      _a.set(P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]);
      _b.set(P[c * 3] - P[a * 3], P[c * 3 + 1] - P[a * 3 + 1], P[c * 3 + 2] - P[a * 3 + 2]);
      _n.crossVectors(_a, _b);
      if (_n.lengthSq() < 1e-16) continue; // a pole's sliver
      keep.push(a, b, c);
      for (const v of [a, b, c]) { const k = key[v] * 3; acc[k] += _n.x; acc[k + 1] += _n.y; acc[k + 2] += _n.z; }
    }
    for (let i = 0; i < n; i++) {
      const k = key[i] * 3;
      _n.set(acc[k], acc[k + 1], acc[k + 2]);
      if (_n.lengthSq() < 1e-20) _n.set(0, 1, 0); else _n.normalize();
      nor[i * 3] = _n.x; nor[i * 3 + 1] = _n.y; nor[i * 3 + 2] = _n.z;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aChar', new THREE.Float32BufferAttribute(this.chr, 4));
    g.setAttribute('aTex', new THREE.Float32BufferAttribute(this.tex, 3));
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { si[i * 4] = this.si[i * 2]; si[i * 4 + 1] = this.si[i * 2 + 1]; sw[i * 4] = this.sw[i * 2]; sw[i * 4 + 1] = this.sw[i * 2 + 1]; }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(keep, 1) : new THREE.Uint16BufferAttribute(keep, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

/** translate, rotate (XYZ euler), scale */
export function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): THREE.Matrix4 {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
}

/** mix two colours (hex or Color) in linear space */
export function mix(a: number | THREE.Color, b: number | THREE.Color, t: number): THREE.Color {
  return new THREE.Color(a as THREE.ColorRepresentation).lerp(new THREE.Color(b as THREE.ColorRepresentation), t);
}

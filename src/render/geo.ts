// Low-poly geometry kit: build faceted, vertex-coloured meshes out of primitives.
// Everything is non-indexed with one flat colour per face (jittered a little), which is the look.

import * as THREE from 'three';
import { rng } from '../world/noise';

export type ColorFn = (p: THREE.Vector3, n: THREE.Vector3) => THREE.Color | number;
export type ColorSpec = number | THREE.Color | ColorFn;

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const _n = new THREE.Vector3(), _cen = new THREE.Vector3();
const _col = new THREE.Color();

/** Transform helper: translate, rotate (XYZ euler), scale. */
export function T(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): THREE.Matrix4 {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
}

export interface AddOpts {
  /** per-face lightness jitter, e.g. 0.06 */
  jitter?: number;
  /** vertical gradient: multiply colour by lerp(lo, hi) over the part's height */
  grad?: [number, number];
  /** displace vertices by seeded noise (rocks) */
  wobble?: number;
  /** colour per vertex instead of per face (smooth gradients) */
  smooth?: boolean;
}

export class Builder {
  pos: number[] = [];
  col: number[] = [];
  private rand: () => number;
  constructor(seed = 1) { this.rand = rng(seed); }

  get triCount(): number { return this.pos.length / 9; }

  /** Append a geometry (any three primitive), coloured and transformed. Disposes nothing. */
  add(g: THREE.BufferGeometry, color: ColorSpec, m?: THREE.Matrix4, o: AddOpts = {}): this {
    const src = g.index ? g.toNonIndexed() : g;
    const p = src.getAttribute('position') as THREE.BufferAttribute;
    const jitter = o.jitter ?? 0.05;
    let y0 = Infinity, y1 = -Infinity;
    const verts: THREE.Vector3[] = [];
    const wob = o.wobble ?? 0;
    const wobMap = new Map<string, THREE.Vector3>();
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i);
      if (wob > 0) {
        const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
        let d = wobMap.get(key);
        if (!d) { d = new THREE.Vector3((this.rand() - 0.5) * wob, (this.rand() - 0.5) * wob, (this.rand() - 0.5) * wob); wobMap.set(key, d); }
        v.add(d);
      }
      if (m) v.applyMatrix4(m);
      verts.push(v);
      if (v.y < y0) y0 = v.y;
      if (v.y > y1) y1 = v.y;
    }
    const flip = m ? m.determinant() < 0 : false;
    for (let i = 0; i < verts.length; i += 3) {
      const a = verts[i], b = verts[flip ? i + 2 : i + 1], c = verts[flip ? i + 1 : i + 2];
      _n.subVectors(b, a).cross(_c.subVectors(c, a));
      if (_n.lengthSq() < 1e-12) continue;
      _n.normalize();
      _cen.copy(a).add(b).add(c).multiplyScalar(1 / 3);
      const j = 1 + (this.rand() - 0.5) * 2 * jitter;
      const tri = [a, b, c];
      for (let k = 0; k < 3; k++) {
        const v = tri[k];
        const at = o.smooth ? v : _cen;
        const cs = typeof color === 'function' ? color(at, _n) : color;
        if (typeof cs === 'number') _col.set(cs); else _col.copy(cs);
        let s = j;
        if (o.grad) s *= THREE.MathUtils.lerp(o.grad[0], o.grad[1], y1 > y0 ? (at.y - y0) / (y1 - y0) : 0.5);
        this.pos.push(v.x, v.y, v.z);
        this.col.push(_col.r * s, _col.g * s, _col.b * s);
      }
    }
    if (src !== g) src.dispose();
    return this;
  }

  box(w: number, h: number, d: number, color: ColorSpec, m?: THREE.Matrix4, o?: AddOpts): this {
    return this.add(new THREE.BoxGeometry(w, h, d), color, m, o);
  }
  /** Cylinder standing on y = 0 (base at the origin). */
  cyl(rTop: number, rBot: number, h: number, seg: number, color: ColorSpec, m?: THREE.Matrix4, o?: AddOpts): this {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg, 1);
    g.translate(0, h / 2, 0);
    return this.add(g, color, m, o);
  }
  cone(r: number, h: number, seg: number, color: ColorSpec, m?: THREE.Matrix4, o?: AddOpts): this {
    const g = new THREE.ConeGeometry(r, h, seg, 1);
    g.translate(0, h / 2, 0);
    return this.add(g, color, m, o);
  }
  /** Faceted ball / rock. */
  ico(r: number, detail: number, color: ColorSpec, m?: THREE.Matrix4, o?: AddOpts): this {
    return this.add(new THREE.IcosahedronGeometry(r, detail), color, m, o);
  }
  dodeca(r: number, color: ColorSpec, m?: THREE.Matrix4, o?: AddOpts): this {
    return this.add(new THREE.DodecahedronGeometry(r, 0), color, m, o);
  }
  octa(r: number, color: ColorSpec, m?: THREE.Matrix4, o?: AddOpts): this {
    return this.add(new THREE.OctahedronGeometry(r, 0), color, m, o);
  }
  /** Lathe around y from [radius, y] points. */
  lathe(profile: [number, number][], seg: number, color: ColorSpec, m?: THREE.Matrix4, o?: AddOpts): this {
    return this.add(new THREE.LatheGeometry(profile.map((p) => new THREE.Vector2(Math.max(p[0], 0.0001), p[1])), seg), color, m, o);
  }
  /** Flat double-sided-looking quad strip from points (for leaves, sails, planks). */
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, color: ColorSpec, twoSided = false): this {
    const g = new THREE.BufferGeometry();
    const arr = [a, b, c, a, c, d];
    if (twoSided) arr.push(a, c, b, a, d, c);
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr.flatMap((v) => [v.x, v.y, v.z]), 3));
    return this.add(g, color, undefined, { jitter: 0.03 });
  }
  /** Tube along a path (ropes, vines, tentacles, trunks). */
  tube(points: THREE.Vector3[], r0: number, r1: number, seg: number, color: ColorSpec, o?: AddOpts): this {
    const curve = new THREE.CatmullRomCurve3(points);
    const n = Math.max(2, points.length * 2);
    const g = new THREE.TubeGeometry(curve, n, 1, seg, false);
    // taper: scale ring radii
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    const ringSize = seg + 1;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const cpt = curve.getPointAt(t);
      const r = THREE.MathUtils.lerp(r0, r1, t);
      for (let k = 0; k < ringSize; k++) {
        const idx = i * ringSize + k;
        _a.fromBufferAttribute(p, idx).sub(cpt).multiplyScalar(r).add(cpt);
        p.setXYZ(idx, _a.x, _a.y, _a.z);
      }
    }
    return this.add(g, color, undefined, o);
  }

  merge(other: Builder, m?: THREE.Matrix4): this {
    if (!m) { this.pos.push(...other.pos); this.col.push(...other.col); return this; }
    for (let i = 0; i < other.pos.length; i += 3) {
      _a.set(other.pos[i], other.pos[i + 1], other.pos[i + 2]).applyMatrix4(m);
      this.pos.push(_a.x, _a.y, _a.z);
    }
    this.col.push(...other.col);
    return this;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/** Mix two hex colours (in linear space), returns a Color. */
export function mixc(a: number | THREE.Color, b: number | THREE.Color, t: number): THREE.Color {
  const ca = new THREE.Color(a as any), cb = new THREE.Color(b as any);
  return ca.lerp(cb, t);
}

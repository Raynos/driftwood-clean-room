// A load-time bake for meshes built in code (REMASTER-PLAN phase 4c). For every vertex:
//   open   how much of the hemisphere over it is clear of its own mesh (1 open, 0 buried):
//          rays against the mesh itself, short, weighted by how near they strike. It finds
//          the crease under a collar, the fold where a sleeve meets a body, the dark
//          between locks of hair, the contact under a strap.
//   curve  how the surface turns there, -1 hollow to +1 sharp ridge: read by a material as a
//          painted highlight on an edge and a shade in a groove.
// The result goes into `aBake` (open, curve) for a material that reads it (charMaterial), or
// straight into the vertex colours for one that does not (`bakeIntoColor`). It tints the
// albedo only, so a cel material's light bands stay flat.
//
// Cost: a uniform grid over the mesh, each ray walks a few cells. About 50 ms for a 12k
// triangle character with 16 rays; `bakeLater` spreads that over idle slices so a new
// character never costs a frame, and `flushBakes` finishes everything now (stills, tests).

import * as THREE from 'three';

export interface BakeOpts {
  /** rays per vertex (default 16) */
  rays?: number;
  /** how far a ray looks, metres (default 0.22: a character's own folds, not its other arm) */
  reach?: number;
  /** how far off the surface a ray starts, metres (default 0.003) */
  bias?: number;
  /** curvature that reads as a full ridge, 1/metres (default 85: an edge turned in about 12 mm) */
  sharp?: number;
  /** passes of smoothing over neighbours (default 1) */
  smooth?: number;
}

/** A fixed, even set of directions over the hemisphere about +Z, cosine weighted. */
function hemisphere(n: number): Float32Array {
  const d = new Float32Array(n * 3), g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt((i + 0.5) / n), a = i * g;
    d[i * 3] = r * Math.cos(a); d[i * 3 + 1] = r * Math.sin(a); d[i * 3 + 2] = Math.sqrt(Math.max(0, 1 - r * r));
  }
  return d;
}

/** One mesh's bake, resumable: `step(ms)` works for about that long and says whether it is done. */
export class BakeJob {
  private P: ArrayLike<number>; private N: ArrayLike<number>; private I: ArrayLike<number>;
  private nv: number; private nt: number;
  private out: Float32Array;
  private open: Float32Array;
  private i = 0; private done = false;
  private rays: number; private reach: number; private bias: number; private sharp: number; private smooth: number;
  private dirs: Float32Array;
  // the grid
  private gx = 1; private gy = 1; private gz = 1; private cell = 1; private ox = 0; private oy = 0; private oz = 0;
  private start!: Uint32Array; private list!: Uint32Array; private stamp!: Uint32Array; private tick = 0;

  constructor(readonly geometry: THREE.BufferGeometry, o: BakeOpts = {}) {
    const g = geometry, pos = g.getAttribute('position'), nor = g.getAttribute('normal');
    this.P = pos.array; this.N = nor.array; this.nv = pos.count;
    this.I = g.index ? g.index.array : Uint32Array.from({ length: pos.count }, (_, k) => k);
    this.nt = Math.floor(this.I.length / 3);
    this.rays = o.rays ?? 16; this.reach = o.reach ?? 0.22; this.bias = o.bias ?? 0.003; this.sharp = o.sharp ?? 85; this.smooth = o.smooth ?? 1;
    this.dirs = hemisphere(this.rays);
    let a = g.getAttribute('aBake') as THREE.BufferAttribute | undefined;
    if (!a) { a = new THREE.BufferAttribute(new Float32Array(this.nv * 2), 2); for (let k = 0; k < this.nv; k++) a.array[k * 2] = 1; g.setAttribute('aBake', a); }
    this.out = a.array as Float32Array;
    this.open = new Float32Array(this.nv).fill(1);
    this.grid();
  }

  private grid(): void {
    const P = this.P, I = this.I, nt = this.nt;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let k = 0; k < this.nv * 3; k += 3) {
      const x = P[k], y = P[k + 1], z = P[k + 2];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    if (!(x1 >= x0)) { x0 = y0 = z0 = 0; x1 = y1 = z1 = 1; }
    const pad = 1e-3, vol = Math.max(1e-9, (x1 - x0 + pad) * (y1 - y0 + pad) * (z1 - z0 + pad));
    const c = Math.min(Math.max(Math.cbrt(vol / 24000), this.reach / 8), Math.max(this.reach / 2, 1e-4));
    this.cell = c; this.ox = x0 - pad; this.oy = y0 - pad; this.oz = z0 - pad;
    const gx = (this.gx = Math.max(1, Math.ceil((x1 - x0 + 2 * pad) / c))), gy = (this.gy = Math.max(1, Math.ceil((y1 - y0 + 2 * pad) / c))), gz = (this.gz = Math.max(1, Math.ceil((z1 - z0 + 2 * pad) / c)));
    const count = new Uint32Array(gx * gy * gz + 1);
    const span = (t: number, f: (ci: number) => void): void => {
      const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, d = I[t * 3 + 2] * 3;
      const lx = Math.max(0, Math.floor((Math.min(P[a], P[b], P[d]) - this.ox) / c)), hx = Math.min(gx - 1, Math.floor((Math.max(P[a], P[b], P[d]) - this.ox) / c));
      const ly = Math.max(0, Math.floor((Math.min(P[a + 1], P[b + 1], P[d + 1]) - this.oy) / c)), hy = Math.min(gy - 1, Math.floor((Math.max(P[a + 1], P[b + 1], P[d + 1]) - this.oy) / c));
      const lz = Math.max(0, Math.floor((Math.min(P[a + 2], P[b + 2], P[d + 2]) - this.oz) / c)), hz = Math.min(gz - 1, Math.floor((Math.max(P[a + 2], P[b + 2], P[d + 2]) - this.oz) / c));
      for (let z = lz; z <= hz; z++) for (let y = ly; y <= hy; y++) for (let x = lx; x <= hx; x++) f((z * gy + y) * gx + x);
    };
    for (let t = 0; t < nt; t++) span(t, (ci) => { count[ci + 1]++; });
    for (let k = 1; k < count.length; k++) count[k] += count[k - 1];
    const fill = count.slice(0, count.length - 1), list = new Uint32Array(count[count.length - 1]);
    for (let t = 0; t < nt; t++) span(t, (ci) => { list[fill[ci]++] = t; });
    this.start = count; this.list = list; this.stamp = new Uint32Array(nt);
  }

  /** The nearest strike of a ray within `reach`, or `reach` when it runs clear. */
  private cast(px: number, py: number, pz: number, dx: number, dy: number, dz: number): number {
    const c = this.cell, gx = this.gx, gy = this.gy, gz = this.gz, P = this.P, I = this.I, reach = this.reach;
    let x = Math.floor((px - this.ox) / c), y = Math.floor((py - this.oy) / c), z = Math.floor((pz - this.oz) / c);
    if (x < 0 || y < 0 || z < 0 || x >= gx || y >= gy || z >= gz) return reach; // starts outside the mesh's box: off a hull's edge, open
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const ix = Math.abs(dx) > 1e-9 ? c / Math.abs(dx) : Infinity, iy = Math.abs(dy) > 1e-9 ? c / Math.abs(dy) : Infinity, iz = Math.abs(dz) > 1e-9 ? c / Math.abs(dz) : Infinity;
    let tx = ix === Infinity ? Infinity : ((dx > 0 ? (x + 1) * c + this.ox - px : px - (x * c + this.ox)) / Math.abs(dx));
    let ty = iy === Infinity ? Infinity : ((dy > 0 ? (y + 1) * c + this.oy - py : py - (y * c + this.oy)) / Math.abs(dy));
    let tz = iz === Infinity ? Infinity : ((dz > 0 ? (z + 1) * c + this.oz - pz : pz - (z * c + this.oz)) / Math.abs(dz));
    const mark = ++this.tick;
    let best = reach, t0 = 0;
    for (;;) {
      const ci = (z * gy + y) * gx + x;
      for (let k = this.start[ci], e = this.start[ci + 1]; k < e; k++) {
        const t = this.list[k];
        if (this.stamp[t] === mark) continue;
        this.stamp[t] = mark;
        // Moller-Trumbore, both faces
        const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, d = I[t * 3 + 2] * 3;
        const e1x = P[b] - P[a], e1y = P[b + 1] - P[a + 1], e1z = P[b + 2] - P[a + 2];
        const e2x = P[d] - P[a], e2y = P[d + 1] - P[a + 1], e2z = P[d + 2] - P[a + 2];
        const hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x;
        const det = e1x * hx + e1y * hy + e1z * hz;
        if (det > -1e-12 && det < 1e-12) continue;
        const f = 1 / det, qx = px - P[a], qy = py - P[a + 1], qz = pz - P[a + 2];
        const u = f * (qx * hx + qy * hy + qz * hz);
        if (u < 0 || u > 1) continue;
        const rx = qy * e1z - qz * e1y, ry = qz * e1x - qx * e1z, rz = qx * e1y - qy * e1x;
        const v = f * (dx * rx + dy * ry + dz * rz);
        if (v < 0 || u + v > 1) continue;
        const tt = f * (e2x * rx + e2y * ry + e2z * rz);
        if (tt > 1e-5 && tt < best) best = tt;
      }
      // on to the next cell, unless the nearest strike is already behind us
      if (tx <= ty && tx <= tz) { t0 = tx; tx += ix; x += sx; if (x < 0 || x >= gx) break; }
      else if (ty <= tz) { t0 = ty; ty += iy; y += sy; if (y < 0 || y >= gy) break; }
      else { t0 = tz; tz += iz; z += sz; if (z < 0 || z >= gz) break; }
      if (t0 >= best) break;
    }
    return best;
  }

  /** Work for about `ms` milliseconds (all of it when `ms` is Infinity). True when the bake is whole and written. */
  step(ms = Infinity): boolean {
    if (this.done) return true;
    const P = this.P, N = this.N, D = this.dirs, rays = this.rays, reach = this.reach, bias = this.bias;
    const t0 = ms === Infinity ? 0 : performance.now();
    for (; this.i < this.nv; this.i++) {
      if (ms !== Infinity && (this.i & 63) === 0 && performance.now() - t0 > ms) return false;
      const k = this.i * 3;
      let nx = N[k], ny = N[k + 1], nz = N[k + 2];
      const nl = Math.hypot(nx, ny, nz);
      if (nl < 1e-6) continue;
      nx /= nl; ny /= nl; nz /= nl;
      // a frame about the normal, turned by the vertex's own number so neighbours do not share a pattern
      let ax = Math.abs(nx) < 0.8 ? 0 : -nz, ay = Math.abs(nx) < 0.8 ? -nz : 0, az = Math.abs(nx) < 0.8 ? ny : nx;
      const al = Math.hypot(ax, ay, az) || 1; ax /= al; ay /= al; az /= al;
      const bx = ny * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - ny * ax;
      const turn = ((this.i * 2654435761) >>> 0) / 4294967296 * Math.PI * 2, ct = Math.cos(turn), st = Math.sin(turn);
      const px = P[k] + nx * bias, py = P[k + 1] + ny * bias, pz = P[k + 2] + nz * bias;
      let occ = 0;
      for (let r = 0; r < rays; r++) {
        const u = D[r * 3] * ct - D[r * 3 + 1] * st, v = D[r * 3] * st + D[r * 3 + 1] * ct, w = D[r * 3 + 2];
        const t = this.cast(px, py, pz, ax * u + bx * v + nx * w, ay * u + by * v + ny * w, az * u + bz * v + nz * w);
        if (t < reach) { const q = 1 - t / reach; occ += q * (2 - q); } // near strikes count most
      }
      this.open[this.i] = 1 - occ / rays;
    }
    this.finish();
    return true;
  }

  /** Weld by place, turn the weld's neighbours into curvature, smooth both, write the attribute. */
  private finish(): void {
    const P = this.P, N = this.N, I = this.I, nv = this.nv, nt = this.nt;
    // welds: vertices at one place (a form's seam, a faceted quad's corners) are one point of the surface
    const group = new Uint32Array(nv), seen = new Map<number, number>();
    let ng = 0;
    for (let i = 0; i < nv; i++) {
      // an exact key (half a millimetre a step, 16 m each way): a hashed one welded a point to its mirror through the
      // middle on a body of revolution, which read as a hard edge and painted bright patches on a smooth dome
      const key = (Math.round(P[i * 3] * 2000) + 32768) + (Math.round(P[i * 3 + 1] * 2000) + 32768) * 65536 + (Math.round(P[i * 3 + 2] * 2000) + 32768) * 4294967296;
      let g = seen.get(key);
      if (g === undefined) { g = ng++; seen.set(key, g); }
      group[i] = g;
    }
    const gn = new Float32Array(ng * 3), gp = new Float32Array(ng * 3), gc = new Float32Array(ng), go = new Float32Array(ng), hard = new Float32Array(ng);
    for (let i = 0; i < nv; i++) { const g = group[i]; gn[g * 3] += N[i * 3]; gn[g * 3 + 1] += N[i * 3 + 1]; gn[g * 3 + 2] += N[i * 3 + 2]; gp[g * 3] += P[i * 3]; gp[g * 3 + 1] += P[i * 3 + 1]; gp[g * 3 + 2] += P[i * 3 + 2]; gc[g]++; go[g] += this.open[i]; }
    for (let g = 0; g < ng; g++) {
      const l = Math.hypot(gn[g * 3], gn[g * 3 + 1], gn[g * 3 + 2]) || 1, c = gc[g] || 1;
      // a hard edge: the faces welded here do not agree on a normal (two at a right angle disagree by 0.29)
      hard[g] = Math.min(1, Math.max(0, 1 - l / c) * 2.4);
      gn[g * 3] /= l; gn[g * 3 + 1] /= l; gn[g * 3 + 2] /= l; gp[g * 3] /= c; gp[g * 3 + 1] /= c; gp[g * 3 + 2] /= c; go[g] /= c;
    }
    // curvature along every edge: how fast the normal turns as you walk it (+ where the surface bulges)
    const kc = new Float32Array(ng), kn = new Float32Array(ng), so = new Float32Array(ng), sn = new Float32Array(ng);
    const edge = (a: number, b: number): void => {
      if (a === b) return;
      const dx = gp[b * 3] - gp[a * 3], dy = gp[b * 3 + 1] - gp[a * 3 + 1], dz = gp[b * 3 + 2] - gp[a * 3 + 2], d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < 1e-10) return;
      const k = ((gn[b * 3] - gn[a * 3]) * dx + (gn[b * 3 + 1] - gn[a * 3 + 1]) * dy + (gn[b * 3 + 2] - gn[a * 3 + 2]) * dz) / d2;
      kc[a] += k; kc[b] += k; kn[a]++; kn[b]++;
      so[a] += go[b]; so[b] += go[a]; sn[a]++; sn[b]++;
    };
    for (let t = 0; t < nt; t++) { const a = group[I[t * 3]], b = group[I[t * 3 + 1]], c = group[I[t * 3 + 2]]; edge(a, b); edge(b, c); edge(c, a); }
    const curve = new Float32Array(ng);
    for (let g = 0; g < ng; g++) { const k = kn[g] ? kc[g] / kn[g] : 0; curve[g] = Math.sign(k) * Math.min(1, Math.max(Math.abs(k) / this.sharp, hard[g])); }
    let open = go;
    for (let pass = 0; pass < this.smooth; pass++) {
      const next = new Float32Array(ng);
      for (let g = 0; g < ng; g++) next[g] = sn[g] ? open[g] * 0.5 + (so[g] / sn[g]) * 0.5 : open[g];
      open = next;
      if (pass + 1 < this.smooth) { so.fill(0); for (let t = 0; t < nt; t++) { const a = group[I[t * 3]], b = group[I[t * 3 + 1]], c = group[I[t * 3 + 2]]; if (a !== b) { so[a] += open[b]; so[b] += open[a]; } if (b !== c) { so[b] += open[c]; so[c] += open[b]; } if (c !== a) { so[c] += open[a]; so[a] += open[c]; } } }
    }
    for (let i = 0; i < nv; i++) { const g = group[i]; this.out[i * 2] = open[g]; this.out[i * 2 + 1] = curve[g]; }
    (this.geometry.getAttribute('aBake') as THREE.BufferAttribute).needsUpdate = true;
    this.done = true;
  }
}

/** Bake a mesh now: fills (or adds) its `aBake` attribute, x = open 0..1, y = curve -1..1. */
export function bakeGeometry(g: THREE.BufferGeometry, o: BakeOpts = {}): THREE.BufferGeometry {
  new BakeJob(g, o).step();
  return g;
}

/** For a mesh whose material does not read `aBake`: bake, then shade the vertex colours themselves (a crease darker and a touch cooler, an edge lighter). */
export function bakeIntoColor(g: THREE.BufferGeometry, o: BakeOpts & { shade?: number; edge?: number } = {}): THREE.BufferGeometry {
  bakeGeometry(g, o);
  const col = g.getAttribute('color') as THREE.BufferAttribute | undefined, bk = g.getAttribute('aBake');
  if (!col) return g;
  const shade = o.shade ?? 0.45, edge = o.edge ?? 0.12, c = col.array as Float32Array, n = col.itemSize;
  for (let i = 0; i < col.count; i++) {
    const open = bk.getX(i), cv = bk.getY(i), s = 1 - shade * (1 - open) * (1 - open * 0.3) - Math.max(0, -cv) * 0.15, e = Math.max(0, cv) * edge;
    for (let k = 0; k < 3; k++) { const v = c[i * n + k]; if (v <= 1) c[i * n + k] = Math.min(1, v * s * (k === 2 ? 1 : 1 - (1 - s) * 0.12) + e); }
  }
  col.needsUpdate = true;
  return g;
}

// ---- baking in idle slices

const queue: BakeJob[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
/** milliseconds of baking a slice may take, and how long till the next (about one a frame: at every chance it took a third of the time there is) */
const SLICE = 3, GAP = 12;

function pump(): void {
  timer = null;
  const t0 = performance.now();
  while (queue.length && performance.now() - t0 < SLICE) if (queue[0].step(SLICE - (performance.now() - t0))) queue.shift();
  if (queue.length) timer = setTimeout(pump, GAP);
}

/** Give the mesh a neutral `aBake` now and bake it in idle slices: the look arrives a moment after the mesh does. */
export function bakeLater(g: THREE.BufferGeometry, o: BakeOpts = {}): void {
  queue.push(new BakeJob(g, o));
  if (timer == null) timer = setTimeout(pump, 0);
}

/** Finish every queued bake now (stills, the lineup, tests). */
export function flushBakes(): void {
  while (queue.length) { queue[0].step(); queue.shift(); }
  if (timer != null) { clearTimeout(timer); timer = null; }
}

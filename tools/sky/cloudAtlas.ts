// The cumulus, painted once (bible §3.4, §3.6 "cumulus atlas"; docs/LOOK.md "Sky and air"). Each cloud
// is a heap of round lobes on a level base: a row of big lobes with more stacked over its humps, each
// carrying smaller ones on the half that faces the eye, and those carrying the small scallops that make
// the outline. The heap is drawn into a cell of one atlas as smooth fields, not colour: R and G the
// turn of the surface (the big lobes' and the small ones' together, tipped down in the hollows between
// them), B the distance to the outline. The sky's shader lights and cuts them per frame, so the edge and
// the light steps stay crisp at any size and follow the sun, the dusk and the moon.
// Run off line by tools/sky/bake-clouds.ts: the game fetches the picture (public/tex/cumulus.webp) and
// reads the cells from src/render/cloudCells.ts.

import { rng } from '../../src/world/noise';
import type { CloudCell, CloudKind } from '../../src/render/cloudField';

interface Lobe { x: number; y: number; z: number; r: number; depth: number }

export interface CloudAtlas { data: Uint8Array; width: number; height: number; cells: CloudCell[] }

interface Shape {
  kind: CloudKind; seed: number;
  /** the cell, in atlas pixels at scale 1 */
  px: number; py: number; pw: number; ph: number;
  /** how long the row of core lobes is, in units of the biggest lobe's radius */
  span: number;
  /** the heap's profile: humps at `at` (-0.5..0.5 along the row), `h` high and `w` wide, with `floors` more lobes stacked on each */
  humps: [at: number, h: number, w: number, floors: number][];
}

/** the distance, in units of a cell's height, over which the outline's field runs from 0 to 1 */
export const SPREAD = 0.06;
/** how much of the drawn normal is the big lobes' turn */
const COARSE = 0.5;
/** how far a hollow between lobes tips the normal down */
const HOLLOW = 0.5;

const SHAPES: Shape[] = [
  // four big heaps
  { kind: 'heap', seed: 11, px: 0, py: 0, pw: 512, ph: 288, span: 4.6, humps: [[-0.16, 1, 0.26, 2], [0.26, 0.7, 0.2, 1]] },
  { kind: 'heap', seed: 23, px: 512, py: 0, pw: 512, ph: 288, span: 5.0, humps: [[0.14, 1, 0.24, 2], [-0.27, 0.72, 0.18, 1], [0.42, 0.45, 0.1, 0]] },
  { kind: 'heap', seed: 37, px: 0, py: 288, pw: 512, ph: 288, span: 3.6, humps: [[0.02, 1, 0.3, 2]] },
  { kind: 'heap', seed: 41, px: 512, py: 288, pw: 512, ph: 288, span: 5.4, humps: [[-0.25, 0.9, 0.18, 1], [0.18, 1, 0.22, 2]] },
  // a long low bank, a tower beside it
  { kind: 'bank', seed: 53, px: 0, py: 576, pw: 768, ph: 192, span: 9.5, humps: [[-0.3, 0.9, 0.14, 1], [0.02, 0.7, 0.18, 0], [0.33, 1, 0.13, 1]] },
  { kind: 'tower', seed: 71, px: 768, py: 576, pw: 256, ph: 288, span: 2.0, humps: [[0.04, 1, 0.3, 4]] },
  // a second bank and three puffs
  { kind: 'bank', seed: 67, px: 0, py: 768, pw: 512, ph: 128, span: 8.5, humps: [[-0.2, 1, 0.2, 1], [0.26, 0.8, 0.18, 0]] },
  { kind: 'puff', seed: 59, px: 0, py: 896, pw: 512, ph: 128, span: 5.5, humps: [[-0.25, 0.8, 0.16, 1], [0.2, 1, 0.18, 1]] },
  { kind: 'puff', seed: 83, px: 512, py: 864, pw: 256, ph: 160, span: 2.8, humps: [[-0.08, 1, 0.28, 1]] },
  { kind: 'puff', seed: 97, px: 768, py: 864, pw: 256, ph: 160, span: 2.2, humps: [[0.1, 1, 0.3, 1]] },
];

/** a heap in its own units: the underside about y = 0, the biggest billow about 1 in radius */
function heap(s: Shape): Lobe[] {
  const r = rng(s.seed);
  const out: Lobe[] = [];
  const sprout = (p: Lobe, depth: number): void => {
    // a billow carries smaller ones on the half that faces the eye, mostly its upper part: some stand on its face and
    // some on its outline, of uneven size, so the edge is a run of big and small rounds and never a stair of equal ones
    const g = depth === 1 ? [3, 3] : depth === 2 ? [2, 2] : [0, 0], k = g[0] ? g[0] * g[1] + Math.floor(r() * 2) : 1 + Math.floor(r() * 2);
    for (let i = 0; i < k; i++) {
      let ux: number, uy: number;
      if (i < g[0] * g[1]) { ux = ((i % g[0] + r()) / g[0] - 0.5) * 1.9; uy = -0.3 + (Math.floor(i / g[0]) + r()) / g[1] * 1.3; }
      else { ux = (r() - 0.5) * 1.9; uy = -0.1 + r() * 1.1; }
      const q = Math.hypot(ux, uy), uz = q < 1 ? Math.sqrt(1 - q * q) : 0;
      if (q > 1) { ux /= q; uy /= q; }
      const cr = p.r * (0.36 + r() * 0.26), d = p.r * (0.72 + r() * 0.18);
      const c: Lobe = { x: p.x + ux * d, y: p.y + uy * d, z: p.z + uz * d, r: cr, depth };
      out.push(c);
      if (depth < 3) sprout(c, depth + 1);
    }
  };
  const env = (t: number): number => { let e = 0.3; for (const [at, h, w] of s.humps) e = Math.max(e, h * Math.exp(-(((t - at) / w) ** 2))); return e; };
  // the underside wanders: it is no ruled line
  const p1 = r() * 6.28, p2 = r() * 6.28;
  const floor = (x: number): number => 0.1 * Math.sin(x * 1.1 + p1) + 0.06 * Math.sin(x * 2.7 + p2);
  const core = (x: number, y: number, rad: number): Lobe => {
    const c: Lobe = { x, y, z: (r() - 0.5) * 0.3, r: rad, depth: 0 };
    out.push(c);
    sprout(c, 1);
    return c;
  };
  // the billows: a row of big rounds resting on the underside, each whole, its belly hanging a little below
  for (let x = -s.span / 2; x <= s.span / 2;) {
    const rad = env(x / s.span) * (0.8 + r() * 0.35);
    core(x, floor(x) + rad * (0.72 + r() * 0.2), rad);
    x += rad * (0.85 + r() * 0.4);
  }
  // the puffs along the base: smaller rounds in front of the billows, overlapping, each with its own round underside
  for (let x = -s.span / 2 - 0.1; x <= s.span / 2 + 0.1;) {
    const e = env(x / s.span), rad = (0.2 + r() * 0.3) * (0.45 + 0.55 * e);
    const c: Lobe = { x, y: floor(x) + rad * (0.55 + r() * 0.5), z: e * (0.5 + r() * 0.5), r: rad, depth: 1 };
    out.push(c);
    sprout(c, 2);
    x += rad * (0.9 + r() * 0.9);
  }
  // the humps pile up: each floor a smaller billow on the last one's shoulder, leaning, so a hump is a dome and no tower
  for (const [at, h, , floors] of s.humps) {
    let p = { x: at * s.span, y: floor(at * s.span) + h * 0.8, r: h };
    for (let f = 0; f < floors; f++) {
      const rad = p.r * (0.68 + r() * 0.16);
      p = core(p.x + (r() - 0.5) * p.r * 0.9, p.y + p.r * (0.55 + r() * 0.22), rad);
    }
  }
  return out;
}

/** Paint every cloud at `scale` (1 is a 1024 x 1024 atlas), three bytes a texel. */
export function makeCloudAtlas(scale = 1): CloudAtlas {
  const W = Math.round(1024 * scale), H = Math.round(1024 * scale);
  const data = new Uint8Array(W * H * 3);
  // nothing there: a flat normal, far outside every outline
  for (let i = 0; i < W * H; i++) { data[i * 3] = 128; data[i * 3 + 1] = 128; }
  const cells: CloudCell[] = [];
  for (const s of SHAPES) {
    const cw = Math.round(s.pw * scale), ch = Math.round(s.ph * scale), cx0 = Math.round(s.px * scale), cy0 = Math.round(s.py * scale);
    const lobes = heap(s);
    // fit the heap to its cell: a margin for the outline's field all round, the base low in the cell
    let x0 = Infinity, x1 = -Infinity, top = -Infinity, bot = Infinity;
    for (const l of lobes) { x0 = Math.min(x0, l.x - l.r); x1 = Math.max(x1, l.x + l.r); top = Math.max(top, l.y + l.r); bot = Math.min(bot, l.y - l.r); }
    const spreadPx = SPREAD * Math.min(ch, 256 * scale), m = spreadPx * 1.15;
    const k = Math.min((cw - 2 * m) / (x1 - x0), (ch - 2 * m) / (top - bot)); // texels per unit
    const ox = cw / 2 - ((x0 + x1) / 2) * k, oy = m - bot * k;                         // texel of the heap's (0, 0)
    const N = cw * ch, sdf = new Float32Array(N).fill(-1e9);
    // two soft z-buffers: every lobe, and the big ones alone (the heap's own turn)
    const zb = [new Float32Array(N).fill(-1e9), new Float32Array(N).fill(-1e9)];
    const sw = [new Float32Array(N), new Float32Array(N)], snx = [new Float32Array(N), new Float32Array(N)], sny = [new Float32Array(N), new Float32Array(N)];
    const spreadU = spreadPx / k, K = 26;
    for (const l of lobes) {
      const px = l.x * k + ox, py = l.y * k + oy, pr = (l.r + spreadU) * k;
      const ax = Math.max(0, Math.floor(px - pr)), bx = Math.min(cw - 1, Math.ceil(px + pr));
      const ay = Math.max(0, Math.floor(py - pr)), by = Math.min(ch - 1, Math.ceil(py + pr));
      const r2 = l.r * l.r, fields = l.depth <= 1 ? 2 : 1;
      for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
        const dx = (x + 0.5 - px) / k, dy = (y + 0.5 - py) / k, d2 = dx * dx + dy * dy, i = y * cw + x;
        // inside, the lobe is a ball; outside, its edge's own normal carries on, so the cut edge is lit like the rim
        const inside = d2 < r2, d = Math.sqrt(d2), zs = inside ? l.z + Math.sqrt(r2 - d2) : l.z - (d - l.r) * 3 - 0.2;
        const sd = l.r - d;
        if (sd > sdf[i]) sdf[i] = sd;
        let nx = dx, ny = dy;
        const nq = 1 / Math.max(inside ? Math.hypot(nx, ny, Math.sqrt(r2 - d2)) : Math.hypot(nx, ny), 1e-5);
        nx *= nq; ny *= nq;
        for (let f = 0; f < fields; f++) {
          // lobes meet in a soft crease, not a stair of texels: weights fall off behind the front one
          const z0 = zb[f][i];
          if (zs > z0) { const dim = z0 < -1e8 ? 0 : Math.exp((z0 - zs) * K); sw[f][i] = sw[f][i] * dim + 1; snx[f][i] = snx[f][i] * dim + nx; sny[f][i] = sny[f][i] * dim + ny; zb[f][i] = zs; }
          else if (z0 - zs < 0.3) { const w = Math.exp((zs - z0) * K); sw[f][i] += w; snx[f][i] += w * nx; sny[f][i] += w * ny; }
        }
      }
    }
    // how far each point stands out toward the eye, against the big lobes' own face: the hollows between lobes
    let tx0 = cw, tx1 = 0, ty0 = ch, ty1 = 0;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const i = y * cw + x;
      const a = 0.5 + sdf[i] / (2 * spreadU);
      const o = ((cy0 + y) * W + cx0 + x) * 3;
      // the normal drawn: the heap's turn and the lobe's own, half and half, so a small lobe low on a big one stays in its shade
      const n3 = (f: number): [number, number, number] => {
        if (!(sw[f][i] > 0)) return [0, 0, 1];
        let nx = snx[f][i] / sw[f][i], ny = sny[f][i] / sw[f][i];
        const q = Math.hypot(nx, ny); if (q > 1) { nx /= q; ny /= q; }
        return [nx, ny, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))];
      };
      const nf = n3(0), nc = sw[1][i] > 0 ? n3(1) : nf;
      let nx = nf[0] * (1 - COARSE) + nc[0] * COARSE, ny = nf[1] * (1 - COARSE) + nc[1] * COARSE;
      const nz = nf[2] * (1 - COARSE) + nc[2] * COARSE, nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl;
      // a hollow: the small lobes' face lies behind where the big lobes' face would be
      const hollow = sdf[i] > 0 && zb[1][i] > -1e8 ? Math.min(1, Math.max(0, (zb[1][i] - zb[0][i]) * 2.5 + 0.35)) : 0.35;
      ny -= (hollow - 0.35) * HOLLOW;
      const q = Math.hypot(nx, ny); if (q > 1) { nx /= q; ny /= q; }
      data[o] = Math.round((nx * 0.5 + 0.5) * 255);
      data[o + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[o + 2] = Math.round(Math.min(1, Math.max(0, a)) * 255);
      if (a > 0.02) { tx0 = Math.min(tx0, x); tx1 = Math.max(tx1, x); ty0 = Math.min(ty0, y); ty1 = Math.max(ty1, y); }
    }
    // trimmed to what is drawn, a texel spare
    const rx0 = Math.max(0, tx0 - 1), rx1 = Math.min(cw, tx1 + 2), ry0 = Math.max(0, ty0 - 1), ry1 = Math.min(ch, ty1 + 2);
    cells.push({ u0: (cx0 + rx0) / W, u1: (cx0 + rx1) / W, v0: (cy0 + ry0) / H, v1: (cy0 + ry1) / H, aspect: (rx1 - rx0) / (ry1 - ry0), kind: s.kind });
  }
  return { data, width: W, height: H, cells };
}

/** Halve an atlas: each texel the mean of four. */
export function halve(a: CloudAtlas): CloudAtlas {
  const W = a.width >> 1, H = a.height >> 1, data = new Uint8Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) {
    const o = (y * 2 * a.width + x * 2) * 3 + c;
    data[(y * W + x) * 3 + c] = Math.round((a.data[o] + a.data[o + 3] + a.data[o + a.width * 3] + a.data[o + a.width * 3 + 3]) / 4);
  }
  return { data, width: W, height: H, cells: a.cells };
}

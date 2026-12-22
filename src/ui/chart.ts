// The zone's chart: a drawn map, not a picture of the terrain. The heights become smooth inked
// outlines (contours kept as curves in metres), so it is sharp at every zoom; the land is stacked like
// cut paper, the sea is washed in rings, what nobody has charted is blank parchment with a torn edge.
// panels.ts lays names and pins over it; the minimap wears the same drawing (`chartPicture`).

import { CEIL, ISLES, MAELSTROM, THRONE } from '../world/layout';
import { hash2 } from '../world/noise';
import type { Realm } from './mapLogic';

/** One closed outline: x, y, x, y ... in grid cells. */
export type Loop = number[];

/**
 * The outlines of everything at or above `level` in an n by n sheet (marching squares), each closed, with
 * the high side always on the same hand. Past the sheet's edge counts as low, so no outline is left open.
 */
export function contours(A: ArrayLike<number>, n: number, level: number): Loop[] {
  const W = n + 2, at = (i: number, j: number) => (i < 0 || j < 0 || i >= n || j >= n ? level - 1 : A[j * n + i]);
  // a crossing on an edge between two grid points; edges are numbered so neighbours share theirs
  const hEdge = (i: number, j: number) => 2 * ((j + 1) * W + i + 1), vEdge = (i: number, j: number) => hEdge(i, j) + 1;
  const next = new Map<number, number>();
  for (let j = -1; j < n; j++) for (let i = -1; i < n; i++) {
    const v = [at(i, j) >= level, at(i + 1, j) >= level, at(i + 1, j + 1) >= level, at(i, j + 1) >= level];
    if (v[0] === v[1] && v[1] === v[2] && v[2] === v[3]) continue;
    const e = [hEdge(i, j), vEdge(i + 1, j), hEdge(i, j + 1), vEdge(i, j)];
    // each run of high corners: from the edge that enters it to the edge that leaves it
    for (let c = 0; c < 4; c++) {
      if (v[c] || !v[(c + 1) % 4]) continue;
      let k = (c + 1) % 4;
      while (v[(k + 1) % 4]) k = (k + 1) % 4;
      next.set(e[c], e[k]);
    }
  }
  const point = (id: number, out: Loop) => {
    const cell = id >> 1, i = (cell % W) - 1, j = Math.floor(cell / W) - 1, a = at(i, j), b = id & 1 ? at(i, j + 1) : at(i + 1, j);
    const t = Math.max(0.05, Math.min(0.95, (level - a) / (b - a)));
    if (id & 1) out.push(i, j + t); else out.push(i + t, j);
  };
  const loops: Loop[] = [];
  for (const start of [...next.keys()]) {
    if (!next.has(start)) continue;
    const loop: Loop = [];
    for (let id = start; next.has(id); ) { point(id, loop); const to = next.get(id)!; next.delete(id); id = to; }
    if (loop.length >= 6) loops.push(loop);
  }
  return loops;
}

/** The area an outline holds, in cells. */
export function loopArea(l: Loop): number {
  let s = 0;
  for (let i = 0; i < l.length; i += 2) { const j = (i + 2) % l.length; s += l[i] * l[j + 1] - l[j] * l[i + 1]; }
  return Math.abs(s) / 2;
}

/** A softened copy of a sheet (one 3 by 3 pass): a hand does not draw every facet. */
export function soften(A: ArrayLike<number>, n: number, lo = -Infinity): Float32Array {
  const out = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let s = 0, w = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const x = i + a, y = j + b;
      if (x < 0 || y < 0 || x >= n || y >= n) continue;
      const k = (a ? 1 : 2) * (b ? 1 : 2);
      s += Math.max(lo, A[y * n + x]) * k; w += k;
    }
    out[j * n + i] = s / w;
  }
  return out;
}

/** Outlines as one path in metres: through the midpoints, each corner a curve. */
function pathOf(loops: Loop[], origin: number, cell: number): Path2D {
  const p = new Path2D(), X = (v: number) => origin + v * cell;
  for (const l of loops) {
    const m = l.length / 2, g = (i: number): [number, number] => { const k = (((i % m) + m) % m) * 2; return [X(l[k]), X(l[k + 1])]; };
    const [ax, ay] = g(0), [bx, by] = g(1);
    p.moveTo((ax + bx) / 2, (ay + by) / 2);
    for (let i = 1; i <= m; i++) { const [cx, cy] = g(i), [dx, dy] = g(i + 1); p.quadraticCurveTo(cx, cy, (cx + dx) / 2, (cy + dy) / 2); }
    p.closePath();
  }
  return p;
}

export interface Ground { readonly n: number; readonly cell: number; readonly origin: number; readonly upper: Float32Array; readonly lower: Float32Array; upperAt(x: number, z: number): number; lowerAt(x: number, z: number): number }

interface Band { level: number; fill: string; ink?: number }
const INK = '#2b2347';
const PAPER = { up: '#dcc99c', deep: '#3a3263' };
/** the sheet each realm is drawn on, lowest first: `ink` is how dark its edge is drawn */
const BANDS: Record<Realm, { bg: string; bands: Band[] }> = {
  surface: {
    bg: '#2f7fb8',
    bands: [
      { level: -26, fill: '#3b93c6' }, { level: -10, fill: '#57b3d3' }, { level: -3.1, fill: '#93dcd3', ink: 0.25 },
      { level: 0.2, fill: '#f3e2ad', ink: 1 }, { level: 2.8, fill: '#b5d67a', ink: 0.35 }, { level: 9, fill: '#9cc869', ink: 0.3 },
      { level: 17, fill: '#84b55d', ink: 0.3 }, { level: 27, fill: '#6fa257', ink: 0.3 }, { level: 40, fill: '#c9ad85', ink: 0.45 },
      { level: 62, fill: '#d9c19b', ink: 0.35 }, { level: 90, fill: '#e6d3b3', ink: 0.35 }, { level: 130, fill: '#f1e4cb', ink: 0.35 },
    ],
  },
  sea: {
    bg: '#1d4f94',
    bands: [
      { level: -70, fill: '#25609f' }, { level: -45, fill: '#2f74ae', ink: 0.18 }, { level: -28, fill: '#3f8dbf', ink: 0.18 }, { level: -17, fill: '#54a7cd', ink: 0.18 },
      { level: -9, fill: '#74c2d6', ink: 0.18 }, { level: -3.1, fill: '#a5dfd6', ink: 0.3 }, { level: 0.2, fill: '#e6d8ae', ink: 1 },
    ],
  },
  deep: {
    bg: '#1b1740',
    bands: [
      { level: -230, fill: '#241f52' }, { level: -216, fill: '#2d2963', ink: 0.35 }, { level: -209, fill: '#373673', ink: 0.35 }, { level: -201, fill: '#434783', ink: 0.35 },
      { level: -191, fill: '#515c94', ink: 0.4 }, { level: -175, fill: '#6274a3', ink: 0.4 }, { level: -150, fill: '#768cb0', ink: 0.45 }, { level: -118, fill: '#8ba3bc', ink: 0.45 },
      { level: CEIL - 1, fill: '#151232', ink: 1 },
    ],
  },
};

/** where the roses of the winds are drawn on the blank paper: out on the open sea */
const ROSES: readonly (readonly [number, number])[] = [[150, 95], [-175, -75], [-120, 185]];

/** the fog's cells, as one torn sheet of blank paper */
export interface FogSheet { rev: number; n: number; half: number; cells: Uint8Array }

type Glyph = 'palm' | 'bush' | 'hut' | 'tower' | 'wreck' | 'skull' | 'smoke' | 'stones' | 'spiral' | 'cap';
interface Mark { x: number; z: number; g: Glyph; /** metres across */ s: number; /** the least px across worth drawing */ min?: number }

/** The landmarks a hand would draw, where the world has them. */
function landmarks(): Mark[] {
  const at = (id: keyof typeof ISLES, g: Glyph, s: number, dx = 0, dz = 0): Mark => ({ x: ISLES[id].x + dx, z: ISLES[id].z + dz, g, s, min: 0 });
  const out: Mark[] = [{ x: MAELSTROM.x, z: MAELSTROM.z, g: 'spiral', s: 62, min: 0 }, { x: THRONE.x, z: THRONE.z, g: 'stones', s: 30, min: 0 }];
  const has = (id: string): id is keyof typeof ISLES => id in ISLES;
  for (const [id, g, s, dx, dz] of [['lighthouse', 'tower', 20, 0, -26], ['wreck', 'wreck', 26, 0, 12], ['skull', 'skull', 17, 0, -2], ['ember', 'smoke', 34, 0, -8]] as const) if (has(id)) out.push(at(id, g, s, dx, dz));
  return out;
}

export class Chart {
  private readonly bands = new Map<Realm, { fill: string; ink: number; path: Path2D }[]>();
  private marks: Mark[] | null = null;
  private soft: { up: Float32Array; low: Float32Array } | null = null;
  private fogs = new Map<string, { rev: number; path: Path2D }>();
  constructor(private readonly T: Ground, private readonly huts: readonly { x: number; z: number; deep: boolean }[] = []) {}

  private bandsOf(realm: Realm): { fill: string; ink: number; path: Path2D }[] {
    const have = this.bands.get(realm);
    if (have) return have;
    const T = this.T, soft = (this.soft ??= { up: soften(T.upper, T.n, -60), low: soften(T.lower, T.n) });
    const A = realm === 'deep' ? soft.low : soft.up;
    const made = BANDS[realm].bands.map((b) => ({ fill: b.fill, ink: b.ink ?? 0, path: pathOf(contours(A, T.n, b.level).filter((l) => loopArea(l) > 1.5), T.origin, T.cell) }));
    this.bands.set(realm, made);
    return made;
  }

  /** trees over the green, one to a cell of 11 m where the land lies easy */
  private marksOf(): Mark[] {
    if (this.marks) return this.marks;
    const out: Mark[] = [], T = this.T, G = 11;
    for (let a = -250; a < 250; a += G) for (let b = -250; b < 250; b += G) {
      const i = Math.round(a / G), j = Math.round(b / G), x = a + hash2(i, j, 5) * G, z = b + hash2(i, j, 6) * G, h = T.upperAt(x, z), r = hash2(i, j, 7);
      if (h > 3.2 && h < 34 && r < 0.72 && Math.abs(T.upperAt(x + 2, z) - h) + Math.abs(T.upperAt(x, z + 2) - h) < 2.6 && !this.huts.some((p) => !p.deep && Math.hypot(p.x - x, p.z - z) < 11)) out.push({ x, z, g: h < 10 ? 'palm' : 'bush', s: 7, min: 9 });
      const l = T.lowerAt(x, z);
      if (l < -185 && r > 0.86) out.push({ x, z, g: 'cap', s: 8, min: 9 });
    }
    for (const p of this.huts) out.push({ x: p.x, z: p.z, g: 'hut', s: 11, min: 0 });
    return (this.marks = [...out, ...landmarks()].sort((p, q) => p.z - q.z));
  }

  private fogPath(realm: Realm, f: FogSheet): Path2D {
    const key = realm === 'deep' ? 'deep' : 'up', have = this.fogs.get(key);
    if (have && have.rev === f.rev) return have.path;
    // what is charted, softened to a coast of its own; the paper is everything else
    const cell = (2 * f.half) / f.n, path = pathOf(contours(soften(f.cells, f.n), f.n, 0.42), -f.half + cell / 2, cell);
    this.fogs.set(key, { rev: f.rev, path });
    return path;
  }

  /** Draw it: `k` px a metre, world (0, 0) at (ox, oy); `w` by `h` px. Without `fog` everything is charted. */
  draw(x: CanvasRenderingContext2D, realm: Realm, k: number, ox: number, oy: number, w: number, h: number, fog: FogSheet | null = null): void {
    const deep = realm === 'deep', px = 1 / k, inView = (m: Mark, r: number) => { const a = ox + m.x * k, b = oy + m.z * k; return a > -r && b > -r && a < w + r && b < h + r; };
    x.save();
    x.fillStyle = BANDS[realm].bg; x.fillRect(0, 0, w, h);
    x.translate(ox, oy); x.scale(k, k);
    x.lineJoin = 'round'; x.lineCap = 'round';
    if (!deep) this.waves(x, k, ox, oy, w, h);
    for (const b of this.bandsOf(realm)) {
      if (b.ink === 1 && !deep) {
        // rings of wash round every coast, wider the farther out
        for (const [wide, a] of [[13, 0.1], [8, 0.14], [3.6, 0.3]] as const) { x.strokeStyle = `rgba(255,255,255,${a})`; x.lineWidth = wide; x.stroke(b.path); }
      }
      // cut paper: each sheet throws a small shadow to the south-east on the one under it
      if (b.ink) { x.save(); x.translate(0.9, 1.1); x.fillStyle = `rgba(30,24,66,${b.ink === 1 ? 0.34 : 0.2})`; x.fill(b.path); x.restore(); }
      x.fillStyle = b.fill; x.fill(b.path);
      if (b.ink) { x.strokeStyle = INK; x.globalAlpha = b.ink === 1 ? 0.92 : b.ink * 0.7; x.lineWidth = Math.max(b.ink === 1 ? 1.7 * px : 0.8 * px, b.ink === 1 ? 0.55 : 0.18); x.stroke(b.path); x.globalAlpha = 1; }
    }
    for (const m of this.marksOf()) {
      const low = m.g === 'cap', size = Math.max(m.s * k, m.min === 0 ? 15 : 0);
      if (low !== deep && m.g !== 'hut') continue;
      if (m.g === 'hut' && this.huts.some((p) => p.x === m.x && p.z === m.z && p.deep !== deep)) continue;
      if (realm === 'sea' && m.g !== 'spiral' && m.g !== 'wreck') continue;
      if (size < (m.min ?? 0) || !inView(m, size)) continue;
      x.save(); x.translate(m.x, m.z); x.scale(size / 20 / k, size / 20 / k); GLYPH[m.g](x); x.restore();
    }
    if (fog) {
      const P = deep ? PAPER.deep : PAPER.up, path = this.fogPath(realm, fog), sheet = new Path2D();
      sheet.rect(-ox / k - 1, -oy / k - 1, w / k + 2, h / k + 2);
      sheet.addPath(path);
      // the paper's torn lip, then the paper
      x.strokeStyle = 'rgba(30,24,66,0.3)'; x.lineWidth = 5; x.stroke(path);
      x.fillStyle = P; x.fill(sheet, 'evenodd');
      x.save(); x.clip(sheet, 'evenodd'); this.paper(x, k, deep, ox, oy, w, h); x.restore();
      x.strokeStyle = deep ? '#6a5f9c' : '#f3e6c4'; x.lineWidth = Math.max(1.6 * px, 1.1); x.stroke(path);
      x.strokeStyle = deep ? 'rgba(200,190,255,0.35)' : 'rgba(92,62,34,0.5)'; x.lineWidth = Math.max(0.9 * px, 0.3); x.stroke(path);
    }
    x.restore();
  }

  /** The blank paper: a rose of the winds with its lines run out over it, and the marks of a much-folded sheet. */
  private paper(x: CanvasRenderingContext2D, k: number, deep: boolean, ox: number, oy: number, w: number, h: number): void {
    const line = deep ? 'rgba(200,190,255,' : 'rgba(92,62,34,';
    x.strokeStyle = line + '0.16)'; x.lineWidth = Math.max(0.9 / k, 0.2); x.beginPath();
    for (const [a, b] of ROSES) for (let i = 0; i < 16; i++) { const t = (i / 16) * 6.2832; x.moveTo(a, b); x.lineTo(a + Math.cos(t) * 700, b + Math.sin(t) * 700); }
    x.stroke();
    const G = 17, x0 = -ox / k, z0 = -oy / k; x.fillStyle = line + '0.1)'; x.beginPath();
    for (let i = Math.floor(x0 / G); i <= (x0 + w / k) / G; i++) for (let j = Math.floor(z0 / G); j <= (z0 + h / k) / G; j++) {
      const a = (i + hash2(i, j, 21)) * G, b = (j + hash2(i, j, 22)) * G, r = 0.3 + hash2(i, j, 23) ** 4 * 3.4;
      x.moveTo(a + r, b); x.ellipse(a, b, r, r * 0.7, hash2(i, j, 24) * 3, 0, 6.283);
    }
    x.fill();
    for (const [a, b] of ROSES) {
      x.save(); x.translate(a, b); x.strokeStyle = line + '0.5)'; x.lineWidth = 0.5; x.beginPath(); x.arc(0, 0, 11, 0, 6.283); x.moveTo(9.4, 0); x.arc(0, 0, 9.4, 0, 6.283); x.stroke();
      for (let i = 0; i < 8; i++) { const long = i % 2 ? 9 : 17; x.save(); x.rotate((i * Math.PI) / 4); x.beginPath(); x.moveTo(0, -long); x.lineTo(2.3, -2.3); x.lineTo(0, 0); x.closePath(); x.fillStyle = line + '0.62)'; x.fill(); x.beginPath(); x.moveTo(0, -long); x.lineTo(-2.3, -2.3); x.lineTo(0, 0); x.closePath(); x.fillStyle = line + '0.24)'; x.fill(); x.restore(); }
      x.restore();
    }
  }

  /** small strokes of the pen on the open sea, thinned as the chart shrinks */
  private waves(x: CanvasRenderingContext2D, k: number, ox: number, oy: number, w: number, h: number): void {
    const G = k < 1.6 ? 44 : k < 3.5 ? 26 : 16, s = Math.min(5, 9 / k), x0 = -ox / k, z0 = -oy / k;
    x.strokeStyle = 'rgba(255,255,255,0.2)'; x.lineWidth = Math.max(1.1 / k, 0.2); x.beginPath();
    for (let i = Math.floor(x0 / G); i <= (x0 + w / k) / G; i++) for (let j = Math.floor(z0 / G); j <= (z0 + h / k) / G; j++) {
      const a = (i + 0.2 + hash2(i, j, 11) * 0.6) * G, b = (j + 0.2 + hash2(i, j, 12) * 0.6) * G;
      x.moveTo(a - s, b); x.quadraticCurveTo(a - s / 2, b - s * 0.6, a, b); x.quadraticCurveTo(a + s / 2, b - s * 0.6, a + s, b);
    }
    x.stroke();
  }
}

/** The whole chart as a picture, `res` px a metre: what the minimap turns under the hero. */
export function chartPicture(chart: Chart, T: Ground, realm: Realm, res: number): HTMLCanvasElement {
  const c = document.createElement('canvas'), side = Math.round(T.n * T.cell * res);
  c.width = c.height = side;
  chart.draw(c.getContext('2d')!, realm, res, -T.origin * res, -T.origin * res, side, side);
  return c;
}

// ---- the pen's landmarks: each about 20 units across, standing on (0, 0) ------------------------

const both = (x: CanvasRenderingContext2D, fill: string, w = 1.5): void => { x.fillStyle = fill; x.fill(); x.strokeStyle = INK; x.lineWidth = w; x.stroke(); };
const poly = (x: CanvasRenderingContext2D, ...p: number[]): void => { x.beginPath(); for (let i = 0; i < p.length; i += 2) if (i) x.lineTo(p[i], p[i + 1]); else x.moveTo(p[i], p[i + 1]); x.closePath(); };
const GLYPH: Record<Glyph, (x: CanvasRenderingContext2D) => void> = {
  palm(x) {
    x.strokeStyle = INK; x.lineWidth = 3.4; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(1, -7, 3, -12); x.stroke();
    x.strokeStyle = '#a9764a'; x.lineWidth = 1.6; x.stroke();
    x.beginPath();
    for (const [a, b, c, d] of [[-3, -18, -7, -10], [0, -21, -3, -19], [8, -20, 12, -11], [10, -15, 13, -14]]) { x.moveTo(3, -12); x.quadraticCurveTo(a, b, c, d); x.quadraticCurveTo((a + 3) / 2, (b - 9) / 2, 3, -12); }
    both(x, '#4f9a4c', 1.3);
  },
  bush(x) { x.beginPath(); x.arc(-4, -4, 5, 0, 6.283); x.closePath(); x.moveTo(9, -4); x.arc(4, -4, 5, 0, 6.283); x.moveTo(6, -8); x.arc(0, -8, 6, 0, 6.283); x.strokeStyle = INK; x.lineWidth = 3; x.stroke(); x.fillStyle = '#4d8d4e'; x.fill(); },
  hut(x) { poly(x, -7, 0, -7, -8, 7, -8, 7, 0); both(x, '#f4e6c6'); poly(x, -10, -7, 0, -17, 10, -7); both(x, '#d8694a'); poly(x, -2, 0, -2, -5, 2, -5, 2, 0); x.fillStyle = INK; x.fill(); },
  tower(x) { poly(x, -5, 0, -3, -18, 3, -18, 5, 0); both(x, '#f7efdf'); poly(x, -4.4, -5, -3.9, -10, 3.9, -10, 4.4, -5); x.fillStyle = '#d8694a'; x.fill(); poly(x, -4, -18, -4, -23, 4, -23, 4, -18); both(x, '#ffd45a'); poly(x, -5, -23, 0, -28, 5, -23); both(x, '#d8694a'); },
  wreck(x) {
    x.save(); x.rotate(-0.22);
    poly(x, -11, -5, 11, -5, 7, 2, -8, 2); both(x, '#9a6b45');
    x.strokeStyle = INK; x.lineWidth = 1.8; x.beginPath(); x.moveTo(-4, -5); x.lineTo(-4, -17); x.moveTo(4, -5); x.lineTo(5, -13); x.stroke();
    poly(x, -4, -16, 3, -9, -4, -8); both(x, '#f1e6cf', 1.2); x.restore();
  },
  skull(x) { x.beginPath(); x.arc(0, -11, 8, 2.5, 0.64); x.lineTo(4, -2); x.lineTo(-4, -2); x.closePath(); both(x, '#f6eedb'); x.fillStyle = INK; x.beginPath(); x.arc(-3, -10.5, 2.1, 0, 6.283); x.moveTo(5.1, -10.5); x.arc(3, -10.5, 2.1, 0, 6.283); x.fill(); x.fillRect(-1.8, -4.4, 0.9, 2.6); x.fillRect(0.9, -4.4, 0.9, 2.6); },
  smoke(x) { x.beginPath(); x.ellipse(0, 0, 8, 4.4, 0, 0, 6.283); both(x, '#ff8a3c', 1.2); x.beginPath(); x.moveTo(0, -2); x.bezierCurveTo(-5, -7, 5, -9, 1, -15); x.bezierCurveTo(-1, -18, 4, -20, 6, -18); x.strokeStyle = 'rgba(43,35,71,0.75)'; x.lineWidth = 1.4; x.stroke(); },
  stones(x) { for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, cx = Math.cos(a) * 9, cy = Math.sin(a) * 7; poly(x, cx - 1.7, cy + 1, cx - 1.2, cy - 5, cx + 1.3, cy - 5.6, cx + 1.8, cy + 1); both(x, '#cfd6e6', 0.9); } },
  spiral(x) {
    x.strokeStyle = 'rgba(255,255,255,0.75)'; x.lineWidth = 1; x.beginPath();
    for (let a = 0; a < 3; a++) for (let t = 0; t <= 26; t++) { const r = 1.2 + t * 0.34, q = (a / 3) * 6.283 + t * 0.17; if (t) x.lineTo(Math.cos(q) * r, Math.sin(q) * r); else x.moveTo(Math.cos(q) * r, Math.sin(q) * r); }
    x.stroke(); x.beginPath(); x.arc(0, 0, 1.6, 0, 6.283); x.fillStyle = '#173a78'; x.fill();
  },
  cap(x) { poly(x, -1.6, 0, -1.2, -8, 1.2, -8, 1.6, 0); both(x, '#d9d2f2', 1); x.beginPath(); x.moveTo(-8, -7); x.quadraticCurveTo(0, -19, 8, -7); x.closePath(); both(x, '#5fd0c8', 1.3); },
};

/** A tide bell on the map: what can be rung, and where. */
export function drawBell(x: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  x.save(); x.translate(cx, cy); x.scale(r / 8, r / 8); x.lineJoin = 'round';
  x.beginPath(); x.moveTo(-8, 5); x.quadraticCurveTo(-5, 3, -5, -2); x.quadraticCurveTo(-5, -8, 0, -8); x.quadraticCurveTo(5, -8, 5, -2); x.quadraticCurveTo(5, 3, 8, 5); x.closePath();
  x.strokeStyle = '#141a36'; x.lineWidth = 3.4; x.stroke(); x.fillStyle = '#ffd45a'; x.fill();
  x.beginPath(); x.arc(0, 7, 2.2, 0, 6.283); x.stroke(); x.fill(); x.restore();
}

/** X marks something worth finding. */
export function drawCross(x: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - r, cy - r); x.lineTo(cx + r, cy + r); x.moveTo(cx + r, cy - r); x.lineTo(cx - r, cy + r);
  x.strokeStyle = '#f7efdf'; x.lineWidth = r * 1.05; x.stroke(); x.strokeStyle = '#c8322b'; x.lineWidth = r * 0.55; x.stroke();
}

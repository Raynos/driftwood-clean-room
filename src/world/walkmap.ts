// The one walk map: where feet can go, baked from the world's real colliders (docs/v3/LANES.md, ground 1).
//
// Two sheets of half-metre cells, the islands and the Dry Deep's floor. A cell holds every floor a body can
// stand on there (the sand, the deck over it, the lookout over that); two neighbouring floors join when the
// step between them is one the feet climb. Nothing is written by hand and nothing is shipped: it is baked in the
// game from the solids that were placed, so it cannot fall out of date with them.
//
// Land with nothing built on it is read from the height map (cheap); a cell under or beside a solid is asked of
// the physics, floor by floor. bake(ms) does a slice at a time; nothing is answered until it is done.
//
//   const map = new WalkMap(terrain, physics.walkProbe());
//   map.path(from, to)   -> { pts, cost, len } | null      the way round, pulled tight
//   map.joined(from, to) -> on one piece of ground (after done)
import { CEIL, HALF, TIDE_HIGH } from './layout';
import { inTrenchMassif, type Terrain } from './terrain';

export interface P3 { x: number; y: number; z: number }
/** What the map asks of the solids (game/physics.ts walkProbe). */
export interface WalkProbe {
  /** calls back with the ground box of every static solid: x0, z0, x1, z1, and its foot and top */
  footprints(box: (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number) => void): void;
  /** the tops of built things at (x, z) between y0 and y1 that feet can stand on, highest first */
  floors(x: number, z: number, y0: number, y1: number, out: number[]): number[];
  /** a body standing with its feet at y touches nothing from the knee up */
  stands(x: number, y: number, z: number): boolean;
}
export interface WalkPath { pts: P3[]; /** metres, a steep or a penalised metre counted STEEP times */ cost: number; len: number }

export const CELL = 0.5;
const N = Math.round((2 * HALF) / CELL) + 1, CELLS = N * N;
/** a step the feet climb (physics.ts STEP_UP) */
const STEP = 0.5;
/** land steeper than this (rise over run) is climbed only where nothing gentler goes; steeper than MAX never */
const EASY = Math.tan((38 * Math.PI) / 180), MAX = Math.tan((46 * Math.PI) / 180);
export const STEEP = 4;
/** the deepest water (at high tide) feet wade */
const WADE = 1.1;
const TILE = 16, TILES = Math.ceil(N / TILE);
const BUILT = 2, MORE = 4, WAY = 8, EDGE = 16, BY = 32;
/** a metre beside something in the way counts this many, and one a step further off: a walk keeps a stride off walls and banks where there is room (feet cut corners) */
const EDGE_COST = 2, BY_COST = 1.35;
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];

/** one sheet: the islands (0) or the Deep's floor (1) */
class Sheet {
  /** the height of floor `id`: the first floor of cell c is floor c; the others follow from CELLS on. NaN: none */
  y = new Float32Array(CELLS + 4096).fill(NaN);
  /** the cell of an extra floor */
  cell: number[] = [];
  readonly flag = new Uint8Array(CELLS);
  readonly more = new Map<number, number[]>();
  /** the foot and top of the solids over a cell (let go once baked) */
  lo = new Float32Array(CELLS).fill(Infinity);
  hi = new Float32Array(CELLS).fill(-Infinity);
  add(c: number, y: number): void {
    const id = CELLS + this.cell.length;
    if (id >= this.y.length) { const n = new Float32Array(this.y.length + 16384).fill(NaN); n.set(this.y); this.y = n; }
    this.y[id] = y; this.cell.push(c);
    let l = this.more.get(c);
    if (!l) { this.more.set(c, (l = [])); this.flag[c] |= MORE; }
    l.push(id);
  }
  cellOf(id: number): number { return id < CELLS ? id : this.cell[id - CELLS]; }
  get size(): number { return CELLS + this.cell.length; }
}

export class WalkMap {
  private readonly sheets = [new Sheet(), new Sheet()] as const;
  private next = 0;
  /** every tile is baked and the pieces of ground are numbered */
  done = false;
  /** how many cells were asked of the physics, for the tests */
  probed = 0;
  private readonly tmp: number[] = [];

  constructor(private readonly T: Terrain, private readonly probe: WalkProbe) {
    // the cells a solid stands on or by, and how high its tile's solids reach
    probe.footprints((x0, z0, x1, z1, y0, y1) => {
      for (const deep of [0, 1]) {
        if (deep ? y0 >= CEIL : y1 < CEIL) continue;
        const S = this.sheets[deep];
        const i0 = Math.max(0, Math.floor((x0 - 0.5 + HALF) / CELL)), i1 = Math.min(N - 1, Math.ceil((x1 + 0.5 + HALF) / CELL));
        const j0 = Math.max(0, Math.floor((z0 - 0.5 + HALF) / CELL)), j1 = Math.min(N - 1, Math.ceil((z1 + 0.5 + HALF) / CELL));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const c = j * N + i;
          S.flag[c] |= BUILT;
          if (y1 > S.hi[c]) S.hi[c] = y1;
          if (y0 < S.lo[c]) S.lo[c] = y0;
        }
      }
    });
  }

  // ---------------------------------------------------------------- baking
  /** Bake for about `ms`; true when all of it is done. */
  bake(ms: number): boolean {
    const end = performance.now() + ms, all = TILES * TILES * 2;
    while (this.next < all) {
      this.tile(this.sheets[this.next < all / 2 ? 0 : 1], this.next % (all / 2));
      this.next++;
      if (performance.now() > end) return false;
    }
    if (!this.done) { for (const S of this.sheets) { this.edges(S); this.number(S); S.lo = S.hi = new Float32Array(0); } this.done = true; }
    return true;
  }
  bakeAll(): this { this.bake(Infinity); return this; }

  private tile(S: Sheet, t: number): void {
    const deep = S === this.sheets[1], i0 = (t % TILES) * TILE, j0 = Math.floor(t / TILES) * TILE;
    for (let j = j0; j < Math.min(N, j0 + TILE); j++) for (let i = i0; i < Math.min(N, i0 + TILE); i++) this.bakeCell(S, deep, i, j);
  }
  private bakeCell(S: Sheet, deep: boolean, i: number, j: number): void {
    const c = j * N + i, x = -HALF + i * CELL, z = -HALF + j * CELL;
    const at = deep ? (X: number, Z: number) => this.T.lowerAt(X, Z) : (X: number, Z: number) => this.T.upperAt(X, Z);
    const land = at(x, z);
    let dry = land > -Infinity && (deep ? land < CEIL - 3 : land >= TIDE_HIGH - WADE);
    // the facet underfoot: on one steeper than MAX the feet slide, whichever way they face
    if (dry) { const e = 0.12, gx = (at(x + e, z) - at(x - e, z)) / (2 * e), gz = (at(x, z + e) - at(x, z - e)) / (2 * e); if (!(gx * gx + gz * gz <= MAX * MAX)) dry = false; }
    if (deep && inTrenchMassif(x, z)) return; // (the Trench's floor is under the sea)
    if (!(S.flag[c] & BUILT)) { if (dry) S.y[c] = land; return; }
    const lo = S.lo[c], hi = S.hi[c];
    // all of it under a step's height, or over the head, or in the ground: only the land is there
    if (dry && (hi < land + 0.05 || lo > land + 40)) { S.y[c] = land; return; }
    this.probed++;
    let first = true;
    const put = (y: number) => { if (first) { S.y[c] = y; first = false; } else S.add(c, y); };
    if (dry && (hi < land + 0.5 || lo > land + 1.8 || this.probe.stands(x, land, z))) put(land);
    if (land > -Infinity && hi < land + 0.05) return;
    const f = this.probe.floors(x, z, Math.max(lo - 0.1, land > -Infinity ? land + 0.02 : -Infinity), hi + 0.1, this.tmp);
    for (const y of f) if ((deep ? y < CEIL - 1 : y >= TIDE_HIGH - WADE) && !(dry && y - land < 0.05) && this.probe.stands(x, y, z)) put(y);
  }

  // ---------------------------------------------------------------- the ground
  private readonly sheetOf = (y: number): Sheet => this.sheets[y < CEIL ? 1 : 0];

  /** Every floor beside `id` that feet get to from it, with the metres it costs. */
  private near(S: Sheet, id: number, visit: (q: number, cost: number) => void): void {
    const c = S.cellOf(id), i = c % N, j = (c - i) / N, y = S.y[id];
    let side = 0;
    for (let k = 0; k < 8; k++) {
      // a corner is cut only where both cells beside it can be stood in
      if (k >= 4 && (!(side & (DX[k] > 0 ? 1 : 2)) || !(side & (DZ[k] > 0 ? 4 : 8)))) continue;
      const ii = i + DX[k], jj = j + DZ[k];
      if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue;
      const n = jj * N + ii, d = k < 4 ? CELL : CELL * Math.SQRT2;
      const fl = S.flag[n];
      // a stair's tread or a sill is a step; bare land is a slope
      const built = ((fl | S.flag[c]) & BUILT) !== 0;
      const go = (q: number): void => {
        const up = Math.abs(S.y[q] - y);
        if (!(up <= (built ? Math.max(STEP, MAX * d) : MAX * d))) return;
        if (k < 4) side |= 1 << k;
        const steep = up > EASY * d && !built;
        visit(q, Math.hypot(d, up) * (steep || fl & WAY ? STEEP : fl & EDGE ? EDGE_COST : fl & BY ? BY_COST : 1));
      };
      go(n);
      if (fl & MORE) for (const q of S.more.get(n)!) go(q);
    }
  }

  /** The floor a point stands on: the nearest within `r` m across and 1.6 m of its height (-1: none). */
  private floorAt(S: Sheet, p: P3, r: number): number {
    const ci = Math.round((p.x + HALF) / CELL), cj = Math.round((p.z + HALF) / CELL), R = Math.ceil(r / CELL);
    let best = -1, bd = Infinity;
    for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) {
      const i = ci + di, j = cj + dj, d = Math.hypot(di, dj) * CELL;
      if (i < 0 || j < 0 || i >= N || j >= N || d > r) continue;
      const c = j * N + i;
      const look = (q: number): void => { const h = Math.abs(S.y[q] - p.y), w = d + h * 1.5; if (h < 1.6 && w < bd) { bd = w; best = q; } };
      look(c);
      if (S.flag[c] & MORE) for (const q of S.more.get(c)!) look(q);
    }
    return best;
  }
  /** the height of the floor at p, or null when nobody can stand within `r` m of it */
  stand(p: P3, r = 0.6): number | null { const S = this.sheetOf(p.y), f = this.floorAt(S, p, r); return f < 0 ? null : S.y[f]; }

  /** Flag the cells a floor of which has something in the way beside it: a wall, a drop, a bank, the water. */
  private edges(S: Sheet): void {
    for (let k = 0; k < S.size; k++) {
      if (!(S.y[k] === S.y[k])) continue;
      let n = 0;
      this.near(S, k, () => { n++; });
      if (n < 8) S.flag[S.cellOf(k)] |= EDGE;
    }
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
      const c = j * N + i;
      if (!(S.flag[c] & EDGE)) for (let k = 0; k < 8; k++) if (S.flag[c + DZ[k] * N + DX[k]] & EDGE) { S.flag[c] |= BY; break; }
    }
  }

  // ---------------------------------------------------------------- the pieces of ground
  private piece: Int32Array[] = [];
  private sizes: number[][] = [];
  private number(S: Sheet): void {
    const lab = new Int32Array(S.size).fill(-1), sizes: number[] = [], st: number[] = [];
    for (let k = 0; k < S.size; k++) {
      if (lab[k] >= 0 || !(S.y[k] === S.y[k])) continue;
      const n = sizes.length;
      let cnt = 0;
      lab[k] = n; st.push(k);
      while (st.length) { const u = st.pop()!; cnt++; this.near(S, u, (q) => { if (lab[q] < 0) { lab[q] = n; st.push(q); } }); }
      sizes.push(cnt);
    }
    this.piece.push(lab); this.sizes.push(sizes);
  }
  /** which piece of ground p stands on (-1: none within 2.5 m), and how many square metres it is */
  pieceOf(p: P3): { id: number; area: number } {
    if (!this.done) throw new Error('the walk map is not baked yet');
    const s = p.y < CEIL ? 1 : 0, S = this.sheets[s], f = this.floorAt(S, p, 2.5);
    if (f < 0) return { id: -1, area: 0 };
    const id = this.piece[s][f];
    return { id: id * 2 + s, area: this.sizes[s][id] * CELL * CELL };
  }
  joined(a: P3, b: P3): boolean { const p = this.pieceOf(a).id; return p >= 0 && p === this.pieceOf(b).id; }

  /** Mark the ground of a way with a name of its own (a stair, a trail): a plain walk goes by it only at STEEP a metre. */
  mark(pts: readonly P3[], half: number): void {
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z), S = this.sheetOf(a.y);
      for (let d = 0; d <= L; d += CELL / 2) for (let w = -half; w <= half; w += CELL / 2) {
        const t = L ? d / L : 0, nx = L ? (b.z - a.z) / L : 0, nz = L ? -(b.x - a.x) / L : 0;
        const ii = Math.round((a.x + (b.x - a.x) * t + nx * w + HALF) / CELL), jj = Math.round((a.z + (b.z - a.z) * t + nz * w + HALF) / CELL);
        if (ii >= 0 && jj >= 0 && ii < N && jj < N) S.flag[jj * N + ii] |= WAY;
      }
    }
  }

  // ---------------------------------------------------------------- the way
  private cost = new Float32Array(0); private from = new Int32Array(0); private seen = new Uint16Array(0); private shut = new Uint16Array(0);
  private run = 0;
  /** floors looked at by the last path(), for the tests */
  looked = 0;

  /** The cheapest way on foot from a to b that costs no more than `max` metres, pulled tight; null: none. */
  path(a: P3, b: P3, max = 400): WalkPath | null {
    const S = this.sheetOf(a.y);
    this.looked = 0;
    if (!this.done || S !== this.sheetOf(b.y)) return null;
    const s0 = this.floorAt(S, a, 2.5), s1 = this.floorAt(S, b, 2.5);
    if (s0 < 0 || s1 < 0) return null;
    const l = this.piece[S === this.sheets[1] ? 1 : 0];
    if (l[s0] !== l[s1]) return null;
    if (this.cost.length < S.size + 4096) {
      const n = Math.max(this.sheets[0].size, this.sheets[1].size) + 32768;
      this.cost = new Float32Array(n); this.from = new Int32Array(n); this.seen = new Uint16Array(n); this.shut = new Uint16Array(n); this.run = 0;
    }
    if (++this.run > 65000) { this.seen.fill(0); this.shut.fill(0); this.run = 1; }
    const { cost, from, seen, shut, run } = this;
    const c1 = S.cellOf(s1), ti = c1 % N, tj = (c1 - ti) / N;
    const left = (id: number): number => { const c = S.cellOf(id), i = c % N; return Math.hypot(i - ti, (c - i) / N - tj) * CELL; };
    // a binary heap of floors by cost + what is left
    const hk: number[] = [], hf: number[] = [];
    const push = (k: number, f: number): void => { let i = hk.length; hk.push(k); hf.push(f); while (i > 0) { const p = (i - 1) >> 1; if (hf[p] <= f) break; hk[i] = hk[p]; hf[i] = hf[p]; i = p; } hk[i] = k; hf[i] = f; };
    const pop = (): number => {
      const top = hk[0], k = hk.pop()!, f = hf.pop()!, n = hk.length;
      if (n) { let i = 0; for (;;) { let m = 2 * i + 1; if (m >= n) break; if (m + 1 < n && hf[m + 1] < hf[m]) m++; if (hf[m] >= f) break; hk[i] = hk[m]; hf[i] = hf[m]; i = m; } hk[i] = k; hf[i] = f; }
      return top;
    };
    cost[s0] = 0; from[s0] = -1; seen[s0] = run; push(s0, left(s0));
    while (hk.length) {
      const u = pop();
      if (shut[u] === run) continue;
      shut[u] = run; this.looked++;
      if (u === s1) break;
      this.near(S, u, (q, w) => {
        const c = cost[u] + w;
        if (shut[q] === run || (seen[q] === run && cost[q] <= c)) return;
        const f = c + left(q);
        if (f > max) return;
        cost[q] = c; from[q] = u; seen[q] = run; push(q, f);
      });
    }
    if (shut[s1] !== run) return null;
    const ids: number[] = [];
    for (let k = s1; k >= 0; k = from[k]) ids.push(k);
    ids.reverse();
    const at = (id: number): P3 => { const c = S.cellOf(id), i = c % N; return { x: -HALF + i * CELL, y: S.y[id], z: -HALF + ((c - i) / N) * CELL }; };
    // pulled tight: from each turn on to the farthest floor of the way a straight line walks to (halving, then stepping)
    const out: P3[] = [{ x: a.x, y: a.y, z: a.z }];
    let i = 0;
    while (i < ids.length - 1) {
      let ok = i + 1, j = Math.min(ids.length - 1, i + 2), hop = 2;
      while (j > ok && this.straight(S, ids[i], ids[j])) { ok = j; hop *= 2; j = Math.min(ids.length - 1, i + hop); }
      let lo = ok, hi = j;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.straight(S, ids[i], ids[m])) lo = m; else hi = m; }
      i = lo;
      if (i < ids.length - 1) out.push(at(ids[i]));
    }
    // (a goal nobody can stand on, a chest in a rock's lee, is walked up to)
    const e = at(s1);
    out.push(Math.hypot(e.x - b.x, e.z - b.z) <= CELL * 0.75 ? { x: b.x, y: b.y, z: b.z } : e);
    this.widen(S, out);
    let len = 0;
    for (let k = 1; k < out.length; k++) len += Math.hypot(out[k].x - out[k - 1].x, out[k].y - out[k - 1].y, out[k].z - out[k - 1].z);
    return { pts: out, cost: cost[s1], len };
  }

  /** Move each turn out from the corner it goes round, up to 0.8 m, over open ground: feet that make for the next turn early cut the corner. */
  private widen(S: Sheet, pts: P3[]): void {
    for (let i = 1; i + 1 < pts.length; i++) {
      const p = pts[i], a = pts[i - 1], b = pts[i + 1], la = Math.hypot(a.x - p.x, a.z - p.z) || 1, lb = Math.hypot(b.x - p.x, b.z - p.z) || 1;
      const ox = -((a.x - p.x) / la + (b.x - p.x) / lb), oz = -((a.z - p.z) / la + (b.z - p.z) / lb), l = Math.hypot(ox, oz);
      if (l < 0.25) continue; // (hardly a turn)
      for (let d = CELL / 2; d <= 0.8; d += CELL / 2) {
        const x = pts[i].x + (ox / l) * (CELL / 2), z = pts[i].z + (oz / l) * (CELL / 2), c = Math.round((z + HALF) / CELL) * N + Math.round((x + HALF) / CELL);
        if (S.flag[c] & (EDGE | MORE) || !(Math.abs(S.y[c] - pts[i].y) < 0.4)) break;
        pts[i] = { x, y: S.y[c], z };
      }
    }
  }

  /** A straight walk from floor u to floor v, that costs no more than the cells of the way between them do. */
  private straight(S: Sheet, u: number, v: number): boolean {
    const cu = S.cellOf(u), cv = S.cellOf(v), i0 = cu % N, j0 = (cu - i0) / N, i1 = cv % N, j1 = (cv - i1) / N;
    const n = Math.max(Math.abs(i1 - i0), Math.abs(j1 - j0));
    if (n <= 1) return true;
    let at = u, sum = 0;
    const most = (this.cost[v] - this.cost[u]) * 1.01 + 0.02;
    for (let k = 1; k <= n; k++) {
      const x = i0 + ((i1 - i0) * k) / n, z = j0 + ((j1 - j0) * k) / n;
      const goal = Math.round(z) * N + Math.round(x);
      let hit = -1, side = -1, w0 = 0, w1 = 0;
      // the cell on the line, and the one the line leans on beside it
      const lean = Math.abs(x - Math.round(x)) > 0.25 ? Math.round(z) * N + Math.round(x) + Math.sign(x - Math.round(x)) : Math.abs(z - Math.round(z)) > 0.25 ? (Math.round(z) + Math.sign(z - Math.round(z))) * N + Math.round(x) : goal;
      const c = S.cellOf(at);
      this.near(S, at, (q, w) => { const cq = S.cellOf(q); if (cq === goal) { hit = q; w0 = w; } if (cq === lean) { side = q; w1 = w; } });
      if (hit < 0 || (lean !== goal && lean !== c && side < 0)) return false;
      // (a line leaning on a dearer cell pays for it)
      sum += side >= 0 ? Math.max(w0, Math.min(w1, w0 * EDGE_COST)) : w0;
      if (sum > most) return false;
      at = hit;
    }
    return at === v;
  }
}

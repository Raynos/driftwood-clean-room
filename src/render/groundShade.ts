// Shade baked into the ground (bible §2.4, contact). GTAO fails on this renderer (WebGL, hand-written
// shaders: render/contact.ts), so the dark crease where a thing meets the ground is baked once at load
// into one top-down map and read per fragment by the terrain's paint (terrainMesh.ts GROUND_PAINT).
// No draws, no programs, no lights. Renderer-free: the bake is plain arrays.
//
// Three things go into it:
//  - the land's own hollows: a cliff's foot, a gully, the inside of a step, from the height grid;
//  - the feet of what the scatter set down (scatter.ts `shade`): trunks, rocks, bushes, and the soft
//    pool under a crown;
//  - the feet of what was built (the sites' meshes): walls, posts, barrels, hulls, where they stand
//    on the ground.
//
// One texture holds both worlds side by side, as the lamp map does: the left half is the surface, the
// right half the Dry Deep. One byte a texel: 255 open ground, lower where it is shaded.

import * as THREE from 'three';
import { CEIL, EXTENT } from '../world/layout';
import type { Terrain } from '../world/terrain';

/** texels across one layer, and the metres it covers (the baked terrain, edge to edge): 0.55 m a texel */
export const SHADE_N = 1024;
export const SHADE_SPAN = EXTENT * 2;
/** how far, in metres, the crease at a tall thing's foot reaches (a low thing's: 0.7) */
const REACH_MAX = 2.0;
/** the darkest a texel goes: the share of its light a crease keeps */
export const SHADE_FLOOR = 0.3;

export interface ShadeSpot { x: number; z: number; r: number; k: number; layer: 'upper' | 'lower' }
export interface ShadeSite { mesh: THREE.Mesh; layer: 'upper' | 'lower' }

const white = (): THREE.DataTexture => {
  const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
  t.needsUpdate = true;
  return t;
};
/** The terrain material's uniform: open ground until the bake lands (and in tests, which never bake). */
export const SHADE_U = { uShadeMap: { value: white() as THREE.Texture } };
/** how long the last bake took, in milliseconds (main.ts stats, tools/look) */
export let shadeBakeMs = 0;

export const SHADE_PARS = /* glsl */ `uniform sampler2D uShadeMap;`;
/** GLSL, inside GROUND_PAINT after the ground's colour is chosen: `gpNw` is the world normal. Shade is the sky's
 *  colour (docs/LOOK.md "Shading"), so a crease goes darker and bluer, not grey. Not on what faces down (roots). */
export const SHADE_FRAG = /* glsl */ `
    {
      float gsDeep = step(vWPos.y, ${(CEIL - 0.5).toFixed(1)});
      vec2 gsUv = clamp((vWPos.xz + ${(SHADE_SPAN / 2).toFixed(1)}) / ${SHADE_SPAN.toFixed(1)}, 0.001, 0.999);
      float gs = texture2D(uShadeMap, vec2((gsUv.x + gsDeep) * 0.5, gsUv.y)).r;
      gs = mix(1.0, gs, smoothstep(-0.2, 0.3, gpNw.y));
      // squared: lit sand and the Deep's bright floor sit high on the grade's shoulder, where a plain multiply hardly shows
      diffuseColor.rgb *= mix(vec3(0.12, 0.14, 0.26), vec3(1.0), gs * gs);
    }`;

const sstep = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * The land's hollows at grid resolution: how far the ground round a vertex stands above the plane the
 * vertex lies in, looked for 2, 4 and 8 m out in eight directions. A plain hillside is in its own plane and
 * takes none; a cliff's foot, a gully and the inside of a terrace do. `reach` is how many of the three
 * distances are read (the Dry Deep reads two: contact only, its open floor is the caustic net's).
 */
function hollows(grid: Float32Array, n: number, cell: number, floor: number, reach: number, gain: number): Float32Array {
  const H = (i: number, j: number) => Math.max(grid[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))], floor);
  const raw = new Float32Array(n * n);
  const DX = [1, 1, 0, -1, -1, -1, 0, 1], DZ = [0, 1, 1, 1, 0, -1, -1, -1];
  const STEP = [1, 2, 4], FALL = [1, 0.8, 0.55];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const h = H(i, j);
    if (h <= floor) continue;
    const gx = (H(i + 1, j) - H(i - 1, j)) / (2 * cell), gz = (H(i, j + 1) - H(i, j - 1)) / (2 * cell);
    let sum = 0;
    for (let d = 0; d < 8; d++) {
      const len = cell * Math.hypot(DX[d], DZ[d]);
      let best = 0;
      for (let s = 0; s < reach; s++) {
        const k = STEP[s], dist = len * k;
        // the rise over the vertex's own plane, as the sine of the angle it hides of the sky
        const t = (H(i + DX[d] * k, j + DZ[d] * k) - h - (gx * DX[d] + gz * DZ[d]) * cell * k) / dist - 0.12;
        if (t > 0) best = Math.max(best, (t / Math.sqrt(1 + t * t)) * FALL[s]);
      }
      sum += best;
    }
    raw[j * n + i] = Math.min(0.62, (sum / 8) * gain);
  }
  // one soft pass, so a crease is a band and not a row of grid cells
  const out = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let s = raw[j * n + i] * 4, w = 4;
    for (let d = 0; d < 8; d++) { const ii = i + DX[d], jj = j + DZ[d]; if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue; const k = d % 2 ? 1 : 2; s += raw[jj * n + ii] * k; w += k; }
    out[j * n + i] = s / w;
  }
  return out;
}

/**
 * Bake both layers. `ground` gives each layer's floor. Returns one byte a texel, 2N x N (surface | Deep).
 * Pure: no three objects are made here (tests read the bytes).
 */
export function bakeGroundShadeData(T: Terrain, spots: readonly ShadeSpot[], sites: readonly { position: ArrayLike<number>; index: ArrayLike<number> | null; layer: 'upper' | 'lower' }[], N = SHADE_N): Uint8Array {
  const W = N * 2, m = SHADE_SPAN / N, half = SHADE_SPAN / 2;
  const out = new Uint8Array(W * N);
  const n = T.n, cell = T.cell;
  // one set of fields serves both layers; tiles of 32 texels say where anything was built
  const dist = new Float32Array(N * N), rise = new Float32Array(N * N), spot = new Float32Array(N * N), top = new Float32Array(N * N);
  const TILE = 5, TN = N >> TILE, busy = new Uint8Array(TN * TN);
  const colI = new Int32Array(N), colT = new Float32Array(N);
  for (let i = 0; i < N; i++) { const fi = (i * (n - 1)) / (N - 1); colI[i] = Math.min(n - 2, Math.floor(fi)); colT[i] = fi - colI[i]; }
  for (const layer of ['upper', 'lower'] as const) {
    const deep = layer === 'lower', ox = deep ? N : 0;
    const groundAt = deep ? (x: number, z: number) => T.lowerAt(x, z) : (x: number, z: number) => Math.max(T.upperRawAt(x, z), CEIL);
    const hol = hollows(deep ? T.lower : T.upper, n, cell, deep ? -1e9 : CEIL, deep ? 2 : 3, deep ? 1.0 : 1.4);
    // ---- what was built: every face that stands up from the ground marks the ground under it, and the mark
    // spreads a stride or two out as the distance to the nearest foot (so a post and a wall crease alike)
    dist.fill(1e9); rise.fill(0); spot.fill(0); busy.fill(0); top.fill(0);
    const feet: number[] = [];
    for (const s of sites) {
      if (s.layer !== layer) continue;
      const P = s.position, I = s.index, tris = (I ? I.length : P.length / 3) / 3;
      for (let t = 0; t < tris; t++) {
        const a = (I ? I[t * 3] : t * 3) * 3, b = (I ? I[t * 3 + 1] : t * 3 + 1) * 3, c = (I ? I[t * 3 + 2] : t * 3 + 2) * 3;
        const g = groundAt((P[a] + P[b] + P[c]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3);
        if (Math.min(P[a + 1], P[b + 1], P[c + 1]) > g + 40) continue;
        // the three edges, walked a half texel at a time: where an edge runs by the ground it is a foot, and all
        // along it says how high the built thing stands over that texel
        for (let e = 0; e < 3; e++) {
          const p = e === 0 ? a : e === 1 ? b : c, q = e === 0 ? b : e === 1 ? c : a;
          const dx = P[q] - P[p], dy = P[q + 1] - P[p + 1], dz = P[q + 2] - P[p + 2], steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (m * 0.5)));
          if (steps > 800) continue; // a face wider than 200 m is no prop
          for (let k = 0; k <= steps; k++) {
            const f = k / steps, h = P[p + 1] + dy * f - g;
            if (h > 40) continue;
            const i = Math.floor((P[p] + dx * f + half) / m), j = Math.floor((P[p + 2] + dz * f + half) / m);
            if (i < 0 || j < 0 || i >= N || j >= N) continue;
            const o = j * N + i;
            if (h > top[o]) top[o] = h;
            if (h < 0.6 && h > -1.5 && dist[o] !== 0) { dist[o] = 0; feet.push(o); }
          }
        }
      }
    }
    // a foot is as tall as what stands over it and a stride round it; what nothing stands over (a path's slab, a
    // floor laid on the ground) is no foot
    const RT = Math.max(1, Math.round(1.1 / m));
    for (const o of feet) {
      const i = o % N, j = (o - i) / N;
      let h = 0, mass = 0;
      for (let b = Math.max(0, j - RT); b <= Math.min(N - 1, j + RT); b++) for (let a = Math.max(0, i - RT); a <= Math.min(N - 1, i + RT); a++) {
        if (top[b * N + a] > h) h = top[b * N + a];
        if (dist[b * N + a] === 0) mass++;
      }
      if (h < 0.45) { dist[o] = 1e9; continue; }
      // how much stands here: tall and broad (a pillar, a wall, a hull) creases wide and dark; a post, a rack's leg
      // or a crate only at its own foot
      rise[o] = sstep(0.45, 4, h) * sstep(1.5, (2 * RT + 1) * 1.6, mass);
      // the crease reaches less than one tile: this tile and the eight round it are swept
      const ti = i >> TILE, tj = j >> TILE;
      for (let b = Math.max(0, tj - 1); b <= Math.min(TN - 1, tj + 1); b++) for (let a = Math.max(0, ti - 1); a <= Math.min(TN - 1, ti + 1); a++) busy[b * TN + a] = 1;
    }
    // two sweeps carry the distance (in texels) and the height of the nearest foot, over the tiles that hold marks
    const TS = 1 << TILE;
    for (let j = 1; j < N - 1; j++) {
      const row = (j >> TILE) * TN;
      for (let t = 0; t < TN; t++) {
        if (!busy[row + t]) continue;
        for (let i = Math.max(1, t * TS), i1 = Math.min(N - 2, t * TS + TS - 1); i <= i1; i++) {
          const o = j * N + i;
          let d = dist[o], f = -1, c = dist[o - 1] + 1;
          if (c < d) { d = c; f = o - 1; }
          c = dist[o - N] + 1; if (c < d) { d = c; f = o - N; }
          c = dist[o - N - 1] + 1.414; if (c < d) { d = c; f = o - N - 1; }
          c = dist[o - N + 1] + 1.414; if (c < d) { d = c; f = o - N + 1; }
          if (f >= 0) { dist[o] = d; rise[o] = rise[f]; }
        }
      }
    }
    for (let j = N - 2; j >= 1; j--) {
      const row = (j >> TILE) * TN;
      for (let t = TN - 1; t >= 0; t--) {
        if (!busy[row + t]) continue;
        for (let i = Math.min(N - 2, t * TS + TS - 1), i0 = Math.max(1, t * TS); i >= i0; i--) {
          const o = j * N + i;
          let d = dist[o], f = -1, c = dist[o + 1] + 1;
          if (c < d) { d = c; f = o + 1; }
          c = dist[o + N] + 1; if (c < d) { d = c; f = o + N; }
          c = dist[o + N + 1] + 1.414; if (c < d) { d = c; f = o + N + 1; }
          c = dist[o + N - 1] + 1.414; if (c < d) { d = c; f = o + N - 1; }
          if (f >= 0) { dist[o] = d; rise[o] = rise[f]; }
        }
      }
    }
    // ---- what the scatter set down
    for (const s of spots) {
      if (s.layer !== layer) continue;
      // a foot (k over 0.35) is dark under the thing and gone a stride out; a crown's pool is soft all the way
      const foot = s.k > 0.35, reach = foot ? s.r * 1.15 + 0.5 : s.r * 1.3, core = foot ? s.r * 0.75 : s.r * 0.2;
      const i0 = Math.max(0, Math.floor((s.x - reach + half) / m)), i1 = Math.min(N - 1, Math.ceil((s.x + reach + half) / m));
      const j0 = Math.max(0, Math.floor((s.z - reach + half) / m)), j1 = Math.min(N - 1, Math.ceil((s.z + reach + half) / m));
      const inv = 1 / (reach - core);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const d = Math.hypot((i + 0.5) * m - half - s.x, (j + 0.5) * m - half - s.z);
        if (d >= reach) continue;
        const t = d <= core ? 0 : (d - core) * inv, v = s.k * (1 - t * t * (3 - 2 * t));
        const o = j * N + i;
        // overlapping feet build up, and never past black
        spot[o] = 1 - (1 - spot[o]) * (1 - v);
      }
    }
    // ---- together
    const gs = (n - 1) / (N - 1);
    for (let j = 0; j < N; j++) {
      // the height grid and the map both run edge to edge
      const fj = j * gs, j0 = Math.min(n - 2, Math.floor(fj)), tj = fj - j0;
      for (let i = 0; i < N; i++) {
        const k = j0 * n + colI[i], ti = colT[i];
        const h = (hol[k] * (1 - ti) + hol[k + 1] * ti) * (1 - tj) + (hol[k + n] * (1 - ti) + hol[k + n + 1] * ti) * tj;
        const o = j * N + i;
        // a tall thing (a pillar, a wall) creases wider and darker than a low one (a crate, a fence post)
        let open = (1 - h) * (1 - spot[o]);
        const dm = dist[o] * m;
        if (dm < REACH_MAX) {
          const big = rise[o], t = Math.min(1, dm / (0.8 + (REACH_MAX - 0.8) * big));
          // darkest in the crease itself, then a soft fall (the power keeps the dark at the foot)
          open *= 1 - (0.45 + 0.27 * big) * Math.pow(1 - t, 1.6);
        }
        out[j * W + ox + i] = Math.round(255 * Math.max(SHADE_FLOOR, open));
      }
    }
  }
  return out;
}

/** Bake the ground's shade and hand it to the terrain material (SHADE_U). Call once the sites and the scatter are built. */
export function bakeGroundShade(T: Terrain, spots: readonly ShadeSpot[], sites: readonly ShadeSite[]): THREE.Texture {
  // `?shade=0` leaves the ground open, to compare
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('shade') === '0') return SHADE_U.uShadeMap.value;
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  const data = bakeGroundShadeData(T, spots, sites.map((s) => {
    const g = s.mesh.geometry;
    return { position: g.getAttribute('position').array as ArrayLike<number>, index: g.index ? (g.index.array as ArrayLike<number>) : null, layer: s.layer };
  }));
  const tex = new THREE.DataTexture(data, SHADE_N * 2, SHADE_N, THREE.RedFormat, THREE.UnsignedByteType);
  // no mips, as the lamp map: the shade is soft already (a mipped read came back as the map's mean on this renderer)
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  SHADE_U.uShadeMap.value = tex;
  shadeBakeMs = (typeof performance !== 'undefined' ? performance.now() : 0) - t0;
  if (typeof document !== 'undefined') document.documentElement.dataset.shadeMs = shadeBakeMs.toFixed(0);
  return tex;
}

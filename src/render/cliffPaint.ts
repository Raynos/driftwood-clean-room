// The islands' stone as it is drawn (the V3 coast): not a photograph of rock but the marks a painter puts on a face:
// a few long cracks with a lit edge under each, planes of three tones between them, and the one thing each kind
// of stone is known by. One small tiling drawing a kind, made at boot as distance fields, so a crack is a clean
// line at a stride and still a line from a boat. The cliffs' own skin (cliffSkin.ts) reads it by metres along the
// wall and up it; the land's bare stone (terrainMesh.ts) reads the same, so a bank and a cliff are one rock.

import * as THREE from 'three';
import { TIDE_HIGH } from '../world/layout';

/** kinds of stone, a layer each; after them the green that grows on a cliff: turf on a level top, and the fringe that hangs from one */
export const STONE = { sand: 0, chalk: 1, basalt: 2, karst: 3, slate: 4, turf: 5, fringe: 6 } as const;
export type StoneKind = 0 | 1 | 2 | 3 | 4;
/** how many metres of cliff one drawing covers, and the distance its crack field runs to (m) */
const SPAN = 12, RUN = 0.5;

const hash = (a: number, b: number, c = 0): number => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
const mod = (a: number, n: number): number => ((a % n) + n) % n;
/** value noise that repeats every nx by ny cells, its corners read from a table made once a field */
const tables = new Map<number, Float32Array>();
const noise = (x: number, y: number, nx: number, ny: number, seed: number): number => {
  const key = seed * 65536 + nx * 256 + ny;
  let t = tables.get(key);
  if (!t) { t = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) t[j * nx + i] = hash(i, j, seed); tables.set(key, t); }
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const i0 = mod(ix, nx), i1 = i0 + 1 === nx ? 0 : i0 + 1, j0 = mod(iy, ny) * nx, j1 = j0 / nx + 1 === ny ? 0 : j0 + nx;
  return (t[j0 + i0] * (1 - sx) + t[j0 + i1] * sx) * (1 - sy) + (t[j1 + i0] * (1 - sx) + t[j1 + i1] * sx) * sy;
};

/** broken planes: nx by ny cells a drawing; returns metres to the nearest crack that is drawn (`keep` of them are), and the cell's own chance */
function planes(nx: number, ny: number, keep: number, seed: number, jit = 0.8): (x: number, y: number) => [number, number] {
  const cx = SPAN / nx, cy = SPAN / ny, px: number[] = [], py: number[] = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { px.push(0.5 + (hash(i, j, seed) - 0.5) * jit); py.push(0.5 + (hash(i, j, seed + 1) - 0.5) * jit); }
  const at = (i: number, j: number): number => mod(j, ny) * nx + mod(i, nx), n = nx * ny, own = px.map((_, i) => hash(i, seed, 3));
  const drawn = new Uint8Array(n * n);
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) drawn[a * n + b] = hash(Math.min(a, b), Math.max(a, b), seed + 7) <= keep ? 1 : 0;
  return (x, y) => {
    // (cells are measured as squares, whatever their shape: a tall cell makes tall planes)
    const u = x / cx, v = y / cy, ix = Math.floor(u), iy = Math.floor(v);
    let best = 1e9, bi = 0, bj = 0, bx = 0, by = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const c = at(ix + i, iy + j), dx = ix + i + px[c] - u, dy = iy + j + py[c] - v, d = dx * dx + dy * dy;
      if (d < best) { best = d; bi = ix + i; bj = iy + j; bx = dx; by = dy; }
    }
    const me = at(bi, bj);
    let wall = 1e9;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      if (!i && !j) continue;
      const c = at(bi + i, bj + j), dx = bi + i + px[c] - u, dy = bj + j + py[c] - v, ex = dx - bx, ey = dy - by;
      if (!drawn[me * n + c]) continue;
      // (back to metres along the edge's own normal)
      const l = Math.hypot(ex, ey), d = (0.5 * (bx + dx) * ex + 0.5 * (by + dy) * ey) / l, m = Math.hypot(ex / l / cx, ey / l / cy);
      wall = Math.min(wall, d / m);
    }
    return [wall, own[me]];
  };
}

/** [metres to a long crack, tone of the plane, metres to a hairline, the stone's own mark], each 0 to 1 */
function layer(kind: StoneKind): (x: number, y: number) => [number, number, number, number] {
  const n = (x: number, y: number, per: number, s: number): number => noise((x / SPAN) * per, (y / SPAN) * per, per, per, s);
  // a crack is drawn in lengths: where a slow noise is high it is lifted off the wall
  const lift = (d: number, x: number, y: number, s: number, much = 1.4): number => d + much * Math.max(0, n(x, y, 7, s) - 0.52);
  if (kind === STONE.sand) {
    const big = planes(5, 3, 0.55, 11), fine = planes(8, 6, 0.24, 23);
    return (x, y) => {
      const wx = x + 0.22 * (n(x, y, 12, 5) - 0.5), wy = y + 0.3 * (n(x, y, 9, 6) - 0.5), [d, t] = big(wx, wy), [f] = fine(wx + 1.3, wy);
      // (its mark: a few paler beds, level, coming and going)
      const bed = Math.max(0, 1 - Math.abs(mod(y + 0.5 * n(x, y, 5, 8), 4) - 2) / 0.32) * (n(x, y, 6, 9) > 0.4 ? 1 : 0);
      return [lift(d, x, y, 31) / RUN, t, lift(f, x, y, 32, 2) / RUN, bed];
    };
  }
  if (kind === STONE.chalk) {
    const big = planes(6, 2, 0.4, 41), fine = planes(9, 7, 0.22, 43);
    return (x, y) => {
      const wx = x + 0.35 * (n(x, y, 8, 5) - 0.5), wy = y + 0.3 * (n(x, y, 9, 6) - 0.5), [d, t] = big(wx, wy), [f] = fine(wx, wy);
      // flints: strings of dark knots in level lines, every two metres or so
      const row = Math.round((y - 1) / 2.4 - 0.001), yc = mod(row, 5) * 2.4 + 1 + (hash(mod(row, 5), 3, 5) - 0.5) * 0.9 + 0.3 * (n(x, 3, 6, 12) - 0.5), dy = mod(y - yc + 6, SPAN) - 6;
      const knot = n(x, row * 1.7, 36, 14), flint = Math.max(0, 1 - Math.abs(dy) / (0.05 + 0.16 * knot)) * (hash(mod(row, 5), 9, 5) < 0.62 && n(x, mod(row, 5) * 2.4, 9, 15) > 0.54 ? 1 : 0);
      return [lift(d, x, y, 33) / RUN, t, lift(f, x, y, 34, 2) / RUN, flint];
    };
  }
  if (kind === STONE.basalt) {
    const fine = planes(18, 3, 0.4, 53);
    return (x, y) => {
      // columns two metres apart in the drawing (each of the skin's columns reads one): joints across them, each at its own height and tilt
      const c = Math.floor(x / 2), cx = x - c * 2 - 1, m = 5 + Math.floor(hash(c, 1, 51) * 3), v = (y / SPAN) * m;
      let d = 9, k = 0;
      for (let j = -1; j <= 1; j++) {
        const i = Math.floor(v) + j, q = mod(i, m), yj = ((i + 0.25 + 0.5 * hash(c, q, 52)) / m) * SPAN + cx * (hash(c, q, 54) - 0.5) * 0.35, e = Math.abs(y - yj);
        if (e < d) d = e;
        if (y > yj) k = q;
      }
      const [f] = fine(x, y);
      return [d / RUN, hash(c, k, 55), lift(f, x, y, 35, 2) / RUN, Math.max(0, Math.min(1, (n(x, y, 5, 17) - 0.5) * 4))];
    };
  }
  if (kind === STONE.karst) {
    const big = planes(5, 4, 0.5, 61), fine = planes(10, 8, 0.36, 63);
    return (x, y) => {
      const wx = x + 0.9 * (n(x, y, 6, 5) - 0.5), wy = y + 0.9 * (n(x, y, 6, 6) - 0.5), [d, t] = big(wx, wy), [f] = fine(wx, wy);
      // rain's stains: long upright streaks, dark, ragged at their feet
      const st = Math.max(0, Math.min(1, (noise((x / SPAN) * 26, (y / SPAN) * 2, 26, 2, 18) * 0.65 + n(x, y, 9, 19) * 0.35 - 0.52) * 6));
      return [lift(d, x, y, 36) / RUN, t, lift(f, x, y, 37, 2) / RUN, st];
    };
  }
  const cross = planes(5, 5, 0.3, 71);
  return (x, y) => {
    // slate: leaves of stone standing on edge, all leaning one way, no two the same thickness
    const s = ((2 * x + y) / SPAN) * 7, w = s + 0.35 * Math.sin((s / 7) * Math.PI * 2 * 3) + 0.25 * (n(x, y, 6, 5) - 0.5), i = Math.floor(w), e = Math.min(w - i, i + 1 - w) * (SPAN / 7) / Math.sqrt(5);
    const [c, t] = cross(x, y);
    return [lift(Math.min(hash(mod(i, 7), 5, 72) < 0.55 ? e : 9, c), x, y, 38, 0.9) / RUN, hash(mod(i, 7), Math.floor(t * 3), 73), Math.abs(mod(w * 3, 1) - 0.5) * 0.8 / RUN + Math.max(0, n(x, y, 8, 39) - 0.4) * 3, Math.max(0, Math.min(1, (n(x, y, 7, 20) - 0.55) * 5))];
  };
}

/** the drawings' bytes, a layer a kind. Pure: no DOM (tests read it). */
export function cliffDrawing(N = 256): Uint8Array {
  const out = new Uint8Array(N * N * 4 * 5);
  for (let k = 0; k < 5; k++) {
    const f = layer(k as StoneKind);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const v = f(((i + 0.5) / N) * SPAN, ((j + 0.5) / N) * SPAN), o = (k * N * N + j * N + i) * 4;
      for (let c = 0; c < 4; c++) out[o + c] = Math.max(0, Math.min(1, v[c])) * 255;
    }
  }
  // a plane's tone is read through a hard step: softened by a texel here, its edge is a clean line and not a stair
  const G = new Uint8Array(N * N), at = (i: number, j: number): number => ((j + N) % N) * N + ((i + N) % N);
  for (let k = 0; k < 5; k++) for (let pass = 0; pass < 2; pass++) {
    const o = k * N * N * 4;
    for (let i = 0; i < N * N; i++) G[i] = out[o + i * 4 + 1];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      // (columns of basalt are each their own: only along them)
      const side = k === STONE.basalt ? 0 : 1;
      let t = 0, q = 0;
      for (let b = -1; b <= 1; b++) for (let a = -side; a <= side; a++) { const m = (2 - Math.abs(a)) * (2 - Math.abs(b)); t += G[at(i + a, j + b)] * m; q += m; }
      out[o + at(i, j) * 4 + 1] = t / q;
    }
  }
  return out;
}

let made: THREE.DataArrayTexture | null = null;
const tex = (): THREE.DataArrayTexture => {
  if (made) return made;
  const N = 256;
  made = new THREE.DataArrayTexture(cliffDrawing(N) as Uint8Array<ArrayBuffer>, N, N, 5);
  made.format = THREE.RGBAFormat; made.type = THREE.UnsignedByteType;
  made.wrapS = made.wrapT = THREE.RepeatWrapping;
  made.magFilter = THREE.LinearFilter; made.minFilter = THREE.LinearMipmapLinearFilter;
  made.generateMipmaps = true; made.anisotropy = 4;
  made.needsUpdate = true;
  return made;
};
/** made on first read, so a page (or a test) that draws no cliff pays nothing */
export const CLIFF_U = { uCliffTex: { get value(): THREE.Texture { return tex(); }, set value(_: THREE.Texture) { /* one drawing for all */ } } };

/**
 * GLSL. `cliffStone(base, m, kind, dx, dy)`: the stone's colour where it is `m` metres along the wall and up it, of a
 * kind; dx and dy are m's change across a pixel. `cliffTide(col, y, n, along, steep)`: what the sea does to it `y` metres over
 * itself: the band every tide wets, dark, weed at its foot, and (on a face, `steep` 1) the white water climbing it.
 */
export const CLIFF_PARS = /* glsl */ `
uniform highp sampler2DArray uCliffTex;
vec3 cliffStone(vec3 base, vec2 m, float kind, vec2 dx, vec2 dy) {
  float k = floor(kind + 0.5), px = max(length(dx), length(dy));
  vec2 t = m / ${SPAN.toFixed(1)}, gx = dx / ${SPAN.toFixed(1)}, gy = dy / ${SPAN.toFixed(1)};
  vec4 c = textureGrad(uCliffTex, vec3(t, k), gx, gy);
  // the same cracks a hand's breadth up and to the side: the edge under each that takes the light
  float eR = textureGrad(uCliffTex, vec3(t + vec2(0.0042, 0.0062), k), gx, gy).r;
  // three flat tones, each plane one of them; dark planes go to violet and light ones to the sun's side
  // (chalk stays white: its planes part by a breath)
  vec3 col = base * mix(k == 1.0 ? vec3(0.93, 0.92, 0.96) : vec3(0.82, 0.78, 0.87), vec3(1.0), smoothstep(0.3, 0.37, c.g));
  col = mix(col, base * vec3(1.13, 1.1, 1.03), smoothstep(0.67, 0.74, c.g));
  // within a stone's throw every plane breaks again, a third the size: chips and faces a shade apart, and a scratch between
  float close = 1.0 - smoothstep(9.0, 26.0, px * 900.0);
  if (close > 0.01) {
    vec4 d = textureGrad(uCliffTex, vec3(t.yx * (k == 2.0 ? vec2(2.0, 2.0) : vec2(-3.0, 3.0)) + 0.37, k == 4.0 ? 3.0 : k == 2.0 ? 0.0 : k), gx.yx * 3.0, gy.yx * 3.0);
    vec3 fine = mix(vec3(0.9, 0.89, 0.94), vec3(1.0), smoothstep(0.3, 0.38, d.g)) * mix(vec3(1.0), vec3(1.07, 1.06, 1.02), smoothstep(0.64, 0.72, d.g));
    float nick = 1.0 - smoothstep(0.03, 0.05 + px * 3.0, d.r * 0.5);
    col *= mix(vec3(1.0), fine * (1.0 - 0.3 * nick), close);
    // and within a few strides once more, a ninth the size: the stone's own grain, so no plane beside a path is blank:
    // chips a shade apart, pits with a lit lower lip, and lichen in small drawn patches
    float touch_ = 1.0 - smoothstep(6.0, 15.0, px * 900.0);
    if (touch_ > 0.01) {
      vec4 e = textureGrad(uCliffTex, vec3(t * vec2(7.0, 8.0) + 0.61, k == 4.0 ? 3.0 : k == 2.0 ? 0.0 : k), gx * vec2(7.0, 8.0), gy * vec2(7.0, 8.0));
      float chip = 1.0 - smoothstep(0.02, 0.05 + px * 7.0, e.r * 0.5), edge = 1.0 - smoothstep(0.06, 0.1 + px * 7.0, e.r * 0.5);
      vec3 grain = mix(vec3(0.87, 0.85, 0.92), vec3(1.0), smoothstep(0.33, 0.4, e.g)) * mix(vec3(1.0), vec3(1.08, 1.06, 1.0), smoothstep(0.62, 0.7, e.g)) * (1.0 - 0.3 * chip + 0.08 * (edge - chip));
      vec2 pq = m * vec2(3.1, 4.3), pc = floor(pq); float ph = fract(sin(dot(pc, vec2(127.1, 311.7)) + k * 9.0) * 43758.5453);
      vec2 po = fract(pq) - 0.5 - (vec2(fract(ph * 17.3), fract(ph * 41.7)) - 0.5) * 0.5;
      float pr = 0.05 + 0.13 * fract(ph * 7.7), pa = px * 4.0 + 0.01, pit = step(0.66, ph) * (1.0 - smoothstep(pr - pa, pr + pa, length(po * vec2(1.0, 1.7))));
      float lipK = step(0.66, ph) * (1.0 - smoothstep(pr - pa, pr + pa, length((po + vec2(0.0, 0.05)) * vec2(1.0, 1.7)))) * (1.0 - pit);
      grain *= mix(vec3(1.0), vec3(0.74, 0.7, 0.8), pit) * (1.0 + 0.13 * lipK);
      vec2 ln = texture2D(uNoiseTex, m * 0.17 + k * 0.31).rg; float l0 = ln.r + 0.35 * (texture2D(uNoiseTex, m * 0.9).g - 0.5);
      float la = 0.012 + px * 1.5, lich = smoothstep(0.63 - la, 0.63 + la, l0), heart = smoothstep(0.69 - la, 0.69 + la, l0);
      vec3 lc = dot(base, vec3(0.33)) > 0.3 ? vec3(0.62, 0.66, 0.36) : vec3(0.4, 0.5, 0.4);
      col *= mix(vec3(1.0), grain, touch_);
      col = mix(col, mix(lc, col, 0.35) * mix(0.92, 1.12, heart), lich * 0.6 * touch_);
    }
  }
  // a long crack is never under a pixel wide until it is far off; hairlines only near
  float far = smoothstep(90.0, 260.0, px * 900.0), near = 1.0 - smoothstep(22.0, 50.0, px * 900.0);
  float w = max(k == 2.0 ? 0.028 : 0.036, px * 0.55), crack = 1.0 - smoothstep(w * 0.7, w + px * 0.9 + 0.008, c.r * ${RUN.toFixed(2)});
  float lit = (1.0 - smoothstep(w, w + px + 0.02, eR * ${RUN.toFixed(2)})) * (1.0 - crack);
  float hair = (1.0 - smoothstep(0.008, 0.02 + px, c.b * ${RUN.toFixed(2)})) * near;
  vec3 ink = base * (k == 1.0 ? vec3(0.6, 0.55, 0.66) : k == 2.0 ? vec3(0.5, 0.42, 0.55) : vec3(0.4, 0.33, 0.44));
  col = mix(col, col * vec3(1.2, 1.17, 1.1), lit * 0.75 * (1.0 - far));
  col = mix(col, ink, max(crack * mix(k == 2.0 ? 0.6 : 0.85, k == 2.0 ? 0.12 : 0.35, far), hair * 0.35));
  // what each stone is known by
  if (k == 0.0) col *= 1.0 + 0.1 * c.a;                                              // paler beds
  else if (k == 1.0) col = mix(col, vec3(0.3, 0.3, 0.38), smoothstep(0.3, 0.55, c.a) * mix(0.75, 0.3, far));  // flints
  else if (k == 2.0) col = mix(col, col * vec3(1.5, 0.86, 0.66), c.a * 0.45);          // rust
  else if (k == 3.0) col *= mix(vec3(1.0), vec3(0.62, 0.68, 0.66), c.a * 0.75);        // rain stains
  else col = mix(col, base * vec3(1.7, 1.72, 1.7), c.a * lit * 0.6);                         // pale broken edges
  return col;
}
vec3 cliffTide(vec3 col, float y, float n, float along, float steep) {
  // y: metres over the sea now; the tide's own mark is a height in the world, handed in by the caller as n's middle
  float fing = texture2D(uNoiseTex, vec2(along * 0.045, 0.13 + uTime * 0.004)).r, wash = 0.34 + 0.2 * sin(uTime * 0.9 + along * 0.21) + 1.5 * (fing - 0.45);
  float mark = ${(TIDE_HIGH + 0.75).toFixed(2)} + 0.9 * (n - 0.5), wy = y + uSeaLevel;
  // dry above, a dark band to the tide's mark, darker still and glossy where the wash has just been
  float damp = 1.0 - smoothstep(mark - 0.05, mark + 0.05, wy), wet = 1.0 - smoothstep(wash - 0.04, wash + 0.04, y);
  col = mix(col, col * vec3(0.52, 0.5, 0.62), damp);
  float weed = damp * (1.0 - smoothstep(mark - 1.25 + 0.7 * n, mark - 1.15 + 0.7 * n, wy));
  col = mix(col, col * vec3(0.5, 0.72, 0.5) + vec3(0.004, 0.02, 0.01), weed * 0.75);
  col = mix(col, col * vec3(0.7, 0.74, 0.82), wet);
  // white water climbing the stone from the sea up, in tongues, with holes in it as the sea's own foam has
  float hole = texture2D(uNoiseTex, vec2(along * 0.31, y * 0.42 - uTime * 0.03)).g;
  // (only at the water's own skin: a drowned face seen from below was white all over, with black holes)
  float foam = (1.0 - smoothstep(wash - 0.12, wash - 0.07, y)) * step(hole, 0.57) * smoothstep(-1.1, -0.35, y);
  col = mix(col, vec3(0.93, 0.98, 1.0), foam * steep * 0.95);
  // a pale line of salt along the mark
  col = mix(col, col * 1.35, (1.0 - smoothstep(0.03, 0.08, abs(wy - mark - 0.05))) * 0.5);
  return min(col, vec3(0.97));                                                          // (over 1 is light given off: toon.ts)
}`;
/** GLSL: what only the cliffs' own skin has */
export const CLIFF_SKIN_PARS = /* glsl */ `${CLIFF_PARS}
varying vec4 vRk;
uniform sampler2D uLeafTex;
/** turf and moss wear the same drawn leaves the land does (terrainMesh.ts GROUND_PAINT) */
vec3 cliffLeaves(vec3 col) {
  vec2 n = texture2D(uNoiseTex, vWPos.xz * 0.021 + vWPos.y * 0.013).rg;
  vec2 c = vec2(vWPos.x + vWPos.y * 0.7, vWPos.z - vWPos.y * 0.7) * 0.95 + (n - 0.5) * 1.6, ci = floor(c);
  float a = fract(sin(dot(ci, vec2(127.1, 311.7))) * 43758.5453) * 6.2832;
  mat2 r = mat2(cos(a), sin(a), -sin(a), cos(a));
  vec2 u = clamp(r * (fract(c) - 0.5) * 0.86 + 0.5, 0.01, 0.99), gx = r * dFdx(c) * 0.43, gy = r * dFdy(c) * 0.43;
  vec2 l = textureGrad(uLeafTex, vec2(0.5 + u.x * 0.5, u.y * 0.5), gx, gy).rg;
  float in_ = smoothstep(0.45, 0.55, l.g) * (1.0 - smoothstep(45.0, 120.0, length(cameraPosition - vWPos)));
  return col * mix(vec3(0.9, 0.93, 0.95), vec3(1.2, 1.17, 1.0) * (0.5 + 0.66 * l.r), in_) * (0.86 + 0.3 * smoothstep(0.35, 0.65, n.g));
}
float cliffInk = 1.0; // how far the world's ink line is drawn here: all of it on stone, none in the green
`;

/** GLSL: a cliff skin's own colour (cliffRocks.ts), before the light */
export const CLIFF_PAINT = /* glsl */ `
  {
    float ckNoise = texture2D(uNoiseTex, vWPos.xz * 0.06 + vWPos.y * vec2(0.05, 0.043)).r;
    if (vRk.z > ${(STONE.fringe - 0.5).toFixed(1)}) {
      // turf hanging from a lip: a ragged mass, long here and short there, its edge cut into blades of uneven width
      // (past fifty metres the blades run together and the mass alone is left)
      float ckPx = fwidth(vRk.x), ckS = vRk.x * 0.31 + vWPos.y * 0.07, ckNear = 1.0 - smoothstep(0.04, 0.1, ckPx);
      float ckM = texture2D(uNoiseTex, vec2(ckS * 0.11, 0.37)).r, ckM2 = texture2D(uNoiseTex, vec2(ckS * 0.53, 0.71)).g;
      float ckB = vRk.x / 0.17 + ckM2 * 3.0, ckI = floor(ckB), ckX = abs(fract(ckB + 0.35 * vRk.y) - 0.5) * 2.0, ckH = fract(sin(ckI * 91.7) * 43758.5453);
      float ckL = clamp(smoothstep(0.3, 0.72, ckM) * 0.75 + (ckM2 - 0.5) * 0.7 + 0.12, 0.08, 1.0);
      ckL = mix(ckL * 0.85, ckL * (0.62 + 0.5 * ckH) * (1.0 - 0.55 * ckX * ckX), ckNear);
      if (vRk.y > ckL) discard;
      float ckV = vRk.y / ckL;
      diffuseColor.rgb *= mix(vec3(1.08, 1.06, 0.92), vec3(0.6, 0.73, 0.78), smoothstep(0.05, 0.95, ckV)) * (1.0 + 0.22 * (ckH - 0.5) * ckNear);
      cliffInk = 0.0;
    } else if (vRk.z > ${(STONE.turf - 0.5).toFixed(1)}) {
      diffuseColor.rgb = cliffLeaves(diffuseColor.rgb);
      cliffInk = 0.0;
    } else {
      vec2 ckDx = dFdx(vRk.xy), ckDy = dFdy(vRk.xy);
      diffuseColor.rgb = cliffStone(diffuseColor.rgb, vRk.xy, vRk.z, ckDx, ckDy);
      if (vRk.z > 2.5 && vRk.z < 3.5) {
        // karst is grown over in the wet runs between its bellies: moss in upright, ragged patches
        float ckG = texture2D(uNoiseTex, vec2(vRk.x * 0.021, vRk.y * 0.009 + 0.2)).g + 0.22 * (texture2D(uNoiseTex, vRk.xy * vec2(0.13, 0.07)).r - 0.5);
        float ckE = smoothstep(0.56, 0.575, ckG);
        diffuseColor.rgb = mix(diffuseColor.rgb, cliffLeaves(vec3(0.19, 0.37, 0.085)) * (0.62 + 0.38 * smoothstep(0.575, 0.6, ckG)), ckE);
        cliffInk = 1.0 - ckE;
      }
      diffuseColor.rgb = cliffTide(diffuseColor.rgb, vWPos.y - uSeaLevel, ckNoise, vRk.x, 1.0 - smoothstep(0.3, 0.55, abs(normalize(cross(dFdx(vWPos), dFdy(vWPos))).y)));
    }
  }`;

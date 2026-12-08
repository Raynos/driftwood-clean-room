// The sea's surface (open water, shoals, shore, the Maelstrom's bowl) and the walls of standing water
// round the Maelstrom and the Throne. The vertex wave maths mirrors world/sea.ts exactly: boats, swimmers
// and buoyancy ride it. Everything else here is paint: it moves no vertex and no physics.
//
// The cel sea (docs/LOOK.md "Water"; bible §6.6, §6.7, §3.2; docs/look/gaps/r1 "the open sea"):
// - wavelets: three crossing wave trains with peaked crests, bent by noise, drawn in three flat tones by
//   which way each face tilts (away from the eye: sky-lit; toward it: deep). Their size follows the lens
//   (law 5): about 3 m at the bow, 10 to 20 m from a hilltop, long dashes at the horizon, never under
//   three pixels tall, so the surface holds detail to the horizon and has no tile to repeat.
// - the swell (the five physics trains) sets where wavelets are light or dark, and where crests break.
// - whitecaps have a cause and a decay (§6.7): two wind trains break where the swell stands high inside
//   a gust; each stroke is crisp ahead and erodes into lace behind. Far off they shrink to ticks.
// - the sun's image is thrown back by each wavelet's own slope, so its road is ribbons on crests.
// - shoals are clear: the bed shows through, under a fine net of light that sits on the bed (parallax),
//   and the shore's foam is measured in metres from the waterline, whatever the beach's slope.

import * as THREE from 'three';
import { CEIL, CELL, EXTENT, MAELSTROM } from '../world/layout';
import { WAVES, waveK, waveW } from '../world/sea';
import { HEIGHT_UV_GLSL } from './terrainMesh';
import { TOON_PARS, U } from './toon';
import { LOOK_NEW, lk } from './look';

const GRID_CELL = 2.5;
const GRID_HALF = 80; // cells each side -> +-200 m of real waves
const GRID_R = GRID_CELL * GRID_HALF;
const FAR = 7000;
/** the snap of the grid under the lens (Water.update) */
export const SEA_GRID_SNAP = GRID_CELL * 2;

type Uniforms = Record<string, THREE.IUniform>;

/** where waterspouts stand on the sea: (x, z, radius), radius 0 for none. setpieceFx.ts fills it each frame;
 *  the sea churns white under each and runs rings of foam out from it */
export const SEA_SPOUTS: { value: THREE.Vector3[] } = { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] };

const MX = MAELSTROM.x.toFixed(1), MZ = MAELSTROM.z.toFixed(1);

const WAVE_GLSL = /* glsl */ `
float waveSum(vec2 p, float t) {
  float h = 0.0;
  ${WAVES.map((w, i) => `h += ${w[3].toFixed(4)} * sin(${waveK(i).toFixed(6)} * (${w[0].toFixed(4)} * p.x + ${w[1].toFixed(4)} * p.y) - ${waveW(i).toFixed(6)} * t);`).join('\n  ')}
  return h;
}
vec2 waveGrad(vec2 p, float t) {
  vec2 g = vec2(0.0);
  ${WAVES.map((w, i) => `g += ${(w[3] * waveK(i)).toFixed(6)} * cos(${waveK(i).toFixed(6)} * (${w[0].toFixed(4)} * p.x + ${w[1].toFixed(4)} * p.y) - ${waveW(i).toFixed(6)} * t) * vec2(${w[0].toFixed(4)}, ${w[1].toFixed(4)});`).join('\n  ')}
  return g;
}
float funnelDepth(vec2 p) {
  float r = length(p - vec2(${MX}, ${MZ}));
  float t = clamp((${MAELSTROM.rOuter.toFixed(1)} - r) / ${(MAELSTROM.rOuter - MAELSTROM.rWall).toFixed(1)}, 0.0, 1.0);
  return ${MAELSTROM.dishDepth.toFixed(1)} * pow(t, 2.2);
}
`;

// ---- the sea's own painted fields: one small tiling texture, drawn once at boot.
// R: distance to the nearest cell wall of a 12-cell Voronoi (0 on the wall): foam lace and the fine net of light.
// G: distance to the cell's own point: bubbles. B: wall distance of a 7-cell Voronoi: the broad net, big lace.
// A: a random number per cell of the 12-cell field.
function makeSeaTex(): THREE.DataTexture {
  const S = 256;
  const data = new Uint8Array(S * S * 4);
  const field = (n: number, seed: number) => {
    const px = new Float32Array(n * n), py = new Float32Array(n * n), id = new Float32Array(n * n);
    let s = seed;
    const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < n * n; i++) { px[i] = 0.12 + r() * 0.76; py[i] = 0.12 + r() * 0.76; id[i] = r(); }
    const cell = (i: number, j: number) => ((j % n) + n) % n * n + ((i % n) + n) % n;
    /** [wall distance, point distance, id] at (u, v) in 0..1, distances in cells */
    return (u: number, v: number): [number, number, number] => {
      const x = u * n, y = v * n, ix = Math.floor(x), iy = Math.floor(y);
      let best = 1e9, bx = 0, by = 0, bi = 0, bj = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const c = cell(ix + i, iy + j), dx = ix + i + px[c] - x, dy = iy + j + py[c] - y, d = dx * dx + dy * dy;
        if (d < best) { best = d; bx = dx; by = dy; bi = ix + i; bj = iy + j; }
      }
      let wall = 1e9;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
        if (i === 0 && j === 0) continue;
        const c = cell(bi + i, bj + j), dx = bi + i + px[c] - x, dy = bj + j + py[c] - y;
        const ex = dx - bx, ey = dy - by, el = Math.hypot(ex, ey);
        if (el < 1e-6) continue;
        wall = Math.min(wall, (0.5 * (bx + dx) * ex + 0.5 * (by + dy) * ey) / el);
      }
      return [wall, Math.sqrt(best), id[cell(bi, bj)]];
    };
  };
  const a = field(12, 11), b = field(7, 29);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = (x + 0.5) / S, v = (y + 0.5) / S, fa = a(u, v), fb = b(u, v), o = (y * S + x) * 4;
    data[o] = Math.min(1, fa[0] * 2.4) * 255;
    data[o + 1] = Math.min(1, fa[1] * 1.3) * 255;
    data[o + 2] = Math.min(1, fb[0] * 2.4) * 255;
    data[o + 3] = fa[2] * 255;
  }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
let seaTexOnce: THREE.DataTexture | null = null;
const seaTex = (): THREE.DataTexture => (seaTexOnce ??= makeSeaTex());

/** the angle one CSS pixel covers at the game's lenses (50 to 55 degrees over about 900 px): sizes the wavelets to the screen */
const PX = 0.001;

const SEA_CEL = /* glsl */ `
const float WAVE_AMP = ${WAVES.reduce((a, w) => a + w[3], 0).toFixed(3)};
float glitterCell(vec2 p, float t) {
  vec2 c = floor(p), q = fract(p) - 0.5;
  float h = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453);
  vec2 o = (vec2(h, fract(h * 17.3)) - 0.5) * 0.6;
  // each glint on its own clock
  float tw = smoothstep(0.7, 0.95, sin(t * (1.4 + h * 2.6) + h * 40.0));
  // a round core and four thin points
  vec2 d = q - o;
  float r = length(d);
  float star = (1.0 - smoothstep(0.0004, 0.0014, abs(d.x * d.y))) * (1.0 - smoothstep(0.08, 0.2, r));
  return max(1.0 - smoothstep(0.035, 0.08, r), star) * tw * step(0.3, h);
}
/** glitter: round glints scattered on the water; their cells grow with distance, so each is a few pixels at any range (law 5), never a square */
float glitter(vec2 xz, float dist, float t) {
  float lv = log2(max(dist, 5.0) * 0.2), s = exp2(-floor(lv));
  return mix(glitterCell(xz * s * 1.5, t), glitterCell(xz * s * 0.75 + 7.3, t), fract(lv));
}
/** one octave of wavelets: three crossing trains with peaked crests (3.0, 1.9 and 1.2 m long at scale 1).
 *  Returns the slope in xy (each train's share, not divided by its length: every octave is as steep as the
 *  last) and the height, 0..1, in z. */
vec3 chopOct(vec2 p, float t) {
  vec3 r = vec3(0.0);
  float ph, c, g;
  ph = 2.1 * (0.80 * p.x + 0.60 * p.y) - 2.0 * t; c = 0.5 + 0.5 * sin(ph); g = c * cos(ph) * 0.5; r += vec3(g * 0.80, g * 0.60, c * c * 0.5);
  ph = 3.3 * (0.94 * p.x - 0.34 * p.y) - 2.6 * t + 1.7; c = 0.5 + 0.5 * sin(ph); g = c * cos(ph) * 0.3; r += vec3(g * 0.94, g * -0.34, c * c * 0.3);
  ph = 5.3 * (0.33 * p.x + 0.94 * p.y) - 3.2 * t + 4.1; c = 0.5 + 0.5 * sin(ph); g = c * cos(ph) * 0.2; r += vec3(g * 0.33, g * 0.94, c * c * 0.2);
  return r;
}
/** a breaking crest on one wind train (§6.7: a cause and a decay). \`ph\` is the train's phase and the crest runs
 *  toward its rise; \`fw\` is how far the phase runs across one pixel; \`g\` (0..1) is how hard the sea breaks here and sets the stroke's width, so it tapers to a
 *  point at both ends; \`lace\` is the distance to the middle of a foam bubble: behind the crisp front round holes open
 *  in the foam and grow until only threads between them are left. */
float capStroke(float ph, float fw, float g, float lace) {
  float c = fract(ph * 0.15915494) - 0.5;
  float e = clamp(fw * 0.16, 0.003, 0.08);
  float b = -c / max(g, 0.001);
  float core = 1.0 - smoothstep(0.022, 0.022 + e / max(g, 0.05), b);
  float thr = mix(0.08, 0.7, clamp((b - 0.02) / 0.15, 0.0, 1.0));
  float trail = (1.0 - smoothstep(0.15, 0.18, b)) * smoothstep(thr - 0.04, thr + 0.04, lace);
  return (1.0 - smoothstep(0.0, e, c)) * max(core, trail * 0.94) * step(0.02, g);
}
/** one train of whitecaps heading \`d\`, at the two sizes the lens stands between (\`s0\`, \`s1\`, cross-faded by
 *  \`f\`: the one shrinks to nothing as the other grows). A crest breaks over a few metres of its length, each crest
 *  in its own places (no texture: it holds far off). \`farK\` fades the train where its crests point at the lens. */
float capTrain(vec2 P, vec2 d, float k, float w, float ph0, float wob, float s0, float s1, float f, float fp, float g, float lace, vec2 vd, float farK, float far) {
  g *= mix(1.0, smoothstep(0.3, 0.75, abs(dot(d, vd))) * far, farK);
  if (g <= 0.02) return 0.0;
  float along = dot(P, d), u = dot(P, vec2(-d.y, d.x));
  float r = 0.0;
  if (f < 1.0) {
    float ph = k * s0 * along - w * sqrt(s0) * uSeaTime + wob + ph0, us = u * s0;
    float kk = floor(ph * 0.15915494 + 0.5);
    float br = smoothstep(0.0, 0.7, sin(us * 0.47 + 2.0 * sin(us * 0.13 + kk * 1.9) + kk * 2.4 + ph0));
    r = capStroke(ph, fp * k * s0 * 1.15, g * br * (1.0 - f), lace);
  }
  if (f > 0.0) {
    float ph = k * s1 * along - w * sqrt(s1) * uSeaTime + wob + ph0 + 1.3, us = u * s1;
    float kk = floor(ph * 0.15915494 + 0.5);
    float br = smoothstep(0.0, 0.7, sin(us * 0.47 + 2.0 * sin(us * 0.13 + kk * 1.9) + kk * 2.4 + ph0));
    r = max(r, capStroke(ph, fp * k * s1 * 1.15, g * br * f, lace));
  }
  return r;
}

/** a ridge of the Maelstrom: a wave breaking inward on a spiral. \`c\` runs -0.5..0.5 across one ridge, 0 on its
 *  crest and positive ahead of it (inward); \`e\` is a pixel in the same units; \`g\` its strength here; \`teeth\`
 *  a field drawn out along the current: behind the crisp front the foam is combed into long feathers. */
float ridgeStroke(float c, float e, float g, float teeth) {
  float b = -c / max(g, 0.001);
  float core = 1.0 - smoothstep(0.07, 0.07 + e / max(g, 0.05), b - (teeth - 0.5) * 0.06);
  float thr = mix(0.36, 0.9, clamp((b - 0.05) / 0.5, 0.0, 1.0));
  float trail = (1.0 - smoothstep(0.5, 0.56, b)) * smoothstep(thr - 0.05, thr + 0.05, teeth);
  return (1.0 - smoothstep(0.0, e, c)) * max(core, trail * 0.95) * step(0.02, g);
}
`;

function seaGeometry(): THREE.BufferGeometry {
  const n = GRID_HALF * 2 + 1;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) pos.push((i - GRID_HALF) * GRID_CELL, 0, (j - GRID_HALF) * GRID_CELL);
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    // alternate the diagonal for a livelier facet pattern
    if ((i + j) % 2 === 0) idx.push(a, c, d, a, d, b); else idx.push(a, c, b, b, c, d);
  }
  // apron out to the horizon: fan the boundary to four far corners
  const base = pos.length / 3;
  pos.push(-FAR, 0, -FAR, FAR, 0, -FAR, FAR, 0, FAR, -FAR, 0, FAR);
  const F = [base, base + 1, base + 2, base + 3];
  const side = (get: (k: number) => number, f0: number, f1: number) => {
    for (let k = 0; k < n - 1; k++) idx.push(get(k), get(k + 1), k < (n - 1) / 2 ? f0 : f1);
    idx.push(get(Math.floor((n - 1) / 2)), f1, f0);
  };
  side((k) => k, F[0], F[1]);                         // north edge (j = 0)
  side((k) => k * n + (n - 1), F[1], F[2]);           // east edge
  side((k) => (n - 1) * n + (n - 1 - k), F[2], F[3]); // south edge
  side((k) => (n - 1 - k) * n, F[3], F[0]);           // west edge
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

const SEA_VERT = /* glsl */ `
  uniform float uSeaTime, uSeaLevel, uSwell;
  uniform vec4 uStorm;
  uniform sampler2D uHeightTex;
  uniform vec2 uGridOrigin;
  varying vec3 vWPos;
  varying float vWave;
  varying float vFade;
  ${HEIGHT_UV_GLSL}
  ${WAVE_GLSL}
  void main() {
    vec3 wp = position;
    float dc = max(abs(position.x), abs(position.z));
    float fade = 1.0 - smoothstep(${(GRID_R * 0.7).toFixed(1)}, ${(GRID_R * 0.96).toFixed(1)}, dc);
    wp.xz += uGridOrigin;
    float bottom = texture2D(uHeightTex, heightUV(wp.xz)).r;
    float shoal = 0.08 + 0.92 * smoothstep(0.2, 14.0, uSeaLevel - bottom);
    float swell = uSwell + uStorm.w * 1.6 * (1.0 - smoothstep(uStorm.z * 0.5, uStorm.z, length(wp.xz - uStorm.xy)));
    float w = waveSum(wp.xz, uSeaTime) * swell * shoal * fade;
    // low-poly chop: every vertex bobs on its own phase
    float hsh = fract(sin(dot(wp.xz, vec2(12.9898, 78.233))) * 43758.5453);
    float chop = sin(uSeaTime * (1.1 + hsh * 0.9) + hsh * 6.2831) * ${lk('0.0', '0.13')} * (0.35 + 0.65 * shoal) * fade * (0.6 + 0.4 * swell);
    wp.y = uSeaLevel + w + chop - funnelDepth(wp.xz);
    vWPos = wp;
    vWave = w / max(swell, 0.01);
    vFade = fade;
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }`;

const SEA_FRAG_HEAD = /* glsl */ `
  uniform float uSeaTime, uSwell, uCamUnder;
  uniform vec4 uStorm;
  uniform sampler2D uHeightTex, uNoiseTex;
  uniform vec3 uColShore, uColShallow, uColMid, uColDeep, uSkyZenith, uSkyHorizon, uThrone;
  varying vec3 vWPos;
  varying float vWave;
  varying float vFade;
  ${TOON_PARS}
  ${HEIGHT_UV_GLSL}
  ${WAVE_GLSL}`;

/** the faceted sea of \`?look=old\`, as it was */
const SEA_FRAG_OLD = /* glsl */ `${SEA_FRAG_HEAD}
  void main() {
    vec2 mp = vWPos.xz - vec2(${MX}, ${MZ});
    float mr = length(mp);
    if (mr < ${(MAELSTROM.rWall - 0.4).toFixed(1)}) discard;
    if (uThrone.z > 0.5 && length(vWPos.xz - uThrone.xy) < uThrone.z) discard;

    // faceted normal near, analytic far
    vec3 N = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
    if (N.y < 0.0) N = -N;
    vec3 V = normalize(cameraPosition - vWPos);
    float dist = length(cameraPosition - vWPos);
    vec2 gr = waveGrad(vWPos.xz, uSeaTime) * uSwell;
    // far field: broken-up ripples that flatten toward the horizon
    vec2 rp = (texture2D(uNoiseTex, vWPos.xz * 0.011 + uSeaTime * 0.006).rg - 0.5) * 0.22;
    vec3 Na = normalize(vec3(-gr.x * 0.45 - rp.x, 1.0, -gr.y * 0.45 - rp.y));
    Na = normalize(mix(Na, vec3(0.0, 1.0, 0.0), smoothstep(250.0, 1400.0, dist)));
    N = normalize(mix(Na, N, vFade));

    float bottom = texture2D(uHeightTex, heightUV(vWPos.xz)).r;
    float hasBed = step(${(CEIL + 0.5).toFixed(1)}, bottom);
    float depth = max(vWPos.y - bottom, 0.0);
    vec2 nuv = vWPos.xz * 0.043;
    float n1 = texture2D(uNoiseTex, nuv + vec2(uSeaTime * 0.011, uSeaTime * 0.007)).r;
    float n2 = texture2D(uNoiseTex, nuv * 2.7 - vec2(uSeaTime * 0.02, 0.0)).g;

    if (uCamUnder > 0.5) {
      // ---- seen from below: Snell's window onto the sky, silver outside it
      float c = max(dot(V, -N), 0.0);
      float window = smoothstep(0.62, 0.76, c);
      vec3 skyC = mix(uSkyHorizon, uSkyZenith, 0.5) * 1.25 + uSunColor * 0.5 * pow(max(dot(refract(-V, -N, 0.75), uSunDir), 0.0), 40.0);
      vec3 silver = mix(uWaterDeep * 1.4, uWaterShallow * 1.2, 0.35 + 0.65 * smoothstep(-0.25, 0.3, N.x * 1.2 + N.z));
      vec3 col = mix(silver, skyC, window);
      col += vec3(0.9, 1.0, 1.0) * smoothstep(0.75, 0.95, n1 * n2 * 2.4) * 0.35;
      col *= 1.0 - uNight * 0.7;
      gl_FragColor = vec4(applyAtmosphere(col, vWPos), 1.0);
      return;
    }

    // ---- colour by depth, in bands
    float d1 = smoothstep(0.15, 1.6, depth), d2 = smoothstep(1.6, 8.0, depth), d3 = smoothstep(8.0, 36.0, depth);
    vec3 base = mix(uColShore, uColShallow, d1);
    base = mix(base, uColMid, d2);
    base = mix(base, uColDeep, d3);
    // storm and maelstrom darken the water
    float stormK = uStorm.w * (1.0 - smoothstep(uStorm.z * 0.6, uStorm.z * 1.1, length(vWPos.xz - uStorm.xy)));
    float maelK = 1.0 - smoothstep(${MAELSTROM.rWall.toFixed(1)}, ${(MAELSTROM.rOuter * 1.2).toFixed(1)}, mr);
    base = mix(base, vec3(0.03, 0.15, 0.25), max(stormK * 0.6, maelK * 0.7));

    // facet shading: each face catches the sun a little differently
    float f = dot(N, uSunDir) - uSunDir.y;
    float shade = 0.86 + 0.16 * smoothstep(-0.04, 0.02, f) + 0.14 * smoothstep(0.05, 0.09, f) - 0.1 * smoothstep(0.03, 0.09, -f);
    vec3 col = base * shade * (0.3 + 0.7 * (1.0 - uNight * 0.8)) * mix(vec3(1.0), uSunColor, 0.4);

    // wind you can see: long streaks sliding across the open water
    vec2 wuv = vec2(dot(vWPos.xz, vec2(0.8, 0.6)) * 0.008 - uSeaTime * 0.03, dot(vWPos.xz, vec2(-0.6, 0.8)) * 0.06);
    float streak = smoothstep(0.62, 0.8, texture2D(uNoiseTex, wuv).g) * smoothstep(0.5, 0.7, texture2D(uNoiseTex, wuv * vec2(0.35, 0.2) + 0.3).r);
    col += streak * 0.07 * smoothstep(6.0, 20.0, depth);

    // sky reflection + sun glints on whole facets
    vec3 R = reflect(-V, N);
    float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
    vec3 skyR = mix(uSkyHorizon, uSkyZenith, clamp(R.y * 1.5, 0.0, 1.0));
    col = mix(col, skyR, fres * 0.6);
    float gl = dot(R, uSunDir);
    float glint = smoothstep(0.985, 0.995, gl) * vFade + pow(max(gl, 0.0), 180.0) * (1.0 - vFade) * 1.5;
    float tw = step(0.93, fract(sin(dot(floor(vWPos.xz * 1.3), vec2(12.9898, 78.233))) * 43758.5453 + uSeaTime * 0.7));
    glint += tw * pow(max(gl, 0.0), 14.0) * 0.9;
    col += uSunColor * glint * (1.0 - uNight * 0.6) * 1.3;

    // ---- foam
    float shore = (1.0 - smoothstep(0.0, 0.32 + 0.4 * n1, depth)) * hasBed;
    float ph = depth * 0.7 + uSeaTime * 0.33 + n1 * 0.9;
    float lap = (1.0 - smoothstep(0.07, 0.16, abs(fract(ph) - 0.5))) * (1.0 - smoothstep(0.5, 3.4, depth)) * smoothstep(0.1, 0.5, depth) * hasBed;
    float crest = smoothstep(0.55, 0.85, vWave * 0.8 + (n2 - 0.5) * 0.55 + (uSwell - 1.0) * 0.25 + stormK * 0.4) * smoothstep(2.0, 9.0, depth) * vFade;
    // maelstrom spiral arms
    float th = atan(mp.y, mp.x);
    float arms = sin(th * 3.0 - log(max(mr, 1.0)) * 9.0 + uSeaTime * 1.4);
    float mael = maelK * smoothstep(0.35, 0.8, arms + (n1 - 0.5) * 1.2) * (0.5 + 0.5 * maelK);
    float foam = clamp(max(max(shore, lap * 0.85), max(crest, mael)), 0.0, 1.0);
    vec3 foamCol = mix(vec3(0.93, 0.98, 1.0), uSunColor, 0.25) * (0.45 + 0.6 * (1.0 - uNight * 0.75));
    col = mix(col, foamCol, foam);

    float alpha = mix(0.32, 0.93, smoothstep(0.0, 6.5, depth));
    alpha = mix(alpha, 0.97, d3);
    alpha = max(alpha, foam);
    alpha = max(alpha, fres * 0.8);
    gl_FragColor = vec4(applyAtmosphere(col, vWPos), alpha);
  }`;

const HT = (1 / (EXTENT * 2 / CELL + 1)).toFixed(7); // one texel of the height texture

/** the cel sea */
const SEA_FRAG_CEL = /* glsl */ `${SEA_FRAG_HEAD}
  uniform sampler2D uSeaTex;
  uniform vec3 uSpouts[4];
  ${SEA_CEL}
  void main() {
    vec2 P = vWPos.xz;
    vec2 mp = P - vec2(${MX}, ${MZ});
    float mr = length(mp);
    if (mr < ${(MAELSTROM.rWall - 0.4).toFixed(1)}) discard;
    if (uThrone.z > 0.5 && length(P - uThrone.xy) < uThrone.z) discard;

    vec3 toC = cameraPosition - vWPos;
    float dist = length(toC);
    vec3 V = toC / dist;
    float bottom = texture2D(uHeightTex, heightUV(P)).r;
    float hasBed = step(${(CEIL + 0.5).toFixed(1)}, bottom);
    float depth = max(vWPos.y - bottom, 0.0);
    // the shared noise once: two fields that drift with the wind
    vec3 nz = texture2D(uNoiseTex, P * 0.043 + vec2(uSeaTime * 0.011, uSeaTime * 0.007)).rgb;
    float n1 = nz.r, n2 = nz.g;
    // the swell: the five trains the boats ride, flattening toward the horizon and over a shoal
    float shoalK = 0.08 + 0.92 * smoothstep(0.2, 14.0, depth);
    float flatK = 1.0 - smoothstep(250.0, 1400.0, dist);
    vec2 gr = waveGrad(P, uSeaTime) * uSwell * shoalK * flatK;
    float wh = waveSum(P, uSeaTime) / WAVE_AMP * shoalK;

    // ---- wavelets, sized to the lens (law 5). foot: how far one pixel reaches over the water, as a length
    float vy = max(abs(V.y), 0.004);
    float foot = dist * inversesqrt(max(vy, 0.02));
    // the painter's size (it grows slower than distance: far waves are smaller on screen, but never specks),
    // and the floor: a wavelet is never under three pixels tall, so at the horizon it is a long dash
    float lv = max(max(0.45 * log2(foot * 0.05) - 0.7, log2(dist * ${(PX * 3.2 / 3.0).toFixed(6)} / vy)), -1.0);
    float l0 = floor(lv), lf = smoothstep(0.2, 0.8, lv - l0);
    float sA = exp2(-l0), sB = sA * 0.5;
    vec2 pA = P * sA, pB = P * sB;
    vec2 wA = texture2D(uNoiseTex, pA * 0.029 + 0.37).rg - 0.5;
    vec2 wB = texture2D(uNoiseTex, pB * 0.029 + 0.37).rg - 0.5;
    vec3 ch = mix(chopOct(pA + wA * 1.6, uSeaTime * sqrt(sA)), chopOct(pB + wB * 1.6, uSeaTime * sqrt(sB)), lf);

    if (uCamUnder > 0.5) {
      // ---- seen from below: Snell's window onto the sky, deep water mirrored outside it, and the wavelets
      // overhead drawn as they are from above, by the stroke: each crest a short bright dash where it lets the
      // sky through, a paler patch of water round it, small and crowded far off, long and few overhead
      vec3 N = normalize(vec3(-gr.x * 0.85 - ch.x * 0.3, 1.0, -gr.y * 0.85 - ch.y * 0.3));
      float c = max(dot(V, -N), 0.0);
      float we = clamp(fwidth(c) * 1.5, 0.01, 0.1);
      float window = smoothstep(0.69 - we, 0.69 + we, c);
      vec3 skyC = mix(uSkyHorizon, uSkyZenith, 0.5) * 1.25;
      vec3 silver = mix(uWaterDeep * 1.6, uWaterShallow, 0.22);
      vec3 col = mix(silver, mix(uWaterShallow * 1.1, skyC, 0.25), window * 0.7);
      float h = ch.z + (n1 - 0.5) * 0.3 + (n2 - 0.5) * 0.16;
      float he = clamp(fwidth(h) * 1.2, 0.012, 0.2);
      float lit = smoothstep(0.4 - he, 0.4 + he, h), dash = smoothstep(0.6 - he, 0.6 + he, h);
      // the sun through the water: a pool of light round where it stands, the dashes whitest inside it
      float sunK = pow(max(dot(refract(-V, -N, 0.75), uSunDir), 0.0), 12.0) * (1.0 - uNight);
      col = mix(col, mix(uWaterShallow * 1.2, skyC, 0.2), lit * 0.45);
      col += uSunColor * 0.35 * smoothstep(0.15, 0.7, sunK);
      col = mix(col, mix(vec3(0.8, 0.97, 1.0), vec3(1.0), sunK), dash * (0.62 + 0.38 * sunK));
      col *= 1.0 - uNight * 0.7;
      gl_FragColor = vec4(applyAtmosphere(col, vWPos), 1.0);
      return;
    }
    // gusts: slow fields a few hundred metres across; they gather the whitecaps and the wind's streaks
    vec3 big = texture2D(uNoiseTex, P * 0.0037 + vec2(uSeaTime * 0.0011, -uSeaTime * 0.0007)).rgb;

    // how far one pixel reaches over the water (m): the edge width of every stroke drawn inside a branch below,
    // where the GPU's own derivatives are not defined
    float fp = length(fwidth(P));

    // one smooth sea: the swell's slope and the wavelets'
    vec3 N = normalize(vec3(-gr.x * 0.85 - ch.x * 0.16, 1.0, -gr.y * 0.85 - ch.y * 0.16));

    // ---- colour by depth, in bands
    float d1 = smoothstep(0.02, 0.6, depth), d2 = smoothstep(1.6, 8.0, depth), d3 = smoothstep(7.0, 14.0, depth);
    // (the shelves end in a drop at 12 to 25 m: the deep colour is reached before it, or the drop draws its outline)
    // (the palette's shore mint was milk over sand: the shoal is turquoise from its first hand of water, and the
    // deep is cobalt, a step darker again toward the horizon)
    vec3 shallowC = mix(uColShallow, vec3(0.03, 0.6, 0.72), 0.55);
    vec3 deepC = mix(uColDeep, vec3(0.006, 0.125, 0.55), 0.7) * mix(1.0, 0.8, smoothstep(150.0, 900.0, dist));
    vec3 base = mix(mix(uColShore, shallowC, 0.6), shallowC, d1);
    base = mix(base, uColMid, d2);
    base = mix(base, deepC, d3);
    // storm and maelstrom darken the water
    float stormK = uStorm.w * (1.0 - smoothstep(uStorm.z * 0.6, uStorm.z * 1.1, length(P - uStorm.xy)));
    float maelK = 1.0 - smoothstep(${MAELSTROM.rWall.toFixed(1)}, ${(MAELSTROM.rOuter * 1.2).toFixed(1)}, mr);
    // the Maelstrom's bowl is one gradient that follows it down: deep blue at the rim, lit turquoise at the throat
    base = mix(base, vec3(0.012, 0.07, 0.24), stormK * 0.72);
    base = mix(base, mix(vec3(0.01, 0.14, 0.5), vec3(0.06, 0.66, 0.78), pow(maelK, 4.0)), smoothstep(0.0, 0.3, maelK));
    // its ridges: seven waves wound inward with the current, each breaking toward the mouth: a crisp white front,
    // feathers combed out behind it along the current, a dark trough ahead and lit water on its back. They are
    // tallest at the lip and thin to nothing out in the open sea; the lip itself is a pale sheet turning over
    float mael = 0.0, maelLace = 0.0;
    float armK = 1.0 - smoothstep(${MAELSTROM.rWall.toFixed(1)}, 128.0, mr);
    if (armK > 0.0) {
      float th = atan(mp.y, mp.x), lr = log(max(mr, 1.0));
      float sp = (7.0 * th - 14.0 * lr + uSeaTime * 0.9 + (n1 - 0.5) * 0.9 + (big.g - 0.5) * 2.4) * 0.15915494;
      float ridgeN = floor(sp + 0.5), c = sp - ridgeN;
      float hsh = fract(sin(mod(ridgeN, 7.0) * 12.9898 + 1.7) * 43758.5453);
      // each ridge swells and dies along its length, on its own beat
      float g = (0.25 + 1.25 * armK * armK) * smoothstep(0.0, 0.1, armK) * smoothstep(-0.55, 0.5, sin(th * 2.0 + hsh * 6.2832 + lr * 3.0 + uSeaTime * 0.25)) * (0.75 + 0.5 * hsh);
      // (whole turns of the texture round the circle, and its level set by hand: no seam where the angle wraps)
      float turn = th * 0.15915494 + uSeaTime * 0.03;
      float tl = log2(max(fp * 400.0 / mr, 1.0));
      float teeth = textureLod(uNoiseTex, vec2(turn * 3.0 + hsh, lr * 4.6), tl).r * 0.62 + textureLod(uNoiseTex, vec2(turn * 8.0, lr * 13.0 + hsh), tl + 1.5).g * 0.5;
      g = min(g, 0.72);
      mael = ridgeStroke(c, fp * 2.49 / mr, g, teeth);
      maelLace = smoothstep(0.015, 0.06, -c) * step(${(32 + 1.5).toFixed(1)}, mr);
      float trough = smoothstep(0.0, 0.05, c) * (1.0 - smoothstep(0.08, 0.3, c));
      float back = (1.0 - smoothstep(0.0, 0.4, -c)) * step(c, 0.0);
      base = mix(base, base * vec3(0.42, 0.56, 0.84), trough * 0.8 * min(g, 1.0));
      base = mix(base, vec3(0.16, 0.8, 0.84), back * 0.5 * min(g, 1.0));
      float lip = 1.0 - smoothstep(${MAELSTROM.rWall.toFixed(1)}, ${(MAELSTROM.rWall + 5).toFixed(1)}, mr);
      base = mix(base, vec3(0.42, 0.92, 0.9), lip * (0.45 + 0.4 * smoothstep(0.45, 0.7, teeth)));
      mael = max(mael, (1.0 - smoothstep(${(MAELSTROM.rWall + 0.2).toFixed(1)}, ${(MAELSTROM.rWall + 1.1).toFixed(1)}, mr + (teeth - 0.5) * 1.6)) * 0.95);
    }

    // ---- the surface painted as shapes. A face tilted away from the eye throws back the sky (light); one
    // tilted toward it shows the deep (dark); the sun lights the faces turned to it. The swell leans the
    // whole field, so its backs are crowded with light shapes and its fronts with dark ones
    vec2 vd = normalize(V.xz + 1e-5);
    float tone = dot(ch.xy, vd) - dot(ch.xy, uSunDir.xz) * 0.45 + dot(gr, vd) * 1.7 + (n2 - 0.5) * 0.06;
    float te = clamp(fwidth(tone) * 1.2, 0.012, 0.3);
    float hi = smoothstep(0.15 - te, 0.15 + te, tone), lo = 1.0 - smoothstep(-0.17 - te, -0.17 + te, tone);
    float hi2 = smoothstep(0.34 - te, 0.34 + te, tone);
    // a thin light line along each wavelet's ridge, near the lens
    float gpar = dot(ch.xy, vec2(0.8, 0.6));
    float rw = clamp(fwidth(gpar) * 1.4, 0.004, 0.08);
    float ridge = (1.0 - smoothstep(rw * 0.5, rw * 1.5, abs(gpar))) * smoothstep(0.5, 0.62, ch.z) * (1.0 - smoothstep(50.0, 220.0, dist));
    // clear water over a shoal carries less of it: there the bed and its net of light are the picture
    float chopK = 0.3 + 0.7 * smoothstep(0.6, 5.0, depth);
    // (far off and between the gusts the bands are quiet: from a height the sea is cobalt with soft darker reaches,
    // not a weave; its light faces are lighter water, not sky)
    float bandK = chopK * mix(1.0, 0.5, smoothstep(60.0, 400.0, dist)) * (0.5 + 0.9 * smoothstep(0.3, 0.7, big.r));
    vec3 lightC = mix(shallowC, uColMid * 1.3, smoothstep(40.0, 300.0, dist));
    base = mix(base, base * vec3(0.55, 0.7, 0.92), lo * 0.8 * bandK);
    base = mix(base, lightC, max(hi * 0.2 + hi2 * 0.18, ridge * 0.42) * bandK);
    // light through the high water: the swell's crests a step greener
    float crestLit = smoothstep(0.18, 0.3, wh + (ch.z - 0.35) * 0.35);
    base = mix(base, shallowC, 0.2 * crestLit * smoothstep(400.0, 80.0, dist));
    float shade = 0.9 + 0.14 * smoothstep(-0.35, 0.35, wh);
    vec3 col = base * shade * (0.3 + 0.7 * (1.0 - uNight * 0.5)) * mix(vec3(1.0), uSunColor, 0.4);

    // wind you can see: long pale slicks sliding across the open water, inside the gusts
    vec2 wuv = vec2(dot(P, vec2(0.8, 0.6)) * 0.008 - uSeaTime * 0.03, dot(P, vec2(-0.6, 0.8)) * 0.06);
    float streak = smoothstep(0.62, 0.8, texture2D(uNoiseTex, wuv).g) * smoothstep(0.45, 0.65, big.g);
    col += streak * 0.06 * smoothstep(6.0, 20.0, depth);

    // ---- sky reflection, and the sun
    vec3 R = reflect(-V, N);
    float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
    vec3 skyR = mix(uSkyHorizon, uSkyZenith, clamp(R.y * 1.5 + 0.3, 0.0, 1.0));
    // the sky lies on the faces that look away, and thinly: the troughs stay deep to the horizon
    col = mix(col, skyR, fres * (0.05 + 0.24 * hi));
    // each wavelet throws the sun back or does not: its image is ribbons on crests, a road when the sun is low
    vec3 Ns = normalize(vec3(-gr.x * 0.85 - ch.x * 0.7, 1.0, -gr.y * 0.85 - ch.y * 0.7));
    float sg = dot(reflect(-V, Ns), uSunDir);
    float ge = clamp(fwidth(sg) * 1.2, 0.0006, 0.01);
    float sunUp = smoothstep(-0.04, 0.03, uSunDir.y);
    float ribbon = smoothstep(0.988 - ge, 0.988 + ge, sg) * sunUp;
    // a low sun lays a road to the lens: on its bearing the faces that look away all carry it, close-set down
    // the middle and thinning to the sides
    float azd = 1.0 + dot(vd, normalize(uSunDir.xz + 1e-5));
    float road = (1.0 - smoothstep(0.002, 0.03, azd)) * (1.0 - smoothstep(0.22, 0.5, uSunDir.y)) * sunUp;
    float lowSun = 1.0 - smoothstep(0.22, 0.5, uSunDir.y);
    ribbon *= 1.0 - 0.45 * lowSun;
    if (road > 0.001) {
      // the road is short bright dashes with dark water between, not sheets: wavelets of a finer size carry it,
      // crowded down its middle
      vec3 c2 = chopOct(pA * 2.6 + wA * 1.6 + 7.3, uSeaTime * sqrt(sA) * 1.5);
      float t2 = dot(c2.xy, vd) * 0.9 + tone * 0.5;
      float e2 = clamp(te * 2.2, 0.012, 0.3);
      ribbon = max(ribbon, smoothstep(0.4 - e2, 0.4 + e2, t2 + road * 0.6));
    }
    float gt = glitter(P, dist, uSeaTime);
    float glint = ribbon * 1.05 + gt * (pow(max(dot(R, uSunDir), 0.0), 9.0) * 1.1 + (0.22 + 0.3 * (1.0 - d2) * hasBed) * smoothstep(0.05, 0.3, uSunDir.y) * smoothstep(0.2, 1.2, depth));
    // (a low sun's light on the water is gold, not the sky's pink)
    col += mix(uSunColor, vec3(1.0, 0.7, 0.28), 0.75 * lowSun) * glint * (1.0 - uNight * 0.6) * mix(1.5, 1.4, lowSun);

    // ---- the net of light on the bed, seen through clear water: it sits on the bed (the eye's ray is
    // followed down to it) and wriggles with the wavelets over it
    vec2 bedP = P - V.xz / max(V.y, 0.3) * depth * 0.7 + ch.xy * 0.2 + (nz.rg - 0.5) * 1.1;
    vec2 bdx = dFdx(bedP), bdy = dFdy(bedP);
    float netK = hasBed * smoothstep(0.1, 0.6, depth) * (1.0 - smoothstep(3.5, 8.0, depth)) * (1.0 - uNight * 0.55) * (1.0 - smoothstep(450.0, 1000.0, dist));
    if (netK > 0.004) {
      // (read by explicit gradients: only shoal pixels pay for the net)
      float nearK = 1.0 - smoothstep(35.0, 80.0, dist);
      // a fine net near the lens, a broad one far off: one read each, both only where they cross over
      float netN = 0.0, netF = 0.0;
      if (nearK > 0.0) netN = (1.0 - smoothstep(0.02, 0.09, textureGrad(uSeaTex, bedP * 0.14, bdx * 0.14, bdy * 0.14).r)) * nearK;
      if (nearK < 1.0) netF = (1.0 - smoothstep(0.03, 0.11, textureGrad(uSeaTex, bedP * 0.043 + 0.5, bdx * 0.043, bdy * 0.043).b)) * (1.0 - nearK);
      col += vec3(0.92, 1.0, 0.9) * max(netN, netF * 0.8) * 0.38 * netK;
    }

    // ---- foam: graphic shapes, each with a cause and a decay (§6.7). Only pixels that may carry foam read its
    // cells (bubbles about 0.4 m across) and run its strokes
    float cth = 0.25 - (uSwell - 1.0) * 0.16 - stormK * 0.3;
    float gust = wh * 0.8 + (big.r - 0.5) * 1.3 + (big.b - 0.5) * 0.9 + (n1 - 0.5) * 0.2;
    float cg = smoothstep(cth, cth + 0.34, gust) * (1.0 + stormK * 1.3) * smoothstep(2.0, 9.0, depth) * (1.0 - smoothstep(900.0, 2200.0, dist));
    bool atShore = hasBed > 0.5 && depth < 3.5;
    vec2 lzu = P * 0.19 + (nz.rg - 0.5) * 0.05;
    vec2 lzx = dFdx(lzu), lzy = dFdy(lzu);
    float lzg = 0.5;
    if (atShore || cg > 0.0 || armK > 0.0) lzg = textureGrad(uSeaTex, lzu, lzx, lzy).g;
    float laceV = lzg + (nz.b - 0.5) * 0.3;
    // the shore, in metres out from the waterline (depth over the bed's slope): a crisp scalloped line that
    // breathes, lace behind it thinning to its cell walls, and thin lines of wash running in
    float shore = 0.0;
    if (atShore) {
      vec2 hu = heightUV(P);
      vec2 bg = vec2(texture2D(uHeightTex, hu + vec2(${HT}, 0.0)).r, texture2D(uHeightTex, hu + vec2(0.0, ${HT})).r) - bottom;
      float sdm = depth / clamp(length(bg) * ${(1 / CELL).toFixed(3)}, 0.06, 1.5) + (n1 - 0.5) * 0.5;
      float breathe = 0.5 + 0.5 * sin(uSeaTime * 0.8 + big.r * 12.0 + n2 * 3.0);
      float px = dist * ${(PX * 1.4).toFixed(5)};
      float e0 = 0.14 + 0.2 * n2 + px, e1 = e0 + 0.8 + 1.1 * breathe;
      float line = 1.0 - smoothstep(e0, e0 + 0.04 + px, sdm);
      float thr = mix(0.1, 0.66, clamp((sdm - e0) / (e1 - e0), 0.0, 1.0));
      float lace = (1.0 - smoothstep(e1 - 0.1, e1, sdm)) * smoothstep(thr - 0.04, thr + 0.04, laceV);
      float q = sdm * 0.42 + uSeaTime * 0.2 + n1 * 1.4;
      float wash = (1.0 - smoothstep(0.02, 0.035 + px * 0.2, abs(fract(q) - 0.5))) * smoothstep(e1, e1 + 0.4, sdm) * (1.0 - smoothstep(4.0, 8.5, sdm)) * step(0.25, lzg) * smoothstep(0.3, 0.42, n2);
      shore = max(max(line, lace * 0.95), wash * 0.8);
    }
    // whitecaps: three wind trains break where the swell stands high inside a gust. Like the wavelets they are
    // sized to the lens (a far cap is a bigger cap, never a speck), and far off only the trains whose crests lie
    // across the view are drawn: a crest seen end-on is a scratch
    float crest = 0.0;
    if (cg > 0.0) {
      float wob = (n1 - 0.5) * 2.6 + (big.g - 0.5) * 4.0;
      // (seen from a height they are fewer and no bigger than they are: the lens is not skimming them)
      float farK = smoothstep(40.0, 150.0, dist), high = smoothstep(0.15, 0.45, vy), far = mix(2.1, 1.0, high);
      cg *= 1.0 - 0.45 * high * farK;
      float s0 = min(sA, 1.0), s1 = min(sB, 1.0), f1 = s0 > s1 ? lf : 0.0;
      crest = max(max(capTrain(P, vec2(0.921, 0.391), 0.4833, 1.31, 0.0, wob, s0, s1, f1, fp, cg, laceV, vd, farK, far),
                      capTrain(P, vec2(0.122, 0.993), 0.6392, 1.52, 2.0, wob * 0.7, s0, s1, f1, fp, cg * 0.85, laceV, vd, farK, far)),
                  capTrain(P, vec2(-0.799, 0.602), 0.5417, 1.4, 4.3, wob * 0.85, s0, s1, f1, fp, cg * 0.9, laceV, vd, farK, far));
    }
    // where a waterspout stands on the sea: churned white under it, torn rings of foam thrown out from its foot
    if (stormK > 0.0) {
      for (int i = 0; i < 4; i++) {
        vec3 sp = uSpouts[i];
        float d = length(P - sp.xy) / max(sp.z, 0.01);
        if (sp.z > 0.0 && d < 5.2) {
          float ring = fract(d * 0.8 - uSeaTime * 0.5 + n1 * 0.6);
          float rings = smoothstep(0.0, 0.1, ring) * (1.0 - smoothstep(0.2, 0.42, ring)) * (1.0 - smoothstep(1.4, 5.0, d)) * smoothstep(0.36, 0.5, n2 + (1.0 - d * 0.2) * 0.3);
          crest = max(crest, max(1.0 - smoothstep(0.75, 1.3, d + (n1 - 0.5) * 0.9), rings * 0.95));
        }
      }
    }
    // (the Maelstrom's white water is full of holes behind its front, like the shore's)
    mael *= mix(1.0, smoothstep(0.17, 0.25, laceV), maelLace);
    float foam = clamp(max(max(shore, crest), mael), 0.0, 1.0);
    vec3 foamCol = mix(vec3(0.93, 0.98, 1.0), uSunColor, 0.25) * (0.45 + 0.6 * (1.0 - uNight * 0.3));
    col = mix(col, foamCol, foam);

    // clear over the shoals, the bed showing through; closing with depth
    float alpha = 0.14 + 0.46 * smoothstep(0.03, 0.6, depth) + 0.3 * smoothstep(0.6, 3.5, depth);
    alpha = mix(alpha, 0.97, d3);
    alpha = max(alpha, foam);
    alpha = max(alpha, fres * 0.8);
    gl_FragColor = vec4(applyAtmosphere(col, vWPos), alpha);
  }`;

/** The sea: a grid of real waves under the lens, an apron out to the horizon. */
export function makeSeaSurface(seaU: Uniforms): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U, ...seaU, ...(LOOK_NEW ? { uSeaTex: { value: seaTex() }, uSpouts: SEA_SPOUTS } : {}) },
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    vertexShader: SEA_VERT,
    fragmentShader: LOOK_NEW ? SEA_FRAG_CEL : SEA_FRAG_OLD,
  });
  const m = new THREE.Mesh(seaGeometry(), mat);
  m.frustumCulled = false;
  m.renderOrder = 10;
  return m;
}

/** the faceted wall of \`?look=old\`, as it was */
const WALL_FRAG_OLD = /* glsl */ `
  uniform float uSeaTime, uSpin, uFlood;
  uniform sampler2D uNoiseTex;
  varying vec3 vWPos;
  varying vec2 vUv;
  ${TOON_PARS}
  void main() {
    vec3 N = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
    float t = uSeaTime;
    // streaks dragged round and down the wall
    vec2 suv = vec2(vUv.x * 6.0 + t * 0.16 * uSpin + vUv.y * 2.2 * uSpin, vUv.y * 1.6 - t * 0.05);
    float n = texture2D(uNoiseTex, suv).r;
    float n2 = texture2D(uNoiseTex, suv * vec2(2.0, 0.6) + 0.37).g;
    float streak = smoothstep(0.55, 0.75, n * 0.65 + n2 * 0.5);
    float depth = uSeaLevel - vWPos.y;
    vec3 base = mix(vec3(0.1, 0.62, 0.7), vec3(0.02, 0.16, 0.36), clamp(depth / 70.0, 0.0, 1.0));
    float facet = 0.85 + 0.3 * clamp(dot(N, normalize(vec3(0.4, 0.7, 0.3))), -1.0, 1.0);
    vec3 col = base * facet * (1.0 - uNight * 0.6);
    col = mix(col, vec3(0.9, 0.98, 1.0) * (1.0 - uNight * 0.5), streak * (0.55 + 0.45 * uSpin));
    // foam lip at the top, mist at the foot
    col = mix(col, vec3(0.95, 1.0, 1.0), smoothstep(0.03, 0.0, vUv.y) * 0.8);
    float alpha = mix(0.82, 0.96, streak);
    alpha *= smoothstep(1.0, 0.985, vUv.y) ;
    vec3 toP = vWPos - cameraPosition;
    float hf = 1.0 - exp(-length(toP) * uFogDensity);
    col = mix(col, uFogColor, hf * 0.8);
    gl_FragColor = vec4(col, alpha);
  }`;

/** The cel wall of standing water (the Maelstrom's throat, the Throne's column): a glassy sheet, pale at the lip
 *  and deep below, in three flat values by how it faces the lens, wound with strokes of white water that the
 *  spin drags round and down. Each stroke is its own length and width, blunt where it starts and drawn out to a
 *  point, its edges torn by the shared noise. */
const WALL_FRAG_CEL = /* glsl */ `
  uniform float uSeaTime, uSpin, uFlood, uCamUnder;
  uniform sampler2D uNoiseTex;
  varying vec3 vWPos;
  varying vec2 vUv, vRn, vCtr;
  varying vec3 vCd;
  ${TOON_PARS}
  float wh1(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
  /** strokes on \`lanes\` helices: \`pitch\` turns of winding down the wall, \`len\` strokes along it, half-width \`w\` of a lane */
  float strokes(vec2 uv, float lanes, float pitch, float len, float w, float speed, float tear) {
    float h = uv.x * lanes + (uv.y * pitch - uSeaTime * speed) * sign(uSpin) * lanes;
    float lane = floor(h), f = fract(h) - 0.5, r = wh1(lane + lanes * 3.0);
    float v = uv.y * len * (0.7 + 0.6 * r) - uSeaTime * speed * (1.0 + r) * 2.0 + r * 9.0;
    float k = floor(v), q = v - k, r2 = wh1(lane * 7.3 + k * 13.7);
    // blunt head, long pointed tail; two strokes in five are missing
    float taper = smoothstep(0.0, 0.08, q) * pow(1.0 - q, 1.1) * step(r2, 0.62);
    float e = clamp(fwidth(uv.x) * lanes * 0.8, 0.004, 0.2);
    float wid = w * taper * (0.5 + r2 * 1.4) * (0.55 + 0.9 * tear);
    return 1.0 - smoothstep(wid - e, wid + e, abs(f + (r - 0.5) * 0.4));
  }
  void main() {
    // a hole in the sea, not a glass standing on it: from over the water the wall's outer side is under the sea,
    // which writes no depth to hide it, so it is not drawn (its inner side is this mesh's front). In the water
    // or under the ceiling the column is seen from outside as it stands
    float outside = gl_FrontFacing ? 0.0 : 1.0;
    if (outside > 0.5 && uCamUnder < 0.5 && cameraPosition.y > ${CEIL.toFixed(1)}) discard;
    float t = uSeaTime;
    float n = texture2D(uNoiseTex, vec2(vUv.x * 6.0 + vUv.y * 2.2 * uSpin, vUv.y * 9.0 - t * 0.2)).r;
    float depth = uSeaLevel - vWPos.y;
    // glass: pale turquoise at the lip, through sea blue, to the deep
    vec3 base = mix(vec3(0.07, 0.66, 0.74), vec3(0.02, 0.3, 0.66), smoothstep(10.0, 40.0, depth));
    base = mix(base, vec3(0.01, 0.1, 0.34), smoothstep(40.0, 95.0, depth));
    // three flat values round the wall, by how it faces the lens: its far side lightest, darker toward each edge
    float face = abs(dot(normalize(vRn), vCd.xy)) + (n - 0.5) * 0.16;
    float fe = clamp(fwidth(face) * 1.5, 0.01, 0.1);
    vec3 col = base * (0.74 + 0.16 * smoothstep(0.42 - fe, 0.42 + fe, face) + 0.14 * smoothstep(0.82 - fe, 0.82 + fe, face)) * (1.0 - uNight * 0.6);
    // light water beside each stroke, then the white water itself
    float pale = strokes(vUv, 9.0, 0.42, 3.2, 0.34, 0.05, n);
    float white = max(strokes(vUv, 9.0, 0.42, 3.2, 0.2, 0.05, n), max(strokes(vUv, 17.0, 0.55, 4.6, 0.19, 0.07, n), strokes(vUv, 29.0, 0.3, 6.4, 0.15, 0.09, 1.0 - n)));
    // seen from outside, the far wall shows through the near one: its strokes wind the other way, so they are
    // kept faint (the two at full strength are a lattice); from inside the throat every wall is the near one
    float lone = max(vCd.z, step(${CEIL.toFixed(1)}, cameraPosition.y) * (1.0 - uCamUnder));
    float spinK = (0.55 + 0.45 * uSpin) * mix(mix(0.3, 1.0, outside), 1.0, lone);
    col = mix(col, mix(base, vec3(0.3, 0.9, 0.92), 0.5) * (1.0 - uNight * 0.5), pale * 0.6 * spinK);
    col = mix(col, vec3(0.92, 0.99, 1.0) * (1.0 - uNight * 0.5), white * spinK);
    // foam lip at the top
    float lipK = 1.0 - smoothstep(0.004, 0.014 + n * 0.02, vUv.y);
    col = mix(col, vec3(0.95, 1.0, 1.0), lipK * 0.85);
    float alpha = mix(0.86, 0.97, max(white, lipK));
    alpha *= smoothstep(1.0, 0.985, vUv.y);
    vec3 toP = vWPos - cameraPosition;
    float hf = 1.0 - exp(-length(toP) * uFogDensity);
    col = mix(col, uFogColor, hf * 0.8);
    gl_FragColor = vec4(col, alpha);
  }`;

/** A wall of standing/spinning water around a hole in the sea. Unit-radius if rBottom = 1. */
export function makeWaterWall(seaU: Uniforms, cx: number, cz: number, rBottom: number, rTop: number, yTopOffset: number, yBottom: number, spin: number): THREE.Mesh {
  const seg = 72, rows = 40;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows; // 0 top .. 1 bottom
    // a funnel's mouth: the wall leans in over the top two fifths of its height (it was a pipe with a rolled lip)
    const flare = LOOK_NEW ? Math.pow(1 - Math.min(t / 0.4, 1), 2.6) : Math.pow(1 - Math.min(t * 7, 1), 2);
    const r = rBottom + (rTop - rBottom) * flare;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      pos.push(Math.cos(a) * r, t, Math.sin(a) * r);
      uv.push(i / seg, t);
    }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
    const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1;
    if ((i + j) % 2 === 0) idx.push(a, c, d, a, d, b); else idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U, ...seaU, uTopOff: { value: yTopOffset }, uBottom: { value: yBottom }, uSpin: { value: spin }, uFlood: { value: 0 }, uTaper: { value: LOOK_NEW && spin > 0.5 ? 0.45 : 0 } },
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uSeaLevel, uTopOff, uBottom, uSeaTime, uSpin, uTaper;
      varying vec3 vWPos;
      varying vec2 vUv, vRn, vCtr;
      varying vec3 vCd;
      void main() {
        vec4 wp = modelMatrix * vec4(position.x, 0.0, position.z, 1.0);
        // which way the wall faces here, where the lens stands round it, and whether the lens is inside it
        vRn = position.xz;
        vCtr = modelMatrix[3].xz;
        vec2 toCam = cameraPosition.xz - vCtr;
        vCd = vec3(normalize(toCam + 1e-4), step(length(toCam), length(wp.xz - vCtr)));
        float top = uSeaLevel + uTopOff;
        wp.y = mix(top, uBottom, position.y);
        // the wall breathes
        float a = atan(position.z, position.x);
        float bulge = 1.0 + 0.012 * sin(a * 5.0 + uSeaTime * 1.7 * uSpin + position.y * 9.0) * step(0.02, position.y);
        // seen from over the sea and well outside it, the throat is drawn as a funnel: narrower the deeper it goes
        // (a lie of the lens: as a boat is drawn in, the wall stands back to where the fall really is)
        bulge *= 1.0 - uTaper * position.y * step(uSeaLevel + uTopOff, cameraPosition.y) * smoothstep(42.0, 70.0, length(toCam));
        wp.xz = (wp.xz - modelMatrix[3].xz) * bulge + modelMatrix[3].xz;
        vWPos = wp.xyz;
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: LOOK_NEW ? WALL_FRAG_CEL : WALL_FRAG_OLD,
  });
  const m = new THREE.Mesh(g, mat);
  m.position.set(cx, 0, cz);
  m.frustumCulled = false;
  m.renderOrder = 11;
  return m;
}

// The sea surface, the water ceiling over the Dry Deep, and the walls of standing water
// around the Maelstrom and the Throne. The vertex wave maths mirrors world/sea.ts exactly.

import * as THREE from 'three';
import { CEIL, MAELSTROM, THRONE } from '../world/layout';
import { WAVES, waveK, waveW } from '../world/sea';
import { HEIGHT_UV_GLSL } from './terrainMesh';
import { TOON_PARS, U } from './toon';
import { noiseTex } from './noiseTex';
import { LOOK_NEW, lk } from './look';

const GRID_CELL = 2.5;
const GRID_HALF = 80; // cells each side -> +-200 m of real waves
const GRID_R = GRID_CELL * GRID_HALF;
const FAR = 7000;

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
  float r = length(p - vec2(${MAELSTROM.x.toFixed(1)}, ${MAELSTROM.z.toFixed(1)}));
  float t = clamp((${MAELSTROM.rOuter.toFixed(1)} - r) / ${(MAELSTROM.rOuter - MAELSTROM.rWall).toFixed(1)}, 0.0, 1.0);
  return ${MAELSTROM.dishDepth.toFixed(1)} * pow(t, 2.2);
}
`;

// ---- the cel look's water (docs/LOOK.md "Water"; bible §6.6 trap: change only what it reads). The
// depth colour, the bands and the wave maths stay; what changes is the surface's normal (one smooth
// sea, no facets), the glitter, the foam's shapes and the light under it.
const SEA_CEL = /* glsl */ `
const float WAVE_AMP = ${WAVES.reduce((a, w) => a + w[3], 0).toFixed(3)};
float glitterCell(vec2 p, float t) {
  vec2 c = floor(p), q = fract(p) - 0.5;
  float h = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453);
  vec2 o = (vec2(h, fract(h * 17.3)) - 0.5) * 0.6;
  // each glint on its own clock
  float tw = smoothstep(0.7, 0.95, sin(t * (1.4 + h * 2.6) + h * 40.0));
  return (1.0 - smoothstep(0.05, 0.12, length(q - o))) * tw * step(0.3, h);
}
/** glitter: round glints scattered on the water; their cells grow with distance, so each is a few pixels at any range (law 5), never a square */
float glitter(vec2 xz, float dist, float t) {
  float lv = log2(max(dist, 5.0) * 0.2), s = exp2(-floor(lv));
  return mix(glitterCell(xz * s * 1.5, t), glitterCell(xz * s * 0.75 + 7.3, t), fract(lv));
}
/** foam from a cause (§6.7): one wave train's breaking line. \`ph\` is the train's phase; the stroke is crisp on the
 *  crest's leading side and trails lace behind it; \`g\` (0..1, how high the whole sea stands here) sets its width, so
 *  each stroke tapers to a point where the trains fall out of step. */
float crestLine(float ph, float g, float lace) {
  float c = fract(ph * 0.15915494 + 0.25) - 0.5;
  float e = clamp(fwidth(ph) * 0.2, 0.002, 0.03);
  float b = -c / max(g, 0.001);
  float core = 1.0 - smoothstep(0.014, 0.014 + e / max(g, 0.05), b);
  float trail = (1.0 - smoothstep(0.085, 0.1, b)) * smoothstep(-0.04, 0.04, (1.0 - b / 0.1) * 0.9 - lace);
  return (1.0 - smoothstep(0.0, e, c)) * max(core, trail * 0.92) * step(0.02, g);
}
/** an arm of the Maelstrom: a bold stroke on a spiral, crisp ahead, its trailing edge torn and a few islands of lace after it */
float armStroke(float ph, float g, float lace) {
  float c = fract(ph * 0.15915494 + 0.25) - 0.5;
  float e = clamp(fwidth(ph) * 0.2, 0.002, 0.03);
  float solid = 1.0 - smoothstep(0.1 * g - e, 0.1 * g + e, -c + (lace - 0.5) * 0.07);
  float torn = (1.0 - smoothstep(0.2 * g, 0.23 * g, -c)) * (1.0 - smoothstep(0.36, 0.4, lace));
  return (1.0 - smoothstep(0.0, e, c)) * max(solid, torn * 0.9) * step(0.02, g);
}
float crestFoam(vec2 p, float t, float g, float wob, float lace) {
  float f = 0.0;
  ${[1, 2, 0].map((i, j) => { const w = WAVES[i]; return `f = max(f, crestLine(${waveK(i).toFixed(6)} * (${w[0].toFixed(4)} * p.x + ${w[1].toFixed(4)} * p.y) - ${waveW(i).toFixed(6)} * t + wob * ${(1 - j * 0.3).toFixed(2)}, ${j === 2 ? 'max(g * 1.6 - 1.0, 0.0)' : j === 1 ? 'g * 0.9' : 'g'}, lace));`; }).join('\n  ')}
  return f;
}
`;

export const SEA_U = {
  uSeaTime: { value: 0 },
  uSwell: { value: 1 },
  uStorm: { value: new THREE.Vector4(0, 0, 90, 0) },
  uHeightTex: { value: null as THREE.Texture | null },
  uNoiseTex: { value: null as THREE.Texture | null },
  uGridOrigin: { value: new THREE.Vector2() },
  uColShore: { value: new THREE.Color(0x9ff5e3) },
  uColShallow: { value: new THREE.Color(0x35d9c9) },
  uColMid: { value: new THREE.Color(0x1396c9) },
  uColDeep: { value: new THREE.Color(0x0b4fa6) },
  uSkyZenith: { value: new THREE.Color(0x2f7fe0) },
  uSkyHorizon: { value: new THREE.Color(0xbfe6f5) },
  uThrone: { value: new THREE.Vector3(THRONE.x, THRONE.z, 0) },
  /** 1 when the camera is under the sea surface */
  uCamUnder: { value: 0 },
};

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

/** Shafts of sun under the surface (§6.6): cards hung from the water on a world lattice that wraps round the
 *  lens, turned to face it, falling along the bent light. One additive draw, shown only to a lens under the
 *  open sea by day; the Dry Deep never draws it. */
function makeShafts(): THREE.Mesh {
  const N = 18, pos: number[] = [], card: number[] = [], idx: number[] = [];
  let s = 4321;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < N; i++) {
    const c = [r() * 64, r() * 64, r(), r()];
    for (const [x, y] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) { pos.push(x, y, 0); card.push(...c); }
    idx.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aCard', new THREE.Float32BufferAttribute(card, 4));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uSunDir: U.uSunDir, uSunColor: U.uSunColor, uNight: U.uNight, uSeaLevel: U.uSeaLevel, uSeaTime: SEA_U.uSeaTime, uNoiseTex: SEA_U.uNoiseTex, uDeep: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec4 aCard;
      uniform vec3 uSunDir; uniform float uSeaLevel, uDeep;
      varying vec3 vUv; varying float vFade;
      void main() {
        // in the Dry Deep the same cards hang from the sea's ceiling on a lattice four times as wide
        float S = mix(1.0, 6.0, uDeep);
        vec2 o = mod(aCard.xy * S - cameraPosition.xz, 64.0 * S) - 32.0 * S;
        vec3 top = vec3(cameraPosition.x + o.x, mix(uSeaLevel - 0.05, ${(CEIL - 1.2).toFixed(1)}, uDeep), cameraPosition.z + o.y);
        vec3 down = normalize(vec3(-uSunDir.x * 0.55, -1.0, -uSunDir.z * 0.55));
        vec3 side = normalize(cross(down, vec3(o.x, 0.0, o.y) + vec3(0.001, 0.0, 0.0)));
        float len = (8.0 + 9.0 * aCard.w) * mix(1.0, 9.5, uDeep), w = (4.0 + 6.0 * aCard.z) * mix(1.0, 4.5, uDeep);
        vec3 wp = top + down * (position.y * len) + side * (position.x * w);
        vUv = vec3(position.x + 0.5, position.y, aCard.z * 7.0 + aCard.w * 3.0);
        float d = length(o) / S;
        // gone before the lattice wraps, and never a sheet against the lens
        vFade = (1.0 - smoothstep(20.0, 30.0, d)) * smoothstep(mix(2.5, 7.0, uDeep), mix(7.0, 14.0, uDeep), d) * mix(1.0, 1.5, uDeep);
        // seen from underneath, along its own length, a card is a wedge and not a beam: it goes
        vFade *= 1.0 - uDeep * smoothstep(0.55, 0.85, abs(dot(normalize(wp - cameraPosition), down)));
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunColor; uniform float uNight, uSeaTime, uDeep; uniform sampler2D uNoiseTex;
      varying vec3 vUv; varying float vFade;
      void main() {
        // each card carries two or three beams, drifting slowly
        float n = texture2D(uNoiseTex, vec2(vUv.x * 0.11 + vUv.z, uSeaTime * 0.006 + vUv.z * 0.37)).r;
        float beam = smoothstep(mix(0.5, 0.42, uDeep), mix(0.58, 0.62, uDeep), n) * smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        float a = beam * smoothstep(0.0, 0.06, vUv.y) * pow(clamp(1.0 - vUv.y, 0.0, 1.0), mix(1.4, 1.0, uDeep)) * vFade * (1.0 - uNight);
        gl_FragColor = vec4(mix(vec3(0.75, 1.0, 0.95), uSunColor, 0.5) * a * mix(0.34, 0.44, uDeep), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = 12; m.visible = false;
  return m;
}

export class Water {
  readonly shafts: THREE.Mesh | null = null;
  readonly sea: THREE.Mesh;
  readonly ceiling: THREE.Mesh;
  readonly maelWall: THREE.Mesh;
  readonly throneWall: THREE.Mesh;
  readonly group = new THREE.Group();

  constructor(heightTex: THREE.Texture) {
    SEA_U.uHeightTex.value = heightTex;
    SEA_U.uNoiseTex.value = noiseTex();

    const seaMat = new THREE.ShaderMaterial({
      uniforms: { ...U, ...SEA_U },
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      vertexShader: /* glsl */ `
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
        }`,
      fragmentShader: /* glsl */ `
        uniform float uSeaTime, uSwell, uCamUnder;
        uniform vec4 uStorm;
        uniform sampler2D uHeightTex, uNoiseTex;
        uniform vec3 uColShore, uColShallow, uColMid, uColDeep, uSkyZenith, uSkyHorizon, uThrone;
        varying vec3 vWPos;
        varying float vWave;
        varying float vFade;
        ${TOON_PARS}
        ${HEIGHT_UV_GLSL}
        ${WAVE_GLSL}
        ${lk(SEA_CEL)}
        void main() {
          vec2 mp = vWPos.xz - vec2(${MAELSTROM.x.toFixed(1)}, ${MAELSTROM.z.toFixed(1)});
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
          ${lk(/* glsl */ `// one smooth sea: the swell's own slope and the ripples, flattening toward the horizon
          N = normalize(mix(normalize(vec3(-gr.x * 0.85 - rp.x, 1.0, -gr.y * 0.85 - rp.y)), vec3(0.0, 1.0, 0.0), smoothstep(250.0, 1400.0, dist)));`,
          /* glsl */ `N = normalize(mix(Na, N, vFade));`)}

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
            ${lk(/* glsl */ `// the swell's bright net overhead, and the foam seen from under it as white flecks
            float cu = caustic(vWPos.xz * 0.2, uSeaTime * 0.7);
            col += vec3(0.85, 1.0, 1.0) * smoothstep(0.3, 0.42, cu) * 0.3 + vec3(1.0) * smoothstep(0.62, 0.66, n1 * n2 * 2.4) * 0.5;`,
            /* glsl */ `col += vec3(0.9, 1.0, 1.0) * smoothstep(0.75, 0.95, n1 * n2 * 2.4) * 0.35;`)}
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
          ${lk(/* glsl */ `// the Maelstrom's bowl is one gradient that follows it down: deep blue at the rim, lit turquoise at the throat
          base = mix(base, vec3(0.03, 0.15, 0.25), stormK * 0.6);
          base = mix(base, mix(vec3(0.02, 0.17, 0.46), vec3(0.1, 0.74, 0.8), pow(maelK, 2.6)), smoothstep(0.0, 0.3, maelK));`,
          /* glsl */ `base = mix(base, vec3(0.03, 0.15, 0.25), max(stormK * 0.6, maelK * 0.7));`)}

          // facet shading: each face catches the sun a little differently
          float f = dot(N, uSunDir) - uSunDir.y;
          float shade = 0.86 + 0.16 * smoothstep(-0.04, 0.02, f) + 0.14 * smoothstep(0.05, 0.09, f) - 0.1 * smoothstep(0.03, 0.09, -f);
          ${lk(/* glsl */ `// the swell painted as shapes: troughs a step deeper, the high water a step lighter and greener (light through the crest)
          float wh = waveSum(vWPos.xz, uSeaTime) / WAVE_AMP * (0.08 + 0.92 * smoothstep(0.2, 14.0, depth)) + (n2 - 0.5) * 0.12;
          float whE = clamp(fwidth(wh) * 1.5, 0.006, 0.05);
          shade *= 0.84 + 0.16 * smoothstep(-0.16 - whE, -0.16 + whE, wh) + 0.12 * smoothstep(0.2 - whE, 0.2 + whE, wh);
          base = mix(base, uColShallow, 0.22 * smoothstep(0.2 - whE, 0.2 + whE, wh) * smoothstep(250.0, 60.0, dist));`)}
          vec3 col = base * shade * (0.3 + 0.7 * (1.0 - uNight * ${lk('0.5', '0.8')})) * mix(vec3(1.0), uSunColor, 0.4);

          // wind you can see: long streaks sliding across the open water
          vec2 wuv = vec2(dot(vWPos.xz, vec2(0.8, 0.6)) * 0.008 - uSeaTime * 0.03, dot(vWPos.xz, vec2(-0.6, 0.8)) * 0.06);
          float streak = smoothstep(0.62, 0.8, texture2D(uNoiseTex, wuv).g) * smoothstep(0.5, 0.7, texture2D(uNoiseTex, wuv * vec2(0.35, 0.2) + 0.3).r);
          col += streak * 0.07 * smoothstep(6.0, 20.0, depth);

          // sky reflection + sun glints on whole facets
          vec3 R = reflect(-V, N);
          float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
          vec3 skyR = mix(uSkyHorizon, uSkyZenith, clamp(R.y * 1.5, 0.0, 1.0));
          col = mix(col, skyR, fres * ${lk('0.4', '0.6')});
          float gl = dot(R, uSunDir);
          ${lk(/* glsl */ `// the sun's own image, crisp and bent by the swell; round the path, glitter; a little glitter anywhere the sun is up
          float gt = glitter(vWPos.xz, dist, uSeaTime);
          // the sun's path: the ripples each throw the sun back or do not, so the path is dashes that the low lens lays flat
          vec2 gp = texture2D(uNoiseTex, vWPos.xz * 0.083 + vec2(uSeaTime * 0.021, -uSeaTime * 0.016)).rg + texture2D(uNoiseTex, vWPos.xz * 0.029 - vec2(uSeaTime * 0.008, uSeaTime * 0.011)).gr - 1.0;
          float gg = dot(reflect(-V, normalize(N + vec3(gp.x, 0.0, gp.y) * 0.85)), uSunDir);
          // a low sun lays a road to the lens: dashes on its bearing, close-set down the middle, thinning to the sides
          float az = 1.0 - dot(normalize(R.xz + 1e-5), normalize(uSunDir.xz + 1e-5));
          float road = (1.0 - smoothstep(0.003, 0.016, az)) * (1.0 - smoothstep(0.22, 0.5, uSunDir.y)) * smoothstep(-0.04, 0.03, uSunDir.y);
          float glint = road * smoothstep(0.0, 0.05, gp.x - 0.2 + 0.36 * (1.0 - az / 0.016)) * 1.1 + smoothstep(0.9935, 0.9955, gg) * 1.1 + gt * (pow(max(gl, 0.0), 9.0) * 1.1 + 0.22 * smoothstep(0.05, 0.3, uSunDir.y) * smoothstep(1.0, 6.0, depth));
          col += uSunColor * glint * (1.0 - uNight * 0.6) * 1.5;
          // the net of light on the bed, seen through shallow water (the bed's own caustics carry it deeper)
          col += vec3(0.92, 1.0, 0.9) * smoothstep(0.34, 0.5, caustic(vWPos.xz * 0.42, uSeaTime * 1.1)) * 0.3 * hasBed * smoothstep(0.3, 1.2, depth) * (1.0 - smoothstep(3.5, 9.0, depth)) * (1.0 - smoothstep(70.0, 190.0, dist)) * (1.0 - uNight * 0.55);`,
          /* glsl */ `float glint = smoothstep(0.985, 0.995, gl) * vFade + pow(max(gl, 0.0), 180.0) * (1.0 - vFade) * 1.5;
          float tw = step(0.93, fract(sin(dot(floor(vWPos.xz * 1.3), vec2(12.9898, 78.233))) * 43758.5453 + uSeaTime * 0.7));
          glint += tw * pow(max(gl, 0.0), 14.0) * 0.9;
          col += uSunColor * glint * (1.0 - uNight * 0.6) * 1.3;`)}

          // ---- foam
          ${lk(/* glsl */ `// graphic foam, each shape with a cause and a decay (§6.7). Lace: round holes that eat foam as it ages
          vec3 lz = texture2D(uNoiseTex, vWPos.xz * 0.21 + vec2(uSeaTime * 0.013, -uSeaTime * 0.009)).rgb;
          float hole = smoothstep(0.5, 0.56, lz.b), hole2 = smoothstep(0.42, 0.48, lz.g);
          // the shore: a crisp scalloped band that breathes, lace behind it, one thin wash line further out
          float edge = 0.26 + 0.42 * n1 + 0.1 * sin(uSeaTime * 0.9 + n2 * 6.0);
          float shore = (1.0 - smoothstep(edge - 0.035, edge, depth)) * hasBed;
          shore = max(shore, (1.0 - smoothstep(edge + 0.45, edge + 0.5, depth)) * (1.0 - hole) * 0.9 * hasBed);
          float ph = depth * 0.55 + uSeaTime * 0.3 + n1 * 0.9;
          float lap = (1.0 - smoothstep(0.035, 0.06, abs(fract(ph) - 0.5))) * (1.0 - smoothstep(0.9, 2.6, depth)) * smoothstep(0.5, 0.9, depth) * (1.0 - hole2) * hasBed;
          // crests: a cap where the swell stands highest now, and what it left a moment and two ago, breaking into lace
          // crests: each wave train breaks where the whole sea stands high: a stroke along the crest, crisp ahead, lace behind
          float cth = 0.3 - (uSwell - 1.0) * 0.16 - stormK * 0.25;
          float cg = smoothstep(cth, cth + 0.3, waveSum(vWPos.xz, uSeaTime) / WAVE_AMP + (n1 - 0.5) * 0.5);
          float crest = crestFoam(vWPos.xz, uSeaTime, cg, (n1 - 0.5) * 3.2 + (lz.r - 0.5) * 0.5, clamp((texture2D(uNoiseTex, vWPos.xz * 0.07 + vec2(uSeaTime * 0.01, 0.0)).g - 0.5) * 2.4 + 0.5, 0.0, 1.0));
          crest *= smoothstep(2.0, 9.0, depth) * (1.0 - smoothstep(350.0, 900.0, dist));`,
          /* glsl */ `float shore = (1.0 - smoothstep(0.0, 0.32 + 0.4 * n1, depth)) * hasBed;
          float ph = depth * 0.7 + uSeaTime * 0.33 + n1 * 0.9;
          float lap = (1.0 - smoothstep(0.07, 0.16, abs(fract(ph) - 0.5))) * (1.0 - smoothstep(0.5, 3.4, depth)) * smoothstep(0.1, 0.5, depth) * hasBed;
          float crest = smoothstep(0.55, 0.85, vWave * 0.8 + (n2 - 0.5) * 0.55 + (uSwell - 1.0) * 0.25 + stormK * 0.4) * smoothstep(2.0, 9.0, depth) * vFade;`)}
          // maelstrom spiral arms
          float th = atan(mp.y, mp.x);
          float arms = sin(th * 3.0 - log(max(mr, 1.0)) * 9.0 + uSeaTime * 1.4);
          ${lk(/* glsl */ `// its arms are strokes of breaking water on three spirals: crisp on the leading side, lace behind, each of its
          // own width, pointed where it starts out in the open sea and where the throat takes it
          float maelG = smoothstep(0.02, 0.4, maelK) * smoothstep(1.0, 0.82, maelK) * (1.0 + 0.45 * sin(th * 2.0 + 1.3 + uSeaTime * 0.2));
          float mael = armStroke(-(th * 3.0 - log(max(mr, 1.0)) * 5.0 + uSeaTime * 1.4) + (n1 - 0.5) * 1.3, maelG, clamp((texture2D(uNoiseTex, vWPos.xz * 0.05 + vec2(uSeaTime * 0.02, 0.0)).g - 0.5) * 2.4 + 0.5, 0.0, 1.0));`,
          /* glsl */ `float mael = maelK * smoothstep(0.35, 0.8, arms + (n1 - 0.5) * 1.2) * (0.5 + 0.5 * maelK);`)}
          float foam = clamp(max(max(shore, lap * 0.85), max(crest, mael)), 0.0, 1.0);
          vec3 foamCol = mix(vec3(0.93, 0.98, 1.0), uSunColor, 0.25) * (0.45 + 0.6 * (1.0 - uNight * ${lk('0.3', '0.75')}));
          col = mix(col, foamCol, foam);

          float alpha = mix(${lk('0.42', '0.32')}, 0.93, smoothstep(0.0, 6.5, depth));
          alpha = mix(alpha, 0.97, d3);
          alpha = max(alpha, foam);
          alpha = max(alpha, fres * 0.8);
          gl_FragColor = vec4(applyAtmosphere(col, vWPos), alpha);
        }`,
    });
    this.sea = new THREE.Mesh(seaGeometry(), seaMat);
    this.sea.frustumCulled = false;
    this.sea.renderOrder = 10;
    this.group.add(this.sea);

    // ---- the water ceiling over the Dry Deep: a slow, faceted underside of the sea
    const cg = new THREE.PlaneGeometry(640, 640, 64, 64);
    cg.rotateX(-Math.PI / 2);
    const ceilMat = new THREE.ShaderMaterial({
      uniforms: { ...U, ...SEA_U },
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      vertexShader: /* glsl */ `
        uniform float uSeaTime;
        varying vec3 vWPos;
        void main() {
          vec3 wp = position;
          wp.y = ${CEIL.toFixed(1)} + 0.9 * sin(wp.x * 0.071 + uSeaTime * 0.5) * cos(wp.z * 0.063 - uSeaTime * 0.37) + 0.5 * sin((wp.x + wp.z) * 0.13 + uSeaTime * 0.8);
          vWPos = wp;
          gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uSeaTime;
        uniform sampler2D uHeightTex, uNoiseTex;
        uniform vec3 uThrone, uSkyZenith, uSkyHorizon;
        varying vec3 vWPos;
        ${TOON_PARS}
        ${HEIGHT_UV_GLSL}
        void main() {
          if (length(vWPos.xz - vec2(${MAELSTROM.x.toFixed(1)}, ${MAELSTROM.z.toFixed(1)})) < ${MAELSTROM.rHole.toFixed(1)}) discard;
          if (uThrone.z > 0.5 && length(vWPos.xz - uThrone.xy) < uThrone.z) discard;
          if (texture2D(uHeightTex, heightUV(vWPos.xz)).r > ${(CEIL + 1.5).toFixed(1)}) discard;
          if (inTrench(vWPos.xz) > 0.5) discard;
          vec3 N = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
          if (N.y < 0.0) N = -N;
          float below = step(cameraPosition.y, vWPos.y);
          float day = 1.0 - uNight * 0.8;
          float ca = caustic(vWPos.xz * 0.11, uSeaTime * 0.7);
          float facet = 0.5 + 0.5 * clamp((N.x * 0.8 + N.z * 0.6) * 9.0, -1.0, 1.0);
          // from below: a luminous, moving sky of water
          vec3 deepC = mix(vec3(0.03, 0.2, 0.42), vec3(0.08, 0.5, 0.66), facet);
          vec3 lightC = vec3(0.55, 0.95, 0.95);
          // the sun's glow through the sea, right overhead-ish
          vec2 sunXZ = cameraPosition.xz + uSunDir.xz / max(uSunDir.y, 0.25) * (vWPos.y - cameraPosition.y);
          float sunGlow = exp(-length(vWPos.xz - sunXZ) * 0.012);
          vec3 colB = deepC * (0.35 + 0.65 * day) + lightC * (ca * 0.9 + sunGlow * 0.55) * day + vec3(0.1, 0.2, 0.45) * uNight * (0.4 + ca);${lk(/* glsl */ `
          {
            // §6.6 the underside drawn: a broad net of light that carries to the far ceiling, a fine one overhead,
            // over water that is lighter and darker in slow patches
            // three sizes of ripple (critic r4 F1: it was all one size): ribbons of lighter water tens of metres wide,
            // a broad net, a middle net, and the fine one overhead; a line is white at its core and where nets cross
            float cd = length(vWPos.xz - cameraPosition.xz);
            float nA = caustic(vWPos.xz * 0.026 + 3.1, uSeaTime * 0.3);
            // the middle net doubles its cell with each doubling of distance, so the far vault between the
            // spires is still rippled and never a flat band
            float lod = max(log2(cd / 120.0), 0.0), l0 = floor(lod);
            float sc = 0.057 * exp2(-l0);
            float nM = mix(caustic(vWPos.zx * sc - 1.7, uSeaTime * 0.45), caustic(vWPos.zx * sc * 0.5 - 1.7, uSeaTime * 0.45), smoothstep(0.55, 1.0, lod - l0));
            float nF = ca * (1.0 - smoothstep(50.0, 150.0, cd));
            // the broad net is bands of lighter water; the middle and fine nets are the thin white lines,
            // each fold lighter toward its line and deeper in its hollow
            float broad = smoothstep(0.3, 0.7, nA);
            float fold = pow(nM, 0.3);
            float core = max(smoothstep(0.7, 0.88, nM), smoothstep(0.7, 0.86, nF) * 0.8);
            float knot = smoothstep(0.45, 0.66, min(nA, nM)) + smoothstep(0.93, 0.995, nM) * 0.6;
            float net = core * 0.8;
            float sw = texture2D(uNoiseTex, vWPos.xz * 0.0035 + vec2(uSeaTime * 0.002, 0.0)).r;
            float rb = texture2D(uNoiseTex, vWPos.zx * 0.0017 + vec2(0.31, uSeaTime * 0.0013)).g;
            float ribbon = 1.0 - smoothstep(0.02, 0.09, abs(rb - 0.5));
            vec3 dC = mix(vec3(0.03, 0.34, 0.6), vec3(0.1, 0.66, 0.78), smoothstep(0.32, 0.68, sw));
            dC = mix(dC, vec3(0.16, 0.76, 0.86), max(ribbon * 0.25, broad * 0.22));
            dC *= 0.8 + 0.42 * smoothstep(0.25, 0.85, fold);
            colB = dC * (0.35 + 0.65 * day) + (lightC * (net * 0.8 + sunGlow * 0.45) + vec3(0.9, 1.0, 1.0) * knot * 0.4) * day + vec3(0.1, 0.2, 0.45) * uNight * (0.4 + net);
          }`)}
          // from above (diving): a shimmer far below
          vec3 colA = mix(uWaterDeep, vec3(0.3, 0.8, 0.85), ca * 0.8 + 0.1);
          vec3 col = mix(colA, colB, below);
          float alpha = mix(0.55 + ca * 0.4, 0.9, below);
          vec3 outC = mix(applyAtmosphere(col, vWPos), col, below * 0.75);
          gl_FragColor = vec4(outC, alpha);
        }`,
    });
    this.ceiling = new THREE.Mesh(cg, ceilMat);
    this.ceiling.frustumCulled = false;
    this.ceiling.renderOrder = 9;
    this.group.add(this.ceiling);

    this.maelWall = makeWaterWall(MAELSTROM.x, MAELSTROM.z, MAELSTROM.rHole, MAELSTROM.rWall, -MAELSTROM.dishDepth, MAELSTROM.floorY, 1.0);
    this.group.add(this.maelWall);
    this.throneWall = makeWaterWall(THRONE.x, THRONE.z, 1, 1.04, 0, THRONE.floorY, 0.25);
    this.throneWall.visible = false;
    this.group.add(this.throneWall);
    if (LOOK_NEW) this.group.add(this.shafts = makeShafts());
  }

  /** Call every frame. */
  update(camera: THREE.Camera, seaTime: number, camUnder: boolean): void {
    SEA_U.uSeaTime.value = seaTime;
    SEA_U.uCamUnder.value = camUnder ? 1 : 0;
    const snap = GRID_CELL * 2;
    SEA_U.uGridOrigin.value.set(Math.round(camera.position.x / snap) * snap, Math.round(camera.position.z / snap) * snap);
    const inDeep = camera.position.y < CEIL;
    // draw the farther sheet first
    this.sea.renderOrder = inDeep ? 8 : 10;
    this.ceiling.renderOrder = inDeep ? 10 : 8;
    // from the dry floor of the Deep the surface is never in sight (the ceiling, the roots and the water walls stand between)
    if (LOOK_NEW) this.sea.visible = !inDeep || camUnder;
    if (this.shafts) {
      this.shafts.visible = (inDeep || camUnder) && U.uNight.value < 0.85;
      (this.shafts.material as THREE.ShaderMaterial).uniforms.uDeep.value = inDeep ? 1 : 0;
    }
  }

  /** Open or close the Throne column. radius 0 hides it. */
  setThrone(radius: number, flooded: boolean): void {
    SEA_U.uThrone.value.z = flooded ? 0 : radius;
    this.throneWall.visible = radius > 0.5;
    this.throneWall.scale.set(Math.max(radius, 0.01), 1, Math.max(radius, 0.01));
    (this.throneWall.material as THREE.ShaderMaterial).uniforms.uFlood.value = flooded ? 1 : 0;
  }
}

/** A wall of standing/spinning water around a hole in the sea. Unit-radius if rBottom = 1. */
function makeWaterWall(cx: number, cz: number, rBottom: number, rTop: number, yTopOffset: number, yBottom: number, spin: number): THREE.Mesh {
  const seg = 72, rows = 40;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows; // 0 top .. 1 bottom
    const flare = Math.pow(1 - Math.min(t * 7, 1), 2);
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
    uniforms: { ...U, ...SEA_U, uTopOff: { value: yTopOffset }, uBottom: { value: yBottom }, uSpin: { value: spin }, uFlood: { value: 0 } },
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uSeaLevel, uTopOff, uBottom, uSeaTime, uSpin;
      varying vec3 vWPos;
      varying vec2 vUv;
      void main() {
        vec4 wp = modelMatrix * vec4(position.x, 0.0, position.z, 1.0);
        float top = uSeaLevel + uTopOff;
        wp.y = mix(top, uBottom, position.y);
        // the wall breathes
        float a = atan(position.z, position.x);
        float bulge = 1.0 + 0.012 * sin(a * 5.0 + uSeaTime * 1.7 * uSpin + position.y * 9.0) * step(0.02, position.y);
        wp.xz = (wp.xz - modelMatrix[3].xz) * bulge + modelMatrix[3].xz;
        vWPos = wp.xyz;
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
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
      }`,
  });
  const m = new THREE.Mesh(g, mat);
  m.position.set(cx, 0, cz);
  m.frustumCulled = false;
  m.renderOrder = 11;
  return m;
}

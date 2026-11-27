// The sea surface, the water ceiling over the Dry Deep, and the walls of standing water
// around the Maelstrom and the Throne. The vertex wave maths mirrors world/sea.ts exactly.

import * as THREE from 'three';
import { CEIL, MAELSTROM, THRONE } from '../world/layout';
import { WAVES, waveK, waveW } from '../world/sea';
import { HEIGHT_UV_GLSL } from './terrainMesh';
import { TOON_PARS, U } from './toon';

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

function makeNoiseTex(): THREE.DataTexture {
  const S = 128;
  const data = new Uint8Array(S * S * 4);
  // tiling value noise, two octaves in R, a different field in G
  const grid = (n: number, seed: number) => {
    const g = new Float32Array(n * n);
    let s = seed;
    for (let i = 0; i < g.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; g[i] = s / 4294967296; }
    return (u: number, v: number) => {
      const x = u * n, y = v * n;
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const a = g[(iy % n) * n + (ix % n)], b = g[(iy % n) * n + ((ix + 1) % n)];
      const c = g[((iy + 1) % n) * n + (ix % n)], d = g[((iy + 1) % n) * n + ((ix + 1) % n)];
      return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
    };
  };
  const a1 = grid(8, 1), a2 = grid(16, 2), a3 = grid(32, 3), b1 = grid(6, 4), b2 = grid(24, 5);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S;
    const r = a1(u, v) * 0.5 + a2(u, v) * 0.3 + a3(u, v) * 0.2;
    const g = b1(u, v) * 0.6 + b2(u, v) * 0.4;
    const o = (y * S + x) * 4;
    data[o] = r * 255; data[o + 1] = g * 255; data[o + 2] = a3(u, v) * 255; data[o + 3] = 255;
  }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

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

export class Water {
  readonly sea: THREE.Mesh;
  readonly ceiling: THREE.Mesh;
  readonly maelWall: THREE.Mesh;
  readonly throneWall: THREE.Mesh;
  readonly group = new THREE.Group();

  constructor(heightTex: THREE.Texture) {
    SEA_U.uHeightTex.value = heightTex;
    SEA_U.uNoiseTex.value = makeNoiseTex();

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
          float chop = sin(uSeaTime * (1.1 + hsh * 0.9) + hsh * 6.2831) * 0.13 * (0.35 + 0.65 * shoal) * fade * (0.6 + 0.4 * swell);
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
          vec3 colB = deepC * (0.35 + 0.65 * day) + lightC * (ca * 0.9 + sunGlow * 0.55) * day + vec3(0.1, 0.2, 0.45) * uNight * (0.4 + ca);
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

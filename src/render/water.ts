// The water as one thing the game holds: the sea's surface and the walls of standing water round the
// Maelstrom and the Throne (both built in seaSurface.ts, lane W), the water ceiling over the Dry Deep
// and the shafts of sun under it (here, lane V).

import * as THREE from 'three';
import { CEIL, MAELSTROM, THRONE } from '../world/layout';
import { HEIGHT_UV_GLSL } from './terrainMesh';
import { TOON_PARS, U } from './toon';
import { noiseTex } from './noiseTex';
import { LOOK_NEW, lk } from './look';
import { SEA_GRID_SNAP, makeSeaSurface, makeWaterWall } from './seaSurface';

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

    this.sea = makeSeaSurface(SEA_U);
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

    this.maelWall = makeWaterWall(SEA_U, MAELSTROM.x, MAELSTROM.z, MAELSTROM.rHole, MAELSTROM.rWall, -MAELSTROM.dishDepth, MAELSTROM.floorY, 1.0);
    this.group.add(this.maelWall);
    this.throneWall = makeWaterWall(SEA_U, THRONE.x, THRONE.z, 1, 1.04, 0, THRONE.floorY, 0.25);
    this.throneWall.visible = false;
    this.group.add(this.throneWall);
    if (LOOK_NEW) this.group.add(this.shafts = makeShafts());
  }

  /** Call every frame. */
  update(camera: THREE.Camera, seaTime: number, camUnder: boolean): void {
    SEA_U.uSeaTime.value = seaTime;
    SEA_U.uCamUnder.value = camUnder ? 1 : 0;
    const snap = SEA_GRID_SNAP;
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

// Life in the sea that is the Deep's sky, seen from the floor: schools of fish, mantas, and now and then a whale's
// shadow the length of a street. Flat shapes against the lit ceiling, one draw, moved in the vertex shader.
import * as THREE from 'three';
import { CEIL } from '../../world/layout';
import { rng } from '../../world/noise';
import { U } from '../toon';
import { LANTERN_PARS } from './lanternGlsl';

const FISH = 0, MANTA = 1, WHALE = 2;
/** [middle x, z, how wide it circles, m/s, fish in the school]: each school keeps to its own piece of sky */
const SCHOOLS: readonly [number, number, number, number, number][] = [
  [-78, 92, 34, 3.2, 26], [-140, -30, 30, -3.6, 20], [0, 10, 52, 4, 30], [70, 50, 34, -3, 20], [40, -110, 40, 3.4, 22], [-20, 168, 36, -3.4, 24], [-150, 150, 40, 3, 18], [170, -180, 34, 3.6, 18], [-120, -140, 36, 3.2, 20],
];
const MANTAS: readonly [number, number, number, number][] = [[-60, 60, 66, 4.6], [60, 110, 58, -4.2], [-110, -90, 60, 5], [110, -60, 50, -4.4]];
const WHALES: readonly [number, number, number, number][] = [[-40, 40, 78, 3.4], [70, -30, 112, -3.8], [-110, 60, 130, 3.1]];

export function skyLife(): THREE.Mesh {
  const R = rng(5150), path: number[] = [], kind: number[] = [], off: number[] = [];
  const add = (x: number, z: number, r: number, v: number, k: number, size: number, ph: number, dr: number, dy: number): void => { path.push(x, z, r, v / r); kind.push(k, size, ph); off.push(dr, dy); };
  for (const [x, z, r, v, n] of SCHOOLS) { const ph = R() * 6.283; for (let i = 0; i < n; i++) { const a = (R() + R() - 1) * 19, b = (R() + R() - 1) * 10; add(x, z, r, v, FISH, 2.4 + R() * 1.5, ph + a / r, b, -R() * 1.6); } }
  for (const [x, z, r, v] of MANTAS) { const ph = R() * 6.283; for (let i = 0; i < 3; i++) add(x, z, r, v, MANTA, 4.6 - i * 0.7, ph - (i * 8 * Math.sign(v)) / r, (i % 2 ? 1 : -1) * i * 3.4, -0.4); }
  for (const [x, z, r, v] of WHALES) { const ph = R() * 6.283; add(x, z, r, v, WHALE, 17, ph, 0, 0); add(x, z, r, v, WHALE, 7, ph - (15 * Math.sign(v)) / r, 9, 0); }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aPath', new THREE.InstancedBufferAttribute(new Float32Array(path), 4));
  g.setAttribute('aKind', new THREE.InstancedBufferAttribute(new Float32Array(kind), 3));
  g.setAttribute('aOff', new THREE.InstancedBufferAttribute(new Float32Array(off), 2));
  g.instanceCount = kind.length / 3;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uLanterns: U.uLanterns, uFogDensity: U.uFogDensity }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec4 aPath; attribute vec3 aKind; attribute vec2 aOff;
      uniform float uTime;
      varying vec2 vP; varying vec3 vK; varying float vD;
      ${LANTERN_PARS}
      void main() {
        float a = aPath.w * uTime + aKind.z, r = aPath.z + aOff.x + 1.2 * sin(uTime * 0.5 + aKind.z * 9.0);
        // the circle is never quite one: a second, slower turn pulls it about
        vec2 c = aPath.xy + vec2(sin(uTime * 0.031 + aPath.x), cos(uTime * 0.027 + aPath.y)) * 14.0;
        vec2 p = c + vec2(sin(a), cos(a)) * r, fw = vec2(cos(a), -sin(a)) * sign(aPath.w), sd = vec2(-fw.y, fw.x);
        vP = position.xz; vK = vec3(aKind.xy, uTime * (aKind.x < 0.5 ? 7.0 : aKind.x < 1.5 ? 1.9 : 0.9) + aKind.z * 20.0);
        p += fw * position.z * aKind.y + sd * position.x * aKind.y;
        vec3 w = vec3(p.x, ${(CEIL - 1.9).toFixed(1)} + aOff.y - skySag(p, uTime), p.y);
        vD = length(w - cameraPosition);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uFogDensity;
      varying vec2 vP; varying vec3 vK; varying float vD;
      void main() {
        // the shape, z along the body with the head at +1; under 0 is inside
        float d; vec2 p = vP;
        if (vK.x < 0.5) {
          p.x += 0.13 * sin(vK.z - p.y * 2.6) * (0.55 - p.y * 0.45);
          d = length(vec2(p.x / 0.27, (p.y - 0.22) / 0.72)) - 1.0; d *= 0.27;
          float t = -p.y - 0.42; d = min(d, max(abs(p.x) - 0.36 * clamp(t / 0.5, 0.0, 1.0), max(-t, t - 0.34 - abs(p.x) * 0.5)));
        } else if (vK.x < 1.5) {
          float flap = 0.86 + 0.1 * sin(vK.z); p.x /= flap;
          d = abs(p.x) * 0.62 + abs(p.y - 0.16 + 0.55 * abs(p.x) * abs(p.x)) - 0.5;
          d = min(d, max(abs(p.x) - 0.022, abs(p.y + 0.6) - 0.36));
        } else {
          p.x += 0.05 * sin(vK.z - p.y * 1.7) * (0.8 - p.y);
          float u = p.y; float w = u > 0.3 ? 0.21 * sqrt(max(0.0, 1.0 - pow((u - 0.3) / 0.68, 2.0))) : 0.21 * pow(clamp((u + 0.92) / 1.22, 0.0, 1.0), 0.8);
          d = max(abs(p.x) - max(w, 0.018), abs(u) - 0.98);
          float ax = abs(p.x); // flukes, swept back, and two long fins
          d = min(d, max(ax - 0.34, abs(u + 0.84 + ax * 0.34) - 0.1 * (1.0 - ax / 0.36)));
          d = min(d, max(ax - 0.5, abs(u - 0.34 + (ax - 0.16) * 0.95) - 0.075 * (1.0 - ax / 0.56)));
        }
        float soft = max(fwidth(d), vK.x > 1.5 ? 0.02 : 0.004);
        float k = 1.0 - smoothstep(-soft, soft, d);
        if (k < 0.02) discard;
        float far = 1.0 - exp(-vD * uFogDensity * 0.6);
        gl_FragColor = vec4(mix(vec3(0.004, 0.1, 0.3), vec3(0.02, 0.3, 0.5), far), k * (vK.x > 1.5 ? 0.66 : 0.8) * (1.0 - far * 0.35));
      }`,
  });
  const m = new THREE.Mesh(g, mat); m.name = 'deep-sky-life'; m.frustumCulled = false; m.renderOrder = 11;
  return m;
}

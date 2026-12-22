// Glasswater's rainbow: where three falls come down there is always spray, and the Deep's one bow stands in it.
import * as THREE from 'three';
import { U } from '../toon';
import { ADD } from './light';

const AT = { x: -152, z: -30, r: 40, yaw: 1.12 };

export function makeRainbow(floor: (x: number, z: number) => number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 72, 1, -0.12, Math.PI + 0.24), new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uNight: U.uNight }, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...ADD,
    vertexShader: 'varying vec2 vP; varying vec3 vW; void main() { vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `
      uniform float uTime, uNight; varying vec2 vP; varying vec3 vW;
      vec3 hue(float h) { return clamp(abs(fract(h + vec3(0.0, 0.6667, 0.3333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
      void main() {
        float t = clamp((length(vP) - 0.8) / 0.2, 0.0, 1.0);
        // seven flat bands, violet inside and red outside, as a bow is drawn; each eases a little into the next
        float s = (1.0 - t) * 6.0; s = floor(s) + smoothstep(0.55, 1.0, fract(s));
        float a = smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.94, t);
        a *= smoothstep(-0.12, 0.3, vP.y) * (0.86 + 0.14 * sin(atan(vP.y, vP.x) * 9.0 + uTime * 0.35));
        a *= smoothstep(9.0, 34.0, length(vW - cameraPosition)); // (walk up to it and it is not there)
        gl_FragColor = vec4(hue(s / 6.0 * 0.76) * a * 0.4 * (1.0 - uNight * 0.6), 0.0);
      }`,
  }));
  m.name = 'rainbow';
  m.position.set(AT.x, floor(AT.x, AT.z) - 1, AT.z); m.rotation.y = AT.yaw; m.scale.setScalar(AT.r); m.renderOrder = 12;
  return m;
}

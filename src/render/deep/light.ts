// Light as a drawn thing, for the Deep's own set pieces: a soft disc, and a shaft that stands to the ceiling.
import * as THREE from 'three';
import { U } from '../toon';

/** light laid over the picture: added, and the scene's own alpha (which says what a pixel is) left alone */
export const ADD = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;

/** a soft disc of light with one drawn edge: a halo, a pool on the ground */
export function glowDisc(color: number): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color) }, uK: { value: 1 } }, transparent: true, depthWrite: false, ...ADD,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uC; uniform float uK; varying vec2 vP; void main() { float r = length(vP); float k = 0.55 * pow(max(0.0, 1.0 - r), 1.6) + 0.28 * (1.0 - smoothstep(0.5, 0.53, r)); gl_FragColor = vec4(uC * k * uK, 0.0); }',
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
}

/** a shaft of light, foot at the origin, 1 m tall and up to 1 m in radius until scaled: warm at the foot, sea-white at the top */
export function lightShaft(foot = 0xffc25c, head = 0x80f2ff): THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial> {
  const g = new THREE.CylinderGeometry(1, 0.5, 1, 20, 1, true); g.translate(0, 0.5, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uK: { value: 1 }, uTime: U.uTime, uA: { value: new THREE.Color(foot) }, uB: { value: new THREE.Color(head) } }, transparent: true, depthWrite: false, ...ADD,
    vertexShader: 'varying vec3 vN, vV; varying float vH; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vV = cameraPosition - w.xyz; vN = vec3(normal.x, 0.0, normal.z); vH = position.y; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform float uK, uTime; uniform vec3 uA, uB; varying vec3 vN, vV; varying float vH; void main() { float f = abs(dot(normalize(vN), normalize(vec3(vV.x, 0.0, vV.z)))); float k = 0.22 * smoothstep(0.2, 0.26, f) + 0.4 * smoothstep(0.8, 0.86, f); k *= (0.92 + 0.08 * sin(vH * 40.0 - uTime * 3.0)) * smoothstep(0.0, 0.03, vH); gl_FragColor = vec4(mix(uA, uB, smoothstep(0.1, 0.8, vH)) * k * uK, 0.0); }',
  });
  return new THREE.Mesh(g, mat);
}

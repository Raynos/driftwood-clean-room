// Contact (bible §2.4): a soft dark disc on the ground under every figure, so feet meet the
// sand, the decks and the Deep's floor. One InstancedMesh, one draw, multiplied into the frame
// (no GTAO: it fails on WebGL with hand-written shaders). Under `?look=old` it is not built.

import * as THREE from 'three';
import { CEIL } from '../world/layout';

/** Disc radius for a figure of half-width `half` (bible §2.4's values). */
export function discRadius(half: number): number { return Math.max(0.42, Math.min(1.8, half * 1.3 + 0.2)); }
/** How much of the disc is left when the feet are `up` metres over the ground: gone by 2.5 m. */
export function discLift(up: number): number { const t = 1 - Math.max(0, up) / 2.5; return t <= 0 ? 0 : t * t; }

type GroundAt = (x: number, z: number, y: number) => number;
interface Rest { x: number; y: number; z: number; gy: number; nx: number; nz: number }

const VERT = /* glsl */ `
attribute float aK;
varying vec2 vP;
varying float vK;
varying float vDeep;
void main() {
  vP = position.xz;
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vK = aK;
  vDeep = step(wp.y, ${(CEIL - 0.5).toFixed(1)});
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
// the frame is multiplied by this: 1 at the rim, 0.62 at the core under open sky, 0.8 under the
// sea's ceiling (less sky to hide), leaning blue so the shade stays coloured
const FRAG = /* glsl */ `
varying vec2 vP;
varying float vK;
varying float vDeep;
void main() {
  float core = (1.0 - smoothstep(0.04, 0.5, length(vP))) * vK;
  vec3 dark = mix(vec3(0.57, 0.61, 0.72), vec3(0.76, 0.79, 0.88), vDeep);
  gl_FragColor = vec4(mix(vec3(1.0), dark, core), 1.0);
}`;

export class ContactDiscs {
  readonly mesh: THREE.InstancedMesh;
  private k: THREE.InstancedBufferAttribute;
  private n = 0;
  private rest = new WeakMap<object, Rest>();
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private up = new THREE.Vector3(0, 1, 0);
  private nrm = new THREE.Vector3();
  private pos = new THREE.Vector3();
  private scl = new THREE.Vector3();

  constructor(private groundAt: GroundAt, private cap = 96) {
    const geo = new THREE.CircleGeometry(0.5, 16);
    geo.rotateX(-Math.PI / 2);
    this.k = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
    this.k.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aK', this.k);
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      // dst * src; the scene target's alpha (the bloom mark, look.ts) is left as it was
      blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -5; // first of the blended things: under water, mist and effects
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  begin(): void { this.n = 0; }

  /** A figure with its feet at (x, y, z). `who` keys the cached ground under it; `k` scales the disc (fades, distance). */
  add(who: object, x: number, y: number, z: number, half: number, k = 1): void {
    if (this.n >= this.cap || k <= 0.02) return;
    let r = this.rest.get(who);
    if (!r || Math.abs(r.x - x) + Math.abs(r.z - z) > 0.12 || Math.abs(r.y - y) > 0.25) {
      // the ground under the feet and its tilt, from two more reads (a deck's edge reads flat)
      const gy = this.groundAt(x, z, y + 0.4), gx = this.groundAt(x + 0.5, z, y + 0.4), gz = this.groundAt(x, z + 0.5, y + 0.4);
      const flat = Math.abs(gx - gy) > 0.6 || Math.abs(gz - gy) > 0.6;
      r = { x, y, z, gy, nx: flat ? 0 : -(gx - gy) / 0.5, nz: flat ? 0 : -(gz - gy) / 0.5 };
      this.rest.set(who, r);
    }
    const s = k * discLift(y - r.gy);
    if (s <= 0.02) return;
    const rad = discRadius(half);
    this.nrm.set(r.nx, 1, r.nz).normalize();
    this.q.setFromUnitVectors(this.up, this.nrm);
    this.pos.set(x, r.gy + 0.03, z);
    this.m.compose(this.pos, this.q, this.scl.set(rad * 2, 1, rad * 2));
    this.mesh.setMatrixAt(this.n, this.m);
    this.k.setX(this.n, Math.min(1, s));
    this.n++;
  }

  end(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.k.needsUpdate = true;
  }
}

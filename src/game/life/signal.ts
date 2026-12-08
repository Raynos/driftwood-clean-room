// A happening calls: a pillar of light over it that reads from 150 m and more (no fog, drawn
// over the haze), and a flare that climbs out of it every few seconds and bursts. One draw for
// the pillar; the flares are vfx particles.

import * as THREE from 'three';
import { PT, type Vfx } from '../../render/vfx';

/** the colour each kind of happening calls in */
export const SIGNAL_COLOR: Record<string, number> = {
  ghosts: 0x8ff0ff, raid: 0xff5a3a, swarm: 0xffc84a, dig: 0xffe08a, race: 0x5fe8c8, storm: 0xb8a8ff, whale: 0x9ad8ff,
};
const HEIGHT = 140;
const FLARE_EVERY = 6;

export class Signal {
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  private t = 0;
  private flareT = 0;
  private flares: { x: number; y: number; z: number; vy: number; t: number }[] = [];
  private color = new THREE.Color();

  constructor(private vfx: Vfx) {
    const geo = new THREE.CylinderGeometry(1.2, 2.4, HEIGHT, 14, 1, true);
    geo.translate(0, HEIGHT / 2, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color() }, uTime: { value: 0 }, uA: { value: 0 } },
      vertexShader: /* glsl */ `
        varying float vH; varying vec3 vN; varying vec3 vV; varying vec2 vAxis;
        void main() {
          vAxis = vec2(modelMatrix[3].x, modelMatrix[3].z);
          vH = position.y / ${HEIGHT.toFixed(1)};
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vN = normalize(mat3(modelMatrix) * normal);
          vV = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uTime; uniform float uA;
        varying float vH; varying vec3 vN; varying vec3 vV;
        varying vec2 vAxis;
        void main() {
          float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.6);
          float fade = (1.0 - smoothstep(0.15, 1.0, vH)) * smoothstep(0.0, 0.02, vH);
          float band = 0.75 + 0.25 * sin(vH * 40.0 - uTime * 3.0);
          // fades away as the camera comes up to it (from inside it would wash out the screen)
          float near = smoothstep(5.0, 16.0, distance(cameraPosition.xz, vAxis));
          float a = uA * fade * band * (0.35 + 0.65 * rim) * near;
          gl_FragColor = vec4(uColor * (1.2 + 0.6 * (1.0 - vH)), a);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 5;
  }

  /** show over (x, y, z) in the colour of `kind`; `on` false fades it out */
  update(dt: number, on: boolean, x: number, y: number, z: number, kind: string, ceiling = Infinity): void {
    this.t += dt;
    const u = this.mat.uniforms;
    u.uTime.value = this.t;
    u.uA.value = Math.max(0, Math.min(1, u.uA.value + (on ? dt : -dt) * 1.5));
    this.mesh.visible = u.uA.value > 0.01;
    if (on) {
      this.color.set(SIGNAL_COLOR[kind] ?? 0xffe08a);
      (u.uColor.value as THREE.Color).copy(this.color);
      this.mesh.position.set(x, y, z);
      // under the island the pillar stops at the ceiling
      this.mesh.scale.set(1, Math.max(0.1, Math.min(1, (ceiling - y) / HEIGHT)), 1);
      this.flareT -= dt;
      if (this.flareT <= 0) { this.flareT = FLARE_EVERY; this.flares.push({ x, y: y + 2, z, vy: 34, t: 0 }); }
    }
    // flares: a bright point that climbs with a trail, then bursts
    for (let i = this.flares.length - 1; i >= 0; i--) {
      const f = this.flares[i];
      f.t += dt; f.y += f.vy * dt; f.vy -= 12 * dt;
      this.vfx.p(PT.glow, f.x, f.y, f.z, 0, 0, 0, 0.5, this.color, 1.6, 0.4);
      if (f.vy < 4 || f.y > Math.min(ceiling - 2, y + 60)) {
        this.vfx.burst({ x: f.x, y: f.y, z: f.z }, { type: PT.star, n: 22, color: this.color.getHex(), color2: 0xffffff, speed: [6, 12], life: [0.9, 1.6], size: [0.5, 0.9], gravity: 3, drag: 1.2 });
        this.flares.splice(i, 1);
      }
    }
  }
}

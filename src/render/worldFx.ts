// Moving world dressing that is not a Site: falling water in the Dry Deep, bubble risers, lift vines.

import * as THREE from 'three';
import { CEIL } from '../world/layout';
import type { Terrain } from '../world/terrain';
import { DEEP_FALLS } from './sitesDeep';
import { PT, type Vfx } from './vfx';

const COLUMN_VERT = /* glsl */ `varying vec2 vUv; varying vec3 vW;
  void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

/** Falling (or rising) streaks on a tube. uDir: -1 falls, +1 rises. */
const COLUMN_FRAG = /* glsl */ `varying vec2 vUv; varying vec3 vW;
  uniform float uT; uniform float uDir; uniform float uLen; uniform vec3 uA; uniform vec3 uB; uniform float uAlpha; uniform float uCols;
  float h(float n){ return fract(sin(n * 127.1) * 43758.5453); }
  void main(){
    float col = floor(vUv.x * uCols);
    float sp = 0.55 + h(col) * 0.9;
    float y = vUv.y * uLen * (0.6 + h(col + 9.0) * 0.8) - uDir * uT * sp + h(col + 3.0) * 7.0;
    float f = fract(y);
    float streak = step(0.42 + h(col + floor(y)) * 0.3, f);
    float edge = smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
    float a = (0.34 + streak * 0.5) * edge * uAlpha;
    gl_FragColor = vec4(mix(uA, uB, streak), a);
    #include <colorspace_fragment>
  }`;

function columnMat(a: number, b: number, len: number, dir: number, cols: number, alpha: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: COLUMN_VERT, fragmentShader: COLUMN_FRAG,
    uniforms: { uT: { value: 0 }, uDir: { value: dir }, uLen: { value: len }, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uAlpha: { value: alpha }, uCols: { value: cols } },
  });
}

export interface RiserSpec { x: number; z: number; r: number; y0: number; y1: number }

export class WorldFx {
  private mats: THREE.ShaderMaterial[] = [];
  private falls: { x: number; y: number; z: number; r: number }[] = [];
  private risers: RiserSpec[] = [];
  private t = 0; private acc = 0;
  readonly group = new THREE.Group();

  constructor(scene: THREE.Scene, terrain: Terrain, private vfx: Vfx) {
    scene.add(this.group);
    // Glasswater Falls: the sea leaks through its own floor
    for (const [x, z, r] of DEEP_FALLS) {
      const y0 = terrain.lowerAt(x, z) + 0.2, hh = CEIL - y0;
      const m = columnMat(0x4fc8f0, 0xf4ffff, hh / (r * 5), -1, 18, 0.95);
      const g = new THREE.CylinderGeometry(r * 0.8, r, hh, 14, 1, true);
      const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y0 + hh / 2, z); mesh.renderOrder = 12;
      this.group.add(mesh); this.mats.push(m);
      // inner brighter core
      const m2 = columnMat(0xbff4ff, 0xffffff, hh / (r * 3), -1, 9, 0.8);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.4, r * 0.55, hh, 9, 1, true), m2); core.position.copy(mesh.position); core.renderOrder = 12;
      this.group.add(core); this.mats.push(m2);
      this.falls.push({ x, y: y0, z, r });
    }
  }

  /** Bubble columns that carry you up out of the Dry Deep. */
  addRisers(list: readonly RiserSpec[]): void {
    for (const r of list) {
      const hh = r.y1 - r.y0;
      const m = columnMat(0x7ffff0, 0xffffff, hh / (r.r * 4), 1, 12, 0.5);
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r.r, r.r * 1.25, hh, 12, 1, true), m); mesh.position.set(r.x, r.y0 + hh / 2, r.z); mesh.renderOrder = 12;
      this.group.add(mesh); this.mats.push(m);
      // a ring of glow stones marks the foot
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r.r * 1.3, 0.18, 5, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 2.2, 2.1) }));
      ring.rotation.x = Math.PI / 2; ring.position.set(r.x, r.y0 + 0.2, r.z); this.group.add(ring);
      this.risers.push(r);
    }
  }

  update(dt: number, cam: THREE.Vector3): void {
    this.t += dt; this.acc += dt;
    for (const m of this.mats) m.uniforms.uT.value = this.t;
    this.group.visible = cam.y < CEIL + 30;
    if (this.acc < 0.05) return;
    this.acc = 0;
    for (const f of this.falls) {
      if (Math.abs(cam.x - f.x) + Math.abs(cam.z - f.z) > 110 || cam.y > CEIL) continue;
      for (let i = 0; i < 3; i++) { const a = Math.random() * 6.283, d = Math.random() * f.r * 1.3; this.vfx.p(PT.puff, f.x + Math.cos(a) * d, f.y + 0.4, f.z + Math.sin(a) * d, Math.cos(a) * (2 + Math.random() * 3), 1.5 + Math.random() * 2.5, Math.sin(a) * (2 + Math.random() * 3), 0.7 + Math.random() * 0.6, 0xbfeaff, 0.22, 0.85, 0.5, 1.6, false); }
      const a = Math.random() * 6.283; this.vfx.p(PT.drop, f.x + Math.cos(a) * f.r, f.y + 0.5, f.z + Math.sin(a) * f.r, Math.cos(a) * 4, 5 + Math.random() * 4, Math.sin(a) * 4, 0.9, 0xffffff, 0.16, 0.04, 14, 0.4, false);
    }
    for (const r of this.risers) {
      if (Math.abs(cam.x - r.x) + Math.abs(cam.z - r.z) > 90) continue;
      const a = Math.random() * 6.283, d = Math.random() * r.r;
      this.vfx.bubbles(r.x + Math.cos(a) * d, r.y0 + Math.random() * Math.min(40, r.y1 - r.y0), r.z + Math.sin(a) * d, 2, 0.6);
    }
  }
}

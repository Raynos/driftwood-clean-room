// VFX: GPU-animated particles (two draw calls), weapon trails, ground telegraphs, lightning.
// Everything is hard-edged and bright to sit with the faceted world.

import * as THREE from 'three';
import type { TelegraphShape } from '../sim/api';
import { U } from './toon';

/** `c` most of the way to white by k, for the hot middle of a coloured burst */
const mixWhite = (c: number, k: number): number => new THREE.Color(c).lerp(new THREE.Color(0xffffff), k).getHex();

export const enum PT { glow = 0, diamond = 1, ring = 2, streak = 3, star = 4, puff = 5, bubble = 6, drop = 7, /** a drawn drop of spray: a tapering dash along its flight */ fleck = 8 }

export interface Burst {
  type: PT; n: number; color: number; color2?: number;
  /** speed range and upward bias */
  speed: [number, number]; up?: number;
  /** cone: direction + spread (radians); omit for a sphere */
  dir?: THREE.Vector3; spread?: number;
  life: [number, number]; size: [number, number]; sizeEnd?: number;
  gravity?: number; drag?: number;
  /** spawn radius */
  radius?: number;
  additive?: boolean;
}

const VS = /* glsl */ `
  attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; attribute vec4 iD;
  uniform float uNow; uniform float uAspect;
  varying vec2 vUv; varying vec4 vCol; varying float vType; varying float vAge;
  void main() {
    float age = uNow - iA.w, life = iB.w;
    float k = clamp(age / max(life, 0.001), 0.0, 1.0);
    float alive = step(0.0, age) * step(age, life);
    float drag = iD.w;
    float tt = drag > 0.0 ? (1.0 - exp(-drag * age)) / drag : age;
    vec3 p = iA.xyz + iB.xyz * tt + vec3(0.0, -0.5 * iD.z * age * age, 0.0);
    vec3 vel = iB.xyz * exp(-drag * age) + vec3(0.0, -iD.z * age, 0.0);
    float type = iC.w;
    float size = mix(iD.x, iD.y, type == 2.0 ? 1.0 - (1.0 - k) * (1.0 - k) : k) * alive;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    size *= smoothstep(0.5, 2.8, -mv.z);
    vec2 q = position.xy;
    if (type == 3.0) {
      // streak: stretch along the screen-space velocity
      vec3 vv = (viewMatrix * vec4(vel, 0.0)).xyz;
      vec2 d = normalize(vv.xy + vec2(0.0001));
      float len = 1.0 + length(vv) * 0.09;
      q = d * q.x * len + vec2(-d.y, d.x) * q.y * 0.28;
    } else if (type == 8.0) {
      vec3 vv = (viewMatrix * vec4(vel, 0.0)).xyz;
      vec2 d = normalize(vv.xy + vec2(0.0001));
      q = d * q.x * (1.0 + length(vv.xy) * 0.22) + vec2(-d.y, d.x) * q.y * 0.62;
    } else if (type == 1.0 || type == 4.0) {
      float a = iA.w * 37.0 + age * (fract(iA.w * 13.7) - 0.5) * 9.0;
      q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
    }
    mv.xy += q * size;
    gl_Position = projectionMatrix * mv;
    vUv = position.xy; vCol = vec4(iC.rgb, 1.0); vType = type; vAge = k;
  }`;
const FS = /* glsl */ `
  varying vec2 vUv; varying vec4 vCol; varying float vType; varying float vAge;
  uniform float uAdd;
  void main() {
    float r = length(vUv), a = 0.0;
    vec3 c = vCol.rgb;
    float fade = 1.0 - smoothstep(0.55, 1.0, vAge);
    if (vType < 0.5) { a = pow(max(1.0 - r, 0.0), 2.0) * fade; }
    else if (vType < 1.5) { a = step(abs(vUv.x) + abs(vUv.y), 0.95) * step(vAge, 0.999); c *= 0.8 + 0.4 * step(vUv.y, vUv.x); }
    else if (vType < 2.5) { float w = 0.04 * (1.0 - vAge) + 0.01; a = step(abs(r - (1.0 - w)), w) * (1.0 - vAge); }
    else if (vType < 3.5) { a = step(abs(vUv.x) * 0.6 + abs(vUv.y), 0.9) * fade; }
    else if (vType < 4.5) { a = step(sqrt(abs(vUv.x)) + sqrt(abs(vUv.y)), 1.0) * (1.0 - vAge * vAge); c += 0.5 * step(r, 0.2); }
    else if (vType < 5.5) { a = step(r, 0.95) * (1.0 - smoothstep(0.35, 1.0, vAge)) * 0.85; c *= 0.82 + 0.3 * step(0.0, vUv.y - vUv.x * 0.4 - 0.1); }
    else if (vType < 6.5) { a = (step(abs(r - 0.82), 0.1) * 0.75 + step(length(vUv - vec2(-0.35, 0.35)), 0.16)) * fade; }
    else if (vType > 7.5) { float w = 0.8 * sqrt(max(0.0, 1.0 - vUv.x * vUv.x)) * smoothstep(-1.1, 0.7, vUv.x); a = 1.0 - smoothstep(w - 0.14, w, abs(vUv.y)); a *= fade; }
    else { a = step(r, 0.9) * fade; c *= 0.85 + 0.3 * step(0.2, vUv.y); }
    if (a < 0.01) discard;
    gl_FragColor = vec4(c * mix(1.0, a, uAdd), mix(a, 1.0, uAdd));
    // light laid over the frame, not summed into it: on bright sand a sum is white whatever the effect's colour
    if (uAdd > 0.5) gl_FragColor = vec4(c * a * 0.85, a * 0.6);
  }`;

class ParticleLayer {
  readonly mesh: THREE.Mesh;
  private A: THREE.InstancedBufferAttribute; private B: THREE.InstancedBufferAttribute; private C: THREE.InstancedBufferAttribute; private D: THREE.InstancedBufferAttribute;
  private head = 0; private dirty = false;
  readonly mat: THREE.ShaderMaterial;
  constructor(private cap: number, additive: boolean) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const mk = () => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.A = mk(); this.B = mk(); this.C = mk(); this.D = mk();
    for (let i = 0; i < cap; i++) this.A.array[i * 4 + 3] = -1e6;
    g.setAttribute('iA', this.A); g.setAttribute('iB', this.B); g.setAttribute('iC', this.C); g.setAttribute('iD', this.D);
    g.instanceCount = cap;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: FS, uniforms: { uNow: { value: 0 }, uAspect: { value: 1 }, uAdd: { value: additive ? 1 : 0 } },
      transparent: true, depthWrite: false, blending: THREE.NormalBlending, premultipliedAlpha: additive,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = additive ? 12 : 11;
  }
  add(now: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, r: number, g: number, b: number, type: number, s0: number, s1: number, grav: number, drag: number): void {
    const i = this.head * 4; this.head = (this.head + 1) % this.cap;
    const A = this.A.array, B = this.B.array, C = this.C.array, D = this.D.array;
    A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = now;
    B[i] = vx; B[i + 1] = vy; B[i + 2] = vz; B[i + 3] = life;
    C[i] = r; C[i + 1] = g; C[i + 2] = b; C[i + 3] = type;
    D[i] = s0; D[i + 1] = s1; D[i + 2] = grav; D[i + 3] = drag;
    this.dirty = true;
  }
  flush(now: number): void {
    this.mat.uniforms.uNow.value = now;
    if (this.dirty) { this.A.needsUpdate = this.B.needsUpdate = this.C.needsUpdate = this.D.needsUpdate = true; this.dirty = false; }
  }
}

// ---- weapon trail -----------------------------------------------------------------
export class Trail {
  readonly mesh: THREE.Mesh;
  private pos: Float32Array; private al: Float32Array; private N = 22;
  private pts: { b: THREE.Vector3; t: THREE.Vector3; time: number }[] = [];
  private mat: THREE.ShaderMaterial;
  active = false; life = 0.16;
  constructor(color = 0xffffff) {
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(this.N * 2 * 3); this.al = new Float32Array(this.N * 2 * 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aK', new THREE.BufferAttribute(this.al, 2).setUsage(THREE.DynamicDrawUsage));
    const idx: number[] = [];
    for (let i = 0; i < this.N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) } },
      vertexShader: `attribute vec2 aK; varying vec2 vK; void main(){ vK = aK; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 uColor; varying vec2 vK; void main(){ float edge = smoothstep(0.55, 1.0, vK.x); float a = vK.y * (0.25 + 0.75 * edge) * step(0.02, vK.y); vec3 c = mix(uColor, vec3(1.0), edge * 0.7) * (0.6 + 1.2 * edge); gl_FragColor = vec4(c * a * 1.3, 1.0); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 13;
  }
  setColor(c: number): void { (this.mat.uniforms.uColor.value as THREE.Color).set(c); }
  /** Feed the blade's base and tip (world space) every frame. */
  update(now: number, base: THREE.Vector3, tip: THREE.Vector3): void {
    if (this.active) {
      this.pts.unshift({ b: base.clone(), t: tip.clone(), time: now });
    }
    while (this.pts.length && (now - this.pts[this.pts.length - 1].time > this.life || this.pts.length > this.N)) this.pts.pop();
    const n = this.pts.length;
    for (let i = 0; i < this.N; i++) {
      const p = this.pts[Math.min(i, n - 1)];
      const o = i * 6, k = i * 4;
      if (!p) { this.pos.fill(0, o, o + 6); this.al[k + 1] = this.al[k + 3] = 0; continue; }
      const a = i < n ? Math.max(0, 1 - (now - p.time) / this.life) : 0;
      this.pos[o] = p.b.x; this.pos[o + 1] = p.b.y; this.pos[o + 2] = p.b.z; this.pos[o + 3] = p.t.x; this.pos[o + 4] = p.t.y; this.pos[o + 5] = p.t.z;
      this.al[k] = 0; this.al[k + 1] = a; this.al[k + 2] = 1; this.al[k + 3] = a;
    }
    const g = this.mesh.geometry;
    g.attributes.position.needsUpdate = true; g.attributes.aK.needsUpdate = true;
    this.mesh.visible = n > 1;
  }
}

// ---- telegraph decals --------------------------------------------------------------
interface Decal {
  mesh: THREE.Mesh; t: number; dur: number; follow: THREE.Vector3 | null; base: THREE.Vector3; ring: boolean; hold: number;
  /** shape-local (x, z) of every vertex, so the shape can be laid on the ground again as its owner turns and steps */
  local: Float32Array; yaw: number; aim: (() => number) | null; cx: number; cz: number;
  /** per vertex: 1 on the ground, 0 where the walk out could not follow it (a sheet hanging off a ledge) */
  on: Float32Array;
}
const DECAL_FS = /* glsl */ `
  uniform float uK; uniform vec3 uColor; uniform float uRing; uniform float uOut;
  varying vec2 vP; // x: radial 0..1 (or along), y: 0..1 across (unused for circle)
  varying float vOn;
  void main() {
    float r = vP.x;
    float rim = step(0.93, r);
    float fill = step(r, uK);
    // §9.3: the outline and the sweeping front carry the warning; the fill stays a tint, so the hero and the
    // foe's body read through it (it was 0.16 + 0.3: a close cone painted a third of a phone frame red)
    float a = 0.06 + fill * 0.12 + rim * 0.55 + step(abs(r - uK), 0.03) * 0.5;
    if (uRing > 0.5) a = 0.75 * step(abs(vP.y - 0.5), 0.5);
    a *= (1.0 - uOut) * smoothstep(0.5, 1.0, vOn);
    vec3 c = uColor * (1.0 + rim * 0.6 + uOut * 2.0);
    gl_FragColor = vec4(c, a);
  }`;

// ---- lightning ---------------------------------------------------------------------
interface Bolt { a: THREE.Vector3; b: THREE.Vector3; t: number; dur: number; w: number; color: THREE.Color; seed: number }

export class Vfx {
  readonly group = new THREE.Group();
  private add: ParticleLayer; private alpha: ParticleLayer;
  now = 0;
  private decals: Decal[] = [];
  private bolts: Bolt[] = [];
  private boltMesh: THREE.InstancedMesh; private boltColors: Float32Array;
  private tmpC = new THREE.Color(); private tmpC2 = new THREE.Color();
  private v = new THREE.Vector3(); private m4 = new THREE.Matrix4(); private q = new THREE.Quaternion(); private s = new THREE.Vector3();
  /** ground height lookup for decals */
  groundAt: (x: number, z: number, y: number) => number = (_x, _z, y) => y;

  constructor() {
    this.add = new ParticleLayer(1800, true);
    this.alpha = new ParticleLayer(700, false);
    this.group.add(this.alpha.mesh, this.add.mesh);
    const bm = new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
    this.boltMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bm, 160);
    this.boltMesh.frustumCulled = false; this.boltMesh.count = 0; this.boltMesh.renderOrder = 14;
    this.boltColors = new Float32Array(160 * 3);
    this.boltMesh.instanceColor = new THREE.InstancedBufferAttribute(this.boltColors, 3);
    this.group.add(this.boltMesh);
  }

  /** One particle. */
  p(type: PT, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, color: number | THREE.Color, s0: number, s1 = s0, grav = 0, drag = 0, additive = true): void {
    const c = typeof color === 'number' ? this.tmpC.set(color) : color;
    const k = additive ? 1.6 : 1;
    (additive ? this.add : this.alpha).add(this.now, x, y, z, vx, vy, vz, life, c.r * k, c.g * k, c.b * k, type, s0, s1, grav, drag);
  }

  burst(pos: THREE.Vector3 | { x: number; y: number; z: number }, b: Burst): void {
    const c1 = this.tmpC.set(b.color), c2 = this.tmpC2.set(b.color2 ?? b.color);
    const additive = b.additive ?? true, layer = additive ? this.add : this.alpha, k = additive ? 1.6 : 1;
    for (let i = 0; i < b.n; i++) {
      let dx: number, dy: number, dz: number;
      if (b.dir && b.spread !== undefined) {
        // random direction within a cone around dir
        const u = Math.random(), a = Math.random() * 6.283, ang = b.spread * Math.sqrt(u);
        const d = b.dir, ax = Math.abs(d.y) < 0.9 ? this.v.set(0, 1, 0) : this.v.set(1, 0, 0);
        const t1x = d.y * ax.z - d.z * ax.y, t1y = d.z * ax.x - d.x * ax.z, t1z = d.x * ax.y - d.y * ax.x;
        const l1 = Math.hypot(t1x, t1y, t1z) || 1;
        const ux = t1x / l1, uy = t1y / l1, uz = t1z / l1;
        const wx = d.y * uz - d.z * uy, wy = d.z * ux - d.x * uz, wz = d.x * uy - d.y * ux;
        const sa = Math.sin(ang), ca = Math.cos(ang);
        dx = d.x * ca + (ux * Math.cos(a) + wx * Math.sin(a)) * sa; dy = d.y * ca + (uy * Math.cos(a) + wy * Math.sin(a)) * sa; dz = d.z * ca + (uz * Math.cos(a) + wz * Math.sin(a)) * sa;
      } else {
        const a = Math.random() * 6.283, e = Math.acos(2 * Math.random() - 1);
        dx = Math.sin(e) * Math.cos(a); dy = Math.cos(e); dz = Math.sin(e) * Math.sin(a);
      }
      const sp = b.speed[0] + Math.random() * (b.speed[1] - b.speed[0]);
      const life = b.life[0] + Math.random() * (b.life[1] - b.life[0]);
      const size = b.size[0] + Math.random() * (b.size[1] - b.size[0]);
      const t = Math.random(), rr = b.radius ?? 0;
      layer.add(this.now, pos.x + dx * rr * Math.random(), pos.y + dy * rr * Math.random(), pos.z + dz * rr * Math.random(), dx * sp, dy * sp + (b.up ?? 0), dz * sp, life,
        (c1.r + (c2.r - c1.r) * t) * k, (c1.g + (c2.g - c1.g) * t) * k, (c1.b + (c2.b - c1.b) * t) * k, b.type, size, b.sizeEnd !== undefined ? b.sizeEnd : size * 0.2, b.gravity ?? 0, b.drag ?? 0);
    }
  }

  // ---- presets ----------------------------------------------------------------------
  /** Melee impact: flash, sparks, shards. dir = swing direction. */
  hit(pos: THREE.Vector3, dir: THREE.Vector3, color = 0xffe8a0, big = false): void {
    const k = big ? 1.5 : 1;
    this.p(PT.star, pos.x, pos.y, pos.z, 0, 0, 0, 0.12, mixWhite(color, 0.5), 0.5 * k, 0.16 * k);
    this.p(PT.ring, pos.x, pos.y, pos.z, 0, 0, 0, 0.2, color, 0.15, 0.7 * k);
    this.burst(pos, { type: PT.streak, n: big ? 14 : 8, color, color2: 0xffffff, speed: [6, 15 * k], dir, spread: 1.0, life: [0.14, 0.3], size: [0.1, 0.2], gravity: 14, drag: 2 });
    this.burst(pos, { type: PT.diamond, n: big ? 8 : 4, color, speed: [2, 6 * k], up: 2.5, life: [0.3, 0.55], size: [0.08, 0.17], sizeEnd: 0, gravity: 16 });
  }
  /** Enemy death poof: toon smoke, stars, a ring. */
  poof(pos: THREE.Vector3, size = 1, color = 0xfff4e0): void {
    this.burst(pos, { type: PT.puff, n: Math.round(8 * size), color, color2: 0xe0d8f0, speed: [1.5, 4 * size], up: 1.2, life: [0.35, 0.6], size: [0.2 * size, 0.42 * size], sizeEnd: 0.05, drag: 2.5, radius: 0.3 * size, additive: false });
    this.burst(pos, { type: PT.star, n: 6, color: 0xffe07a, speed: [3, 7], up: 3, life: [0.35, 0.6], size: [0.16, 0.3], sizeEnd: 0, gravity: 10 });
    this.p(PT.ring, pos.x, pos.y, pos.z, 0, 0, 0, 0.35, 0xffffff, 0.3, 2.2 * size);
  }
  dust(x: number, y: number, z: number, n = 3, size = 0.22, color = 0xe8d8a8): void {
    for (let i = 0; i < n; i++) this.p(PT.puff, x + (Math.random() - 0.5) * 0.3, y + 0.08, z + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 1.6, 0.5 + Math.random() * 0.8, (Math.random() - 0.5) * 1.6, 0.3 + Math.random() * 0.25, color, size * (0.6 + Math.random() * 0.7), 0.03, 0, 2.5, false);
  }
  splash(x: number, y: number, z: number, k = 1): void {
    const pos = this.v.set(x, y, z);
    this.burst(pos, { type: PT.drop, n: Math.round(10 * k), color: 0xffffff, color2: 0xa8f0ff, speed: [2.5 * k, 6.5 * k], dir: UP, spread: 0.7, life: [0.4, 0.8], size: [0.07, 0.16 * k], sizeEnd: 0.02, gravity: 15, additive: false });
    if (k > 1.2) this.burst(pos, { type: PT.puff, n: 6, color: 0xffffff, speed: [1, 3], up: 3 * k, life: [0.3, 0.6], size: [0.3, 0.6], sizeEnd: 0.05, gravity: 9, additive: false });
  }
  bubbles(x: number, y: number, z: number, n = 3, spread = 0.3): void {
    for (let i = 0; i < n; i++) this.p(PT.bubble, x + (Math.random() - 0.5) * spread, y + (Math.random() - 0.5) * spread, z + (Math.random() - 0.5) * spread, (Math.random() - 0.5) * 0.5, 1.2 + Math.random() * 1.4, (Math.random() - 0.5) * 0.5, 0.8 + Math.random() * 0.9, 0xcffaff, 0.04 + Math.random() * 0.09, 0.02, 0, 0.6, false);
  }
  fire(x: number, y: number, z: number, k = 1): void {
    this.p(PT.diamond, x + (Math.random() - 0.5) * 0.3 * k, y, z + (Math.random() - 0.5) * 0.3 * k, (Math.random() - 0.5) * 0.4, 1.6 + Math.random() * 1.2, (Math.random() - 0.5) * 0.4, 0.35 + Math.random() * 0.3, Math.random() > 0.4 ? 0xff8a2a : 0xffd24a, 0.26 * k, 0.02, -1.5, 1.2);
    if (Math.random() < 0.25) this.p(PT.glow, x, y + 0.4, z, (Math.random() - 0.5) * 1.2, 2.5 + Math.random() * 2, (Math.random() - 0.5) * 1.2, 0.7, 0xffb23a, 0.06, 0.01, -2, 0.8);
  }
  levelUp(pos: THREE.Vector3): void {
    for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283; this.p(PT.streak, pos.x + Math.cos(a) * 0.9, pos.y + 0.1, pos.z + Math.sin(a) * 0.9, Math.cos(a) * 0.6, 7 + Math.random() * 5, Math.sin(a) * 0.6, 0.7 + Math.random() * 0.4, i % 2 ? 0xffe07a : 0x7ffff0, 0.14, 0.02, 3, 1.2); }
    this.p(PT.ring, pos.x, pos.y + 0.2, pos.z, 0, 0, 0, 0.7, 0xffe07a, 0.5, 4.5);
    this.p(PT.ring, pos.x, pos.y + 1.0, pos.z, 0, 0, 0, 0.5, 0xffffff, 0.3, 3);
    this.burst(pos, { type: PT.star, n: 18, color: 0xffe07a, color2: 0xffffff, speed: [3, 8], up: 5, life: [0.6, 1.1], size: [0.15, 0.32], sizeEnd: 0, gravity: 8, radius: 0.5 });
  }
  coins(pos: THREE.Vector3, n: number): void {
    this.burst(pos, { type: PT.diamond, n: Math.min(14, 3 + n), color: 0xffd24a, color2: 0xfff0a0, speed: [2, 5], up: 5, life: [0.5, 0.8], size: [0.09, 0.15], sizeEnd: 0.05, gravity: 16 });
  }
  muzzle(pos: THREE.Vector3, dir: THREE.Vector3, color = 0xffd88a, k = 1): void {
    // flash sizes are tuned for first person, a metre or two from the lens: small, hot, gone in a blink
    this.p(PT.star, pos.x + dir.x * 0.25, pos.y + dir.y * 0.25, pos.z + dir.z * 0.25, 0, 0, 0, 0.07, color, 0.3 + 0.12 * k, 0.12);
    this.burst(pos, { type: PT.streak, n: Math.round(7 * k), color, color2: 0xffffff, speed: [8, 22], dir, spread: 0.35 * k, life: [0.06, 0.16], size: [0.06, 0.11] });
    this.burst(pos, { type: PT.puff, n: Math.round(3 * k), color: 0xe8e8f0, speed: [2, 5], dir, spread: 0.5, life: [0.3, 0.55], size: [0.06, 0.12 + 0.04 * k], sizeEnd: 0.02, drag: 3, additive: false });
  }
  spark(pos: { x: number; y: number; z: number }, color: number, n = 6, speed = 5): void {
    this.burst(pos, { type: PT.streak, n, color, color2: 0xffffff, speed: [speed * 0.4, speed], life: [0.12, 0.3], size: [0.07, 0.14], gravity: 6, drag: 2 });
  }
  heal(pos: THREE.Vector3): void {
    this.burst(pos, { type: PT.star, n: 10, color: 0x7fff9a, color2: 0xdfffe0, speed: [0.3, 1.2], up: 2.4, life: [0.6, 1.0], size: [0.12, 0.24], sizeEnd: 0, radius: 0.6 });
  }
  explosion(pos: THREE.Vector3, r: number, color = 0xff9a3a): void {
    this.p(PT.glow, pos.x, pos.y, pos.z, 0, 0, 0, 0.18, mixWhite(color, 0.45), r * 1.25, r * 0.4);
    this.p(PT.ring, pos.x, pos.y, pos.z, 0, 0, 0, 0.4, color, r * 0.3, r * 1.9);
    this.burst(pos, { type: PT.puff, n: 12, color: 0x4a4048, color2: 0x8a7a80, speed: [1, r * 2.2], up: 2, life: [0.5, 1.0], size: [r * 0.3, r * 0.6], sizeEnd: 0.05, drag: 2.2, additive: false });
    this.burst(pos, { type: PT.diamond, n: 16, color, color2: 0xffe07a, speed: [3, r * 5], up: 3, life: [0.3, 0.7], size: [0.12, 0.3], sizeEnd: 0, gravity: 12 });
  }

  // ---- telegraphs -------------------------------------------------------------------
  /**
   * Lay a telegraph's vertices on the ground around (cx, cy, cz), turned to `yaw`. Each vertex is reached by walking
   * out from the centre along the ground, so the shape climbs a hillside with it but never jumps onto a deck overhead
   * or drops through a hole to a floor far below.
   */
  private drape(P: Float32Array, L: Float32Array, cx: number, cy: number, cz: number, yaw: number, on: Float32Array): void {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    for (let i = 0, n = L.length / 2; i < n; i++) {
      const lx = L[i * 2], lz = L[i * 2 + 1], reach = Math.hypot(lx, lz);
      const ox = s * lz + c * lx, oz = c * lz - s * lx;
      const steps = Math.min(12, Math.max(1, Math.ceil(reach / 1.2))), rise = 0.25 + (reach / steps) * 1.1;
      let y = cy, held = false;
      for (let k = 1; k <= steps; k++) {
        const gy = this.groundAt(cx + (ox * k) / steps, cz + (oz * k) / steps, y + rise);
        if (gy > y - rise - 1.5) { y = gy; held = false; } else held = true;
      }
      P[i * 3] = ox; P[i * 3 + 1] = y - cy + 0.09; P[i * 3 + 2] = oz;
      // a vertex left hanging in the air (the ground fell away under it) is not drawn: a floating sheet in front
      // of the hero painted red over the body (§9.3)
      on[i] = held ? 0 : 1;
    }
  }

  /**
   * `follow`: the shape moves with this point (a body stepping in). `aim`: the shape's current facing, read every frame
   * while the attack winds up, so a swing that tracks its target is drawn where it will land, not where it started.
   */
  telegraph(shape: TelegraphShape, pos: THREE.Vector3, yaw: number, duration: number, follow: THREE.Vector3 | null, color = 0xff4a3a, aim: (() => number) | null = null): void {
    const Lc: number[] = [], K: number[] = [], I: number[] = [];
    const ring = shape.kind === 'ring';
    const vtx = (lx: number, lz: number, kx: number, ky: number) => { Lc.push(lx, lz); K.push(kx, ky); return Lc.length / 2 - 1; };
    if (shape.kind === 'circle' || shape.kind === 'cone' || shape.kind === 'ring') {
      const r = shape.kind === 'ring' ? shape.r1 : shape.r, half = shape.kind === 'cone' ? shape.angle / 2 : Math.PI;
      const seg = shape.kind === 'cone' ? Math.max(6, Math.round(shape.angle * 6)) : 30, rings = ring ? 1 : 4;
      const r0 = ring ? 0.86 : 0;
      for (let j = 0; j <= rings; j++) for (let i = 0; i <= seg; i++) { const a = -half + (i / seg) * half * 2, rr = (r0 + (1 - r0) * (j / rings)) * r; vtx(Math.sin(a) * rr * -1, Math.cos(a) * rr, r0 + (1 - r0) * (j / rings), j / rings); }
      for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    } else {
      const nz = Math.max(2, Math.round(shape.len / 1.5));
      for (let j = 0; j <= nz; j++) for (const sx of [-1, 1]) vtx(sx * shape.width / 2, (j / nz) * shape.len, j / nz, 0.5);
      for (let j = 0; j < nz; j++) { const a = j * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const local = new Float32Array(Lc), P = new Float32Array((local.length / 2) * 3), on = new Float32Array(local.length / 2);
    this.drape(P, local, pos.x, pos.y, pos.z, yaw, on);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(K, 2)); g.setAttribute('aOn', new THREE.BufferAttribute(on, 1)); g.setIndex(I);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uK: { value: 0 }, uColor: { value: new THREE.Color(color) }, uRing: { value: ring ? 1 : 0 }, uOut: { value: 0 } },
      vertexShader: `attribute vec2 aP; attribute float aOn; varying vec2 vP; varying float vOn; uniform float uK; uniform float uRing; void main(){ vP = aP; vOn = aOn; vec3 p = position; if (uRing > 0.5) p.xz *= uK; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: DECAL_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.copy(pos); mesh.frustumCulled = false; mesh.renderOrder = 5;
    this.group.add(mesh);
    this.decals.push({ mesh, t: 0, dur: Math.max(duration, 0.05), follow, base: pos.clone(), ring, hold: 0.12, local, on, yaw, aim: shape.kind === 'circle' || ring ? null : aim, cx: pos.x, cz: pos.z });
  }

  bolt(a: THREE.Vector3, b: THREE.Vector3, color = 0xbfe8ff, width = 0.12, dur = 0.18): void {
    this.bolts.push({ a: a.clone(), b: b.clone(), t: 0, dur, w: width, color: new THREE.Color(color), seed: Math.random() * 100 });
    this.p(PT.star, b.x, b.y, b.z, 0, 0, 0, 0.16, 0xffffff, 1.6, 0.3);
    this.spark(b, color, 8, 7);
  }

  update(dt: number): void {
    this.now += dt;
    this.add.flush(this.now); this.alpha.flush(this.now);
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.t += dt;
      const u = d.mesh.material as THREE.ShaderMaterial;
      u.uniforms.uK.value = Math.min(1, d.t / d.dur);
      u.uniforms.uOut.value = d.t > d.dur ? Math.min(1, (d.t - d.dur) / d.hold) : 0;
      // while it winds up, the shape stays under its owner and turned the way the blow is aimed, laid on the ground afresh
      if (d.t <= d.dur && (d.follow || d.aim)) {
        const cx = d.follow ? d.follow.x : d.base.x, cz = d.follow ? d.follow.z : d.base.z;
        const yaw = d.aim ? d.aim() : d.yaw;
        if (Math.abs(cx - d.cx) > 0.02 || Math.abs(cz - d.cz) > 0.02 || Math.abs(yaw - d.yaw) > 0.004) {
          let cy = d.base.y;
          if (d.follow) { const gy = this.groundAt(cx, cz, d.follow.y + 1.2); if (gy > d.follow.y - 30) cy = gy; }
          d.cx = cx; d.cz = cz; d.yaw = yaw; d.base.y = cy;
          const at = d.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
          this.drape(at.array as Float32Array, d.local, cx, cy, cz, yaw, d.on);
          at.needsUpdate = true;
          d.mesh.geometry.getAttribute('aOn').needsUpdate = true;
          d.mesh.position.set(cx, cy, cz);
        }
      }
      if (d.t > d.dur + d.hold) { this.group.remove(d.mesh); d.mesh.geometry.dispose(); u.dispose(); this.decals.splice(i, 1); }
    }
    // lightning: re-jitter every frame
    let n = 0;
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.t += dt;
      if (b.t > b.dur) { this.bolts.splice(i, 1); continue; }
      const len = b.a.distanceTo(b.b), segs = Math.max(3, Math.min(12, Math.round(len / 1.6)));
      const fade = 1 - b.t / b.dur;
      let px = b.a.x, py = b.a.y, pz = b.a.z;
      for (let s = 1; s <= segs && n < 160; s++) {
        const t = s / segs, j = s === segs ? 0 : len * 0.07;
        const nx = b.a.x + (b.b.x - b.a.x) * t + (Math.random() - 0.5) * j * 2, ny = b.a.y + (b.b.y - b.a.y) * t + (Math.random() - 0.5) * j * 2, nz = b.a.z + (b.b.z - b.a.z) * t + (Math.random() - 0.5) * j * 2;
        const dx = nx - px, dy = ny - py, dz = nz - pz, l = Math.hypot(dx, dy, dz) || 1e-4;
        this.q.setFromUnitVectors(UP, this.v.set(dx / l, dy / l, dz / l));
        this.s.set(b.w * fade, l, b.w * fade);
        this.m4.compose(this.v.set((px + nx) / 2, (py + ny) / 2, (pz + nz) / 2), this.q, this.s);
        this.boltMesh.setMatrixAt(n, this.m4);
        this.boltColors[n * 3] = b.color.r * 2 * fade + fade; this.boltColors[n * 3 + 1] = b.color.g * 2 * fade + fade; this.boltColors[n * 3 + 2] = b.color.b * 2 * fade + fade;
        n++; px = nx; py = ny; pz = nz;
      }
    }
    this.boltMesh.count = n;
    if (n) { this.boltMesh.instanceMatrix.needsUpdate = true; this.boltMesh.instanceColor!.needsUpdate = true; }
  }
}
const UP = new THREE.Vector3(0, 1, 0);
void U;

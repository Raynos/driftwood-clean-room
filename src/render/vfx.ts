// VFX: GPU-animated particles (two draw calls), weapon trails, ground telegraphs, lightning.
// Everything is hard-edged and bright to sit with the faceted world.

import * as THREE from 'three';
import type { TelegraphShape } from '../sim/api';
import { GroundMarks, type MarkWorld } from './fx/groundMarks';
import { U } from './toon';

/** `c` most of the way to white by k, for the hot middle of a coloured burst */
const mixWhite = (c: number, k: number): number => new THREE.Color(c).lerp(new THREE.Color(0xffffff), k).getHex();

export const enum PT { glow = 0, diamond = 1, ring = 2, streak = 3, star = 4, puff = 5, bubble = 6, drop = 7, /** a drawn drop of spray: a tapering dash along its flight */ fleck = 8, /** a sheet of thrown water with a fingered top, standing on its foot */ spray = 9, /** a tongue of fire, standing up */ flame = 10 }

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
  uniform float uNow; uniform vec4 uKeep;
  varying vec2 vUv; varying vec4 vCol; varying float vType; varying float vAge; varying float vSeed;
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
    vSeed = fract(iA.w * 7.31 + iA.x * 3.17 + iB.x * 5.71 + iB.z * 9.13);
    bool cloud = type == 5.0 || type == 9.0;
    if (type == 5.0) {
      // a puff swells at once, then holds its size while it is eaten away; smoke that grows (iD.y over iD.x) goes on growing
      float grow = iD.y > iD.x ? mix(iD.x, iD.y, 1.0 - (1.0 - k) * (1.0 - k)) : iD.x * (1.0 - 0.25 * k);
      size = grow * (0.4 + 0.6 * smoothstep(0.0, 0.16, k)) * alive * 1.12;
    } else if (type == 9.0) size = iD.x * (0.55 + 0.45 * smoothstep(0.0, 0.4, k)) * alive;
    size *= smoothstep(0.5, 2.8, -mv.z);
    if (cloud || type == 7.0) {
      // no cloud is wider on the screen than a sixth of it, no drop than a fortieth, however near the lens
      float ndc = max(size, 1e-4) * max(projectionMatrix[0][0], projectionMatrix[1][1]) / max(-mv.z, 0.05);
      size *= min(1.0, (cloud ? 0.17 : 0.03) / ndc);
    }
    // (a ring round something at the lens is a hoop round the whole frame)
    if (type == 2.0) size *= min(1.0, 0.42 * max(-mv.z, 0.05) / (max(size, 1e-4) * projectionMatrix[1][1]));
    if (cloud && uKeep.w > 0.0) {
      // what stands between the lens and the one the frame is about gets out of the way
      vec3 kv = (viewMatrix * vec4(uKeep.xyz, 1.0)).xyz;
      float nearer = smoothstep(0.1, 0.7, mv.z - kv.z);
      float off = length(mv.xy / min(mv.z, -0.05) - kv.xy / min(kv.z, -0.05)) * -kv.z - size * kv.z / min(mv.z, -0.05);
      size *= 1.0 - nearer * (1.0 - smoothstep(uKeep.w * 0.7, uKeep.w * 1.3, off));
    }
    vec2 q = position.xy;
    if (type == 3.0) {
      // streak: stretch along the screen-space velocity
      vec3 vv = (viewMatrix * vec4(vel, 0.0)).xyz;
      vec2 d = normalize(vv.xy + vec2(0.0001));
      float len = 1.0 + length(vv) * 0.09;
      q = d * q.x * len + vec2(-d.y, d.x) * q.y * 0.28;
    } else if (type == 8.0 || type == 7.0) {
      vec3 vv = (viewMatrix * vec4(vel, 0.0)).xyz;
      vec2 d = normalize(vv.xy + vec2(0.0001));
      q = d * q.x * (1.0 + length(vv.xy) * 0.22) + vec2(-d.y, d.x) * q.y * 0.62;
    } else if (type == 1.0 || type == 4.0) {
      float a = iA.w * 37.0 + age * (fract(iA.w * 13.7) - 0.5) * 9.0;
      q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
    } else if (type == 5.0) q.y *= 0.8 + 0.2 * vSeed;
    else if (type == 9.0) { q.y = q.y + 0.96; q.x *= 0.85 + 0.35 * k; if (vSeed > 0.5) q.x = -q.x; }
    mv.xy += q * size;
    gl_Position = projectionMatrix * mv;
    vUv = position.xy; vCol = vec4(iC.rgb, 1.0); vType = type; vAge = k;
  }`;
const FS = /* glsl */ `
  varying vec2 vUv; varying vec4 vCol; varying float vType; varying float vAge; varying float vSeed;
  uniform float uAdd; uniform float uNight;
  float h1(float n) { return fract(sin(n * 91.7 + vSeed * 47.3) * 437.5); }
  /** the outline of a drawn puff: a round heart and six lobes of different sizes; under 0 is inside */
  float puffEdge(vec2 p) {
    float d = length(p) - 0.52;
    for (int i = 0; i < 6; i++) {
      float f = float(i), a = (f + 0.35 * h1(f)) * 1.0472 + vSeed * 6.283, r = 0.26 + 0.17 * h1(f + 9.0);
      d = min(d, length(p - vec2(cos(a), sin(a)) * (0.93 - r)) - r);
    }
    return d;
  }
  void main() {
    float r = length(vUv), a = 0.0;
    vec3 c = vCol.rgb;
    float fade = 1.0 - smoothstep(0.55, 1.0, vAge);
    if (vType < 0.5) { a = pow(max(1.0 - r, 0.0), 2.0) * fade; }
    else if (vType < 1.5) { a = step(abs(vUv.x) + abs(vUv.y), 0.95) * step(vAge, 0.999); c *= 0.8 + 0.4 * step(vUv.y, vUv.x); }
    else if (vType < 2.5) { float w = 0.04 * (1.0 - vAge) + 0.01; a = step(abs(r - (1.0 - w)), w) * (1.0 - vAge); }
    else if (vType < 3.5) { a = step(abs(vUv.x) * 0.6 + abs(vUv.y), 0.9) * fade; }
    else if (vType < 4.5) { a = step(sqrt(abs(vUv.x)) + sqrt(abs(vUv.y)), 1.0) * (1.0 - vAge * vAge); c += 0.5 * step(r, 0.2); }
    else if (vType < 5.5) {
      // a puff: lit cap, violet foot, one clean edge between; the foot goes first and the cap is left as a crescent
      float d = puffEdge(vUv), w = fwidth(d) * 0.75 + 0.002;
      float eat = smoothstep(0.28, 1.0, vAge) * 1.95;
      vec2 from = vec2(0.42 * (vSeed - 0.5), -0.78);
      d = max(d, eat - length((vUv - from) * vec2(0.9, 1.0) + 0.09 * vec2(sin(vUv.y * 9.0 + vSeed * 20.0), sin(vUv.x * 9.0 + vSeed * 30.0))));
      a = 1.0 - smoothstep(-w, w, d);
      float lit = 1.0 - smoothstep(-w, w, puffEdge(vUv - vec2(-0.13, 0.3)));
      c = mix(c * vec3(0.70, 0.71, 0.87), c * 1.04, lit);
    }
    else if (vType < 6.5) { a = (step(abs(r - 0.82), 0.1) * 0.75 + step(length(vUv - vec2(-0.35, 0.35)), 0.16)) * fade; }
    else if (vType > 9.5) {
      // a tongue of fire: a leaf that leans as it climbs, orange with a gold heart, its foot let go first
      float y = vUv.y * 0.5 + 0.5, x = vUv.x + 0.32 * sin(y * 4.0 + vSeed * 40.0 + vAge * 7.0) * y;
      float w = 0.62 * sqrt(max(0.0, y)) * pow(max(0.0, 1.0 - y), 0.62) * 1.5, aa = fwidth(vUv.x) + 0.002;
      a = (1.0 - smoothstep(w - aa, w + aa, abs(x))) * step(vAge * vAge * 0.9, y);
      c = mix(c, vec3(1.0, 0.86, 0.3), 1.0 - smoothstep(w * 0.5 - aa, w * 0.5 + aa, abs(x) + max(0.0, y - 0.55)));
    }
    else if (vType > 8.5) {
      // thrown water: a fan of tongues of different lengths off one foot, then torn away from the foot outward
      vec2 q = vec2(vUv.x, vUv.y + 1.0); // (its foot is the middle of the lower edge)
      float rr = length(q), th = atan(q.x, q.y + 0.35) * 2.6 + 0.5 * vSeed, id = floor(th), f = fract(th) - 0.5;
      float len = (0.85 + 0.95 * h1(id)) * smoothstep(0.0, 0.32, vAge) * (1.0 - 0.2 * abs(q.x));
      float tip = len * (0.45 + 0.55 * sqrt(max(0.0, 1.0 - 4.0 * f * f)));
      float gone = smoothstep(0.22, 0.95, vAge) * (1.5 + 0.6 * h1(id + 3.0)) + 0.5 * f * f * vAge;
      float d = max(rr - tip, gone - rr), w = fwidth(rr) * 0.9 + 0.002;
      a = 1.0 - smoothstep(-w, w, d);
      c = mix(c * vec3(0.60, 0.86, 0.94), c, smoothstep(-w, w, rr - tip * 0.62 + 0.05 * sin(th * 7.0)));
    }
    else if (vType > 7.5) { float w = 0.8 * sqrt(max(0.0, 1.0 - vUv.x * vUv.x)) * smoothstep(-1.1, 0.7, vUv.x); a = 1.0 - smoothstep(w - 0.14, w, abs(vUv.y)); a *= fade; }
    else {
      // a drop: round at the head, drawn out behind, its under side in shade
      float w = 0.62 * sqrt(max(0.0, 1.0 - vUv.x * vUv.x)) * smoothstep(-1.15, 0.55, vUv.x);
      a = (1.0 - smoothstep(w - 0.12, w, abs(vUv.y))) * fade; c *= mix(vec3(0.66, 0.87, 0.95), vec3(1.0), step(-0.12, vUv.y));
    }
    if (a < 0.01) discard;
    if (uAdd < 0.5) c *= mix(vec3(1.0), vec3(0.42, 0.5, 0.78), uNight);
    gl_FragColor = vec4(c * mix(1.0, a, uAdd), mix(a, 1.0, uAdd));
    // light laid over the frame, not summed into it: on bright sand a sum is white whatever the effect's colour
    if (uAdd > 0.5) gl_FragColor = vec4(c * a * 0.85, a * 0.6);
  }`;

/** who the frame is about (xyz) and how far round them no puff may stand nearer the lens (w, metres; 0 = nobody) */
const KEEP = { value: new THREE.Vector4() };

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
      vertexShader: VS, fragmentShader: FS, uniforms: { uNow: { value: 0 }, uKeep: KEEP, uNight: U.uNight, uAdd: { value: additive ? 1 : 0 } },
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

// ---- lightning ---------------------------------------------------------------------
interface Bolt { a: THREE.Vector3; b: THREE.Vector3; t: number; dur: number; w: number; color: THREE.Color; seed: number }

export class Vfx {
  readonly group = new THREE.Group();
  private add: ParticleLayer; private alpha: ParticleLayer;
  now = 0;
  private bolts: Bolt[] = [];
  private boltMesh: THREE.InstancedMesh; private boltColors: Float32Array;
  private tmpC = new THREE.Color(); private tmpC2 = new THREE.Color();
  private v = new THREE.Vector3(); private m4 = new THREE.Matrix4(); private q = new THREE.Quaternion(); private s = new THREE.Vector3();
  /** what the warnings on the ground lie on (game.ts gives the world) */
  floor: MarkWorld = { groundAt: (_x, _z, y) => y, seaAt: () => 0, deckAt: () => null };
  readonly marks = new GroundMarks({ groundAt: (x, z, y) => this.floor.groundAt(x, z, y), seaAt: (x, z) => this.floor.seaAt(x, z), deckAt: (p) => this.floor.deckAt(p) });

  constructor() {
    this.add = new ParticleLayer(1800, true);
    this.alpha = new ParticleLayer(700, false);
    this.group.add(this.alpha.mesh, this.add.mesh, this.marks.group);
    const bm = new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
    this.boltMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bm, 160);
    this.boltMesh.frustumCulled = false; this.boltMesh.count = 0; this.boltMesh.renderOrder = 14;
    this.boltColors = new Float32Array(160 * 3);
    this.boltMesh.instanceColor = new THREE.InstancedBufferAttribute(this.boltColors, 3);
    this.group.add(this.boltMesh);
  }

  /** who the frame is about, and the radius kept clear round them */
  get keep(): THREE.Vector4 { return KEEP.value; }
  /** Keep puffs and spray from standing between the lens and `at`, `r` metres round it; r 0 lets go. */
  keepClear(at: { x: number; y: number; z: number }, r: number): void { KEEP.value.set(at.x, at.y, at.z, r); }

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
    this.p(PT.ring, pos.x, pos.y, pos.z, 0, 0, 0, 0.26, color, 0.3, Math.min(1.6, 1.3 * size));
  }
  dust(x: number, y: number, z: number, n = 3, size = 0.22, color = 0xe8d8a8): void {
    for (let i = 0; i < n; i++) this.p(PT.puff, x + (Math.random() - 0.5) * 0.3, y + 0.08, z + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 1.6, 0.5 + Math.random() * 0.8, (Math.random() - 0.5) * 1.6, 0.3 + Math.random() * 0.25, color, size * (0.6 + Math.random() * 0.7), 0.03, 0, 2.5, false);
  }
  splash(x: number, y: number, z: number, k = 1): void {
    const pos = this.v.set(x, y, z);
    this.burst(pos, { type: PT.drop, n: Math.round(8 * k), color: 0xffffff, color2: 0xc8f4ff, speed: [2.5 * k, 6.5 * k], dir: UP, spread: 0.7, life: [0.4, 0.8], size: [0.07, Math.min(0.24, 0.13 * k)], sizeEnd: 0.02, gravity: 15, additive: false });
    // a sheet stands up out of the water, two lower ones lean off either side of it
    if (k > 0.55) {
      const h = 0.34 + 0.42 * k, t = 0.36 + 0.1 * Math.min(3, k);
      this.p(PT.spray, x, y - 0.05, z, 0, 0, 0, t, 0xffffff, h, h, 0, 0, false);
      for (let i = 0; i < (k > 1.2 ? 4 : 2); i++) { const a = i * 1.57 + Math.random(), r = 0.3 * k; this.p(PT.spray, x + Math.cos(a) * r, y - 0.05, z + Math.sin(a) * r, Math.cos(a) * k, 0, Math.sin(a) * k, t * (0.7 + Math.random() * 0.25), i % 2 ? 0xe4f8ff : 0xffffff, h * (0.45 + Math.random() * 0.25), 0, 0, 1.5, false); }
    }
  }
  bubbles(x: number, y: number, z: number, n = 3, spread = 0.3): void {
    for (let i = 0; i < n; i++) this.p(PT.bubble, x + (Math.random() - 0.5) * spread, y + (Math.random() - 0.5) * spread, z + (Math.random() - 0.5) * spread, (Math.random() - 0.5) * 0.5, 1.2 + Math.random() * 1.4, (Math.random() - 0.5) * 0.5, 0.8 + Math.random() * 0.9, 0xcffaff, 0.04 + Math.random() * 0.09, 0.02, 0, 0.6, false);
  }
  fire(x: number, y: number, z: number, k = 1): void {
    this.p(PT.flame, x + (Math.random() - 0.5) * 0.3 * k, y + 0.1 * k, z + (Math.random() - 0.5) * 0.3 * k, (Math.random() - 0.5) * 0.3, 1.0 + Math.random() * 0.9, (Math.random() - 0.5) * 0.3, 0.34 + Math.random() * 0.26, Math.random() > 0.4 ? 0xff7a1e : 0xff9a2e, 0.34 * k, 0.1 * k, -1.5, 1.2, false);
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

  /** A warning on the ground (fx/groundMarks.ts): `follow` moves it, `aim` turns it, while the blow winds up. */
  telegraph(shape: TelegraphShape, pos: THREE.Vector3, yaw: number, duration: number, follow: THREE.Vector3 | null, color = 0xff4a3a, aim: (() => number) | null = null): void {
    this.marks.add(shape, pos, yaw, duration, follow, color, aim);
  }

  bolt(a: THREE.Vector3, b: THREE.Vector3, color = 0xbfe8ff, width = 0.12, dur = 0.18): void {
    this.bolts.push({ a: a.clone(), b: b.clone(), t: 0, dur, w: width, color: new THREE.Color(color), seed: Math.random() * 100 });
    this.p(PT.star, b.x, b.y, b.z, 0, 0, 0, 0.16, 0xffffff, 1.6, 0.3);
    this.spark(b, color, 8, 7);
  }

  /** `sim`: seconds the fight moved on (none in a blow's freeze): the clock of the warnings on the ground */
  update(dt: number, sim = dt): void {
    this.now += dt;
    this.add.flush(this.now); this.alpha.flush(this.now);
    this.marks.update(sim);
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

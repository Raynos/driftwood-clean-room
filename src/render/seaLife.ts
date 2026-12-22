// The open-sea show: dolphins that race the boat, flying fish, visible wind, gulls, and whales in the sky of the Dry Deep.

import * as THREE from 'three';
import { CEIL, TRENCH } from '../world/layout';
import type { GameWorld as World } from '../world/world';
import { Builder, T } from './geo';
import { glowc } from './models/flora';
import { toonMaterial } from './toon';
import type { Vfx } from './vfx';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const WIND = new THREE.Vector3(0.94, 0, 0.34);

function dolphinGeo(): THREE.BufferGeometry {
  const b = new Builder(71);
  const top = 0x5a7ab8, belly = 0xeaf4ff;
  const body = (p: THREE.Vector3) => (p.y < -0.05 ? belly : top);
  b.lathe([[0.001, -1.25], [0.2, -0.95], [0.34, -0.3], [0.36, 0.25], [0.26, 0.8], [0.12, 1.15], [0.001, 1.3]], 7, body, T(0, 0, 0, Math.PI / 2, 0, 0), { jitter: 0.04 });
  b.cone(0.11, 0.42, 5, top, T(0, -0.02, 1.4, Math.PI / 2, 0, 0));
  b.box(0.06, 0.42, 0.5, top, T(0, 0.48, -0.05, -0.5, 0, 0));
  for (const s of [1, -1]) { b.box(0.5, 0.05, 0.24, top, T(s * 0.42, -0.14, 0.42, 0, s * 0.5, s * -0.4)); b.box(0.52, 0.05, 0.3, top, T(s * 0.26, 0, -1.4, 0, s * -0.6, 0)); }
  return b.build();
}

function whaleGeo(): THREE.BufferGeometry {
  const b = new Builder(72);
  const body = (p: THREE.Vector3) => (p.y < -0.6 ? 0x8a9ad8 : 0x2a3a7a);
  b.lathe([[0.001, -11], [1.2, -8.5], [2.4, -4], [3.1, 1], [3.0, 5], [2.2, 8.5], [0.9, 10.6], [0.001, 11]], 9, body, T(0, 0, 0, Math.PI / 2, 0, 0, 1, 1, 0.82), { jitter: 0.05 });
  for (const s of [1, -1]) { b.box(4.6, 0.3, 1.9, 0x2a3a7a, T(s * 3.6, -1.2, 4.2, 0, s * 0.5, s * -0.3)); b.box(3.4, 0.25, 2.2, 0x2a3a7a, T(s * 1.7, 0, -11.2, 0, s * -0.5, 0)); }
  for (let i = 0; i < 9; i++) for (const s of [1, -1]) b.octa(0.22, glowc(0x7ffff0, 1.2), T(s * (2.3 + Math.sin(i) * 0.3), -0.9 - (i % 2) * 0.5, 6.5 - i * 1.6));
  return b.build();
}

function fishGeo(): THREE.BufferGeometry {
  const b = new Builder(73);
  b.octa(0.14, (p) => (p.y < 0 ? 0xf4fbff : 0x5ac8f0), T(0, 0, 0, 0, 0, 0, 0.8, 0.8, 2.4));
  b.box(0.02, 0.16, 0.14, 0x5ac8f0, T(0, 0, -0.38, 0.4, 0, 0));
  for (const s of [1, -1]) b.quad(V(s * 0.04, 0.02, 0.16), V(s * 0.5, 0.1, 0.08), V(s * 0.46, 0.1, -0.2), V(s * 0.04, 0.02, -0.08), 0xbff4ff, true);
  return b.build();
}

function gullGeo(): THREE.BufferGeometry {
  const b = new Builder(74);
  b.octa(0.16, 0xffffff, T(0, 0, 0, 0, 0, 0, 0.8, 0.7, 2.2));
  for (const s of [1, -1]) { b.quad(V(0, 0.02, 0.16), V(s * 0.75, 0.02, 0.1), V(s * 0.75, 0.02, -0.08), V(0, 0.02, -0.12), 0xffffff, true); b.quad(V(s * 0.75, 0.02, 0.1), V(s * 1.4, 0.02, -0.06), V(s * 1.36, 0.02, -0.16), V(s * 0.75, 0.02, -0.08), 0x4a4a5a, true); }
  return b.build();
}

/** A wind streak: a ribbon with one curl in it, like a brush stroke on the air. */
function windGeo(): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const N = 46;
  for (let i = 0; i <= N; i++) {
    const t = i / N, x = t * 26 - 13;
    const loop = Math.max(0, 1 - Math.abs(t - 0.62) / 0.16), a = (t - 0.46) / 0.32 * Math.PI * 2;
    pts.push(V(x - Math.sin(a) * 1.5 * loop, Math.sin(t * 5) * 0.4 + (1 - Math.cos(a)) * 1.1 * loop, Math.sin(t * 3 + 1) * 0.6));
  }
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) { const p = pts[i], w = 0.16 * Math.sin((i / N) * Math.PI) + 0.02; pos.push(p.x, p.y, p.z - w, p.x, p.y, p.z + w); uv.push(i / N, 0, i / N, 1); if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

interface Dolphin { mesh: THREE.Mesh; x: number; z: number; yaw: number; t: number; wait: number; side: number; ahead: number; splashed: boolean }
interface Fish { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number }
interface Streak { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; t: number; life: number }

/** A lantern jelly: a glowing bell, a brighter heart and a skirt of trailing threads. Modelled bell-up, 1 m across. */
function jellyGeo(tint: number, seed: number): THREE.BufferGeometry {
  const b = new Builder(seed);
  b.lathe([[0.001, 0.42], [0.22, 0.4], [0.42, 0.26], [0.5, 0.06], [0.44, 0], [0.3, 0.05], [0.001, 0.1]], 7, glowc(tint, 0.3), T(), { jitter: 0.02 });
  b.ico(0.16, 0, glowc(tint, 0.9), T(0, 0.2, 0, 0, 0, 0, 1, 0.8, 1));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.3, r = 0.3, L = 0.9 + (i % 3) * 0.45; b.cone(0.035, L, 3, glowc(tint, 0.45), T(Math.cos(a) * r, -L / 2 + 0.03, Math.sin(a) * r, Math.PI + Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12)); }
  return b.build();
}
interface Jelly { x: number; y: number; z: number; s: number; ph: number; r: number; sp: number }

export class SeaLife {
  private dolphins: Dolphin[] = [];
  private fish: Fish[] = [];
  private fishMesh: THREE.InstancedMesh;
  private gulls: THREE.InstancedMesh;
  private gullT = 0;
  private streaks: Streak[] = [];
  private whales: { mesh: THREE.Mesh; a: number; r: number; cx: number; cz: number; sp: number }[] = [];
  private jellies: { mesh: THREE.InstancedMesh; list: Jelly[] }[] = [];
  private t = 0; private schoolT = 6; private podT = 4; private windT = 1;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private s = new THREE.Vector3(1, 1, 1); private p = new THREE.Vector3();
  private gullC = new THREE.Vector3(-80, 0, 95);
  /** more wind streaks and no dolphins in a storm */
  storm = 0;

  constructor(scene: THREE.Scene, private world: World, private vfx: Vfx) {
    const mat = toonMaterial({ rim: 0.6, side: THREE.DoubleSide });
    const dg = dolphinGeo();
    for (let i = 0; i < 5; i++) { const mesh = new THREE.Mesh(dg, mat); mesh.visible = false; mesh.castShadow = true; scene.add(mesh); this.dolphins.push({ mesh, x: 0, z: 0, yaw: 0, t: 9, wait: 1 + i * 0.7, side: i % 2 ? 1 : -1, ahead: 4 + i * 3, splashed: false }); }
    this.fishMesh = new THREE.InstancedMesh(fishGeo(), mat, 28); this.fishMesh.count = 0; this.fishMesh.frustumCulled = false; scene.add(this.fishMesh);
    this.gulls = new THREE.InstancedMesh(gullGeo(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), 14); this.gulls.frustumCulled = false; scene.add(this.gulls);
    // lantern jellies: the Trench is lit by what lives in it
    {
      const jm = toonMaterial({ rim: 0.9, side: THREE.DoubleSide });
      let sd = 77;
      const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
      [0x7ffff0, 0xff8ad8, 0xb89aff].forEach((tint, k) => {
        const mesh = new THREE.InstancedMesh(jellyGeo(tint, 90 + k), jm, 30); mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
        const list: Jelly[] = [];
        for (let i = 0; i < 30; i++) {
          const a = rnd() * 6.283, rr = Math.sqrt(rnd()) * 0.86, depth = rnd();
          list.push({ x: TRENCH.x + Math.cos(a) * rr * (TRENCH.rx - 6), z: TRENCH.z + Math.sin(a) * rr * (TRENCH.rz - 6), y: TRENCH.floorY + 7 + depth * depth * 170, s: 0.7 + rnd() * rnd() * 2.6, ph: rnd() * 6.283, r: 1.5 + rnd() * 4, sp: 0.1 + rnd() * 0.2 });
        }
        this.jellies.push({ mesh, list });
      });
    }
    const wg = windGeo();
    for (let i = 0; i < 9; i++) {
      const wm = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uP: { value: 0 }, uA: { value: 1 } },
        // near the lens a stroke would be a white plank across the frame: it is air, and thins away. Seen along its
        // own length its curl stood on the sea as a white arch, so an end-on stroke is not drawn; and it runs out to a point
        vertexShader: 'varying vec2 vUv; varying float vNear; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vec3 ax = normalize((modelViewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz); vNear = smoothstep(12.0, 30.0, -mv.z) * smoothstep(0.4, 0.75, length(ax - normalize(mv.xyz) * dot(ax, normalize(mv.xyz)))); gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'varying vec2 vUv; varying float vNear; uniform float uP; uniform float uA; void main(){ float head = uP * 1.6 - 0.3; float a = smoothstep(head - 0.42, head - 0.1, vUv.x) * (1.0 - smoothstep(head - 0.08, head + 0.02, vUv.x)); a *= 1.0 - smoothstep(a * 0.7, a * 0.7 + 0.3, abs(vUv.y - 0.5) * 2.0); gl_FragColor = vec4(1.0, 1.0, 1.0, a * 0.8 * uA * vNear); }',
      });
      const mesh = new THREE.Mesh(wg, wm); mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 13; scene.add(mesh);
      this.streaks.push({ mesh, mat: wm, t: 9, life: 1 });
    }
    const whg = whaleGeo();
    const spots: [number, number, number, number][] = [[-40, 20, 120, 0.035], [60, -40, 150, -0.028], [-120, 120, 70, 0.045]];
    for (const [cx, cz, r, sp] of spots) { const mesh = new THREE.Mesh(whg, mat); mesh.visible = false; scene.add(mesh); this.whales.push({ mesh, a: cx, r, cx, cz, sp }); }
  }

  private openSea(x: number, z: number, depth = 7): boolean {
    const S = this.world.sea, s = S.surfaceAt(x, z);
    return s > -1e5 && s - S.floorAt(x, z) > depth && Math.abs(x) < 262 && Math.abs(z) < 262;
  }

  /** focus: the player (or their boat); vel: its velocity; sailing: at the helm */
  update(dt: number, focus: THREE.Vector3, vx: number, vz: number, sailing: boolean, cam: THREE.Camera): void {
    this.t += dt;
    // ---- lantern jellies drift and pulse in the Trench
    {
      const near = cam.position.y < -18 && Math.hypot(cam.position.x - TRENCH.x, cam.position.z - TRENCH.z) < 190;
      for (const J of this.jellies) {
        J.mesh.visible = near;
        if (!near) continue;
        for (let i = 0; i < J.list.length; i++) {
          const j = J.list[i], a = this.t * j.sp + j.ph, beat = Math.sin(this.t * 1.6 + j.ph * 3);
          this.p.set(j.x + Math.cos(a) * j.r, j.y + Math.sin(this.t * 0.35 + j.ph) * 1.6 + Math.max(0, beat) * 0.25, j.z + Math.sin(a) * j.r);
          this.e.set(Math.sin(a * 1.3) * 0.18, a, Math.cos(a * 1.1) * 0.18);
          this.s.set(j.s * (1 + beat * 0.1), j.s * (1 - beat * 0.14), j.s * (1 + beat * 0.1));
          J.mesh.setMatrixAt(i, this.m.compose(this.p, this.q.setFromEuler(this.e), this.s));
        }
        J.mesh.instanceMatrix.needsUpdate = true;
      }
      this.s.set(1, 1, 1);
    }
    const S = this.world.sea, sp = Math.hypot(vx, vz), surface = cam.position.y > -6;
    const hx = sp > 0.5 ? vx / sp : Math.sin(this.t * 0.1), hz = sp > 0.5 ? vz / sp : Math.cos(this.t * 0.1);

    // ---- dolphins: a pod picks you up when you sail fast in open water
    this.podT -= dt;
    const escort = sailing && sp > 7 && this.storm < 0.4 && this.openSea(focus.x, focus.z, 9);
    for (const d of this.dolphins) {
      if (d.t >= 1) {
        d.mesh.visible = false;
        d.wait -= dt;
        if (d.wait <= 0 && surface && (escort || (this.podT < 0 && this.storm < 0.4))) {
          // launch: beside the boat, or somewhere out in view
          let x: number, z: number;
          if (escort) { x = focus.x + hx * (d.ahead + sp * 0.9) + -hz * d.side * (5 + Math.random() * 5); z = focus.z + hz * (d.ahead + sp * 0.9) + hx * d.side * (5 + Math.random() * 5); d.yaw = Math.atan2(hx, hz) + d.side * -0.12; }
          else { const a = Math.random() * 6.283, r = 30 + Math.random() * 40; x = cam.position.x + Math.sin(a) * r; z = cam.position.z + Math.cos(a) * r; d.yaw = a + 1.6; }
          if (this.openSea(x, z, 5) && this.openSea(x + Math.sin(d.yaw) * 11, z + Math.cos(d.yaw) * 11, 4)) { d.x = x; d.z = z; d.t = 0; d.splashed = false; this.vfx.splash(x, S.surfaceAt(x, z), z, 0.8); }
          d.wait = escort ? 1.2 + Math.random() * 1.6 : 2 + Math.random() * 3;
        }
      } else {
        const dur = 1.15;
        d.t += dt / dur;
        const v = (escort ? sp + 2 : 9), fx = Math.sin(d.yaw), fz = Math.cos(d.yaw);
        d.x += fx * v * dt; d.z += fz * v * dt;
        const k = d.t, y = S.surfaceAt(d.x, d.z) + Math.sin(k * Math.PI) * 2.3 - 0.5;
        d.mesh.visible = true;
        d.mesh.position.set(d.x, y, d.z);
        d.mesh.rotation.set(-Math.cos(k * Math.PI) * 0.95, d.yaw, Math.sin(k * 6.283) * 0.25 * d.side, 'YXZ');
        if (k > 0.88 && !d.splashed) { d.splashed = true; this.vfx.splash(d.x + fx * 1.2, S.surfaceAt(d.x, d.z), d.z + fz * 1.2, 1); }
      }
    }
    if (this.podT < -6) this.podT = 14 + Math.random() * 18;

    // ---- flying fish: a school bursts out and skims the swell
    this.schoolT -= dt * (sailing ? 1.6 : 1);
    if (this.schoolT <= 0 && surface) {
      this.schoolT = 7 + Math.random() * 9;
      const a = Math.atan2(hx, hz) + (Math.random() - 0.5) * 1.6, r = 14 + Math.random() * 22;
      const x = focus.x + hx * 12 + Math.sin(a) * r, z = focus.z + hz * 12 + Math.cos(a) * r;
      if (this.openSea(x, z, 4)) {
        const dir = Math.atan2(hx, hz) + (Math.random() - 0.5) * 1.2, n = 6 + Math.floor(Math.random() * 6), y = S.surfaceAt(x, z);
        for (let i = 0; i < n && this.fish.length < 28; i++) { const d2 = dir + (Math.random() - 0.5) * 0.4, v = 12 + Math.random() * 5; this.fish.push({ x: x + (Math.random() - 0.5) * 5, y, z: z + (Math.random() - 0.5) * 5, vx: Math.sin(d2) * v, vy: 3.2 + Math.random() * 2.2, vz: Math.cos(d2) * v, t: -i * 0.07 - Math.random() * 0.2, life: 1.7 + Math.random() * 0.8 }); }
        this.vfx.splash(x, y, z, 0.6);
      }
    }
    let fi = 0;
    for (let i = this.fish.length - 1; i >= 0; i--) {
      const f = this.fish[i];
      f.t += dt;
      if (f.t < 0) continue;
      f.x += f.vx * dt; f.z += f.vz * dt; f.vy -= 5.2 * dt; f.y += f.vy * dt;
      const surf = S.surfaceAt(f.x, f.z);
      if (f.t > 0.3 && (f.y < surf || f.t > f.life + 1)) { this.vfx.splash(f.x, surf, f.z, 0.35); this.fish.splice(i, 1); continue; }
      this.e.set(-Math.atan2(f.vy, 14) * 0.8, Math.atan2(f.vx, f.vz), Math.sin(this.t * 30 + i) * 0.25, 'YXZ');
      this.m.compose(this.p.set(f.x, f.y, f.z), this.q.setFromEuler(this.e), this.s.set(1.5, 1.5, 1.5));
      this.fishMesh.setMatrixAt(fi++, this.m);
      if (Math.random() < dt * 10) this.vfx.spark({ x: f.x, y: f.y, z: f.z }, 0xdffaff, 1, 1);
    }
    this.fishMesh.count = fi; this.fishMesh.instanceMatrix.needsUpdate = true;

    // ---- wind you can see
    this.windT -= dt * (1 + this.storm * 3);
    if (this.windT <= 0 && surface) {
      this.windT = 0.9 + Math.random() * 1.6;
      const st = this.streaks.find((s) => s.t >= 1);
      if (st) {
        const a = Math.random() * 6.283, r = 18 + Math.random() * 70;
        const x = cam.position.x + Math.sin(a) * r + hx * 20, z = cam.position.z + Math.cos(a) * r + hz * 20;
        const base = Math.max(S.surfaceAt(x, z), this.world.terrain.upperAt(x, z), 0);
        st.mesh.position.set(x, base + 2.5 + Math.random() * 9, z);
        st.mesh.rotation.set((Math.random() - 0.5) * 0.3, Math.atan2(-WIND.z, WIND.x) + (Math.random() - 0.5) * 0.3, 0);
        st.mesh.scale.setScalar(0.8 + Math.random() * 0.9);
        st.t = 0; st.life = 2.4 + Math.random() * 1.2; st.mesh.visible = true;
      }
    }
    for (const st of this.streaks) {
      if (st.t >= 1) { st.mesh.visible = false; continue; }
      st.t += dt / st.life;
      st.mesh.position.addScaledVector(WIND, dt * (5 + this.storm * 9));
      st.mat.uniforms.uP.value = st.t; st.mat.uniforms.uA.value = surface ? 1 : 0;
    }

    // ---- gulls wheel over whichever island you are nearest
    this.gullT += dt;
    if (this.world.terrain.upperAt(focus.x, focus.z) > 0.5) this.gullC.lerp(this.p.set(focus.x, 0, focus.z), Math.min(1, dt * 0.15));
    for (let i = 0; i < 14; i++) {
      const ph = i * 1.7, r = 16 + (i % 5) * 7, w = (0.22 + (i % 3) * 0.05) * (i % 2 ? 1 : -1), a = this.gullT * w + ph;
      const x = this.gullC.x + Math.sin(a) * r + Math.sin(ph) * 20, z = this.gullC.z + Math.cos(a) * r + Math.cos(ph * 1.3) * 20;
      const y = Math.max(this.world.terrain.upperAt(x, z), 0) + 16 + (i % 4) * 5 + Math.sin(this.gullT * 0.4 + ph) * 3;
      const flap = Math.sin(this.gullT * (5 + (i % 3)) + ph);
      this.e.set(0, a + (w > 0 ? Math.PI / 2 : -Math.PI / 2), (w > 0 ? -0.35 : 0.35), 'YXZ');
      this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e), this.s.set(1.6, 1.6 + flap * 0.0, 1.6));
      // cheap flap: squash the wings' span while raising the body
      this.m.elements[4] += 0; this.m.elements[5] *= 1;
      // (one that flies by the lens is a flat grey sheet across the picture: it is not drawn within a few metres)
      const by = Math.hypot(x - cam.position.x, y - cam.position.y, z - cam.position.z), big = 1.6 * Math.min(1, Math.max(0, (by - 5) / 4));
      this.s.set(big * (0.82 + 0.18 * Math.cos(flap * 1.2)), big, big);
      this.m.compose(this.p.set(x, y + flap * 0.12, z), this.q, this.s);
      this.gulls.setMatrixAt(i, this.m);
    }
    this.gulls.instanceMatrix.needsUpdate = true;
    this.gulls.visible = surface;

    // ---- whales cross the sky of the Dry Deep
    const deep = cam.position.y < CEIL + 4;
    for (const w of this.whales) {
      w.mesh.visible = deep;
      if (!deep) continue;
      w.a += dt * w.sp;
      const x = w.cx + Math.sin(w.a) * w.r, z = w.cz + Math.cos(w.a) * w.r;
      w.mesh.position.set(x, CEIL - 9 + Math.sin(w.a * 3) * 2.5, z);
      w.mesh.rotation.set(Math.cos(w.a * 3) * 0.1, w.a + (w.sp > 0 ? Math.PI / 2 : -Math.PI / 2), Math.sin(this.t * 0.5) * 0.06, 'YXZ');
    }
  }
}

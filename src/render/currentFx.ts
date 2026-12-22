// The look of a sea current (src/game/currents.ts): long pale ribbons that run along it at its own speed and
// wind slowly round its heart, with bubbles carried between them. One draw call for each current in range,
// none for the rest. The ribbons turn to face the lens, thin out at the current's edge and fade at its two
// mouths, near the lens (so none cuts across the face) and far off into the water.

import * as THREE from 'three';
import type { Current, Currents } from '../game/currents';
import type { World } from '../sim/api';
import { PT, type Vfx } from './vfx';

/** a current is drawn within this of the lens (m); bubbles a second for each metre of it in range */
const NEAR = 60, RATE = 0.35;
/** ribbons in a current of 5 m, and the length of one dash of flow (m) */
const RIBBONS = 14, DASH = 11;

const VERT = /* glsl */ `
attribute vec3 aDir; attribute vec4 aRib; // side, metres along, half width, seed
uniform float uLen; varying vec4 vRib; varying float vD; varying float vEnd;
void main() {
  vec3 to = cameraPosition - position;
  vec3 s = cross(aDir, to); float l = length(s); s = l > 1e-4 ? s / l : vec3(0.0, 1.0, 0.0);
  vRib = aRib; vD = length(to);
  vEnd = smoothstep(0.0, 6.0, aRib.y) * smoothstep(0.0, 9.0, uLen - aRib.y);
  // (a ribbon by the lens is no wider on the screen than one across the shaft: it was a white plank)
  gl_Position = projectionMatrix * viewMatrix * vec4(position + s * aRib.x * min(aRib.z, vD * 0.0075), 1.0);
}`;
const FRAG = /* glsl */ `
uniform float uT; uniform float uSpeed; uniform float uK; varying vec4 vRib; varying float vD; varying float vEnd;
void main() {
  float u = fract((vRib.y - uT * uSpeed * (0.85 + vRib.w * 0.3)) / ${DASH.toFixed(1)} + vRib.w * 7.3);
  // a dash: a sharp head, a long tail that narrows
  float body = smoothstep(0.0, 0.75, u) * (1.0 - smoothstep(0.93, 1.0, u));
  float w = abs(vRib.x), edge = 1.0 - smoothstep(body * 0.8, body * 0.8 + 0.2, w);
  float a = body * edge * vEnd * uK * smoothstep(1.2, 4.0, vD) * (1.0 - smoothstep(${(NEAR * 0.55).toFixed(1)}, ${NEAR.toFixed(1)}, vD));
  if (a < 0.01) discard;
  // white in the middle, deep teal at the rim: it shows on bright haze and on dark water
  float core = 1.0 - smoothstep(body * 0.42, body * 0.58, w);
  gl_FragColor = vec4(mix(vec3(0.02, 0.3, 0.42), vec3(0.72, 0.97, 1.0), core), a * mix(0.4, 0.62, core));
  #include <colorspace_fragment>
}`;

/** the ribbons' material (one is kept for good by specimens.ts) */
export const currentMaterial = (uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms });

interface Drawn { c: Current; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; k: number }

export class CurrentFx {
  private owed = 0; private t = 0;
  private readonly drawn = new Map<string, Drawn>();
  private readonly d = new THREE.Vector3(); private readonly r = new THREE.Vector3(); private readonly u = new THREE.Vector3();
  constructor(private currents: Currents, private vfx: Vfx, private world: World, private scene: THREE.Scene) {}

  update(dt: number, lens: THREE.Vector3): void {
    this.t = (this.t + dt) % 3600;
    for (const [id, m] of this.drawn) if (this.currents.get(id) !== m.c) { m.mesh.removeFromParent(); m.mesh.geometry.dispose(); m.mesh.material.dispose(); this.drawn.delete(id); }
    for (const c of this.currents.list) {
      const far = lens.x < c.min.x - NEAR || lens.x > c.max.x + NEAR || lens.z < c.min.z - NEAR || lens.z > c.max.z + NEAR || lens.y < c.min.y - NEAR || lens.y > c.max.y + NEAR;
      let m = this.drawn.get(c.id);
      if (!m && c.active && !far) { m = { c, mesh: this.build(c), k: 0 }; this.drawn.set(c.id, m); this.scene.add(m.mesh); }
      if (m) {
        // (one switched on or off swells up or dies away)
        m.k += ((c.active ? 1 : 0) - m.k) * Math.min(1, dt * 1.5);
        m.mesh.visible = !far && m.k > 0.02;
        const U = m.mesh.material.uniforms; U.uT.value = this.t; U.uK.value = m.k;
      }
      if (c.active && !far) this.bubbles(c, dt, lens);
    }
  }

  private build(c: Current): Drawn['mesh'] {
    const n = c.pts.length - 1, pos: number[] = [], dir: number[] = [], rib: number[] = [], idx: number[] = [];
    const count = Math.round((RIBBONS * c.radius) / 5), step = c.length / n, p = new THREE.Vector3(), q = new THREE.Vector3();
    // a frame carried along the line, so the ribbons wind evenly and never twist at a bend
    const rs: THREE.Vector3[] = [], us: THREE.Vector3[] = [], r = new THREE.Vector3(1, 0, 0);
    for (let i = 0; i <= n; i++) {
      const d = this.d.copy(c.pts[Math.min(n, i + 1)]).sub(c.pts[Math.max(0, i - 1)]).normalize();
      if (!i && Math.abs(d.x) > 0.9) r.set(0, 0, 1);
      r.addScaledVector(d, -r.dot(d)).normalize(); rs.push(r.clone()); us.push(new THREE.Vector3().crossVectors(d, r));
    }
    const at = (i: number, k: number, out: THREE.Vector3) => {
      const seed = ((k * 0.618) % 1), a = k * 2.4 + i * step * 0.045 * (k % 2 ? 1 : 0.6), R = c.radius * (0.22 + 0.7 * Math.sqrt((k + 0.5) / count)) * (1 + 0.12 * Math.sin(i * step * 0.21 + seed * 9));
      return out.copy(c.pts[i]).addScaledVector(rs[i], Math.cos(a) * R).addScaledVector(us[i], Math.sin(a) * R);
    };
    for (let k = 0; k < count; k++) {
      const seed = (k * 0.618) % 1, half = 0.09 + 0.09 * ((k * 0.377) % 1), base = pos.length / 3;
      for (let i = 0; i <= n; i++) {
        at(i, k, p); at(Math.min(n, i + 1), k, q).sub(at(Math.max(0, i - 1), k, this.u)).normalize();
        for (const s of [-1, 1]) { pos.push(p.x, p.y, p.z); dir.push(q.x, q.y, q.z); rib.push(s, i * step, half, seed); }
        if (i < n) { const b = base + i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 3)); g.setAttribute('aRib', new THREE.Float32BufferAttribute(rib, 4));
    g.setIndex(idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, currentMaterial({ uT: { value: 0 }, uK: { value: 0 }, uSpeed: { value: c.speed }, uLen: { value: c.closed ? 1e6 : c.length } }));
    m.name = 'current:' + c.id;
    return m;
  }

  private bubbles(c: Current, dt: number, lens: THREE.Vector3): void {
    const n = c.pts.length - 1, seg = c.length / n, near: number[] = [];
    for (let i = 0; i < n; i++) if (c.pts[i].distanceToSquared(lens) < 900) near.push(i);
    if (!near.length) return;
    this.owed = Math.min(8, this.owed + dt * near.length * seg * RATE);
    while (this.owed >= 1) {
      this.owed--;
      const i = near[Math.floor(Math.random() * near.length)], a = c.pts[i], b = c.pts[i + 1];
      const d = this.d.copy(b).sub(a).normalize();
      this.r.set(-d.z, 0, d.x); if (this.r.lengthSq() < 0.01) this.r.set(1, 0, 0); this.r.normalize(); this.u.crossVectors(this.r, d);
      const t = Math.random(), k = Math.sqrt(Math.random()), q = k * c.radius * 0.9, th = Math.random() * 6.283, sp = c.speed * (1 - k * k * 0.6);
      const x = a.x + (b.x - a.x) * t + (this.r.x * Math.cos(th) + this.u.x * Math.sin(th)) * q;
      const y = a.y + (b.y - a.y) * t + (this.r.y * Math.cos(th) + this.u.y * Math.sin(th)) * q;
      const z = a.z + (b.z - a.z) * t + (this.r.z * Math.cos(th) + this.u.z * Math.sin(th)) * q;
      if (this.world.inWater(x, y + 0.3, z)) this.vfx.p(PT.bubble, x, y, z, d.x * sp * 0.8, d.y * sp * 0.8 + 0.3, d.z * sp * 0.8, 1.6, 0xd8fbff, 0.07 + Math.random() * 0.06, 0.12);
    }
  }
}

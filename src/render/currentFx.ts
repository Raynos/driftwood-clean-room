// The look of a sea current (src/game/currents.ts): long pale ribbons that run along it at its own speed and
// wind slowly round its heart, with bubbles carried between them. One draw call for each current in range,
// none for the rest. The ribbons are smooth curves that turn to face the lens and fade at the current's two mouths,
// near the lens (so none cuts across the face) and far off into the water. A dash of flow swells out of nothing, is
// fullest toward its head and dies to a point at both ends; which way it runs is told by its going and by the longer tail.
// Where there is something to look at behind the water (`Sight`), two ribbons in three stand aside.

import * as THREE from 'three';
import type { Current, Currents } from '../game/currents';
import type { World } from '../sim/api';
import { PT, type Vfx } from './vfx';

/** a current is drawn within this of the lens (m); bubbles a second for each metre of it in range */
const NEAR = 60, RATE = 0.35;
/** ribbons in a current of 5 m, and the length of one dash of flow (m) */
const RIBBONS = 11, DASH = 13;
/** steps of a ribbon between two points of its current (3 m apart): the curve is laid through them, never a corner */
const FINE = 5;
/** things worth seeing behind a current: up to this many balls, and rings of stone round an upright axis */
const BALLS = 5, RINGS = 5;
export interface Sight { /** x, y, z, radius */ balls: THREE.Vector4[]; /** the axis x, z and the radius of the rings */ axis: THREE.Vector3; /** their heights */ rings: number[] }

const VERT = /* glsl */ `
attribute vec3 aDir; attribute vec4 aRib; // side, metres along, half width, seed
uniform float uLen; uniform vec4 uBall[${BALLS}]; uniform vec3 uAxis; uniform float uRing[${RINGS}];
varying vec4 vRib; varying float vD; varying float vEnd;
/** 1 where the line from the lens through here goes on to something worth seeing */
float sight(vec3 d, float dist) {
  float k = 0.0;
  for (int i = 0; i < ${BALLS}; i++) {
    vec3 b = uBall[i].xyz - cameraPosition; float t = dot(b, d);
    k = max(k, step(dist, t) * (1.0 - smoothstep(uBall[i].w, uBall[i].w * 1.35, length(b - d * t))));
  }
  // the crowns: where the line meets their round, how high is it there?
  vec2 o = cameraPosition.xz - uAxis.xy; float a = dot(d.xz, d.xz), b = dot(o, d.xz), c = dot(o, o) - uAxis.z * uAxis.z, q = b * b - a * c;
  if (uAxis.z > 0.0 && q > 0.0 && a > 1e-4) {
    float t = (sqrt(q) - b) / a, y = cameraPosition.y + d.y * t;
    if (t > dist) for (int i = 0; i < ${RINGS}; i++) k = max(k, 1.0 - smoothstep(2.4, 4.2, abs(y - uRing[i])));
  }
  return k;
}
void main() {
  vec3 to = cameraPosition - position;
  vec3 s = cross(aDir, to); float l = length(s); s = l > 1e-4 ? s / l : vec3(0.0, 1.0, 0.0);
  vRib = aRib; vD = length(to);
  vEnd = smoothstep(0.0, 6.0, aRib.y) * smoothstep(0.0, 9.0, uLen - aRib.y);
  // (one ribbon in three keeps its place before a king)
  if (aRib.w > 0.34) vEnd *= 1.0 - sight(-to / max(vD, 1e-3), vD); else vEnd *= 1.0 - 0.35 * sight(-to / max(vD, 1e-3), vD);
  // (a ribbon by the lens is no wider on the screen than one across the shaft: it was a white plank)
  gl_Position = projectionMatrix * viewMatrix * vec4(position + s * aRib.x * min(aRib.z, vD * 0.011), 1.0);
}`;
const FRAG = /* glsl */ `
uniform float uT; uniform float uSpeed; uniform float uK; varying vec4 vRib; varying float vD; varying float vEnd;
void main() {
  float u = fract((vRib.y - uT * uSpeed * (0.85 + vRib.w * 0.3)) / ${DASH.toFixed(1)} + vRib.w * 7.3);
  // a dash: a long tail and a shorter head, both drawn out to a point
  float body = smoothstep(0.0, 0.62, u) * (1.0 - smoothstep(0.62, 1.0, u)), w = abs(vRib.x) / max(0.12 + 0.88 * body, 0.01);
  // soft from the middle out: light in the water, not a painted line
  float soft = 1.0 - smoothstep(0.0, 1.0, w); soft *= soft;
  float a = body * soft * vEnd * uK * smoothstep(1.6, 6.0, vD) * (1.0 - smoothstep(${(NEAR * 0.55).toFixed(1)}, ${NEAR.toFixed(1)}, vD));
  if (a < 0.008) discard;
  gl_FragColor = vec4(mix(vec3(0.1, 0.5, 0.66), vec3(0.6, 0.92, 0.98), soft), a * 0.42);
  #include <colorspace_fragment>
}`;

/** what the ribbons stand aside for, as the shader has it: always as many, so there is one program */
const seen = (s: Sight): Record<string, THREE.IUniform> => ({
  uBall: { value: Array.from({ length: BALLS }, (_, i) => s.balls[i] ?? new THREE.Vector4(0, 1e5, 0, 0.1)) }, uAxis: { value: s.axis }, uRing: { value: Array.from({ length: RINGS }, (_, i) => s.rings[i] ?? 1e5) },
});
/** the ribbons' material (one is kept for good by specimens.ts) */
export const currentMaterial = (uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...seen({ balls: [], axis: new THREE.Vector3(), rings: [] }), ...uniforms } });

interface Drawn { c: Current; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; k: number }

export class CurrentFx {
  private owed = 0; private t = 0;
  private readonly drawn = new Map<string, Drawn>();
  private readonly d = new THREE.Vector3(); private readonly r = new THREE.Vector3(); private readonly u = new THREE.Vector3();
  /** what the ribbons stand aside for; the angler's ball is moved as it goes */
  sight: Sight = { balls: [], axis: new THREE.Vector3(), rings: [] };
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
      const seed = (k * 0.618) % 1, half = 0.15 + 0.13 * ((k * 0.377) % 1), base = pos.length / 3, line: THREE.Vector3[] = [];
      for (let i = 0; i <= n; i++) line.push(at(i, k, new THREE.Vector3()));
      const curve = new THREE.CatmullRomCurve3(line, false, 'centripetal'), N = n * FINE;
      for (let i = 0; i <= N; i++) {
        curve.getPoint(i / N, p); curve.getTangent(i / N, q);
        for (const e of [-1, 1]) { pos.push(p.x, p.y, p.z); dir.push(q.x, q.y, q.z); rib.push(e, (i / FINE) * step, half, seed); }
        if (i < N) { const b = base + i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 3)); g.setAttribute('aRib', new THREE.Float32BufferAttribute(rib, 4));
    g.setIndex(idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, currentMaterial({ uT: { value: 0 }, uK: { value: 0 }, uSpeed: { value: c.speed }, uLen: { value: c.closed ? 1e6 : c.length }, ...seen(this.sight) }));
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

// The way down the Trench, alive. Two strings of lights wind down the shaft with the current, asleep until you are
// near: they wake below you in a wave, so the dark ahead is always filling with light. And half way, one of the lights is
// not a lamp. Something hangs it out of the long crack in the west wall; it is as long as a boat, it comes out with its
// mouth open, and it misses you by the length of an arm.
import * as THREE from 'three';
import { TRENCH } from '../../world/layout';
import { T, mixc, Builder } from '../geo';
import { glowc } from '../models/flora';
import { glowMaterial, toonMaterial, U } from '../toon';
import { CROWNS, KINGS, SHAFT, SHAFT_U } from './descent';

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const LIGHTS = 150, TOP = -40, FOOT = -214;
/** where the great angler waits, and where it goes */
const LAIR = V(SHAFT.x - 36, -151, SHAFT.z - 5), AWAY = V(SHAFT.x + 44, -168, SHAFT.z + 2);
/** it wakes when a diver is between these heights, inside `NEAR` metres of the shaft's middle */
const WAKES = -131, TOO_LOW = -160, NEAR = 26, RISE = 0.95, LUNGE = 1.75;

export interface DiveHooks { bubbles(p: THREE.Vector3, n: number, spread: number): void; shake(k: number): void; sound(name: 'boss_roar' | 'enemy_bite' | 'enemy_alert', p: THREE.Vector3, vol: number): void }

/** the angler: +z is its nose, the middle of it at the origin. Body, jaw (hinged at `HINGE`), and what glows on it. */
const HINGE = V(0, -1.0, 0.6);
function angler(): { body: THREE.BufferGeometry; jaw: THREE.BufferGeometry; eyes: THREE.BufferGeometry; lure: THREE.BufferGeometry } {
  const b = new Builder(808), j = new Builder(809), e = new Builder(810), l = new Builder(811);
  const back = 0x35276e, flank = 0x5a3f9e, belly = 0xb07ac0, gum = 0xc23a62, tooth = 0xfff0d8, fin = 0xe0608a;
  const lay = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  const skin = (p: THREE.Vector3): THREE.Color => mixc(p.y > 1.2 ? back : flank, p.y < -1.2 ? belly : back, p.y < -1.2 ? 0.7 : 0.25 + 0.25 * Math.sin(p.z * 1.7 + p.y));
  // tail to gill, then the great blunt head: the lathe's own axis laid along z
  b.lathe([[0.12, -9.2], [0.42, -8], [0.9, -6.4], [1.7, -4.4], [2.6, -2.4], [3.15, -0.6], [3.2, 0.8]], 16, skin, lay.clone().premultiply(T(0, 0.3, 0, 0, 0, 0, 0.86, 1.06, 1)), { jitter: 0.03 });
  // the upper head: a dome over the open mouth
  for (let i = 0; i < 9; i++) { const a = -1.45 + (i / 8) * 2.9, x = Math.sin(a) * 2.45, y = 0.3 + Math.cos(a) * 2.7; b.ico(1.25, 1, y > 1.4 ? back : flank, T(x, y, 1.6 - Math.abs(a) * 0.35, 0, a * 0.2, 0, 1, 1, 1.35), { jitter: 0.03 }); }
  b.ico(2.1, 2, back, T(0, 1.75, 2.0, 0.1, 0, 0, 1.12, 0.78, 1.05), { jitter: 0.03 });
  b.ico(2.5, 1, 0x2a0f38, T(0, -0.1, 0.9, 0, 0, 0, 0.95, 0.9, 0.5), { jitter: 0 }); // down its throat
  for (let i = 0; i <= 10; i++) { const a = -1.3 + (i / 10) * 2.6, r = 2.35; b.cone(0.2, i % 2 ? 1.0 : 1.7, 5, tooth, T(Math.sin(a) * r, 0.95 - Math.abs(a) * 0.55, 1.6 + Math.cos(a) * 2.0, Math.PI - 0.12, 0, 0)); b.ico(0.32, 1, gum, T(Math.sin(a) * r, 1.4 - Math.abs(a) * 0.55, 1.55 + Math.cos(a) * 2.0), { jitter: 0.03 }); }
  // the jaw, out past the head
  j.lathe([[0.001, -1.7], [1.5, -1.45], [2.45, -0.7], [2.75, 0.1], [2.45, 0.0], [1.6, -0.75], [0.001, -1.0]], 14, (p) => (p.y > -0.65 ? flank : belly), T(0, 0, 2.0, 0, 0, 0, 1, 0.85, 1.05), { jitter: 0.03 });
  for (let i = 0; i <= 10; i++) { const a = -1.5 + (i / 10) * 3.0; j.cone(0.22, i % 2 ? 1.9 : 1.1, 5, tooth, T(Math.sin(a) * 2.5, 0.75, 2.0 + Math.cos(a) * 2.6, -0.1, 0, 0)); }
  // fins like torn sails, rayed
  const sail = (pts: [number, number, number][], n: number): void => { for (let i = 0; i + 1 < pts.length / n; i++) for (let k = 0; k + 1 < n; k++) { const q = (r: number, c: number): THREE.Vector3 => V(...pts[r * n + c]); b.quad(q(i, k), q(i + 1, k), q(i + 1, k + 1), q(i, k + 1), i % 2 ? fin : mixc(fin, back, 0.35), true); } };
  const tail: [number, number, number][] = []; for (let i = 0; i <= 7; i++) { const a = -1.15 + (i / 7) * 2.3; tail.push([0, 0.3 + Math.sin(a) * 0.35, -8.8], [0, 0.3 + Math.sin(a) * 2, -10.4 - Math.cos(a)], [0, 0.3 + Math.sin(a) * (3.4 + (i % 2) * 0.7), -11.4 - Math.cos(a) * 1.7]); } sail(tail, 3);
  const top: [number, number, number][] = []; for (let i = 0; i <= 7; i++) { const z = 0.4 - i * 0.95, h = 2.3 * Math.sin(0.5 + (i / 7) * 2.4) + (i % 2) * 0.6; top.push([0, 3.0 - i * 0.3, z], [0, 3.4 - i * 0.3 + h, z - 1.3]); } sail(top, 2);
  for (const s of [1, -1]) { const f: [number, number, number][] = []; for (let i = 0; i <= 5; i++) { const a = -0.7 + i * 0.32; f.push([s * 2.5, -0.5 + Math.sin(a) * 0.5, -1.2], [s * (4.4 + (i % 2) * 0.5), -0.6 + Math.sin(a) * 2.6, -2.8 - Math.cos(a) * 1.3]); } sail(f, 2); }
  // lamps along its flank, as deep fish have
  for (const s of [1, -1]) for (let i = 0; i < 8; i++) { const t = i / 7, r = 2.75 * Math.pow(1 - t, 0.75) + 0.35; b.ico(0.22 - t * 0.09, 1, glowc(0x62f0e0, 0.5), T(s * r, 0.15 + Math.sin(i * 1.3) * 0.3, 0.2 - t * 7.6), { jitter: 0 }); }
  // the rod
  b.tube([V(0, 3.1, 1.2), V(0, 5.3, 2.4), V(0, 6.0, 4.8), V(0, 5.0, 6.9)], 0.24, 0.1, 6, flank);
  l.ico(0.62, 2, 0xffffff, T(0, 4.6, 7.1), { jitter: 0 }); for (let i = 0; i < 4; i++) l.cone(0.09, 1.0, 4, 0xffffff, T(Math.sin(i * 1.57) * 0.35, 3.75, 7.1 + Math.cos(i * 1.57) * 0.35, Math.PI), { jitter: 0 });
  for (const s of [1, -1]) { e.ico(0.55, 2, 0xffffff, T(s * 2.05, 2.0, 3.05, 0, s * 0.6, 0, 0.75, 1, 0.55), { jitter: 0 }); b.ico(0.78, 1, 0x1c1240, T(s * 1.98, 2.0, 2.85, 0, s * 0.6, 0, 0.8, 1, 0.55)); }
  return { body: b.build(), jaw: j.build(), eyes: e.build(), lure: l.build() };
}

const WAVE = 'uniform float uHero; uniform float uTime; varying vec3 vC; varying float vD;';

export class TrenchDive {
  readonly lights: THREE.InstancedMesh;
  readonly fish = new THREE.Group();
  /** what the angler is about: hanging its lamp out, waking, coming, gone (tests and frames read it) */
  state: 'wait' | 'wake' | 'lunge' | 'gone' = 'wait';
  /** what the current's ribbons stand aside for (currentFx.ts): the kings, the angler, the crowns */
  readonly sight = { balls: [...KINGS.map(([b, y]) => new THREE.Vector4(SHAFT.x + Math.sin(b) * 20.2, y + 8, SHAFT.z + Math.cos(b) * 20.2, 9.5)), new THREE.Vector4(0, 1e5, 0, 6)], axis: new THREE.Vector3(SHAFT.x, SHAFT.z, 15.6), rings: CROWNS.map(([y]) => y) };
  private t = 0; private life = 0; private snapped = false;
  private readonly jaw: THREE.Mesh; private readonly eyeMat: THREE.ShaderMaterial; private readonly lureMat: THREE.ShaderMaterial;
  private readonly hero = SHAFT_U.uDiver;
  private readonly from = LAIR.clone(); private readonly mid = new THREE.Vector3(); private readonly p = new THREE.Vector3(); private readonly d = new THREE.Vector3(); private readonly was = new THREE.Vector3(); private readonly vel = new THREE.Vector3();

  constructor(scene: THREE.Scene, private hooks: DiveHooks) {
    const bead = new THREE.IcosahedronGeometry(0.24, 1);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uHero: this.hero, uTime: U.uTime },
      vertexShader: `${WAVE}
        void main() {
          vec3 o = instanceMatrix[3].xyz; float ph = o.y * 1.7 + o.x;
          // awake within a good way below the diver and a little way above, each at its own moment
          float on = smoothstep(-46.0, -30.0, o.y - uHero + 4.0 * sin(ph * 5.0)) * (1.0 - smoothstep(16.0, 34.0, o.y - uHero));
          float k = 0.16 + on * (0.9 + 0.22 * sin(uTime * 1.7 + ph));
          o.xz += vec2(sin(uTime * 0.5 + o.y * 0.13), cos(uTime * 0.43 + o.y * 0.11)) * 0.5;
          vec3 w = o + mat3(instanceMatrix) * position * (0.55 + 0.75 * on);
          vC = instanceColor * k; vD = length(w - cameraPosition);
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
        }`,
      fragmentShader: `${WAVE} void main() { gl_FragColor = vec4(vC * (1.7 * exp(-vD * 0.011)), 0.0); }`,
    });
    this.lights = new THREE.InstancedMesh(bead, mat, LIGHTS);
    const m = new THREE.Matrix4(), c = new THREE.Color(), tint = [0xffc878, 0x74f4e2, 0xff9ac4, 0xc4a4ff];
    for (let i = 0; i < LIGHTS; i++) {
      const s = i % 2, t = (i - s) / (LIGHTS - 2), y = TOP + (FOOT - TOP) * t, a = t * 13.5 + s * Math.PI, r = 13.6 + Math.sin(i * 1.9) * 0.5, k = 0.8 + 0.7 * ((i * 0.618) % 1);
      m.makeScale(k, k * 1.3, k).setPosition(SHAFT.x + Math.sin(a) * r, y, SHAFT.z + Math.cos(a) * r);
      this.lights.setMatrixAt(i, m); this.lights.setColorAt(i, c.setHex(tint[Math.floor(t * 7.99) % 4]));
    }
    this.lights.computeBoundingSphere();
    this.lights.visible = false;
    const g = angler(), skin = toonMaterial({ rim: 0.8, side: THREE.DoubleSide, vertexExtra: 'transformed.x += sin(uTime * 5.5 + position.z * 0.55) * 0.035 * pow(max(0.0, 1.0 - position.z), 1.55);' });
    this.jaw = new THREE.Mesh(g.jaw, skin); this.jaw.position.copy(HINGE);
    this.eyeMat = glowMaterial({ color: 0xffe070, intensity: 0 }); this.lureMat = glowMaterial({ color: 0xffd080, intensity: 1.6 });
    this.fish.add(new THREE.Mesh(g.body, skin), this.jaw, new THREE.Mesh(g.eyes, this.eyeMat), new THREE.Mesh(g.lure, this.lureMat));
    this.fish.name = 'trench-angler'; this.fish.visible = false;
    scene.add(this.lights, this.fish);
  }

  /** put it back in its crack */
  reset(): void { this.state = 'wait'; this.t = 0; this.snapped = false; this.fish.scale.setScalar(1); }

  update(dt: number, hero: THREE.Vector3, cam: THREE.Vector3): void {
    this.life += dt;
    const F0 = this.fish, ball = this.sight.balls[KINGS.length]; ball.set(F0.position.x, F0.visible ? F0.position.y : 1e5, F0.position.z, 6);
    const inShaft = cam.y < -24 && ((cam.x - TRENCH.x) / TRENCH.rx) ** 2 + ((cam.z - TRENCH.z) / TRENCH.rz) ** 2 < 1.1;
    this.lights.visible = inShaft;
    if (dt > 0) { this.vel.lerp(this.d.copy(hero).sub(this.was).divideScalar(dt).clampLength(0, 20), Math.min(1, dt * 6)); this.was.copy(hero); }
    if (!inShaft) { this.fish.visible = false; if (this.state !== 'wait') this.reset(); return; }
    this.hero.value += (hero.y - this.hero.value) * Math.min(1, dt * 5);
    if (this.state === 'gone') { this.fish.visible = false; return; } // (once each dive: it comes back when you have left)
    const F = this.fish; F.visible = hero.y < -96;
    this.t += dt;
    const near = Math.hypot(hero.x - SHAFT.x, hero.z - SHAFT.z) < NEAR;
    if (this.state === 'wait') {
      // the lamp hangs out over the shaft, nodding; the rest of it is a darker piece of the dark
      F.position.set(LAIR.x + 13 + Math.sin(this.life * 0.4) * 0.8, LAIR.y + Math.sin(this.life * 0.7) * 0.7, LAIR.z);
      F.rotation.set(0.1 + Math.sin(this.life * 0.7) * 0.03, Math.PI / 2 - 0.12, 0, 'YXZ');
      this.jaw.rotation.x = 0.12 + Math.sin(this.life * 0.9) * 0.04;
      this.eyeMat.uniforms.uIntensity.value = 0.05; this.lureMat.uniforms.uIntensity.value = 1.5 + 0.35 * Math.sin(this.life * 2.1);
      if (near && hero.y < WAKES && hero.y > TOO_LOW) { this.state = 'wake'; this.t = 0; this.from.copy(F.position); this.hooks.sound('boss_roar', F.position, 0.55); this.hooks.shake(0.22); }
      return;
    }
    if (this.state === 'wake') {
      // the lamp flares, two eyes open behind it, and the mouth
      const k = Math.min(1, this.t / RISE), o = k * k * (3 - 2 * k);
      this.eyeMat.uniforms.uIntensity.value = 0.05 + 1.7 * o; this.lureMat.uniforms.uIntensity.value = 1.6 + 1.4 * o;
      this.jaw.rotation.x = 0.12 + 0.78 * o;
      F.position.copy(this.from); F.position.x -= Math.sin(k * Math.PI * 0.5) * 2.2; // (it draws back first)
      this.aim(F.position, hero, 0.12); if (Math.random() < dt * 14) this.hooks.bubbles(F.position, 4, 2.5);
      if (k >= 1) { this.state = 'lunge'; this.t = 0; this.from.copy(F.position); this.hooks.sound('enemy_alert', F.position, 0.6); }
      return;
    }
    // it comes: over the diver's shoulder, an arm's length wide of them, and away down the shaft's far end
    const k = Math.min(1, this.t / LUNGE);
    if (k < 0.36) { this.mid.copy(hero).addScaledVector(this.vel, LUNGE * (0.5 - k)); this.d.set(hero.x - SHAFT.x, 0, hero.z - SHAFT.z); if (this.d.lengthSq() < 0.1) this.d.set(0, 0, 1); this.d.normalize(); this.mid.addScaledVector(this.d, -6.4); this.mid.y += 1.2; }
    const s = k < 0.5 ? 2 * k * k : 0.5 + (k - 0.5), a = 1 - s;
    this.p.copy(this.from).multiplyScalar(a * a).addScaledVector(this.mid, 2 * a * s).addScaledVector(AWAY, s * s);
    // (a quadratic goes half way to its handle: pull it through)
    this.p.addScaledVector(this.mid, 2 * a * s).addScaledVector(this.from, -a * s).addScaledVector(AWAY, -a * s);
    this.aim(this.p, this.d.copy(this.p).multiplyScalar(2).sub(F.position), 1);
    F.position.copy(this.p);
    const gape = k < 0.46 ? 0.9 : 0.9 - 0.95 * Math.min(1, (k - 0.46) / 0.05);
    this.jaw.rotation.x = Math.max(0.0, gape);
    if (!this.snapped && k > 0.47) { this.snapped = true; this.hooks.sound('enemy_bite', F.position, 1); this.hooks.shake(0.5); this.hooks.bubbles(hero, 26, 2.4); }
    if (Math.random() < dt * 30) this.hooks.bubbles(F.position, 3, 2);
    this.eyeMat.uniforms.uIntensity.value = 1.75; this.lureMat.uniforms.uIntensity.value = 3 * (1 - k * 0.6);
    if (k >= 1) { this.state = 'gone'; F.visible = false; }
  }

  /** turn it from `at` toward `to` */
  private aim(at: THREE.Vector3, to: THREE.Vector3, k: number): void {
    const x = to.x - at.x, y = to.y - at.y, z = to.z - at.z, R = this.fish.rotation, yaw = Math.atan2(x, z), pitch = -Math.atan2(y, Math.hypot(x, z));
    let dy = yaw - R.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    R.set(R.x + (pitch - R.x) * k, R.y + dy * k, R.z * (1 - k), 'YXZ');
  }
}

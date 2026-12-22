// The tells and effects of boss moves that the sim plays but nothing drew (combat/defs.ts, bosses.ts):
// pulls (Rustjaw's chain haul, Maw's maelstrom, the Pearl Warden's undertow, Old Hunger's whirl, an angler's
// lure), Rustjaw's barnacle lobs, Scuttle's grapeshot from the swivel guns, Maw's muster, the pearl nova, and
// a dead boss's adds breaking and running. Each is a graphic cel shape with a cause (bible §9.3): the tell is
// drawn on the ground or on the boss, never over the hero, and it is one draw while it shows and none when
// it does not.

import * as THREE from 'three';
import type { Bus, CombatApi, EnemyState } from '../../sim/api';
import { U, toonMaterial } from '../toon';
import { PT, type Vfx } from '../vfx';

interface PullLook { color: number; color2: number; twist: number; lanes: number; /** widest a stroke gets, metres */ wide: number; chain?: boolean }
/** how each pulling move is drawn: lanes of strokes running in to the boss, wound into a spiral by `twist` */
const PULLS: Record<string, PullLook> = {
  haul: { color: 0xffa24a, color2: 0xfff0c8, twist: 0, lanes: 9, wide: 0.42, chain: true },
  maelstrom: { color: 0x38cfe6, color2: 0xf2ffff, twist: 2.6, lanes: 7, wide: 1.5 },
  undertow: { color: 0x58b4ff, color2: 0xeafcff, twist: 0.6, lanes: 12, wide: 0.6 },
  whirl: { color: 0x58b4ff, color2: 0xeafcff, twist: 3.2, lanes: 9, wide: 1.8 },
  lure: { color: 0xff62cc, color2: 0xffe4f6, twist: 0, lanes: 8, wide: 0.3 },
};
const LINKS = 44, LINK_GAP = 0.4;
const sat = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);

export class BossMoves {
  private group = new THREE.Group();
  private disc: THREE.Mesh; private discU: Record<string, { value: number | THREE.Color }>;
  private discK = 0;
  private chain: THREE.InstancedMesh;
  private shots: { at: { x: number; y: number; z: number }; t: number; boss: number; side: number }[] = [];
  private musterT = 0; private ringT = 0;
  private was = new Map<number, string>();
  private fading = new Set<number>();
  private t = 0; private acc = 0;
  private a = new THREE.Vector3(); private b = new THREE.Vector3(); private d = new THREE.Vector3();
  private m4 = new THREE.Matrix4(); private q = new THREE.Quaternion(); private q2 = new THREE.Quaternion(); private s = new THREE.Vector3(1, 1, 1);
  private readonly Y = new THREE.Vector3(0, 1, 0); private readonly Z = new THREE.Vector3(0, 0, 1);

  constructor(scene: THREE.Scene, private combat: CombatApi, private vfx: Vfx, bus: Bus) {
    scene.add(this.group);
    // ---- the pull: a disc on the ground, strokes born at its rim and running in, pointed where they lead
    const u = this.discU = { uT: { value: 0 }, uK: { value: 0 }, uWind: { value: 0 }, uTwist: { value: 0 }, uLanes: { value: 9 }, uWide: { value: 0.03 }, uCol: { value: new THREE.Color() }, uCol2: { value: new THREE.Color() } };
    this.disc = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: /* glsl */ `varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uT, uK, uWind, uTwist, uLanes, uWide; uniform vec3 uCol, uCol2; varying vec2 vP;
        void main() {
          float r = length(vP);
          if (r > 1.0) discard;
          float th = atan(vP.y, vP.x);
          float la = th * uLanes / 6.2832 + r * uTwist;
          float id = floor(la), x = fract(la) - 0.5;
          float h = fract(sin(id * 127.1 + 3.7) * 43758.5453);
          // along a stroke's life: 0 at the point that leads it in, 1 at the tail it leaves at the rim
          float l = fract(r * 1.5 + uT * (0.75 + h * 0.5) + h);
          float w = min(0.34, uWide * uLanes / (6.2832 * max(r, 0.08))) * smoothstep(0.0, 0.2, l) * pow(1.0 - l, 0.7) * (0.5 + 0.5 * h);
          float e = fwidth(la) * 1.2 + 0.012;
          float s = 1.0 - smoothstep(w - e, w + e, abs(x));
          float core = 1.0 - smoothstep(w * 0.4 - e, w * 0.4 + e, abs(x));
          // the rim: dashes that mark the reach while it pulls. Not during the windup: the telegraph ring already
          // marks this circle then, and two warnings for one spot are one warning (§9.3)
          float ring = (1.0 - smoothstep(0.012, 0.028, abs(r - 1.0 + 0.03))) * step(0.45, fract(th * 16.0 / 6.2832 - uT * 0.5)) * step(uWind, 0.001);
          float body = s * smoothstep(0.1, 0.28, r) * smoothstep(1.0, 0.9, r) * (0.22 + 0.78 * (1.0 - uWind));
          float a = max(body * 0.9, ring) * uK;
          if (a < 0.01) discard;
          gl_FragColor = vec4(mix(uCol, uCol2, core * step(ring, body)), a);
          #include <colorspace_fragment>
        }`,
    }));
    this.disc.visible = false; this.disc.frustumCulled = false; this.disc.renderOrder = 6;
    // ---- the haul's chain: links from the boss's claw to the hero, cast out over the windup, taut on the pull
    this.chain = new THREE.InstancedMesh(new THREE.TorusGeometry(0.19, 0.055, 5, 8).scale(1, 1.5, 1), toonMaterial({ rim: 0.8 }), LINKS);
    (this.chain.material as THREE.MeshLambertMaterial).color.set(0x8f93a4);
    this.chain.visible = false; this.chain.frustumCulled = false; this.chain.castShadow = true;
    this.group.add(this.disc, this.chain);

    bus.on('enemy:telegraph', (t) => {
      if (t.attackId !== 'grapeshot') return;
      this.shots.push({ at: t.pos, t: t.duration, boss: t.id, side: this.shots.length % 2 ? 1 : -1 });
    });
    bus.on('enemy:spawn', (s) => {
      // the marines Maw musters step out of a burst of spray at the gate
      const e = this.combat.get(s.id);
      if (!e || this.musterT <= 0) return;
      this.vfx.poof(this.a.set(e.pos.x, e.pos.y + 1, e.pos.z), 1.5, 0xbfe8ff);
      this.vfx.p(PT.ring, e.pos.x, e.pos.y + 0.2, e.pos.z, 0, 0, 0, 0.5, 0x7fdcff, 0.4, 3.2);
    });
  }

  /** A routed add that is fading shrinks away (BossFx.place calls this after the rig is placed). */
  place(e: EnemyState, root: THREE.Object3D): void {
    const f = e.vars.fade ?? 0;
    if (f > 0 && e.vars.rout) root.scale.multiplyScalar(Math.max(0.001, 1 - f * f));
  }

  update(dt: number): void {
    this.t += dt; this.acc += dt;
    const tick = this.acc > 0.09;
    if (tick) this.acc = 0;
    this.musterT = Math.max(0, this.musterT - dt);
    let puller: EnemyState | null = null, pull: PullLook | null = null;
    for (const e of this.combat.enemies) {
      const id = e.alive && e.atk && (e.ai === 'windup' || e.ai === 'attack') ? e.atk.id : '';
      const before = this.was.get(e.id) ?? '';
      const wind = id ? sat(e.atkT / Math.max(e.atk!.windup, 0.01)) : 0, live = !!id && e.atkT >= e.atk!.windup;
      if (id && PULLS[id] && (!puller || e.boss)) { puller = e; pull = PULLS[id]; }
      if (id === 'barnacles' && !live && tick) {
        // he tears them off his own shell: chips fly from his back as the arm comes up
        this.vfx.burst(this.a.set(e.pos.x, e.pos.y + e.height * 0.8, e.pos.z), { type: PT.diamond, n: 3, color: 0xd8e0d0, color2: 0x7a8a80, speed: [2, 5], up: 3, life: [0.3, 0.5], size: [0.1, 0.22], sizeEnd: 0, gravity: 14, radius: e.radius * 0.6 });
      }
      if (id === 'muster') {
        // the call: rings off his raised arm for as long as he holds it up, and the gate answers (see 'enemy:spawn')
        if (before !== 'muster') { this.musterT = 3; this.ringT = 0; }
        this.ringT -= dt;
        if (this.ringT <= 0 && !live) {
          this.ringT = 0.26;
          this.vfx.p(PT.ring, e.pos.x, e.pos.y + e.height * 1.05, e.pos.z, 0, 0.8, 0, 0.6, 0xffd45a, 0.5, 5.5);
          this.vfx.burst(this.a.set(e.pos.x, e.pos.y + e.height * 1.05, e.pos.z), { type: PT.streak, n: 5, color: 0xffd45a, color2: 0xffffff, speed: [4, 9], up: 5, life: [0.3, 0.6], size: [0.1, 0.18] });
        }
      }
      if (id === 'pearlNova') {
        const p = e.parts[0]?.pos ?? e.pos, py = e.parts[0] ? p.y : e.pos.y + e.height * 0.8;
        if (!live) {
          // light runs in to the pearl, and a ring closes on it: the burst comes when the ring gets there
          if (before !== 'pearlNova') this.vfx.p(PT.ring, p.x, py, p.z, 0, 0, 0, e.atk!.windup, 0xfff0ff, 9, 0.6);
          if (tick) for (let i = 0; i < 3; i++) {
            const a = Math.random() * 6.283, el = (Math.random() - 0.3) * 1.6, r = 4 + Math.random() * 2, c = Math.cos(el);
            this.vfx.p(PT.streak, p.x + Math.cos(a) * c * r, py + Math.sin(el) * r, p.z + Math.sin(a) * c * r, -Math.cos(a) * c * r * 2.2, -Math.sin(el) * r * 2.2, -Math.sin(a) * c * r * 2.2, 0.42, i ? 0xff9aec : 0xffffff, 0.2, 0.05);
          }
        } else if (this.was.get(-e.id - 1) !== 'fired') {
          this.was.set(-e.id - 1, 'fired');
          this.vfx.p(PT.star, p.x, py, p.z, 0, 0, 0, 0.2, 0xffffff, 4.5, 0.6);
          this.vfx.p(PT.ring, p.x, py, p.z, 0, 0, 0, 0.45, 0xff9aec, 0.6, 9);
        }
      } else this.was.delete(-e.id - 1);
      if (e.vars.rout && e.alive) {
        // broken: it runs with dust at its heels and sweat flying off it, then is gone in a puff
        if (tick && !(e.vars.fade > 0)) {
          this.vfx.dust(e.pos.x, e.pos.y, e.pos.z, 1, 0.3);
          if (Math.random() < 0.5) this.vfx.p(PT.drop, e.pos.x, e.pos.y + e.height * 1.05, e.pos.z, -e.vel.x * 0.3 + (Math.random() - 0.5) * 2, 2.5, -e.vel.z * 0.3 + (Math.random() - 0.5) * 2, 0.45, 0xcfefff, 0.14, 0.05, 9, 0, false);
        }
        if (e.vars.fade > 0 && !this.fading.has(e.id)) { this.fading.add(e.id); this.vfx.poof(this.a.set(e.pos.x, e.pos.y + e.height * 0.5, e.pos.z), 0.9, 0xf4f0ff); }
      }
      if (id) this.was.set(e.id, id); else this.was.delete(e.id);
    }
    this.pull(dt, puller, pull);
    this.grapeshot(dt);
  }

  private pull(dt: number, e: EnemyState | null, look: PullLook | null): void {
    const on = !!e && !!look;
    this.discK += ((on ? 1 : 0) - this.discK) * Math.min(1, dt * (on ? 10 : 5));
    this.disc.visible = this.discK > 0.02;
    this.chain.visible = false;
    if (!this.disc.visible) return;
    const u = this.discU;
    u.uT.value = this.t; u.uK.value = this.discK;
    if (!e || !look) return;
    const a = e.atk!, r = a.shape && a.shape.kind === 'circle' ? a.shape.r : 12, wind = sat(e.atkT / Math.max(a.windup, 0.01));
    u.uWind.value = e.atkT >= a.windup ? 0 : 1 - wind * 0.55;
    u.uTwist.value = look.twist; u.uLanes.value = look.lanes; u.uWide.value = look.wide / r;
    (u.uCol.value as THREE.Color).set(look.color); (u.uCol2.value as THREE.Color).set(look.color2);
    this.disc.position.set(e.pos.x, this.vfx.floor.groundAt(e.pos.x, e.pos.z, e.pos.y) + 0.14, e.pos.z);
    this.disc.scale.set(r, 1, r);
    if (!look.chain) return;
    // the chain: cast toward the hero over the windup (the tell), taut while it hauls
    const h = U.uTread.value[0];
    if (!h || Math.abs(h.x) > 1e5) return;
    const from = this.a.set(e.pos.x + Math.sin(e.yaw) * e.radius, e.pos.y + e.height * 0.55, e.pos.z + Math.cos(e.yaw) * e.radius);
    const to = this.b.set(h.x, this.vfx.floor.groundAt(h.x, h.y, e.pos.y) + 1.0, h.y);
    const full = from.distanceTo(to), out = e.atkT >= a.windup ? 1 : wind * wind, n = Math.min(LINKS, Math.floor((full * out) / LINK_GAP));
    if (n < 2) return;
    this.d.subVectors(to, from).normalize();
    this.q.setFromUnitVectors(this.Y, this.d);
    this.q2.setFromAxisAngle(this.Y, Math.PI / 2);
    const slack = e.atkT >= a.windup ? 0.15 : 1.2 * (1 - out);
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / Math.max(1, Math.floor(full / LINK_GAP));
      this.s.setScalar(1);
      this.m4.compose(this.b.copy(from).addScaledVector(this.d, k * full).setY(from.y + (to.y - from.y) * k - Math.sin(Math.min(1, k / Math.max(out, 0.01)) * Math.PI) * slack), i % 2 ? this.q.clone().multiply(this.q2) : this.q, this.s);
      this.chain.setMatrixAt(i, this.m4);
    }
    this.chain.count = n; this.chain.instanceMatrix.needsUpdate = true; this.chain.visible = true;
  }

  /** Scuttle's swivel guns: fuses spit on the rail while the spots are marked, then each gun's shot comes down its line. */
  private grapeshot(dt: number): void {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i], e = this.combat.get(s.boss);
      if (!e || !e.alive) { this.shots.splice(i, 1); continue; }
      // a gun on the rail to one side of him, above head height
      const gx = e.pos.x + Math.cos(e.yaw) * 3.2 * s.side - Math.sin(e.yaw) * 1.5, gy = e.pos.y + 2.4, gz = e.pos.z - Math.sin(e.yaw) * 3.2 * s.side - Math.cos(e.yaw) * 1.5;
      s.t -= dt;
      if (s.t > 0) {
        if (Math.random() < dt * 14) this.vfx.p(PT.star, gx + (Math.random() - 0.5) * 0.2, gy + Math.random() * 0.2, gz + (Math.random() - 0.5) * 0.2, 0, 1.2, 0, 0.18, 0xffc04a, 0.26, 0.05);
        continue;
      }
      const a = this.a.set(gx, gy, gz), b = this.b.set(s.at.x, s.at.y + 0.15, s.at.z);
      this.vfx.muzzle(a, this.d.subVectors(b, a).normalize(), 0xffd88a, 3);
      this.vfx.bolt(a, b, 0xffe2a8, 0.16, 0.12);
      this.vfx.p(PT.ring, b.x, b.y, b.z, 0, 0, 0, 0.3, 0xffe2a8, 0.3, 2.6);
      this.vfx.burst(b, { type: PT.diamond, n: 10, color: 0xc89a5a, color2: 0x7a5a3a, speed: [2, 7], up: 4, life: [0.35, 0.7], size: [0.1, 0.24], sizeEnd: 0, gravity: 14, additive: false });
      this.vfx.dust(b.x, b.y, b.z, 4, 0.4);
      this.shots.splice(i, 1);
    }
  }
}

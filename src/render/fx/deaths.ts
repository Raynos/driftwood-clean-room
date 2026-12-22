// How common foes go. Each kind has its own way: a pirate is knocked off his feet and loses his cutlass, a crab goes
// over and over in the sand, a gull drops out of the air in a rain of feathers, a jelly swells and pops, a ghost is
// drawn up out of the world. All of them go the way they were struck, as hard as they were struck, and never off a
// deck or into a wall (recoil.ts Room). Drawn only: the sim's body lies where it fell and drops its loot there.
// Bosses have their own endings (bossFx.ts, story).

import * as THREE from 'three';
import type { SfxName } from '../../sim/api';
import { PT, type Vfx } from '../vfx';
import { massOf, type Struck } from './recoil';

const sat = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const ease = (t: number) => t * t * (3 - 2 * t);
const UP = new THREE.Vector3(0, 1, 0);

export type Way = 'man' | 'tumble' | 'fall' | 'pop' | 'rise' | 'drift' | 'wilt' | 'crumble';
export interface DeathLook {
  way: Way;
  /** metres thrown by a blow of strength 1, how high, seconds in the air */
  far: number; up: number; air: number;
  /** turns about its own upright, radians, over the throw */
  whirl: number;
  /** seconds after the blow that it is gone, in what comes out of it */
  gone: number;
  /** what flies: its colours, and what sort of stuff it is */
  c: [number, number]; stuff: 'shell' | 'feather' | 'jelly' | 'wisp' | 'leaf' | 'bone' | 'stone' | 'bubble' | 'cloth' | 'ember' | 'glass';
  /** the sound of its going, over the kill's own */
  sfx: SfxName; pitch: number;
}
const D = (way: Way, far: number, up: number, air: number, whirl: number, gone: number, c: [number, number], stuff: DeathLook['stuff'], sfx: SfxName, pitch = 1): DeathLook => ({ way, far, up, air, whirl, gone, c, stuff, sfx, pitch });

/** by look first, then by body */
const LOOKS: Record<string, DeathLook> = {
  sand: D('tumble', 1.7, 0.7, 0.42, 7, 0.78, [0xf0a060, 0xffe6c0], 'shell', 'kill_shell', 1.15),
  barnacle: D('tumble', 1.4, 0.5, 0.4, 4, 0.86, [0x8a9ab4, 0xd8e0ec], 'shell', 'kill_shell', 0.8),
  glowback: D('tumble', 1.4, 0.5, 0.4, 5, 0.82, [0x4a4a92, 0x5ff0ff], 'glass', 'kill_shell', 0.95),
  cinder: D('tumble', 1.4, 0.5, 0.4, 5, 0.82, [0x4a3034, 0xff7a2a], 'ember', 'kill_shell', 0.85),
  stalker: D('tumble', 1.3, 0.45, 0.4, 3, 0.86, [0x7a5ab0, 0xff5ad0], 'shell', 'kill_shell', 0.75),
  gull: D('fall', 2.4, 0.9, 0.62, 0, 0.86, [0xffffff, 0xe8e0d0], 'feather', 'kill_feather', 1.1),
  hawk: D('fall', 2.4, 0.8, 0.6, 0, 0.86, [0x5a4040, 0xff9a3a], 'feather', 'kill_feather', 0.85),
  moth: D('fall', 1.6, 0.7, 0.8, 0, 0.95, [0xb89aff, 0xfff2b0], 'wisp', 'kill_feather', 1.3),
  puddle: D('pop', 0.55, 0.35, 0.2, 0, 0.17, [0x5fe0d8, 0xdffff8], 'jelly', 'kill_pop'),
  ghost: D('rise', 0.7, 1.5, 0.9, 1.6, 0.9, [0x8ff0d8, 0xe8fff8], 'wisp', 'kill_ghost'),
  golem: D('crumble', 0.35, 0, 0.5, 0, 0.72, [0x9a8a92, 0xff9a8a], 'stone', 'kill_stone', 0.8),
  marine: D('man', 1.3, 0.35, 0.4, 0, 0.9, [0x5a7a9a, 0xc9b27a], 'cloth', 'kill_body', 0.9),
  sentinel: D('drift', 1.0, 0, 0.8, 0.8, 0.95, [0x5a9a9a, 0xd8fff4], 'bubble', 'kill_stone', 1.1),
  skink: D('tumble', 1.6, 0.4, 0.36, 2.4, 0.84, [0x5a9a4a, 0xc8f08a], 'leaf', 'kill_body', 1.15),
  hound: D('tumble', 1.6, 0.45, 0.36, 2.4, 0.8, [0xf0e8d0, 0xbfa88a], 'bone', 'kill_bone'),
  lantern: D('drift', 0.9, 0.3, 0.7, 0.6, 0.8, [0xffc8f0, 0xfff0c0], 'bubble', 'kill_pop', 0.85),
  abyss: D('drift', 0.7, 0.2, 0.8, 0.4, 0.9, [0x9a7ad8, 0x8ff0ff], 'bubble', 'kill_pop', 0.7),
  wisp: D('pop', 0.6, 0.2, 0.2, 2, 0.2, [0xbfe8ff, 0xffffff], 'glass', 'kill_glass'),
};
const KINDS: Record<string, DeathLook> = {
  humanoid: D('man', 1.7, 0.45, 0.42, 0, 0.95, [0xd8c8a8, 0x8a5a4a], 'cloth', 'kill_body'),
  crab: LOOKS.sand, blob: LOOKS.puddle, flyer: LOOKS.gull, beast: LOOKS.skink, jelly: LOOKS.lantern,
  fish: D('drift', 1.3, 0.25, 0.7, 0.8, 0.85, [0xcffaff, 0xffffff], 'bubble', 'kill_pop', 0.9),
  plant: D('wilt', 0, 0, 0.5, 0, 0.95, [0x5fb04a, 0xff8ac0], 'leaf', 'kill_leaf'),
};
export const deathFor = (archetype: string, look: string): DeathLook => (archetype === 'fish' ? KINDS.fish : LOOKS[look]) ?? KINDS[archetype] ?? KINDS.humanoid;

/** where a thrown body is `u` (0..1) of the way through the air: fast off the blow, then it hangs */
export const thrown = (u: number): number => 1 - (1 - u) * (1 - u) * (1 - 0.35 * u);

/** One foe going. Made as it dies; `at(t)` each frame with the seconds since. */
export class Death {
  /** what to add to where it lay, the turn put before the body's own, its yaw, width, height and size */
  readonly off = new THREE.Vector3(); readonly turn = new THREE.Quaternion();
  yaw = 0; wide = 1; tall = 1; size = 1;
  /** it has burst: nothing is left to draw */
  gone = false;
  /** play its sound: as it lands, as it pops, or at once for those that do neither */
  sound: ((name: SfxName, pitch: number) => void) | null = null; private sounded = false;
  private readonly start = new THREE.Vector3(); private readonly dir = new THREE.Vector3(); private readonly axis = new THREE.Vector3();
  private readonly dist: number; private readonly up: number; private readonly yawTo: number; private readonly fall: number;
  private landed = false; private began = false; private trail = 0; private readonly p = new THREE.Vector3();

  /**
   * `from`: where the last blow had already shoved it (metres off its place). `drop`: how far the ground is under it (a
   * flyer). `yaw`: the way it faces. `room`: metres free along the blow.
   */
  constructor(readonly look: DeathLook, private readonly e: Struck & { pos: THREE.Vector3; height: number }, dir: THREE.Vector3, strength: number, from: THREE.Vector3, private readonly drop: number, yaw: number, room: number, private readonly vfx: Vfx) {
    const k = Math.pow(massOf(e), look.way === 'fall' ? -0.05 : -0.3) * (0.65 + 0.4 * Math.min(1.6, strength));
    this.start.copy(from); this.dir.copy(dir); this.axis.crossVectors(UP, dir).normalize();
    this.dist = Math.min(look.far * Math.min(1.7, k), room); this.up = look.up * Math.min(1.5, k); this.fall = look.way === 'fall' ? Math.max(0, drop) : 0;
    // a two-legged body falls on its back, so it is turned to face what struck it; it takes the short way round
    const face = Math.atan2(-dir.x, -dir.z) - yaw;
    this.yawTo = look.way === 'man' ? Math.atan2(Math.sin(face), Math.cos(face)) : 0;
  }

  private get size0(): number { return Math.max(0.35, this.e.radius * this.e.scale); }

  /** how much lower or higher the ground is where it has got to (actors.ts says) */
  floor = 0;

  at(t: number, dt: number): void {
    const L = this.look, o = this.off, w = L.way, u = sat(t / L.air), go = thrown(u);
    const run = w === 'man' || w === 'tumble' ? go * 0.8 + 0.2 * ease(sat((t - L.air) / 0.28)) : go; // it skids on after it lands
    const back = 1 - sat(t / 0.1);
    o.copy(this.dir).multiplyScalar(this.dist * run).addScaledVector(this.start, back);
    let y = this.up * 4 * u * (1 - u), lean = 0;
    this.wide = this.tall = this.size = 1;
    if (w === 'man') { this.yaw = this.yawTo * ease(sat(t / 0.1)); lean = -0.25 * Math.sin(Math.PI * u); y += 0.16 * Math.sin(Math.PI * sat((t - L.air) / 0.16)); }
    else if (w === 'tumble') { this.yaw = L.whirl * run * (this.e.scale > 1.2 ? 0.6 : 1); y += 0.22 * Math.sin(Math.PI * sat((t - L.air) / 0.18)); }
    else if (w === 'fall') { y -= this.fall * u * u; y += 0.3 * Math.sin(Math.PI * sat((t - L.air) / 0.2)); }
    else if (w === 'pop') { const s = 1 + 0.42 * ease(sat(t / L.gone)); this.wide = s * 1.05; this.tall = s * 0.94; }
    else if (w === 'rise') { y = L.up * ease(sat(t / L.gone)); const s = ease(sat((t - 0.12) / (L.gone - 0.12))); this.wide = 1 - 0.8 * s; this.tall = 1 + 0.9 * s; this.yaw = L.whirl * s; }
    else if (w === 'drift') { this.yaw = L.whirl * go; lean = 0.5 * go; const s = ease(sat((t - 0.3) / 0.5)); if (this.e.archetype === 'jelly') { this.wide = 1 + 0.15 * s; this.tall = 1 - 0.25 * s; } }
    else if (w === 'wilt') { lean = 0.5 * Math.exp(-t * 3) * Math.cos(t * 13); }
    else if (w === 'crumble') { const s = ease(sat((t - 0.18) / 0.5)); this.tall = 1 - 0.6 * s; this.wide = 1 + 0.18 * s; o.x += Math.sin(t * 75) * 0.035 * (1 - s); }
    o.y = y; this.turn.setFromAxisAngle(this.axis, lean);
    if (t > L.gone) { this.size = Math.max(0.001, 1 - (t - L.gone) * (w === 'pop' ? 60 : 9)); }
    this.fx(t, dt);
  }

  // ---- what comes off it ----------------------------------------------------------------
  private fx(t: number, dt: number): void {
    const S = this.look, lands = S.way === 'man' || S.way === 'tumble' || S.way === 'fall';
    if (!this.sounded && t >= (lands ? S.air : S.way === 'pop' ? S.gone : 0)) { this.sounded = true; this.sound?.(S.sfx, S.pitch); }
    const L = this.look, v = this.vfx, e = this.e, s = this.size0, p = this.p.copy(e.pos).add(this.off), mid = Math.min(1.2, e.height * e.scale * 0.45);
    p.y += this.floor;
    if (!this.began) { this.began = true; this.stuff({ x: p.x, y: p.y + mid, z: p.z }, 0.45, this.dir); }
    if (!this.landed && (L.way === 'man' || L.way === 'tumble' || L.way === 'fall') && t >= L.air) {
      this.landed = true;
      v.dust(p.x, p.y, p.z, Math.round(5 + s * 5), 0.24 + s * 0.12);
    }
    // a wake while it flies: feathers, bubbles, wisps, sand
    if ((this.trail += dt) > 0.045 && t < L.gone && t > 0) {
      this.trail = 0;
      const rx = (Math.random() - 0.5) * s, rz = (Math.random() - 0.5) * s;
      if (L.stuff === 'feather') v.p(PT.streak, p.x + rx, p.y + 0.2, p.z + rz, -this.dir.x + rx, 0.5, -this.dir.z + rz, 0.8, L.c[Math.random() < 0.7 ? 0 : 1], 0.13, 0.06, 1.6, 2.2, false);
      else if (L.way === 'rise') v.p(PT.glow, p.x + rx, p.y + 0.4 + Math.random() * 1.2, p.z + rz, rx, 1.6 + Math.random(), rz, 0.6, L.c[0], 0.2, 0.02);
      else if (L.stuff === 'bubble') v.bubbles(p.x + rx, p.y, p.z + rz, 1, s);
      else if (L.way === 'tumble' && t > L.air) v.dust(p.x, p.y, p.z, 1, 0.24);
      else if (L.way === 'crumble') v.p(PT.diamond, p.x + rx * 1.6, p.y + mid * 1.6, p.z + rz * 1.6, rx * 2, 1.5, rz * 2, 0.5, L.c[0], 0.2, 0.08, 16, 0, false);
    }
    if (!this.gone && t >= L.gone) { this.gone = true; this.end({ x: p.x, y: p.y + (L.way === 'man' ? 0.35 : L.way === 'rise' ? 1 : Math.min(mid, 0.6)), z: p.z }, s); }
  }

  /** the burst it leaves in: a ring and a soft puff in its own colour, and what it was made of */
  private end(p: { x: number; y: number; z: number }, s: number): void {
    const v = this.vfx, L = this.look, k = Math.min(2, 0.6 + s * 0.7);
    if (L.stuff === 'jelly') { v.splash(p.x, p.y, p.z, 1.1 * k); v.p(PT.ring, p.x, p.y, p.z, 0, 0, 0, 0.3, L.c[0], 0.3, 1.3 * k); }
    else if (L.stuff === 'bubble') v.bubbles(p.x, p.y, p.z, Math.round(12 * k), 0.9 * k);
    else if (L.way !== 'rise') v.burst(p, { type: PT.puff, n: Math.round(6 * k), color: mix(L.c[0], 0xfff4e0, 0.55), color2: 0xfff4e0, speed: [0.8, 2.6 * k], up: 1, life: [0.35, 0.6], size: [0.18 * k, 0.36 * k], sizeEnd: 0.04, drag: 2.5, radius: 0.3 * k, additive: false });
    else v.p(PT.ring, p.x, p.y, p.z, 0, 0, 0, 0.5, L.c[0], 1.1, 0.1);
    this.stuff(p, 1, UP);
  }

  /** `k` 0..1 of all it was made of, thrown along `dir` */
  private stuff(p: { x: number; y: number; z: number }, k: number, dir: THREE.Vector3): void {
    const v = this.vfx, L = this.look, s = Math.min(1.8, 0.7 + this.size0 * 0.6), n = (m: number) => Math.max(2, Math.round(m * k * s));
    const c = { color: L.c[0], color2: L.c[1], dir, spread: dir === UP ? 1.25 : 0.7 };
    switch (L.stuff) {
      case 'feather': v.burst(p, { ...c, type: PT.streak, n: n(20), speed: [1.5, 5], up: 1, life: [0.8, 1.5], size: [0.1, 0.17], sizeEnd: 0.05, gravity: 1.5, drag: 2.6, additive: false }); break;
      case 'shell': case 'stone': case 'bone': v.burst(p, { ...c, type: L.stuff === 'bone' ? PT.streak : PT.diamond, n: n(L.stuff === 'stone' ? 22 : 14), speed: [2, 7], up: 2.5, life: [0.5, 0.95], size: [0.09 * s, (L.stuff === 'stone' ? 0.3 : 0.2) * s], sizeEnd: 0.05, gravity: 17, additive: false }); break;
      case 'jelly': v.burst(p, { ...c, type: PT.drop, n: n(22), speed: [2.5, 7], up: 2, life: [0.4, 0.8], size: [0.1, 0.22], sizeEnd: 0.04, gravity: 15, additive: false }); v.burst(p, { ...c, type: PT.bubble, n: n(7), speed: [0.5, 2], up: 1.5, life: [0.6, 1.1], size: [0.08, 0.18], sizeEnd: 0.02, drag: 1.5, additive: false }); break;
      case 'leaf': v.burst(p, { ...c, type: PT.diamond, n: n(18), speed: [1.5, 5], up: 2.5, life: [0.7, 1.3], size: [0.09, 0.18], sizeEnd: 0.05, gravity: 4, drag: 1.8, additive: false }); break;
      case 'wisp': v.burst(p, { ...c, type: PT.glow, n: n(14), speed: [0.4, 2.2], up: 1.8, life: [0.6, 1.2], size: [0.1, 0.24], sizeEnd: 0.01, gravity: -1.2, drag: 1.5 }); break;
      case 'ember': v.burst(p, { color: L.c[0], color2: 0x241a20, dir, spread: c.spread, type: PT.diamond, n: n(10), speed: [2, 6], up: 2.5, life: [0.5, 0.9], size: [0.1, 0.22], sizeEnd: 0.05, gravity: 17, additive: false }); v.burst(p, { color: L.c[1], color2: 0xffd24a, type: PT.glow, n: n(10), speed: [1, 4], up: 3, life: [0.5, 1], size: [0.05, 0.1], sizeEnd: 0, gravity: -1, drag: 1 }); break;
      case 'glass': v.burst(p, { ...c, type: PT.diamond, n: n(16), speed: [3, 8], up: 2.5, life: [0.4, 0.8], size: [0.08, 0.2], sizeEnd: 0, gravity: 15 }); break;
      case 'cloth': v.burst(p, { ...c, type: PT.streak, n: n(9), speed: [1.5, 4.5], up: 2, life: [0.4, 0.8], size: [0.08, 0.14], sizeEnd: 0.03, gravity: 8, drag: 1.2, additive: false }); break;
      default: v.bubbles(p.x, p.y, p.z, n(8), 0.5);
    }
  }
}
const cA = new THREE.Color(), cB = new THREE.Color();
const mix = (a: number, b: number, k: number): number => cA.set(a).lerp(cB.set(b), k).getHex();

// ---- what they were holding ------------------------------------------------------------
interface Bit { o: THREE.Object3D; v: THREE.Vector3; ax: THREE.Vector3; w: number; t: number; down: boolean; floor: number; s0: number }
const ONE = new THREE.Quaternion();

/** Weapons knocked out of dead hands: they spin away along the blow, come down, lie a moment and are gone. */
export class Dropped {
  private bits: Bit[] = [];
  constructor(private readonly group: THREE.Object3D, private readonly groundAt: (x: number, z: number, y: number) => number) {}

  /** everything held in `hand` flies `dir`-ward */
  take(hand: THREE.Object3D, dir: THREE.Vector3, strength: number): void {
    for (const o of [...hand.children]) {
      if (!(o as THREE.Mesh).isMesh || (o as THREE.SkinnedMesh).isSkinnedMesh || this.bits.length > 7) continue;
      this.group.attach(o);
      const a = Math.random() * 1.2 - 0.6, x = dir.x * Math.cos(a) - dir.z * Math.sin(a), z = dir.z * Math.cos(a) + dir.x * Math.sin(a), sp = 1.6 + 1.4 * strength;
      this.bits.push({ o, v: new THREE.Vector3(x * sp, 4.6 + Math.random() * 1.2, z * sp), ax: new THREE.Vector3(z, 0.3, -x).normalize(), w: 13 + Math.random() * 5, t: 0, down: false, floor: this.groundAt(o.position.x, o.position.z, o.position.y + 0.3), s0: o.scale.x });
    }
  }

  update(dt: number): void {
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i], p = b.o.position; b.t += dt;
      if (!b.down) {
        b.v.y -= 17 * dt; p.addScaledVector(b.v, dt); b.o.quaternion.premultiply(ONE.setFromAxisAngle(b.ax, b.w * dt));
        const g = this.groundAt(p.x, p.z, p.y + 0.5);
        // (over an edge it goes on falling and is out of sight before it matters)
        if (p.y < g + 0.05 && b.v.y < 0) { if (b.v.y < -3) { p.y = g + 0.05; b.v.multiplyScalar(0.35); b.v.y = 1.6; b.w *= 0.45; } else { b.down = true; p.y = g + 0.05; b.t = Math.max(b.t, 0.7); } }
      }
      if (b.t > 1.5) b.o.scale.setScalar(Math.max(0.001, b.s0 * (1 - (b.t - 1.5) * 4)));
      if (b.t > 1.74) { b.o.removeFromParent(); this.bits.splice(i, 1); }
    }
  }
}

// The V3 people Kit fights (lane hero): the folk's body, face and planted feet, with a fighter's mind. The fight owns
// the clock: an attack's clip is held to the fight's own phase, so a blade lands when its danger shape says it does.
// actors.ts swaps one in for V2's figure as soon as that look's files are in.

import * as THREE from 'three';
import { markFigure } from '../toon';
import { weaponModel } from '../models/weapons';
import { CharBody } from './body';
import { Pose, nlerp4, sample, type Clip, type ClipBank } from './clips';
import { makeCrownPiece } from '../deep/tideCrown';
import type { ExprName, Viseme } from './faceRig';
import { Feet, type GroundAt } from './feet';
import { FAR_FROM } from './folk';
import { turnIn } from './heroV3';
import type { CharKit } from './load';

/** what each holds; a look with nothing here has it modelled into the body (the ghost's lantern) */
const ARMS: Record<string, { right?: string; left?: string }> = { deckhand: { right: 'cutlass' }, gunner: { right: 'pistol' }, corsair: { right: 'cutlass' }, marine: { right: 'trident' }, sentinel: { right: 'spear' }, cutthroat: { right: 'cutlass', left: 'cutlass' }, captain: { right: 'cutlass' }, admiral: { right: 'kraken' } };
/** clips that put something else in his right hand, and when (s): out of his coat, and back (null: an empty hand) */
const DRAWS: Record<string, Record<string, { hold: string | null; from: number; to: number }>> = {
  gunner: { bomb: { hold: null, from: 0.10, to: 1.30 } }, sentinel: { spear: { hold: null, from: 0.965, to: 1.45 } },
  captain: { pistolShot: { hold: 'flintlock', from: 0.22, to: 1.46 }, grapeshot: { hold: 'blunderbuss', from: 0.24, to: 1.62 }, whistle: { hold: null, from: 0.18, to: 1.10 }, beaten: { hold: null, from: 0.12, to: 99 }, beaten_idle: { hold: null, from: 0, to: 99 }, beaten_talk: { hold: null, from: 0, to: 99 }, dead: { hold: null, from: 0.12, to: 99 } },
};
/** the face for each turn of the fight */
const FACES: Record<string, { idle: ExprName; ready: ExprName; attack: ExprName; hurt: ExprName; dead: ExprName }> = {
  deckhand: { idle: 'glare', ready: 'sneer', attack: 'shout', hurt: 'hurt', dead: 'down' },
  cutthroat: { idle: 'glare', ready: 'sneer', attack: 'grit', hurt: 'hurt', dead: 'down' },
  gunner: { idle: 'grin', ready: 'grin', attack: 'laugh', hurt: 'surprise', dead: 'down' },
  corsair: { idle: 'glare', ready: 'sneer', attack: 'shout', hurt: 'hurt', dead: 'down' },
  captain: { idle: 'glare', ready: 'sneer', attack: 'shout', hurt: 'hurt', dead: 'down' },
  admiral: { idle: 'glare', ready: 'glare', attack: 'shout', hurt: 'grit', dead: 'down' },
  ghost: { idle: 'sad', ready: 'worry', attack: 'surprise', hurt: 'hurt', dead: 'down' },
};

/** put his weapons in his hands; a ghost has a light of his own */
export function arm(c: CharBody, who: string): void {
  const a = ARMS[who]; if (a?.right) c.sock.handR.add(weaponModel(a.right).mesh); if (a?.left) c.sock.handL.add(weaponModel(a.left).mesh);
  // the storm piece of the Tide Crown, worn as a jewel (storyProps.ts takes it off him)
  if (who === 'admiral') { const j = makeCrownPiece('storm'); j.name = 'jewel'; j.scale.setScalar(0.72); j.position.set(0, 0.03, 0.27); c.bone.chest.add(j); }
  if (who === 'ghost') c.skin.uGlow.value.set(0.34, 0.78, 0.66, 0.26);
}

export interface FoeAttack { id: string; anim: string; windup: number; active: number; recover: number }
export interface FoeIn {
  x: number; y: number; z: number; yaw: number; speed: number; scale: number;
  /** the attack in hand and the seconds since its wind-up began, or null */
  atk: FoeAttack | null; atkT: number;
  /** seconds since the last blow landed on him, and since he fell (below 0: alive) */
  hitT: number; deadT: number;
  stagger: boolean; aggro: boolean;
  /** what his eyes are on (world), or null */
  gaze: THREE.Vector3 | null;
  /** how far the lens is (m) */
  far: number;
}

/** where a clip stands `t` seconds into an attack: its marks are pinned to the ends of the wind-up and of the strike */
export function attackAt(c: Pick<Clip, 'dur' | 'marks'>, a: Pick<FoeAttack, 'windup' | 'active' | 'recover'>, t: number): number {
  const w = c.marks?.wind ?? c.dur * 0.35, h = c.marks?.hit ?? c.dur * 0.6;
  if (t < a.windup) return (t / Math.max(a.windup, 1e-3)) * w;
  if (t < a.windup + a.active) return w + ((t - a.windup) / Math.max(a.active, 1e-3)) * (h - w);
  return Math.min(c.dur, h + ((t - a.windup - a.active) / Math.max(a.recover, 1e-3)) * (c.dur - h));
}

export class FoeAnim {
  readonly out: Pose;
  clip = 'idle'; t = 0; footL = 1; footR = 1;
  private from: Pose; private fade = 1; private fadeT = 0.2; private idleT = 0; private lastAtkT = 0; private lastHit = 1e6; private side = false; private running = false;
  constructor(readonly bank: ClipBank, seed = 0) {
    this.out = new Pose(bank.bones.length); this.from = new Pose(bank.bones.length); this.t = seed; this.idleT = (seed * 3.7) % 5;
    sample(this.get('idle'), this.t, this.out);
  }
  has(n: string): boolean { return this.bank.clips.has(n); }
  private get(n: string): Clip { return this.bank.clips.get(n) ?? this.bank.clips.get('idle')!; }
  private go(n: string, secs: number, at = 0): void { this.from.copy(this.out); this.fade = 0; this.fadeT = secs; this.clip = n; this.t = at; }
  private get over(): boolean { const c = this.get(this.clip); return !c.loop && this.t >= c.dur; }
  /** an attack's clip: by its own name, else a cut */
  swing(a: FoeAttack): string { return this.has(a.id) ? a.id : this.has('slash') ? 'slash' : [...this.bank.clips.values()].find((c) => c.marks)?.name ?? 'ready'; }

  update(dt: number, s: Pick<FoeIn, 'atk' | 'atkT' | 'hitT' | 'deadT' | 'stagger' | 'aggro' | 'speed'>): Pose {
    const struck = s.hitT < this.lastHit && s.hitT < 0.2; this.lastHit = s.hitT;
    let step = dt;
    if (s.deadT >= 0) { if (this.clip !== 'dead') this.go('dead', 0.05); this.t = s.deadT; step = 0; }
    else if (s.stagger) { if (this.clip !== 'stagger') this.go('stagger', 0.10); }
    else if (s.atk) {
      const n = this.swing(s.atk); if (this.clip !== n || s.atkT < this.lastAtkT) this.go(n, 0.12);
      this.t = attackAt(this.get(n), s.atk, s.atkT); step = 0;
    } else if (struck) { this.side = !this.side; this.go(this.side ? 'hurt_a' : 'hurt_b', 0.03); }
    else if ((this.clip === 'hurt_a' || this.clip === 'hurt_b') && !this.over) { /* let it play out */ }
    else {
      const w = this.get('walk').speed, r = this.has('run') ? this.get('run').speed : 1e6, mid = (w + r) / 2;
      this.running = s.speed > (this.running ? mid * 0.85 : mid);
      const want = s.speed > 0.35 ? (this.running ? 'run' : 'walk') : s.aggro && this.has('ready') ? 'ready' : 'idle';
      if (want !== 'idle') { if (this.clip !== want) this.go(want, want === 'ready' ? 0.22 : 0.18, want === 'ready' ? 0 : this.stride(want)); }
      else if (this.clip === 'idle_look') { if (this.over) { this.go('idle', 0.3); this.idleT = 0; } }
      else if (this.clip !== 'idle') this.go('idle', 0.4);
      else if ((this.idleT += dt) > 6 && this.has('idle_look')) this.go('idle_look', 0.3);
    }
    this.lastAtkT = s.atk ? s.atkT : 0;
    const c = this.get(this.clip);
    this.t += c.gait && c.speed > 0 ? (step * Math.max(0.35, s.speed)) / c.speed : step;
    sample(c, this.t, this.out); this.contact(c);
    this.blend(dt);
    return this.out;
  }
  private blend(dt: number): void {
    if (this.fade < 1) {
      this.fade = Math.min(1, this.fade + dt / this.fadeT); const e = this.fade * this.fade * (3 - 2 * this.fade), o = this.out, f = this.from;
      for (let b = 0; b < o.n; b++) nlerp4(o.q, b * 4, f.q, b * 4, o.q, b * 4, e);
      for (let i = 0; i < 3; i++) o.p[i] = f.p[i] + (o.p[i] - f.p[i]) * e;
    }
  }
  /** down for good but not dead: the fall onto his seat, then sitting there, then talking */
  sit(dt: number, talking: boolean): Pose {
    const down = this.clip.startsWith('beaten') && (this.clip !== 'beaten' || this.over);
    if (!this.clip.startsWith('beaten')) this.go('beaten', 0.05);
    else if (down) { const want = talking ? 'beaten_talk' : 'beaten_idle'; if (this.clip !== want) this.go(want, 0.45); }
    const c = this.get(this.clip); this.t += dt; sample(c, this.t, this.out); this.contact(c); this.blend(dt); return this.out;
  }
  /** a walk that breaks into a run keeps its step */
  private stride(to: string): number { const c = this.get(this.clip); return c.gait ? (((this.t / c.dur) % 1) + 1) % 1 * this.get(to).dur : 0; }
  private contact(c: Clip): void {
    const u = c.loop ? ((this.t / c.dur) % 1 + 1) % 1 : Math.min(0.9999, Math.max(0, this.t / c.dur));
    const on = (s: string): number => (s.charCodeAt(Math.min(s.length - 1, Math.floor(u * s.length))) === 49 ? 1 : 0);
    this.footL = on(c.cl); this.footR = on(c.cr);
  }
}

const v = new THREE.Vector3(), w = new THREE.Vector3(), qr = new THREE.Quaternion(), e = new THREE.Euler();

export class Foe {
  readonly char: CharBody; readonly anim: FoeAnim; readonly feet: Feet; readonly root: THREE.Group;
  /** how tall he stands, hat and all (m) */
  readonly height: number;
  groundAt: GroundAt | null = null;
  private faces: (typeof FACES)[string]; private airy: boolean;
  /** what his right hand holds, by name ('' his own weapon) */ private held = new Map<string, THREE.Object3D>();
  private last = new THREE.Vector3(NaN); private look = 0; private lookY = 0; private blinkT = 2; private blinkU = 1; private seed: number;

  constructor(kit: CharKit, readonly who: string, seed = 1) {
    const c = this.char = new CharBody(kit); this.root = c.root; this.seed = 1 + (Math.floor(seed * 7919) % 2147483646);
    this.anim = new FoeAnim(kit.bank, (seed * 1.37) % 4); this.feet = new Feet(c); this.faces = FACES[who] ?? FACES.deckhand;
    this.airy = kit.face.mark === 'blank';
    if (!c.mesh.geometry.boundingBox) c.mesh.geometry.computeBoundingBox();
    this.height = c.mesh.geometry.boundingBox!.max.y;
    arm(c, who);
    if (DRAWS[who]) { this.held.set('', c.sock.handR.children[0]); for (const d of Object.values(DRAWS[who])) if (d.hold && !this.held.has(d.hold)) { const m = weaponModel(d.hold).mesh; m.visible = false; c.sock.handR.add(m); this.held.set(d.hold, m); } }
    markFigure(this.root);
  }
  flash(k: number): void { this.char.flash(k); }
  setTint(c: THREE.ColorRepresentation, k: number): void { this.char.setTint(c, k); }

  /** `scale` is the fight's own (a pop as he appears, a shrink as he goes); the caller places the root */
  update(dt: number, s: FoeIn): void {
    const c = this.char, near = s.far < FAR_FROM; c.lod(!near);
    c.setPose(this.anim.update(dt, s));
    // a planted foot is worked out in metres of the world: only at his full size, and only on legs that stand
    const whole = Math.abs(s.scale - this.size) < 0.02;
    if (s.far < 40 && !this.airy) this.feet.update(dt, this.anim, this.groundAt, whole && s.deadT < 0);
    if (s.far >= 40) return;
    // a blow he fights through still rocks him
    const k = Math.max(0, 1 - s.hitT / 0.22); if (k > 0 && s.atk && s.deadT < 0) turnIn(c.bone.chest, qr.setFromEuler(e.set(-0.32 * k * k, 0.16 * k * k, 0)), 1, this.root);
    if (near) this.gaze(dt, s);
    if (dt > 0) { v.set(s.x, s.y, s.z); if (v.distanceToSquared(this.last) < 4) w.copy(this.last).sub(v).divideScalar(dt); else w.set(0, 0, 0); this.last.copy(v); c.springs.wind.lerp(w.add(v.set(0.8, 0, 0.5)), Math.min(1, dt * 8)); }
    this.draw();
    const f = c.face, x = s.deadT >= 0 ? this.faces.dead : s.hitT < 0.3 || s.stagger ? this.faces.hurt : s.atk ? this.faces.attack : s.aggro ? this.faces.ready : this.faces.idle;
    if (f.expr !== x) f.ease(x);
    this.blink(dt);
    c.update(dt);
  }
  private blink(dt: number): void {
    const f = this.char.face; this.blinkT -= dt; if (this.blinkT < 0) { this.seed = (this.seed * 16807) % 2147483647; this.blinkT = 2 + (this.seed / 2147483647) * 4; this.blinkU = 0; }
    this.blinkU = Math.min(1, this.blinkU + dt / 0.18); f.blink = this.airy ? 0 : this.blinkU < 0.35 ? this.blinkU / 0.35 : 1 - (this.blinkU - 0.35) / 0.65;
  }
  /** the pistol comes out and the cutlass goes away */
  private draw(): void {
    if (!this.held.size) return; const d = DRAWS[this.who][this.anim.clip], on = d && this.anim.t >= d.from && this.anim.t < d.to ? d.hold : '';
    for (const [n, m] of this.held) m.visible = n === on;
  }

  /** beaten, and staying (chars/beaten.ts places the root; `hat` moves what the clips do not know of) */
  sit(dt: number, s: { hero: THREE.Vector3; mouth: Viseme | null; talking: boolean; yaw: number; far: number }, hat: () => void): void {
    const c = this.char; c.lod(false); c.setPose(this.anim.sit(dt, s.talking)); hat();
    const settled = this.anim.clip !== 'beaten', p = this.root.position;
    if (settled) this.gaze(dt, { x: p.x, z: p.z, yaw: s.yaw, gaze: s.hero, deadT: -1, stagger: false, aggro: true });
    c.springs.wind.lerp(v.set(0.8, 0, 0.5), Math.min(1, dt * 4)); this.draw();
    const f = c.face, x: ExprName = !settled ? 'hurt' : s.talking ? 'sad' : 'down'; if (f.expr !== x) f.ease(x);
    f.say(s.mouth); this.blink(dt); c.update(dt);
  }

  /** his full size in the world: set once by whoever places him */
  size = 1;
  /** 0..1: how far the mist has closed over him (the ghost, between here and there) */
  gone(k: number): void { const c = this.char, h = c.hull?.material as THREE.Material | undefined; if (c.skin.uGone.value === k) return; c.skin.uGone.value = k; if (h?.userData.gone) h.userData.gone.value = k; if (this.airy) c.skin.uGlow.value.w = 0.26 + k * 0.9; c.mesh.castShadow = k < 0.5; }

  private gaze(dt: number, s: Pick<FoeIn, 'x' | 'z' | 'yaw' | 'gaze' | 'deadT' | 'stagger' | 'aggro'>): void {
    let ty = 0, on = 0;
    if (s.gaze && s.deadT < 0 && !s.stagger && s.aggro) { const a = Math.atan2(s.gaze.x - s.x, s.gaze.z - s.z) - s.yaw, y = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(y) < 1.6) { ty = Math.max(-0.8, Math.min(0.8, y)); on = 1; } }
    this.look += (on - this.look) * Math.min(1, dt * 6); this.lookY += (ty - this.lookY) * Math.min(1, dt * 8);
    if (this.look > 0.01) turnIn(this.char.bone.head, qr.setFromEuler(e.set(0, this.lookY * 0.6, 0)), this.look, this.root);
  }

  /** the shared files stay; what this one made for himself goes */
  dispose(): void { this.root.removeFromParent(); this.char.material.dispose(); (this.char.hull?.material as THREE.Material | undefined)?.dispose(); this.char.mesh.skeleton.dispose(); }
}

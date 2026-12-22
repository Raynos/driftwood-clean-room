// The V3 folk (lane hero): everybody but Kit. A person is the hero's own body, face, springs and planted feet, with a
// smaller mind: stand, look about, talk, walk, sit, and whatever clips a scene asks for by name. actors.ts draws a
// villager with one as soon as that person's files are in; until then, and for people not made yet, V2's figure stands in.

import * as THREE from 'three';
import type { MoveAnim } from '../models/humanoid';
import { markFigure } from '../toon';
import { CharBody } from './body';
import { Pose, nlerp4, sample, type Clip, type ClipBank } from './clips';
import type { ExprName, Viseme } from './faceRig';
import { Feet, type GroundAt } from './feet';
import { turnIn } from './heroV3';
import type { CharKit } from './load';

/** past this (m) a body draws its far model: a shorter index list over the same vertices */
export const FAR_FROM = 14;
/** what the game's words for a pose play, when the person has no clip of that very name */
const CLIP_OF: Partial<Record<MoveAnim, string>> = { run: 'walk', sprint: 'walk', wade: 'walk', aim: 'idle', cheer: 'talk' };

/** Which clip, and how far into it: a change dies away from what was on show, so nothing pops. */
export class FolkAnim {
  readonly out: Pose;
  clip = 'idle'; t = 0; footL = 1; footR = 1;
  /** a one-shot asked for by a scene, and what follows it */
  private then: string | null = null;
  private fresh = true;
  private from: Pose; private fade = 1; private fadeT = 0.25; private idleT = 0; private looks = 0;
  constructor(readonly bank: ClipBank, seed = 0) {
    this.out = new Pose(bank.bones.length); this.from = new Pose(bank.bones.length); this.t = seed; this.idleT = (seed * 3.7) % 5;
    sample(this.get('idle'), this.t, this.out);
  }
  has(n: string): boolean { return this.bank.clips.has(n); }
  private get(n: string): Clip { return this.bank.clips.get(n) ?? this.bank.clips.get('idle')!; }

  /** go to a clip over `secs`; a one-shot hands on to `then` (or holds its last frame) */
  go(n: string, secs = 0.3, then: string | null = null, at = 0): void {
    if (n === this.clip) { this.then = then; return; }
    this.from.copy(this.out); this.fade = secs > 0 ? 0 : 1; this.fadeT = Math.max(secs, 1e-3); this.clip = n; this.t = at; this.then = then;
  }
  get over(): boolean { const c = this.get(this.clip); return !c.loop && this.t >= c.dur; }

  /** `want` is what the game asks of them now; `speed` paces the walk */
  update(dt: number, want: string, speed: number): Pose {
    const base = this.has(want) ? want : 'idle', idle = this.clip === 'idle' || this.clip === 'idle_look';
    if (this.then !== null && this.over) this.go(this.then, 0.3);
    if (this.fresh) { this.fresh = false; if (base !== 'idle' && this.clip === 'idle') this.go(base, 0); } // whoever is met sitting is sitting already
    if (this.then === null) {
      const down = this.get(this.clip).seat !== undefined, low = this.get(base).seat !== undefined;
      if (low && !down && this.has('sit_down')) this.go('sit_down', 0.2, base);
      else if (down && !low && this.has('stand_up')) this.go('stand_up', 0.2, base);
      else if (base !== 'idle') { if (this.clip !== base) this.go(base, base === 'walk' ? 0.22 : 0.35); }
      else if (!idle) this.go('idle', 0.35);
      else if (this.clip === 'idle_look') { if (this.over) { this.go('idle', 0.3); this.idleT = 0; } }
      else if ((this.idleT += dt) > 7 + (this.looks % 3) * 2.3 && this.has('idle_look')) { this.looks++; this.go('idle_look', 0.3); }
    }
    const c = this.get(this.clip);
    this.t += this.clip === 'walk' && c.speed > 0 ? dt * Math.max(0.35, speed) / c.speed : dt;
    sample(c, this.t, this.out); this.contact(c);
    if (this.fade < 1) {
      this.fade = Math.min(1, this.fade + dt / this.fadeT); const e = this.fade * this.fade * (3 - 2 * this.fade), o = this.out, f = this.from;
      for (let b = 0; b < o.n; b++) nlerp4(o.q, b * 4, f.q, b * 4, o.q, b * 4, e);
      for (let i = 0; i < 3; i++) o.p[i] = f.p[i] + (o.p[i] - f.p[i]) * e;
    }
    return this.out;
  }
  private contact(c: Clip): void {
    const u = c.loop ? ((this.t / c.dur) % 1 + 1) % 1 : Math.min(0.9999, Math.max(0, this.t / c.dur));
    const on = (s: string): number => (s.charCodeAt(Math.min(s.length - 1, Math.floor(u * s.length))) === 49 ? 1 : 0);
    this.footL = on(c.cl); this.footR = on(c.cr);
  }
}

export interface FolkIn {
  x: number; y: number; z: number; yaw: number; speed: number;
  /** the game's word for what they do, or a clip of theirs by name */
  move: string;
  /** what their eyes are on (world), or null */
  gaze: THREE.Vector3 | null;
  mouth: Viseme | null; talking?: boolean;
  /** the face a line is said with; left out, the one they speak with */
  face?: ExprName | null;
  /** how far the lens is (m) */
  far: number;
}

const v = new THREE.Vector3(), w = new THREE.Vector3(), qr = new THREE.Quaternion(), e = new THREE.Euler();

/** How far behind somebody standing at (x, z) with `y` sand under them is a seat about knee high (a log, a step), to the
 *  middle of its edge; 0 when there is none, or when they already stand over it (a scene puts them there itself). */
export function seatBehind(ground: (x: number, z: number, y: number) => number, x: number, y: number, z: number, yaw: number): number {
  const up = (d: number): number => ground(x - Math.sin(yaw) * d, z - Math.cos(yaw) * d, y + 0.7) - y;
  if (Math.abs(up(0)) > 0.1) return 0;
  for (let d = 0.05; d < 0.75; d += 0.05) { const h = up(d); if (h > 0.25 && h < 0.65) return d + 0.12; }
  return 0;
}

export class Folk {
  readonly char: CharBody; readonly anim: FolkAnim; readonly feet: Feet;
  readonly root: THREE.Group;
  /** how tall they stand, hair and all (m) */
  readonly height: number;
  groundAt: GroundAt | null = null;
  /** the height of what can be stood on at (x, z), looked for from y down */
  floorAt: ((x: number, z: number, y: number) => number) | null = null;
  /** an expression a scene holds on them; null hands the face back */
  asked: ExprName | null = null;
  /** the face they wear when nothing is happening, and when they speak */
  mood: ExprName = 'neutral'; speaks: ExprName = 'smile';
  private blinkT = 1; private blinkU = 1; private lookY = 0; private lookP = 0; private look = 0; private last = new THREE.Vector3(NaN); private seed: number;

  /** the slide back onto a seat: how far it is, and how much of it is done */
  private seatD = 0; private seatTo = 0; private seatU = 0; private seatAt = '';

  constructor(kit: CharKit, seed = 1) {
    this.char = new CharBody(kit); this.root = this.char.root; this.seed = 1 + (Math.floor(seed * 7919) % 2147483646);
    this.anim = new FolkAnim(kit.bank, (seed * 1.37) % 4); this.feet = new Feet(this.char);
    this.char.mesh.geometry.computeBoundingBox(); this.height = this.char.mesh.geometry.boundingBox!.max.y;
    markFigure(this.root);
  }
  /** what a scene holds them in, over whatever the game asks; null when no scene does */
  scene: string | null = null;
  /** a scene's own clip: `then` follows a one-shot, and is held until release() */
  play(n: string, secs = 0.3, then: string | null = null): void { this.scene = then ?? n; this.anim.go(n, secs, then); }
  release(): void { this.scene = null; }

  update(dt: number, s: FolkIn): void {
    const c = this.char, r = this.root;
    r.position.set(s.x, s.y, s.z); r.rotation.y = s.yaw;
    const near = s.far < FAR_FROM, want = this.scene ?? (this.anim.has(s.move) ? s.move : s.speed > 0.05 ? 'walk' : CLIP_OF[s.move as MoveAnim] ?? 'idle');
    c.lod(!near);
    c.setPose(this.anim.update(dt, !this.scene && s.speed > 0.05 && want === 'idle' ? 'walk' : want, s.speed));
    const clip = this.anim.bank.clips.get(this.anim.clip), seated = clip?.seat !== undefined;
    // their back to a log, their hips go back onto it while their feet stay where they stood
    const down = seated && this.anim.clip !== 'stand_up';
    // (looked for again as they turn or are moved: a scene may walk them onto it itself, and then there is nothing left to slide)
    if (down && this.floorAt) {
      const at = Math.round(s.x * 50) + ',' + Math.round(s.z * 50) + ',' + Math.round(s.yaw * 40), first = Number.isNaN(this.last.x);
      if (at !== this.seatAt) { this.seatAt = at; this.seatTo = seatBehind(this.floorAt, s.x, s.y, s.z, s.yaw); }
      if (first) this.seatU = 1;
      this.seatD += (this.seatTo - this.seatD) * (first || this.seatU === 0 ? 1 : Math.min(1, dt * 8));
    }
    this.seatU = Math.max(0, Math.min(1, this.seatU + (down ? dt : -dt) / 1.3));
    if (this.seatU > 0 && this.seatD > 0) { const k = this.seatU * this.seatU * (3 - 2 * this.seatU) * this.seatD; r.position.x -= Math.sin(s.yaw) * k; r.position.z -= Math.cos(s.yaw) * k; }
    // far off, the clip's own feet and hair at rest are enough
    if (s.far < 40) this.feet.update(dt, this.anim, this.groundAt, !seated);
    if (near) this.gaze(dt, s);
    if (s.far < 40) {
      if (dt > 0) { v.set(s.x, s.y, s.z); if (v.distanceToSquared(this.last) < 4) w.copy(this.last).sub(v).divideScalar(dt); else w.set(0, 0, 0); this.last.copy(v); c.springs.wind.lerp(w.add(v.set(0.8, 0, 0.5)), Math.min(1, dt * 8)); }
      this.mind(dt, s); c.update(dt);
    }
  }

  private gaze(dt: number, s: FolkIn): void {
    const c = this.char, b = c.bone; let ty = 0, tp = 0, on = 0;
    if (s.gaze) {
      b.head.getWorldPosition(v); w.copy(s.gaze).sub(v); const a = Math.atan2(w.x, w.z) - s.yaw, y = Math.atan2(Math.sin(a), Math.cos(a));
      if (Math.abs(y) < 1.7) { ty = Math.max(-0.95, Math.min(0.95, y)); tp = Math.max(-0.45, Math.min(0.45, -Math.atan2(w.y, Math.hypot(w.x, w.z)))); on = 1; }
    }
    const k = Math.min(1, dt * 5); this.look += (on - this.look) * k; this.lookY += (ty - this.lookY) * k; this.lookP += (tp - this.lookP) * k;
    c.face.gx += (Math.max(-1, Math.min(1, (ty - this.lookY) * 1.6 + (on ? ty * 0.25 : 0))) - c.face.gx) * Math.min(1, dt * 18); c.face.gy += (-tp * 0.6 * on - c.face.gy) * Math.min(1, dt * 12);
    if (this.look < 0.01) return;
    turnIn(b.head, qr.setFromEuler(e.set(this.lookP * 0.6, this.lookY * 0.6, 0, 'YXZ')), this.look, this.root); turnIn(b.chest, qr.setFromEuler(e.set(0, this.lookY * 0.16, 0)), this.look, this.root);
  }

  private mind(dt: number, s: FolkIn): void {
    const f = this.char.face, x = this.asked ?? (s.face ? s.face : s.talking || s.mouth ? this.speaks : this.mood);
    if (f.expr !== x) f.ease(x);
    f.say(s.mouth);
    this.blinkT -= dt;
    if (this.blinkT < 0) { this.seed = (this.seed * 16807) % 2147483647; const r = this.seed / 2147483647; this.blinkT = r < 0.14 ? 0.22 : 1.9 + r * 3.8; this.blinkU = 0; }
    this.blinkU = Math.min(1, this.blinkU + dt / 0.18); f.blink = this.blinkU < 0.35 ? this.blinkU / 0.35 : 1 - (this.blinkU - 0.35) / 0.65;
  }
}

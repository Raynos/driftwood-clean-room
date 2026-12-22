// The V3 hero in the world (`?hero=old` for V2's): HeroView's own surface, so the game, the UI and the tools drive either.
// CharBody shows him, Animator moves him, Feet plants him; here his gear is hung and his face is minded.

import * as THREE from 'three';
import type { HeroView } from '../hero';
import type { Expression } from '../models/humanoid';
import { weaponModel, type WeaponModel } from '../models/weapons';
import { Trail, type Vfx } from '../vfx';
import { markFigure } from '../toon';
import { Animator, STOWED, type AnimIn } from './animator';
import { CharBody } from './body';
import { Feet, type GroundAt } from './feet';
import type { ExprName, Viseme } from './faceRig';
import { heroKit } from './load';

type In = Parameters<HeroView['update']>[2];
const TRAIL_COLORS: Record<string, number> = { driftSword: 0xfff0c8, anchor: 0xa8c8ff, trident: 0x9fe8ff };
const v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), qr = new THREE.Quaternion(), e = new THREE.Euler();

/** where each thing hangs when it is not in the hand: socket, place and turn from it */
const STOW: Record<string, [('back' | 'hip' | 'hipBack'), number[], number[]]> = {
  driftSword: ['back', [0.17, 0.30, -0.035], [Math.PI / 2 + 0.0, -0.62, 0]],
  anchor: ['back', [0.14, 0.36, -0.06], [Math.PI / 2 + 0.06, -0.42, 0]],
  trident: ['back', [0.20, 0.10, -0.05], [Math.PI / 2, -0.55, 0]],
  harpoon: ['back', [-0.16, 0.22, -0.04], [Math.PI / 2, 0.55, 0]],
  flintlock: ['hip', [-0.035, 0.02, 0.02], [1.35, 0, 0]],
  blunderbuss: ['hipBack', [0.10, 0.02, -0.05], [0.25, -Math.PI / 2, 0]],
};
const LONG = new Set(['harpoon', 'blunderbuss']);

export class HeroV3 {
  readonly char: CharBody; readonly anim: Animator; readonly feet: Feet;
  readonly root: THREE.Group;
  readonly trail = new Trail();
  readonly tipWorld = new THREE.Vector3();
  opacityHidden = false;
  /** the ground under a foot (game.ts gives it): (x, z, from this high) */
  groundAt: GroundAt | null = null;
  /** what the rest of the game reaches for on today's Humanoid */
  readonly body: { rig: { flash(k: number): void; bones: Record<string, THREE.Object3D> }; bump(v: number): void; setExpression(x: Expression | ExprName | null): void; handR: THREE.Object3D; back: THREE.Object3D; hip: THREE.Object3D; headBone: THREE.Object3D };
  private melee: WeaponModel | null = null; private meleeId = ''; private meleeKey = '';
  private ranged: WeaponModel | null = null; private rangedId: string | null = null; private rangedKey = '';
  private hand: 'melee' | 'ranged' = 'melee'; private laid = '';
  private move: In['move'] = 'idle'; private attacking = false;
  private tip = new THREE.Vector3(); private base = new THREE.Vector3();
  private step = 0; private blinkT = 2; private blinkU = 1; private asked: ExprName | null = null; private hurtT = 0;
  private lookY = 0; private lookP = 0; private look = 0; private last = new THREE.Vector3(); private vel = new THREE.Vector3(); private seed = 7;
  private side = { x: 0, v: 0 }; private rideR = 0; private rideP = 0;

  constructor(scene: THREE.Scene, private vfx: Vfx) {
    const kit = heroKit()!;
    this.char = new CharBody(kit); this.anim = new Animator(kit.bank); this.feet = new Feet(this.char); this.root = this.char.root;
    markFigure(this.root); scene.add(this.root, this.trail.mesh);
    const c = this.char;
    this.body = {
      rig: { flash: (k) => { c.flash(k); }, bones: { ...c.bone, body: c.bone.hips } }, bump: (x) => this.anim.bump(x),
      setExpression: (x) => { this.asked = x === null ? null : EXPR_OF[x] ?? (x as ExprName); }, handR: c.sock.handR, back: c.sock.back, hip: c.sock.hip, headBone: c.bone.head,
    };
  }
  handR(out: THREE.Vector3): THREE.Vector3 { const h = this.char.sock.handR; h.updateWorldMatrix(true, false); return out.setFromMatrixPosition(h.matrixWorld); }
  /** a mouth shape while he speaks */
  say(x: Viseme | null): void { this.char.face.say(x); }

  setWeapons(meleeId: string, swordTier: number, rangedId: string | null, hand: 'melee' | 'ranged'): void {
    const mk = `${meleeId}:${swordTier}`, rk = rangedId ?? '';
    if (mk !== this.meleeKey) { this.melee?.mesh.removeFromParent(); this.melee = weaponModel(meleeId, swordTier); this.meleeId = meleeId; this.meleeKey = mk; this.laid = ''; this.trail.setColor(meleeId === 'driftSword' && swordTier >= 3 ? 0x7ffff0 : TRAIL_COLORS[meleeId] ?? 0xffffff); }
    if (rk !== this.rangedKey) { this.ranged?.mesh.removeFromParent(); this.ranged = rangedId ? weaponModel(rangedId) : null; this.rangedId = rangedId; this.rangedKey = rk; this.laid = ''; }
    this.hand = hand; this.hang();
  }
  /** what is in the hand now: the blade goes on his back when both hands are wanted */
  private get inHand(): 'melee' | 'ranged' | 'none' { return this.hand === 'ranged' && this.ranged ? 'ranged' : this.attacking || !STOWED.has(this.move) ? 'melee' : 'none'; }
  /** both weapons on his back and belt, whatever he would have in hand (a scene) */
  away = false;
  /** the face he says a line with */
  mood: ExprName | null = null;
  private acts: string | null = null; private eyes: THREE.Vector3 | null | undefined = undefined;
  /** A scene's or a talk's hand on him: a clip by name, and the face he wears with it; null gives him back. */
  act(clip: string | null, expr: ExprName | null = null): void { this.acts = clip; this.asked = expr; }
  /** what his eyes are on: a place, nothing at all (null), or whatever the game says (undefined) */
  lookAt(p: THREE.Vector3 | null | undefined): void { this.eyes = p; }
  /** none on him at all (supper) */
  bare = false;
  private hang(): void {
    if (this.melee) this.melee.mesh.visible = !this.bare; if (this.ranged) this.ranged.mesh.visible = !this.bare;
    const h = this.away ? 'none' : this.inHand; if (!this.melee || h === this.laid) return; this.laid = h;
    const put = (m: THREE.Object3D, id: string, held: boolean): void => {
      if (held) { this.char.sock.handR.add(m); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); return; }
      const [s, p, r] = STOW[id] ?? STOW.driftSword; this.char.sock[s].add(m); m.position.fromArray(p); m.rotation.set(r[0], r[1], r[2]);
    };
    put(this.melee.mesh, this.meleeId, h === 'melee'); if (this.ranged) put(this.ranged.mesh, this.rangedId!, h === 'ranged');
  }

  update(dt: number, now: number, s: In): number {
    const c = this.char, r = this.root;
    r.position.set(s.x, s.y, s.z); r.rotation.y = s.yaw; r.visible = s.visible;
    this.move = s.move; this.attacking = !!s.attack && s.attack !== 'throw'; this.hang();
    const held = this.away ? 'none' : this.inHand, id = held === 'melee' ? this.meleeId : held === 'ranged' ? this.rangedId : null;
    const inp: AnimIn = {
      move: s.move, speed: s.speed, vy: s.vy, pitch: s.pitch, turn: s.turn, yaw: s.yaw, attack: s.attack, atkPhase: s.atkPhase, atkU: s.atkU, atkFull: s.atkFull, atkId: s.atkId, swim: s.swim, climb: s.climb, act: this.acts,
      hold: id === null ? null : held === 'ranged' ? (LONG.has(id) ? 'long' : 'pistol') : id === 'anchor' || id === 'trident' ? id : 'driftSword',
    };
    const phase0 = this.anim.phase, pose = this.anim.update(dt, inp);
    c.setPose(pose);
    this.ride(dt, s);
    if (s.visible) {
      this.feet.update(dt, this.anim, this.groundAt, this.anim.grounded && s.move !== 'dead');
      this.gaze(dt, this.eyes === undefined ? s : { ...s, gaze: this.eyes });
      // the wind of his own going, for hair and scarf
      if (dt > 0) { v.set(s.x, s.y, s.z); if (v.distanceToSquared(this.last) < 9) { w.copy(v).sub(this.last).divideScalar(dt); this.vel.lerp(w, Math.min(1, dt * 12)); } else this.vel.set(0, 0, 0); this.last.copy(v); }
      c.springs.wind.copy(this.vel).multiplyScalar(-1); c.springs.wind.x += 1.1 * Math.sin(now * 0.7); c.springs.wind.z += 0.9;
      const wet = s.move === 'dive' || s.move === 'diveIdle' || s.move === 'float' ? 1 : 0; c.springs.water += (wet - c.springs.water) * Math.min(1, dt * 4);
      this.faceNow(dt, s); c.update(dt);
    }
    // ---- the blade's trail
    if (this.melee) {
      r.updateMatrixWorld(true);
      this.tip.copy(this.melee.tip); this.base.copy(this.melee.base); this.melee.mesh.localToWorld(this.tip); this.melee.mesh.localToWorld(this.base);
      if (held === 'melee') this.tipWorld.copy(this.tip);
      this.trail.active = s.trail && held === 'melee'; this.trail.update(now, this.base, this.tip);
    }
    // ---- footfalls: at each strike of the stride
    let fall = 0;
    if ((s.move === 'run' || s.move === 'sprint' || s.move === 'wade') && s.visible) {
      const p = this.anim.phase; if (p < phase0 || (phase0 < 0.5 && p >= 0.5)) {
        fall = 1; this.step++;
        const f = c.bone[this.step % 2 ? 'footL' : 'footR']; v.setFromMatrixPosition(f.matrixWorld);
        if (s.ground === 'water') this.vfx.splash(v.x, s.y + 0.25, v.z, 0.45);
        else if (s.ground !== 'wood' && s.ground !== 'stone') this.vfx.dust(v.x, s.y, v.z, s.move === 'sprint' ? 3 : 2, 0.2, s.ground === 'grass' ? 0xb8e890 : 0xf0e0b0);
      }
    }
    return fall;
  }

  /** a boat's heel and pitch, the manta's bank: the seat goes with the craft and he sits up against it */
  private ride(dt: number, s: In): void {
    const k = Math.min(1, dt * 8), b = this.char.bone; let rr = 0, rp = 0;
    if (s.ride) { rr = s.ride.roll; rp = s.ride.pitch; }
    this.rideR += (rr - this.rideR) * k; this.rideP += (rp - this.rideP) * k;
    if (Math.abs(this.rideR) + Math.abs(this.rideP) > 0.002) {
      const up = s.move === 'sail' ? 1 : 0;
      q.setFromEuler(e.set(-this.rideP, 0, this.rideR)); b.hips.quaternion.premultiply(q);
      if (s.move === 'ride') b.hips.position.applyQuaternion(q); // (on her back it is his feet that go with her)
      b.spine.quaternion.premultiply(q.setFromEuler(e.set(this.rideP * 0.6 * up, 0, -this.rideR * 0.75 * up)));
    }
    // hanging from a line he swings as it changes speed
    if (s.move === 'zip') { const h = Math.min(dt, 0.05); this.side.v += (-18 * this.side.x - 2.2 * this.side.v + (s.vy * 0.3 - s.speed * 0.08)) * h; this.side.x += this.side.v * h; b.hips.quaternion.premultiply(q.setFromAxisAngle(w.set(1, 0, 0), Math.max(-0.4, Math.min(0.4, this.side.x)))); } else { this.side.x = this.side.v = 0; }
  }

  /** eyes first, then the head and a little of the chest */
  private gaze(dt: number, s: In): void {
    const c = this.char, b = c.bone, busy = !!s.attack || s.move === 'roll' || s.move === 'dead' || s.move === 'hurt' || s.move === 'doubleJump' || s.move === 'swim' || s.move === 'dive';
    let ty = 0, tp = 0, on = 0;
    if (s.gaze && !busy) {
      b.head.getWorldPosition(v); w.copy(s.gaze).sub(v);
      const yaw = Math.atan2(w.x, w.z) - s.yaw, y = Math.atan2(Math.sin(yaw), Math.cos(yaw));
      if (Math.abs(y) < 1.9) { ty = Math.max(-1.05, Math.min(1.05, y)); tp = Math.max(-0.5, Math.min(0.5, -Math.atan2(w.y, Math.hypot(w.x, w.z)))); on = 1; }
    }
    const k = Math.min(1, dt * 7); this.look += (on - this.look) * k; this.lookY += (ty - this.lookY) * k; this.lookP += (tp - this.lookP) * k;
    c.face.gx += (Math.max(-1, Math.min(1, (ty - this.lookY) * 1.6 + (on ? ty * 0.25 : 0))) - c.face.gx) * Math.min(1, dt * 20); c.face.gy += (-tp * 0.6 * on - c.face.gy) * Math.min(1, dt * 14);
    if (this.look < 0.01) return;
    // the head is turned in the body's axes toward the mark, by half with what the clip does
    turnIn(b.head, qr.setFromEuler(e.set(this.lookP * 0.7, this.lookY * 0.68, 0, 'YXZ')), this.look, this.root); turnIn(b.chest, qr.setFromEuler(e.set(0, this.lookY * 0.2, 0)), this.look, this.root);
  }

  private faceNow(dt: number, s: In): void {
    const f = this.char.face;
    this.hurtT = s.move === 'hurt' ? 0.35 : Math.max(0, this.hurtT - dt);
    const x: ExprName = this.asked ?? (this.mood && !s.attack && s.move !== 'dead' && this.hurtT <= 0 ? this.mood : null) ?? (s.move === 'dead' ? 'down' : this.hurtT > 0 ? 'hurt' : s.attack && s.attack !== 'throw' ? (s.atkPhase === 1 ? 'shout' : 'grit') : s.move === 'cheer' ? 'laugh' : s.move === 'fall' && s.vy < -13 ? 'surprise' : s.move === 'glide' || s.move === 'updraft' || s.move === 'zip' || s.move === 'doubleJump' ? 'grin' : s.move === 'aim' || s.move === 'sprint' ? 'stern' : 'neutral');
    if (f.expr !== x) f.ease(x);
    this.blinkT -= dt;
    if (this.blinkT < 0) { this.seed = (this.seed * 16807) % 2147483647; const r = this.seed / 2147483647; this.blinkT = r < 0.16 ? 0.22 : 1.8 + r * 3.4; this.blinkU = 0; }
    this.blinkU = Math.min(1, this.blinkU + dt / 0.17); f.blink = this.blinkU < 0.35 ? this.blinkU / 0.35 : 1 - (this.blinkU - 0.35) / 0.65;
  }
}

/** turn `b` by r (in the root's axes), k of the way */
export function turnIn(b: THREE.Object3D, r: THREE.Quaternion, k: number, root: THREE.Object3D): void {
  const p = new THREE.Quaternion(), ro = new THREE.Quaternion(); b.parent!.getWorldQuaternion(p); root.getWorldQuaternion(ro); p.premultiply(ro.invert());
  const t = new THREE.Quaternion().slerp(r, k); b.quaternion.premultiply(p.clone().invert().multiply(t).multiply(p)); b.updateMatrixWorld(true);
}
/** today's expression names (models/face.ts) to the drawn face's */
const EXPR_OF: Record<string, ExprName> = { neutral: 'neutral', idle: 'neutral', talk: 'smile', happy: 'grin', smile: 'smile', angry: 'grit', fierce: 'shout', hurt: 'hurt', surprised: 'surprise', surprise: 'surprise', sad: 'sad', worried: 'worry', ko: 'down', dead: 'down', blink: 'down' };

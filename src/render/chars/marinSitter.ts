// Marin on the Throne of Tides, as herself (lane hero): the deep lane's Sitter surface (render/deep/marin.ts) over the V3
// body and her own clips. Her files are fetched when the Throne first asks for her; until they are in, the stand-in given
// here sits there, and stays if they never come.

import * as THREE from 'three';
import type { Sitter } from '../deep/marin';
import type { SitterPose } from '../deep/throneState';
import type { ExprName, Viseme } from './faceRig';
import { Folk } from './folk';
import { folkKit, wantFolk } from './load';

const LOOP: Record<Exclude<SitterPose, 'none'>, string> = { crown: 'throne', bowed: 'bowed', hold: 'hold' };
/** the way from one to the next, where there is a clip for it */
const WAY: Record<string, string> = { 'crown>bowed': 'slump', 'bowed>hold': 'rise', 'crown>hold': 'rise' };
const FACE: Record<Exclude<SitterPose, 'none'>, ExprName> = { crown: 'sad', bowed: 'down', hold: 'grit' };

export class MarinSitter implements Sitter {
  readonly root = new THREE.Group();
  readonly seatY: number;
  private her: Folk | null = null; private pose: SitterPose = 'crown';
  /** where she was before the Throne moved her to her feet: she covers that ground as she rises */
  private readonly gone = new THREE.Vector3(); private readonly at = new THREE.Vector3(NaN); private moveK = 1; private moveT = 3.3;
  /** the mouth shape she speaks with now (lips.ts), or null */
  mouth: Viseme | null = null;
  /** what a scene has her look at, and the face it has her wear (null: the Throne's own) */
  gaze: THREE.Vector3 | null = null; mood: ExprName | null = null;
  /** a clip of hers for a scene; `then` follows a one-shot. The Throne's next change of state takes her back. */
  act(clip: string, secs = 0.4, then: string | null = null): void { this.her?.play(clip, secs, then); }
  /** back to what the Throne has her do */
  rest(secs = 0.4): void { this.gaze = null; this.mood = null; if (this.pose !== 'none') this.her?.play(LOOP[this.pose], secs); }
  private readonly a = new THREE.Vector3(); private readonly shade = new THREE.Color(0x0e1440); private readonly full = new THREE.Color(0xffffff); private plain = 1;

  constructor(private standIn: Sitter) { this.root.add(standIn.root); this.seatY = standIn.seatY; }
  /** her own body, for a scene that wants more of her (hug, sit, talk); null until her files are in */
  get folk(): Folk | null { return this.her; }

  private arrive(): void {
    const kit = folkKit('marin'); if (!kit) { wantFolk('marin'); return; }
    this.her = new Folk(kit, 22); this.standIn.root.removeFromParent(); this.root.add(this.her.root);
    if (this.pose !== 'none') this.her.play(LOOP[this.pose], 0);
    this.setPlain(this.plain);
  }

  setPose(p: SitterPose, secs = 0.8): void {
    const was = this.pose; this.pose = p; this.root.visible = p !== 'none'; this.standIn.setPose(p, secs);
    if (p === 'none' || !this.her) return;
    const way = secs > 0 ? WAY[`${was}>${p}`] : undefined;
    if (way) this.her.play(way, 0.25, LOOP[p]); else this.her.play(LOOP[p], secs > 0 ? Math.max(0.4, secs) : 0);
    this.moveK = way === 'rise' ? 0 : 1;
  }

  crownAt(out: THREE.Vector3, turn: THREE.Quaternion): void {
    if (!this.her) { this.standIn.crownAt(out, turn); return; }
    const s = this.her.char.sock; s.handL.getWorldPosition(out); s.handR.getWorldPosition(this.a); out.add(this.a).multiplyScalar(0.5);
    if (this.pose === 'crown') this.her.char.bone.head.getWorldQuaternion(turn); else this.root.getWorldQuaternion(turn);
  }

  setPlain(k: number): void { this.plain = k; this.standIn.setPlain(k); this.her?.char.material.color.copy(this.shade).lerp(this.full, k); }

  update(dt: number): void {
    if (!this.root.visible) return;
    if (!this.her) { this.arrive(); if (!this.her) { this.standIn.update(dt); return; } }
    const her = this.her!, p = this.root.position, clip = her.anim.bank.clips.get(her.anim.clip), own = clip?.seat;
    // the Throne jumped her from the seat to her feet: she starts from where she was
    if (!isNaN(this.at.x) && this.moveK === 0 && this.at.distanceToSquared(p) > 0.01) this.gone.copy(this.at).sub(p);
    this.at.copy(p);
    this.moveK = Math.min(1, this.moveK + dt / this.moveT); const e = 1 - this.moveK * this.moveK * (3 - 2 * this.moveK);
    if (this.moveK >= 1) this.gone.set(0, 0, 0);
    // the seat is under the root by the stand-in's measure; her own thighs are elsewhere
    const lift = own !== undefined ? this.seatY - own : 0;
    her.asked = this.mood ?? FACE[this.pose as 'crown'] ?? null;
    her.update(dt, { x: this.gone.x * e, y: this.gone.y * e + lift, z: this.gone.z * e, yaw: 0, speed: 0, move: 'idle', gaze: this.gaze, mouth: this.mouth, far: 5 });
  }
}

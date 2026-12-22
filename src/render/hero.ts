// The hero's body in the world: rig, weapons in hand and on the back, blade trail.

import * as THREE from 'three';
import { Humanoid, type AttackName, type MoveAnim } from './models/humanoid';
import { HERO_LOOK } from './models/looks';
import { weaponModel, type WeaponModel } from './models/weapons';
import { Trail, type Vfx } from './vfx';
import { BodyMotion, type MotionIn } from './motion';
import { markFigure } from './toon';

const TRAIL_COLORS: Record<string, number> = { driftSword: 0xfff0c8, anchor: 0xa8c8ff, trident: 0x9fe8ff };

export class HeroView {
  readonly body = new Humanoid(HERO_LOOK);
  /** the right hand's grip, in the world (the tiller reaches for it) */
  handR(out: THREE.Vector3): THREE.Vector3 { const h = this.body.rig.bones.handR; h.updateWorldMatrix(true, false); return out.setFromMatrixPosition(h.matrixWorld); }
  /** a mouth shape while he speaks (the V3 hero has them: chars/heroV3.ts) */
  say?(shape: import('./chars/faceRig').Viseme | null): void;
  /** the face he says a line with */
  mood?: import('./chars/faceRig').ExprName | null;
  /** a scene's hand on him, and his eyes (chars/heroV3.ts) */
  act?(clip: string | null, face?: import('./chars/faceRig').ExprName | null): void;
  lookAt?(p: THREE.Vector3 | null | undefined): void;
  readonly root: THREE.Group;
  /** what the body does on top of its pose (motion.ts) */
  readonly motion: BodyMotion;
  readonly trail = new Trail();
  private melee: WeaponModel | null = null; private meleeKey = '';
  private ranged: WeaponModel | null = null; private rangedKey = '';
  /** 'melee' in hand, or 'ranged' in hand (melee on the back) */
  private inHand: 'melee' | 'ranged' | 'none' = 'none';
  private tip = new THREE.Vector3(); private base = new THREE.Vector3();
  private stepPhase = 0;
  /** world-space tip of the melee weapon after update() */
  readonly tipWorld = new THREE.Vector3();
  opacityHidden = false;

  constructor(scene: THREE.Scene, private vfx: Vfx) {
    this.root = this.body.root;
    this.motion = new BodyMotion(this.body);
    markFigure(this.root);
    scene.add(this.root, this.trail.mesh);
  }

  /** (V2's hero keeps his in hand) */
  away = false;
  bare = false;
  setWeapons(meleeId: string, swordTier: number, rangedId: string | null, hand: 'melee' | 'ranged'): void {
    const mk = `${meleeId}:${swordTier}`;
    if (mk !== this.meleeKey) {
      this.melee?.mesh.removeFromParent();
      this.melee = weaponModel(meleeId, swordTier); this.meleeKey = mk; this.inHand = 'none';
      this.trail.setColor(meleeId === 'driftSword' && swordTier >= 3 ? 0x7ffff0 : TRAIL_COLORS[meleeId] ?? 0xffffff);
    }
    const rk = rangedId ?? '';
    if (rk !== this.rangedKey) { this.ranged?.mesh.removeFromParent(); this.ranged = rangedId ? weaponModel(rangedId) : null; this.rangedKey = rk; this.inHand = 'none'; }
    if (hand !== this.inHand) {
      this.inHand = hand;
      const m = this.melee!.mesh, r = this.ranged?.mesh;
      if (hand === 'melee') {
        this.body.handR.add(m); m.position.set(0, -0.05, 0); m.rotation.set(0, 0, 0);
        if (r) { this.body.hip.add(r); r.position.set(0.02, -0.1, 0.05); r.rotation.set(1.9, 0, 0); }
      } else {
        this.body.back.add(m); m.position.set(0.12, 0.42, -0.05); m.rotation.set(-Math.PI / 2 - 0.25, 0, 0.5);
        if (r) { this.body.handR.add(r); r.position.set(0, -0.05, 0); r.rotation.set(0, 0, 0); }
      }
    }
  }

  /** Called every rendered frame. */
  update(dt: number, now: number, s: {
    x: number; y: number; z: number; yaw: number; move: MoveAnim; speed: number; vy: number; pitch: number; turn: number; armed: boolean;
    attack: AttackName | null; atkPhase: number; atkU: number; atkFull: boolean; atkId?: string | null; trail: boolean; visible: boolean; ground: 'sand' | 'grass' | 'wood' | 'stone' | 'water';
    swim?: import('../game/swim').SwimMotion;
    /** going up a mast to a zipline, hand over hand */
    climb?: boolean;
  } & Pick<MotionIn, 'slope' | 'ride' | 'gaze'>): number {
    const b = this.body;
    this.root.position.set(s.x, s.y, s.z);
    this.root.rotation.y = s.yaw;
    this.root.visible = s.visible;
    b.setMove(s.move, s.move === 'roll' || s.move === 'land' || s.move === 'doubleJump' ? 0.05 : 0.13);
    b.params.speed = s.speed; b.params.vy = s.vy; b.params.pitch = s.pitch; b.params.lean = s.turn; b.params.armed = s.armed;
    if (s.attack) b.setAttack(s.attack, s.atkPhase, s.atkU, s.atkFull); else b.clearAttack();
    b.update(dt);
    this.motion.apply(dt, { move: s.move, speed: s.speed, vy: s.vy, turn: s.turn, slope: s.slope, ride: s.ride, gaze: s.gaze });
    // blade trail
    let footfall = 0;
    if (this.melee && this.inHand === 'melee') {
      this.root.updateMatrixWorld(true);
      this.tip.copy(this.melee.tip); this.base.copy(this.melee.base);
      this.melee.mesh.localToWorld(this.tip); this.melee.mesh.localToWorld(this.base);
      this.tipWorld.copy(this.tip);
      this.trail.active = s.trail;
      this.trail.update(now, this.base, this.tip);
    } else { this.trail.active = false; this.trail.update(now, this.base, this.tip); }
    // footfalls: dust + report to the caller for sound
    if ((s.move === 'run' || s.move === 'sprint' || s.move === 'wade') && s.visible) {
      const p = b.stridePhase;
      if (p < this.stepPhase) {
        footfall = 1;
        if (s.ground === 'water') this.vfx.splash(s.x, s.y + 0.25, s.z, 0.45);
        else if (s.ground !== 'wood' && s.ground !== 'stone') this.vfx.dust(s.x, s.y, s.z, s.move === 'sprint' ? 3 : 2, 0.2, s.ground === 'grass' ? 0xb8e890 : 0xf0e0b0);
      }
      this.stepPhase = p;
    }
    return footfall;
  }
}

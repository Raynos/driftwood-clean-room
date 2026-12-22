// A V3 creature in the world, behind V2's `Creature` surface so actors.ts drives either.

import * as THREE from 'three';
import type { EnemyState } from '../../sim/api';
import type { Creature, CreatureInput } from '../models/creatures';
import type { Rig } from '../rig';
import { affixGlow } from '../models/creatureKit';
import { FoeBody } from './body';
import { DEATH_SHOW, pick } from './pick';
import { ClipPlayer } from './player';
import type { FoeKit } from './load';

export interface FoeLook {
  file: string;
  /** top of the model over its origin (m), a sphere round every pose, how far out it wears its own ink, and the line's fattest */
  height: number; reach: number; inkTo: number; ink: number;
  moveAt: number; moveFrom: number;
  /** a swimmer or a flyer: it leans into its climbs and turns */
  swims?: boolean;
  /** it runs sideways (a crab): it has a `side` clip */
  sides?: boolean;
  /** its origin over the root (a flyer's root hangs 0.3 m under it, actors.ts `yOff`) */
  lift?: number;
  wound?: THREE.ColorRepresentation;
  /** attacks its lamp flares for */
  flare?: readonly string[];
  /** metres from the lens at which its files are sent for (95) */
  near?: number;
  /** rests between idles (s) */
  rest?: number;
}

export class FoeView implements Creature {
  readonly body: FoeBody; readonly rig: Rig; readonly root = new THREE.Group(); readonly play: ClipPlayer;
  readonly height: number;
  /** how long it lies dead before it is taken away */
  readonly deathT: number;
  protected t = Math.random() * 3; private wait = 4 + Math.random() * 6; private hitT = 1e6; private bank = 0; private tilt = 0; private flare = 0; private hurt = 0; private hp = 0; private small?: boolean = false; private age = 0;

  constructor(kit: FoeKit, readonly look: FoeLook) {
    this.body = new FoeBody(kit, { reach: look.reach, inkTo: look.inkTo, ink: look.ink, wound: look.wound ?? 0xff5a86 });
    this.rig = this.body as unknown as Rig; this.root.add(this.body.root); this.body.root.position.y = look.lift ?? 0; this.play = new ClipPlayer(kit.bank).init(); this.height = look.height;
    this.deathT = Math.min(DEATH_SHOW, kit.bank.clips.get('death')?.dur ?? 0.75); this.body.root.rotation.order = 'YXZ';
  }

  update(dt: number, s: CreatureInput): void {
    const e = s.e; if (!e) return;
    const L = this.look, P = this.play, was = P.clip, w = this.choose(e, s);
    // broken: first the blow that did it (`fall`), then the daze
    if (w.clip === 'stagger' && P.has('fall') && ((e.vars.broken ?? 0) > 0 || e.ai === 'stagger') && was !== 'stagger' && !(was === 'fall' && this.t >= P.get('fall')!.dur)) { w.clip = 'fall'; w.blend = 0.05; }
    if (w.t >= 0) this.t = w.t; else {
      if (w.clip !== was) this.t = 0;
      this.t += dt * w.rate; if (this.t < 0) this.t += P.get(w.clip)?.dur ?? 1;
      // now and then it does something of its own while it waits
      if (w.clip === 'idle' && P.has('idle2')) {
        if (was === 'idle2' && this.t < P.get('idle2')!.dur) w.clip = 'idle2';
        else if (was === 'idle2') this.t = 0;
        else if ((this.wait -= dt) < 0) { this.wait = (L.rest ?? 7) * (0.7 + Math.random() * 0.8); this.t = 0; w.clip = 'idle2'; w.blend = 0.3; }
      }
    }
    // a blow: it goes with it, by the side it came from
    if (e.alive && e.hitT < this.hitT - 1e-4) {
      const d = e.hitDir, sy = Math.sin(e.yaw), cy = Math.cos(e.yaw), l = Math.hypot(d.x, d.z) || 1;
      P.flinch(-(d.x * sy + d.z * cy) / l, -(d.x * cy - d.z * sy) / l, (e.atk && e.ai !== 'recover' ? 0.55 : 1) * (e.boss || e.elite ? 1.2 + Math.min(0.4, Math.max(0, this.hp - e.hp) / e.maxHp * 12) : 1));
    }
    this.hitT = e.hitT; this.hp = e.hp;
    P.show(w.clip, this.t, w.blend, dt); this.body.setPose(P.out);
    // a soft body: the turn of `sq` about x, over 90 degrees, is how far it is stretched (+) or squashed (-)
    const sq = this.body.bone.sq;
    if (sq) { const k = Math.max(0.1, 1 + (Math.asin(Math.max(-1, Math.min(1, sq.quaternion.x))) * 4) / Math.PI), r = Math.min(1.7, 1 / Math.sqrt(k)); this.body.root.scale.set(r, k, r); }
    // and the turn of `puff`: how much bigger all of it is
    const pf = this.body.bone.puff; if (pf) this.body.root.scale.setScalar(1 + (Math.asin(Math.max(-1, Math.min(1, pf.quaternion.x))) * 4) / Math.PI);
    // a droplet of a split jelly has no umbrella, and shivers before it runs back to its twin (3.5 s, the sim's)
    if (s.small !== this.small) { this.small = s.small; this.age = 0; this.body.bone.umb?.scale.setScalar(s.small ? 0.001 : 1); }
    if (s.small && (this.age += dt) > 2.8) this.body.root.scale.x *= 1 + 0.06 * Math.sin(this.age * 26);
    if (L.swims) {
      const k = Math.min(1, dt * 5), up = e.alive && this.afloat(e) ? 1 : 0; this.tilt += (-e.pitch * up - this.tilt) * k; this.bank += (Math.max(-0.45, Math.min(0.45, -s.turn * 0.22)) * up - this.bank) * k; this.body.root.rotation.set(this.tilt, 0, this.bank);
    }
    // wounds open from two thirds of its health down
    const f = e.hp / e.maxHp, want = e.boss || e.elite ? Math.max(0, Math.min(1, (0.64 - f) / 0.5)) : 0; this.hurt += (want - this.hurt) * Math.min(1, dt * 2.5);
    const on = e.alive && e.atk && L.flare?.includes(e.atk.id) ? (s.atkPhase === 0 ? s.atkU : s.atkPhase === 1 ? 1.6 : 1 - s.atkU) : 0; this.flare += (on - this.flare) * Math.min(1, dt * 14);
    this.body.uniforms.uFoe.value.set(this.hurt, e.alive ? 1 : Math.max(0, 1 - e.deadT * 0.7), this.flare * 1.6 + 0.12 + 0.08 * Math.sin(s.time * 2.2), 0);
    affixGlow(this.body.uniforms.uGlow.value, s); this.body.update(dt);
  }

  /** does it lean as a swimmer now? */
  protected afloat(_e: EnemyState): boolean { return true; }
  protected choose(e: EnemyState, s: CreatureInput): ReturnType<typeof pick> {
    const w = pick(e, s.speed, (n) => this.play.has(n), (n) => this.play.get(n), this.look);
    if (this.look.sides && w.clip === 'move') {
      const across = e.vel.x * Math.cos(e.yaw) - e.vel.z * Math.sin(e.yaw), ahead = e.vel.x * Math.sin(e.yaw) + e.vel.z * Math.cos(e.yaw);
      if (Math.abs(across) > Math.abs(ahead)) { w.clip = 'side'; w.rate *= Math.sign(across); } else if (ahead < -0.2) w.rate *= -1;
    }
    return w;
  }
}

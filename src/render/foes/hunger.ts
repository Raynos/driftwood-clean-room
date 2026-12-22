// Old Hunger, V3: which of its three bodies of clips it is in (the face in the wall, the swimmer, the stranded one), and
// its four arms, which are creatures of their own standing round the Throne (bossFx.ts places the beast and drives these).

import * as THREE from 'three';
import type { EnemyState } from '../../sim/api';
import type { CreatureInput } from '../models/creatures';
import { FoeBody } from './body';
import { foeKit } from './load';
import { pick, strikeAt, type Shown } from './pick';
import { ClipPlayer } from './player';
import { FoeView } from './view';

const loop = (clip: string, blend = 0.35, rate = 1): Shown => ({ clip, t: -1, blend, rate });

export class HungerView extends FoeView {
  protected afloat(e: EnemyState): boolean { return e.phase === 1 && (e.vars.sea ?? 0) > 0; }

  protected choose(e: EnemyState, s: CreatureInput): Shown {
    const v = e.vars, P = this.play, sea = v.sea ?? 0;
    if (e.alive && !e.aggro && !sea) return loop('idle', 0.6);
    if (e.alive && e.sp === 'phase') return { clip: e.phase === 1 ? 'sp_flood' : 'sp_strand', t: Math.min(e.spT, 2.99), blend: 0.12, rate: 1 };
    const w = pick(e, 0, (n) => P.has(n), (n) => P.get(n), this.look);
    if (!e.alive || e.phase === 2) return w.clip === 'idleH' && e.hp > e.maxHp * 0.27 ? loop('guard', 0.4) : w;
    if (w.clip === 'stagger') return loop(e.phase === 0 ? 'staggerW' : 'staggerS', w.blend);
    if (e.phase === 0 && sea < 1) return { clip: 'enter', t: sea * P.get('enter')!.dur, blend: 0.2, rate: 1 };
    if (w.clip.startsWith('atk_')) return w;
    return e.phase === 0 ? loop('wall', 0.4) : loop('move', 0.4, Math.max(0.7, Math.min(1.6, s.speed / 9)));
  }
}

const SCALE = 10, FLOOR = -212;

class Arm {
  readonly body: FoeBody; readonly play: ClipPlayer; private t = Math.random() * 4; private hp = -1; private dead = 0; private born = 0; hurt = 0;
  constructor(kit: NonNullable<ReturnType<typeof foeKit>>, x: number, z: number) {
    this.body = new FoeBody(kit, { reach: 6.5, inkTo: 130, ink: 0.13, wound: 0xff5a86 }); this.body.root.position.set(x, FLOOR, z); this.body.root.scale.setScalar(SCALE); this.body.root.visible = false; this.play = new ClipPlayer(kit.bank).init();
  }
  update(dt: number, e: EnemyState | null, i: number, show: boolean, yaw: number, home: number, sac: THREE.Vector3): void {
    const part = e?.parts[i], alive = show && !!part && part.alive, R = this.body.root, P = this.play;
    this.born = alive ? this.born + dt : 0; this.dead = alive ? 0 : this.dead + dt;
    if (!alive && (this.dead > 2 || !this.play.clip)) { R.visible = false; return; }
    R.visible = true;
    const r = e?.vars['t' + i] ?? 0, a = e?.atk, mine = alive && r > 0.24 && !!a && (e!.ai === 'windup' || e!.ai === 'attack' || e!.ai === 'recover'), c = mine ? P.get('atk_' + a!.id) : undefined;
    let clip = 'idle', t = -1, blend = 0.4;
    if (!alive) { clip = 'death'; t = this.dead; blend = 0.06; }
    else if (this.born < 1.8) { clip = 'rise'; t = this.born; blend = 0.1; }
    else if (e!.vars.broken || e!.ai === 'stagger') { clip = 'stagger'; blend = 0.25; }
    else if (c) { clip = 'atk_' + a!.id; t = strikeAt(c, e!.atkT, a!.windup, a!.active, a!.recover); blend = 0.12; }
    else if (r > 0.24) { clip = P.clip; t = this.t; }
    if (t >= 0) this.t = t; else this.t += dt;
    if (part && alive) { if (this.hp >= 0 && part.hp < this.hp) { P.flinch(1, 0, 1); this.body.flash(1); this.hurt = 1; } this.hp = part.hp; }
    this.hurt = Math.max(0, this.hurt - dt * 4);
    const want = c ? yaw : home; R.rotation.y += Math.atan2(Math.sin(want - R.rotation.y), Math.cos(want - R.rotation.y)) * Math.min(1, dt * (c ? 9 : 1.5));
    P.show(clip, this.t, blend, dt); this.body.setPose(P.out);
    const b = this.body.bone.sac; this.body.bones[0].updateWorldMatrix(true, false); this.body.bones[0].worldToLocal(b.position.copy(sac));
    b.scale.setScalar(alive ? Math.min(1, this.born) * (1 + Math.sin(this.t * 4 + i) * 0.06 + this.hurt * 0.3) : Math.max(0.01, 1 - this.dead * 5));
    const f = part ? part.hp / Math.max(1, part.maxHp) : 0; this.body.uniforms.uFoe.value.set(Math.min(1, (1 - f) * 0.8), alive ? 1 : Math.max(0, 1 - this.dead), 0.35 + 0.2 * Math.sin(this.t * 4 + i) + this.hurt, 0); this.body.update(dt);
  }
}

/** The four arms round the Throne; null until their file is here (bossFx.ts then draws V2's). */
export class HungerArms {
  readonly group = new THREE.Group(); private arms: Arm[] = []; private v = new THREE.Vector3();
  static make(rim: readonly [number, number][]): HungerArms | null { const kit = foeKit('tentacle'); return kit ? new HungerArms(kit, rim) : null; }
  private constructor(kit: NonNullable<ReturnType<typeof foeKit>>, private rim: readonly [number, number][]) { this.arms = rim.map(([x, z]) => { const a = new Arm(kit, x, z); this.group.add(a.body.root); return a; }); }
  update(dt: number, e: EnemyState | null, show: boolean, yaws: (i: number) => number): void {
    this.arms.forEach((a, i) => { const [x, z] = this.rim[i], p = e?.parts[i]?.pos; this.v.set(x * 0.945, p?.y ?? FLOOR + 4, z * 0.945); a.update(dt, e, i, show, yaws(i), Math.atan2(-x, -z), this.v); });
  }
}

// Boss scripts (v1: functional and data-driven; tune together later).
//
// Shared loop (BossBase): dormant at the lair until the player comes within engageR of the arena centre,
// then `boss:start`, phases at 66% / 33% (`boss:phase` with the new phase number 1, 2), `boss:end`
// on death (won) or when the player dies / leaves the arena + 10 m (lost; the boss resets to full).
// Damage can never skip a phase: a hit is clamped just below the next threshold.
//
// ---- vars / parts published for the views (all numbers; absent = 0) ----------------------------------
// every enemy:   vars.wind      0..1 windup progress of the current attack (0 when not winding up)
// a boss's add:  vars.rout      1 once its boss is down: it runs from the hero, then fades (vars.fade 0..1)
//                vars.echo      1 for a level-20 echo (sq_rematch rematch version; name "Echo of ...")
//                vars.burn      1 while burning (charm burnOnHit; ticks arrive as 'hit' events of kind 'fire')
// rustjaw:       vars.shell     1 while the tide is in: hidden under the bell, invulnerable
//                vars.tuck      1 during the 4 s bell tuck at 50%, and while the hero perches out of reach (takes 80% less damage)
// captainScuttle vars.whistle   1 once he has whistled up his corsairs
// emberTyrant:   vars.daze      1 while he hangs dazed at the wall he rammed (takes half as much again)
// admiralMaw:    vars.enrage    1 in phase 2 (faster windups, MAW_ENRAGE speed)
//                vars.muster    1 once he has called his two marines (phase 1)
// pearlWarden:   parts[0]       { id: 'pearl', weak: true } the pearl on its head; takes x2
//                vars.orbit     angle (rad) of its lap around the chamber centre
// hollowMother:  vars.lure      1 while her lamp is lit, 2 while it draws the hero in
// oldHunger:     pos            belly point of the body (capsule radius 5, height 9 above pos)
//                vars.headX/headY/headZ  head position (the jaw / eye area)
//                vars.t0..t3    tentacle raise 0..1 (parts 't0'..'t3' at the arena rim, phase 0 only)
//                vars.sea       0..1 how far the Throne column has opened (phase 0 ease-in)
//                vars.charge    1 while charging (phase 1)
//                vars.whirl     0..1 whirlpool pull strength (phase 1)
//                vars.beached   1 in phase 2 (head lying in the arena)
//                vars.eye       0..1 eye open (phase 2; part 'eye', weak, takes x2)
//                vars.trans     1 during a phase transition (invulnerable for 3 s)
//                phases: 0 "The Sea Opens" (sea.throneMode 'hole', throneR 0 -> 46 over 4 s),
//                        1 "The Flood" ('flood'), 2 "Stranded" ('hole'); death -> 'none' + trigger 'ending'.

import { Vector3 } from 'three';
import type { EnemyPart } from '../api';
import type { EnemyId } from '../../data/roster';
import type { Combat } from './index';
import type { BossScript, Enemy } from './enemy';
import type { EAtk, HazardDef } from './types';
import { WARD_BREAK } from './affix';
import { OVERCOMMIT_AFTER, OVERCOMMIT_T, OVERCOMMIT_WINDUP } from './breaks';
import { atkById, hasten } from './defs';
import { beginAttack, cancelAttack, pickAttack, stepAttack } from './attacks';
import { moveEnemy, orient } from './move';
import { clamp, turnTo, yawOf } from './geom';
import { crowd } from './crowd';
import { bossById } from '../../data/roster';

/** seconds of a boss's entrance (it holds still and takes no damage while it shows itself) */
export const BOSS_INTRO = 2.0;
/** Rustjaw cracked out of his tuck by a heavy: seconds dazed and the damage he takes meanwhile */
export const RUSTJAW_DAZE = 2.4;
export const RUSTJAW_DAZED_TAKEN = 1.5;
/** Maw's pace in his last phase (balance: a 0.6 player at his level wins with a death at most) */
export const MAW_ENRAGE = 1.15;
/** leaving a boss: metres past the arena's rim where it is noticed, where it is over at once, and the seconds between */
const STRAY = { edge: 10, far: 34, secs: 7 };
/** a boss's name in the middle of a sentence */
const bossCall = (id: EnemyId): string => (bossById(id)?.name ?? 'your foe').replace(/^The /, 'the ');
/** seconds the arena's hazards take to die down after the boss falls */
export const DEFEAT_FADE = 2.5;
/** seconds nobody picks a fight after a boss falls */
export const DEFEAT_PEACE = 6;
// the arena hazards each phase leaves (long-lived; cleared on a wipe or the kill)
const BILGE: HazardDef = { hk: 'acid', kind: 'poison', r: 2.4, life: 120, dmg: 0.25, tick: 0.5 };
/** (small: her deck is barely 6 m wide, and there must be a way past) */
const POWDER_FIRE: HazardDef = { hk: 'burn', kind: 'fire', r: 1.2, life: 45, dmg: 0.3, tick: 0.5 };
/** cracks in the caldera's floor, open to the fire below */
const FISSURE: HazardDef = { hk: 'burn', kind: 'fire', r: 1.7, life: 120, dmg: 0.25, tick: 0.5 };
const STORM_SPOUT: HazardDef = { hk: 'spout', kind: 'water', r: 2.2, life: 120, dmg: 0.3, tick: 0.5 };
const CHAMBER_INK: HazardDef = { hk: 'ink', kind: 'poison', r: 3.5, life: 120, dmg: 0.25, tick: 0.5, sphere: true };

const chest = new Vector3();
const tmp = new Vector3();

function A(e: Enemy, id: string): EAtk {
  const a = atkById(e.def, id);
  if (!a) throw new Error(`no attack ${id} on ${e.defId}`);
  return a;
}

function part(id: string, radius: number, hp: number, weak: boolean): EnemyPart {
  return { id, pos: new Vector3(), radius, hp, maxHp: hp, alive: true, weak };
}

export abstract class BossBase implements BossScript {
  engaged = false;
  lists: EAtk[][] = [];
  thresholds = [0.66, 0.33];
  /** vertical tolerance for engage / leash */
  vert = 14;
  adds: Enemy[] = [];
  gap = 0;
  /** seconds the boss holds still on engage to show itself (roar, name card); 0 = no entrance */
  intro = BOSS_INTRO;
  introLeft = 0;
  /** seconds into the phase, and whether this phase's over-commit has come (breaks.ts) */
  phaseT = 0;
  committed = false;

  constructor(protected c: Combat, public ax: number, public ay: number, public az: number, readonly ar: number, readonly engageR: number) {}

  init(_e: Enemy): void {}

  step(e: Enemy, dt: number): void {
    if (!this.gate(e, dt)) return;
    if (!this.engaged) { this.dormant(e, dt); return; }
    if (!this.keep(e)) return;
    if (this.introLeft > 0) this.entrance(e, dt);
    else if (e.breakT > 0) this.down(e, dt);
    else {
      this.phaseCheck(e);
      if (!this.special(e, dt)) this.fight(e, dt);
    }
    crowd(this.c, e, dt);
    this.confine(e);
  }

  /** Broken: it hangs where it is until the break runs out (a phase it was beaten into waits for that). */
  down(e: Enemy, dt: number): void {
    e.ai = 'stagger';
    e.dv.set(0, 0, 0);
    if (e.grounded) moveEnemy(this.c.ctx.world, e, dt); else e.vel.set(0, 0, 0);
    this.gap = 0.5;
  }

  onBreak(e: Enemy): void { e.sp = ''; e.dmgIn = 1; e.vars.tuck = 0; }

  /** half-height of the band swimmers/flyers keep around the anchor height */
  band = 7;

  /** Keep the body inside its arena (dashes, chases and knockback must not drag a boss out of its lair). */
  confine(e: Enemy): void {
    const lim = Math.max(1, this.ar - e.radius - 0.5);
    const dx = e.pos.x - this.ax, dz = e.pos.z - this.az, d = Math.hypot(dx, dz);
    if (d > lim) {
      e.pos.x = this.ax + (dx / d) * lim; e.pos.z = this.az + (dz / d) * lim;
      // kill the outward velocity so a dash slides along the wall
      const nx = dx / d, nz = dz / d, vn = e.vel.x * nx + e.vel.z * nz;
      if (vn > 0) { e.vel.x -= nx * vn; e.vel.z -= nz * vn; }
      // (never up onto something overhead: a deck two metres above the arena's rim is not the arena)
      if (e.grounded) { const g = this.c.ctx.world.groundAt(e.pos.x, e.pos.z, e.pos.y + 2); if (Number.isFinite(g) && g <= e.yMax && g - e.pos.y < 1) e.pos.y = g; }
    }
    if (!e.grounded) {
      const lo = this.ay - this.band, hi = this.ay + this.band;
      if (e.pos.y < lo) { e.pos.y = lo; if (e.vel.y < 0) e.vel.y = 0; }
      else if (e.pos.y > hi) { e.pos.y = hi; if (e.vel.y > 0) e.vel.y = 0; }
    }
  }

  /** false = skip the rest of this frame (e.g. hidden by the tide) */
  gate(_e: Enemy, _dt: number): boolean { return true; }
  special(_e: Enemy, _dt: number): boolean { return false; }
  onPhase(_e: Enemy, _phase: number): void {}
  onReset(_e: Enemy): void {}
  onEngage(_e: Enemy): void {}

  playerDist(e: Enemy): { dh: number; dy: number } {
    const P = this.c.ctx.player;
    return { dh: Math.hypot(P.pos.x - this.ax, P.pos.z - this.az), dy: Math.abs(P.pos.y - this.ay) };
  }

  canEngage(e: Enemy): boolean {
    if (!this.c.playerValid() || this.c.peace > 0 || !e.alive) return false;
    const { dh, dy } = this.playerDist(e);
    return dh < this.engageR && dy < this.vert;
  }

  dormant(e: Enemy, dt: number): void {
    e.dv.set(0, 0, 0);
    e.ai = 'idle';
    if (e.pos.distanceTo(e.home) > 0.5) { tmp.copy(e.home).sub(e.pos); e.pos.addScaledVector(tmp, Math.min(1, dt * 2)); }
    if (this.canEngage(e)) this.engage(e);
  }

  engage(e: Enemy): void {
    if (this.engaged || !e.alive) return;
    this.engaged = true;
    e.aggro = true;
    e.ai = 'alert'; e.aiT = 0;
    this.c.activeBoss = e;
    this.c.emit('boss:start', { id: e.id, defId: e.defId });
    this.c.emit('enemy:aggro', { id: e.id });
    this.c.emit('sfx', { name: 'boss_roar', pos: e.pos.clone() });
    if (this.intro > 0) {
      this.introLeft = this.intro;
      e.invuln = true; e.vars.intro = 1;
      cancelAttack(this.c, e);
      const b = bossById(e.defId);
      this.c.emit('boss:intro', { id: e.id, defId: e.defId, name: e.name, title: b?.title ?? '', secs: this.intro });
    }
    this.onEngage(e);
  }

  /** The entrance: it turns to face the hero and roars, untouchable, then the fight starts. */
  entrance(e: Enemy, dt: number): void {
    this.introLeft -= dt;
    e.ai = 'alert';
    e.dv.set(0, 0, 0);
    this.body(e, dt, false);
    e.vars.intro = Math.max(0, this.introLeft / this.intro);
    if (this.introLeft <= 0) {
      this.introLeft = 0; e.vars.intro = 0; e.invuln = false;
      e.ai = 'chase'; e.aiT = 0;
      this.gap = 0.4;
    }
  }

  /** Leash / wipe / hold. false = do nothing else this frame. */
  /** when the hero strayed past the arena's edge, by the fight's clock (0: is inside) */
  private strayAt = 0;
  keep(e: Enemy): boolean {
    const P = this.c.ctx.player;
    const { dh, dy } = this.playerDist(e);
    if (!P.alive || P.mode === 'dead' || dh > this.ar + STRAY.far || dy > this.vert + 20) { this.wipe(e); return false; }
    // (a fight that drifts over an edge nobody can see is not left: they are told, and have a while to turn round. It
    // went back to full health without a word)
    if (dh <= this.ar + STRAY.edge) this.strayAt = 0;
    else if (!this.strayAt) { this.strayAt = this.c.time; this.c.emit('toast', { text: `Go back, or ${bossCall(e.defId)} will rest and heal!`, kind: 'warn' }); }
    else if (this.c.time - this.strayAt > STRAY.secs) { this.wipe(e); return false; }
    if (!this.c.playerValid() || this.c.peace > 0) {
      if (e.ai === 'windup') { cancelAttack(this.c, e); e.ai = 'chase'; }
      if (e.ai === 'attack' || e.ai === 'recover') { stepAttack(this.c, e, 0); }
      e.dv.set(0, 0, 0);
      return false;
    }
    return true;
  }

  wipe(e: Enemy): void {
    this.c.emit('boss:end', { defId: e.defId, won: false });
    if (this.c.activeBoss === e) this.c.activeBoss = null;
    this.engaged = false; this.strayAt = 0;
    this.reset(e);
  }

  reset(e: Enemy): void {
    cancelAttack(this.c, e);
    e.hp = e.maxHp; e.phase = 0;
    e.cds.fill(0);
    e.pos.copy(e.home); e.vel.set(0, 0, 0); e.dv.set(0, 0, 0);
    e.ai = 'idle'; e.aggro = false; e.sp = ''; e.dmgIn = 1; e.invuln = false; e.targetable = true; e.speedMul = 1;
    for (const k of Object.keys(e.vars)) e.vars[k] = 0;
    if (e.echo) e.vars.echo = 1;
    for (const p of e.parts) { p.hp = p.maxHp; p.alive = true; }
    this.introLeft = 0; this.phaseT = 0; this.committed = false;
    this.c.endBreak(e);
    this.c.douse(e);
    this.clearAdds();
    this.c.proj.clearOwner(e.id);
    this.onReset(e);
  }

  clearAdds(): void {
    for (const a of this.adds) if (!a.removed) this.c.despawn(a, 0);
    this.adds.length = 0;
  }

  spawnAdd(e: Enemy, id: EnemyId, x: number, z: number, level: number): Enemy {
    const g = this.c.ctx.world.groundAt(x, z, e.pos.y + 2);
    const y = Number.isFinite(g) && Math.abs(g - e.pos.y) < 6 ? g : e.pos.y;
    const add = this.c.spawnInternal(id, x, y, z, { level: e.echo ? Math.max(level, e.level) : level, tag: e.tag ?? `boss:${e.id}`, aggro: true });
    this.adds.push(add);
    return add;
  }

  phaseCheck(e: Enemy): void {
    while (e.phase < this.thresholds.length && e.hp <= e.maxHp * this.thresholds[e.phase]) {
      e.phase++; this.phaseT = 0; this.committed = false;
      this.c.emit('boss:phase', { id: e.id, defId: e.defId, phase: e.phase });
      this.c.emit('sfx', { name: 'boss_phase', pos: e.pos.clone() });
      this.onPhase(e, e.phase);
      this.arena(e, e.phase);
    }
  }

  /** The arena changes at each phase (default: it does not). */
  arena(_e: Enemy, _phase: number): void {}

  /**
   * Lay lasting hazards at the arena's rim, on the far side from the hero first, so each phase leaves less
   * floor to fight on. Owned by the boss: a wipe or the kill clears them.
   */
  rimHazards(e: Enemy, h: HazardDef, n: number, at = 0.68): void {
    const P = this.c.ctx.player, w = this.c.ctx.world;
    const away = yawOf(this.ax - P.pos.x, this.az - P.pos.z);
    for (let i = 0; i < n; i++) {
      const ang = away + (i - (n - 1) / 2) * (Math.PI * 2 / Math.max(3, n + 1)) + e.phase * 0.7;
      const x = this.ax + Math.sin(ang) * this.ar * at, z = this.az + Math.cos(ang) * this.ar * at;
      const gy = h.sphere ? this.ay : w.groundAt(x, z, this.ay + 3);
      this.c.proj.addHazard(h, x, Number.isFinite(gy) ? gy : this.ay, z, this.c.baseDamage(e) * h.dmg, e.id);
    }
  }

  onDamage(e: Enemy, amount: number, _part: EnemyPart | null): number {
    if (!this.engaged) this.engage(e);
    if (e.phase < this.thresholds.length) {
      // (a broken boss may be cut a little past the line, so a finisher is never wasted on it)
      const floor = e.maxHp * (this.thresholds[e.phase] - (e.breakT > 0 ? 0.08 : 0)) - 1;
      if (e.hp > floor) amount = Math.min(amount, e.hp - floor);
    }
    return amount;
  }

  onDeath(e: Enemy): void {
    const was = this.engaged;
    this.engaged = false;
    if (this.c.activeBoss === e) this.c.activeBoss = null;
    void was;
    this.c.emit('boss:end', { defId: e.defId, won: true });
    this.c.emit('sfx', { name: 'boss_down', pos: e.pos.clone() });
    // the defeat beat: the adds break and run, the arena's fires, pools and spouts die down over a few seconds
    this.routAdds();
    // whoever else was near loses heart for a while: nobody hits Kit in the middle of the moment
    this.c.setPeace(DEFEAT_PEACE);
    this.c.proj.fadeOwner(e.id, DEFEAT_FADE);
  }

  /** The boss is down: every add still standing stops fighting, runs from the hero and fades (ai.ts 'rout'). */
  routAdds(): void {
    for (const a of this.adds) {
      if (!a.alive || a.removed) continue;
      cancelAttack(this.c, a);
      a.aggro = false; a.targetable = false; a.invuln = true;
      a.ai = 'special'; a.sp = 'rout'; a.spT = 0; a.vars.rout = 1;
    }
    this.adds.length = 0;
  }

  /** distance used for attack ranges */
  rangeTo(e: Enemy): number {
    const P = this.c.ctx.player;
    if (e.grounded) return Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z);
    this.c.playerChest(chest);
    return Math.max(0, chest.distanceTo(e.pos) - e.radius * 0.5);
  }

  list(e: Enemy): EAtk[] { return this.lists[Math.min(e.phase, this.lists.length - 1)]; }

  fight(e: Enemy, dt: number): void {
    const c = this.c;
    this.phaseT += dt;
    if (e.ai === 'stagger') e.ai = 'chase'; // (up again after a break)
    if (e.ai === 'windup' || e.ai === 'attack' || e.ai === 'recover') {
      const moved = stepAttack(c, e, dt);
      // the over-commit: it cannot turn, move or guard until it has pulled itself together
      const open = (e.ai as string) === 'recover' && !!e.cur?.open;
      if (open && !e.vars.open) c.emit('enemy:trick', { id: e.id, what: 'open', pos: e.pos.clone() });
      e.vars.open = open ? 1 : 0;
      if (open) { e.vel.set(0, 0, 0); return; }
      if ((e.ai as string) === 'chase') this.gap = 0.35;
      if (!moved && e.ai !== 'windup') { e.dv.set(0, 0, 0); this.body(e, dt, false); }
      return;
    }
    if (e.ai === 'alert') {
      e.dv.set(0, 0, 0);
      this.body(e, dt, false);
      if (e.aiT < 0.8) return;
      e.ai = 'chase';
    }
    this.gap -= dt;
    if (this.gap <= 0) {
      const a = pickAttack(c, e, this.rangeTo(e), this.list(e));
      if (a) { this.begin(e, this.commit(a)); return; }
    }
    this.body(e, dt, true);
  }

  /** Once a phase, a big blow it cannot take back: a longer wind-up, then OVERCOMMIT_T s wide open. */
  commit(a: EAtk): EAtk {
    if (this.committed || this.phaseT < OVERCOMMIT_AFTER || a.atTarget || a.next || (a.fx !== 'strike' && a.fx !== 'dash' && a.fx !== 'ring')) return a;
    this.committed = true;
    return { ...a, windup: a.windup * OVERCOMMIT_WINDUP, recover: OVERCOMMIT_T, open: true };
  }

  begin(e: Enemy, a: EAtk): void { beginAttack(this.c, e, a); }

  /** Default body movement: walk/swim toward the player, staying inside the arena. */
  body(e: Enemy, dt: number, chasing: boolean): void {
    const c = this.c, P = c.ctx.player;
    if (chasing) {
      let tx = P.pos.x, tz = P.pos.z;
      const dx = tx - this.ax, dz = tz - this.az, d = Math.hypot(dx, dz);
      const lim = this.ar - e.radius - 1;
      if (d > lim) { tx = this.ax + (dx / d) * lim; tz = this.az + (dz / d) * lim; }
      const ex = tx - e.pos.x, ez = tz - e.pos.z, de = Math.hypot(ex, ez);
      const stop = e.radius + P.radius + 1.2;
      const sp = e.def.run * e.speedMul;
      if (de > stop) e.dv.set((ex / de) * sp, 0, (ez / de) * sp); else e.dv.set(0, 0, 0);
      if (!e.grounded) { c.playerChest(chest); e.dv.y = clamp(chest.y - e.pos.y, -sp, sp); }
    }
    moveEnemy(c.ctx.world, e, dt);
    if (e.ai !== 'windup') orient(e, dt, P.pos.x, P.pos.z);
  }
}

// ---------------------------------------------------------------- Bosun Rustjaw

class Rustjaw extends BossBase {
  tucked = false;
  perchT = 0;
  constructor(c: Combat, e: Enemy, x: number, y: number, z: number) {
    super(c, x, y, z, 15, 11);
    const claw = A(e, 'clawSweep'), bell = A(e, 'bellSlam'), spin = A(e, 'shellSpin'), bar = A(e, 'barnacles'), haul = A(e, 'haul');
    this.lists = [[claw, bell, spin], [claw, bell, spin, bar].map((a) => hasten(a, 0.9)), [claw, bell, spin, bar, haul].map((a) => hasten(a, 0.8, 0.7))];
  }

  /** the last third: bilge crabs crawl out of the hold's floor to join him */
  onPhase(e: Enemy, phase: number): void {
    if (phase !== 2) return;
    const P = this.c.ctx.player, away = yawOf(this.ax - P.pos.x, this.az - P.pos.z);
    for (const s of [-1, 1]) this.spawnAdd(e, 'sandCrab', this.ax + Math.sin(away + s * 0.9) * 6, this.az + Math.cos(away + s * 0.9) * 6, 5);
  }

  flooded(): boolean { return this.c.ctx.world.sea.level > this.ay - 0.15; }

  /** He fights on the hold's floor; the wreck's decks and ribs are the hero's. */
  init(e: Enemy): void { e.yMax = this.ay + 1.2; }

  gate(e: Enemy, _dt: number): boolean {
    const wet = this.flooded();
    e.vars.shell = wet ? 1 : 0;
    if (wet) {
      if (e.ai !== 'hidden') { cancelAttack(this.c, e); e.ai = 'hidden'; e.sp = ''; e.dmgIn = 1; e.vars.tuck = 0; }
      e.invuln = true; e.vel.set(0, 0, 0);
      if (this.engaged) this.keep(e);
      return false;
    }
    if (e.ai === 'hidden') { e.ai = this.engaged ? 'chase' : 'idle'; e.invuln = false; }
    return true;
  }

  special(e: Enemy, dt: number): boolean {
    const busy = e.ai === 'windup' || e.ai === 'attack' || e.ai === 'recover';
    // a hero up on the decks is out of the claws' reach: he shuts the bell (80% less damage) until they come back down
    const perched = this.c.ctx.player.pos.y - e.pos.y > 2.2;
    if (e.sp === 'shut') {
      e.dv.set(0, 0, 0);
      moveEnemy(this.c.ctx.world, e, dt);
      if (!perched) { e.sp = ''; e.dmgIn = 1; e.vars.tuck = 0; e.ai = 'chase'; this.perchT = 0; }
      return true;
    }
    this.perchT = perched ? this.perchT + dt : 0;
    if (this.perchT > 1.2 && !busy && e.sp !== 'tuck') {
      cancelAttack(this.c, e);
      e.ai = 'special'; e.sp = 'shut'; e.dmgIn = 0.2; e.vars.tuck = 1;
      return true;
    }
    if (!this.tucked && e.hp <= e.maxHp * 0.5 && !busy) {
      this.tucked = true;
      cancelAttack(this.c, e);
      e.ai = 'special'; e.sp = 'tuck'; e.spT = 0; e.dmgIn = 0.2; e.vars.tuck = 1;
    }
    if (e.sp === 'dazed') {
      e.spT += dt;
      e.dv.set(0, 0, 0);
      moveEnemy(this.c.ctx.world, e, dt);
      if (e.spT >= RUSTJAW_DAZE) { e.sp = ''; e.dmgIn = 1; e.vars.daze = 0; e.ai = 'chase'; this.gap = 0.6; }
      return true;
    }
    if (e.sp === 'tuck') {
      e.spT += dt;
      e.dv.set(0, 0, 0);
      moveEnemy(this.c.ctx.world, e, dt);
      if (e.spT >= 4) {
        e.sp = ''; e.dmgIn = 1; e.vars.tuck = 0;
        beginAttack(this.c, e, this.list(e).find((a) => a.id === 'shellSpin')!);
      }
      return true;
    }
    return false;
  }

  /** the answer to the tuck: a heavy blow cracks the bell open and leaves him dazed and soft */
  onDamage(e: Enemy, amount: number, part: EnemyPart | null, knock = 0): number {
    if (e.sp === 'tuck' && knock >= WARD_BREAK) {
      e.sp = 'dazed'; e.spT = 0; e.dmgIn = RUSTJAW_DAZED_TAKEN; e.vars.tuck = 0; e.vars.daze = 1;
      this.c.emit('enemy:trick', { id: e.id, what: 'ward_break', pos: e.pos.clone() });
      this.c.emit('sfx', { name: 'ward_break', pos: e.pos.clone() });
      amount = (amount / 0.2) * RUSTJAW_DAZED_TAKEN;
    }
    return super.onDamage(e, amount, part);
  }

  /** bilge spills from the cracked hull: each phase leaves acid pools at the hold's edge */
  arena(e: Enemy, phase: number): void { this.rimHazards(e, BILGE, phase === 1 ? 2 : 3); }

  onReset(): void { this.tucked = false; this.perchT = 0; }
}

// ---------------------------------------------------------------- Captain Scuttle

class Scuttle extends BossBase {
  whistled = false;
  constructor(c: Combat, e: Enemy, x: number, y: number, z: number) {
    super(c, x, y, z, 16, 12);
    const fl = A(e, 'sabreFlurry'), pi = A(e, 'pistolShot'), keg = A(e, 'powderKeg'), lu = A(e, 'lunge');
    const pi2 = { ...hasten(pi, 0.85), pulses: 2, active: 0.45 }, gr = A(e, 'grapeshot');
    // (phase 2 brings the guns, not a faster sabre: a 0.6 player at his level wins with a death at most)
    this.lists = [[fl, pi, lu], [fl, pi, lu, keg], [fl, pi2, hasten(lu, 0.9), hasten(keg, 0.9), gr]];
  }

  special(e: Enemy, _dt: number): boolean {
    const busy = e.ai === 'windup' || e.ai === 'attack' || e.ai === 'recover';
    if (!this.whistled && e.hp <= e.maxHp * 0.5 && !busy) {
      this.whistled = true;
      beginAttack(this.c, e, A(e, 'whistle'));
      return true;
    }
    return false;
  }

  onSummon(e: Enemy): void {
    e.vars.whistle = 1;
    const sx = Math.cos(e.yaw), sz = -Math.sin(e.yaw);
    this.spawnAdd(e, 'gullCorsair', e.pos.x + sx * 3, e.pos.z + sz * 3, 11);
    this.spawnAdd(e, 'gullCorsair', e.pos.x - sx * 3, e.pos.z - sz * 3, 11);
  }

  /** spilled powder catches: each phase sets fires burning at the deck's edge */
  arena(e: Enemy, phase: number): void {
    const P = this.c.ctx.player, w = this.c.ctx.world, away = yawOf(this.ax - P.pos.x, this.az - P.pos.z), n = phase === 1 ? 2 : 3;
    for (let i = 0; i < n; i++) {
      // as far out along its line as there is deck to burn: a ship is long and narrow
      const a = away + (i - (n - 1) / 2) * 1.6 + phase * 0.5;
      for (let d = this.ar * 0.68; d > 2; d -= 0.5) {
        const x = this.ax + Math.sin(a) * d, z = this.az + Math.cos(a) * d, y = w.groundAt(x, z, this.ay + 1.5);
        if (!(Math.abs(y - this.ay) < (d > 6 ? 2.2 : 0.5)) || Math.hypot(x - P.pos.x, z - P.pos.z) < POWDER_FIRE.r + 1) continue;
        this.c.proj.addHazard(POWDER_FIRE, x, y, z, this.c.baseDamage(e) * POWDER_FIRE.dmg, e.id);
        break;
      }
    }
  }

  onReset(): void { this.whistled = false; }
}

// ---------------------------------------------------------------- Cindermaw

/** the caldera's floor (a pad in world/layout.ts): the ram ends at its wall */
export const CALDERA_R = 13;

class Cindermaw extends BossBase {
  constructor(c: Combat, e: Enemy, x: number, y: number, z: number) {
    super(c, x, y, z, CALDERA_R, 12);
    const cl = A(e, 'claw'), vo = A(e, 'volley'), ram = A(e, 'ram'), er = A(e, 'eruption'), mo = A(e, 'mountain');
    this.lists = [[cl, ram, vo], [cl, ram, vo, er], [hasten(cl, 0.9), hasten(ram, 0.9), hasten(er, 0.9), mo]];
  }

  /** run into the wall: he hangs there until his head clears */
  special(e: Enemy, dt: number): boolean {
    if (!e.vars.daze) return false;
    if ((e.stagT -= dt) > 0) { e.ai = 'stagger'; e.dv.set(0, 0, 0); moveEnemy(this.c.ctx.world, e, dt); return true; }
    e.vars.daze = 0; e.dmgIn = 1; e.ai = 'chase'; this.gap = 0.6;
    return false;
  }

  onBreak(e: Enemy): void { super.onBreak(e); e.vars.daze = 0; }

  /** the last third: two of the mountain's own crabs come out of the cracks */
  onPhase(e: Enemy, phase: number): void {
    if (phase !== 2) return;
    const P = this.c.ctx.player, away = yawOf(this.ax - P.pos.x, this.az - P.pos.z);
    for (const s of [-1, 1]) this.spawnAdd(e, 'cinderCrab', this.ax + Math.sin(away + s * 0.8) * 9, this.az + Math.cos(away + s * 0.8) * 9, 13);
  }

  /** the floor cracks: each phase opens fires at the caldera's edge */
  arena(e: Enemy, phase: number): void { this.rimHazards(e, FISSURE, phase + 1, 0.72); }
}

// ---------------------------------------------------------------- Dread Admiral Maw

class Admiral extends BossBase {
  constructor(c: Combat, e: Enemy, x: number, y: number, z: number) {
    super(c, x, y, z, 26, 13);
    const th = A(e, 'tridentThrust'), sw = A(e, 'tridentSweep'), ri = A(e, 'tidalRing'), sp = A(e, 'waterspouts'), li = A(e, 'lightning');
    const p1 = [th, sw, ri, sp, li];
    this.lists = [[th, sw, ri, sp], p1, [...p1.map((a) => hasten(a, 0.95, 0.9)), A(e, "maelstrom")]];
  }

  onPhase(e: Enemy, phase: number): void {
    if (phase === 1) { cancelAttack(this.c, e); beginAttack(this.c, e, A(e, 'muster')); }
    if (phase === 2) { e.speedMul = MAW_ENRAGE; e.vars.enrage = 1; }
  }

  /** two Maelstrom Marines from the gate behind him, a level under his */
  onSummon(e: Enemy): void {
    e.vars.muster = 1;
    const sx = Math.cos(e.yaw), sz = -Math.sin(e.yaw);
    for (const s of [-1, 1]) this.spawnAdd(e, 'keepMarine', e.pos.x + sx * 4 * s, e.pos.z + sz * 4 * s, 14);
  }

  /** the sea comes into the arena: spouts rise at the rim each phase and stand there for the rest of the fight */
  arena(e: Enemy, phase: number): void { this.rimHazards(e, STORM_SPOUT, phase + 1, 0.85); }

  /** Waterspouts rise from the water wall at the arena's edge, around the player's side. */
  points(e: Enemy, a: EAtk): number {
    if (a.id !== 'waterspouts') return 0;
    const P = this.c.ctx.player;
    const base = yawOf(P.pos.x - this.ax, P.pos.z - this.az);
    const r = this.ar - 3;
    for (let i = 0; i < 3; i++) {
      const ang = base + (i - 1) * 0.9;
      const x = this.ax + Math.sin(ang) * r, z = this.az + Math.cos(ang) * r;
      e.pts[i].set(x, this.c.ctx.world.groundAt(x, z, this.ay + 2), z);
    }
    return 3;
  }

  onReset(e: Enemy): void { e.speedMul = 1; }
}

// ---------------------------------------------------------------- The Pearl Warden

/**
 * Where the Warden's pearl sits on its model: its brow, metres up and forward of its origin. The model
 * stands upright about this point and tips forward into the charge about it, so the brow only moves with
 * the swim pitch (tests/models-fish checks the model's brow is here).
 */
export const WARDEN_BROW = { up: 0.7, fwd: 0.94 };

/** metres above or below its band that the Warden's blows still carry */
export const WARDEN_REACH = 4;

class Warden extends BossBase {
  ang = 0;
  private readonly calm: EAtk[][]; private readonly fierce: EAtk[][];
  constructor(c: Combat, e: Enemy, x: number, y: number, z: number) {
    super(c, x, y, z, 24, 18);
    this.vert = 26;
    const ch = A(e, 'chargeThrough'), tl = A(e, 'tailSweep'), sp = A(e, 'pearlSparks');
    const sp6 = { ...hasten(sp, 0.8), count: 6 }, un = A(e, 'undertow');
    this.calm = this.lists = [[ch, tl, sp], [ch, tl, sp, un], [hasten(ch, 0.8), hasten(tl, 0.8), sp6, un, A(e, 'pearlNova')]];
    // on hard she does not swim off after a pass: she turns in the water and comes back through, shown as fully as the
    // first; and from the second phase her tail is followed by the pearl
    const back = { ...ch, next: 'chargeThrough' }, snap = { ...tl, next: 'pearlSparks' };
    this.fierce = [[back, tl, sp], [back, snap, sp, un], [{ ...hasten(ch, 0.8), next: 'chargeThrough' }, { ...hasten(tl, 0.8), next: 'pearlSparks' }, sp6, un, A(e, 'pearlNova')]];
  }

  init(e: Enemy): void {
    e.parts = [part('pearl', 0.8, e.maxHp, true)];
    this.syncPearl(e);
  }

  canEngage(e: Enemy): boolean {
    if (!this.c.playerValid() || this.c.peace > 0) return false;
    const P = this.c.ctx.player;
    return Math.hypot(P.pos.x - this.ax, P.pos.z - this.az) < this.engageR && this.inReach();
  }

  /** The hero is where the Warden can follow (its body keeps to `band` round the chamber's middle). */
  inReach(): boolean { return Math.abs(this.c.ctx.player.pos.y - this.ay) < this.band + WARDEN_REACH; }

  /** Out of its reach it neither shoots nor suffers: it curls round its pearl until the hero comes back down. */
  special(e: Enemy, _dt: number): boolean {
    const away = !this.inReach();
    e.vars.tuck = away ? 1 : 0; e.dmgIn = away ? 0.2 : 1;
    if (away) {
      if (e.ai === 'windup') { cancelAttack(this.c, e); e.ai = 'chase'; }
      this.gap = Math.max(this.gap, 0.8);
    }
    return false;
  }

  syncPearl(e: Enemy): void {
    const p = e.parts[0];
    if (!p) return;
    // the brow, turned by the swim pitch (nose up is positive) and the heading
    const cp = Math.cos(e.pitch), sp = Math.sin(e.pitch), B = WARDEN_BROW;
    const up = B.up * cp + B.fwd * sp, fwd = B.fwd * cp - B.up * sp;
    p.pos.set(e.pos.x + Math.sin(e.yaw) * fwd, e.pos.y + up, e.pos.z + Math.cos(e.yaw) * fwd);
    p.hp = e.hp; p.maxHp = e.maxHp; p.alive = e.alive;
  }

  step(e: Enemy, dt: number): void {
    this.lists = this.c.difficulty.id === 'hard' ? this.fierce : this.calm; // (it may change in mid-fight)
    super.step(e, dt);
    this.syncPearl(e);
  }

  onPhase(e: Enemy, phase: number): void {
    if (phase === 1) { cancelAttack(this.c, e); beginAttack(this.c, e, A(e, 'call')); }
  }

  /** the chamber darkens: ink banks drift in from the walls each phase */
  arena(e: Enemy, phase: number): void { this.rimHazards(e, CHAMBER_INK, phase + 1, 0.75); }

  onSummon(e: Enemy): void {
    const sx = Math.cos(e.yaw), sz = -Math.sin(e.yaw);
    for (const s of [-1, 1]) {
      const add = this.spawnAdd(e, 'abyssJelly', e.pos.x + sx * 5 * s, e.pos.z + sz * 5 * s, 17);
      add.pos.y = e.pos.y + 2;
    }
  }

  /** Laps around the chamber; closes in for the tail sweep when the player is near. */
  body(e: Enemy, dt: number, chasing: boolean): void {
    const c = this.c, P = c.ctx.player;
    if (chasing) {
      const R = 11, sp = e.def.run * e.speedMul;
      c.playerChest(chest);
      const near = chest.distanceTo(e.pos) < 9;
      if (near) {
        tmp.copy(chest).sub(e.pos);
        const l = tmp.length() || 1;
        e.dv.copy(tmp).multiplyScalar((sp * 0.6) / l);
      } else {
        this.ang += (sp / R) * dt;
        const tx = this.ax + Math.sin(this.ang) * R, tz = this.az + Math.cos(this.ang) * R;
        const ty = this.ay + Math.sin(c.time * 0.5) * 2;
        tmp.set(tx - e.pos.x, ty - e.pos.y, tz - e.pos.z);
        const l = tmp.length() || 1;
        e.dv.copy(tmp).multiplyScalar(sp / Math.max(l, 1));
      }
      e.vars.orbit = this.ang;
    }
    moveEnemy(c.ctx.world, e, dt);
    if (e.ai === 'windup') return;
    if (chasing && Math.hypot(e.vel.x, e.vel.z) > 0.5) orient(e, dt);
    else orient(e, dt, P.pos.x, P.pos.z);
  }
}

// ---------------------------------------------------------------- the Mother of Lures

/** venom that pools where her webs have hung */
const VENOM: HazardDef = { hk: 'acid', kind: 'poison', r: 2.2, life: 120, dmg: 0.25, tick: 0.5 };

/**
 * She was the hollow's elite and fell in seven seconds to a hero of her level; now she is its boss.
 * 0: the lure, the bite, one leap, a web. 1: she sheds webs all round her, and venom pools at the rim.
 * 2: her brood comes, two young stalkers, and she leaps twice.
 */
class Mother extends BossBase {
  constructor(c: Combat, e: Enemy, x: number, y: number, z: number) {
    super(c, x, y, z, 17, 13);
    const lure = A(e, 'lure'), bite = A(e, 'bite'), web = A(e, 'web'), leap = A(e, 'leap');
    // (the same clips: a web thrown every way at once, a leap that lands and goes again)
    const shed: EAtk = { ...web, windup: 1.1, recover: 1.0, shape: { kind: 'circle', r: 6 }, count: 10, radial: true, inner: 2, minRange: 0, range: 9, cd: 8, follow: false };
    const twice: EAtk = { ...leap, recover: 0.3, next: 'leap' };
    this.lists = [[lure, bite, web, leap], [lure, bite, shed, leap], [hasten(lure, 0.9), bite, shed, twice]];
  }

  /** the lamp over her brow is lit from the start, and lit again after a wipe */
  init(e: Enemy): void { e.vars.lure = 1; }
  onReset(e: Enemy): void { e.vars.lure = 1; }

  onPhase(e: Enemy, phase: number): void {
    if (phase !== 2) return;
    const P = this.c.ctx.player, away = yawOf(this.ax - P.pos.x, this.az - P.pos.z);
    for (const s of [-1, 1]) {
      const y = this.spawnAdd(e, 'hollowStalker', this.ax + Math.sin(away + s * 0.9) * 7, this.az + Math.cos(away + s * 0.9) * 7, 16);
      y.hp = y.maxHp = Math.round(y.maxHp * 0.5);
    }
  }

  arena(e: Enemy, phase: number): void { this.rimHazards(e, VENOM, phase + 1); }
}

// ---------------------------------------------------------------- Old Hunger, the Tide-Eater

const TK = ['t0', 't1', 't2', 't3'];

const RIM: [number, number][] = [[-30, -30], [30, -30], [40, 10], [-40, 10]];
const FLOOR = -212;
/** seconds the camera looks up at the beast as the fight opens (render/setpieceFx.ts): it holds its blows that long */
export const FINALE_LOOK = 3.8;
const WALL = { x: 0, y: -92, z: -50 };
const BEACH = { x: 0, y: FLOOR, z: -24 };

class OldHunger extends BossBase {
  seaT = 0;
  lap = 0;
  readonly head = new Vector3();
  tent = -1;
  calls = 0;
  whirlHurt = 0;
  /** the furthest phase reached in any attempt (a checkpoint for the next one) */
  reached = 0;
  /** the finale has its own directed opening (the sea opens) */
  intro = 0;
  /** the flood is a short, frantic middle; the long halves are fought on your feet (tentacles, then the stranded eye) */
  thresholds = [0.66, 0.5];
  /** tentacles severed in an earlier attempt stay severed */
  downed = [false, false, false, false];

  constructor(c: Combat, e: Enemy) {
    super(c, 0, FLOOR, 0, 44, 44);
    this.vert = 40;
    this.lists = [
      [A(e, 'tentacleSlam'), A(e, 'tentacleSweep')],
      [A(e, 'charge'), A(e, 'ink'), A(e, 'whirl')],
      [A(e, 'bite'), A(e, 'tidalRing'), A(e, 'tentacleRain')],
    ];
  }

  init(e: Enemy): void {
    e.parts = RIM.map((_, i) => part('t' + i, 2.4, Math.round(e.maxHp * 0.055), false));
    e.parts.push(part('eye', 1.3, e.maxHp, true));
    this.layoutParts(e);
    this.pose(e, 0);
  }

  private get sea() { return this.c.ctx.world.sea; }

  layoutParts(e: Enemy): void {
    for (let i = 0; i < 4; i++) {
      const p = e.parts[i];
      p.pos.set(RIM[i][0], FLOOR + 3 + 5 * (e.vars[TK[i]] ?? 0), RIM[i][1]);
      if (e.phase !== 0) p.alive = false;
    }
    const eye = e.parts[4];
    eye.alive = e.alive && e.phase === 2 && e.sp !== 'phase';
    eye.hp = e.hp; eye.maxHp = e.maxHp;
    eye.pos.set(this.head.x, this.head.y + 1.5, this.head.z);
  }

  /** Place the body for the current phase (no-op while swimming laps). */
  pose(e: Enemy, phase: number): void {
    if (phase === 0) { e.pos.set(WALL.x, WALL.y, WALL.z); e.yaw = 0; }
    if (phase === 2) { e.pos.set(BEACH.x, BEACH.y, BEACH.z); }
    this.updateHead(e);
  }

  updateHead(e: Enemy): void {
    const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
    if (e.phase === 0) this.head.set(e.pos.x, e.pos.y + 4.5, e.pos.z + 4);
    else if (e.phase === 1) this.head.set(e.pos.x + fx * 6, e.pos.y + 4.5, e.pos.z + fz * 6);
    else this.head.set(e.pos.x + fx * 3.5, e.pos.y + 3, e.pos.z + fz * 3.5);
    e.vars.headX = this.head.x; e.vars.headY = this.head.y; e.vars.headZ = this.head.z;
  }

  canEngage(e: Enemy): boolean {
    if (!this.c.playerValid() || !e.alive) return false;
    const P = this.c.ctx.player;
    return Math.hypot(P.pos.x, P.pos.z) < this.ar && Math.abs(P.pos.y - FLOOR) < this.vert;
  }

  onEngage(e: Enemy): void {
    e.phase = 0; this.seaT = 0; this.gap = FINALE_LOOK;
    this.sea.throneMode = 'hole';
    this.sea.throneR = 0;
    this.pose(e, 0);
    // a hero who fell picks the fight up at the phase they had pushed it to
    if (this.reached > 0) { this.seaT = 4; e.hp = Math.round(e.maxHp * this.thresholds[this.reached - 1]); this.enter(e, this.reached); }
  }

  onReset(e: Enemy): void {
    this.sea.throneMode = 'none';
    this.sea.throneR = 0;
    this.seaT = 0; this.calls = 0; this.tent = -1;
    this.sever(e);
    this.pose(e, 0);
    this.layoutParts(e);
  }

  /** Put the fight back where earlier attempts left the tentacles: the stumps stay down, and stay paid for. */
  sever(e: Enemy): void {
    for (let i = 0; i < 4; i++) {
      if (!this.downed[i]) continue;
      const p = e.parts[i];
      p.alive = false; p.hp = 0;
      e.hp = Math.max(Math.round(e.maxHp * this.thresholds[0]), e.hp - p.maxHp);
    }
  }

  onDeath(e: Enemy): void {
    super.onDeath(e);
    this.sea.throneMode = 'none';
    this.sea.throneR = 0;
    this.c.emit('trigger', { id: 'ending' });
  }

  onDamage(e: Enemy, amount: number, p: EnemyPart | null): number {
    if (e.sp === 'phase') return 0;
    if (e.phase === 0 && !p) return 0;          // only the tentacles can be hurt while the sea is open
    if (e.phase === 1 && p) return 0;
    return super.onDamage(e, amount, p);
  }

  step(e: Enemy, dt: number): void {
    const c = this.c;
    if (!this.engaged) {
      this.dormant(e, dt);
      // (a rematch that engaged just now has already taken its checkpoint pose)
      if (!this.engaged) e.pos.set(WALL.x, WALL.y, WALL.z);
      this.updateHead(e);
      this.layoutParts(e);
      return;
    }
    // the sea
    if (e.phase === 0) {
      this.seaT += dt;
      const k = clamp(this.seaT / 4, 0, 1);
      this.sea.throneMode = 'hole';
      this.sea.throneR = 46 * k * k * (3 - 2 * k);
      e.vars.sea = k;
    } else {
      this.sea.throneMode = e.phase === 1 ? 'flood' : 'hole';
      this.sea.throneR = 46;
      e.vars.sea = 1;
    }
    if (!this.keep(e)) { this.updateHead(e); this.layoutParts(e); return; }

    // tentacle raise animation
    for (let i = 0; i < 4; i++) {
      const k = TK[i];
      const lifting = this.tent === i && (e.ai === 'windup' || e.ai === 'attack');
      const target = !e.parts[i].alive || e.phase !== 0 || e.breakT > 0 ? 0 : lifting ? (e.ai === 'attack' ? 1 : e.vars.wind ?? 0) : 0.2;
      const v = (e.vars[k] ?? 0) + (target - (e.vars[k] ?? 0)) * Math.min(1, dt * 6);
      e.vars[k] = Math.abs(v - target) < 1e-3 ? target : v;
    }

    if (e.breakT > 0 && e.sp !== 'phase') { this.down(e, dt); this.updateHead(e); this.layoutParts(e); return; }

    // phase transitions
    if (e.sp === 'phase') {
      e.spT += dt;
      e.vars.trans = 1;
      if (e.spT >= 3) { e.sp = ''; e.vars.trans = 0; e.ai = 'chase'; e.aiT = 0; if (e.phase === 2) this.call(e); }
      this.updateHead(e); this.layoutParts(e);
      return;
    }
    if (e.phase === 0) for (let i = 0; i < 4; i++) if (!e.parts[i].alive) this.downed[i] = true;
    const tentaclesDown = e.parts.slice(0, 4).every((p) => !p.alive);
    if (e.phase === 0 && (e.hp <= e.maxHp * this.thresholds[0] || tentaclesDown)) this.enter(e, 1);
    else if (e.phase === 1 && e.hp <= e.maxHp * this.thresholds[1]) this.enter(e, 2);
    else if (e.phase === 2 && this.calls < 2 && e.hp <= e.maxHp * 0.15 && e.ai === 'chase') this.call(e);
    else this.fight(e, dt);

    e.vars.charge = e.phase === 1 && e.cur?.id === 'charge' && e.ai === 'attack' ? 1 : 0;
    if (!(e.cur?.id === 'whirl' && e.ai === 'attack')) e.vars.whirl = Math.max(0, (e.vars.whirl ?? 0) - dt * 2);
    e.vars.eye = e.phase === 2 ? Math.min(1, (e.vars.eye ?? 0) + dt) : 0;
    e.vars.beached = e.phase === 2 ? 1 : 0;
    this.updateHead(e);
    this.layoutParts(e);
  }

  enter(e: Enemy, phase: number): void {
    cancelAttack(this.c, e);
    this.c.endBreak(e); this.phaseT = 0; this.committed = false; e.vars.open = 0;
    e.phase = phase; this.reached = Math.max(this.reached, phase);
    e.sp = 'phase'; e.spT = 0; e.ai = 'special';
    this.c.emit('boss:phase', { id: e.id, defId: e.defId, phase });
    this.c.emit('sfx', { name: 'boss_phase', pos: this.head.clone() });
    this.c.proj.clearOwner(e.id);
    this.tent = -1;
    // (four tentacles are a fifth of its health; losing them all costs it the whole first third)
    if (phase === 1) { e.pos.set(0, FLOOR + 6, -24); this.lap = Math.PI; for (let i = 0; i < 4; i++) e.parts[i].alive = false; e.hp = Math.min(e.hp, Math.round(e.maxHp * this.thresholds[0])); }
    if (phase === 2) { this.pose(e, 2); e.yaw = 0; }
  }

  call(e: Enemy): void {
    this.calls++;
    beginAttack(this.c, e, A(e, 'call'));
  }

  onSummon(e: Enemy): void {
    const sx = Math.cos(e.yaw), sz = -Math.sin(e.yaw);
    for (const s of [-1, 1]) this.spawnAdd(e, 'boneHound', this.head.x + sx * 7 * s, this.head.z + sz * 7 * s + 4, 18);
  }

  rangeTo(e: Enemy): number {
    const P = this.c.ctx.player;
    if (e.phase === 2) return Math.hypot(P.pos.x - this.head.x, P.pos.z - this.head.z);
    return 0;
  }

  begin(e: Enemy, a: EAtk): void {
    const c = this.c, P = c.ctx.player;
    if (e.phase === 0) {
      // pick the tentacle: sweeps use the one nearest the player, slams a random living one
      let pick = -1, best = Infinity;
      for (let i = 0; i < 4; i++) {
        const p = e.parts[i];
        if (!p.alive) continue;
        const d = a.id === 'tentacleSweep' ? Math.hypot(P.pos.x - p.pos.x, P.pos.z - p.pos.z) : c.rand();
        if (d < best) { best = d; pick = i; }
      }
      if (pick < 0) return;
      this.tent = pick;
      tmp.set(RIM[pick][0], FLOOR, RIM[pick][1]);
      beginAttack(c, e, a, tmp);
      return;
    }
    if (e.phase === 2 && a.id !== 'tentacleRain') {
      tmp.set(this.head.x, FLOOR, this.head.z);
      beginAttack(c, e, a, tmp);
      return;
    }
    beginAttack(c, e, a);
  }

  /** whirl: drag the player toward the beast and bite at the centre */
  onActive(e: Enemy, a: EAtk, dt: number, first: boolean): void {
    if (a.id !== 'whirl') return;
    const c = this.c, P = c.ctx.player;
    if (first) this.whirlHurt = 0;
    e.vars.whirl = Math.min(1, (e.vars.whirl ?? 0) + dt * 3 + (first ? 0.2 : 0));
    if (!c.playerValid()) return;
    c.playerChest(chest);
    e.centre(tmp);
    const dx = tmp.x - chest.x, dy = tmp.y - chest.y, dz = tmp.z - chest.z, d = Math.hypot(dx, dy, dz) || 1;
    const k = ((a.pull ?? 6) * dt) / d;
    P.push(dx * k, dy * k, dz * k);
    this.whirlHurt -= dt;
    if (d < e.radius + 3 && this.whirlHurt <= 0) {
      this.whirlHurt = 0.5;
      c.hurtPlayer(c.baseDamage(e) * a.dmg, a.kind, e.id, e.pos, 2);
    }
  }

  moveFree(e: Enemy, dt: number): void {
    e.pos.addScaledVector(e.vel, dt);
    const r = Math.hypot(e.pos.x, e.pos.z);
    if (r > 38) { e.pos.x *= 38 / r; e.pos.z *= 38 / r; }
    e.pos.y = clamp(e.pos.y, FLOOR + 1, FLOOR + 20);
    orient(e, dt);
  }

  body(e: Enemy, dt: number, chasing: boolean): void {
    const c = this.c, P = c.ctx.player;
    if (e.phase === 1) {
      // laps through the flooded arena
      if (chasing) this.lap += (10 / 24) * dt;
      const tx = Math.sin(this.lap) * 24, tz = Math.cos(this.lap) * 24, ty = FLOOR + 6 + Math.sin(c.time * 0.6) * 2;
      tmp.set(tx - e.pos.x, ty - e.pos.y, tz - e.pos.z);
      const l = tmp.length();
      const sp = chasing ? 10 : 3;
      e.vel.copy(tmp).multiplyScalar(l > 0.01 ? Math.min(sp, l * 2) / l : 0);
      this.moveFree(e, dt);
      return;
    }
    e.vel.set(0, 0, 0);
    if (e.phase === 2 && e.ai !== 'windup') e.yaw = turnTo(e.yaw, yawOf(P.pos.x - e.pos.x, P.pos.z - e.pos.z), e.def.turn * dt);
  }
}

// ---------------------------------------------------------------- factory

export function makeBossScript(c: Combat, e: Enemy, x: number, y: number, z: number): BossScript | null {
  let s: BossBase | null = null;
  switch (e.defId) {
    case 'rustjaw': s = new Rustjaw(c, e, x, y, z); break;
    case 'captainScuttle': s = new Scuttle(c, e, x, y, z); break;
    case 'emberTyrant': s = new Cindermaw(c, e, x, y, z); break;
    case 'admiralMaw': s = new Admiral(c, e, x, y, z); break;
    case 'pearlWarden': s = new Warden(c, e, x, y, z); break;
    case 'hollowMother': s = new Mother(c, e, x, y, z); break;
    case 'oldHunger': s = new OldHunger(c, e); break;
  }
  if (s) s.init(e);
  return s;
}

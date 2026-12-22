// The hero's melee as rules, with nothing drawn: what a press becomes, when the blow lands, when the feet are free,
// and what may follow. Headless, so the game (actions.ts draws it) and the test bot (sim/combat/fairbot.ts) swing the
// same sword by the same clock. Timings are data: src/data/moves.ts.
//
// What a press becomes, first match wins:
//   beside a broken foe        the finisher
//   after a perfect dodge      the counter: out of the roll at once and across the gap
//   during or just after a roll the roll strike (the press waits for the roll to end)
//   held, or the heavy button  the weapon's heavy
//   otherwise                  the next blow of the string
// Swap with a foe near is the swap strike.
// A swing goes where the stick points, or where the camera looks when the stick is idle, then turns to a foe near
// that line. Never to one behind a wall.

import { Vector3 } from 'three';
import type { CombatApi, EnemyState, HitResult, ProgressApi } from '../../sim/api';
import type { LockOn } from '../../sim/combat';
import { MELEE_WEAPONS, type MeleeId } from '../../data/items';
import {
  COMBO, COMBO_REST, COUNTER, COUNTER_MOVE, FINISHER, FINISH_REACH, HEAVY, HOLD_HEAVY, LUNGE_NO_TARGET, PRESS_BUFFER, RHYTHM,
  ROLL_STRIKE, ROLL_STRIKE_WINDOW, SKILL_MOVE, SWAP, SWAP_STRIKE, type Move,
  CONTACT, POSE_WOUND,
} from '../../data/moves';
import { isPerfect } from './feel';

/** the hero's body, as far as a swing needs it (game/player.ts PlayerController) */
export interface FighterBody {
  readonly pos: Vector3; readonly vel: Vector3; yaw: number; lockYaw: boolean;
  readonly mode: string; readonly alive: boolean; readonly grounded: boolean; readonly dodging: boolean;
  plant(seconds: number): void; root(seconds: number): void;
  /** `dy`: the climb of the slide, under water */
  lunge(dx: number, dz: number, dist: number, time: number, dy?: number): void;
  push(vx: number, vy: number, vz: number): void;
  /** cut a roll short; nothing can hurt the hero for `seconds` */
  endDodge(): void; grant(seconds: number): void;
}

export interface FighterWorld {
  sea: { level: number };
  groundAt(x: number, z: number, y: number): number;
  inWater(x: number, y: number, z: number): boolean;
}

export type FighterCombat = CombatApi & { lockOn(origin: Vector3, dir: Vector3, range: number, coneCos: number, pick?: (e: EnemyState) => boolean): LockOn | null; armRiposte(seconds?: number): void };

/** what the player asks for this frame */
export interface FighterInput {
  /** pressed this frame */
  light: boolean; heavy: boolean; skill: boolean; swap: boolean;
  /** the attack button is down */
  held: boolean;
  /** the stick, in the world (length 0..1) */
  moveX: number; moveZ: number;
  camYaw: number;
  /** alive, not in a menu or a scene */
  can: boolean;
  /** the gun is up: presses are the gun's */
  aiming: boolean;
}

/** what the view draws and sounds; every hook is optional (the bot has none) */
export interface FighterView {
  begin?(m: Move, yaw: number): void;
  /** the first frame of a ground slam at (x, z) */
  slam?(m: Move, at: Vector3): void;
  deny?(why: 'cooldown' | 'charge'): void;
  wave?(at: Vector3): void;
  storm?(charge: number, dir: Vector3, target: EnemyState | null, hits: HitResult[]): void;
  leap?(): void;
  land?(): void;
  /** the weapon's rhythm went up a step (or fell to 0) */
  rhythm?(step: number): void;
}

export const SKILLS: Record<string, { name: string; icon: string; cd: number }> = {
  whirl: { name: 'Whirl', icon: 'whirl', cd: 5 },
  wave: { name: 'Breaking Wave', icon: 'wave', cd: 6.5 },
  drop: { name: 'Anchor Drop', icon: 'anchor', cd: 9 },
  storm: { name: 'Stormcall', icon: 'bolt', cd: 2.5 },
};

/**
 * A heavy that answers a tell (sim MeleeSpec.read: the long stagger). It must be pressed at least `react`
 * after the foe's tell began, by a player whose press before it came `quiet` or more before the tell: a
 * masher's heavy that happens to land on a wind-up was pressed before the tell, or on the heels of
 * another press, and gets nothing.
 */
export const READ = { react: 0.1, quiet: 0.25 } as const;
export function readsTell(press: number, before: number, tellStart: number): boolean {
  return press >= tellStart + READ.react && before <= tellStart - READ.quiet;
}

/** How far along (dx, dz) the hero can lunge from (x, y, z) before the water would pass the knees. */
export function dryReach(w: FighterWorld, x: number, y: number, z: number, dx: number, dz: number, dist: number): number {
  if (w.inWater(x, y + 0.5, z)) return dist; // already wading or swimming: the water is the fight
  for (let d = 0.5; d <= dist + 1e-6; d += 0.5) {
    const px = x + dx * d, pz = z + dz * d, gy = w.groundAt(px, pz, y + 1);
    if (!Number.isFinite(gy) || w.sea.level - gy > 0.45) return Math.max(0, d - 0.5);
  }
  return dist;
}

/** the pose for this frame (render/hero.ts) */
export interface FighterPose { name: Move['anim']; phase: 0 | 1 | 2; u: number; full: boolean; trail: boolean }

const stringEnd = new Set<Move>(Object.values(COMBO).map((c) => c[c.length - 1]));

export class Fighter {
  comboIndex = 0;
  /** trident charge 0..6 */
  charge = 0;
  /** the sword's flow or the anchor's momentum, 0..RHYTHM.max */
  rhythm = 0;
  skillCd = 0; skillCdMax = 1;
  /** seconds until a swap may swing again */
  swapCd = 0;
  /** real seconds a press is still a counter */
  counterT = 0;
  /** perfect dodges so far (tests, bots) */
  perfects = 0;
  /** what each press became, by move id (tests, bots) */
  readonly used: Record<string, number> = {};
  move: Move | null = null;
  /** seconds into the move */
  t = 0;
  dropping = false;
  /** sim seconds since the last roll ended */
  sinceRoll = 99;
  readonly pose: FighterPose = { name: 'slash1', phase: 0, u: 0, full: true, trail: false };
  posing = false;

  private struck = false;
  private already = new Set<number>();
  private queued: 'light' | 'heavy' | 'skill' | 'swap' | null = null;
  private queueT = 0;
  /** combat-clock times of the last attack press, and of the last heavy press and the press before it (readsTell) */
  private pressT = -1e9; private heavyAt = -1e9; private heavyBefore = -1e9;
  /** the foes the heavy under way answers (sim MeleeSpec.read) */
  private readonly reads = new Set<number>();
  private comboT = 0; private holdT = 0;
  private dropT = 0;
  private skillPending = false;
  private wasRolling = false;
  /** sim seconds since the roll began (-1: not rolling), and real seconds since the last perfect dodge */
  private rollAge = -1; private sincePerfect = 99;
  private counterId = -1;
  private rhythmT = 0;
  private lastHp = 0;
  /** the finisher under way */
  private finishing = false;
  private readonly chest = new Vector3();
  private readonly dir = new Vector3();
  private readonly tmp = new Vector3();

  constructor(private readonly body: FighterBody, private readonly combat: FighterCombat, private readonly progress: ProgressApi, private readonly world: FighterWorld, private readonly view: FighterView = {}) {}

  get busy(): boolean { return this.move !== null || this.dropping; }

  get skillId(): string {
    const m = this.progress.melee;
    return m === 'driftSword' ? (this.progress.swordTier >= 2 ? 'wave' : 'whirl') : m === 'anchor' ? 'drop' : 'storm';
  }

  /** put the weapon away (the gun comes up) */
  drop(): void { this.move = null; this.queued = null; this.skillPending = this.finishing = false; }

  /** A melee blow landed (combat 'hit'). True when the trident stored it. */
  landed(): boolean {
    const m = this.move, w = this.progress.melee as MeleeId;
    if (!m) return false;
    if (w === 'trident') { if (this.charge >= RHYTHM.trident.max) return false; this.charge++; return true; }
    // one step a swing, however many it caught: the sword's on the last blow of a string, the anchor's on every blow
    if (this.stepped === m || (w === 'driftSword' && !stringEnd.has(m) && m !== COUNTER_MOVE.driftSword)) return false;
    this.stepped = m;
    this.rhythmT = RHYTHM[w].keep;
    if (this.rhythm < RHYTHM[w].max) { this.rhythm++; this.view.rhythm?.(this.rhythm); }
    return false;
  }
  private stepped: Move | null = null;

  /**
   * A blow met the hero's roll (combat 'player:evade'). True when it was a perfect dodge: a press in the next moment is
   * the counter.
   */
  evaded(fromId: number): boolean {
    // (a roll begun in this very frame has not been aged yet: that is the most perfect dodge of all)
    if (!this.body.dodging || !isPerfect(Math.max(0, this.rollAge), this.sincePerfect)) return false;
    this.sincePerfect = 0; this.perfects++;
    this.counterT = COUNTER.window; this.counterId = fromId;
    this.combat.armRiposte();
    return true;
  }

  private begin(m: Move, I: FighterInput, foe: EnemyState | null = null): void {
    const pl = this.body, swim = pl.mode === 'swim';
    this.move = m; this.t = 0; this.struck = false; this.already.clear(); this.stepped = null;
    this.used[m.id] = (this.used[m.id] ?? 0) + 1;
    // where the stick points, else where the camera looks
    let yaw = Math.hypot(I.moveX, I.moveZ) > 0.3 ? Math.atan2(I.moveX, I.moveZ) : I.camYaw;
    this.chest.set(pl.pos.x, pl.pos.y + 1, pl.pos.z);
    this.dir.set(Math.sin(yaw), 0, Math.cos(yaw));
    // with nothing to swing at, a swing barely steps: tapping on after a kill must not walk the hero away
    let lunge = m.lunge * LUNGE_NO_TARGET, dy = 0;
    const tg = foe ? this.combat.lockOn(this.chest, this.dir, COUNTER.reach + 2, -1, (e) => e === foe)
      : this.combat.lockOn(this.chest, this.dir, 6.5, 0.35) ?? this.combat.lockOn(this.chest, this.dir, 3.2, -0.6);
    if (tg && Math.abs(tg.y - this.chest.y) < (swim ? 4 : 3.5 + tg.half)) {
      const dx = tg.x - pl.pos.x, dz = tg.z - pl.pos.z, d = Math.hypot(dx, dz);
      yaw = Math.atan2(dx, dz);
      lunge = Math.max(0, Math.min(foe ? m.lunge : m.lunge * 2.4 + 0.8, d - tg.radius - m.range * 0.55));
      if (swim && lunge > 0.05) dy = Math.max(-1, Math.min(1, (tg.y - this.chest.y) / Math.max(1, lunge)));
    }
    // and never steps into the sea: cut the lunge where the water gets past the knees
    if (lunge > 0.05) lunge = dryReach(this.world, pl.pos.x, pl.pos.y, pl.pos.z, Math.sin(yaw), Math.cos(yaw), lunge);
    pl.lockYaw = true; pl.yaw = yaw;
    if (!swim) pl.plant(m.free);
    if (m.grace) pl.grant(m.grace);
    if (lunge > 0.05 && pl.mode !== 'sail') pl.lunge(Math.sin(yaw), Math.cos(yaw), lunge, m.windup + m.active * 0.6, dy);
    this.view.begin?.(m, yaw);
  }

  private strike(m: Move): void {
    const pl = this.body, yaw = pl.yaw, w = this.progress.melee as MeleeId, R = RHYTHM[w];
    const read = m === HEAVY[w] ? this.reads : undefined;
    const power = m.power * (1 + R.power * this.rhythm), brk = m.brk * (1 + R.brk * this.rhythm);
    const tip = w === 'trident' && m.anim === 'thrust' ? { from: RHYTHM.trident.tip, mult: RHYTHM.trident.tipPower } : undefined;
    const spec = { yaw, weapon: w, power, kind: m.kind, knock: m.knock, brk, tip, finisher: this.finishing, already: this.already, read };
    if (m.aoe) {
      this.tmp.set(pl.pos.x + Math.sin(yaw) * m.range * 0.55, pl.pos.y + 0.8, pl.pos.z + Math.cos(yaw) * m.range * 0.55);
      if (!this.struck) this.view.slam?.(m, this.tmp);
      this.combat.melee({ ...spec, origin: this.tmp, range: m.aoe, arc: Math.PI * 2, vertical: 2.5 });
    } else {
      this.chest.set(pl.pos.x, pl.pos.y + 1, pl.pos.z);
      this.combat.melee({ ...spec, origin: this.chest, range: m.range, arc: m.arc, vertical: 2.4 });
    }
    this.struck = true;
  }

  private skill(I: FighterInput): void {
    const pl = this.body, id = this.skillId, sk = SKILLS[id];
    if (this.skillCd > 0) { this.view.deny?.('cooldown'); return; }
    if (id === 'storm' && this.charge === 0) { this.view.deny?.('charge'); return; }
    this.skillCd = this.skillCdMax = sk.cd;
    if (id === 'drop') {
      if (pl.mode === 'swim') { this.begin(COMBO.anchor[1], I); return; }
      this.dropping = true; this.dropT = 0; this.move = null;
      pl.lockYaw = true;
      pl.push(Math.sin(pl.yaw) * 5, 13, Math.cos(pl.yaw) * 5);
      this.view.leap?.();
      return;
    }
    this.begin(SKILL_MOVE[id as 'whirl' | 'wave' | 'storm'], I);
    this.skillPending = id !== 'whirl';
  }

  /** the part of a skill that happens on the strike frame */
  private skillStrike(): void {
    const pl = this.body, id = this.skillId;
    this.dir.set(Math.sin(pl.yaw), 0, Math.cos(pl.yaw));
    if (id === 'wave') {
      this.tmp.set(pl.pos.x + this.dir.x * 1.4, pl.pos.y + 0.4, pl.pos.z + this.dir.z * 1.4);
      this.combat.fire({ kind: 'wave', origin: this.tmp, dir: this.dir, speed: 17, radius: 1.7, range: 28, weapon: 'driftSword', power: 2.6, damageKind: 'water', pierce: true, hugGround: true });
      this.view.wave?.(this.tmp);
    } else if (id === 'storm') {
      const n = this.charge; this.charge = 0;
      this.chest.set(pl.pos.x, pl.pos.y + 1.1, pl.pos.z);
      const tg = this.combat.bestTarget(this.chest, this.dir, 16, 0.5) ?? this.combat.bestTarget(this.chest, this.dir, 6, -0.5);
      const bonus = (this.progress as { mods?: { chainBonus?: number } }).mods?.chainBonus ?? 0;
      const hits = tg ? this.combat.chain(tg.id, 'trident', 1.1 + n * 0.55 + bonus, 2 + n, 10) : [];
      this.view.storm?.(n, this.dir, tg, hits);
    }
  }

  /** Anchor Drop touches down */
  private land(): void {
    this.dropping = false;
    this.move = SKILL_MOVE.drop; this.t = 0; this.struck = false; this.already.clear(); this.stepped = null;
    this.body.root(0.35);
    this.view.land?.();
  }

  /** the broken foe a press beside it finishes */
  private broken(): EnemyState | null {
    const P = this.body.pos;
    this.chest.set(P.x, P.y + 1, P.z);
    this.dir.set(Math.sin(this.body.yaw), 0, Math.cos(this.body.yaw));
    return this.combat.lockOn(this.chest, this.dir, FINISH_REACH, -1, (e) => !!e.vars.broken && !e.vars.finished)?.enemy ?? null;
  }

  /** Swap to the next melee weapon owned: with a foe near it comes out swinging. */
  private swap(I: FighterInput): void {
    const P = this.progress, own = P.ownedWeapons('melee'), order = MELEE_WEAPONS.filter((w) => own.includes(w));
    if (order.length < 2) return;
    const w = order[(order.indexOf(P.melee) + 1) % order.length];
    this.comboIndex = 0; this.setRhythm(0);
    this.move = null;
    P.equip('melee', w);
    this.chest.set(this.body.pos.x, this.body.pos.y + 1, this.body.pos.z);
    this.dir.set(Math.sin(I.camYaw), 0, Math.cos(I.camYaw));
    if (this.swapCd > 0) return;
    const foe = this.combat.lockOn(this.chest, this.dir, SWAP.reach, -1);
    if (!foe) return;
    this.swapCd = SWAP.cd;
    this.begin(SWAP_STRIKE[w], I, foe.enemy);
  }

  private setRhythm(n: number): void { if (this.rhythm !== n) { this.rhythm = n; this.view.rhythm?.(n); } }

  private next(I: FighterInput): void {
    const q = this.queued, w = this.progress.melee as MeleeId;
    this.queued = null; this.finishing = false;
    if (q === 'swap') { this.swap(I); return; }
    if (q === 'skill') { this.skill(I); return; }
    const down = this.broken();
    if (down) { this.finishing = true; this.comboIndex = 0; this.counterT = 0; this.begin(FINISHER[w], I, down); return; }
    if (this.counterT > 0) {
      this.counterT = 0;
      const foe = this.combat.get(this.counterId);
      if (foe?.alive && this.reaches(foe)) { this.comboIndex = 1; this.begin(COUNTER_MOVE[w], I, foe); return; }
    }
    // out of a roll, the first light is a lunging counter
    if (q === 'light' && this.sinceRoll < ROLL_STRIKE_WINDOW) { this.comboIndex = 1; this.begin(ROLL_STRIKE[w], I); return; }
    // holding the button at the end of a string finishes with the heavy
    if (q === 'heavy' || (this.holdT > HOLD_HEAVY && this.comboIndex > 0)) {
      this.comboIndex = 0; this.begin(HEAVY[w], I);
      // a pressed heavy that answers the tell of a foe winding up near the hero
      this.reads.clear();
      if (q === 'heavy') for (const e of this.combat.enemies) {
        if (e.alive && e.ai === 'windup' && e.pos.distanceTo(this.body.pos) < 8 && readsTell(this.heavyAt, this.heavyBefore, this.combat.time - e.atkT)) this.reads.add(e.id);
      }
      return;
    }
    const combo = COMBO[w], m = combo[this.comboIndex % combo.length];
    this.comboIndex = (this.comboIndex + 1) % combo.length;
    this.begin(m, I);
  }

  private reaches(foe: EnemyState): boolean {
    const P = this.body.pos;
    return !!this.combat.lockOn(this.chest.set(P.x, P.y + 1, P.z), this.dir.set(0, 0, 1), COUNTER.reach, -1, (e) => e === foe);
  }

  private setPose(name: Move['anim'], phase: 0 | 1 | 2, u: number, full: boolean, trail: boolean): void {
    const p = this.pose;
    p.name = name; p.phase = phase; p.u = u; p.full = full; p.trail = trail;
    this.posing = true;
  }

  /** dt is sim time (0 while the bodies are frozen); raw is real time. */
  update(dt: number, raw: number, I: FighterInput): void {
    const pl = this.body;
    this.posing = false;
    const rolling = pl.dodging;
    if (this.wasRolling && !rolling) this.sinceRoll = 0; else if (!rolling) this.sinceRoll += dt;
    this.rollAge = !rolling ? -1 : this.wasRolling ? this.rollAge + dt : 0;
    this.wasRolling = rolling;
    this.skillCd = Math.max(0, this.skillCd - dt);
    this.swapCd = Math.max(0, this.swapCd - dt);
    this.sincePerfect += raw;
    if (dt > 0) this.counterT = Math.max(0, this.counterT - raw);
    const afloat = pl.mode === 'sail' || pl.mode === 'ride';

    // the rhythm fades, and a blow taken knocks the anchor's out of the hero's hands
    const hp = this.progress.sheet.hp;
    if (this.rhythm && ((this.rhythmT -= dt) <= 0 || (hp < this.lastHp - 0.5 && this.progress.melee === 'anchor'))) this.setRhythm(0);
    this.lastHp = hp;

    // ---- presses (they wait: through a roll, and through the freeze of a blow)
    if (!I.aiming) {
      this.holdT = I.held ? this.holdT + raw : 0;
      if (I.can && !afloat) {
        const now = this.combat.time;
        if (I.light) { this.queued = 'light'; this.queueT = PRESS_BUFFER; this.pressT = now; }
        if (I.heavy) { this.queued = 'heavy'; this.queueT = PRESS_BUFFER; this.heavyBefore = this.pressT; this.pressT = this.heavyAt = now; }
        if (I.skill) { this.queued = 'skill'; this.queueT = 0.4; }
        if (I.swap) { this.queued = 'swap'; this.queueT = 0.4; }
      }
      if (dt > 0 && !rolling) this.queueT -= raw;
      if (this.queueT < 0) this.queued = null;
    }

    // ---- anchor drop in flight
    if (this.dropping) {
      this.dropT += dt;
      this.setPose('slam', 0, Math.min(1, this.dropT / 0.35), true, true);
      if (this.dropT > 0.38 && pl.vel.y > -26) pl.push(0, -60 * dt, 0);
      if ((this.dropT > 0.2 && pl.grounded) || pl.mode === 'swim' || this.dropT > 3) this.land();
      return;
    }

    // ---- the counter cuts the roll short
    if (rolling && dt > 0 && this.counterT > 0 && (this.queued === 'light' || this.queued === 'heavy') && I.can) {
      const foe = this.combat.get(this.counterId);
      if (foe?.alive && this.reaches(foe)) { pl.endDodge(); this.sinceRoll = 0; this.wasRolling = false; this.move = null; this.next(I); }
    }

    // ---- run the current move
    const m = this.move;
    if (m) {
      if (pl.dodging || !pl.alive) { this.move = null; pl.lockYaw = false; this.skillPending = this.finishing = false; }
      else {
        // (a rhythm quickens the wind-up and the way back, never the blow itself)
        const a0 = m.windup, a1 = m.windup + m.active, end = a1 + m.recover;
        const k = this.t < a0 || this.t >= a1 ? 1 + RHYTHM[this.progress.melee as MeleeId].speed * this.rhythm : 1;
        this.t += dt * k;
        const t = this.t;
        if (t >= a0 && t < a1 + 0.02 && dt > 0) {
          if (this.skillPending) { this.skillPending = false; this.skillStrike(); }
          this.strike(m);
        }
        // from `free` on the legs run under the swing
        const walk = Math.hypot(I.moveX, I.moveZ) > 0.3 && t >= m.free;
        const full = pl.grounded && pl.mode === 'ground' && !walk;
        // the blade is already on its way before contact, so the freeze holds the blow and not the wind-up
        const go = a0 * POSE_WOUND, hit = CONTACT[m.anim];
        if (t < go) this.setPose(m.anim, 0, t / go, full, false);
        else if (t < a0) this.setPose(m.anim, 1, hit * (t - go) / (a0 - go), full, true);
        else if (t < a1) this.setPose(m.anim, 1, hit + (1 - hit) * (t - a0) / m.active, full, true);
        else this.setPose(m.anim, 2, Math.min(1, (t - a1) / m.recover), full, t < a1 + 0.1);
        // chain into the next move partway through recovery; moving cancels the tail
        if (t >= a1 + m.chain && this.queued && !I.aiming) this.next(I);
        else if (t >= end || (t > a1 + m.cancel && Math.hypot(I.moveX, I.moveZ) > 0.4)) { this.move = null; this.finishing = false; pl.lockYaw = false; this.comboT = COMBO_REST; }
      }
    } else {
      if (!I.aiming) pl.lockYaw = false;
      this.comboT -= dt; if (this.comboT < 0) this.comboIndex = 0;
      if (this.queued && I.can && !afloat && !pl.dodging && pl.mode !== 'zip' && pl.mode !== 'grapple') this.next(I);
    }
    if (!this.move) this.posing = false;
  }
}

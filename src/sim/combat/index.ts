// Combat system: enemies, AI, attacks, projectiles, hazards, spawning and bosses.
// createCombat(ctx) returns a CombatApi plus a few read-only extras for the view:
//   hazards     lingering ground/water hazards { id, pos, r, kind: 'burn'|'acid'|'ink'|'spout', remaining }
//   shockwaves  expanding rings { id, pos, r, r1, width } (jump them)
//   slots       the deterministic spawn slots (debug / map overlays)
//   carry(tag, dx, dy, dz)  move every enemy with a tag (and its home) with a moving deck
//   naturalSpawns  switch natural slot spawning off (tests, set pieces)
//   spawnEcho(defId, x, y, z, opts?)  a level-20 echo of a boss / named elite; echoAwake(defId)
//
// LOD: calm enemies farther than LOD_R from the player are stepped every LOD_DT seconds (e.lod), so cost
// tracks the handful fighting near the player, not the zone's total. Natural spawns: see spawner.ts.
//
// Notice: an enemy that aggroes always spends an 'alert' beat long enough that its first hit lands no sooner
// than NOTICE_MIN (1 s) after `enemy:aggro`.
//
// Echoes (side quest sq_rematch "Seconds, Anyone?"): once quest flag ECHO_FLAG ('ending_seen') is set, the
// lairs of the beaten ECHO_IDS spawn level-20 echoes (vars.echo = 1, tag 'echo:<defId>'); Captain Scuttle,
// who has no lair, gets an echo-only lair on the Skull Cove camp pad. spawnEcho() / an 'echo' tag spawns one
// anywhere. Kills are plain enemy:death events with the real defId.
//
// Charms: reads ctx.progress.mods structurally (CharmMods): burnOnHit/burnSeconds (player melee, shots and
// projectiles set foes burning), shockPower ('shock' damage), rareBonus (natural rare chance).
//
// Conventions: yaw forward = (sin yaw, 0, cos yaw) like three.js rotation.y on a +z-facing model.
// Telegraph `pos` is the shape origin: feet for walkers, the ground under flyers, the body centre
// for swimmers (draw those as volumes), the target point for `atTarget` circles.

import { BREAK_T, BROKEN_TAKEN, FINISHED_T, OVERCOMMIT_TAKEN, breakKind, breakMax, drain } from './breaks';
import { DIFFICULTY, type Difficulty, type DifficultyId } from '../../data/difficulty';
import { checkFrenzy, throughWard, WARD_STAGGER } from './affix';
import { BAT_BACK_KNOCK, BAT_BACK_POWER, FLIP_T, FLIP_TAKEN, GROUNDED_TAKEN, MERGE_HP, MERGE_R, MERGE_T, RIPOSTE_MULT, RIPOSTE_T, SWAT_T, flips, splits, swats } from './tricks';
import { Vector3 } from 'three';
import type {
  CombatApi, DamageKind, EnemyPart, EnemyState, EventName, HitResult, MeleeSpec, PlayerProjectileSpec, ProjectileState,
  RayEnemyHit, ShotSpec, SimContext, SimEvents, SpawnOpts,
} from '../api';
import type { WeaponId } from '../../data/items';
import { bossById, rosterById, type EnemyId } from '../../data/roster';
import { dealtMod, enemyDamage, takenMod } from '../../data/balance';
import { Enemy } from './enemy';
import { PERCH_LIFT, stepEnemy, toReturn } from './ai';
import { airBase, walkHeight } from './move';
import { cancelAttack, REACH_IN, stepsIn } from './attacks';
import { makeBossScript } from './bosses';
import { ProjectileSystem, type Hazard, type Ring } from './projectiles';
import { Spawner } from './spawner';
import { Crowd } from './crowd';
import type { SlotDef } from './types';
import { rayVsSphere, rayVsVertical, TAU } from './geom';
import { safeZoneAt, townBound } from './safe';
import { EDGE_LEAD, landsIn, shotLeft } from './threat-logic';
import { ATTACKERS, BOSS_ENGAGE, assignSlots, mayRouse, ROUSE_MAX_LEVEL, slotCap, type SlotCandidate } from './slots-logic';

export { DEFS, ALL_IDS } from './defs';
export { generateSlots, LAIRS } from './spawner';

/** Attackers on the hero at once (slots-logic.ts ATTACKERS; one at levels 1-3). */
export const MAX_TOKENS = ATTACKERS;
/** how often (s) the attack slots are handed out again */
export const SLOT_EVERY = 0.2;
/** the least time (s) between two foes' attack starts, so two holders never land as one */
export const ATTACK_GAP = 0.3;
/** seconds between the landings of two attackers' blows (fair fights: hits come one at a time) */
export const LAND_GAP = 0.55;
/** Beyond this distance (m) from the player, a calm enemy thinks and moves at a reduced rate. */
export const LOD_R = 48;
/** step interval (s) of reduced-rate enemies */
export const LOD_DT = 0.2;
/** After a stagger ends, hits cannot stagger again for this long (no stun-lock from a button masher). */
export const STAGGER_IMMUNE = 1.2;
/** A committed attack (windup / active) is only interrupted by knock >= poise * this. */
export const COMMIT_POISE = 2;
/** a heavy that answers a tell (MeleeSpec.read) staggers a foe caught winding up this long (s) */
export const READ_STAGGER = 1.4;
/**
 * Hit damage base for every non-boss enemy, in place of balance.enemyDamage (which bosses keep). Pacing: a
 * careless player loses 15-30% hp to a same-level normal enemy, which usually lands one or two hits before
 * it dies. About 1.5x enemyDamage, with a flatter curve so level-1 foes still sting (16.5 at L1, 72 at L20).
 */
export const FOE_DMG = 1.5;
export const foeDamage = (level: number) => FOE_DMG * (11 + 1.95 * (level - 1));
/** No enemy may land its first hit sooner than this after it aggroes: the 'alert' beat covers the gap. */
export const NOTICE_MIN = 1.0;

/** Bosses and named elites that come back as echoes once the ending has been seen (side quest sq_rematch). */
export const ECHO_IDS: readonly EnemyId[] = ['rustjaw', 'captainScuttle', 'admiralMaw', 'pearlWarden', 'hollowMother'];
/** quest flag that wakes the echoes (set by the main quest's last turn-in) */
export const ECHO_FLAG = 'ending_seen';
export const ECHO_LEVEL = 20;

/** spawn options plus the echo switch (internal; `spawn` derives it from an 'echo' tag) */
export type SpawnOptsX = SpawnOpts & { echo?: boolean; small?: boolean };

export interface CombatExtras {
  /** set by the view: is a point off the screen? (a quick blow from there waits out a lead) */
  offScreen: ((x: number, y: number, z: number) => boolean) | null;
  /** blows landing on the hero within EDGE_LEAD seconds (the edge arcs) */
  readonly threats: readonly Threat[];
  /** Wake Old Hunger at the Throne (also re-wakes him after a reload mid-fight). */
  startFinale(): void;
  readonly hazards: readonly Hazard[];
  readonly shockwaves: readonly Ring[];
  readonly slots: readonly SlotDef[];
  /** translate tagged enemies (and their homes / arenas' bodies) with a moving deck */
  carry(tag: string, dx: number, dy: number, dz: number): void;
  /**
   * The rest of what foes tagged `prefix...` have about them on a moving deck: the spots they marked, their
   * shots in the air, fires and shock rings. `move` shifts a point by the deck's own motion. The `pos` of an
   * `enemy:telegraph` still winding up moves too, so whoever draws or reads it may keep the object.
   */
  carryMarks(prefix: string, move: (p: Vector3) => void): void;
  naturalSpawns: boolean;
  /**
   * Spawn the level-20 echo of a boss / named elite (default tag `echo:<defId>`, vars.echo = 1, name
   * "Echo of ..."). Its death is an ordinary `enemy:death` with the real defId, which is what sq_rematch counts.
   * Same as spawn(defId, x, y, z, { tag: 'echo...' }).
   */
  spawnEcho(defId: EnemyId, x: number, y: number, z: number, opts?: SpawnOpts): EnemyState;
  /** true when the lair of this boss / elite now spawns its echo (ending seen, beaten before) */
  echoAwake(defId: EnemyId): boolean;
  /** seconds a riposte stays armed: the hero's next blow is a sure, harder crit (perfect dodge) */
  readonly riposteT: number;
  armRiposte(seconds?: number): void;
  /** how hard the fights are (data/difficulty.ts); may change at any moment */
  readonly difficulty: Difficulty;
  setDifficulty(id: DifficultyId): void;
  /** the camera is away on a shot: nothing attacks and nothing can hurt the hero */
  scene: boolean;
  /** what a swing turns to: the best live body or part inside a cone, never one behind a wall */
  lockOn(origin: Vector3, dir: Vector3, range: number, coneCos: number, pick?: (e: EnemyState) => boolean): LockOn | null;
}

/** how far to each side a swing sees past a thin thing in its way (m) */
const SIDESTEP = 0.6;
/** A target for a swing (Combat.lockOn): the foe, and the point on it (its body's middle, or a part). */
export interface LockOn {
  enemy: EnemyState;
  x: number; y: number; z: number;
  radius: number;
  /** half the target's height */
  half: number;
}

/** A blow on its way to the hero (Combat.threats): where it comes from and when it lands. */
export interface Threat {
  /** the foe's id, or -(projectile id + 1) for a shot in flight */
  src: number;
  x: number; y: number; z: number;
  /** seconds until it lands (0..EDGE_LEAD) */
  lands: number;
  /** a boss's or an elite's */
  big: boolean;
}

/**
 * Charm hooks combat reads from `ctx.progress.mods` (ProgressMods in src/sim/progress). Read
 * structurally so a stub progress without `mods` (headless tests) simply has no charms.
 */
export interface CharmMods {
  /** fraction of each player melee / shot / projectile hit dealt again as 'fire' over burnSeconds */
  readonly burnOnHit?: number;
  readonly burnSeconds?: number;
  /** multiplier on 'shock' damage the player deals (chain lightning) */
  readonly shockPower?: number;
  /** natural rare chance = RARE_CHANCE * (1 + rareBonus) */
  readonly rareBonus?: number;
}
const NO_MODS: CharmMods = {};
/** seconds between burn ticks */
export const BURN_TICK = 0.5;

const v1 = new Vector3();
/** firstHitTime's own scratch: it runs inside a hit, while v1 still holds the hit direction */
const vChest = new Vector3();
const v2 = new Vector3();
const UP = new Vector3(0, 1, 0);
const vFrom = new Vector3(), vTo = new Vector3(), vEye = new Vector3(), vSpot = new Vector3();
const sq = new Float64Array(1);
type RayCand = { e: Enemy; t: number; part: EnemyPart | null };

export class Combat implements CombatApi, CombatExtras {
  readonly enemies: Enemy[] = [];
  readonly proj: ProjectileSystem;
  readonly spawner: Spawner;
  /** spatial hash of walking / swimming bodies, rebuilt every step (separation queries) */
  readonly crowd = new Crowd();
  activeBoss: Enemy | null = null;
  inCombat = false;
  /** natural slot spawning on/off (tests, cutscene sets) */
  naturalSpawns = true;
  /** LOD radius (benchmarks set Infinity to step everything at full rate) */
  lodR = LOD_R;
  /** the foes the swing being dealt answers (MeleeSpec.read), while melee() runs */
  private reading: ReadonlySet<number> | null = null;
  time = 0;
  peace = 0;
  /** a riposte is armed (perfect dodge): the hero's next blow within this many seconds is a sure crit */
  riposteT = 0;
  /** the hero stands in a safe settlement (refreshed every step): wild foes leave them be */
  playerInTown = false;
  difficulty: Difficulty = DIFFICULTY.normal;
  scene = false;
  setDifficulty(id: DifficultyId): void {
    this.difficulty = DIFFICULTY[id] ?? DIFFICULTY.normal;
    const p = this.ctx.progress as { healMul?: number; healWaitMul?: number };
    p.healMul = this.difficulty.heal; p.healWaitMul = this.difficulty.healWait;
  }
  /**
   * Set by the view: is a point off the screen? A quick blow from off the screen then waits out a lead
   * so its edge arc shows for EDGE_LEAD (threat-logic.ts). Null (headless) = everything in view.
   */
  offScreen: ((x: number, y: number, z: number) => boolean) | null = null;
  /** blows landing on the hero within EDGE_LEAD seconds, refreshed every step (the edge arcs read these) */
  readonly threats: Threat[] = [];
  private threatPool: Threat[] = [];
  tokens = 0;
  private lastToken = -10;
  private started = false;
  private rayCands: RayCand[] = [];

  constructor(readonly ctx: SimContext) {
    this.proj = new ProjectileSystem(this);
    this.spawner = new Spawner(this);
  }

  get projectiles(): readonly ProjectileState[] { return this.proj.list; }
  get hazards(): readonly Hazard[] { return this.proj.hazards; }
  get shockwaves(): readonly Ring[] { return this.proj.rings; }
  get slots(): readonly SlotDef[] { return this.spawner.slots; }
  restock(place: string, defIds: readonly EnemyId[]): number { return this.spawner.restock(place, defIds); }

  // ---------------------------------------------------------------- core helpers (used by modules)

  emit<K extends EventName>(name: K, e: SimEvents[K]): void {
    if (name === 'enemy:telegraph') { const t = e as SimEvents['enemy:telegraph']; this.told.push({ id: t.id, pos: t.pos, until: this.time + t.duration + 0.5 }); }
    this.ctx.bus.emit(name, e);
  }
  rand(): number { return this.ctx.rand(); }

  playerValid(): boolean {
    const P = this.ctx.player;
    return P.alive && P.mode !== 'dead' && P.mode !== 'scripted' && !this.scene;
  }

  playerChest(out: Vector3): Vector3 { return this.ctx.player.aimPoint(out); }

  /** the player's charm hooks (empty when progress has none) */
  mods(): CharmMods { return (this.ctx.progress as { mods?: CharmMods }).mods ?? NO_MODS; }

  /**
   * How many foes may hold an attack slot at once (slots-logic.ts): two, one while the hero is level 1-3.
   * A boss in the fight takes one of them for itself, so its crew and any trash dragged in take turns.
   */
  get maxTokens(): number { return Math.min(this.difficulty.attackers, slotCap(this.ctx.progress.sheet.level)); }

  /** May this foe begin an attack now? Slot holders may, one start every ATTACK_GAP; bosses always. */
  tryToken(e: Enemy, a?: { windup: number }): boolean {
    if (e.boss || e.token) return true;
    if (!this.mayAttack(e) || this.tokens >= this.maxTokens - this.bossNear() || this.time - this.lastToken < ATTACK_GAP) return false;
    // two attackers take turns: a blow may not land within LAND_GAP of the last one granted (no twin hits)
    const land = a ? this.time + a.windup : NaN;
    if (a && Math.abs(land - this.lastLand) < LAND_GAP) return false;
    this.tokens++;
    e.token = true;
    e.slotIdle = 0;
    this.lastToken = this.time;
    if (a) this.lastLand = land;
    return true;
  }

  /** a boss in the fight strikes without asking, so it counts as one of those striking (its slot changes hands in mid-swing) */
  private bossNear(): number {
    const b = this.activeBoss, P = this.ctx.player.pos;
    return b && b.alive && Math.hypot(b.pos.x - P.x, b.pos.z - P.z) < BOSS_ENGAGE ? 1 : 0;
  }

  /** when the last blow granted a token lands (sim seconds) */
  private lastLand = -1e9;

  canToken(e: Enemy): boolean {
    return e.boss || e.token || (this.mayAttack(e) && this.tokens < this.maxTokens - this.bossNear() && this.time - this.lastToken >= ATTACK_GAP);
  }

  /** Holds an attack slot (or never needs one). Those without circle 6-10 m off and wait. */
  mayAttack(e: Enemy): boolean { return e.boss || e.atkSlot; }

  /** the roused and the slotted after the last hand-out, and the most of each seen (tests, bots) */
  readonly fight = { roused: 0, slotted: 0, peakRoused: 0, peakSlotted: 0 };
  private slotT = 0;
  private slotCands: SlotCandidate[] = [];
  private slotPool: SlotCandidate[] = [];

  /** Hand out the attack slots (slots-logic.ts assignSlots) among everyone in the fight. */
  private assignSlots(dt: number): void {
    const list = this.enemies;
    for (let i = 0; i < list.length; i++) { const e = list[i]; if (e.atkSlot) e.slotIdle += dt; }
    if ((this.slotT -= dt) > 0) return;
    this.slotT = SLOT_EVERY;
    const P = this.ctx.player.pos, cands = this.slotCands;
    cands.length = 0;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const inFight = e.alive && !e.removed && (e.aggro || (e.boss && !!e.script?.engaged)) && e.ai !== 'return' && e.ai !== 'hidden' && e.ai !== 'dead';
      if (!inFight) { e.atkSlot = false; continue; }
      const c = this.slotPool[cands.length] ?? (this.slotPool[cands.length] = { uid: 0, dist: 0, boss: false, held: false });
      c.uid = e.id; c.dist = Math.hypot(e.pos.x - P.x, e.pos.z - P.z); c.boss = e.boss; c.held = e.atkSlot; c.idle = e.slotIdle; c.hitAgo = e.hitT;
      cands.push(c);
    }
    const ok = assignSlots(cands, this.maxTokens);
    let slotted = 0;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.boss) continue;
      const had = e.atkSlot;
      e.atkSlot = ok.has(e.id) && e.alive;
      if (e.atkSlot && !had) e.slotIdle = 0;
      if (e.atkSlot) slotted++;
    }
    const f = this.fight;
    f.roused = cands.length; f.slotted = slotted;
    f.peakRoused = Math.max(f.peakRoused, f.roused); f.peakSlotted = Math.max(f.peakSlotted, slotted);
  }

  /** Gather every blow landing on the hero within EDGE_LEAD: wind-ups in reach, and shots on their way. */
  private collectThreats(): void {
    const T = this.threats, pool = this.threatPool;
    T.length = 0;
    if (!this.playerValid()) return;
    const P = this.ctx.player.pos;
    this.playerChest(vChest);
    const add = (src: number, x: number, y: number, z: number, lands: number, big: boolean) => {
      const t = pool[T.length] ?? (pool[T.length] = { src: 0, x: 0, y: 0, z: 0, lands: 0, big: false });
      t.src = src; t.x = x; t.y = y; t.z = z; t.lands = lands; t.big = big;
      T.push(t);
    };
    for (const e of this.enemies) {
      const a = e.cur;
      if (!a || !e.alive || e.removed || (e.ai !== 'windup' && e.ai !== 'attack')) continue;
      const dist = e.grounded ? Math.hypot(P.x - e.pos.x, P.z - e.pos.z) : e.pos.distanceTo(vChest);
      const reach = a.proj ? a.proj.range + 2 : a.range + e.radius + REACH_IN + 2.5;
      if (dist > reach && !a.atTarget) continue;
      // (a swift or frenzied body dashes faster than its def: the clock runs on the distance it covers)
      const l = landsIn(a, e.atkT, a.fx === 'dash' && e.speedMul > 1 ? 1 + Math.max(0, dist - 1) / e.speedMul : dist);
      if (l !== null && l <= EDGE_LEAD) add(e.id, e.pos.x, e.pos.y + e.height * 0.5, e.pos.z, l, e.boss || e.elite);
    }
    for (const p of this.proj.list) {
      if (!p.alive || p.fromPlayer) continue;
      const l = shotLeft(p.pos.x, p.pos.y, p.pos.z, p.vel.x, p.vel.y, p.vel.z, vChest.x, vChest.y, vChest.z, p.radius + 0.4);
      if (l !== null && l <= EDGE_LEAD) add(-p.id - 1, p.pos.x, p.pos.y, p.pos.z, l, false);
    }
  }

  /** foes of bands 1-6 in the fight now, an ambush's and a quest's among them (the rouse cap counts these) */
  rousedWild(): number {
    let n = 0;
    for (const o of this.enemies) if (o.alive && o.aggro && o.level <= ROUSE_MAX_LEVEL && !o.boss && !o.script) n++;
    return n;
  }

  releaseToken(e: Enemy): void {
    if (!e.token) return;
    e.token = false;
    this.tokens = Math.max(0, this.tokens - 1);
  }

  /** Base damage of one of this enemy's hits on the current player, before attack multipliers. */
  baseDamage(e: Enemy): number {
    const lvl = this.ctx.progress.sheet.level;
    const named = !!bossById(e.defId);
    return (e.boss ? enemyDamage(e.level) : foeDamage(e.level)) * e.def.dmgMul * (e.rare ? 1.15 : 1) * (e.elite && !named ? 1.25 : 1) * takenMod(e.level - lvl);
  }

  /** Every enemy hit on the player goes through here. */
  hurtPlayer(amount: number, kind: DamageKind, srcId: number, srcPos: Vector3, knock: number, evadable = true): number {
    if (!this.playerValid() || amount <= 0) return 0;
    const P = this.ctx.player;
    if (evadable && P.invulnerable && P.alive) this.emit('player:evade', { fromId: srcId, pos: srcPos.clone(), near: false });
    return P.takeDamage(amount * this.difficulty.hurt, kind, { id: srcId, pos: srcPos.clone(), knockback: knock });
  }

  /** A blow that missed the hero by a hair while the roll's i-frames ran: still a perfect dodge. */
  nearMiss(srcId: number, srcPos: Vector3): void {
    if (this.playerValid() && this.ctx.player.invulnerable && this.ctx.player.alive) this.emit('player:evade', { fromId: srcId, pos: srcPos.clone(), near: true });
  }

  /** Arm a riposte (the game calls this on a perfect dodge). */
  armRiposte(seconds = RIPOSTE_T): void { this.riposteT = Math.max(this.riposteT, seconds); }

  aggroOn(e: Enemy, alert: boolean): void {
    if (e.aggro || !e.alive || e.script) return;
    // the rouse cap: a pull in bands 1-6 wakes at most three wild foes (one the hero hits always wakes)
    if (alert && townBound(e) && !mayRouse(e.level, this.rousedWild())) return;
    e.aggro = true;
    e.stuckT = 0;
    e.vars.camo = 0;
    if (e.ai === 'idle' || e.ai === 'wander' || e.ai === 'return' || e.ai === 'alert') {
      // (a perched flyer takes its lift-off as the beat, however it was woken)
      const perched = !!e.def.perch && e.sp === 'perch';
      const beat = perched ? Math.max(PERCH_LIFT, this.noticeBeat(e, alert)) : this.noticeBeat(e, alert);
      e.ai = beat > 0 ? 'alert' : 'chase'; e.aiT = 0; e.invuln = false; e.noticeT = beat;
      if (perched) { e.sp = 'lift'; e.spT = 0; }
    }
    this.emit('enemy:aggro', { id: e.id });
    this.emit('sfx', { name: 'enemy_alert', pos: e.pos.clone() });
    if (e.slot) {
      for (const o of this.enemies) {
        if (o !== e && o.slot && o.slot.camp === e.slot.camp && o.alive && !o.aggro && o.pos.distanceTo(e.pos) < 16) this.aggroOn(o, true);
      }
    }
  }

  /**
   * The 'alert' beat after aggro: the usual notice pause when it spotted the player (`alert`), stretched
   * so that its quickest possible first hit lands no sooner than NOTICE_MIN after aggro.
   */
  noticeBeat(e: Enemy, alert: boolean): number {
    const d = e.def;
    const base = alert ? (d.camo || d.style === 'ambush' ? 0.12 : 0.45) : 0;
    return Math.max(base, NOTICE_MIN - this.firstHitTime(e));
  }

  /** Earliest time (s) any of this enemy's attacks could hurt the player from where both stand now. */
  firstHitTime(e: Enemy): number {
    const P = this.ctx.player, d = e.def;
    this.playerChest(vChest);
    const dist = e.grounded ? Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z) : Math.max(0, e.pos.distanceTo(vChest) - e.radius * 0.5);
    const run = Math.max(d.run * 1.35, 0.01); // howl-buffed
    let best = Infinity;
    for (const a of d.attacks) {
      if (a.auto || a.fx === 'buff' || a.fx === 'summon' || !(a.dmg > 0 || a.next)) continue;
      const reach = a.range + (e.grounded ? 0.25 : e.radius * 0.5) + (stepsIn(e, a) ? REACH_IN : 0);
      let t = Math.max(0, dist - reach) / run;
      if (d.style === 'rooted' && dist > reach) continue;
      if (a.next) { const n = d.attacks.find((q) => q.id === a.next); t += a.windup + a.active + a.recover; if (n) t += n.windup; }
      else t += a.windup;
      if (a.fx === 'leap') t += a.active;
      if (a.fx === 'dash') t += Math.max(0, Math.min(dist, reach) - e.radius - P.radius) / ((a.speed ?? 10) * 1.35);
      if (a.proj) t += a.proj.lob ? a.proj.lob + (a.proj.fuse ?? 0) : Math.max(0, Math.min(dist, reach) - 1) / Math.max(1, a.proj.speed);
      if (t < best) best = t;
    }
    if (d.blink) best = Math.min(best, 0.7 + Math.min(...d.attacks.filter((a) => !a.auto).map((a) => a.windup)));
    return best;
  }

  // ---------------------------------------------------------------- lifecycle

  private start(): void {
    this.started = true;
    this.spawner.init();
    this.ctx.bus.on('trigger', (t) => { if (t.id === 'crown:set') this.startFinale(); });
  }

  startFinale(): void {
    let e = this.enemies.find((q) => q.defId === 'oldHunger' && q.alive && !q.removed);
    if (!e) e = this.spawnInternal('oldHunger', 0, -212, 0, {});
    e.script?.engaged || (e.script as unknown as { engage(e: Enemy): void }).engage(e);
  }

  step(dt: number): void {
    if (!(dt > 0)) return;
    dt = Math.min(dt, 0.1);
    if (!this.started) this.start();
    this.time += dt;
    while (this.told.length && this.told[0].until < this.time) this.told.shift();
    if (this.riposteT > 0) this.riposteT = Math.max(0, this.riposteT - dt);
    if (this.peace > 0) this.peace = Math.max(0, this.peace - dt);
    { const P = this.ctx.player.pos; this.playerInTown = safeZoneAt(P.x, P.y, P.z) !== null; }
    if (this.naturalSpawns) this.spawner.step(dt);
    const list = this.enemies;
    this.crowd.build(list);
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.removed) continue;
      if (e.alive) {
        if (e.burnT > 0) this.tickBurn(e, dt);
        if (!e.alive || e.removed) continue;
        if (e.brk > 0 || e.breakT > 0) this.tickBreak(e, dt);
        e.lod = this.calmFar(e);
        if (e.lod) {
          e.lodT += dt;
          if (e.lodT < LOD_DT) continue;
          const t = e.lodT;
          e.lodT = 0;
          stepEnemy(this, e, t);
        } else if (e.lodT > 0) {
          const t = Math.min(LOD_DT, e.lodT + dt);
          e.lodT = 0;
          stepEnemy(this, e, t);
        } else stepEnemy(this, e, dt);
      } else {
        e.deadT += dt;
        if (e.deadT >= 2.5) { e.removed = true; this.emit('enemy:remove', { id: e.id }); }
      }
    }
    if ((this.mergeT -= dt) <= 0) { this.mergeT = 0.25; this.mergeDroplets(); }
    this.assignSlots(dt);
    this.proj.step(dt);
    this.collectThreats();
    let n = 0, fighting = false;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.removed) continue;
      list[n++] = e;
      if (e.alive && e.aggro && e.ai !== 'return' && e.ai !== 'hidden') fighting = true;
    }
    list.length = n;
    this.inCombat = fighting || !!this.activeBoss;
  }

  /** Far from the player and not fighting: may be stepped at the reduced LOD rate. */
  private calmFar(e: Enemy): boolean {
    if (e.script || e.aggro) return false;
    if (e.ai !== 'idle' && e.ai !== 'wander' && e.ai !== 'return' && e.ai !== 'hidden') return false;
    const P = this.ctx.player.pos;
    const dx = e.pos.x - P.x, dy = e.pos.y - P.y, dz = e.pos.z - P.z;
    return dx * dx + dy * dy + dz * dz > this.lodR * this.lodR;
  }

  get(id: number): Enemy | undefined {
    for (const e of this.enemies) if (e.id === id && !e.removed) return e;
    return undefined;
  }

  spawnInternal(defId: EnemyId, x: number, y: number, z: number, opts: SpawnOptsX): Enemy {
    const r = rosterById(defId), b = bossById(defId);
    if (!r && !b) throw new Error(`unknown enemy ${defId}`);
    const echo = !!opts.echo && !!b && !r;
    let level = opts.level ?? (echo ? ECHO_LEVEL : undefined);
    if (level === undefined) {
      if (b && !r) level = b.level;
      else {
        const band = this.ctx.world.placeAt(x, y + 0.5, z)?.band ?? r!.band;
        level = band[0] + Math.floor(this.rand() * (band[1] - band[0] + 1));
      }
    }
    const e = new Enemy(defId, level, !!opts.rare, !!opts.elite, echo, !!opts.small);
    if (e.grounded) {
      const g = e.def.style === 'drift' ? walkHeight(this.ctx.world, e, x, z, y + 0.5) : this.ctx.world.groundAt(x, z, y + 0.5);
      if (Number.isFinite(g) && Math.abs(g - y) < 3) y = g;
    }
    e.pos.set(x, y, z);
    e.home.copy(e.pos);
    if (opts.leash) e.leash = opts.leash;
    if (opts.tag) e.tag = opts.tag;
    e.yaw = this.rand() * TAU;
    e.script = makeBossScript(this, e, x, y, z);
    if (e.def.lure) e.vars.lure = 1;
    if (e.def.camo) e.vars.camo = 1;
    this.enemies.push(e);
    this.emit('enemy:spawn', { id: e.id });
    if (opts.aggro) {
      if (e.script) (e.script as unknown as { engage(e: Enemy): void }).engage(e);
      else this.aggroOn(e, false);
    }
    return e;
  }

  /** Remove without a death (out of range, flooded, dawn, clearTag). */
  despawn(e: Enemy, retryDelay: number): void {
    if (e.removed) return;
    cancelAttack(this, e);
    if (e.script?.engaged) {
      e.script.engaged = false;
      this.emit('boss:end', { defId: e.defId, won: false });
      if (this.activeBoss === e) this.activeBoss = null;
      e.script.reset(e);
    }
    e.removed = true;
    e.alive = false;
    this.emit('enemy:remove', { id: e.id });
    this.spawner.onGone(e, false, retryDelay);
  }

  kill(e: Enemy): void {
    if (!e.alive) return;
    e.alive = false;
    e.ai = 'dead'; e.aiT = 0; e.deadT = 0; e.hp = 0;
    this.douse(e);
    cancelAttack(this, e);
    e.vel.set(0, 0, 0);
    e.sp = '';
    e.targetable = false;
    for (const p of e.parts) p.alive = false;
    if (!e.deathSent) {
      e.deathSent = true;
      this.emit('enemy:death', { id: e.id, defId: e.defId, pos: e.pos.clone(), level: e.level, rare: e.rare, elite: e.elite, boss: e.boss });
    }
    this.spawner.onGone(e, true);
    e.script?.onDeath?.(e);
    if (splits(e)) this.split(e);
  }

  private mergeT = 0;
  /** Droplets left alive MERGE_T run back together: two that meet become one blob again (which will not split). */
  private mergeDroplets(): void {
    const list = this.enemies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.alive || a.removed || !a.vars.small || this.time - a.vars.born < MERGE_T) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (!b.alive || b.removed || !b.vars.small || b.defId !== a.defId || this.time - b.vars.born < MERGE_T) continue;
        if (Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) > MERGE_R || Math.abs(a.pos.y - b.pos.y) > 1) continue;
        const x = (a.pos.x + b.pos.x) / 2, y = Math.max(a.pos.y, b.pos.y), z = (a.pos.z + b.pos.z) / 2;
        this.despawn(a, 0); this.despawn(b, 0);
        const m = this.spawnInternal(a.defId, x, y + 0.2, z, { level: a.level, tag: a.tag ?? undefined, aggro: true });
        m.vars.merged = 1;
        m.hp = Math.max(1, Math.round(m.maxHp * MERGE_HP));
        this.emit('enemy:trick', { id: m.id, what: 'merge', pos: m.pos.clone() });
        break;
      }
    }
  }

  /** A blob bursts into two droplets that keep fighting (they do not split again). */
  private split(e: Enemy): void {
    this.emit('enemy:trick', { id: e.id, what: 'split', pos: e.pos.clone() });
    for (const s of [-1, 1]) {
      const a = e.yaw + s * 1.6;
      const d = this.spawnInternal(e.defId, e.pos.x + Math.sin(a) * 1.1, e.pos.y + 0.3, e.pos.z + Math.cos(a) * 1.1, { level: e.level, small: true, tag: e.tag ?? undefined, aggro: true });
      d.vel.set(Math.sin(a) * 4, 3, Math.cos(a) * 4);
      d.noticeT = 0.6;
      d.vars.born = this.time;
    }
  }

  // ---------------------------------------------------------------- damage to enemies

  /**
   * Every player hit goes through here. `procs` = on-hit charm effects (burn) apply: true for melee,
   * hitscan shots and player projectiles; false for strike() / chain() and the burn itself.
   */
  playerHit(e: Enemy, weapon: WeaponId, power: number, kind: DamageKind, pos: Vector3, dir: Vector3, knock: number, part: EnemyPart | null, procs = true, brk = power, finisher = false): HitResult | null {
    const prog = this.ctx.progress, s = prog.sheet, m = this.mods();
    let amt = s.attack * prog.weaponPower(weapon) * power * dealtMod(e.level - s.level) * this.difficulty.deal;
    if (kind === 'shock' && m.shockPower) amt *= m.shockPower;
    // a riposte (perfect dodge) makes the next blow a sure crit, and a harder one
    const riposte = this.riposteT > 0 && kind !== 'fire' && kind !== 'poison';
    const crit = riposte || this.rand() < s.critChance;
    if (crit) amt *= s.critMult * (riposte ? RIPOSTE_MULT : 1);
    if (riposte) this.riposteT = 0;
    this.brkIn = kind === 'fire' || kind === 'poison' ? 0 : brk * (riposte ? 1.5 : 1); this.finisherIn = finisher;
    const res = this.damageEnemy(e, amt, crit, kind, pos, dir, knock, part);
    this.brkIn = 0; this.finisherIn = false;
    if (res && procs && !res.killed && m.burnOnHit && m.burnOnHit > 0) this.ignite(e, res.amount * m.burnOnHit, m.burnSeconds ?? 3);
    return res;
  }

  /** what the blow being dealt adds to the break meter, and whether it is the finisher */
  private brkIn = 0;
  private finisherIn = false;

  /** A blow landed: fill the meter. True when that broke the foe (it goes down here). */
  private fillBreak(e: Enemy, blocked: boolean): boolean {
    if (e.breakT > 0) {
      if (this.finisherIn && !e.vars.finished) {
        e.vars.finished = 1; e.breakT = Math.min(e.breakT, FINISHED_T);
        if (!e.script) e.stagT = e.breakT;
        this.emit('enemy:trick', { id: e.id, what: 'finish', pos: e.pos.clone() });
      }
      return false;
    }
    if (!(this.brkIn > 0) || e.ai === 'hidden' || e.sp === 'phase' || e.sp === 'flop') return false;
    const max = breakMax(e);
    e.brk = Math.min(max, e.brk + this.brkIn * (blocked || e.dmgIn < 1 ? 0.4 : 1));
    e.brkAgo = 0;
    e.vars.brk = e.brk / max;
    if (e.brk < max) return false;
    this.breakFoe(e);
    return true;
  }

  /** Down it goes: whatever it was doing stops, and it hangs open for the finisher. */
  breakFoe(e: Enemy): void {
    cancelAttack(this, e);
    e.breakT = e.breakDur = BREAK_T[breakKind(e)];
    e.brk = 0; e.vars.brk = 0; e.vars.finished = 0; e.vars.broken = 1; e.vars.daze = 1; e.vars.open = 0;
    e.vel.set(0, 0, 0);
    e.ai = 'stagger'; e.aiT = 0;
    if (e.script) e.script.onBreak?.(e);
    else {
      e.stagT = e.breakT; e.stagImmune = 0; e.invuln = false; e.sp = '';
      if (e.flyer) { e.pos.y = airBase(this.ctx.world, e, e.pos.x, e.pos.z) + e.radius * 0.6; e.sp = 'grounded'; e.vars.grounded = 1; }
    }
    this.emit('enemy:trick', { id: e.id, what: 'break', pos: e.pos.clone() });
  }

  endBreak(e: Enemy): void { e.breakT = 0; e.brk = 0; e.vars.brk = e.vars.broken = e.vars.finished = e.vars.daze = 0; }

  private tickBreak(e: Enemy, dt: number): void {
    if (e.breakT > 0) {
      e.breakT -= dt;
      if (e.breakT <= 0) this.endBreak(e); else e.vars.broken = Math.max(0.01, e.breakT / e.breakDur);
      return;
    }
    e.brkAgo += dt;
    const max = breakMax(e);
    e.brk = drain(e.brk / max, e.brkAgo, dt) * max;
    e.vars.brk = e.brk / max;
  }

  /** Set an enemy burning: `dmg` more fire damage spread over `seconds` (stacks; refreshes the timer). */
  ignite(e: Enemy, dmg: number, seconds: number): void {
    if (!e.alive || !(dmg > 0)) return;
    e.burnLeft += dmg;
    e.burnT = Math.max(e.burnT, seconds);
    if (e.burnTick <= 0) e.burnTick = BURN_TICK;
    e.vars.burn = 1;
  }

  douse(e: Enemy): void {
    e.burnLeft = 0; e.burnT = 0; e.burnTick = 0;
    if (e.vars.burn) e.vars.burn = 0;
  }

  private tickBurn(e: Enemy, dt: number): void {
    e.burnT -= dt;
    e.burnTick -= dt;
    if (e.burnTick <= 0 || e.burnT <= 1e-6) {
      e.burnTick += BURN_TICK;
      // share what is left evenly over the ticks still to come (the last one takes the rest)
      const ticks = e.burnT <= 1e-6 ? 1 : Math.round(e.burnT / BURN_TICK) + 1;
      const dmg = e.burnLeft / ticks;
      e.burnLeft -= dmg;
      if (dmg > 0 && e.hittable && !e.invuln) {
        e.centre(v2);
        this.damageEnemy(e, dmg, false, 'fire', v2.clone(), UP, 0, null, true);
      }
    }
    if (e.alive && e.burnT <= 0) this.douse(e);
  }

  /** `dot` = a damage-over-time tick: no guard, no stagger / dodge reactions, no blocked sparks. */
  damageEnemy(e: Enemy, raw: number, crit: boolean, kind: DamageKind, pos: Vector3, dir: Vector3, knock: number, part: EnemyPart | null, dot = false): HitResult | null {
    if (!e.alive || e.removed || !e.targetable) return null;
    const blockedHit = () => { if (!dot) this.emit('hit', { targetId: e.id, amount: 0, crit: false, kind, pos: pos.clone(), dir: dir.clone(), killed: false, weak: false, blocked: true }); };
    if (e.invuln) { blockedHit(); return null; }
    let amt = raw * e.dmgIn;
    let blocked = false, weak = false;
    const ward = throughWard(e, amt, knock, dot);
    if (ward.held) { amt = ward.amount; blocked = true; }
    else if (e.def.guard && !part && !dot && e.ai !== 'stagger') {
      const f = Math.sin(e.yaw) * -dir.x + Math.cos(e.yaw) * -dir.z;
      const l = Math.hypot(dir.x, dir.z) || 1;
      if (f / l > 0.5 && knock < e.def.poise) { amt *= e.def.guard; blocked = true; }
    }
    if (part?.weak) { amt *= 2; weak = true; }
    else if (e.vars.flip) { amt *= FLIP_TAKEN; weak = true; }
    if (e.breakT > 0) amt *= BROKEN_TAKEN; else if (e.vars.open) amt *= OVERCOMMIT_TAKEN;
    if (e.script?.onDamage) amt = e.script.onDamage(e, amt, part, dot ? 0 : knock);
    if (!(amt > 0)) { blockedHit(); return null; }
    amt = Math.max(1, Math.round(amt));
    if (part) { part.hp -= amt; if (part.hp <= 0) { part.hp = 0; part.alive = false; } }
    e.hp -= amt;
    e.hitT = 0;
    e.hitDir.copy(dir);
    const killed = e.hp <= 0;
    if (killed) e.hp = 0;
    const at = pos.clone();
    this.emit('hit', { targetId: e.id, amount: amt, crit, kind, pos: at, dir: dir.clone(), killed, weak, blocked });
    if (killed) this.kill(e);
    else if (ward.broke) {
      this.emit('enemy:trick', { id: e.id, what: 'ward_break', pos: at.clone() });
      this.emit('sfx', { name: 'ward_break', pos: at.clone() });
      cancelAttack(this, e);
      e.ai = 'stagger'; e.aiT = 0; e.stagT = WARD_STAGGER; e.stagImmune = 0;
      e.vel.set(dir.x * 3, 0, dir.z * 3);
    }
    else if (dot) { if (!e.script && !e.aggro && e.ai !== 'return' && e.ai !== 'hidden') this.aggroOn(e, false); }
    else if (!this.fillBreak(e, blocked) && !(e.breakT > 0)) this.onHurt(e, knock, dir);
    if (!killed && checkFrenzy(e, e.hp, e.maxHp)) this.emit('enemy:trick', { id: e.id, what: 'frenzy', pos: at.clone() });
    return { enemy: e, amount: amt, crit, killed, pos: at };
  }

  private onHurt(e: Enemy, knock: number, dir: Vector3): void {
    if (e.script) return;
    if (!e.aggro && e.ai !== 'return' && e.ai !== 'hidden') this.aggroOn(e, false);
    const d = e.def;
    // a flyer hit in the middle of its dive is knocked out of the air: down on the ground, soft, for a beat
    if (swats(e, knock)) {
      cancelAttack(this, e);
      e.pos.y = airBase(this.ctx.world, e, e.pos.x, e.pos.z) + e.radius * 0.6;
      e.vel.set(dir.x * 2, 0, dir.z * 2);
      e.ai = 'stagger'; e.aiT = 0; e.sp = 'grounded'; e.stagT = SWAT_T; e.vars.grounded = 1; e.dmgIn = GROUNDED_TAKEN;
      this.emit('enemy:trick', { id: e.id, what: 'swat', pos: e.pos.clone() });
      return;
    }
    if (d.dodge) {
      e.hitCount = this.time - e.hitWin < 3 ? e.hitCount + 1 : 1;
      e.hitWin = this.time;
      if (e.hitCount >= d.dodge && e.ai !== 'special' && e.sp !== 'reel') {
        e.hitCount = 0;
        cancelAttack(this, e);
        e.ai = 'special'; e.sp = 'dodge'; e.spT = 0; e.invuln = true;
        return;
      }
    }
    if (d.blink && e.flyer && e.blinkCd <= 0 && this.rand() < 0.35 && e.ai !== 'special') {
      cancelAttack(this, e);
      e.ai = 'special'; e.sp = 'blink'; e.spT = 0; e.flag = false;
      return;
    }
    const committed = e.ai === 'windup' || e.ai === 'attack';
    // a heavy that answered this foe's tell meets it at its ordinary poise and holds it long (MeleeSpec.read)
    const read = committed && !!this.reading?.has(e.id) && !e.boss && !e.cur?.unflinching;
    const poise = committed && !read ? d.poise * (e.cur?.unflinching ?? COMMIT_POISE) : d.poise;
    // (a heavy that flips a crab ignores the stagger immunity: light, light, heavy is the answer to a crab)
    if (knock >= poise && (e.stagImmune <= 0 || (flips(e, knock) && !e.vars.flip)) && (e.ai !== 'stagger' || (flips(e, knock) && !e.vars.flip)) && e.ai !== 'special' && e.ai !== 'hidden' && e.sp !== 'flop') {
      cancelAttack(this, e);
      e.ai = 'stagger'; e.aiT = 0; e.stagT = read ? Math.max(d.staggerT, READ_STAGGER) : d.staggerT;
      if (read) this.emit('enemy:trick', { id: e.id, what: 'read', pos: e.pos.clone() });
      // a crab hit hard enough goes over on its back: a long beat with its soft belly up
      if (flips(e, knock)) {
        e.stagT = FLIP_T; e.vars.flip = 1;
        this.emit('enemy:trick', { id: e.id, what: 'flip', pos: e.pos.clone() });
      }
      const k = Math.min(knock, 10) * 0.6;
      e.vel.set(dir.x * k, e.grounded ? 0 : dir.y * k, dir.z * k);
    } else if (knock > 0) {
      const k = Math.min(knock, 4) * 0.15;
      e.vel.x += dir.x * k; e.vel.z += dir.z * k;
    }
  }

  // ---------------------------------------------------------------- player attacks

  melee(s: MeleeSpec): HitResult[] {
    const hits: HitResult[] = [];
    const o = s.origin, vert = s.vertical ?? 1.2;
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
    const full = s.arc >= TAU - 1e-3;
    const half = s.arc / 2;
    const inArc = (x: number, z: number, r: number): boolean => {
      const dx = x - o.x, dz = z - o.z, dh = Math.hypot(dx, dz);
      if (dh - r > s.range) return false;
      if (full || dh <= r + 0.2) return true;
      const allow = Math.min(Math.PI, half + Math.asin(Math.min(1, r / dh)));
      return (dx * fx + dz * fz) / dh >= Math.cos(allow);
    };
    this.reading = s.read ?? null;
    for (const e of this.enemies) {
      if (!e.hittable || s.already?.has(e.id)) continue;
      let part: EnemyPart | null = null;
      for (const p of e.parts) {
        if (!p.alive || Math.abs(p.pos.y - o.y) > vert + p.radius) continue;
        if (inArc(p.pos.x, p.pos.z, p.radius) && (!part || (p.weak && !part.weak))) part = p;
      }
      let hx: number, hy: number, hz: number;
      if (part) { hx = part.pos.x; hy = part.pos.y; hz = part.pos.z; }
      else {
        if (e.grounded) { if (e.pos.y > o.y + vert || e.pos.y + e.height < o.y - vert) continue; }
        else if (Math.abs(e.pos.y - o.y) > vert + e.radius) continue;
        if (!inArc(e.pos.x, e.pos.z, e.radius)) continue;
        hx = e.pos.x; hz = e.pos.z;
        hy = e.grounded ? Math.min(Math.max(o.y, e.pos.y), e.pos.y + e.height) : e.pos.y;
      }
      if (!this.clear(o, hx, hy, hz, part ? part.radius : e.height * 0.5)) continue; // (a wall stops a blade)
      const dx = hx - o.x, dz = hz - o.z, dh = Math.hypot(dx, dz);
      if (dh > 1e-3) v1.set(dx / dh, 0, dz / dh); else v1.set(fx, 0, fz);
      const rr = part ? part.radius : e.radius;
      v2.set(hx - v1.x * rr * 0.8, hy, hz - v1.z * rr * 0.8);
      s.already?.add(e.id);
      const res = this.playerHit(e, s.weapon, s.power * (s.tip && dh - rr * 0.5 >= s.tip.from ? s.tip.mult : 1), s.kind, v2, v1, s.knock ?? 0, part, true, s.brk ?? s.power, s.finisher);
      if (res) hits.push(res);
    }
    this.reading = null;
    this.batBack(s, inArc);
    return hits;
  }

  /**
   * A swing that catches a thrown bomb before it blows bats it home: it bursts on the one who threw it
   * (a powder monkey, Captain Scuttle's kegs). The answer to a bomber is to stand in and swing.
   */
  private batBack(s: MeleeSpec, inArc: (x: number, z: number, r: number) => boolean): void {
    const vert = (s.vertical ?? 1.2) + 0.6;
    for (const p of this.proj.list) {
      if (!p.alive || p.fromPlayer || p.kind !== 'bomb' || Math.abs(p.pos.y - s.origin.y) > vert) continue;
      if (!inArc(p.pos.x, p.pos.z, p.radius + 0.3)) continue;
      p.alive = false;
      const o = this.get(p.owner);
      this.emit('enemy:trick', { id: p.owner, what: 'bat_back', pos: p.pos.clone() });
      this.emit('sfx', { name: 'explosion', pos: (o?.pos ?? p.pos).clone() });
      if (!o || !o.hittable) continue;
      o.centre(v2);
      this.emit('aoe', { pos: v2.clone(), r: p.blast, kind: 'fire', source: 'player' });
      v1.copy(o.pos).sub(s.origin).setY(0).normalize();
      this.playerHit(o, s.weapon, BAT_BACK_POWER, 'fire', v2.clone(), v1, BAT_BACK_KNOCK, null, false);
    }
  }

  /** Ray against one enemy (body or parts): t or -1, writing the part hit into out. */
  private rayEnemy(e: Enemy, o: Vector3, d: Vector3, range: number, fat: number, out: { part: EnemyPart | null }): number {
    let best = -1;
    out.part = null;
    for (const p of e.parts) {
      if (!p.alive) continue;
      const t = rayVsSphere(o.x, o.y, o.z, d.x, d.y, d.z, range, p.pos.x, p.pos.y, p.pos.z, p.radius + fat);
      if (t >= 0 && (best < 0 || t < best)) { best = t; out.part = p; }
    }
    const r = e.radius + fat;
    let t: number;
    if (e.grounded) {
      const y0 = e.pos.y + Math.min(e.radius, e.height * 0.5), y1 = Math.max(y0, e.pos.y + e.height - e.radius);
      t = rayVsVertical(o.x, o.y, o.z, d.x, d.y, d.z, range, e.pos.x, y0, y1, e.pos.z, sq);
      if (sq[0] > r * r) t = -1;
      else t = Math.max(0, t - Math.sqrt(Math.max(0, r * r - sq[0])));
    } else t = rayVsSphere(o.x, o.y, o.z, d.x, d.y, d.z, range, e.pos.x, e.pos.y, e.pos.z, r);
    if (t >= 0 && (best < 0 || t < best - 0.3)) { best = t; out.part = null; }
    return best;
  }

  shoot(s: ShotSpec): { hits: HitResult[]; end: Vector3; hitWorld: boolean } {
    const o = s.origin, d = s.dir;
    const wh = this.ctx.world.raycast(o.x, o.y, o.z, d.x, d.y, d.z, s.range);
    const worldD = wh ? wh.dist : s.range;
    const cands = this.rayCands;
    cands.length = 0;
    const out = { part: null as EnemyPart | null };
    for (const e of this.enemies) {
      if (!e.hittable) continue;
      const t = this.rayEnemy(e, o, d, worldD, 0, out);
      if (t >= 0 && t <= worldD) cands.push({ e, t, part: out.part });
    }
    cands.sort((a, b) => a.t - b.t);
    const stops = 1 + Math.max(0, s.pierce ?? 0);
    const hits: HitResult[] = [];
    let endT = worldD, hitWorld = !!wh;
    for (let i = 0; i < cands.length && i < stops; i++) {
      const c = cands[i];
      const p = new Vector3().copy(o).addScaledVector(d, c.t);
      const res = this.playerHit(c.e, s.weapon, s.power, s.kind, p, d, s.knock ?? 1, c.part, true, s.brk ?? s.power, s.finisher);
      if (res) hits.push(res);
      if (i === stops - 1) { endT = c.t; hitWorld = false; }
    }
    return { hits, end: new Vector3().copy(o).addScaledVector(d, endT), hitWorld };
  }

  fire(s: PlayerProjectileSpec): ProjectileState { return this.proj.firePlayer(s); }

  strike(enemyId: number, weapon: WeaponId, power: number, kind: DamageKind, dir?: Vector3): HitResult | null {
    const e = this.get(enemyId);
    if (!e || !e.hittable) return null;
    e.centre(v2);
    if (dir) v1.copy(dir);
    else { v1.copy(v2).sub(this.ctx.player.pos); v1.y = 0; if (v1.lengthSq() < 1e-6) v1.set(0, 0, 1); v1.normalize(); }
    return this.playerHit(e, weapon, power, kind, v2.clone(), v1, 0, null, false);
  }

  chain(fromEnemyId: number, weapon: WeaponId, power: number, maxJumps: number, jumpRange: number): HitResult[] {
    const first = this.get(fromEnemyId);
    const out: HitResult[] = [];
    if (!first || !first.hittable) return out;
    const w = this.ctx.world;
    const c0 = first.centre(new Vector3());
    if (w.inWater(c0.x, c0.y, c0.z)) {
      // lightning in water: everything wet nearby
      const R = jumpRange * 1.5;
      const wet: { e: Enemy; d: number; c: Vector3 }[] = [];
      for (const e of this.enemies) {
        if (!e.hittable) continue;
        const c = e.centre(new Vector3());
        const d = c.distanceTo(c0);
        if (d <= R && w.inWater(c.x, c.y, c.z)) wet.push({ e, d, c });
      }
      wet.sort((a, b) => a.d - b.d);
      for (const q of wet) {
        const dir = q.d > 1e-3 ? q.c.clone().sub(c0).normalize() : new Vector3(0, 1, 0);
        const r = this.playerHit(q.e, weapon, power, 'shock', q.c, dir, 0, null, false);
        if (r) out.push(r);
      }
      return out;
    }
    const seen = new Set<number>([first.id]);
    let cur = first, cp = c0;
    const r0 = this.playerHit(first, weapon, power, 'shock', c0, new Vector3(0, 1, 0), 0, null, false);
    if (r0) out.push(r0);
    for (let j = 0; j < maxJumps; j++) {
      let best: Enemy | null = null, bd = jumpRange, bc: Vector3 | null = null;
      for (const e of this.enemies) {
        if (!e.hittable || seen.has(e.id)) continue;
        const c = e.centre(new Vector3());
        const d = c.distanceTo(cp);
        if (d <= bd) { bd = d; best = e; bc = c; }
      }
      if (!best || !bc) break;
      seen.add(best.id);
      const r = this.playerHit(best, weapon, power, 'shock', bc, bc.clone().sub(cp).normalize(), 0, null, false);
      if (r) out.push(r);
      cur = best; cp = bc;
    }
    void cur;
    return out;
  }

  // ---------------------------------------------------------------- queries

  near(x: number, y: number, z: number, radius: number): EnemyState[] {
    const out: EnemyState[] = [];
    for (const e of this.enemies) if (e.hittable && e.volumeDist(x, y, z) <= radius) out.push(e);
    return out;
  }

  /** Nothing solid between a point and a foe's middle, its top (a low wall or a rail never hides a body), or either side. */
  private clear(o: Vector3, x: number, y: number, z: number, half: number): boolean {
    const w = this.ctx.world;
    if (w.lineOfSight(o, vTo.set(x, y, z))) return true;
    if (w.lineOfSight(vFrom.set(o.x, o.y + 0.7, o.z), vTo.set(x, y + half * 0.8 + 0.3, z))) return true;
    // round either side of a post, a lamp or a trunk: only something as wide as a body stops a blade
    const d = Math.hypot(x - o.x, z - o.z) || 1, sx = ((z - o.z) / d) * SIDESTEP, sz = (-(x - o.x) / d) * SIDESTEP;
    for (const k of [1, -1]) if (w.lineOfSight(o, vFrom.set(o.x + sx * k, o.y, o.z + sz * k)) && w.lineOfSight(vFrom, vTo.set(x + sx * k, y, z + sz * k))) return true;
    return false;
  }

  /** Can this foe's blow reach the hero, or does a wall stand between? */
  seesHero(e: Enemy): boolean {
    const P = this.ctx.player.pos;
    e.centre(v2);
    return this.clear(vEye.set(P.x, P.y + 1.1, P.z), v2.x, v2.y, v2.z, e.height * 0.5);
  }

  lockOn(origin: Vector3, dir: Vector3, range: number, coneCos: number, pick?: (e: EnemyState) => boolean): LockOn | null {
    const best = this.lock; let bs = Infinity;
    const c = vSpot;
    for (const e of this.enemies) {
      if (!e.hittable || (pick && !pick(e))) continue;
      // (Old Hunger is hurt by its parts: aim at those, never at the middle of the beast)
      const partsOnly = e.defId === 'oldHunger' && e.phase !== 1;
      for (let i = partsOnly ? 0 : -1; i < (partsOnly ? e.parts.length : 0); i++) {
        const p = i >= 0 ? e.parts[i] : null;
        if (p && !p.alive) continue;
        if (p) c.copy(p.pos); else e.centre(c);
        const r = p ? p.radius : e.radius, half = p ? p.radius : e.height * 0.5;
        const dx = c.x - origin.x, dz = c.z - origin.z, dh = Math.hypot(dx, dz), dy = Math.max(0, Math.abs(c.y - origin.y) - half);
        const d = Math.hypot(dh, dy);
        if (d > range + r) continue;
        const cos = dh > 1e-3 ? (dx * dir.x + dz * dir.z) / dh : 1;
        if (cos < coneCos && dh > r + 0.5) continue;
        const score = d * (1.6 - cos) + (e.boss ? -2 : 0);
        if (score >= bs || !this.clear(origin, c.x, c.y, c.z, half)) continue;
        bs = score;
        best.enemy = e; best.x = c.x; best.y = c.y; best.z = c.z; best.radius = r; best.half = half;
      }
    }
    return bs < Infinity ? { ...best } : null;
  }
  private readonly lock: LockOn = { enemy: null as unknown as EnemyState, x: 0, y: 0, z: 0, radius: 0, half: 0 };

  bestTarget(origin: Vector3, dir: Vector3, range: number, coneCos: number): EnemyState | null {
    let best: Enemy | null = null, bs = Infinity;
    for (const e of this.enemies) {
      if (!e.hittable) continue;
      e.centre(v1).sub(origin);
      const d = v1.length();
      if (d > range + e.radius) continue;
      const cos = d > 1e-3 ? v1.dot(dir) / d : 1;
      if (cos < coneCos && d > e.radius + 0.5) continue;
      const score = d * (1.6 - cos) + (e.boss ? -2 : 0);
      if (score < bs) { bs = score; best = e; }
    }
    return best;
  }

  rayEnemies(origin: Vector3, dir: Vector3, range: number, fat = 0): RayEnemyHit | null {
    let best: Enemy | null = null, bt = Infinity;
    const out = { part: null as EnemyPart | null };
    for (const e of this.enemies) {
      if (!e.hittable) continue;
      const t = this.rayEnemy(e, origin, dir, range, fat, out);
      if (t >= 0 && t < bt) { bt = t; best = e; }
    }
    if (!best) return null;
    return { enemy: best, dist: bt, point: new Vector3().copy(origin).addScaledVector(dir, bt) };
  }

  reel(enemyId: number): boolean {
    const e = this.get(enemyId);
    if (!e || !e.hittable || !e.light || e.boss || e.elite || e.script) return false;
    cancelAttack(this, e);
    if (!e.aggro) this.aggroOn(e, false);
    e.ai = 'special'; e.sp = 'reel'; e.spT = 0;
    e.from.copy(e.pos);
    return true;
  }

  // ---------------------------------------------------------------- spawning

  spawn(defId: EnemyId, x: number, y: number, z: number, opts: SpawnOpts = {}): EnemyState {
    if (!this.started) this.start();
    return this.spawnInternal(defId, x, y, z, { ...opts, echo: !!opts.tag?.startsWith('echo') });
  }

  spawnEcho(defId: EnemyId, x: number, y: number, z: number, opts: SpawnOpts = {}): EnemyState {
    if (!this.started) this.start();
    return this.spawnInternal(defId, x, y, z, { ...opts, tag: opts.tag ?? `echo:${defId}`, echo: true });
  }

  echoAwake(defId: EnemyId): boolean {
    if (!ECHO_IDS.includes(defId) || !this.ctx.quests?.flag?.(ECHO_FLAG)) return false;
    const p = this.ctx.progress as { firstKilled?(id: string): boolean };
    return p.firstKilled ? p.firstKilled(defId) : true;
  }

  /** ground a story fight has to itself (spawner.ts) */
  ground: { x: number; z: number; r: number } | null = null;
  keepClear(at: { x: number; z: number; r: number } | null): void { this.ground = at; }

  clearTag(tag: string): void {
    for (const e of this.enemies) if (e.tag === tag && !e.removed) this.despawn(e, 0);
  }

  setPeace(seconds: number): void {
    this.peace = Math.max(this.peace, seconds);
    for (const e of this.enemies) {
      if (!e.alive || e.script) continue;
      if (e.aggro) { toReturn(this, e); e.ai = 'idle'; e.invuln = false; }
    }
  }

  /** warnings still winding up: the event's own point, and when it is over */
  private readonly told: { id: number; pos: Vector3; until: number }[] = [];
  carryMarks(prefix: string, move: (p: Vector3) => void): void {
    const mine = (id: number): boolean => !!this.get(id)?.tag?.startsWith(prefix);
    for (const e of this.enemies) if (!e.removed && e.tag?.startsWith(prefix)) { move(e.tgt); for (let i = 0; i < e.npts; i++) move(e.pts[i]); }
    for (const t of this.told) if (mine(t.id)) move(t.pos);
    for (const p of this.proj.list) if (p.alive && !p.fromPlayer && mine(p.owner)) move(p.pos);
    for (const h of this.proj.hazards) if (mine(h.owner)) move(h.pos);
    for (const q of this.proj.rings) if (mine(q.owner)) move(q.pos);
  }

  carry(tag: string, dx: number, dy: number, dz: number): void {
    for (const e of this.enemies) {
      if (e.tag !== tag || e.removed) continue;
      e.pos.x += dx; e.pos.y += dy; e.pos.z += dz;
      e.home.x += dx; e.home.y += dy; e.home.z += dz;
      e.aim.x += dx; e.aim.y += dy; e.aim.z += dz;
      if (e.script) { e.script.ax += dx; e.script.ay += dy; e.script.az += dz; }
    }
  }
}

export function createCombat(ctx: SimContext): CombatApi & CombatExtras {
  return new Combat(ctx);
}

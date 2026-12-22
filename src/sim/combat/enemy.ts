// The live enemy record. Public fields implement EnemyState; the rest is internal AI scratch.

import { Vector3 } from 'three';
import type { Affix, AiState, AttackDef, EnemyPart, EnemyState } from '../api';
import type { BossEntry, EnemyId, Habitat, RosterEntry } from '../../data/roster';
import { bossById, rosterById } from '../../data/roster';
import { bossHp, enemyHp } from '../../data/balance';
import { DEFS } from './defs';
import type { EAtk, EnemyDef, HazardDef, SlotDef } from './types';
import { SPLIT_HP, SPLIT_SCALE } from './tricks';
import { AFFIX_NAME, MOLTEN_TRAIL, SIGNATURE, applyAffix, pickAffix } from './affix';

/** Boss behaviour plug-in (bosses.ts). */
export interface BossScript {
  /** arena centre and radius */
  ax: number;
  ay: number;
  az: number;
  readonly ar: number;
  /** the player must come this close to the centre to start the fight */
  readonly engageR: number;
  engaged: boolean;
  step(e: Enemy, dt: number): void;
  /** modify incoming damage; return the final amount (0 = immune) */
  onDamage?(e: Enemy, amount: number, part: EnemyPart | null, knock?: number): number;
  onActive?(e: Enemy, a: EAtk, dt: number, first: boolean): void;
  /** fill e.pts with telegraphed points for an attack; return the count (0 = default placement) */
  points?(e: Enemy, a: EAtk): number;
  /** kinematic movement during dashes for bodies that neither walk nor swim normally */
  moveFree?(e: Enemy, dt: number): void;
  onSummon?(e: Enemy, a: EAtk): void;
  onDeath?(e: Enemy): void;
  /** the break meter filled: drop whatever it was doing */
  onBreak?(e: Enemy): void;
  /** full reset after a wipe or leash; called by the shared boss loop */
  reset(e: Enemy): void;
}

export type Special =
  | '' | 'burrow' | 'dodge' | 'blink' | 'duck' | 'backoff' | 'taunt' | 'fade' | 'flop' | 'reel' | 'grounded' | 'phase' | 'tuck' | 'shut' | 'despawn' | 'dazed' | 'hopback' | 'rout' | 'perch' | 'lift';

let NEXT_ID = 1;

/** Health multipliers: generic elites (opts.elite) and the named lair elites. */
export const ELITE_HP = 2.6;
export const NAMED_ELITE_HP = 5;
/** (at 5 the fair bot had Old Pincer down in 8 s and Greatmaw in 11: named foes that end a quest should last a while) */
export const NAMED_HP: Partial<Record<EnemyId, number>> = { oldPincer: 15, mossKing: 25 };
/** a named elite whose fight is a boss's: an entrance, phases, a bar (bosses.ts Mother) */
export const FIGHTS_AS_BOSS: readonly EnemyId[] = ['hollowMother'];
/** Echoes are a little weaker than the real thing ("usually"). */
export const ECHO_HP = 0.8;

const echoName = (n: string) => 'Echo of ' + n.replace(/^The /, 'the ');

export class Enemy implements EnemyState {
  readonly id = NEXT_ID++;
  readonly defId: EnemyId;
  readonly roster: RosterEntry | BossEntry;
  readonly def: EnemyDef;
  readonly name: string;
  readonly level: number;
  readonly rare: boolean;
  readonly elite: boolean;
  readonly boss: boolean;
  affix: Affix | null = null;
  readonly scale: number;
  readonly radius: number;
  readonly height: number;
  readonly habitat: Habitat;
  readonly light: boolean;
  readonly nocturnal: boolean;
  readonly pos = new Vector3();
  readonly vel = new Vector3();
  yaw = 0;
  pitch = 0;
  hp: number;
  maxHp: number;
  alive = true;
  deadT = 0;
  ai: AiState = 'idle';
  aiT = 0;
  atk: AttackDef | null = null;
  atkT = 0;
  aggro = false;
  hitT = 1e6;
  readonly hitDir = new Vector3();
  phase = 0;
  parts: EnemyPart[] = [];
  vars: Record<string, number> = {};

  // ---- internal
  cur: EAtk | null = null;
  readonly home = new Vector3();
  /** desired velocity set by the AI each frame */
  readonly dv = new Vector3();
  /** attack origin (telegraph pos), locked aim */
  readonly aim = new Vector3();
  aimYaw = 0;
  aimPitch = 0;
  /** locked target point (leaps, dashes, lobs) */
  readonly tgt = new Vector3();
  /** leap start / reel start */
  readonly from = new Vector3();
  /** dash direction */
  readonly dashDir = new Vector3();
  /** telegraphed points for multi-circle attacks */
  readonly pts: Vector3[] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  npts = 0;
  /** arc partners for wisps (enemy ids, -1 = none) */
  arcA = -1;
  arcB = -1;
  readonly cds: number[];
  token = false;
  /** holds one of the attack slots (slots-logic.ts): only holders (and bosses) begin attacks */
  atkSlot = false;
  /** seconds since it last began an attack or took its slot (a holder that stops swinging yields) */
  slotIdle = 0;
  pulse = 0;
  atkHit = false;
  sp: Special = '';
  spT = 0;
  stagT = 0;
  senseT: number;
  thinkT = 0;
  stuckT = 0;
  habT = 0;
  hiddenT = 0;
  fleeT = 0;
  skitCd = 0;
  strafe = 1;
  strafeT = 0;
  spreadAng: number;
  leash: number;
  tag: string | null = null;
  slot: SlotDef | null = null;
  /** incoming damage multiplier (ducked, tucked) */
  dmgIn = 1;
  invuln = false;
  targetable = true;
  speedMul = 1;
  /** what speedMul returns to when a howl wears off (swift and frenzied elites run hotter) */
  baseSpeed = 1;
  /** cooldown multiplier on every attack (affixes) */
  cdMul = 1;
  /** a burning trail of its own (molten elites); the def's trail wins */
  trail: (HazardDef & { every: number }) | null = null;
  /** an affixed elite's signature move (affix.ts SIGNATURE), and the list it picks from: its kind's attacks and that */
  sig: EAtk | null = null;
  atkList: readonly EAtk[] = [];
  /** a walker never steps onto ground above this (a boss that keeps to its arena floor) */
  yMax = Infinity;
  buffT = 0;
  hitCount = 0;
  hitWin = 0;
  volley = 0;
  blinkCd = 2;
  trailT = 0;
  dustT = 1;
  howled = false;
  flag = false;
  deathSent = false;
  removed = false;
  script: BossScript | null = null;
  /** burning (charm burnOnHit): damage still to deal, seconds left, seconds to the next tick */
  burnLeft = 0;
  burnT = 0;
  burnTick = 0;
  /** the break meter: how full, seconds since a blow filled it, and seconds (of how many) the foe still hangs broken */
  brk = 0;
  brkAgo = 0;
  breakT = 0;
  breakDur = 1;
  /** length of the current 'alert' (notice) beat in seconds */
  noticeT = 0.45;
  /** seconds during which hits cannot stagger again (after a stagger ends) */
  stagImmune = 0;
  /** level-of-detail: true while far and calm (stepped every LOD_DT instead of every frame) */
  lod = false;
  /** sim time owed to a reduced-rate enemy */
  lodT = 0;
  /** a level-20 rematch version of a beaten boss or named elite (vars.echo = 1) */
  readonly echo: boolean;

  constructor(defId: EnemyId, level: number, rare: boolean, elite: boolean, echo = false, small = false) {
    const r = rosterById(defId);
    const b = bossById(defId);
    this.defId = defId;
    this.roster = (r ?? b)!;
    this.def = DEFS[defId];
    this.boss = !!b && (b.kind === 'boss' || FIGHTS_AS_BOSS.includes(defId));
    this.elite = !this.boss && (elite || (!!b && b.kind === 'elite'));
    this.rare = !this.boss && rare;
    this.echo = echo && !!b && !r;
    this.level = b && !r && !this.echo ? b.level : level;
    let name = r ? (this.rare ? r.rareName : r.name) : this.echo ? echoName(b!.name) : b!.name;
    // a generic elite carries an affix, worn on its name
    if (this.elite && !b) {
      applyAffix(this, pickAffix(this.id, this.roster.habitat));
      if (this.affix === 'molten') this.trail = MOLTEN_TRAIL;
      name = AFFIX_NAME[this.affix!] + ' ' + name;
    }
    this.name = name;
    this.scale = (this.boss ? 1 : this.elite ? (b ? 1 : 1.35) : this.rare ? 1.15 : 1) * (small ? SPLIT_SCALE : 1);
    this.radius = this.roster.radius * this.scale;
    this.height = this.roster.height * this.scale;
    this.habitat = this.roster.habitat;
    this.light = !!r && r.light && !this.elite && !this.boss;
    this.nocturnal = !!r && !!(r as RosterEntry).nocturnal;
    const hp = this.boss ? bossHp(this.level) * this.def.hpMul : enemyHp(this.level) * this.def.hpMul * (this.rare ? 2 : 1) * (this.elite ? (b ? NAMED_HP[defId] ?? NAMED_ELITE_HP : ELITE_HP) : 1);
    this.maxHp = this.hp = Math.max(1, Math.round(hp * (this.echo ? ECHO_HP : 1) * (small ? SPLIT_HP : 1)));
    if (small) this.vars.small = 1;
    if (this.echo) this.vars.echo = 1;
    this.cds = this.def.attacks.map(() => 0);
    this.atkList = this.def.attacks;
    this.armAffix();
    this.leash = this.def.leash;
    this.senseT = (this.id % 7) * 0.04;
    this.spreadAng = ((this.id * 2.399) % (Math.PI * 2)) - Math.PI;
    this.strafe = this.id % 2 ? 1 : -1;
  }

  /** Give an affixed body its signature move (again, if the affix was changed after spawning). */
  armAffix(): void {
    if (!this.affix) { this.sig = null; this.atkList = this.def.attacks; return; }
    const n = this.def.attacks.length;
    this.sig = { ...SIGNATURE[this.affix], idx: n } as EAtk;
    this.cds.length = n + 1; this.cds[n] = 0;
    this.atkList = [...this.def.attacks, this.sig];
  }

  /** body centre for targeting */
  centre(out: Vector3): Vector3 {
    if (this.grounded) return out.set(this.pos.x, this.pos.y + this.height * 0.5, this.pos.z);
    return out.copy(this.pos);
  }

  /** walks on a heightfield (land/deep); otherwise swims or flies with pos = body centre */
  get grounded(): boolean { return this.habitat === 'land' || this.habitat === 'deep'; }
  get swimmer(): boolean { return this.habitat === 'water'; }
  get flyer(): boolean { return this.habitat === 'air' || this.habitat === 'deepair'; }

  /** distance from a point to this enemy's hit volume (negative inside) */
  volumeDist(x: number, y: number, z: number): number {
    if (this.grounded) {
      const y0 = this.pos.y, y1 = this.pos.y + this.height;
      const cy = y < y0 ? y0 : y > y1 ? y1 : y;
      return Math.hypot(x - this.pos.x, y - cy, z - this.pos.z) - this.radius;
    }
    return Math.hypot(x - this.pos.x, y - this.pos.y, z - this.pos.z) - this.radius;
  }

  get hittable(): boolean { return this.alive && this.targetable && !this.removed; }
}

export function resetEnemyIds(): void { NEXT_ID = 1; }

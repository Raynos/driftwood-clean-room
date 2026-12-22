// Internal combat types: tuning records and the shared core every combat module codes against.

import type { AttackDef, DamageKind, ProjectileKind } from '../api';
import type { EnemyId, Habitat } from '../../data/roster';

/** What an attack does when its active window opens. */
export type Fx =
  | 'strike'  // shape test against the player (pulses > 1 = combo hits spread over the active window)
  | 'dash'    // body moves along the locked aim during active; contact damage once
  | 'leap'    // jumps to the locked target point during active; circle hit on landing
  | 'proj'    // fires projectile(s)
  | 'ring'    // expanding ground shockwave from r0 to r1 over the active window (jump it)
  | 'pull'    // lure: pulls the player toward the body during active, then chains `next`
  | 'buff'    // howl: speeds nearby kin
  | 'hazard'  // places lingering hazards at the telegraphed points
  | 'zap'     // instant line hit, plus arcs to nearby kin of the same type
  | 'summon'  // boss: calls adds (handled by the boss script)
  | 'custom'; // boss: handled by the boss script's onActive

export type HazardKind = 'burn' | 'acid' | 'ink' | 'spout';

export interface HazardDef {
  hk: HazardKind;
  kind: DamageKind;
  r: number;
  life: number;
  /** damage multiplier per tick (on the owner's base damage) */
  dmg: number;
  tick: number;
  /** 3D sphere test (ink clouds under water) instead of a ground disc */
  sphere?: boolean;
  /** roaming hazards seek the player at this speed */
  seek?: number;
}

export interface ProjDef {
  kind: ProjectileKind;
  /** straight-line speed; ignored when `lob` is set */
  speed: number;
  radius: number;
  range: number;
  /** lob: flight time in seconds to land on the telegraphed point (uses gravity) */
  lob?: number;
  gravity?: number;
  /** homing turn rate (rad/s) toward the player */
  homing?: number;
  /** lifetime cap in seconds */
  life?: number;
  /** seconds after landing before it bursts (bombs) */
  fuse?: number;
  /** burst radius on impact */
  blast?: number;
  /** leaves this hazard where it lands */
  hazard?: HazardDef;
  /** roots the player on hit (webs) */
  root?: number;
}

export interface EAtk extends AttackDef {
  /** index into the owner's cooldown array (assigned by defs.ts) */
  idx: number;
  fx: Fx;
  /** damage multiplier on the owner's base damage, per pulse / projectile */
  dmg: number;
  /** cooldown in seconds, starting at windup */
  cd: number;
  minRange?: number;
  pulses?: number;
  knock?: number;
  /** telegraph and aim follow the body during windup */
  follow?: boolean;
  /** turn rate (rad/s) of the aim while winding up */
  track?: number;
  /** seconds before the end of windup when tracking stops (default 0.3) */
  lockLast?: number;
  /** the shape is centred on the player's position (locked at windup start) */
  atTarget?: boolean;
  /** number of telegraphed points / projectiles */
  count?: number;
  /** scatter radius (m) for atTarget points, fan angle (rad) for projectiles */
  spread?: number;
  /** projectiles go out radially (puffer spines) */
  radial?: boolean;
  speed?: number;
  proj?: ProjDef;
  hazard?: HazardDef;
  root?: number;
  pull?: number;
  /** attack started immediately after this one recovers (lure -> bite) */
  next?: string;
  /** behind: only with the hero at its back; ashore: only with the hero out of the water (a fish's breach) */
  when?: 'behind' | 'any' | 'ashore' | 'ward' | 'frenzy';
  /** cone faces away from the aim (tail whip) */
  back?: boolean;
  weight?: number;
  /** immediate circle hit of this radius at the origin (ring slam centre, spine burst core) */
  inner?: number;
  innerDmg?: number;
  /** does not need an attack token */
  free?: boolean;
  /** never picked by the generic chooser (burrow erupt, boss summons) */
  auto?: boolean;
  /** dash: drop embers every n seconds */
  embers?: number;
  /** flyer dash: stays grounded and vulnerable this long after a miss */
  groundedOnMiss?: number;
  /** grounded dash (a beast's charge): running into a wall or a drop stuns it this long */
  wallStun?: number;
  /** a boss's over-commit: its long recovery leaves it open and soft (breaks.ts) */
  open?: boolean;
  /** leap: a fish leaving the water at a hero ashore; it flops where it lands, then hops back */
  breach?: boolean;
  /** unflinching: once committed, only knock >= poise * this interrupts it (default COMMIT_POISE). A foe's
   *  signature move that the light string and its finisher can't swing through: roll it, or break it with
   *  the anchor's uppercut */
  unflinching?: number;
}

export type Style = 'melee' | 'orbit' | 'kite' | 'rooted' | 'drift' | 'flyer' | 'ambush' | 'boss';

export interface EnemyDef {
  id: EnemyId;
  hpMul: number;
  dmgMul: number;
  walk: number;
  run: number;
  /** yaw turn rate, rad/s */
  turn: number;
  accel: number;
  aggro: number;
  leash: number;
  style: Style;
  /** orbit / hover radius around the player */
  orbitR: number;
  kite: [number, number];
  /** flyers: altitude band above ground or water */
  alt: [number, number];
  /** flyers: out of a fight it sits on its home spot, wings folded, and lifts off with a tell when it aggroes */
  perch?: boolean;
  /** knock (m/s) needed to stagger; Infinity = never */
  poise: number;
  staggerT: number;
  wander: number;
  pack: [number, number];
  attacks: EAtk[];
  // ---- behaviour flags
  skittish?: number;
  fleeAfter?: number;
  /** retreat to home instead of away from the player */
  retreatHome?: boolean;
  backoff?: number;
  /** incoming damage multiplier for hits from the front (claws, shields) */
  guard?: number;
  dodge?: number;
  blink?: number;
  burrow?: boolean;
  trail?: HazardDef & { every: number };
  dust?: number;
  duck?: number;
  howl?: boolean;
  formation?: boolean;
  flank?: boolean;
  camo?: boolean;
  lure?: boolean;
  hop?: boolean;
  arcs?: boolean;
}

/** One natural spawn slot (deterministic). */
export interface SlotDef {
  index: number;
  defId: EnemyId;
  x: number;
  y: number;
  z: number;
  place: string;
  band: [number, number];
  camp: number;
  kind: 'normal' | 'elite' | 'boss';
  habitat: Habitat;
  nocturnal: boolean;
  /** seconds before a killed slot may respawn: [min, max] */
  respawn: [number, number];
  /** lair that only exists for the boss's echo (after the ending) */
  echoOnly?: boolean;
}

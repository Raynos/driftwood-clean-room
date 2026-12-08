// One trick per kind beyond chase-and-hit:
//   crab     goes over on its back under a heavy (belly up, x1.5 damage taken)
//   blob     splits into two droplets when it dies; droplets left alive MERGE_T run back together
//   flyer    a dive is a telegraphed line; a heavy blow as it dives knocks it out of the air (grounded, x1.5)
//   beast    charges in a straight line; running into a wall or off a drop stuns it (dazed, x1.5)
//   plant    roots the hero in a ring that closes where they stand: roll out before it does
//   fish     leaps out of the water at a hero ashore, flops where it lands, then hops back
//   jelly    pulses (shock) and drifts; humanoids guard, dodge, flurry and throw bombs (batted home)
// And the riposte a perfect dodge arms. Pure rules; index.ts / ai.ts / attacks.ts apply them.

import type { Enemy } from './enemy';

/** knock a blow needs to flip a crab (heavies and finishers; the light string only staggers) */
export const FLIP_KNOCK = 6;
/** seconds on its back */
export const FLIP_T = 1.8;
/** damage taken while flipped */
export const FLIP_TAKEN = 1.5;
/** droplets: size and health against the blob they came from */
export const SPLIT_SCALE = 0.62;
export const SPLIT_HP = 0.35;
/** a bomb batted home: power of the burst on its thrower (sheet attack multiples) and its knock (staggers most) */
export const BAT_BACK_POWER = 3;
export const BAT_BACK_KNOCK = 8;
/** seconds a perfect dodge keeps the riposte armed, and its extra multiplier on a crit */
export const RIPOSTE_T = 1.6;
export const RIPOSTE_MULT = 1.25;

type Body = Pick<Enemy, 'roster' | 'boss' | 'script' | 'vars' | 'grounded'>;

export function flips(e: Body, knock: number): boolean {
  return e.roster.archetype === 'crab' && !e.boss && !e.script && e.grounded && knock >= FLIP_KNOCK;
}

export function splits(e: Pick<Enemy, 'roster' | 'boss' | 'elite' | 'rare' | 'vars'>): boolean {
  return e.roster.archetype === 'blob' && !e.boss && !e.elite && !e.rare && !e.vars.small && !e.vars.merged;
}

/** droplets alive this long run back together into one blob (kill them fast) */
export const MERGE_T = 3.5;
/** how close two droplets must be to merge (m), and the health share the merged blob comes back with */
export const MERGE_R = 1.4;
export const MERGE_HP = 0.6;

/** a flyer hit while it dives drops out of the air: seconds on the ground, and damage taken there */
export const SWAT_T = 2.4;
export const GROUNDED_TAKEN = 1.5;

/** knock a blow needs to swat a diving flyer down (a heavy, the third swing, a roll strike: a light tap won't) */
export const SWAT_KNOCK = 6;

export function swats(e: Pick<Enemy, 'flyer' | 'boss' | 'script' | 'ai' | 'cur'>, knock: number): boolean {
  return e.flyer && !e.boss && !e.script && e.ai === 'attack' && e.cur?.fx === 'dash' && knock >= SWAT_KNOCK;
}

/** a charge into a wall: damage taken while dazed */
export const DAZED_TAKEN = 1.5;
/** a fish ashore flops this long before it hops back to the water */
export const BREACH_FLOP = 2.2;
export const HOP_BACK_T = 0.6;

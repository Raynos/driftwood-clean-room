// One trick per kind beyond chase-and-hit, where the kind had none: crabs go over on their backs when hit
// hard (belly up, x1.5 damage taken), blobs split into two droplets when they die, a bomb caught by a swing
// flies home (index.ts batBack). And the riposte a perfect
// dodge arms. Pure rules; index.ts applies them.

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
  return e.roster.archetype === 'blob' && !e.boss && !e.elite && !e.rare && !e.vars.small;
}

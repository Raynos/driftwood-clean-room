// Every swing the hero has, as data: the one timing table that the game (src/game/combat/fighter.ts), the test bot
// (src/sim/combat/fairbot.ts) and the animation clips read. Times are sim seconds from the press.
//
//   press --windup--> contact --active--> --recover--> done
//          free: the feet may walk again      chain: a queued press starts the next move
//
// A clip for a move keys its contact pose at `windup`, its follow-through over `active`, and must read well when it is
// cut at `windup + active + chain` (the next press) or at `windup + active + cancel` (the stick). From `free` on the
// legs belong to the run: only the upper body plays the clip. On contact both bodies hold still for the freeze
// (game/combat/feel.ts STOP), so the contact pose is the one everybody sees: make it the strongest.
// Pure data: no three.js, no game imports.

import type { DamageKind, SfxName } from '../sim/api';
import type { MeleeId } from './items';

/** the pose the renderer plays (render/models/humanoid.ts AttackName) */
export type MoveAnim = 'slash1' | 'slash2' | 'slash3' | 'slam' | 'sweep' | 'thrust' | 'cast' | 'spin' | 'uppercut';

export interface Move {
  /** unique name, for clips and events ('driftSword.1', 'anchor.heavy' ...) */
  id: string;
  anim: MoveAnim;
  windup: number; active: number; recover: number;
  /** seconds after the active window that a queued press may start the next move */
  chain: number;
  /** seconds after the active window that the stick may walk out of the rest */
  cancel: number;
  /** seconds from the press that the feet are planted */
  free: number;
  range: number; arc: number;
  power: number; kind: DamageKind; knock: number;
  /** what it adds to the foe's break meter (sim/combat/breaks.ts) */
  brk: number;
  /** forward step taken into the hit */
  lunge: number;
  sfx: SfxName;
  /** camera shake as it lands */
  shake: number;
  /** a strong blow: the long freeze (120 ms, a light's is 60), bigger sparks, a harder recoil */
  heavy: boolean;
  /** ground slam: hits a circle this wide, centred `range` * 0.55 ahead */
  aoe?: number;
  /** seconds from the press that nothing can hurt the hero */
  grace?: number;
}

type Opt = Partial<Pick<Move, 'chain' | 'cancel' | 'free' | 'aoe' | 'heavy' | 'grace'>>;
export function mv(id: string, anim: MoveAnim, windup: number, active: number, recover: number, range: number, arc: number, power: number, kind: DamageKind, knock: number, brk: number, lunge: number, sfx: SfxName, shake: number, o: Opt = {}): Move {
  return {
    id, anim, windup, active, recover, range, arc, power, kind, knock, brk, lunge, sfx, shake,
    chain: o.chain ?? recover * 0.3, cancel: o.cancel ?? recover * 0.4, free: o.free ?? windup + 0.05,
    heavy: o.heavy ?? false, aoe: o.aoe, grace: o.grace,
  };
}
const H = { heavy: true } as const;

/** The light string. The last blow of each is the string's finisher: heavy. */
export const COMBO: Record<MeleeId, readonly Move[]> = {
  driftSword: [
    mv('driftSword.1', 'slash1', 0.07, 0.1, 0.28, 2.9, 2.5, 1.0, 'slash', 3, 1, 1.3, 'swing_light', 0.12),
    mv('driftSword.2', 'slash2', 0.07, 0.1, 0.28, 2.9, 2.5, 1.1, 'slash', 3, 1, 1.3, 'swing_light', 0.12),
    mv('driftSword.3', 'slash3', 0.13, 0.12, 0.42, 3.2, 2.9, 1.75, 'slash', 8, 2.5, 2.3, 'swing_heavy', 0.3, H),
  ],
  anchor: [
    mv('anchor.1', 'sweep', 0.22, 0.14, 0.44, 3.5, 3.4, 2.0, 'blunt', 7, 2.4, 1.2, 'swing_anchor', 0.3, H),
    mv('anchor.2', 'slam', 0.3, 0.12, 0.52, 3.2, 6.3, 2.8, 'blunt', 9, 4, 1.6, 'swing_anchor', 0.6, { ...H, aoe: 3.6 }),
  ],
  trident: [
    mv('trident.1', 'thrust', 0.06, 0.09, 0.2, 4.0, 0.9, 0.85, 'pierce', 3, 0.8, 1.8, 'thrust', 0.1),
    mv('trident.2', 'thrust', 0.06, 0.09, 0.2, 4.0, 0.9, 0.9, 'pierce', 3, 0.8, 1.6, 'thrust', 0.1),
    mv('trident.3', 'sweep', 0.13, 0.12, 0.34, 3.6, 3.1, 1.45, 'slash', 6, 1.8, 1.2, 'swing_heavy', 0.25, H),
  ],
};

/** Each weapon's heavy does a different job (src/game/combat/kit.ts WEAPON_FEEL): the sword spins (a crowd round
 *  you), the anchor uppercuts (one foe, launched), the trident skewers (a long lunge through a line). */
export const HEAVY: Record<MeleeId, Move> = {
  driftSword: mv('driftSword.heavy', 'spin', 0.2, 0.18, 0.4, 3.3, 6.3, 2.1, 'slash', 8, 3.5, 0.6, 'swing_heavy', 0.35, H),
  anchor: mv('anchor.heavy', 'uppercut', 0.28, 0.14, 0.5, 3.3, 2.4, 2.6, 'blunt', 12, 6, 1.4, 'swing_anchor', 0.45, H),
  trident: mv('trident.heavy', 'thrust', 0.16, 0.14, 0.36, 5.6, 0.75, 1.9, 'pierce', 8, 3, 3.4, 'thrust', 0.3, H),
};

/** A light attack pressed during a roll, or just after it: a lunging blow that closes the gap and lands like a
 *  finisher (knock enough to flip a crab or crack a ward). */
export const ROLL_STRIKE: Record<MeleeId, Move> = {
  driftSword: mv('driftSword.roll', 'slash3', 0.06, 0.12, 0.34, 3.2, 2.6, 1.5, 'slash', 7, 2.5, 3.2, 'swing_heavy', 0.28, H),
  anchor: mv('anchor.roll', 'uppercut', 0.12, 0.14, 0.44, 3.3, 2.4, 2.1, 'blunt', 9, 4, 2.8, 'swing_anchor', 0.4, H),
  trident: mv('trident.roll', 'thrust', 0.05, 0.12, 0.3, 4.4, 1.0, 1.4, 'pierce', 7, 2.2, 3.8, 'thrust', 0.25, H),
};

/** Attack pressed after a perfect dodge: out of the roll at once, across the gap (up to COUNTER.reach m) and into the
 *  foe that missed. Always a crit (the riposte), and a big bite of its break meter. */
export const COUNTER_MOVE: Record<MeleeId, Move> = {
  driftSword: mv('driftSword.counter', 'slash3', 0.1, 0.12, 0.36, 3.4, 2.6, 2.2, 'slash', 9, 9, 7, 'swing_heavy', 0.4, { ...H, grace: 0.4 }),
  anchor: mv('anchor.counter', 'uppercut', 0.14, 0.14, 0.44, 3.6, 2.4, 2.9, 'blunt', 12, 11, 7, 'swing_anchor', 0.55, { ...H, grace: 0.45 }),
  trident: mv('trident.counter', 'thrust', 0.09, 0.12, 0.32, 4.8, 1.0, 2.0, 'pierce', 8, 8, 7, 'thrust', 0.4, { ...H, grace: 0.38 }),
};

/** Swap pressed with a foe in reach: the new weapon comes out swinging. Keyed by the weapon that comes out. */
export const SWAP_STRIKE: Record<MeleeId, Move> = {
  driftSword: mv('driftSword.swap', 'spin', 0.1, 0.18, 0.34, 3.4, 6.3, 1.7, 'slash', 8, 6, 2.6, 'swing_heavy', 0.35, H),
  anchor: mv('anchor.swap', 'slam', 0.2, 0.12, 0.44, 3.2, 6.3, 2.4, 'blunt', 9, 8, 2.4, 'swing_anchor', 0.55, { ...H, aoe: 3.4 }),
  trident: mv('trident.swap', 'thrust', 0.09, 0.14, 0.32, 5.4, 0.9, 1.6, 'pierce', 8, 5, 4.2, 'thrust', 0.3, H),
};

/** Attack pressed beside a broken foe: the end of the exchange. Nothing can touch the hero while it plays. */
export const FINISHER: Record<MeleeId, Move> = {
  driftSword: mv('driftSword.finisher', 'slash3', 0.34, 0.14, 0.5, 4.2, 3.0, 7, 'slash', 12, 0, 4, 'swing_heavy', 0.8, { ...H, free: 0.6, grace: 0.8 }),
  anchor: mv('anchor.finisher', 'slam', 0.42, 0.14, 0.56, 3.4, 6.3, 8, 'blunt', 14, 0, 4, 'swing_anchor', 0.95, { ...H, aoe: 4.4, free: 0.7, grace: 0.9 }),
  trident: mv('trident.finisher', 'thrust', 0.3, 0.14, 0.5, 5.6, 1.2, 6.5, 'pierce', 12, 0, 5, 'thrust', 0.75, { ...H, free: 0.55, grace: 0.75 }),
};

/** the swing part of each weapon skill (the wave, the bolt and the drop are the fighter's) */
export const SKILL_MOVE = {
  whirl: mv('skill.whirl', 'spin', 0.12, 0.3, 0.35, 3.6, 6.3, 1.5, 'slash', 9, 3, 2.2, 'swing_heavy', 0.4, H),
  wave: mv('skill.wave', 'sweep', 0.2, 0.1, 0.4, 3.2, 3.0, 1.2, 'slash', 6, 1.5, 0.4, 'swing_heavy', 0.35, H),
  storm: mv('skill.storm', 'cast', 0.3, 0.12, 0.4, 4.2, 0.9, 1.0, 'pierce', 4, 1, 0.2, 'thrust', 0.4, H),
  drop: mv('skill.drop', 'slam', 0, 0.1, 0.5, 0, 6.3, 4.2, 'blunt', 12, 7, 0, 'swing_anchor', 0.85, { ...H, aoe: 5.6 }),
} as const;

/** How a move drives the pose: wound up at POSE_WOUND of the wind-up, then the strike (phase 1) starts, and is
 *  CONTACT of its way through when the blow lands and both bodies freeze: a flat cut meets the foe in the middle of
 *  its arc, a thrust near its end, and an overhead is down. */
export const POSE_WOUND = 0.5;
export const CONTACT: Record<MoveAnim, number> = { slash1: 0.48, slash2: 0.48, slash3: 0.8, slam: 0.97, sweep: 0.48, thrust: 0.85, cast: 0.8, spin: 0.4, uppercut: 0.6 };

/** seconds after a roll ends in which a light press becomes the roll strike */
export const ROLL_STRIKE_WINDOW = 0.3;
/** seconds a pressed attack waits for its moment (the wait stands still through a roll and through a freeze) */
export const PRESS_BUFFER = 0.32;
/** share of a swing's step taken when nothing is in reach */
export const LUNGE_NO_TARGET = 0.3;
/** hold the attack button this long, mid-string, and the next blow is the heavy */
export const HOLD_HEAVY = 0.34;
/** the string starts over when nothing follows for this long */
export const COMBO_REST = 0.45;
/** the counter: real seconds after a perfect dodge that a press is one, and how far off the foe may be */
export const COUNTER = { window: 1.1, reach: 9 } as const;
/** the swap strike: how near a foe must be for a swap to swing, and the wait between two */
export const SWAP = { reach: 6, cd: 4 } as const;
/** how near a broken foe an attack press becomes the finisher (from its hide) */
export const FINISH_REACH = 4.5;

/**
 * Each melee weapon's rhythm: what playing it well builds. `max` steps, each lost `keep` s after the last one.
 *   sword    flow: every string finished on a foe makes the next faster
 *   anchor   momentum: every blow landed makes the next heavier and quicker to swing; being hit drops it all
 *   trident  reach: a blow from the end of the shaft (`tip` m off or more) bites deeper; hits charge the Stormcall
 */
export const RHYTHM = {
  driftSword: { name: 'Flow', max: 3, keep: 5, speed: 0.07, power: 0, brk: 0.15 },
  anchor: { name: 'Momentum', max: 3, keep: 4, speed: 0.08, power: 0.12, brk: 0.1 },
  trident: { name: 'Reach', max: 6, keep: Infinity, speed: 0, power: 0, brk: 0, tip: 2.4, tipPower: 1.25 },
} as const;

// Every swing the hero has, as data: the one timing table that the game (src/game/combat/fighter.ts), the test bot
// (src/sim/combat/fairbot.ts) and the animation clips read. Times are sim seconds from the press.
//
//   press --windup--> contact --active--> --recover--> done
//          free: the feet may walk again      chain: a queued press starts the next move
//
// A clip for a move keys its contact pose at `windup`, its follow-through over `active`, and must read well when it is
// cut at `windup + active + chain` (the next press) or at `windup + active + cancel` (the stick).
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
  /** forward step taken into the hit */
  lunge: number;
  sfx: SfxName;
  /** camera shake, and seconds both bodies freeze when it lands */
  shake: number; freeze: number;
  /** a strong blow: finisher-sized freeze, sparks and shake */
  heavy: boolean;
  /** ground slam: hits a circle this wide, centred `range` * 0.55 ahead */
  aoe?: number;
}

type Opt = Partial<Pick<Move, 'chain' | 'cancel' | 'free' | 'aoe' | 'heavy'>>;
export function mv(id: string, anim: MoveAnim, windup: number, active: number, recover: number, range: number, arc: number, power: number, kind: DamageKind, knock: number, lunge: number, sfx: SfxName, shake: number, freeze: number, o: Opt = {}): Move {
  return {
    id, anim, windup, active, recover, range, arc, power, kind, knock, lunge, sfx, shake, freeze,
    chain: o.chain ?? recover * 0.3, cancel: o.cancel ?? recover * 0.55, free: o.free ?? windup + active + 0.08,
    heavy: o.heavy ?? freeze > 0.07, aoe: o.aoe,
  };
}

export const COMBO: Record<MeleeId, readonly Move[]> = {
  driftSword: [
    mv('driftSword.1', 'slash1', 0.08, 0.1, 0.3, 2.9, 2.5, 1.0, 'slash', 3, 1.3, 'swing_light', 0.12, 0.04),
    mv('driftSword.2', 'slash2', 0.08, 0.1, 0.3, 2.9, 2.5, 1.1, 'slash', 3, 1.3, 'swing_light', 0.12, 0.04),
    mv('driftSword.3', 'slash3', 0.14, 0.12, 0.42, 3.2, 2.9, 1.75, 'slash', 8, 2.3, 'swing_heavy', 0.3, 0.085),
  ],
  anchor: [
    mv('anchor.1', 'sweep', 0.24, 0.14, 0.44, 3.5, 3.4, 2.0, 'blunt', 7, 1.2, 'swing_anchor', 0.3, 0.08),
    mv('anchor.2', 'slam', 0.32, 0.12, 0.52, 3.2, 6.3, 2.8, 'blunt', 9, 1.6, 'swing_anchor', 0.6, 0.12, { aoe: 3.6 }),
  ],
  trident: [
    mv('trident.1', 'thrust', 0.07, 0.09, 0.22, 4.0, 0.9, 0.85, 'pierce', 3, 1.8, 'thrust', 0.1, 0.035),
    mv('trident.2', 'thrust', 0.07, 0.09, 0.22, 4.0, 0.9, 0.9, 'pierce', 3, 1.6, 'thrust', 0.1, 0.035),
    mv('trident.3', 'sweep', 0.13, 0.12, 0.36, 3.6, 3.1, 1.45, 'slash', 6, 1.2, 'swing_heavy', 0.25, 0.07),
  ],
};

/** Each weapon's heavy does a different job (src/game/combat/kit.ts WEAPON_FEEL): the sword spins (a crowd round
 *  you), the anchor uppercuts (one foe, launched), the trident skewers (a long lunge through a line). */
export const HEAVY: Record<MeleeId, Move> = {
  driftSword: mv('driftSword.heavy', 'spin', 0.2, 0.18, 0.4, 3.3, 6.3, 2.1, 'slash', 8, 0.6, 'swing_heavy', 0.35, 0.09),
  anchor: mv('anchor.heavy', 'uppercut', 0.28, 0.14, 0.5, 3.3, 2.4, 2.6, 'blunt', 12, 1.4, 'swing_anchor', 0.45, 0.11),
  trident: mv('trident.heavy', 'thrust', 0.16, 0.14, 0.36, 5.6, 0.75, 1.9, 'pierce', 8, 3.4, 'thrust', 0.3, 0.09),
};

/** A light attack pressed out of a roll: a lunging blow that closes the gap and lands like a finisher
 *  (knock enough to flip a crab or crack a ward). */
export const ROLL_STRIKE: Record<MeleeId, Move> = {
  driftSword: mv('driftSword.roll', 'slash3', 0.06, 0.12, 0.34, 3.2, 2.6, 1.5, 'slash', 7, 3.2, 'swing_heavy', 0.28, 0.08),
  anchor: mv('anchor.roll', 'uppercut', 0.12, 0.14, 0.44, 3.3, 2.4, 2.1, 'blunt', 9, 2.8, 'swing_anchor', 0.4, 0.1),
  trident: mv('trident.roll', 'thrust', 0.05, 0.12, 0.3, 4.4, 1.0, 1.4, 'pierce', 7, 3.8, 'thrust', 0.25, 0.075),
};

/** the swing part of each weapon skill (the wave, the bolt and the drop are the fighter's) */
export const SKILL_MOVE = {
  whirl: mv('skill.whirl', 'spin', 0.12, 0.3, 0.35, 3.6, 6.3, 1.5, 'slash', 9, 2.2, 'swing_heavy', 0.4, 0.09),
  wave: mv('skill.wave', 'sweep', 0.2, 0.1, 0.4, 3.2, 3.0, 1.2, 'slash', 6, 0.4, 'swing_heavy', 0.35, 0.08),
  storm: mv('skill.storm', 'cast', 0.3, 0.12, 0.4, 4.2, 0.9, 1.0, 'pierce', 4, 0.2, 'thrust', 0.4, 0.08),
  drop: mv('skill.drop', 'slam', 0, 0.1, 0.5, 0, 6.3, 4.2, 'blunt', 12, 0, 'swing_anchor', 0.85, 0.14, { aoe: 5.6 }),
} as const;

/** seconds after a roll ends in which a light press becomes the roll strike */
export const ROLL_STRIKE_WINDOW = 0.3;
/** seconds a pressed attack waits for its moment */
export const PRESS_BUFFER = 0.32;
/** share of a swing's step taken when nothing is in reach */
export const LUNGE_NO_TARGET = 0.3;
/** hold the attack button this long, mid-string, and the next blow is the heavy */
export const HOLD_HEAVY = 0.34;
/** the string starts over when nothing follows for this long */
export const COMBO_REST = 0.45;

// The guns' rhythms as data (rules: src/game/combat/gunplay.ts; melee's are data/moves.ts RHYTHM). Seconds, metres,
// and powers in the units of a shot's `power`.

import type { RangedId } from './items';

/** Flintlock. The timed reload: a press `from`..`to` of the way through it loads at once, and that pair is hot. */
export const FLINT = { clip: 2, reload: 1.05, from: 0.42, to: 0.72, brk: 1.4, hotPower: 1.35, hotBrk: 3 } as const;
/** Harpoon. The reel strike: how long after the hook a press may be one, how near, and the stab itself. */
export const REEL = { keep: 1.8, reach: 3.4, range: 4.6, arc: 1.6, power: 2.6, brk: 5, knock: 9, cd: 0.45 } as const;
/** Blunderbuss. Seconds to load, less `perFoe` for each foe past the first in the blast, up to `most` of them. */
export const BLUNDER = { load: 1.25, perFoe: 0.25, most: 2, brk: 0.7 } as const;
/** a gun fired at a broken foe: the power of that one shot */
export const GUN_FINISHER: Record<RangedId, number> = { harpoon: 6, flintlock: 5.5, blunderbuss: 7 };

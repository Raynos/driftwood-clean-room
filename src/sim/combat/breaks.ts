// The break meter: blows fill it, a full one breaks the foe. A broken foe hangs open for a few seconds, takes more
// from everything, and one attack pressed beside it is the finisher (data/moves.ts FINISHER). Counters and swap
// strikes fill it fastest, so good play ends fights.
//
// Published for the views (Enemy.vars): brk 0..1 the meter; broken 1..0 the share of the break still to run;
// open 1 while a boss has over-committed (bosses.ts); finished 1 once the finisher has landed.

/** a full meter, in the units of Move.brk (a light blow is 1) */
export const BREAK_MAX = { boss: 150, elite: 22, foe: 9 } as const;
/** seconds a broken foe hangs open, and the damage it takes meanwhile */
export const BREAK_T = { boss: 3.6, elite: 3, foe: 2.4 } as const;
export const BROKEN_TAKEN = 1.3;
/** after the finisher the foe stays down this long (s) */
export const FINISHED_T = 0.9;
/** the meter waits this long (s) after a blow, then drains this share of itself a second */
export const BREAK_HOLD = 6;
export const BREAK_DRAIN = 0.06;
/** a boss's over-commit: once a phase a blow it cannot take back leaves it open this long (s), and soft */
export const OVERCOMMIT_T = 2.5;
export const OVERCOMMIT_TAKEN = 1.3;
/** seconds into a phase before it may come, and the longer wind-up that marks it */
export const OVERCOMMIT_AFTER = 9;
export const OVERCOMMIT_WINDUP = 1.2;

export type BreakKind = 'boss' | 'elite' | 'foe';
export interface Breakable { boss: boolean; elite: boolean; def: { hpMul: number } }
export const breakKind = (e: Breakable): BreakKind => (e.boss ? 'boss' : e.elite ? 'elite' : 'foe');
/** sturdier kinds take more to break */
export const breakMax = (e: Breakable): number => BREAK_MAX[breakKind(e)] * (e.boss ? 1 : Math.max(0.7, Math.min(1.8, e.def.hpMul)));

/** The meter after `dt` seconds, `since` seconds after the last blow. */
export function drain(brk: number, since: number, dt: number): number {
  return since < BREAK_HOLD ? brk : Math.max(0, brk - BREAK_DRAIN * dt);
}

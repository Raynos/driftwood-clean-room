// When the world stops. A shipped single-player game stops its world under every full-screen
// panel and every conversation: no foe swings, no arrow flies, no clock (tide, day, timers)
// moves while the player reads. Review P5/M7: only the menu paused, so heroes died mid-talk and
// with the bag open. Pure, so the rule is pinned by tests (tests/pause-logic.test.ts).

export interface PauseState {
  /** the open full-screen panel, if any: bag, journal, map, shop, board, menu */
  panel: string | null;
  /** a sign or bottle note is open */
  note: boolean;
  /** a conversation is on screen */
  talking: boolean;
  /** the hero is down (the death card shows; the world plays on behind it) */
  dead?: boolean;
}

/** True when the simulation (combat, AI, projectiles, tide and day clocks, quest timers) holds still. */
export function worldPaused(s: PauseState): boolean {
  return s.panel !== null || s.note || s.talking;
}

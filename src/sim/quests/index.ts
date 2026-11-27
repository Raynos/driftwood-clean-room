// Quests, NPCs, dialog, interactables, bounties, happenings and collectibles.
// Engine: engine.ts (+ happenings.ts). Content: ./content/*. Contract: ../api.ts (QuestApi).

import type { SimContext } from '../api';
import { QuestSystem } from './engine';

export type { RaceRing, WhaleState } from './happenings';
export { QuestSystem } from './engine';

/**
 * Create the quest system. Only stores ctx and subscribes to ctx.bus here; everything that
 * needs ctx.world (positions) is built lazily on the first step (or first query).
 *
 * The returned object implements QuestApi plus a few optional extras for the renderer:
 * raceRings(), nextRing(), whale(), startHappening(), stopHappening(), titles(), questState().
 */
export function createQuests(ctx: SimContext): QuestSystem {
  return new QuestSystem(ctx);
}

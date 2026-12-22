// The first level is won in the first fight, and the first hour's levels keep step with its quests (halfway review M2:
// "level 2 a second after waking, 6 before the fourth minute").
import { describe, expect, it } from 'vitest';
import { killXp, questXp, xpToNext } from '../src/data/balance';
import { discoverXp, placeById } from '../src/sim/quests/content/world';
import { MAIN_QUESTS } from '../src/sim/quests/content/main';
import { ENCOUNTERS } from '../src/sim/quests/encounters';
import { XP_MULT } from '../src/sim/progress/tables';

const levelAt = (xp: number): number => { let l = 1; while (xp >= xpToNext(l)) xp -= xpToNext(l++); return l; };
const found = (...ids: string[]): number => ids.reduce((a, id) => a + discoverXp(placeById(id)!), 0);

describe('the first levels', () => {
  it('waking gives none; the four scuttlers of quest 1 give the first', () => {
    const woke = found('camp', 'driftwood');
    expect(levelAt(woke)).toBe(1);
    expect(levelAt(woke + 3 * killXp(1))).toBe(1);
    expect(levelAt(woke + 4 * killXp(1))).toBe(2);
  });
  it('the straight road is level 3 or 4 at the lighthouse, 6 only once Fitch has been seen, and 6 at Rustjaw', () => {
    const nest = ENCOUNTERS.find((e) => e.id === 'nest')!;
    const isle = 4 * killXp(1) + questXp(1) + (2 + XP_MULT.rare) * killXp(2) + XP_MULT.elite * killXp(nest.level) + questXp(2);
    expect(levelAt(isle)).toBeGreaterThanOrEqual(3);
    const door = isle + found('sands', 'lighthouse');
    expect(levelAt(door)).toBeLessThanOrEqual(4);
    const raid = door + 5 * killXp(5);
    expect(levelAt(raid)).toBeLessThanOrEqual(5);
    // (tools/bots/duel.ts rustjaw: a 0.6 player wins 22 of 24 first tries at 6, and 8 of 24 at 5)
    expect(levelAt(raid + MAIN_QUESTS.find((q) => q.id === 'mq03_lighthouse')!.rewards.xp! + found('wreck'))).toBe(6);
  });
});

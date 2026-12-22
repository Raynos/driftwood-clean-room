// Lane C's two touches on the quest engine: a turn-in speaks in their own voice, and a place whose
// middle is a bank is marked where its work is.
import { describe, expect, it } from 'vitest';
import { harness } from '../src/sim/quests/testkit';
import { GameWorld } from '../src/world/world';

const world = new GameWorld();

describe('Keeper Fitch', () => {
  it("answers through the door in his own words, not Nana's", () => {
    const h = harness(world);
    h.q.deserialize({ quests: { mq01_ashore: { s: 'done', step: 1, c: [] }, mq02_boat: { s: 'done', step: 0, c: [] }, mq03_lighthouse: { s: 'active', step: 2, c: [1] } }, flags: ['intro_done', 'boat_ready'] });
    const v = h.q.talk('fitch')!;
    const text = v.text;
    expect(text).not.toMatch(/one with the lighthouse/);
    expect(text).toMatch(/pirate/);
  });
});

describe('the first waypoint', () => {
  it('points at the crab meadow at the top of the stair, not the bank in the middle of the isle', () => {
    const h = harness(world);
    h.q.deserialize({ quests: { mq01_ashore: { s: 'active', step: 1, c: [0] } }, flags: ['intro_done'] });
    const m = h.q.tracked()!.marker!;
    expect(Math.hypot(m.x + 80, m.z - 83)).toBeLessThan(0.1);
    expect(m.y).toBeGreaterThan(12);
  });
});

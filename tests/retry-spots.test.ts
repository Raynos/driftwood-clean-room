// Lose to one of the story's far-off bosses and you wake beside the rematch, on solid ground, outside the boss's reach.
import { beforeAll, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { getTerrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';
import { Env } from '../src/world/env';
import { browserSolids } from './world-solids';
import { RETRY, SAFE_SPOTS } from '../src/sim/quests/content/world';
import { MAIN_QUESTS } from '../src/sim/quests/content/main';
import { harness } from '../src/sim/quests/testkit';

const T = getTerrain();
let w: GameWorld;
beforeAll(async () => { w = new GameWorld(new Env(), T); const { physics } = await browserSolids(T); physics.update(1 / 60); w.solids = physics; }, 240_000);
const LAIR: Record<string, { x: number; z: number; aggro: number; fell: [number, number, number] }> = {
  mq10_maelstrom: { x: 140, z: -145, aggro: 14, fell: [140, -120, -145] },
  mq11_ember: { x: 213, z: 5, aggro: 11, fell: [213, 219, 5] },
  mq12_palace: { x: 165, z: 165, aggro: 18, fell: [165, -238, 165] },
};

describe('the way back to a story boss', () => {
  for (const r of RETRY) it(`${r.quest}: solid ground, out of reach, near by`, () => {
    const L = LAIR[r.quest], d = Math.hypot(r.at.x - L.x, r.at.z - L.z);
    expect(Math.abs(w.groundAt(r.at.x, r.at.z, r.at.y + 1) - r.at.y)).toBeLessThan(0.6);
    // the step really is to beat that boss
    expect(MAIN_QUESTS.find((q) => q.id === r.quest)!.steps[r.step].objectives[0].kind).toBe('kill');
    expect(d).toBeGreaterThan(L.aggro + 4);
    expect(d).toBeLessThan(90);
  });

  it('only for the step in hand, and only for a fall near the boss', () => {
    for (const r of RETRY) {
      const h = harness(w), i = MAIN_QUESTS.findIndex((q) => q.id === r.quest), quests: Record<string, unknown> = {};
      for (const q of MAIN_QUESTS.slice(0, i)) quests[q.id] = { s: 'done', step: q.steps.length - 1, c: [] };
      quests[r.quest] = { s: 'active', step: r.step, c: [] };
      h.q.deserialize({ v: 1, quests, flags: [], used: [], kills: [], discovered: [], respawn: 'port' });
      const at = (p: [number, number, number]) => { h.player.pos.copy(new Vector3(...p)); return h.q.respawnPoint(); };
      expect(at(LAIR[r.quest].fell), r.quest).toEqual(r.at);
      expect(at([-70, 2.4, 103]), `${r.quest} far away`).toEqual({ ...SAFE_SPOTS.port! });
      quests[r.quest] = { s: 'done', step: r.step, c: [] };
      h.q.deserialize({ v: 1, quests, flags: [], used: [], kills: [], discovered: [], respawn: 'port' });
      expect(at(LAIR[r.quest].fell), `${r.quest} done`).toEqual({ ...SAFE_SPOTS.port! });
    }
  });
});

// The toys and the happenings in the world as it is built, solids and all: nothing stands in a riser's column, and
// what a happening brings stands apart on open ground, never on a roof or in a wall (at Last Light the ghosts stood on
// the beacon, 13 m up, and nobody could win).
import { beforeAll, describe, expect, it } from 'vitest';
import { RISERS } from '../src/game/traversal';
import { HAPPENINGS } from '../src/sim/quests/content/happenings';
import { harness } from '../src/sim/quests/testkit';
import { CEIL } from '../src/world/layout';
import { getTerrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';
import { browserSolids } from './world-solids';

const T = getTerrain();
let world: GameWorld;
beforeAll(async () => { const { physics } = await browserSolids(T); world = new GameWorld(); world.solids = physics; }, 120000);

it('every riser column is open from over a head at its foot to its top', () => {
  for (const r of RISERS) for (let y = r.floorY + 4; y < r.topY; y += 0.5) expect(world.solids!.overlapSphere!(r.x, y, r.z, 0.42), `${r.id} at y ${y.toFixed(1)}`).toBe(false);
});

it('nothing to pick up lies so near a riser that reaching for it means a ride', () => {
  const near = (x: number, z: number) => RISERS.some((r) => Math.hypot(x - r.x, z - r.z) < r.r + 2.5);
  expect(harness(world).q.interactables.filter((i) => i.pos.y < CEIL && near(i.pos.x, i.pos.z)).map((i) => i.id)).toEqual([]);
});

describe('what a happening brings', () => {
  for (const d of HAPPENINGS) for (const s of d.sites) {
    if (!s.at || !d.perWave) continue;
    it(`${d.id} at ${s.name}`, () => {
      const [x, z, kind] = s.at!, land = (a: number, b: number) => (kind === 'deep' ? T.lowerAt(a, b) : T.upperAt(a, b));
      const h = harness(world, { level: s.band[0] });
      h.ctx.world.env.dayPhase = 0.95;
      h.player.pos.set(x, land(x, z), z); h.q.step(0.1);
      expect(h.q.startHappening(d.id, s.id)).toBe(true);
      const wave = h.combat.spawned;
      expect(wave.length).toBe(d.perWave);
      const air = d.type === 'swarm' ? 7 : 0;
      for (const [i, e] of wave.entries()) {
        expect(Math.abs(e.y - air - land(e.x, e.z)), `${e.defId} ${i} on the ground, not a roof`).toBeLessThan(1.1);
        expect(world.solids!.overlapSphere!(e.x, e.y + 1, e.z, 0.45), `${e.defId} ${i} in a solid`).toBe(false);
        for (const o of wave.slice(0, i)) expect(Math.hypot(o.x - e.x, o.z - e.z), `${e.defId} ${i} apart`).toBeGreaterThan(2);
      }
    });
  }
});

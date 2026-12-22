// The toys and the happenings in the world as it is built, solids and all: nothing stands in a riser's column, and
// what a happening brings stands apart on open ground, never on a roof or in a wall (at Last Light the ghosts stood on
// the beacon, 13 m up, and nobody could win).
import { Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Physics } from '../src/game/physics';
import { emptyIntent, PlayerController } from '../src/game/player';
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

// the walls people aim at: a haul to a spot just under a lip used to end hanging there, and he fell the whole way back
it.each([
  ['the lighthouse rock', -117, -115, 4], ['Skull Rock', 95, -66.53, 3], ['a Port roof', -6, -224, 4], ['the Shoals', -66, -46, 1], ['the camp cliff', -80, 66, 0],
])('a harpoon haul up %s ends standing on top', (_name, x, z, k) => {
  const ph = world.solids as unknown as Physics, yaw = k * Math.PI / 4, y = ph.groundAt(x, z, T.upperAt(x, z) + 1)!;
  let aim: Vector3 | null = null;
  for (let e = 0.2; e < 1.3; e += 0.03) { const h = ph.raycast(x, y + 1.6, z, Math.sin(yaw) * Math.cos(e), Math.sin(e), Math.cos(yaw) * Math.cos(e), 46); if (h && h.dist > 6) aim = new Vector3(h.x, h.y, h.z); }
  const h0 = harness(world), p = new PlayerController({ world, physics: ph, bus: h0.ctx.bus, progress: h0.ctx.progress }), run = (n: number) => { for (let i = 0; i < n * 60; i++) { ph.update(1 / 60); p.step(1 / 60, emptyIntent()); }; };
  p.teleport(x, y + 0.05, z, yaw); run(0.2);
  p.grappleTo(aim!, 30, true); run(5);
  expect(p.mode).toBe('ground');
  expect(p.pos.y).toBeGreaterThan(aim!.y - 0.5);
});

it('a storm comes up where a boat can sail to it', () => {
  const h = harness(world, { level: 20 });
  for (const [x, z] of [[60, 150], [-20, 60], [0, -170], [-110, 160], [110, 40], [-170, 60]]) for (let k = 0; k < 6; k++) {
    h.player.pos.set(x, 0.5, z);
    expect(h.q.startHappening('storm_front')).toBe(true);
    const s = h.q.happening!, d = Math.hypot(s.x - x, s.z - z);
    expect(d, `${x},${z}`).toBeGreaterThan(100);
    for (let t = 30; t < d; t += 5) expect(T.upperAt(x + (s.x - x) * t / d, z + (s.z - z) * t / d), `land on the way from ${x},${z}`).toBeLessThan(-4);
  }
});

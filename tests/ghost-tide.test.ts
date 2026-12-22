// The Ghost Tide can be seen and hit at any state of the sea (halfway review #21): the drowned walk on the water.
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import type { Enemy } from '../src/sim/combat/enemy';
import { calmWorld, makeSim } from '../src/sim/combat/testkit';
import { ENCOUNTERS } from '../src/sim/quests/encounters';
import { snap } from '../src/sim/quests/positions';

const G = ENCOUNTERS.find((e) => e.id === 'ghosts')!;

describe('the ghosts on the Strand', () => {
  for (const [name, phase] of [['high', 0], ['half', 0.25], ['low', 0.5]] as const) it(`all nine places they come from are over the water and in reach at ${name} tide`, () => {
    const s = makeSim();
    calmWorld(s.world);
    s.world.env.tidePhase = phase; s.world.env.dayPhase = 0.9;
    s.combat.naturalSpawns = false;
    const at = snap(s.world, G.spot!, new Vector3());
    s.player.pos.copy(at);
    const all: Enemy[] = [];
    for (let i = 0; i < 9; i++) {
      const a = G.from!.a + (i / 8 - 0.5) * (G.from!.wide + 2), x = at.x + Math.sin(a) * G.ring, z = at.z + Math.cos(a) * G.ring;
      all.push(s.combat.spawn('lostSailor', x, s.world.groundAt(x, z, at.y + 2) + 0.2, z, { level: 6, aggro: true, leash: 40 }) as Enemy);
    }
    for (let t = 0; t < 12; t += 1 / 30) {
      s.combat.step(1 / 30);
      for (const e of all) {
        expect(e.ai, 'never hidden').not.toBe('hidden');
        expect(s.world.sea.level - e.pos.y, 'never under').toBeLessThan(0.5);
      }
    }
    // and they come to the beach to be fought (two or three at a time: the rest hang back)
    expect(all.filter((e) => Math.hypot(e.pos.x - at.x, e.pos.z - at.z) < 5).length).toBeGreaterThanOrEqual(2);
  });
});

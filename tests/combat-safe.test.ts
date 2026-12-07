// Settlements are safe (review W1, M3, P5): no wild foe notices, chases into or harasses a hero in town.
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { GameWorld } from '../src/world/world';
import { PLACES } from '../src/world/layout';
import { calmWorld, makeSim, type Sim } from '../src/sim/combat/testkit';
import { pushOutOfSafe, SAFE_EDGE, SAFE_ZONES, safeZoneAt } from '../src/sim/combat/safe';
import type { EnemyId } from '../src/data/roster';

const world = new GameWorld();
const CAMP = PLACES.find((p) => p.id === 'camp')!;

function sim(level = 3): Sim {
  const s = makeSim({ level, world });
  calmWorld(s.world);
  s.combat.naturalSpawns = false;
  return s;
}
/** a dry ground point at angle `a`, `d` metres from camp's centre */
function ring(a: number, d: number): Vector3 {
  const x = CAMP.x + Math.sin(a) * d, z = CAMP.z + Math.cos(a) * d;
  return new Vector3(x, world.groundAt(x, z, 50), z);
}
/** a direction from camp where both the town edge and 20 m beyond are dry land */
function dryBearing(): number {
  for (let a = 0; a < Math.PI * 2; a += 0.2) {
    let ok = true;
    for (let d = 4; d <= CAMP.r + 20; d += 2) { const p = ring(a, d); if (!(p.y > 1.2) || world.sea.inWater(p.x, p.y + 0.5, p.z)) { ok = false; break; } }
    if (ok) return a;
  }
  throw new Error('no dry bearing from camp');
}

describe('safe zones (pure)', () => {
  it('lists every safe place on its own layer', () => {
    expect(SAFE_ZONES.map((z) => z.id).sort()).toEqual(['camp', 'lanternroot', 'port', 'stiltwick']);
    expect(safeZoneAt(CAMP.x, 2, CAMP.z)?.id).toBe('camp');
    // Lanternroot hangs under the camp's island: the same x, z far below is the deep town
    expect(safeZoneAt(CAMP.x, -150, CAMP.z)?.id).toBe('lanternroot');
    expect(safeZoneAt(CAMP.x + CAMP.r + 1, 2, CAMP.z)).toBeNull();
    expect(safeZoneAt(CAMP.x + CAMP.r + 1, 2, CAMP.z, 2)?.id).toBe('camp');
  });
  it('pushes a point out past the edge', () => {
    const p = { x: CAMP.x + 1, y: 2, z: CAMP.z };
    expect(pushOutOfSafe(p, 4)).toBe(true);
    expect(Math.hypot(p.x - CAMP.x, p.z - CAMP.z)).toBeCloseTo(CAMP.r + 4, 1);
    expect(pushOutOfSafe(p, 4)).toBe(false);
  });
});

describe('wild foes leave a hero in town alone', () => {
  const a = dryBearing();

  it('a foe just outside the edge never notices a hero inside', () => {
    const s = sim();
    const e = s.combat.spawn('sandCrab', ...ring(a, CAMP.r + 5).toArray() as [number, number, number], {});
    const hero = ring(a, CAMP.r - 1.5);
    s.player.pos.copy(hero);
    s.step(6);
    expect(s.events('enemy:aggro').length).toBe(0);
    expect(e.aggro).toBe(false);
    // step out of town: it notices
    s.player.pos.copy(ring(a, CAMP.r + 6.5));
    s.step(2);
    expect(s.events('enemy:aggro').length).toBe(1);
  });

  for (const id of ['sandCrab', 'biscuitGull'] as EnemyId[]) {
    it(`a chasing ${id} gives up at the edge and never comes in`, () => {
      const s = sim();
      const e = s.combat.spawn(id, ...ring(a, CAMP.r + 14).toArray() as [number, number, number], { aggro: true });
      s.player.pos.copy(ring(a, CAMP.r + 10));
      s.step(1.5);
      expect(e.aggro).toBe(true);
      // run into camp; the foe follows to the edge and turns back
      const taken0 = s.player.taken.length;
      let deepest = Infinity;
      s.step(10, 1 / 60, () => {
        s.player.pos.copy(ring(a, Math.max(2, CAMP.r - 3)));
        deepest = Math.min(deepest, Math.hypot(e.pos.x - CAMP.x, e.pos.z - CAMP.z));
      });
      expect(e.aggro).toBe(false);
      expect(deepest).toBeGreaterThan(CAMP.r);
      expect(s.player.taken.length - taken0).toBeLessThanOrEqual(0);
    });
  }

  it('a foe that reaches the edge chasing a hero who walks the boundary drops the chase', () => {
    const s = sim();
    const e = s.combat.spawn('sandCrab', ...ring(a, CAMP.r + 1).toArray() as [number, number, number], { aggro: true });
    s.player.pos.copy(ring(a, CAMP.r + 8));
    s.step(0.6);
    expect(e.aggro).toBe(false); // it stood inside the edge band: it goes home
    expect(SAFE_EDGE).toBeGreaterThan(0);
  });

  it('bosses and tagged (set-piece, happening) foes keep their own rules', () => {
    const s = sim();
    const e = s.combat.spawn('sandCrab', ...ring(a, CAMP.r + 4).toArray() as [number, number, number], { aggro: true, tag: 'happening:test' });
    s.player.pos.copy(ring(a, CAMP.r - 2));
    s.step(2);
    expect(e.aggro).toBe(true);
  });
});

describe('safe zones follow placeAt', () => {
  it('a wild place cut into a town stays wild (Cutthroat Point inside Port Barnacle\'s disc)', () => {
    for (let x = -240; x <= 240; x += 6) for (let z = -240; z <= 240; z += 6) {
      const y = Math.max(2, world.terrain.upperAt(x, z) + 0.5);
      const pl = world.placeAt(x, y, z);
      if (!pl || world.layerAt(x, y, z) === 'sea') continue;
      expect(safeZoneAt(x, y, z) !== null, `${x},${z} in ${pl.id}`).toBe(!!pl.safe);
    }
  });
});

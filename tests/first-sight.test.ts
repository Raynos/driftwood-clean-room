// The first sight of the Dry Deep is always the wide one (halfway review #1, #2).
import { beforeAll, describe, expect, it } from 'vitest';
import { firstSight, viewFrom } from '../src/game/shots/firstSight';
import { FIRST_SIGHT } from '../src/sim/quests/content/world';
import { CEIL } from '../src/world/layout';
import { getTerrain, inTrenchMassif } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';
import { Env } from '../src/world/env';
import { browserSolids } from './world-solids';

const T = getTerrain(), LUMEN = { x: -78, z: 92 };
let w: GameWorld;
beforeAll(async () => { w = new GameWorld(new Env(), T); const { physics } = await browserSolids(T); physics.update(1 / 60); w.solids = physics; }, 120_000);
const floor = (x: number, z: number) => w.groundAt(x, z, T.lowerAt(x, z) + 3) + 0.05;

describe('the first sight of the Dry Deep', () => {
  for (const [x, z] of FIRST_SIGHT) it(`has a wide view from (${x}, ${z}), under open sea`, () => {
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, px = x + Math.sin(a) * 8, pz = z + Math.cos(a) * 8; expect(T.upperAt(px, pz)).toBe(-Infinity); expect(inTrenchMassif(px, pz)).toBe(false); }
    expect(T.lowerAt(x, z)).toBeLessThan(CEIL - 90);
    const [wide, near] = viewFrom(w, x, floor(x, z), z, Math.atan2(LUMEN.x - x, LUMEN.z - z));
    expect(wide).toBeGreaterThan(75); expect(near).toBeGreaterThan(8);
  });
  it('is never taken from inside the Throne\'s water or up against it: it moves to a wide place', () => {
    for (const [x, z] of [[7, -2], [0, 0], [12.5, -8], [14, 2]]) {
      const s = firstSight(w, { x, y: floor(x, z), z }, LUMEN);
      const [wide, near] = viewFrom(w, s.x, s.y, s.z, s.yaw);
      expect(wide, `${x}, ${z}`).toBeGreaterThan(75); expect(near).toBeGreaterThan(8);
    }
  });
  it('from anywhere a swimmer can come down, the lens has the view', () => {
    let stayed = 0, n = 0;
    for (let x = -220; x <= 220; x += 22) for (let z = -220; z <= 220; z += 22) {
      if (T.upperAt(x, z) > -Infinity || inTrenchMassif(x, z) || T.lowerAt(x, z) > CEIL - 20) continue;
      const s = firstSight(w, { x, y: floor(x, z), z }, LUMEN), [wide, near] = viewFrom(w, s.x, s.y, s.z, s.yaw);
      expect(wide).toBeGreaterThanOrEqual(75); expect(near).toBeGreaterThanOrEqual(8);
      n++; if (!s.moved) stayed++;
    }
    expect(n).toBeGreaterThan(60);
    expect(stayed).toBeGreaterThan(5);
  });
});

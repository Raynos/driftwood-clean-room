// The land V3 added (docs/V3-MASTER-PLAN.md 5.9) is worth walking on: each new piece has a landmark that more than one
// way leads to, and every way is walked here by the game's own body among the browser's solids, no jump, no dash.
// Also: the roots under it keep off the Dry Deep's places, and a boat still has her way round it.
import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics, type Physics } from '../src/game/physics';
import { emptyIntent, PlayerController } from '../src/game/player';
import { EventBus } from '../src/sim/bus';
import type { SimContext } from '../src/sim/api';
import { createProgress } from '../src/sim/progress';
import { Env } from '../src/world/env';
import { harness } from '../src/sim/quests/testkit';
import { CEIL, isleIndex, onIsle, TIDE_HIGH, TIDE_LOW, type IsleId } from '../src/world/layout';
import { getTerrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';
import { browserSolids } from './world-solids';

const DT = 1 / 60, T = getTerrain();
let physics: Physics;
beforeAll(async () => { await initPhysics(); physics = (await browserSolids(T)).physics; }, 120000);

/** the islands V3 made bigger */
const GROWN: IsleId[] = ['driftwood', 'lighthouse', 'shoals'];
/** (Mossback, Port and Stiltwick keep their outline: only their insides are new) */

interface Way { name: string; isle: IsleId; low?: boolean; pts: [number, number][]; /** the feet at the end stand at least this high */ up?: number; /** and this is in reach there */ find?: string }
/** the stair round the Old Fig, from one count of half turns to another, and off onto the deck */
const WIND = (from: number, to: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let k = from; k <= to + 0.01; k += 0.125) out.push([-1 + Math.sin(k * Math.PI) * 3.5, 231 + Math.cos(k * Math.PI) * 3.5]);
  return [...out, [-4.7, 232.6], [-5.5, 233.2]];
};
/** from the net loft's south edge to the foot of the winding ramp, up it and into the nest */
const LOFT: [number, number][] = [[-222.2, -26], [-222.6, -31.4], [-221, -31]];
for (let a = -Math.PI / 2; a <= 5.95; a += Math.PI / 8) LOFT.push([-218.6 + Math.sin(a) * 2.4, -29.5 + Math.cos(a) * 2.4]);
LOFT.push([-218.4, -27]);
/** every new place, and the ways to it (chart coordinates) */
const NEW: Record<string, Way[]> = {
  'the nest on its stack (Driftwood)': [
    { name: 'over the saddle and the arch', isle: 'driftwood', pts: [[-79.5, 75], [-76.5, 62], [-73.5, 53.5], [-70, 41], [-68.8, 38], [-63.4, 24.2], [-62.8, 21.6]], up: 12, find: 'chest_nest' },
    { name: 'up the stair from the lagoon', isle: 'driftwood', pts: [[-57, 74], [-58.5, 66], [-61, 54], [-68.5, 48.5], [-70, 41], [-68.8, 38], [-63.4, 24.2], [-62.8, 21.6]], up: 12, find: 'chest_nest' },
    { name: 'across the lagoon floor at low tide', isle: 'driftwood', low: true, pts: [[-40, 72], [-47, 66], [-55, 68], [-58.5, 66], [-61, 54], [-68.5, 48.5]], up: 12 },
  ],
  'the root plate of the Great Driftwood (Driftwood)': [
    { name: 'along the arm and up the trunk', isle: 'driftwood', pts: [[-53, 81], [-46, 81.5], [-42.3, 80.4], [-39.8, 72.6], [-38.2, 67.6], [-37, 62.4]], up: 4 },
    { name: 'under it, along the sand', isle: 'driftwood', pts: [[-45, 79.5], [-41.4, 74], [-40.6, 66], [-38.4, 59.4]] },
  ],
  'the Strand and its ribs (Lighthouse)': [
    { name: 'from the south beach', isle: 'lighthouse', low: true, pts: [[-128, -88], [-138, -84], [-147, -88], [-152, -101], [-166, -102.3]] },
    { name: 'down the stair from the headland', isle: 'lighthouse', pts: [[-125.5, -108.5], [-142.5, -101.5], [-147.5, -112], [-152, -105], [-158, -101.6]] },
  ],
  'the floor of the old light (Lighthouse)': [
    { name: 'along the wrack ledge from the Strand', isle: 'lighthouse', pts: [[-151, -112], [-147.5, -122], [-146, -134], [-138.5, -152], [-131, -161], [-131, -165.5], [-131, -169], [-129, -169.1], [-128.3, -171.6], [-129.5, -173.4], [-131.5, -173.7], [-133.3, -172.5], [-133.6, -170.6], [-133, -169.3]], up: 9, find: 'chest_oldlight' },
    { name: 'round the east shore at low tide', isle: 'lighthouse', low: true, pts: [[-122, -87], [-109, -94], [-106.5, -108], [-106, -125], [-109.5, -143], [-118, -154], [-128, -160], [-131, -165.5], [-131, -169]], up: 5 },
    { name: 'from a boat, off the jetty', isle: 'lighthouse', pts: [[-116.5, -165.5], [-125, -165.5], [-130, -165], [-131, -169]], up: 5 },
  ],
  'the palm of the Hand (Shoals)': [
    { name: 'up the arm from the bared sand', isle: 'shoals', low: true, pts: [[-64, -26], [-60, -31.6], [-60.6, -33.4], [-64, -40.5], [-67.6, -48.4], [-69, -51.5]], up: 6.5, find: 'chest_hand' },
    { name: 'up the leaning slab from the islet', isle: 'shoals', pts: [[-72, -44], [-79, -46], [-81.2, -49.7], [-76, -51.1], [-71.8, -52.1], [-69.5, -51.5]], up: 6.5, find: 'chest_hand' },
  ],
  'the crown of the Old Fig (Mossback)': [
    { name: 'up the jungle road from the south gate, and round the trunk', isle: 'mossback', pts: [[-8, 249], [0, 249], [-0.4, 244], [-1, 237], ...WIND(0, 3.5)], up: 24.5, find: 'chest_fig' },
    { name: 'over the root from the ruins, onto the stair', isle: 'mossback', pts: [[-3.6, 202], [-3.7, 206.5], [-3.6, 212.6], [-1.4, 217], [-1.2, 221.5], [-1, 226.7], ...WIND(1, 3.5)], up: 24.5, find: 'chest_fig' },
    { name: 'up the ledge of the west peak, and over the rope bridge', isle: 'mossback', pts: [[-3.6, 200], [-6.6, 202.6], [-7.8, 207.5], [-9, 212.4], [-8, 219.4], [-9.6, 223.6], [-11.8, 227], [-10.6, 228.3], [-7, 231.5], [-5.6, 233]], up: 24.5, find: 'chest_fig' },
  ],
  'the boathouse in the Careenage (Port)': [
    { name: 'from the plaza, down Tarpot Lane and its stair', isle: 'port', pts: [[-9, -221.6], [-14.5, -222.4], [-20.5, -221.2], [-27, -219], [-30.4, -214.6], [-30.4, -209.4], [-30.4, -199.2], [-35, -194.4], [-38, -197], [-39.8, -200]], find: 'chest_keel' },
    { name: 'along the beach from the quay', isle: 'port', pts: [[-8, -194], [-13, -193.2], [-14.8, -191.3], [-17.2, -192.6], [-21, -195], [-27.6, -193.6], [-34.4, -194.4], [-38, -197], [-39.8, -200]], find: 'chest_keel' },
    { name: 'from a boat, off the jetty', isle: 'port', pts: [[-33.2, -182.4], [-33.2, -191], [-34.4, -194.4], [-38, -197], [-39.8, -200]], find: 'chest_keel' },
  ],
  'the mole light (Port)': [
    { name: 'out along the mole', isle: 'port', pts: [[-26, -194.8], [-22.4, -193], [-21.6, -188.6], [-21.4, -181], [-23.4, -175.4], [-28, -172.8]], up: 2.2 },
    { name: 'from the quay, by the beach', isle: 'port', pts: [[-8, -194], [-13, -193.2], [-14.8, -191.3], [-17.2, -192.6], [-21, -195], [-22.4, -193], [-21.6, -188.6], [-21.4, -181], [-23.4, -175.4]], up: 2.2 },
  ],
  "the crow's nest over the net loft (Stiltwick)": [
    { name: 'up the ramp from the village', isle: 'stiltwick', pts: [[-223, -10], [-222, -15], [-222, -25], ...LOFT], up: 12.5, find: 'chest_loft' },
    { name: 'from a boat, at the low landing', isle: 'stiltwick', pts: [[-227.4, -43], [-227.4, -37.6], [-227.4, -32.3], [-223, -32.3], ...LOFT.slice(1)], up: 12.5, find: 'chest_loft' },
    { name: 'round the ring from the east huts', isle: 'stiltwick', pts: [[-209.2, -18.4], [-209.4, -25.4], [-212.4, -26.6], [-216, -26.6], ...LOFT], up: 12.5 },
  ],
  'the ring walk (Stiltwick)': [
    { name: 'west about: loft, west huts, market', isle: 'stiltwick', pts: [[-222, -25.4], [-228.6, -26.6], [-235.6, -26.6], [-240.6, -25.8], [-243, -19.6], [-243.1, -14.4], [-242.4, -4.3], [-242.4, 2.3], [-239.5, 11.8], [-239.2, 17.8], [-228, 22.6], [-224, 21.6]], up: 5 },
    { name: 'the market, off the south shore', isle: 'stiltwick', pts: [[-224, 4], [-224, 8], [-224, 19], [-224, 21.4]], up: 5 },
    { name: 'the market to the south hut', isle: 'stiltwick', pts: [[-224, 21.4], [-220.4, 22], [-214.2, 18.6]], up: 5 },
  ],
  'the Gull Table (Shoals)': [
    { name: 'its steps, from the southern sand', isle: 'shoals', low: true, pts: [[-66, -26], [-72, -33], [-73, -37.9], [-80, -38], [-86.5, -38]], up: 4, find: 'bottle_06' },
    { name: 'its steps, down from the islet', isle: 'shoals', low: true, pts: [[-72, -46], [-72, -40], [-73, -37.9], [-80, -38], [-86.5, -38]], up: 4, find: 'bottle_06' },
  ],
};

function walk(w: Way): string | null {
  const env = new Env(); env.tidePhase = w.low ? 0.5 : 0; env.dayPhase = 0.3;
  const world = new GameWorld(env, T); world.solids = physics;
  const bus = new EventBus(), ctx = { bus, world, combat: { inCombat: false, setPeace() {} }, rand: Math.random } as unknown as SimContext;
  const progress = createProgress(ctx); ctx.progress = progress;
  const p = new PlayerController({ world, physics, bus, progress });
  const pts = w.pts.map(([x, z]) => onIsle(w.isle, { x, z }));
  p.teleport(pts[0].x, world.groundAt(pts[0].x, pts[0].z, 300) + 0.05, pts[0].z, 0);
  for (const q of pts.slice(1)) {
    const from = Math.hypot(p.pos.x - q.x, p.pos.z - q.z);
    let t = 0;
    for (; t < 3 + from / 2; t += DT) {
      const dx = q.x - p.pos.x, dz = q.z - p.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.7) break;
      physics.update(DT); p.step(DT, { ...emptyIntent(), moveX: dx / d, moveZ: dz / d });
    }
    if (Math.hypot(p.pos.x - q.x, p.pos.z - q.z) >= 0.7) return `stopped at ${p.pos.toArray().map((v) => v.toFixed(1))} on the way to ${q.x}, ${q.z}`;
    if (p.mode !== 'ground') return `${p.mode} at ${p.pos.toArray().map((v) => v.toFixed(1))}`;
  }
  if (w.up !== undefined && p.pos.y < w.up) return `ended at height ${p.pos.y.toFixed(1)}, under ${w.up}`;
  if (w.find) {
    const i = harness(world).q.interactables.find((q) => q.id === w.find)!, d = p.pos.distanceTo(i.pos);
    if (d > i.radius) return `${w.find} is ${d.toFixed(1)} m off, at ${i.pos.toArray().map((v) => v.toFixed(1))}`;
  }
  return null;
}

describe('every new place has more than one way in, and each is walked', () => {
  for (const [place, ways] of Object.entries(NEW)) {
    it(`${place}: ${ways.length} ways`, () => { expect(ways.length).toBeGreaterThan(1); });
    for (const w of ways) it(`${place}: ${w.name}`, () => { expect(walk(w)).toBeNull(); });
  }
});

describe('the Dry Deep under the new land', () => {
  it("keeps its air: the roots of a grown island hang well clear of the floor (V2: 25 m, over Lanternroot's hill)", () => {
    const low: string[] = [];
    let n = 0;
    for (const id of GROWN) {
      const k = isleIndex(id);
      for (let i = 0; i < T.root.length; i++) {
        if (T.isle[i] !== k || T.root[i] >= CEIL || T.lower[i] > -100) continue;
        n++;
        if (T.root[i] - T.lower[i] < 24) low.push(`${id} at cell ${i}: ${(T.root[i] - T.lower[i]).toFixed(0)} m`);
      }
    }
    expect(n).toBeGreaterThan(1000);
    expect(low).toEqual([]);
  });
});

describe('the Shoals and the tide', () => {
  const dry = (level: number) => {
    let n = 0;
    for (let x = -100; x < -36; x += 2) for (let z = -80; z < -16; z += 2) { const q = onIsle('shoals', { x, z }); if (T.upperAt(q.x, q.z) > level) n += 4; }
    return n;
  };
  it('the plain is bared at the lowest and covered at the highest, all but the islet, the banks and the table', () => {
    expect(dry(TIDE_LOW)).toBeGreaterThan(1500);
    expect(dry(TIDE_HIGH)).toBeGreaterThan(200);
    expect(dry(TIDE_LOW)).toBeGreaterThan(dry(TIDE_HIGH) * 2.5);
  });
});

describe('the sea round the new land', () => {
  it('a boat passes under the arch at any tide, and round the stack', () => {
    const at = (x: number, z: number) => { const q = onIsle('driftwood', { x, z }); return T.upperAt(q.x, q.z); };
    // the middle of the arch: water under the keel at the lowest tide, mast room at the highest
    expect(TIDE_LOW - at(-65.9, 30)).toBeGreaterThan(1.2);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; expect(TIDE_LOW - at(-62 + Math.sin(a) * 15, 21 + Math.cos(a) * 15 * (Math.cos(a) > 0.5 ? 0.6 : 1)), `round the stack ${i}`).toBeGreaterThan(1.2); }
  });
});

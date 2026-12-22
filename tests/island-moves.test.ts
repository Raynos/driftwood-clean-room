// Everything on an island is placed against the island (world/layout.ts CHART, `on`, `pin`): move the island and it
// all goes along. These build the world twice, once as it is and once with islands moved (world/moves.ts), and
// compare where every single thing stands. What owns a thing is asked of the baked land under it, not of `pin`.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Terrain } from '../src/world/terrain';

type V3 = [number, number, number];
interface Built { lines: Map<string, string>; at: Map<string, V3>; T: Terrain; isleIds: string[] }

const MOVED: Record<string, [number, number]> = {
  // the beach, the sandbars and the wreck are one chain of land: they go together
  driftwood: [6, -4], sands: [6, -4], wreck: [6, -4],
  lighthouse: [-8, 6], port: [-4, 6], mossback: [4, -6], stiltwick: [2, 8], hermit: [6, 6], ember: [-4, -2],
};

async function build(moves: Record<string, [number, number]>): Promise<Built> {
  vi.resetModules();
  vi.doMock('../src/world/moves', () => ({ MOVES: moves }));
  const { everything } = await import('../tools/land/everything');
  const { getTerrain } = await import('../src/world/terrain');
  const { ISLE_LIST } = await import('../src/world/layout');
  const lines = new Map<string, string>(), at = new Map<string, V3>();
  for (const l of await everything()) {
    const [key, ...v] = l.split('\t');
    lines.set(key, v.join(' '));
    if (v.length === 3 && !/^(land|root|cliffs|shore|site):?/.test(key)) at.set(key, v.map(Number) as V3);
  }
  return { lines, at, T: getTerrain(), isleIds: ISLE_LIST.map((i) => i.id) };
}

let was: Built, now: Built;
beforeAll(async () => { was = await build({}); now = await build(MOVED); }, 120000);

/** sown by rule over the land as it lies, or hung from the roots below: these follow the land, not a table */
const SOWN = /^(scatter|slot|way|isle|folk-yaw|light:beacons):/;
/** out on the open sea, or Driftwood's though it runs out past other shores */
const AT_SEA = /^(happening:flying_fish_race|channel|anchor:channel):/;

describe('an island that moves', () => {
  it('is the same island: the same land, height for height', () => {
    const T = was.T, N = T.n, off: string[] = [];
    let n = 0;
    for (let k = 0; k < T.upper.length; k++) {
      const id = was.isleIds[T.isle[k]], i = k % N, j = (k - i) / N;
      if (!id || T.upper[k] <= -4 || i < 8 || j < 8 || i >= N - 8 || j >= N - 8) continue;
      const [dx, dz] = MOVED[id] ?? [0, 0], to = (j + dz / T.cell) * N + i + dx / T.cell;
      n++;
      if (Math.abs(now.T.upper[to] - T.upper[k]) > 0.001) off.push(`${id} at cell ${i}, ${j}: ${T.upper[k]} is now ${now.T.upper[to]}`);
    }
    expect(n).toBeGreaterThan(5000);
    expect(off).toEqual([]);
  });

  it('takes along everything that stands on it, and nothing else moves', () => {
    const wrong: string[] = [];
    let went = 0, stayed = 0;
    for (const [key, [x, y, z]] of was.at) {
      if (SOWN.test(key) || AT_SEA.test(key)) continue;
      const to = now.at.get(key);
      if (!to) { wrong.push(`${key} is gone`); continue; }
      const deep = y < -80 || key.startsWith('deep-'), k = deep ? -1 : was.T.isleAt(x, z);
      const dx = to[0] - x, dz = to[2] - z;
      const want = k >= 0 && was.T.upperAt(x, z) > -40 ? MOVED[was.isleIds[k]] ?? [0, 0] : null;
      if (!deep && !want) { stayed++; continue; }
      const [wx, wz] = want ?? [0, 0];
      if (Math.abs(dx - wx) > 0.01 || Math.abs(dz - wz) > 0.01) wrong.push(`${key} at ${x}, ${z} (${k < 0 ? 'deep' : was.isleIds[k]}) went ${dx.toFixed(2)}, ${dz.toFixed(2)}`);
      // (deeper down two islands' shelves run into each other, so the floor there changes)
      else if (y > -3 && Math.abs(to[1] - y) > 0.02) wrong.push(`${key} at ${x}, ${z} rose ${(to[1] - y).toFixed(2)}`);
      else if (wx || wz) went++; else stayed++;
    }
    expect(wrong).toEqual([]);
    expect(went).toBeGreaterThan(700); // people, things to find, buildings' solids, lamps, trails, stops, lairs
    expect(stayed).toBeGreaterThan(400);
  });

  it('keeps its buildings whole: every site has the same triangles, and its cliffs the same rock', () => {
    // (the channel's stakes are set by the depth of the sea beside it)
    const bad: string[] = [];
    for (const [key, v] of was.lines) if (/^(site|cliffs):/.test(key) && key !== 'site:channel' && now.lines.get(key)?.split(' ')[0] !== v.split(' ')[0]) bad.push(`${key}: ${v} is now ${now.lines.get(key)}`);
    expect(bad).toEqual([]);
  });
});

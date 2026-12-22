// The land and all that stands on it, for tools/land/map.py: `npx tsx tools/land/dump.ts <dir>` writes <dir>/land.json.
import { writeFileSync } from 'node:fs';
import { ISLE_LIST, PLACES, TRAILS } from '../../src/world/layout';
import { getTerrain } from '../../src/world/terrain';
import { everything } from './everything';

const T = getTerrain(), STEP = 1, N = 561, O = -280;
const up: number[] = [], low: number[] = [], isle: number[] = [];
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = O + i * STEP, z = O + j * STEP;
  up.push(+Math.max(-120, T.upperAt(x, z)).toFixed(2)); low.push(+T.lowerAt(x, z).toFixed(1)); isle.push(T.isleAt(x, z));
}
const things = (await everything()).map((l) => l.split('\t')).filter((v) => v.length === 4 && !/^(land|root|cliffs|shore|site):?/.test(v[0])).map(([k, x, y, z]) => [k, +x, +y, +z]);
writeFileSync(`${process.argv[2]}/land.json`, JSON.stringify({ n: N, o: O, up, low, isle, things, isles: ISLE_LIST, places: PLACES, trails: TRAILS.map((t) => ({ id: t.id, pts: t.pts })) }));
console.log(`${things.length} things`);

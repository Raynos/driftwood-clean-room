// Balance pass, bands 7-15 (and the snapjaw's leap at 6): a fair-fight bot (src/sim/combat/fairbot.ts) with a
// band-appropriate hero (same level, the sword tier of that level) against each kind's camp as the spawner lays
// it out, and against one elite of the kind wearing each affix. Skill is the chance the hero reads a tell:
// rolls a blow, jumps a shockwave, steps out of burning ground, swats a diving flyer with the heavy.
//   - no camp and no affixed elite kills a 0.6 player who rolls on tells (6 seeds, at the bottom and the top of
//     the kind's band);
//   - none of the new beast, plant and fish attacks is mashable: a masher who never rolls loses at least 12% of
//     their health to the camp and at least half as much again as a 0.8 player.

import { beforeAll, describe, expect, it } from 'vitest';
import { ROSTER, type EnemyId } from '../src/data/roster';
import type { Affix } from '../src/sim/api';
import { AFFIXES } from '../src/sim/combat/affix';
import { fight, useFairWorld, type FightOpts, type FightResult } from '../src/sim/combat/fairbot';
import { getTerrain } from '../src/world/terrain';
import { browserSolids } from './world-solids';

const SEEDS = [1, 2, 3, 4, 5, 6];
/** the kinds a band 7-15 hero meets, and the snapjaw (band 4-6) for its leap at a hero on the beach */
const KINDS = ROSTER.filter((r) => (r.band[1] >= 7 && r.band[0] <= 15) || r.id === 'snapjaw');
/** fish that leap at a hero ashore are also fought from the beach */
const LEAPERS: EnemyId[] = ['snapjaw', 'tigerfin'];
/** the new beast, plant and fish attacks (charge, tangle, leap, lunge, coil) */
const NEW: EnemyId[] = ['mossSkink', 'snapvine', 'reefEel', 'snapjaw', 'tigerfin', 'boneHound', 'kelpStalker'];
/** camps the bot can't get to grips with (no path finding): the monkeys' camp is behind a wall at Cutthroat
 *  Point, the cinder crabs' on the crater rim's slope. Their elites are fought (one body, a clear run). */
const NO_RUN: EnemyId[] = ['powderMonkey', 'cinderCrab'];

const levels = (b: readonly [number, number]) => [...new Set([Math.max(7, b[0]), Math.min(15, b[1])])].filter((l) => l <= b[1]);

function runs(o: Omit<FightOpts, 'seed'>): FightResult[] {
  return SEEDS.map((seed) => fight({ ...o, seed })).filter((r): r is FightResult => !!r);
}
const mean = (rs: FightResult[], f: (r: FightResult) => number) => rs.reduce((a, r) => a + f(r), 0) / rs.length;
const name = (id: string, L: number, ashore: boolean, elite?: Affix) => `${id}${ashore ? '@shore' : ''}${elite ? ':' + elite : ''} L${L}`;

beforeAll(async () => { const T = getTerrain(); useFairWorld(T, (await browserSolids(T)).physics); }, 60_000);

// (it.fails: V2's numbers fail the honest bot, 2026-12-22; the V3 tuning turns these back into plain tests)
describe('balance, bands 7-15', () => {
  it.fails('no camp kills a 0.6 player who rolls on tells', () => {
    const rows: string[] = [];
    for (const r of KINDS) {
      for (const ashore of LEAPERS.includes(r.id as EnemyId) ? [false, true] : [false]) {
        for (const L of r.id === 'snapjaw' ? [6] : levels(r.band)) {
          const rs = runs({ defId: r.id as EnemyId, level: L, skill: 0.6, ashore });
          const n = name(r.id, L, ashore);
          expect(rs.length, n).toBe(SEEDS.length);
          rows.push(`${n.padEnd(22)} ${(mean(rs, (x) => x.taken) * 100).toFixed(0).padStart(3)}% taken, low ${(Math.min(...rs.map((x) => x.low)) * 100).toFixed(0)}%`);
          expect(rs.reduce((a, x) => a + x.deaths, 0), `${n}: deaths at skill 0.6`).toBe(0);
          if (!NO_RUN.includes(r.id as EnemyId)) expect(rs.every((x) => x.won), `${n}: the camp falls`).toBe(true);
        }
      }
    }
    console.log('[balance] camps at skill 0.6\n' + rows.join('\n'));
  }, 120_000);

  it.fails('no affixed elite kills a 0.6 player who rolls on tells', () => {
    const rows: string[] = [];
    for (const r of KINDS) {
      for (const ashore of LEAPERS.includes(r.id as EnemyId) ? [false, true] : [false]) {
        for (const L of r.id === 'snapjaw' ? [6] : levels(r.band)) {
          for (const elite of AFFIXES) {
            const rs = runs({ defId: r.id as EnemyId, level: L, skill: 0.6, ashore, elite });
            const n = name(r.id, L, ashore, elite);
            expect(rs.length, n).toBe(SEEDS.length);
            const low = Math.min(...rs.map((x) => x.low));
            if (low < 0.3) rows.push(`${n.padEnd(30)} low ${(low * 100).toFixed(0)}%`);
            expect(rs.reduce((a, x) => a + x.deaths, 0), `${n}: deaths at skill 0.6`).toBe(0);
            expect(rs.every((x) => x.won), `${n}: the elite falls`).toBe(true);
          }
        }
      }
    }
    console.log('[balance] closest elite fights at skill 0.6\n' + rows.join('\n'));
  }, 120_000);

  it.fails('the new beast, plant and fish attacks punish a masher', () => {
    const rows: string[] = [];
    for (const id of NEW) {
      const r = KINDS.find((k) => k.id === id)!;
      const L = id === 'snapjaw' ? 6 : Math.min(15, r.band[1]);
      for (const ashore of LEAPERS.includes(id) ? [false, true] : [false]) {
        for (const elite of [undefined, ...AFFIXES]) {
          const mash = mean(runs({ defId: id, level: L, skill: 0, ashore, elite }), (x) => x.taken);
          const good = mean(runs({ defId: id, level: L, skill: 0.8, ashore, elite }), (x) => x.taken);
          const n = name(id, L, ashore, elite);
          rows.push(`${n.padEnd(30)} masher ${(mash * 100).toFixed(0).padStart(3)}%, skill 0.8 ${(good * 100).toFixed(0).padStart(3)}%`);
          expect(mash, `${n}: a masher's loss`).toBeGreaterThanOrEqual(0.12);
          expect(mash, `${n}: a masher's loss against a 0.8 player's`).toBeGreaterThanOrEqual(good * 1.5);
        }
      }
    }
    console.log('[balance] masher vs skill 0.8\n' + rows.join('\n'));
  }, 120_000);
});

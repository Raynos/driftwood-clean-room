// Balance runs with the fair-fight bot (src/sim/combat/fairbot.ts) from the shell. From the repo's root:
//   npx tsx tools/bots/duel.ts camps[:id,id] [--skill 0.6] [--n 6] [--elite swift]   each kind's camp, at both ends of its band
//   npx tsx tools/bots/duel.ts story [--skill 0.6] [--n 12] [--level +0]     the quest's own fights (quests/encounters.ts)
//   npx tsx tools/bots/duel.ts [boss ids, comma separated | all] [--skill 0.6] [--n 40] [--from 1] [--level +0]
//                              [--weapon driftSword|anchor|trident] [--heals 3] [--difficulty normal]
//                              [--second anchor] [--charms charmCrown,charmShark] [--trace]
//   npx tsx tools/bots/duel.ts echoes[:id,id] [the same options]             the level 20 rematches, their neighbours too
// Prints, per boss: how many of n seeded heroes won within three tries, the falls, and how long the winning try took.
import { getTerrain } from '../../src/world/terrain';
import { browserSolids } from '../../tests/world-solids';
import { GameWorld } from '../../src/world/world';
import { fight, useFairWorld, type FightResult } from '../../src/sim/combat/fairbot';
import { ENCOUNTERS } from '../../src/sim/quests/encounters';
import { bossLairs, echoLairs, namedLairs } from '../../src/sim/combat/lairs';
import type { ItemId, MeleeId } from '../../src/data/items';
import type { DifficultyId } from '../../src/data/difficulty';
import type { Affix } from '../../src/sim/api';
import { ROSTER, type EnemyId } from '../../src/data/roster';

const argv = (globalThis as unknown as { process: { argv: string[] } }).process.argv.slice(2);
const opt = (k: string, d: string) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const T = getTerrain(), { physics } = await browserSolids(T);
useFairWorld(T, physics);
const ask = argv[0] && !argv[0].startsWith('--') ? argv[0] : 'all';
const skill = +opt('skill', '0.6'), n = +opt('n', '40'), from = +opt('from', '1'), up = +opt('level', '0');
const med = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : NaN; };
if (ask.startsWith('story')) {
  for (const e of ENCOUNTERS) for (const at of e.on ?? [e.at ?? '']) {
    const rs = Array.from({ length: n }, (_, k) => fight({ defId: e.waves[0][0].enemy, story: { id: e.id, at }, level: e.level + up, skill, seed: from + k, heals: +opt('heals', '1'), weapon: opt('weapon', 'driftSword') as MeleeId, difficulty: opt('difficulty', 'normal') as DifficultyId, maxT: 400, maxDeaths: 3, trace: argv.includes('--trace') })!);
    const by: Record<string, number> = {}, mean = (f: (x: FightResult) => number) => rs.reduce((a, x) => a + f(x), 0) / rs.length;
    for (const x of rs) for (const k in x.by) by[k] = (by[k] ?? 0) + x.by[k] / rs.length;
    console.log(`${(e.id + ' ' + at).padEnd(24)} L${e.level + up} skill ${skill} n=${n}: won ${rs.filter((x) => x.won).length} (first try ${rs.filter((x) => x.won && !x.deaths).length}), falls ${rs.reduce((a, x) => a + x.deaths, 0)}, stalled ${rs.filter((x) => x.t >= 400).length}; winning try ${med(rs.filter((x) => x.won).map((x) => x.tryT)).toFixed(0)} s; taken ${(mean((x) => x.taken) * 100).toFixed(0)}% of full health; ${Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k} ${(v * 100).toFixed(0)}`).join(', ')}`);
  }
} else if (ask.startsWith('camp')) {
  const only = ask.split(':')[1]?.split(','), elite = argv.includes('--elite') ? opt('elite', 'swift') as Affix : undefined;
  for (const r of ROSTER) {
    if (r.archetype === 'boss' || (only && !only.includes(r.id))) continue;
    for (const level of new Set(r.band)) for (const ashore of ['snapjaw', 'tigerfin'].includes(r.id) ? [false, true] : [false]) {
      const rs = Array.from({ length: n }, (_, k) => fight({ defId: r.id as EnemyId, level, skill, seed: from + k, ashore, elite, heals: +opt('heals', '0'), weapon: opt('weapon', 'driftSword') as MeleeId, difficulty: opt('difficulty', 'normal') as DifficultyId, maxDeaths: 3, trace: argv.includes('--trace') })).filter((x): x is FightResult => !!x);
      if (!rs.length) { console.log(`${r.id} L${level}: no room`); continue; }
      const by: Record<string, number> = {};
      for (const x of rs) for (const k in x.by) by[k] = (by[k] ?? 0) + x.by[k] / rs.length;
      const mean = (f: (x: FightResult) => number) => rs.reduce((a, x) => a + f(x), 0) / rs.length;
      const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k} ${(v * 100).toFixed(0)}`).join(', ');
      console.log(`${(r.id + (ashore ? '@shore' : '')).padEnd(18)} L${String(level).padEnd(2)} x${rs[0].foes} won ${rs.filter((x) => x.won).length}/${rs.length} falls ${mean((x) => x.deaths).toFixed(1)} taken ${(mean((x) => x.taken) * 100).toFixed(0).padStart(3)}% biggest ${(Math.max(...rs.map((x) => x.maxHit)) * 100).toFixed(0)}% ${mean((x) => x.t).toFixed(0)} s | ${top}`);
    }
  }
} else for (const l of ask.startsWith('echo') ? echoLairs(new GameWorld(undefined, T)) : ask.startsWith('named') ? namedLairs(new GameWorld(undefined, T)) : bossLairs(T)) {
  const only = /^(echo|named)/.test(ask) ? ask.split(':')[1] ?? 'all' : ask;
  if (only !== 'all' && !only.split(',').includes(l.id)) continue;
  const rs: FightResult[] = [];
  for (let s = from; s < from + n; s++) rs.push(fight({ defId: l.id, level: l.level + up, skill, seed: s, lair: l, heals: +opt('heals', '3'), weapon: opt('weapon', 'driftSword') as MeleeId, second: opt('second', '') as MeleeId || undefined, charms: opt('charms', '').split(',').filter(Boolean) as ItemId[], difficulty: opt('difficulty', 'normal') as DifficultyId, maxT: +opt('maxT', '1500'), maxDeaths: 6, trace: argv.includes('--trace') })!);
  const won = rs.filter((r) => r.won), in3 = won.filter((r) => r.deaths <= 2), by: Record<string, number> = {};
  for (const r of rs) for (const k in r.by) by[k] = (by[k] ?? 0) + r.by[k];
  const tot = Object.values(by).reduce((a, b) => a + b, 0) || 1, ts = won.map((r) => r.tryT);
  const deaths = [0, 1, 2, 3, 4, 5, 6].map((d) => rs.filter((r) => r.deaths === d).length);
  console.log(`${l.id.padEnd(15)} L${l.level + up} skill ${skill} n=${n}: first try ${won.filter((r) => !r.deaths).length}, within 3 ${in3.length}, ever ${won.length}; falls 0-6 [${deaths.join(' ')}]; winning try ${med(ts).toFixed(0)} s (${Math.min(...ts).toFixed(0)}-${Math.max(...ts).toFixed(0)}); boss left at a fall ${(med(rs.flatMap((r) => r.left)) * 100).toFixed(0)}%; rolls ${med(rs.map((r) => r.rolls))}, evades ${med(rs.map((r) => r.evades))}, drunk ${med(rs.map((r) => r.drunk))}, a run: perfects ${(rs.reduce((a, r) => a + r.perfects, 0) / rs.length).toFixed(1)}, breaks ${(rs.reduce((a, r) => a + r.breaks, 0) / rs.length).toFixed(1)}, finishers ${(rs.reduce((a, r) => a + r.finishers, 0) / rs.length).toFixed(1)}`);
  if (l.ship) console.log(`    over the side ${rs.reduce((a, r) => a + r.overboard.length, 0)} times in ${rs.filter((r) => r.overboard.length).length} of ${n} fights, the boss at ${rs.flatMap((r) => r.overboard).map((x) => (x * 100).toFixed(0)).join(' ')}%; boss off the deck ${(rs.reduce((a, r) => a + r.astray, 0) / n).toFixed(1)} s a fight`);
  console.log('    hurt by: ' + Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} ${((v / tot) * 100).toFixed(0)}%`).join(', '));
}

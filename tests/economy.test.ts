// Fitting out the Sandpiper, priced in minutes of play (src/sim/progress/economy.ts,
// src/data/fittings.ts): the first fitting, the ten after it, the sail tiers, the shop's deltas,
// and no reward purse that makes a gear piece trivial.

import { describe, expect, it } from 'vitest';
import { FITTINGS, SAIL_TIER } from '../src/data/fittings';
import { ITEMS } from '../src/data/items';
import {
  FIRST_SHARE, FIT_RUNS, RUN_MIN, earnPerMin, fitOf, fittingDelta, fittingPrice, minutesOfPlay, purseAtFirstSail, purseCap,
} from '../src/sim/progress/economy';
import { SHOPS, VALUE } from '../src/sim/progress/tables';
import { MAIN_QUESTS } from '../src/sim/quests/content/main';
import { SIDE_QUESTS } from '../src/sim/quests/content/side';
import { BOUNTIES } from '../src/sim/quests/content/bounties';
import { BOSSES, ROSTER } from '../src/data/roster';
import { questXp } from '../src/data/balance';

const first = FITTINGS.filter((f) => f.slot === 'first');
const later = FITTINGS.filter((f) => f.slot !== 'first');

describe('fitting out the Sandpiper', () => {
  it('every fitting is a boat item, sold in a shop, at its economy price', () => {
    for (const f of FITTINGS) {
      expect(ITEMS.find((i) => i.id === f.id)?.kind, f.id).toBe('boat');
      expect(SHOPS[f.shop].some((s) => s.id === f.id), f.id).toBe(true);
      expect(VALUE[f.id as keyof typeof VALUE], f.id).toBe(fittingPrice(f));
    }
  });

  it('two first fittings at the camp, each about a tenth of the money a player has at the first sail', () => {
    expect(first.length).toBe(2);
    for (const f of first) {
      expect(f.shop).toBe('camp');
      const share = fittingPrice(f) / purseAtFirstSail();
      expect(share, f.id).toBeGreaterThanOrEqual(FIRST_SHARE * 0.8);
      expect(share, f.id).toBeLessThanOrEqual(FIRST_SHARE * 1.2);
    }
  });

  it('then ten to twelve buys, each about 1.3 runs of earnings at its level (in minutes of play)', () => {
    expect(later.length).toBeGreaterThanOrEqual(10);
    expect(later.length).toBeLessThanOrEqual(12);
    const run = RUN_MIN;
    for (const f of later) {
      const mins = minutesOfPlay(fittingPrice(f), f.level);
      expect(mins / run, `${f.id}: ${mins.toFixed(1)} min`).toBeGreaterThan(FIT_RUNS * 0.9);
      expect(mins / run, `${f.id}: ${mins.toFixed(1)} min`).toBeLessThan(FIT_RUNS * 1.1);
    }
    // the slots the Sandpiper fits out
    const slots = new Set(later.map((f) => f.slot));
    for (const s of ['sail', 'lantern', 'keel', 'bell', 'hull']) expect(slots.has(s as never), s).toBe(true);
    // earnings grow with level, so later fittings cost more dollars but the same minutes
    expect(earnPerMin(15)).toBeGreaterThan(earnPerMin(5) * 2);
  });

  it('three sail tiers, each +15% top speed, each needing the one before', () => {
    const sails = FITTINGS.filter((f) => f.slot === 'sail').sort((a, b) => a.level - b.level);
    expect(sails.length).toBe(3);
    const owned = new Set<string>();
    let prev = 1;
    for (const s of sails) {
      if (s !== sails[0]) expect(s.requires).toBe(sails[sails.indexOf(s) - 1].id);
      owned.add(s.id);
      const now = fitOf((id) => owned.has(id)).speed;
      expect(now / prev).toBeCloseTo(SAIL_TIER, 5);
      prev = now;
    }
  });

  it('the shop shows what each fitting changes', () => {
    const none = () => false;
    expect(fittingDelta('sailTrim', none, 13)).toEqual(['Top speed 13.0 → 14.9 m/s']);
    expect(fittingDelta('tillerWrap', none, 13)).toEqual(['Turning +0% → +12%']);
    for (const f of FITTINGS) expect(fittingDelta(f.id, none, 13).length, f.id).toBeGreaterThan(0);
    // after the first sail tier, the second shows the step from there
    expect(fittingDelta('sailReef', (id) => id === 'sailTrim', 13)).toEqual(['Top speed 14.9 → 17.2 m/s']);
  });

  it('no reward purse is bigger than half a gear piece of its band', () => {
    const bad: string[] = [];
    for (const q of [...MAIN_QUESTS, ...SIDE_QUESTS]) {
      const d = q.rewards.dollars ?? 0;
      if (d > purseCap(q.level)) bad.push(`${q.id} L${q.level}: ${d} > ${purseCap(q.level)}`);
    }
    for (const b of BOUNTIES) {
      const lvl = ROSTER.find((r) => r.id === b.enemyId)?.band[1] ?? BOSSES.find((x) => x.id === b.enemyId)!.level;
      if (b.reward > purseCap(lvl)) bad.push(`bounty ${b.enemyId} L${lvl}: ${b.reward} > ${purseCap(lvl)}`);
    }
    // happenings pay 25 + 10 a level, digs 8 + 3 a level a spot (src/sim/quests/happenings.ts)
    for (let l = 1; l <= 20; l++) {
      if (25 + 10 * l > purseCap(l)) bad.push(`happening L${l}`);
      if (8 + 3 * l > purseCap(l)) bad.push(`dig L${l}`);
    }
    expect(bad).toEqual([]);
    expect(questXp(1)).toBeGreaterThan(0);
  });
});

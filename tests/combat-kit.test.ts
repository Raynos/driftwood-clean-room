// The kit (src/game/combat/kit.ts): every ability has one role, readiness the HUD shows and a tip that teaches it;
// and the meadow stair ambush (src/game/combat/ambush.ts) fires once, at the right moment, on good ground.
import { describe, expect, it } from 'vitest';
import { GameWorld } from '../src/world/world';
import { KIT, WEAPON_FEEL } from '../src/game/combat/kit';
import { SKILLS } from '../src/game/actions';
import { MELEE_WEAPONS, RANGED_WEAPONS } from '../src/data/items';
import { AMBUSH_AT, AMBUSH_BACK, AMBUSH_R, ambushDue, ambushSpots } from '../src/game/combat/ambush';
import { safeZoneAt } from '../src/sim/combat/safe';

describe('the kit', () => {
  it('every skill and ranged weapon has a role, a readiness the HUD shows, and a tip', () => {
    for (const id of [...Object.keys(SKILLS), ...RANGED_WEAPONS, 'heavy', 'roll', 'rollStrike']) {
      const k = KIT[id];
      expect(k, id).toBeDefined();
      expect(k.shows.length, id).toBeGreaterThan(0);
      expect(k.tip.length, id).toBeGreaterThan(20);
    }
    const roles = new Set(Object.values(KIT).map((k) => k.role));
    for (const r of ['string', 'finisher', 'defensive', 'gap closer', 'area', 'opener']) expect(roles.has(r as never), r).toBe(true);
    for (const m of MELEE_WEAPONS) expect(WEAPON_FEEL[m], m).toBeTruthy();
  });
});

describe('the meadow stair ambush', () => {
  const base = { x: AMBUSH_AT.x, y: 13, z: AMBUSH_AT.z, mode: 'ground', level: 2, inCombat: false, done: false, firstQuest: 'ready' };
  it('fires at the top of the stair once Nana\'s scuttlers are beaten, and not before, after, mid-fight or far off', () => {
    expect(ambushDue(base)).toBe(true);
    expect(ambushDue({ ...base, firstQuest: 'active' })).toBe(false);
    expect(ambushDue({ ...base, done: true })).toBe(false);
    expect(ambushDue({ ...base, inCombat: true })).toBe(false);
    expect(ambushDue({ ...base, level: 9 })).toBe(false);
    expect(ambushDue({ ...base, x: AMBUSH_AT.x + AMBUSH_R + 1 })).toBe(false);
    // off the stair, on any way home: 5.5 m off, down the bank, was the tracker's own (halfway review #15)
    const bank = { ...base, x: AMBUSH_AT.x + 5.5, open: true };
    expect(ambushDue({ ...bank, back: AMBUSH_BACK })).toBe(true);
    expect(ambushDue({ ...bank, back: 2 })).toBe(false);
    expect(ambushDue({ ...bank, back: 9, open: false })).toBe(false);
  });
  it('the pair come up on open meadow ground, out of the camp, near the hero\'s height', () => {
    const w = new GameWorld();
    const y0 = w.groundAt(AMBUSH_AT.x, AMBUSH_AT.z, 40);
    for (const s of ambushSpots(AMBUSH_AT.x, AMBUSH_AT.z)) {
      const y = w.groundAt(s.x, s.z, y0 + 3);
      expect(Number.isFinite(y)).toBe(true);
      expect(Math.abs(y - y0), `spot ${s.x.toFixed(1)},${s.z.toFixed(1)}`).toBeLessThan(3);
      expect(y).toBeGreaterThan(w.sea.level + 1);
      expect(safeZoneAt(s.x, y, s.z)).toBeNull();
    }
  });
});

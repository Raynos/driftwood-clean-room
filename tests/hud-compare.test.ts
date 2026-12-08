import { describe, expect, it } from 'vitest';
import { compareRows, inSlot, slotFor, verdict, withItem, type Gear } from '../src/ui/compare';
import type { PlayerSheet } from '../src/sim/api';

const sheet = (o: Partial<PlayerSheet> = {}): PlayerSheet => ({
  level: 3, xp: 0, xpNext: 100, hp: 100, maxHp: 100, attack: 10, armor: 0.1, critChance: 0.05, critMult: 1.6, moveMult: 1, swimMult: 1, breathMax: 20, dollars: 0, ...o,
});
const gear: Gear = { melee: 'driftSword', ranged: null, charms: ['charmKelp', null] };

describe('the bag\'s side-by-side', () => {
  it('a weapon goes to its hand; a charm to a free slot, else the first', () => {
    expect(slotFor('weapon', true, gear)).toBe('melee');
    expect(slotFor('weapon', false, gear)).toBe('ranged');
    expect(slotFor('charm', false, gear)).toBe('charm2');
    expect(slotFor('charm', false, { ...gear, charms: ['a', 'b'] })).toBe('charm1');
    expect(slotFor('consumable', false, gear)).toBeNull();
    expect(inSlot('charm1', gear)).toBe('charmKelp');
    expect(withItem(gear, 'charm2', 'charmGold').charms).toEqual(['charmKelp', 'charmGold']);
    expect(withItem(gear, 'ranged', 'flintlock').ranged).toBe('flintlock');
  });

  it('only the stats that change, from, to and the difference, signed', () => {
    const rows = compareRows(sheet(), 1, sheet({ swimMult: 0.8 }), 1.4);
    expect(rows.map((r) => r.key)).toEqual(['attack', 'swim']);
    expect(rows[0]).toMatchObject({ from: '10', to: '14', delta: '+4', sign: 1 });
    expect(rows[1]).toMatchObject({ from: '100%', to: '80%', delta: '−20%', sign: -1 });
    expect(compareRows(sheet(), 1, sheet(), 1, true)).toHaveLength(8);
  });

  it('one word for the change', () => {
    expect(verdict(compareRows(sheet(), 1, sheet({ maxHp: 120 }), 1))).toBe('better');
    expect(verdict(compareRows(sheet(), 1, sheet({ armor: 0 }), 1))).toBe('worse');
    expect(verdict(compareRows(sheet(), 1, sheet({ armor: 0 }), 2))).toBe('mixed');
    expect(verdict([])).toBe('same');
  });
});

// Every item sits on one rarity ladder; the loot views colour by it.

import { describe, expect, it } from 'vitest';
import { ITEMS } from '../src/data/items';
import { RARITIES, RARITY_CSS, bestRarity, rarityOf } from '../src/sim/progress/rarity';
import { LOOT } from '../src/sim/progress/loot';

describe('rarity', () => {
  it('rates every item, and the ladder reads as an MMO player expects', () => {
    for (const it of ITEMS) expect(RARITIES).toContain(rarityOf(it.id));
    expect(rarityOf('driftwood')).toBe('common');
    expect(rarityOf('pearl')).toBe('uncommon');
    expect(rarityOf('charmShark')).toBe('rare');
    expect(rarityOf('anchor')).toBe('epic');
    expect(rarityOf('charmCrown')).toBe('legendary');
    expect(RARITY_CSS.legendary).toMatch(/^#[0-9a-f]{6}$/);
  });
  it('a drop shows its best item; every rare-kill charm is at least rare', () => {
    expect(bestRarity([])).toBeNull();
    expect(bestRarity(['driftwood', 'pearl', 'coconut'])).toBe('uncommon');
    for (const t of Object.values(LOOT)) if (t.rareCharm) expect(RARITIES.indexOf(rarityOf(t.rareCharm))).toBeGreaterThanOrEqual(2);
  });
});

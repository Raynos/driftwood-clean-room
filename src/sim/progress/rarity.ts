// Rarity: one ladder for every item, and the colours every view uses for it (the loot feed, the bag, the
// beam over a drop). WoW's ladder, because an MMO player reads it without being told.

import { itemById, type ItemId } from '../../data/items';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export const RARITIES: readonly Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

/** text and beam colours per rarity (hex) */
export const RARITY_COLOR: Record<Rarity, number> = {
  common: 0xe8e4da,
  uncommon: 0x5fe06a,
  rare: 0x4aa8ff,
  epic: 0xc06aff,
  legendary: 0xffa53a,
};
export const RARITY_CSS: Record<Rarity, string> = Object.fromEntries(
  RARITIES.map((r) => [r, '#' + RARITY_COLOR[r].toString(16).padStart(6, '0')]),
) as Record<Rarity, string>;

const UNCOMMON = new Set<string>(['pearl', 'stormglass', 'obsidian', 'ghostRope', 'glowcap', 'gingerFizz', 'grilledFish', 'bubbleweed']);
const EPIC_CHARMS = new Set<string>(['charmGhost', 'charmLure', 'charmStorm', 'charmGold']);

export function rarityOf(id: ItemId | string): Rarity {
  const it = itemById(id);
  if (!it) return 'common';
  if (id === 'charmCrown') return 'legendary';
  switch (it.kind) {
    case 'weapon': case 'key': return 'epic';
    case 'charm': return EPIC_CHARMS.has(id) ? 'epic' : 'rare';
    case 'boat': return 'rare';
    case 'consumable': case 'material': return UNCOMMON.has(id) ? 'uncommon' : 'common';
  }
  return 'common';
}

/** The best rarity in a drop (what the beam over it shows), or null for an empty drop. */
export function bestRarity(ids: readonly (ItemId | string)[]): Rarity | null {
  let best = -1;
  for (const id of ids) best = Math.max(best, RARITIES.indexOf(rarityOf(id)));
  return best < 0 ? null : RARITIES[best];
}

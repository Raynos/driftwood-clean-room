// What the hero is saving for: one thing at a time, shown by the purse (src/ui/hud.ts), so sand dollars
// always have somewhere to go. The player's own choice in a shop ("Save up for this") wins; until they
// make one it is the next fitting for the Sandpiper that suits their level. Pure: the choice itself is a
// quest flag (`wish:<item>`), so it is saved with everything else.

import type { ItemId } from '../../data/items';
import { FITTINGS } from '../../data/fittings';
import { SHOPS, VALUE } from './tables';

export interface Wish { id: ItemId; price: number; shop: string; /** the player chose it */ chosen: boolean }

/** who sells, and where they stand */
export const KEEPER: Record<string, { name: string; at: string }> = {
  camp: { name: 'Nana Koa', at: 'Castaway Camp' },
  port_general: { name: 'Odessa', at: 'Port Barnacle' },
  port_boat: { name: 'Tully', at: 'Port Barnacle' },
  stiltwick: { name: 'Granny Wren', at: 'Stiltwick' },
  lanternroot: { name: 'Mote', at: 'Lanternroot' },
  forge: { name: 'Brakka', at: 'the Emberroot Forge' },
};

export const wishFlag = (id: string): string => `wish:${id}`;

const rowOf = (id: string): { shop: string; price: number; requires?: ItemId } | null => {
  for (const [shop, list] of Object.entries(SHOPS)) {
    const it = list.find((x) => x.id === id);
    if (it) return { shop, price: it.price ?? VALUE[it.id] ?? 0, requires: it.requires };
  }
  return null;
};
/** things bought once and kept: the only ones worth saving for */
export const WISHABLE: readonly ItemId[] = [...new Set(Object.values(SHOPS).flat().map((s) => s.id))].filter((id) => id.startsWith('charm') || FITTINGS.some((f) => f.id === id));

/** a thing somebody can start saving for this many levels before it suits them */
const AHEAD = 2;

/** The one thing to save for, or null (no boat yet, or everything is bought). */
export function pickWish(has: (id: ItemId) => boolean, level: number, flag: (id: string) => boolean): Wish | null {
  const as = (id: ItemId, chosen: boolean): Wish | null => {
    const r = rowOf(id);
    return r && !has(id) && (!r.requires || has(r.requires)) ? { id, price: r.price, shop: r.shop, chosen } : null;
  };
  for (const id of WISHABLE) if (flag(wishFlag(id))) { const w = as(id, true); if (w) return w; }
  if (!has('boat')) return null;
  // the first two are pocket money, bought in the same breath as the boat: they are no goal
  const next = FITTINGS.filter((f) => f.slot !== 'first' && f.level <= level + AHEAD).sort((a, b) => a.level - b.level);
  for (const f of next) { const w = as(f.id as ItemId, false); if (w) return w; }
  return null;
}

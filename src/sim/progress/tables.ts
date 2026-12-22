// Progression numbers: charm effects, consumables, weapon power, prices, shop stock.
// Identity (names, icons, descriptions) lives in src/data/items.ts.

import { ITEMS, type ItemId, type ItemKind, type WeaponId } from '../../data/items';
import { FITTINGS } from '../../data/fittings';
import { fittingPrice } from './economy';

export type CharmId = Extract<(typeof ITEMS)[number], { kind: 'charm' }>['id'];
export type ConsumableId = Extract<(typeof ITEMS)[number], { kind: 'consumable' }>['id'];

const KIND = new Map<string, ItemKind>(ITEMS.map((i) => [i.id, i.kind]));
export const kindOf = (id: string): ItemKind | undefined => KIND.get(id);
export const isItemId = (id: unknown): id is ItemId => typeof id === 'string' && KIND.has(id);

// -----------------------------------------------------------------------------
// Sheet constants
// -----------------------------------------------------------------------------

export const BASE_CRIT = 0.08;
export const BASE_CRIT_MULT = 1.6;
export const BASE_BREATH = 14;
export const MAX_ARMOR = 0.8;
/** shared cooldown between consumables, seconds */
export const CONSUME_COOLDOWN = 1.2;
/** wait between two things that heal (coconut, grilled fish), seconds */
export const HEAL_COOLDOWN = 4;
/** most of one consumable the bag holds */
export const BAG_CAP = 99;

/** Kill XP multipliers (killXp in balance.ts is the base). */
export const XP_MULT = { rare: 3, elite: 3, boss: 8, lowLevel: 0.25, lowLevelGap: 5 } as const;

// -----------------------------------------------------------------------------
// Weapons
// -----------------------------------------------------------------------------

/** Damage multiplier per weapon, applied to sheet.attack. Blunderbuss is per pellet. */
export const WEAPON_POWER: Record<WeaponId, number> = {
  driftSword: 1.0,
  anchor: 1.4,
  trident: 1.15,
  harpoon: 0.9,
  flintlock: 1.3,
  blunderbuss: 0.55,
};
/** the driftwood sword gains this much power per look tier */
export const SWORD_TIER_BONUS = 0.08;

// -----------------------------------------------------------------------------
// Charms
// -----------------------------------------------------------------------------

/** Every number is an additive bonus; see sheet.ts for how they combine. */
export interface Fx {
  /** +fraction of base attack */
  attack?: number;
  /** +fraction of base max hp */
  maxHp?: number;
  /** flat armor fraction */
  armor?: number;
  /** flat crit chance */
  crit?: number;
  /** flat crit multiplier */
  critMult?: number;
  move?: number;
  swim?: number;
  /** +fraction of breath */
  breath?: number;
  /** +fraction of sand dollars from loot */
  dollars?: number;
  /** fraction of max hp per second, out of combat only */
  regenIdle?: number;
  /** fraction of max hp per second, always */
  regen?: number;
  /** chance a blow passes through you */
  dodge?: number;
  /** fraction of each hit's damage dealt again as fire over BURN_SECONDS */
  burnOnHit?: number;
  /** extra lightning chain jumps */
  chainBonus?: number;
  /** +fraction of shock/bolt damage the player deals */
  shockPower?: number;
  /** fraction of shock/bolt damage the player ignores */
  shockResist?: number;
  /** rare spawn chance = RARE_CHANCE * (1 + rareBonus) */
  rareBonus?: number;
}

export const BURN_SECONDS = 3;

export const CHARM_FX: Record<CharmId, Fx> = {
  charmGull: { move: 0.1 },
  charmPearl: { dollars: 0.25 },
  charmShark: { crit: 0.12 },
  charmTurtle: { armor: 0.15 },
  charmEmber: { burnOnHit: 0.3 },
  charmStorm: { chainBonus: 2, shockPower: 0.25, shockResist: 0.5 },
  charmKelp: { swim: 0.35, breath: 0.5 },
  charmMoon: { regenIdle: 0.012 },
  charmGold: { attack: 0.12 },
  charmGhost: { dodge: 0.1 },
  charmLure: { rareBonus: 1.5 },
  charmCrown: { attack: 0.06, maxHp: 0.06, armor: 0.06, crit: 0.06, critMult: 0.06, move: 0.06, swim: 0.06, breath: 0.06, dollars: 0.06 },
};

/** Effect line for the bag / shop UI. */
export const CHARM_TEXT: Record<CharmId, string> = {
  charmGull: '+10% run speed',
  charmPearl: '+25% sand dollars from loot',
  charmShark: '+12% crit chance',
  charmTurtle: '15% less damage taken',
  charmEmber: 'Hits burn for 30% more damage over 3 s',
  charmStorm: '+2 lightning jumps, +25% lightning damage, half damage from shocks',
  charmKelp: '+35% swim speed, +50% breath',
  charmMoon: 'Regenerate 1.2% health per second out of combat',
  charmGold: '+12% attack',
  charmGhost: '10% chance a blow passes through you',
  charmLure: 'Rare enemies appear 2.5x as often',
  charmCrown: '+6% to attack, health, armor, crit, speed, breath and loot',
};

// -----------------------------------------------------------------------------
// Consumables and buffs
// -----------------------------------------------------------------------------

export interface ConsumableDef {
  /** instant heal, fraction of max hp */
  heal?: number;
  /** timed buff */
  buff?: { id: string; name: string; icon: string; duration: number; fx: Fx };
  /** refills breath (emits trigger 'breath:refill') */
  breath?: boolean;
}

export const CONSUMABLES: Record<ConsumableId, ConsumableDef> = {
  coconut: { heal: 0.4 },
  grilledFish: { buff: { id: 'grilledFish', name: 'Well Fed', icon: 'fish', duration: 12, fx: { regen: 0.04 } } },
  gingerFizz: { buff: { id: 'gingerFizz', name: 'Fizzing', icon: 'fizz', duration: 60, fx: { attack: 0.25 } } },
  bubbleweed: { breath: true },
};

export const CONSUMABLE_TEXT: Record<ConsumableId, string> = {
  coconut: 'Restores 40% health',
  grilledFish: 'Restores 4% health per second for 12 s',
  gingerFizz: '+25% attack for 60 s',
  bubbleweed: 'Refills your breath',
};

// -----------------------------------------------------------------------------
// Prices
// -----------------------------------------------------------------------------

/** Base buy price. Charms that are drop-only still have a value (used for sell price and duplicates). */
export const VALUE: Partial<Record<ItemId, number>> = {
  // consumables
  coconut: 15,
  grilledFish: 30,
  bubbleweed: 20,
  gingerFizz: 45,
  // boat fittings: priced in minutes of play (src/sim/progress/economy.ts), filled in below
  // charms sold in shops
  charmGull: 350,
  charmKelp: 500,
  charmTurtle: 650,
  charmShark: 650,
  charmMoon: 850,
  charmStorm: 950,
  charmEmber: 1200,
  // drop-only charms
  charmPearl: 700,
  charmGold: 700,
  charmGhost: 800,
  charmLure: 1000,
  charmCrown: 1500,
};

for (const f of FITTINGS) VALUE[f.id as ItemId] = fittingPrice(f);

/** Materials only exist to be sold (and for quests). */
export const MATERIAL_PRICE: Partial<Record<ItemId, number>> = {
  driftwood: 2,
  sailcloth: 3,
  crabShell: 2,
  coral: 5,
  glowcap: 7,
  stormglass: 9,
  obsidian: 10,
  ghostRope: 12,
  pearl: 20,
};

export const CONSUMABLE_SELL = 0.4;
export const CHARM_SELL = 0.35;
/** an owned charm that drops again turns into this fraction of its value in dollars */
export const CHARM_DUP_DOLLARS = 0.25;
/**
 * What somebody pays in place of a charm or a fitting they meant to give and the hero has already: the full price
 * when a shop sells it (buying early never costs more than waiting for the gift), else the same share a dropped one makes.
 */
export function giftDollars(id: ItemId): number {
  const v = VALUE[id] ?? 0, sold = Object.values(SHOPS).flat().find((s) => s.id === id);
  return sold ? sold.price ?? v : Math.round(v * CHARM_DUP_DOLLARS);
}

// -----------------------------------------------------------------------------
// Shops
// -----------------------------------------------------------------------------

export interface ShopItem { id: ItemId; price?: number; requires?: ItemId }

/** the fittings a shop sells, cheapest first */
function fittingsAt(shop: string): ShopItem[] {
  return FITTINGS.filter((f) => f.shop === shop).sort((a, b) => a.level - b.level).map((f) => ({ id: f.id as ItemId, ...(f.requires ? { requires: f.requires as ItemId } : {}) }));
}

const CONS: ShopItem[] = [{ id: 'coconut' }, { id: 'grilledFish' }, { id: 'bubbleweed' }, { id: 'gingerFizz' }];

export const SHOPS: Record<string, readonly ShopItem[]> = {
  // Nana Koa, Castaway Camp: a little cheaper, no fizz
  camp: [{ id: 'coconut', price: 12 }, { id: 'grilledFish', price: 25 }, { id: 'bubbleweed', price: 18 }, ...fittingsAt('camp')],
  // Harbourmaster Odessa, Port Barnacle
  port_general: [...CONS, { id: 'charmGull' }, { id: 'charmShark' }],
  // Tully the boatwright, Port Barnacle
  port_boat: fittingsAt('port_boat'),
  // Granny Wren, Stiltwick
  stiltwick: [...CONS, { id: 'charmTurtle' }, { id: 'charmKelp' }],
  // Mote, Lanternroot (Dry Deep)
  lanternroot: [...CONS, { id: 'charmMoon' }, { id: 'charmStorm' }],
  // Smith Brakka, Emberroot Forge
  forge: [{ id: 'charmEmber' }, ...fittingsAt('forge')],
};

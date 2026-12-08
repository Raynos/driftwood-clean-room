// Fittings for the Sandpiper: what each one is, where it is sold, from which level, and what it
// changes. Names, icons and descriptions live with the other items (src/data/items.ts); prices
// come from the economy (src/sim/progress/economy.ts) so they stay in minutes of play.
//
// Two first fittings at the camp, cheap enough to buy one before the first sail. Then ten more
// at the boatwright and the forge: three sail tiers (+15% top speed each), a bow lantern, two
// keels, three hull tempers and the diving bell.

export type FitSlot = 'first' | 'sail' | 'lantern' | 'keel' | 'hull' | 'bell';

/** Multipliers on the boat's handling (src/game/boat.ts reads them as `fit`). 1 = unchanged. */
export interface Fit {
  /** top speed */
  speed: number;
  /** turning rate */
  turn: number;
  /** how quickly the hull follows the heading (less drift) */
  grip: number;
  /** acceleration */
  accel: number;
  /** the boost on top of top speed */
  boost: number;
}
export const NO_FIT: Readonly<Fit> = { speed: 1, turn: 1, grip: 1, accel: 1, boost: 1 };

export interface FittingDef {
  id: string;
  slot: FitSlot;
  /** the level it is meant for: its price is set from earnings at this level */
  level: number;
  /** shop id (src/sim/progress/tables.ts SHOPS) */
  shop: string;
  /** must own this first (the tier below) */
  requires?: string;
  /** multipliers it adds (they stack by multiplying) */
  fit: Partial<Fit>;
  /** what it does that is not handling, for the shop line */
  does?: string;
}

/** the sail tiers' gain each */
export const SAIL_TIER = 1.15;

export const FITTINGS: readonly FittingDef[] = [
  // ---- the first two, at Nana's: pick one before you sail
  { id: 'tillerWrap', slot: 'first', level: 2, shop: 'camp', fit: { turn: 1.12 } },
  { id: 'gullPennant', slot: 'first', level: 2, shop: 'camp', fit: { accel: 1.12 } },
  // ---- sails: three tiers
  { id: 'sailTrim', slot: 'sail', level: 4, shop: 'port_boat', fit: { speed: SAIL_TIER } },
  { id: 'sailReef', slot: 'sail', level: 9, shop: 'port_boat', requires: 'sailTrim', fit: { speed: SAIL_TIER } },
  { id: 'bigSail', slot: 'sail', level: 14, shop: 'port_boat', requires: 'sailReef', fit: { speed: SAIL_TIER } },
  // ---- the lantern
  { id: 'boatLantern', slot: 'lantern', level: 5, shop: 'port_boat', fit: {}, does: 'Lights the sea at night' },
  // ---- keels
  { id: 'keelIron', slot: 'keel', level: 6, shop: 'port_boat', fit: { grip: 1.3 } },
  { id: 'keelLead', slot: 'keel', level: 11, shop: 'port_boat', requires: 'keelIron', fit: { grip: 1.25, turn: 1.1 } },
  // ---- hull tempers
  { id: 'hullTar', slot: 'hull', level: 7, shop: 'port_boat', fit: { accel: 1.15 } },
  { id: 'hullCopper', slot: 'hull', level: 13, shop: 'port_boat', requires: 'hullTar', fit: { boost: 1.12 } },
  { id: 'hullStorm', slot: 'hull', level: 17, shop: 'forge', requires: 'hullCopper', fit: { accel: 1.15, boost: 1.12 } },
  // ---- the diving bell
  { id: 'divingBell', slot: 'bell', level: 10, shop: 'port_boat', requires: 'trident', fit: {}, does: 'Drop straight down to the Dry Deep' },
];

export const fittingById = (id: string): FittingDef | undefined => FITTINGS.find((f) => f.id === id);

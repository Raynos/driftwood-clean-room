// Loot tables keyed by enemy id, and the roller.

import type { ItemId } from '../../data/items';
import type { EnemyId } from '../../data/roster';
import { CHARM_DUP_DOLLARS, VALUE, kindOf, type CharmId } from './tables';

/** [item, chance 0..1, min count, max count] */
export type LootRoll = readonly [ItemId, number, number?, number?];

export interface LootTable {
  /** multiplier on the per-level dollar curve */
  dollars: number;
  drops: readonly LootRoll[];
  /** guaranteed charm when the kill is a rare variant */
  rareCharm?: CharmId;
  /** fixed drops the first time a boss or named elite dies */
  first?: { dollars: number; items: readonly { id: ItemId; count: number }[] };
}

/** Sand dollars a normal enemy of a level drops before multipliers (about 2 at L2, 12 at L18). */
export const dollarCurve = (level: number) => 1 + 0.6 * level;

export const DOLLAR_MULT = { rare: 4, elite: 6, boss: 10 } as const;

export const LOOT: Record<EnemyId, LootTable> = {
  // ---- band 1-3
  sandCrab: { dollars: 1, rareCharm: 'charmGold', drops: [['crabShell', 0.35], ['driftwood', 0.12], ['coconut', 0.05]] },
  puddleJelly: { dollars: 0.9, rareCharm: 'charmMoon', drops: [['driftwood', 0.15], ['pearl', 0.03], ['coconut', 0.08]] },
  biscuitGull: { dollars: 1, rareCharm: 'charmGull', drops: [['sailcloth', 0.12], ['driftwood', 0.1], ['coconut', 0.04]] },
  // ---- band 4-6
  barnacleBruiser: { dollars: 1.2, rareCharm: 'charmPearl', drops: [['crabShell', 0.5, 1, 2], ['coral', 0.1], ['pearl', 0.06]] },
  snapjaw: { dollars: 0.8, rareCharm: 'charmShark', drops: [['grilledFish', 0.1], ['coral', 0.08], ['pearl', 0.04]] },
  bilgeDeckhand: { dollars: 1.3, rareCharm: 'charmPearl', drops: [['sailcloth', 0.25], ['driftwood', 0.2], ['gingerFizz', 0.04], ['coconut', 0.05]] },
  pufferpop: { dollars: 0.9, rareCharm: 'charmKelp', drops: [['coral', 0.2], ['bubbleweed', 0.08], ['pearl', 0.04]] },
  lostSailor: { dollars: 1.2, rareCharm: 'charmGhost', drops: [['ghostRope', 0.2], ['sailcloth', 0.15], ['pearl', 0.05]] },
  // ---- band 7-9
  mossSkink: { dollars: 1, rareCharm: 'charmGull', drops: [['driftwood', 0.2], ['coconut', 0.1]] },
  snapvine: { dollars: 0.9, rareCharm: 'charmMoon', drops: [['driftwood', 0.25], ['coconut', 0.12]] },
  lanternJelly: { dollars: 0.9, rareCharm: 'charmMoon', drops: [['coral', 0.2], ['pearl', 0.06], ['bubbleweed', 0.08]] },
  reefEel: { dollars: 1, rareCharm: 'charmKelp', drops: [['coral', 0.3], ['pearl', 0.06], ['grilledFish', 0.08]] },
  cutthroat: { dollars: 1.4, rareCharm: 'charmShark', drops: [['sailcloth', 0.2], ['pearl', 0.06], ['gingerFizz', 0.05], ['coconut', 0.05]] },
  powderMonkey: { dollars: 1.4, rareCharm: 'charmEmber', drops: [['sailcloth', 0.2], ['pearl', 0.05], ['gingerFizz', 0.06], ['coconut', 0.06]] },
  // ---- band 10-12
  tigerfin: { dollars: 1.1, rareCharm: 'charmShark', drops: [['grilledFish', 0.15], ['coral', 0.1], ['pearl', 0.08]] },
  gullCorsair: { dollars: 1.5, rareCharm: 'charmPearl', drops: [['sailcloth', 0.25], ['pearl', 0.08], ['gingerFizz', 0.06]] },
  glowCrawler: { dollars: 1, rareCharm: 'charmTurtle', drops: [['glowcap', 0.35], ['crabShell', 0.25]] },
  lanternMoth: { dollars: 0.8, rareCharm: 'charmStorm', drops: [['glowcap', 0.3], ['stormglass', 0.06]] },
  coralGolem: { dollars: 1.4, rareCharm: 'charmTurtle', drops: [['coral', 0.5, 1, 3], ['pearl', 0.1]] },
  // ---- band 13-15
  cinderCrab: { dollars: 1.1, rareCharm: 'charmEmber', drops: [['obsidian', 0.4], ['crabShell', 0.2]] },
  ashHawk: { dollars: 1, rareCharm: 'charmEmber', drops: [['obsidian', 0.25], ['coconut', 0.06]] },
  keepMarine: { dollars: 1.4, rareCharm: 'charmTurtle', drops: [['stormglass', 0.2], ['ghostRope', 0.1], ['sailcloth', 0.1], ['gingerFizz', 0.05]] },
  boneHound: { dollars: 1, rareCharm: 'charmGull', drops: [['ghostRope', 0.15], ['obsidian', 0.15], ['glowcap', 0.15]] },
  kelpStalker: { dollars: 1.1, rareCharm: 'charmKelp', drops: [['coral', 0.2], ['pearl', 0.08], ['bubbleweed', 0.1], ['grilledFish', 0.08]] },
  // ---- band 16-18
  trenchAngler: { dollars: 1.2, rareCharm: 'charmLure', drops: [['glowcap', 0.3], ['pearl', 0.12], ['bubbleweed', 0.08]] },
  drownedSentinel: { dollars: 1.5, rareCharm: 'charmGold', drops: [['ghostRope', 0.25], ['pearl', 0.15], ['coral', 0.15]] },
  abyssJelly: { dollars: 1.1, rareCharm: 'charmStorm', drops: [['stormglass', 0.2], ['glowcap', 0.2], ['pearl', 0.08]] },
  hollowStalker: { dollars: 1.3, rareCharm: 'charmLure', drops: [['glowcap', 0.35], ['crabShell', 0.3], ['ghostRope', 0.1]] },
  stormWisp: { dollars: 0.9, rareCharm: 'charmStorm', drops: [['stormglass', 0.45, 1, 2]] },
  // ---- bosses and named elites (dollars multiplier applies on repeat kills)
  oldPincer: { dollars: 1, drops: [['crabShell', 0.8, 1, 3], ['pearl', 0.3]], first: { dollars: 30, items: [{ id: 'charmGold', count: 1 }, { id: 'crabShell', count: 3 }] } },
  rustjaw: { dollars: 1, drops: [['crabShell', 1, 2, 4], ['pearl', 0.5]], first: { dollars: 80, items: [{ id: 'anchor', count: 1 }, { id: 'pearl', count: 2 }] } },
  mossKing: { dollars: 1, drops: [['driftwood', 1, 2, 4], ['coconut', 0.5, 1, 2]], first: { dollars: 80, items: [{ id: 'gingerFizz', count: 2 }, { id: 'coral', count: 3 }] } },
  captainScuttle: { dollars: 1, drops: [['sailcloth', 1, 2, 3], ['pearl', 0.6, 1, 2]], first: { dollars: 150, items: [{ id: 'blunderbuss', count: 1 }, { id: 'pearl', count: 3 }] } },
  emberTyrant: { dollars: 1, drops: [['obsidian', 1, 2, 4]], first: { dollars: 120, items: [{ id: 'obsidian', count: 5 }, { id: 'gingerFizz', count: 2 }] } },
  admiralMaw: { dollars: 1, drops: [['stormglass', 1, 1, 3], ['ghostRope', 0.6, 1, 2]], first: { dollars: 200, items: [{ id: 'stormglass', count: 4 }, { id: 'ghostRope', count: 3 }] } },
  pearlWarden: { dollars: 1, drops: [['pearl', 1, 2, 4]], first: { dollars: 250, items: [{ id: 'charmPearl', count: 1 }, { id: 'pearl', count: 5 }] } },
  hollowMother: { dollars: 1, drops: [['glowcap', 1, 2, 4], ['ghostRope', 0.5]], first: { dollars: 150, items: [{ id: 'charmLure', count: 1 }, { id: 'glowcap', count: 4 }] } },
  galeRider: { dollars: 1, drops: [['stormglass', 1, 2, 4]], first: { dollars: 250, items: [{ id: 'stormglass', count: 6 }, { id: 'gingerFizz', count: 3 }] } },
  oldHunger: { dollars: 1, drops: [['pearl', 1, 3, 5]], first: { dollars: 400, items: [{ id: 'charmCrown', count: 1 }, { id: 'pearl', count: 6 }] } },
};

const FALLBACK: LootTable = { dollars: 1, drops: [['coconut', 0.05]] };

export interface DeathInfo { defId: string; level: number; rare: boolean; elite: boolean; boss: boolean }
export interface Drop { dollars: number; items: { id: ItemId; count: number }[] }

/** Unique items (charms, weapons) the player already owns turn into dollars. */
function dupDollars(id: ItemId): number {
  return Math.round((VALUE[id] ?? 300) * CHARM_DUP_DOLLARS);
}

const isUnique = (id: ItemId) => {
  const k = kindOf(id);
  return k === 'charm' || k === 'weapon' || k === 'key' || k === 'boat';
};

/**
 * Roll a kill's loot. `owns` lets duplicates of unique items convert to dollars.
 * `dollarMult` is the player's loot-dollar multiplier (charms).
 */
export function rollLoot(e: DeathInfo, first: boolean, rand: () => number, owns: (id: ItemId) => boolean, dollarMult = 1): Drop {
  const t = (LOOT as Record<string, LootTable>)[e.defId] ?? FALLBACK;
  const items: { id: ItemId; count: number }[] = [];
  let extra = 0;
  const add = (id: ItemId, count: number) => {
    if (count <= 0) return;
    if (isUnique(id)) {
      if (owns(id) || items.some((i) => i.id === id)) extra += dupDollars(id);
      else items.push({ id, count: 1 });
      return;
    }
    const have = items.find((i) => i.id === id);
    if (have) have.count += count;
    else items.push({ id, count });
  };

  // dollars
  let mult = t.dollars;
  if (e.boss) mult *= DOLLAR_MULT.boss;
  else if (e.elite) mult *= DOLLAR_MULT.elite;
  else if (e.rare) mult *= DOLLAR_MULT.rare;
  let dollars = dollarCurve(e.level) * mult * (0.8 + 0.4 * rand());

  // regular drops; elites and bosses roll twice, rares once more
  const rolls = e.boss || e.elite ? 2 : e.rare ? 2 : 1;
  for (let r = 0; r < rolls; r++) {
    for (const [id, chance, min = 1, max = min] of t.drops) {
      if (rand() < chance) add(id, min + Math.floor(rand() * (max - min + 1)));
    }
  }

  if (e.rare && t.rareCharm) add(t.rareCharm, 1);

  if (first && t.first) {
    dollars += t.first.dollars;
    for (const it of t.first.items) add(it.id, it.count);
  }

  return { dollars: Math.max(0, Math.round((dollars + extra) * dollarMult)), items };
}

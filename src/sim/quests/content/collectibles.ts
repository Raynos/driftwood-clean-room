// Collectibles in every corner and on every layer: message bottles, golden shells,
// vistas and caches. Rewards are modest; finishing a set pays out.

import { block } from '../../../story';
import type { CollectKind } from '../../api';
import { pin } from '../../../world/layout';
import type { At, Grant, InteractDef } from '../types';

// ---- 24 letters from Marin, in bottles -------------------------------------------------------

const LETTERS = block('letters');
/** where they lie, in the order of script/letters.txt: 16 on the islands, 4 under water, 4 in the Dry Deep */
const BOTTLE_AT: At[] = [
  [-111, 94, 'land'], [-7, 127, 'land'], [-192, 48, 'land'], [-215, -10, 'land'], [-124, -87, 'land'], [-87.4, -38, 'land'],
  [28, -188, 'land'], [31, -130, 'land'], [86, -63, 'land'], [46, 114, 'land'], [-25, 174, 'land'], [-212, -215, 'land'],
  [210, -211, 'land'], [220, 219, 'land'], [-215, 198, 'land'], [146, 30, 'land'], [-59, 141, 'shelf'], [-85, -76, 'shelf'],
  [58, 181, 'shelf'], [140, 200, 'massif'], [-180, -40, 'deep'], [60, -90, 'deep'], [83, 94, 'deep'], [-197, 212, 'deep'],
];

// ---- 40 golden shells ------------------------------------------------------------------------

const SHELL_AT: At[] = [
  // surface (18)
  [-95, 120, 'land'], [-55, 85, 'land'], [-142, 67, 'tidal'], [-154, 66.5, 'land'], [-232, 3, 'land'], [-136, -104, 'land'],
  [-56, -50, 'tidal'], [-22.2, -211.2, 'land'], [37, -201, 'land'], [89, -60, 'land'], [184, -16, 'land'], [244, 38, 'land'],
  [95, 105, 'land'], [20, 200, 'land'], [-41, 232, 'land'], [-209, -211, 'land'], [217, -218, 'land'], [-205, 208, 'land'],
  // the sea (10)
  [-113, 133, 'shelf'], [-202, -25, 'shelf'], [-115, -157, 'shelf'], [-34, -35, 'shelf'], [56, -212, 'shelf'],
  [78, -62, 'shelf'], [46, 158, 'shelf'], [121, 66, 'shelf'], [194, 171, 'massif'], [60, 198, 'shelf'],
  // the Dry Deep (12)
  [-66, 113, 'deep'], [-126, 32, 'deep'], [-200, -100, 'deep'], [-99, -199, 'deep'], [3, -158, 'deep'], [90, -190, 'deep'],
  [220, -120, 'deep'], [210, 60, 'deep'], [54, 23, 'deep'], [30, 200, 'deep'], [-150, 160, 'deep'], [-40, -60, 'deep'],
];

const SHELL_PAYS = { land: 10, tidal: 15, shelf: 20, massif: 35, deep: 35 } as const;

// ---- 10 vistas (data.name) -------------------------------------------------------------------

const VISTA_AT: [string, At, string][] = [
  ['vista_lookout', [-93, 81.65, 'land'], 'Driftwood Lookout'], // on the deck itself: its corner is a railing
  ['vista_lighthouse', [-130.6, -140, 'land'], 'The Lighthouse Brow'], // beside the tower: 5 m east is its roof
  ['vista_summit', [208, 0, 'land'], 'Rim of Emberpeak'],
  ['vista_mossback', [-29, 220, 'land'], 'Mossback Spire'],
  ['vista_skull', [101, -73, 'land'], "Skull Cove's Brow"],
  ['vista_portgate', [1, -244, 'land'], 'Port Barnacle North Gate'],
  ['vista_teeth', [208, -215.5, 'land'], "The Kraken's Jaw"],
  ['vista_stormwatch', [-218, -211, 'land'], 'Stormwatch Point'],
  ['vista_keep', [163, -150, 'deep'], 'Under the Whirlpool'],
  ['vista_throne', [2, 75, 'deep'], 'Terraces of the Throne'],
];

// ---- 16 caches -------------------------------------------------------------------------------

const CACHE_AT: [At, number, Grant[], string][] = [
  // under water
  [[-146, 77, 'shelf'], 30, [{ item: 'bubbleweed', count: 2 }], 'sands_reef'],
  [[80, 50, 'shelf'], 60, [{ item: 'coral', count: 3 }], 'coral_ledge'],
  [[217, 182, 'massif'], 140, [{ item: 'pearl', count: 2 }], 'kelpshelf'],
  [[-116, -66, 'shelf'], 50, [{ item: 'crabShell', count: 3 }], 'shoals_drop'],
  // only reachable at low tide
  [[-180, 60, 'tidal'], 45, [{ item: 'ghostRope' }], 'marigold_stern'],
  [[-74, -29, 'tidal'], 40, [{ item: 'pearl' }], 'shoals_flat'],
  [[72, 88, 'tidal'], 70, [{ item: 'coral', count: 2 }], 'halo_lagoon'],
  [[-214.4, -26, 'tidal'], 40, [{ item: 'grilledFish', count: 2 }], 'stilt_reef'],
  // the Dry Deep
  [[-195, 194, 'deep'], 160, [{ item: 'glowcap', count: 3 }], 'hollow'],
  [[200, -205, 'deep'], 170, [{ item: 'stormglass', count: 2 }], 'quarry'],
  [[22, -118, 'deep'], 110, [{ item: 'ghostRope', count: 2 }], 'fleet'],
  [[85, 66, 'deep'], 130, [{ item: 'obsidian', count: 2 }], 'bonefields'],
  [[-159, -27, 'deep'], 100, [{ item: 'glowcap', count: 2 }], 'falls'],
  // surface
  [[0, 205, 'land'], 80, [{ item: 'gingerFizz' }], 'mossback_ruins'],
  [[87, -80, 'land'], 90, [{ item: 'pearl' }], 'skull'],
  [[243, 0, 'land'], 120, [{ item: 'obsidian', count: 2 }], 'ember_ledge'],
];

export const BOTTLES: InteractDef[] = BOTTLE_AT.map((at, i) => ({
  id: `bottle_${String(i + 1).padStart(2, '0')}`, kind: 'bottle', at: pin(at), prompt: 'Read', collect: 'bottle', xp: 15, data: { text: LETTERS[i].say, voice: LETTERS[i].id },
}));

export const SHELLS: InteractDef[] = SHELL_AT.map((at, i) => ({
  id: `shell_${String(i + 1).padStart(2, '0')}`, kind: 'shell', at: pin(at), prompt: 'Take', collect: 'shell', dollars: SHELL_PAYS[at[2]], // (a shell from the floor of the sea is worth the dive)
}));

export const VISTAS: InteractDef[] = VISTA_AT.map(([id, at, name]) => ({
  id, kind: 'vista', at: pin(at), prompt: 'Take in the view', radius: 3, collect: 'vista', xp: 60, data: { name },
}));

export const CACHES: InteractDef[] = CACHE_AT.map(([at, dollars, give, name]) => ({
  id: `cache_${name}`, kind: 'cache', at: pin(at), prompt: 'Open', collect: 'cache', dollars, give,
}));

export const COLLECTIBLES: InteractDef[] = [...BOTTLES, ...SHELLS, ...VISTAS, ...CACHES];

/** Paid once when the last one of a kind is found. */
export const SET_REWARDS: Record<CollectKind, { dollars: number; items: Grant[]; toast: string }> = {
  bottle: { dollars: 200, items: [{ item: 'charmMoon' }], toast: 'All twenty-four letters. The last one smells of lamp oil.' },
  shell: { dollars: 300, items: [{ item: 'charmPearl' }], toast: 'All forty golden shells! They chime together into a Pearl of Plenty.' },
  vista: { dollars: 250, items: [{ item: 'charmGull' }], toast: 'Every view in the archipelago. A gull feather drifts down to you.' },
  cache: { dollars: 600, items: [{ item: 'pearl', count: 5 }], toast: 'Every cache found. Pirates everywhere are checking their maps.' },
};

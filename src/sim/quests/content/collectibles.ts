// Collectibles in every corner and on every layer: message bottles, golden shells,
// vistas and caches. Rewards are modest; finishing a set pays out.

import type { CollectKind } from '../../api';
import { pin } from '../../../world/layout';
import type { At, Grant, InteractDef } from '../types';

// ---- 24 message bottles (data.text: two lines) ----------------------------------------------

const BOTTLE_TEXT: [At, string][] = [
  // surface
  [[-111, 94, 'land'], 'Day 40. Still on this island. Made friends with a coconut.\nThe coconut has stopped talking to me.'],
  [[-7, 127, 'land'], 'To whoever finds this: the hammock at Twin Palms is MINE.\nI will know if you have used it.'],
  [[-192, 48, 'land'], 'The Marigold went down with her lamp lens and her cook.\nThe lens we could replace. The cook made pies.'],
  [[-215, -10, 'land'], 'Stiltwick rule one: never ask Granny Wren her age.\nRule two: never let her see you not eating.'],
  [[-124, -87, 'land'], 'The lamp on Lighthouse Rock always pointed at the sea.\nOne night it pointed at the Crown Stones instead.'],
  [[-68, -48, 'land'], 'The gulls on the Shoals steal anything shiny.\nSo far: two rings, a spoon, and my dignity.'],
  [[28, -188, 'land'], 'Port Barnacle is a free port.\nThe mooring fees are not.'],
  [[31, -130, 'land'], 'Turtle Rock blinked at me.\nI have stopped drinking. Turtle Rock has not stopped blinking.'],
  [[86, -63, 'land'], 'Skull Cove: X marks the spot.\nAlso the other spot, the wrong spot, and the trap.'],
  [[46, 114, 'land'], 'The lagoon at Halo Atoll is so clear you can see the sky in it.\nAnd something under the sky, looking up.'],
  [[-25, 174, 'land'], "Mossback's jungle is lovely. Mossback's plants are hungry.\nDo not smell the big red flowers."],
  [[-212, -215, 'land'], 'Stormwatch: where the storms are born.\nI was there for one birth. It cried thunder.'],
  [[210, -211, 'land'], "Nobody sails to Kraken's Teeth twice.\nI've sailed here three times. I am very lost."],
  [[220, 219, 'land'], 'The bell at Last Light rang every night for a hundred years.\nThen the anglers came, and it stopped.'],
  [[-215, 198, 'land'], 'Gerald, if you find this, come home.\nThe coconut misses you. -- G.'],
  [[146, 30, 'land'], 'Emberpeak smokes when it is thinking.\nIt has been thinking a lot lately.'],
  // the sea
  [[-59, 141, 'shelf'], "If you're reading this under water, you've got a breather.\nOr very good lungs. Either way: hello!"],
  [[-85, -76, 'shelf'], "The floor of the sea isn't the floor. There's sky under it.\nNobody believes me. I'm writing it down anyway."],
  [[58, 181, 'shelf'], 'Lost: one pearl, size of a gull egg, smells of clam.\nReward: eternal gratitude, and a fish.'],
  [[140, 200, 'massif'], 'The kelp out here grows down, toward the dark.\nIt knows something.'],
  // the Dry Deep
  [[-180, -40, 'deep'], 'A note for the folk up top: your sea is leaking.\nSincerely, the folk down here.'],
  [[60, -90, 'deep'], 'Every ship the Maelstrom swallowed ends up here.\nMine has a duck figurehead. Please return it.'],
  [[83, 94, 'deep'], 'The bones here are older than the sea.\nSomething ate the something that was this big.'],
  [[-197, 212, 'deep'], "If you see pretty lights in Anglers' Hollow, don't follow them.\nIf you're reading this, you followed them."],
];

// ---- 40 golden shells ------------------------------------------------------------------------

const SHELL_AT: At[] = [
  // surface (18)
  [-95, 120, 'land'], [-55, 85, 'land'], [-142, 67, 'tidal'], [-154, 66.5, 'land'], [-232, 3, 'land'], [-136, -104, 'land'],
  [-79, -64, 'tidal'], [-24, -211, 'land'], [37, -201, 'land'], [89, -60, 'land'], [184, -16, 'land'], [244, 38, 'land'],
  [95, 105, 'land'], [20, 200, 'land'], [-41, 232, 'land'], [-209, -211, 'land'], [217, -218, 'land'], [-205, 208, 'land'],
  // the sea (10)
  [-113, 133, 'shelf'], [-202, -25, 'shelf'], [-126, -164, 'shelf'], [-34, -35, 'shelf'], [56, -212, 'shelf'],
  [78, -62, 'shelf'], [46, 158, 'shelf'], [121, 66, 'shelf'], [194, 171, 'massif'], [60, 198, 'shelf'],
  // the Dry Deep (12)
  [-63, 117, 'deep'], [-126, 32, 'deep'], [-200, -100, 'deep'], [-99, -199, 'deep'], [3, -158, 'deep'], [90, -190, 'deep'],
  [220, -120, 'deep'], [210, 60, 'deep'], [54, 23, 'deep'], [30, 200, 'deep'], [-150, 160, 'deep'], [-40, -60, 'deep'],
];

// ---- 10 vistas (data.name) -------------------------------------------------------------------

const VISTA_AT: [string, At, string][] = [
  ['vista_lookout', [-95, 78, 'land'], 'Driftwood Lookout'],
  ['vista_lighthouse', [-125, -146, 'land'], 'The Lighthouse Brow'],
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
  [[-51, -41, 'tidal'], 40, [{ item: 'pearl' }], 'shoals_flat'],
  [[72, 88, 'tidal'], 70, [{ item: 'coral', count: 2 }], 'halo_lagoon'],
  [[-218, -27, 'tidal'], 40, [{ item: 'grilledFish', count: 2 }], 'stilt_reef'],
  // the Dry Deep
  [[-195, 194, 'deep'], 160, [{ item: 'glowcap', count: 3 }], 'hollow'],
  [[200, -205, 'deep'], 170, [{ item: 'stormglass', count: 2 }], 'quarry'],
  [[22, -118, 'deep'], 110, [{ item: 'ghostRope', count: 2 }], 'fleet'],
  [[85, 66, 'deep'], 130, [{ item: 'obsidian', count: 2 }], 'bonefields'],
  [[-150, -20, 'deep'], 100, [{ item: 'glowcap', count: 2 }], 'falls'],
  // surface
  [[0, 205, 'land'], 80, [{ item: 'gingerFizz' }], 'mossback_ruins'],
  [[87, -80, 'land'], 90, [{ item: 'pearl' }], 'skull'],
  [[243, 0, 'land'], 120, [{ item: 'obsidian', count: 2 }], 'ember_ledge'],
];

export const BOTTLES: InteractDef[] = BOTTLE_TEXT.map(([at, text], i) => ({
  id: `bottle_${String(i + 1).padStart(2, '0')}`, kind: 'bottle', at: pin(at), prompt: 'Read', collect: 'bottle', xp: 15, data: { text },
}));

export const SHELLS: InteractDef[] = SHELL_AT.map((at, i) => ({
  id: `shell_${String(i + 1).padStart(2, '0')}`, kind: 'shell', at: pin(at), prompt: 'Take', collect: 'shell', dollars: 10,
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
  bottle: { dollars: 200, items: [{ item: 'charmMoon' }], toast: 'Every message read. Someone, somewhere, feels heard.' },
  shell: { dollars: 300, items: [{ item: 'charmPearl' }], toast: 'All forty golden shells! They chime together into a Pearl of Plenty.' },
  vista: { dollars: 250, items: [{ item: 'charmGull' }], toast: 'Every view in the archipelago. A gull feather drifts down to you.' },
  cache: { dollars: 600, items: [{ item: 'pearl', count: 5 }], toast: 'Every cache found. Pirates everywhere are checking their maps.' },
};

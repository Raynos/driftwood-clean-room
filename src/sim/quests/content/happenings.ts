// Happenings: dynamic world events, one at a time, every few minutes, suited to where
// the player is and how strong they are. Logic lives in ../happenings.ts.

import { pin } from '../../../world/layout';
import type { HappeningDef } from '../types';

const CHART_HAPPENINGS: HappeningDef[] = [
  {
    id: 'storm_front', type: 'storm', name: 'Storm Front', layer: 'surface', duration: 150, minLevel: 4,
    text: 'A storm is rolling in over {site}. Ride it out at sea!',
    successText: 'You rode out the storm! The sea glitters like nothing happened.',
    failText: 'The storm blew past without you.',
    sites: [{ id: 'open_sea', name: 'the open sea', band: [4, 20] }],
  },
  {
    // a two-minute rescue: the drowned have caught a sailor in the surf; two waves to pull them out
    id: 'ghost_tide', type: 'ghosts', name: 'Ghost Tide', layer: 'surface', duration: 120, night: true, waves: 2, perWave: 4,
    text: 'Cold lanterns are walking up out of the surf at {site}, and they have caught a sailor. Two waves: pull them out!',
    successText: 'The ghost tide ebbs and the sailor is safe. The lost ones are at rest, for tonight.',
    failText: 'The ghost tide slips back into the sea, and the sailor washes up cold and cross.',
    sites: [
      { id: 'driftwood_west', name: 'the Driftwood beach', at: [-110, 97, 'land'], band: [2, 4], enemies: ['lostSailor'] },
      { id: 'lighthouse_south', name: 'the Strand', at: [-150.5, -98, 'land'], band: [4, 6], enemies: ['lostSailor'] },
      // (not at the wreck: Bosun Rustjaw comes home there every five minutes, and a boss breaks a happening up)
      { id: 'shoals_islet', name: 'the Gullwing Shoals', at: [-73, -45, 'land'], band: [5, 7], enemies: ['lostSailor'] },
      { id: 'stiltwick_beach', name: 'the Stiltwick shore', at: [-213, -12, 'land'], band: [5, 7], enemies: ['lostSailor'] },
      { id: 'mossback_beach', name: 'the Mossback shore', at: [-25, 177, 'land'], band: [7, 9], enemies: ['lostSailor'] },
      { id: 'port_beach', name: 'the Port Barnacle strand', at: [28, -190, 'land'], band: [8, 11], enemies: ['lostSailor'] },
      { id: 'ember_beach', name: 'the Emberpeak landing', at: [148, 28, 'land'], band: [13, 15], enemies: ['lostSailor'] },
      { id: 'lastlight', name: 'Last Light', at: [225, 221, 'land'], band: [16, 18], enemies: ['lostSailor'] },
    ],
  },
  {
    id: 'pirate_raid', type: 'raid', name: 'Raid!', layer: 'any', duration: 150, waves: 2, perWave: 4,
    text: 'Raiders are storming {site}! Drive them off!',
    successText: 'The raiders flee! The townsfolk cheer, and somebody bakes you something.',
    failText: 'The raiders made off with the good spoons.',
    sites: [
      { id: 'camp', name: 'Castaway Camp', at: [-70, 103, 'land'], band: [2, 4], enemies: ['bilgeDeckhand'] },
      { id: 'stiltwick', name: 'Stiltwick', at: [-224, -4, 'land'], band: [4, 7], enemies: ['bilgeDeckhand', 'bilgeDeckhand', 'barnacleBruiser'] },
      { id: 'port', name: 'Port Barnacle', at: [0, -200, 'land'], band: [8, 13], enemies: ['cutthroat', 'powderMonkey', 'gullCorsair'] },
      { id: 'lanternroot', name: 'Lanternroot', at: [-80, 95, 'deep'], band: [12, 16], enemies: ['keepMarine', 'glowCrawler'] },
    ],
  },
  {
    id: 'feeding_frenzy', type: 'swarm', name: 'Feeding Frenzy', layer: 'any', duration: 100, waves: 2, perWave: 3,
    text: 'Something hungry is circling {site}. Drive it off before it eats everything!',
    successText: 'The swarm scatters. Lunch is saved.',
    failText: 'The swarm ate everything and left. Rude.',
    sites: [
      { id: 'camp_gulls', name: "Nana's kitchen", at: [-70, 103, 'land'], band: [1, 3], enemies: ['biscuitGull'] },
      { id: 'dune_moths', name: 'the Shell Dunes', at: [-15, 170, 'deep'], band: [10, 12], enemies: ['lanternMoth'] },
      { id: 'ember_hawks', name: 'the Emberpeak landing', at: [150, 22, 'land'], band: [13, 15], enemies: ['ashHawk'] },
      { id: 'quarry_wisps', name: 'the Stormglass Quarry', at: [200, -150, 'deep'], band: [16, 18], enemies: ['lanternMoth'] },
    ],
  },
  {
    id: 'low_tide_dig', type: 'dig', name: 'Low-Tide Treasure', layer: 'surface', duration: 200, needsLowTide: true,
    text: 'The tide is out and something glints in the sand at {site}. Dig before the sea comes back!',
    successText: 'Every spot dug! Your pockets are full of sand and treasure.',
    failText: 'The sea rushed back in over the last of the treasure.',
    sites: [
      { id: 'sands', name: 'the Stepping Sands', at: [-131, 74, 'tidal'], band: [1, 20], spots: [[-128, 74, 'tidal'], [-135, 78, 'tidal'], [-130, 65, 'tidal'], [-143, 72, 'tidal']] },
      { id: 'shoals', name: 'the Gullwing Shoals', at: [-67, -28, 'tidal'], band: [1, 20], spots: [[-70, -24, 'tidal'], [-61, -29, 'tidal'], [-76, -31, 'tidal'], [-66, -33, 'tidal']] },
    ],
  },
  {
    id: 'flying_fish_race', type: 'race', name: 'Flying-Fish Race', layer: 'surface', duration: 100, needsItem: 'boat',
    text: 'A school of flying fish wants a race! Sail through every ring around {site}.',
    successText: 'You beat the flying fish! They sulk, then race you again anyway.',
    failText: 'The flying fish win. They are very smug about it.',
    sites: [
      { id: 'south', name: 'Twin Palms', band: [1, 20], rings: [[-40, 140], [-31, 148], [8, 147], [28, 140], [22, 112], [5, 95], [-24, 100], [-43, 121]] },
      { id: 'west', name: 'the Gullwing Shoals', band: [1, 20], rings: [[-105, 45], [-100, 15], [-100, -15], [-110, -45], [-100, -80], [-75, -92], [-45, -85], [-35, -60]] },
      { id: 'north', name: 'Port Barnacle', band: [1, 20], rings: [[-60, -150], [-41, -167], [-61, -190], [-75, -210], [-95, -190], [-100, -165], [-85, -140], [-60, -130]] },
    ],
  },
  {
    id: 'whale_song', type: 'whale', name: 'Whale Song', layer: 'deep', duration: 120, minLevel: 10,
    text: 'A sky-whale is swimming over {site}. Listen for where it sings!',
    successText: 'You found what the whale left behind. Somewhere above, it hums goodbye.',
    failText: "The whale's gift sank into the sand. Maybe next time.",
    sites: [{ id: 'deep', name: 'the Dry Deep', band: [10, 20] }],
  },
];
/** the sites and dig spots stand with their islands; the race's rings are out on the open sea */
export const HAPPENINGS: HappeningDef[] = CHART_HAPPENINGS.map((h) => ({
  ...h, sites: h.sites.map((s) => ({ ...s, ...(s.at ? { at: pin(s.at) } : {}), ...(s.spots ? { spots: s.spots.map((p) => pin(p)) } : {}) })),
}));

// Set pieces, quest objects, tide bells, signs, campfires and the bounty board.
// Collectibles (bottles, shells, vistas, caches) live in collectibles.ts.

import { placed } from '../positions';
import type { At, Grant, InteractDef } from '../types';
import { TRAVEL_INTERACTABLES } from './traversal';

const SHARDS = ['shardWreck', 'shardStorm', 'shardPearl'] as const;

// ---- main quest set pieces ---------------------------------------------------------------

const MAIN_OBJECTS: InteractDef[] = [
  // (the planks keep 40 m and more from Old Pincer's tidepool: tests/combat-rules.test.ts)
  // mq02: three planks on Driftwood's beaches and the sailcloth in the gull nest on the lookout
  { id: 'plank_1', kind: 'pickup', at: [-90, 66, 'land'], prompt: 'Take', give: [{ item: 'driftwood' }], visibleWhen: { active: 'mq02_boat' } },
  { id: 'plank_2', kind: 'pickup', at: [-58.5, 72.5, 'land'], prompt: 'Take', give: [{ item: 'driftwood' }], visibleWhen: { active: 'mq02_boat' } },
  { id: 'plank_3', kind: 'pickup', at: [-48, 91, 'land'], prompt: 'Take', give: [{ item: 'driftwood' }], visibleWhen: { active: 'mq02_boat' } },
  {
    id: 'sailcloth_nest', kind: 'questItem', at: [-91, 82, 'land'], prompt: 'Take', give: [{ item: 'sailcloth' }],
    visibleWhen: { active: 'mq02_boat' }, toast: 'You pry the sailcloth out of the nest. The gull is furious.', data: { model: 'gullNest' },
  },
  // mq04: tide bells (the Stepping Sands one is the quest's) and the captain's chest in the Marigold
  {
    id: 'bell_sands', kind: 'tideBell', at: [-126, 81, 'tidal'], prompt: 'Ring', radius: 2.5,
    enabledWhen: { items: ['tideBell'] }, deny: 'The bell has no clapper. Keeper Fitch might have one.',
  },
  {
    id: 'chest_marigold', kind: 'chest', at: [-170.5, 53.5, 'tidal'], prompt: 'Open', radius: 2,
    enabledWhen: { killed: 'rustjaw' }, deny: 'Bosun Rustjaw is still guarding the hold.',
    give: [{ item: 'lens' }, { item: 'shardWreck' }], dollars: 60,
    toast: "Marin's coat. In one pocket, a lighthouse lens. In the other, a piece of a crown.",
    data: { model: 'captainsChest' },
  },
  // mq05: the lighthouse lamp is up in the lamp room, and this is the door to it: the scene (shots/story.ts THE_BEAM) climbs the tower
  {
    id: 'lighthouse_lamp', kind: 'door', at: [-125.8, -136.4, 'land'], prompt: 'Climb up and set the lens', radius: 2,
    enabledWhen: { active: 'mq05_lamp', items: ['lens'] }, deny: 'The great lamp is dark. It needs a lens.',
    take: [{ item: 'lens' }], flags: ['lighthouse_lit'], emit: 'lighthouse:lit',
    toast: 'The lamp blazes! The beam swings round... and points straight down.', data: { model: 'none', name: 'Lighthouse lamp' },
  },
  // mq06: four ghost-net anchors round one great ray (SKIMMER_HELD), on the saddle of the reef north of Halo Atoll
  ...([[58, 49], [80, 54], [61, 44], [74, 50]] as const).map(([x, z], i): InteractDef => ({
    id: `net_${i + 1}`, kind: 'net', at: [x, z, 'shelf'], prompt: 'Cut', radius: 2.5,
    enabledWhen: { active: 'mq06_skimmer' }, deny: 'Old ghost net, anchored fast. Best leave it for now.',
    visibleWhen: { notDone: 'mq06_skimmer' }, toast: i === 3 ? undefined : 'Snip! The net sags.',
  })),
  // mq08: three great lanterns in the Dry Deep
  {
    id: 'beacon_falls', kind: 'lamp', at: [-140, -10, 'deep'], prompt: 'Light', radius: 3, enabledWhen: { active: 'mq08_beacons' },
    deny: 'A great lantern, cold and dark. Elder Lumen knows how to light it.', flags: ['beacon_falls'],
    toast: 'The lantern at Glasswater Falls roars alight!', data: { name: 'Glasswater Lantern', model: 'greatLantern' },
  },
  {
    id: 'beacon_kelp', kind: 'lamp', at: [-150, -150, 'deep'], prompt: 'Light', radius: 3, enabledWhen: { active: 'mq08_beacons' },
    deny: 'A great lantern, cold and dark. Elder Lumen knows how to light it.', flags: ['beacon_kelp'],
    toast: 'The lantern in the Standing Kelp roars alight!', data: { name: 'Kelpwood Lantern', model: 'greatLantern' },
  },
  {
    id: 'beacon_dunes', kind: 'lamp', at: [-15, 170, 'deep'], prompt: 'Light', radius: 3, enabledWhen: { active: 'mq08_beacons' },
    deny: 'A great lantern, cold and dark. Elder Lumen knows how to light it.', flags: ['beacon_dunes'],
    toast: 'The lantern on the Shell Dunes roars alight!', data: { name: 'Dune Lantern', model: 'greatLantern' },
  },
  // mq11: the Ember Heart appears in the caldera when Cindermaw dies; the forge at Emberroot
  {
    id: 'ember_heart', kind: 'questItem', at: [213, 5, 'land'], prompt: 'Take', radius: 2.5, give: [{ item: 'emberHeart' }],
    visibleWhen: { killed: 'emberTyrant', active: 'mq11_ember' }, toast: "The Ember Heart. It's warm, and it beats.", data: { model: 'emberHeart' },
  },
  {
    id: 'forge_emberroot', kind: 'forge', at: [165, 22, 'deep'], prompt: 'Feed the forge', radius: 3,
    enabledWhen: { active: 'mq11_ember', items: ['emberHeart'] }, deny: 'The forge is banked low. Brakka needs a heart for it.',
    take: [{ item: 'emberHeart' }], flags: ['forge_lit'],
    toast: 'The forge roars white!', data: { model: 'forge' },
  },
  // mq13: the Throne of Tides (the reach is the whole seat, from any side: its middle is inside the stone)
  {
    id: 'throne_tides', kind: 'throne', at: [0, 0, 'deep'], prompt: 'Set the shards', radius: 7,
    enabledWhen: { step: ['mq13_crown', 1], items: SHARDS }, deny: 'The wall of water will not open. Only the whole crown opens it.',
    take: SHARDS.map((item) => ({ item })), flags: ['crown_set'], emit: 'crown:set',
    toast: 'The weight moves. Something underneath wakes up.', data: { model: 'throne' },
  },
];

// ---- tide bells elsewhere ------------------------------------------------------------------

const BELLS: InteractDef[] = [
  { id: 'bell_atoll', kind: 'tideBell', at: [70, 105, 'land'], prompt: 'Ring', radius: 2.5, enabledWhen: { items: ['tideBell'] }, deny: 'The bell has no clapper. Keeper Fitch might have one.', onPad: true },
  { id: 'bell_lastlight', kind: 'tideBell', at: [224, 224, 'land'], prompt: 'Ring', radius: 2.5, enabledWhen: { items: ['tideBell'] }, deny: 'The bell has no clapper. Keeper Fitch might have one.' },
  { id: 'bell_stiltwick', kind: 'tideBell', at: [-226, 2, 'land'], prompt: 'Ring', radius: 2.5, enabledWhen: { items: ['tideBell'] }, deny: 'The bell has no clapper. Keeper Fitch might have one.', onPad: true },
];

// ---- side quest objects ----------------------------------------------------------------------

const SIDE_OBJECTS: InteractDef[] = [
  // Gerald Is Missing
  { id: 'clue_gerald_1', kind: 'questItem', at: [-212, 192, 'land'], prompt: 'Inspect', visibleWhen: { active: 'sq_gerald' }, toast: 'Tiny, dignified footprints, heading east into the surf.', data: { name: 'Tiny footprints' } },
  { id: 'clue_gerald_2', kind: 'questItem', at: [-136, 70, 'tidal'], prompt: 'Inspect', visibleWhen: { step: ['sq_gerald', 1] }, toast: 'A sandcastle. Crab-built. Its tiny flag points toward Castaway Camp.', data: { name: 'A very small sandcastle' } },
  // Race the Tide: stilt-oysters on the reef, bared only at low tide
  ...([[-212, -24], [-238, -24], [-213, 16]] as const).map(([x, z], i): InteractDef => ({
    id: `oyster_${i + 1}`, kind: 'pickup', at: [x, z, 'tidal'], prompt: 'Pick', // (their pearls are paid at the end: a race lost and run again paid them over and over)
    visibleWhen: { step: ['sq_tide_race', 1], lowTide: true }, toast: 'A stilt-oyster! Something rattles inside.', data: { name: 'Stilt-oyster' },
  })),
  // Ghost Light: Amos's lantern, only there at night
  { id: 'amos_lantern', kind: 'questItem', at: [-121, -90, 'land'], prompt: 'Take', visibleWhen: { active: 'sq_ghost', night: true }, toast: 'The lantern is ice cold. Somewhere behind you, someone sighs.', data: { name: 'Cold lantern' } },
  // giant clams on the Coral Gardens shelf: a pearl each, for whoever dives
  ...([[30, 71], [42, 148], [113, 135], [112, 74], [96, 150]] as const).map(([x, z], i): InteractDef => ({
    id: `clam_${i + 1}`, kind: 'pickup', at: [x, z, 'shelf'], prompt: 'Pry open', give: [{ item: 'pearl' }],
    toast: 'The clam yawns. You take the pearl before it changes its mind.', data: { model: 'giantClam' },
  })),
  // wild glowcaps in the Dry Deep
  ...([[-110, -30], [-170, -10], [-43, 149], [6, 185], [-133, 131], [-49, 60]] as const).map(([x, z], i): InteractDef => ({
    id: `glowcap_${i + 1}`, kind: 'pickup', at: [x, z, 'deep'], prompt: 'Pick', give: [{ item: 'glowcap' }], toast: 'A glowcap, and it goes on glowing.',
    data: { model: 'glowcap' },
  })),
  // Afraid of the Dark
  { id: 'clue_dim_1', kind: 'questItem', at: [-167, -134, 'deep'], prompt: 'Search', visibleWhen: { active: 'sq_dim' }, toast: 'Scorched kelp. Something small and warm rolled east, toward the Drowned Fleet.', data: { name: 'Scorched kelp' } },
  { id: 'clue_dim_2', kind: 'questItem', at: [40, -100, 'deep'], prompt: 'Search', visibleWhen: { step: ['sq_dim', 1] }, toast: 'Tiny glowing footprints. And big, heavy, coral ones. Something picked the spark up.', data: { name: 'Glowing footprints' } },
  // X Marks the Spot (Skull Cove)
  {
    id: 'skull_map', kind: 'sign', at: [91, -66, 'land'], prompt: 'Read', onPad: true,
    data: { name: 'Scratched map', text: "SKULL COVE. KEEP OUT. Scratched underneath: 'one by the tide, one by the bones, one by the sky'." },
  },
  { id: 'lever_skull_1', kind: 'lever', at: [97, -56, 'land'], prompt: 'Pull', enabledWhen: { step: ['sq_skull', 1] }, deny: "It won't budge. You don't know the trick yet.", flags: ['lever_skull_1'], data: { name: 'Hidden lever' }, toast: 'Clunk. Something deep in the rock goes clunk too.' },
  { id: 'lever_skull_2', kind: 'lever', at: [86, -75, 'land'], prompt: 'Pull', enabledWhen: { step: ['sq_skull', 1] }, deny: "It won't budge. You don't know the trick yet.", flags: ['lever_skull_2'], data: { name: 'Hidden lever' }, toast: 'Clunk. Somewhere, gravel trickles.' },
  { id: 'lever_skull_3', kind: 'lever', at: [108, -59, 'land'], prompt: 'Pull', enabledWhen: { step: ['sq_skull', 1] }, deny: "It won't budge. You don't know the trick yet.", flags: ['lever_skull_3'], data: { name: 'Hidden lever' }, toast: 'Clunk. A deep grinding sound, from the cove.' },
  { id: 'door_skull', kind: 'door', at: [94, -72, 'land'], prompt: 'Open', enabledWhen: { flags: ['lever_skull_1', 'lever_skull_2', 'lever_skull_3'] }, deny: 'Locked tight. Three levers somewhere must open it.', flags: ['door_skull_open'], data: { name: "The Corsairs' vault" }, toast: 'The vault door grinds open.' },
  { id: 'chest_nest', kind: 'chest', at: [-62.6, 20.4, 'land'], prompt: 'Open', radius: 2, dollars: 45, give: [{ item: 'pearl', count: 1 }], toast: 'The gulls have been collecting. Mostly spoons. One pearl.' },
  { id: 'chest_oldlight', kind: 'chest', at: [-133.3, -168.9, 'land'], raised: true, prompt: 'Open', radius: 2, dollars: 80, give: [{ item: 'pearl', count: 1 }], toast: 'Oil money, from when this was the light.' },
  { id: 'chest_hand', kind: 'chest', at: [-69.4, -52.6, 'land'], raised: true, prompt: 'Open', radius: 2, dollars: 70, give: [{ item: 'pearl', count: 1 }], toast: 'Someone put this in its palm. It never closed.' },
  { id: 'chest_fig', kind: 'chest', at: [-5.2, 233.6, 'land'], raised: true, prompt: 'Open', radius: 2, dollars: 110, give: [{ item: 'pearl', count: 2 }], toast: 'The fig grew round this. It took its time.' },
  { id: 'chest_keel', kind: 'chest', at: [-40.2, -200.8, 'land'], raised: 3.6, prompt: 'Open', radius: 2, dollars: 90, give: [{ item: 'ghostRope' }], toast: 'Nothing in here was ever declared.' },
  { id: 'chest_loft', kind: 'chest', at: [-217.3, -26.9, 'tidal'], raised: true, prompt: 'Open', radius: 2, dollars: 80, give: [{ item: 'pearl', count: 1 }], toast: 'The lookout kept snacks up here. And a pearl, for luck.' },
  { id: 'chest_skull', kind: 'chest', at: [90, -73, 'land'], prompt: 'Open', visibleWhen: { flag: 'door_skull_open' }, dollars: 200, give: [{ item: 'pearl', count: 3 }], toast: 'Corsair gold! And pearls. And a very old sandwich.' },
  // Lightning in a Bottle: stormglass in the quarry
  ...([[195, -200], [202, -216.5], [187, -215], [204, -190], [215, -205]] as const).map(([x, z], i): InteractDef => ({
    id: `stormglass_${i + 1}`, kind: 'pickup', at: [x, z, 'deep'], prompt: 'Chip off', give: [{ item: 'stormglass' }],
    visibleWhen: { active: 'sq_quarry' }, data: { model: 'stormglass' },
  })),
];

// ---- boxes off the beaten way: something at the end of every walk that had nothing (docs/v3/handover/finds.md) ---------

const BOXES: [string, At, number, Grant[], string][] = [
  // Driftwood and the first sail
  ['lagoon', [-37, 71, 'land'], 35, [{ item: 'coconut', count: 2 }], "Somebody's picnic. The gulls got the sandwiches."],
  ['palms', [-11, 123, 'land'], 30, [{ item: 'gingerFizz' }], 'Two palms, one hammock, one secret bottle of fizz.'],
  ['hermit', [-201, 204, 'land'], 60, [{ item: 'pearl' }], "Gerald's savings. There is a tiny note. It says: fine."],
  // the middle isles
  ['turtle', [30, -125, 'land'], 90, [{ item: 'pearl', count: 2 }], 'Hidden on a rock that might swim off one day. Brave.'],
  ['cutthroat', [41, -206, 'land'], 100, [{ item: 'gingerFizz' }], 'The cutthroats were saving this for a rainy day.'],
  ['atoll', [46, 97, 'land'], 80, [{ item: 'coral', count: 3 }, { item: 'pearl' }], 'Half full of sand. The other half is better.'],
  ['mossback_shore', [37, 232, 'land'], 90, [{ item: 'pearl', count: 2 }], 'The jungle had one root in it already.'],
  // Emberpeak, on the way up
  ['ember_ledge', [179, 13, 'land'], 130, [{ item: 'obsidian', count: 3 }, { item: 'gingerFizz' }], 'Warm to the touch. The fizz is, sadly, also warm.'],
  ['ember_high', [189, 16, 'land'], 100, [{ item: 'charmEmber' }], 'One coal in the ash, still burning. It likes you.'],
  ['teeth', [210, -225, 'land'], 190, [{ item: 'pearl', count: 3 }], 'Whoever sailed here twice left this the first time.'],
  // the Dry Deep, out where nobody walks
  ['kelp_edge', [-106, -116, 'deep'], 120, [{ item: 'glowcap', count: 3 }, { item: 'pearl' }], 'The kelp grew over it, then grew bored.'],
  ['kelp_far', [-187, -193, 'deep'], 130, [{ item: 'pearl', count: 3 }], 'A long walk for a small box. Worth it.'],
  ['west_floor', [-213, 87, 'deep'], 150, [{ item: 'pearl', count: 3 }], 'It fell off a ship a hundred years ago. Straight down.'],
  ['south_floor', [-98, 230, 'deep'], 150, [{ item: 'stormglass', count: 3 }, { item: 'gingerFizz' }], 'Nobody has stood here since the sea was lifted.'],
  ['dune_end', [84, 231, 'deep'], 150, [{ item: 'pearl', count: 3 }], 'The last box before the edge of the world.'],
  ['north_floor', [1, -208, 'deep'], 120, [{ item: 'ghostRope', count: 2 }, { item: 'gingerFizz' }], 'Port Barnacle is right overhead. So that is where it went.'],
  ['ash_road', [154, -28, 'deep'], 140, [{ item: 'obsidian', count: 3 }, { item: 'pearl' }], "A smith's lunch box. The lunch is now obsidian."],
  ['ash_far', [222, -31, 'deep'], 160, [{ item: 'pearl', count: 3 }], 'Scorched outside, untouched within.'],
  ['keep', [123, -150, 'deep'], 170, [{ item: 'gingerFizz', count: 2 }, { item: 'pearl' }], "The Admiral's petty cash. He will be so cross."],
  ['palace', [179, 153, 'massif'], 200, [{ item: 'pearl', count: 4 }], 'A drowned king was sitting on this. He moved.'],
];
const OFF_ROAD: InteractDef[] = BOXES.map(([id, at, dollars, give, toast]) => ({ id: `chest_${id}`, kind: 'chest', at, prompt: 'Open', radius: 2, dollars, give, toast }));

// ---- towns: signs, campfires, the bounty board -----------------------------------------------

const sign = (id: string, x: number, z: number, kind: 'land' | 'deep', text: string, onPad = true): InteractDef =>
  ({ id, kind: 'sign', at: [x, z, kind], prompt: 'Read', onPad, data: { text } });

const TOWN: InteractDef[] = [
  { id: 'board_camp', kind: 'bountyBoard', at: [-65, 103, 'land'], prompt: 'Bounties', radius: 2, onPad: true },
  { id: 'campfire_camp', kind: 'campfire', at: [-70, 105, 'land'], prompt: 'Rest', safe: 'camp', radius: 2.5, onPad: true },
  { id: 'campfire_port', kind: 'campfire', at: [3, -202, 'land'], prompt: 'Rest', safe: 'port', radius: 2.5, onPad: true },
  { id: 'campfire_stiltwick', kind: 'campfire', at: [-226, -6, 'land'], prompt: 'Rest', safe: 'stiltwick', radius: 2.5, onPad: true },
  { id: 'campfire_lanternroot', kind: 'campfire', at: [-82, 98, 'deep'], prompt: 'Rest', safe: 'lanternroot', radius: 2.5, onPad: true },
  sign('sign_camp', -64, 108, 'land', "CASTAWAY CAMP. Pop: 2, plus crabs. Fire's free, kettle's on, bounty board's right there."),
  sign('sign_port', 0, -186, 'land', 'PORT BARNACLE. A Free Port. Mooring fees apply. Mooring fees ALWAYS apply. -- The Harbourmaster'),
  sign('sign_stiltwick', -219, 2, 'land', 'STILTWICK. Mind the gaps. Mind the gulls. Mind Granny Wren.'),
  sign('sign_lighthouse', -124, -94, 'land', 'LIGHTHOUSE ROCK. Private. Keeper grumpy. Knock loudly. Wait. Knock again.', false),
  sign('sign_ember', 150, 25, 'land', 'EMBERPEAK. Warning: hot. Very hot. No, hotter than that.'),
  sign('sign_atoll', 70, 108.2, 'land', "HALO ATOLL. Bell for tide use only. Not for 'ringing for fun', Teo."),
  sign('sign_mossback', -3, 175, 'land', 'MOSSBACK ISLE. Please do not feed the plants. The plants will feed themselves.'),
  sign('sign_lastlight', 228, 225, 'land', "LAST LIGHT. Beyond here: dark water. Ring the bell if you're lost. Somebody might come.", false),
  sign('sign_lanternroot', -74, 100, 'deep', 'LANTERNROOT. Welcome, sky-walkers! Please wipe the sea off your feet.'),
  sign('sign_forge', 160, 28, 'deep', 'EMBERROOT FORGE. Knock. If nobody answers, knock harder. Brakka is deaf in the anvil ear.'),
];

export const INTERACTABLES: InteractDef[] = [...[...MAIN_OBJECTS, ...BELLS, ...SIDE_OBJECTS, ...OFF_ROAD, ...TOWN].map(placed), ...TRAVEL_INTERACTABLES];

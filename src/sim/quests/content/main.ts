// Main quest: The Tide Crown. Thirteen quests chained by prerequisites (docs/DESIGN.md).

import { on, onIsle } from '../../../world/layout';
import type { QuestDef } from '../types';

export const MAIN_QUESTS: QuestDef[] = [
  {
    id: 'mq01_ashore', name: 'Washed Ashore', kind: 'main', level: 1, giver: null, turnIn: 'nana', area: 'camp',
    summary: 'You woke on a beach with a driftwood sword and sand in places sand should never be. A woman with a kettle is waving at you.',
    steps: [
      {
        text: 'Talk to Nana Koa at Castaway Camp',
        objectives: [{
          kind: 'talk', npc: 'nana', text: 'Talk to Nana Koa',
          lines: [
            "Oh good, you're alive! I was about to name you. Driftwood washes up here all the time. People, less so.",
            "I'm Nana Koa. This is Castaway Camp: one fire, one kettle, and far too many crabs.",
            'Speaking of which. The Sand Scuttlers are at my coconuts again. Be a dear and wave that stick at four of them?',
          ],
        }],
        done: { flags: ['intro_done'] },
      },
      {
        text: 'Beat 4 Sand Scuttlers on Driftwood Isle',
        objectives: [{ kind: 'kill', enemies: ['sandCrab'], need: 4, text: 'Sand Scuttlers beaten' }],
        marker: { place: 'driftwood' },
      },
    ],
    rewards: { dollars: 15, items: [{ item: 'coconut', count: 2 }] },
    text: {
      remind: ['Four Sand Scuttlers. Sideways, pinchy, rude. You can\'t miss them. They will not miss you.'],
      turnin: [
        'Four! And you only screamed twice. You\'ll fit right in.',
        'Here, coconut water. Drink it when the world goes wobbly.',
      ],
    },
  },
  {
    id: 'mq02_boat', name: 'A Boat of Your Own', kind: 'main', level: 2, giver: 'nana', area: 'driftwood',
    requires: { quests: ['mq01_ashore'] },
    summary: 'Nana can rig a boat if you bring the bits: three driftwood planks from the beaches, and the sailcloth a gull has nested in up on the lookout.',
    steps: [{
      text: 'Gather 3 Driftwood Planks and the Sailcloth on Driftwood Isle',
      objectives: [
        // any plank in the bag counts (playtest p1: three in the bag and zero on the quest read as a bug);
        // the marker still walks the hero round the beaches to the three washed-up planks
        { kind: 'collect', item: 'driftwood', need: 3, text: 'Driftwood Planks', hint: ['plank_1', 'plank_2', 'plank_3'] },
        { kind: 'collect', item: 'sailcloth', need: 1, text: 'Sailcloth from the gull nest', hint: ['sailcloth_nest'] },
      ],
    }],
    take: [{ item: 'driftwood', count: 3 }, { item: 'sailcloth', count: 1 }],
    rewards: { items: [{ item: 'boat' }], flags: ['boat_ready'] },
    text: {
      offer: [
        "You can't stay on this rock forever. Well, you can. I did. But you've got that look.",
        "Bring me three good planks off the beaches, and some sailcloth, and I'll make you a boat.",
        "There's canvas up at the lookout. A gull nests in it. She bites. Bring a snack, or a sword.",
      ],
      accept: ['Three planks, one sail, all your fingers. Off you go.'],
      remind: ["Three planks off the beaches, and the sailcloth from the gull's nest on the lookout. I'll keep the kettle on."],
      turnin: [
        'Ooh, good wood. And the sail only smells a little of gull.',
        "Give me a moment... There! She's the Sandpiper. She's small, she's yours, and she floats. Mostly.",
      ],
    },
  },
  {
    id: 'mq03_lighthouse', name: 'The Dark Lamp', kind: 'main', level: 4, giver: 'nana', turnIn: 'fitch', area: 'lighthouse',
    requires: { quests: ['mq02_boat'] },
    summary: "Lighthouse Rock has been dark for a year, and its keeper hasn't been seen since. Sail north and check on Keeper Fitch.",
    steps: [
      {
        // the marker stands on the hull at the end of the camp dock, not the camp's middle (playtest p1)
        text: 'Board the Sandpiper at the end of the camp dock',
        objectives: [{ kind: 'trigger', id: 'boat:launched', text: 'Board the Sandpiper at the camp dock', at: { at: [...on('driftwood', -49, 121), 'land'] }, alt: { mode: 'sail' } }],
      },
      { text: 'Sail north to Lighthouse Rock', objectives: [{ kind: 'reach', place: 'lighthouse', text: 'Reach Lighthouse Rock' }] },
      {
        text: 'Find Keeper Fitch at the top of the rock',
        objectives: [{
          kind: 'talk', npc: 'fitch', text: 'Talk to Keeper Fitch',
          lines: [
            "A visitor? Nobody visits. Did Nana send you? Tell her I'm fine. I'm FINE.",
            "Except for the pirates. Bilge rats from the Marigold wreck moved onto my rock. They're eating my biscuits.",
            "Clear five of them off, them or their crabs, and I'll give you something useful.",
          ],
        }],
      },
      {
        text: 'Clear 5 pirates and crabs off Lighthouse Rock',
        objectives: [{ kind: 'kill', enemies: ['bilgeDeckhand', 'barnacleBruiser'], place: 'lighthouse', need: 5, text: 'Pests cleared' }],
        marker: { place: 'lighthouse' },
      },
    ],
    rewards: { items: [{ item: 'harpoon' }, { item: 'tideBell' }] },
    text: {
      offer: [
        "See that rock to the north, with the dead lamp on top? That's Keeper Fitch's. It hasn't been lit for a year.",
        "Fitch is a grump, but he's our grump. Sail up and check on him? Take the Sandpiper. Try not to hit anything.",
      ],
      accept: ['Tell him Nana says hello. Then duck.'],
      remind: ['Lighthouse Rock is north of here. Big rock, dead lamp, grumpy man. Off you sail.'],
      remindTurnIn: ["Five of them. Pirates or crabs, I'm not fussy. They're on the slopes, eating my biscuits. Loudly."],
      turnin: [
        "Quiet at last. You've earned these.",
        'My old harpoon gun: it reels small things in, and hauls you to big things. And the clapper from a tide bell.',
        'Ring any tide bell with it and the planet swings low. The sea drains off the reefs. Very handy. Very rude to fish.',
      ],
    },
  },
  {
    id: 'mq04_wreck', name: 'Low Tide at the Marigold', kind: 'main', level: 6, giver: 'fitch', turnIn: null, area: 'wreck',
    requires: { quests: ['mq03_lighthouse'] },
    summary: "The Marigold sank on Wrecker's Teeth with Fitch's lamp lens aboard. Ring the tide bell, walk in dry, beat Bosun Rustjaw and get out before the sea comes back.",
    steps: [
      { text: 'Ring the tide bell on the Stepping Sands', objectives: [{ kind: 'use', ids: ['bell_sands', 'bell_atoll', 'bell_stiltwick', 'bell_lastlight'], text: 'Ring a tide bell' }] },
      {
        text: "Wait at Wrecker's Teeth for the sea to drain off the reef",
        objectives: [{ kind: 'trigger', id: 'tide:low', text: 'Low tide', at: { ia: 'chest_marigold' }, alt: { lowTide: true } }],
      },
      {
        text: 'Walk into the Marigold while the sea is out',
        objectives: [{ kind: 'trigger', id: 'wreck:entered', text: 'Enter the wreck', at: { ia: 'chest_marigold' }, alt: { near: onIsle('wreck', { x: -172, z: 52, r: 11, maxY: 2 }) } }],
      },
      { text: 'Beat Bosun Rustjaw inside the Marigold', objectives: [{ kind: 'kill', enemies: ['rustjaw'], text: 'Bosun Rustjaw' }], marker: { ia: 'chest_marigold' } },
      { text: "Loot the captain's chest", objectives: [{ kind: 'use', ids: ['chest_marigold'], text: "Captain's chest" }] },
      {
        text: 'The sea is coming back. Get out!',
        objectives: [{ kind: 'trigger', id: 'wreck:escaped', text: 'Escape the Marigold', at: { place: 'sands' }, alt: { away: onIsle('wreck', { x: -172, z: 52, r: 42 }) } }],
      },
    ],
    rewards: { dollars: 80 },
    doneToast: 'You made it out! The Marigold sinks back under the waves.',
    text: {
      offer: [
        'My lamp is dark because its lens went down with the Marigold. Her old bosun, Rustjaw, still guards the hold.',
        'Ring the tide bell on the Stepping Sands. When the sea drains, walk into the wreck, take the lens, and run.',
        "The sea comes back fast. Fifteen seconds fast. Don't be inside when it does.",
      ],
      accept: ["If you drown, don't haunt me. I've got enough ghosts."],
      remind: ['Ring the bell on the Stepping Sands, walk into the Marigold at low tide, beat Rustjaw, grab the lens. Then RUN.'],
    },
  },
  {
    id: 'mq05_lamp', name: 'Light the Lamp', kind: 'main', level: 6, giver: 'fitch', turnIn: null, area: 'lighthouse',
    requires: { quests: ['mq04_wreck'] },
    summary: 'Set the Stormglass Lens back in the lighthouse lamp, and hear what Keeper Fitch has to say about where the beam points.',
    steps: [
      { text: 'Set the lens in the lighthouse lamp', objectives: [{ kind: 'use', ids: ['lighthouse_lamp'], text: 'Light the lamp' }] },
      {
        text: 'Hear what Keeper Fitch has to say',
        objectives: [{
          kind: 'talk', npc: 'fitch', text: 'Talk to Keeper Fitch',
          lines: [
            "Look at that beam. It doesn't sweep. It's pointing. Straight at the Crown Stones.",
            'My gran told me the sea is held up. An old crown keeps it floating, high above the true sea floor.',
            "That shard from the wreck? Part of the crown, I'd bet. It broke. And the sea's been sagging ever since.",
            'Find the other pieces. Before we all find out what is under the water the hard way.',
          ],
        }],
      },
    ],
    rewards: { dollars: 60, flags: ['crown_story'] },
    doneToast: 'The lighthouse burns again. Its beam points at the Crown Stones.',
    text: {
      offer: [
        "You got it! The lens! And you're only a bit soggy.",
        "Set it in the lamp. I'd do it myself, but my knees and those stairs aren't speaking.",
      ],
      accept: ['Mind the third step. And the seventh. All of them, really.'],
      remind: ['The lamp, the lens. Put one in the other. I believe in you. Mostly.'],
    },
  },
  {
    id: 'mq06_skimmer', name: 'The Ray in the Net', kind: 'main', level: 8, giver: 'fitch', turnIn: null, area: 'coral',
    requires: { quests: ['mq05_lamp'] },
    summary: 'From the lamp, Fitch spotted a great manta thrashing in ghost nets off Halo Atoll. Dive the Coral Gardens and cut the four net anchors.',
    steps: [
      { text: 'Dive into the Coral Gardens around Halo Atoll', objectives: [{ kind: 'reach', place: 'coral', text: 'Reach the Coral Gardens' }] },
      {
        text: 'Cut the 4 ghost-net anchors in the Coral Gardens',
        objectives: [{ kind: 'use', ids: ['net_1', 'net_2', 'net_3', 'net_4'], need: 4, text: 'Net anchors cut' }],
        done: { emit: 'skimmer:freed', flags: ['skimmer_freed'] },
      },
    ],
    rewards: { items: [{ item: 'mantaWhistle' }] },
    doneToast: "The manta is free! Her name is Skimmer. Whistle under water and she'll come.",
    text: {
      offer: [
        'Saw something from the lamp last night. A great manta ray, tangled in ghost nets off Halo Atoll.',
        'Old nets, cut loose by pirates, still fishing for nobody. Cut the four anchors and she goes free.',
        "You've got the Brass Breather now. Go on, the Coral Gardens are lovely. The eels are less lovely.",
      ],
      accept: ['Give her my regards. Mantas are very good listeners.'],
      remind: ['Four net anchors on the Coral Gardens shelf, around Halo Atoll. Cut them all.'],
    },
  },
  {
    id: 'mq07_below', name: 'The Floor of the Sea', kind: 'main', level: 10, giver: null, turnIn: null, area: 'lanternroot',
    requires: { quests: ['mq06_skimmer'] },
    summary: "Skimmer keeps diving toward the dark, then circling back for you. There's light down there, under the sea. Ride her down through the water's floor.",
    steps: [
      {
        text: 'Ride Skimmer down through the floor of the sea',
        objectives: [{ kind: 'trigger', id: 'deep:arrived', text: 'Reach the Dry Deep', at: { place: 'lanternroot' }, alt: { layer: 'deep' } }],
      },
      {
        text: 'Find Elder Lumen in Lanternroot',
        objectives: [{
          kind: 'talk', npc: 'lumen', text: 'Talk to Elder Lumen',
          lines: [
            "A sky-walker! Fell through the ceiling, did you? Happens. Mind the puddle you're making.",
            "I'm Lumen, eldest of the Glimmerfolk. We keep the lights down here. Lately they keep going out.",
            "The sea above is sagging. If our three great lanterns stay dark, it'll come all the way down. With you in it.",
          ],
        }],
      },
    ],
    rewards: { dollars: 80, flags: ['deep_found'] },
    doneToast: 'You found Lanternroot, deep under the sea.',
    text: {},
  },
  {
    id: 'mq08_beacons', name: 'Three Lanterns', kind: 'main', level: 11, giver: 'lumen', area: 'lanternroot',
    requires: { quests: ['mq07_below'] },
    summary: 'Three great lanterns hold back the dark of the Dry Deep: at Glasswater Falls, in the Standing Kelp and on the Shell Dunes. Light them all.',
    steps: [{
      text: 'Light the 3 great lanterns around Lanternroot',
      objectives: [{ kind: 'use', ids: ['beacon_falls', 'beacon_kelp', 'beacon_dunes'], need: 3, text: 'Great lanterns lit' }],
    }],
    rewards: { items: [{ item: 'trident' }], flags: ['beacons_lit'] },
    text: {
      offer: [
        'Three great lanterns hold back the dark: at Glasswater Falls, in the Standing Kelp, and out on the Shell Dunes.',
        'The crawlers have been snuffing them. Light all three and the Deep will remember which way is up.',
      ],
      accept: ['Take this spark. Hold it gently. It tickles.'],
      remind: ['Glasswater Falls, the Standing Kelp, the Shell Dunes. Three lanterns. Light them all.'],
      turnin: [
        "All three burning! Look at the ceiling. It's stopped sagging. For now.",
        'This trident was made from lightning that fell into the sea. It has waited a long time for someone silly enough to hold it.',
        'The next shard went down the Maelstrom. Only one pirate knows the way: Captain Scuttle. Ask at Port Barnacle.',
      ],
    },
  },
  {
    id: 'mq09_gull', name: 'The Grinning Gull', kind: 'main', level: 12, giver: 'odessa', area: 'crown',
    requires: { quests: ['mq08_beacons'] },
    summary: "Captain Scuttle is the only sailor who ever came back up from the Maelstrom, and he keeps a chart of the way down. His ship, the Grinning Gull, never stops moving.",
    steps: [
      { text: 'Board the Grinning Gull as she circles the Crown Stones', objectives: [{ kind: 'trigger', id: 'ship:boarded', text: 'Board the pirate ship', at: { place: 'crown' } }] },
      {
        text: 'Beat Captain Scuttle on the deck of the Grinning Gull',
        objectives: [{ kind: 'kill', enemies: ['captainScuttle'], text: 'Captain Scuttle' }],
        marker: { place: 'crown' },
        done: { give: [{ item: 'maelstromChart' }], toast: 'You took the Maelstrom Chart!' },
      },
    ],
    rewards: { dollars: 250, items: [{ item: 'flintlock' }] },
    text: {
      offer: [
        'Scuttle? Captain of the Grinning Gull? He owes this harbour eleven years of mooring fees.',
        "He's the only one who's sailed down the Maelstrom and back. He keeps the way down on a chart.",
        'His ship never stops. Sail alongside, climb aboard, and take that chart. And the fees, if you can.',
      ],
      accept: ['Bring me his hat. No reason. I just want it.'],
      remind: ['The Grinning Gull roams the open sea round the Crown Stones. Sail alongside, board her, beat Scuttle.'],
      turnin: [
        'You did it! The whole harbour heard the splash.',
        "This was my father's flintlock. One barrel for air, one for water. He'd want it used on pirates. Mostly.",
      ],
    },
  },
  {
    id: 'mq10_maelstrom', name: 'Into the Maelstrom', kind: 'main', level: 15, giver: 'tully', turnIn: null, area: 'keep',
    requires: { quests: ['mq09_gull'] },
    summary: "Scuttle's chart shows the way: sail into the whirlpool, ride the spiral wall down, and storm Maelstrom Keep at the bottom. Dread Admiral Maw holds the storm shard.",
    steps: [
      {
        text: 'Sail into the Maelstrom and ride the spiral down',
        objectives: [{ kind: 'trigger', id: 'maelstrom:descended', text: 'Ride the Maelstrom down', at: { place: 'maelstrom' }, alt: { place: 'keep' } }],
      },
      {
        text: 'Storm Maelstrom Keep and beat Dread Admiral Maw',
        objectives: [{ kind: 'kill', enemies: ['admiralMaw'], text: 'Dread Admiral Maw' }],
        marker: { place: 'keep' },
        done: { give: [{ item: 'shardStorm' }] },
      },
    ],
    rewards: { dollars: 300, flags: ['maelstrom_beaten'] },
    doneToast: 'The Storm Shard! It hums like rain on a roof. Smith Brakka at Emberroot Forge wants a word.',
    text: {
      offer: [
        'Scuttle\'s chart? Let me see. Ha! You sail INTO the whirlpool, ride the spiral wall, and drop out the bottom.',
        "I've braced the Sandpiper's hull. She'll hold. Probably. Maelstrom Keep is waiting at the bottom.",
        'Dread Admiral Maw holds the storm shard down there. Bring my boat back in one piece. Or two. Two is fine.',
      ],
      accept: ['Hold on to something. Anything. Everything.'],
      remind: ['Sail into the Maelstrom, ride the spiral down, storm the Keep, beat Admiral Maw.'],
    },
  },
  {
    id: 'mq11_ember', name: "The Mountain's Heart", kind: 'main', level: 15, giver: 'brakka', turnIn: null, area: 'ember',
    requires: { quests: ['mq10_maelstrom'] },
    summary: 'The last shard lies in the Trench, deep enough to crush you flat. Smith Brakka can forge a Pressure Lamp, if you fetch the Ember Heart from Cindermaw in the caldera.',
    steps: [
      {
        text: "Climb to Emberpeak's caldera",
        objectives: [{ kind: 'trigger', id: 'summit:reached', text: 'Reach the caldera', at: { at: [...on('ember', 213, 5), 'land'] }, alt: { near: onIsle('ember', { x: 212, z: 5, r: 34, minY: 195 }) } }],
      },
      { text: 'Beat Cindermaw, Tyrant of the Caldera', objectives: [{ kind: 'kill', enemies: ['emberTyrant'], text: 'Cindermaw' }], marker: { at: [213, 5, 'land'] } },
      { text: 'Take the Ember Heart', objectives: [{ kind: 'collect', item: 'emberHeart', text: 'Ember Heart', hint: ['ember_heart'] }] },
      { text: 'Bring the Ember Heart to the Emberroot Forge', objectives: [{ kind: 'use', ids: ['forge_emberroot'], text: 'Feed the forge' }] },
    ],
    rewards: { dollars: 300 },
    doneToast: 'Brakka forged the Pressure Lamp. The Trench is open to you.',
    text: {
      offer: [
        "Ho, sky-walker! Lumen said you'd come. The last shard is in the Trench. You'd be squashed flat down there.",
        'Unless you carry a pressure lamp. I can forge one. But my forge needs a heart.',
        'Climb Emberpeak, beat Cindermaw in the caldera, and bring me its Ember Heart. Mind your eyebrows.',
      ],
      accept: ['Up the mountain, down the mountain, fire in your pocket. Easy.'],
      remind: ['Climb Emberpeak, beat Cindermaw, bring the Ember Heart down to my forge.'],
    },
  },
  {
    id: 'mq12_palace', name: 'The Drowned Court', kind: 'main', level: 18, giver: 'brakka', turnIn: null, area: 'palace',
    requires: { quests: ['mq11_ember'] },
    summary: 'With the Pressure Lamp you can dive the Trench. At its bottom the Sunken Palace still holds court, guarded by the Pearl Warden.',
    steps: [
      {
        text: 'Dive into the Trench',
        objectives: [{ kind: 'trigger', id: 'trench:entered', text: 'Enter the Trench', at: { place: 'trench' }, alt: { place: 'trench' } }],
      },
      {
        text: 'Swim the Sunken Palace and beat the Pearl Warden',
        objectives: [{ kind: 'kill', enemies: ['pearlWarden'], text: 'The Pearl Warden' }],
        marker: { place: 'palace' },
        done: { give: [{ item: 'shardPearl' }] },
      },
    ],
    rewards: { dollars: 400 },
    doneToast: 'The Pearl Shard! All three pieces of the crown are yours.',
    text: {
      offer: [
        "The Pressure Lamp. Still warm. Don't lick it.",
        'Dive the Trench. At the bottom is the Sunken Palace, and the Pearl Warden. It never sleeps. Neither will you, after.',
      ],
      accept: ['Go on. The drowned kings are waiting. They are very patient.'],
      remind: ['Dive the Trench, swim the Sunken Palace, beat the Pearl Warden.'],
    },
  },
  {
    id: 'mq13_crown', name: 'Crown the Tide', kind: 'main', level: 20, giver: null, turnIn: null, area: 'throne',
    requires: { quests: ['mq12_palace'] },
    summary: 'Three shards, one crown. Set them in the Throne of Tides beneath the Crown Stones, and face whatever the crown was keeping asleep.',
    steps: [
      {
        text: 'Bring the shards to Elder Lumen',
        objectives: [{
          kind: 'talk', npc: 'lumen', text: 'Talk to Elder Lumen',
          lines: [
            'All three shards. I can feel them humming from here.',
            'The Throne of Tides lies under the Crown Stones. Set the crown there and the sea will hold. Forever, this time.',
            "But the crown wasn't only holding up the sea. It was keeping something asleep. Be ready.",
          ],
        }],
      },
      { text: 'Go down to the Throne of Tides', objectives: [{ kind: 'reach', place: 'throne', text: 'Reach the Throne of Tides' }] },
      { text: 'Set the three shards in the Throne', objectives: [{ kind: 'use', ids: ['throne_tides'], text: 'Crown the tide' }] },
      { text: 'Beat Old Hunger, the Tide-Eater', objectives: [{ kind: 'kill', enemies: ['oldHunger'], text: 'Old Hunger' }], marker: { ia: 'throne_tides' } },
    ],
    rewards: { dollars: 400, items: [{ item: 'charmCrown' }], flags: ['ending_seen', 'endgame'] },
    doneToast: 'The tide is crowned. The sea will hold. Driftwood Isle is safe.',
    text: {},
  },
];

// Main quest: The Light Left On. Thirteen quests chained by prerequisites (docs/v3/story/STORY.md).
// Every spoken word is in src/story/script/main.txt; the fights the quests start are in encounters.ts.

import { on, onIsle, pin } from '../../../world/layout';
import { block } from '../../../story';
import type { QuestDef } from '../types';
import { FIRST_SIGHT } from './world';

export const MAIN_QUESTS: QuestDef[] = [
  {
    id: 'mq01_ashore', name: 'Washed Ashore', kind: 'main', level: 1, giver: null, turnIn: 'nana', area: 'camp',
    summary: "You washed up with a stick, a red neckerchief and no boat. Somewhere out here is your sister. First, a woman with a kettle is waving at you.",
    steps: [
      {
        text: 'Talk to Nana Koa at Castaway Camp',
        objectives: [{
          kind: 'talk', npc: 'nana', text: 'Talk to Nana Koa',
          lines: block('mq01.talk'),
        }],
        done: { flags: ['intro_done'] },
      },
      {
        text: 'Beat 4 Sand Scuttlers in the meadow above camp',
        objectives: [{ kind: 'kill', enemies: ['sandCrab'], need: 4, text: 'Beat Sand Scuttlers in the meadow' }],
        marker: { place: 'driftwood' },
      },
    ],
    rewards: { dollars: 15, items: [{ item: 'coconut', count: 2 }] },
    text: { remind: block('mq01.remind'), turnin: block('mq01.turnin') },
  },
  {
    id: 'mq02_boat', name: 'A Boat of Your Own', kind: 'main', level: 2, giver: 'nana', area: 'driftwood',
    requires: { quests: ['mq01_ashore'] },
    summary: "Nana can build a boat out of three good planks and a sail. The sail is up at the lookout. Something has nested in it.",
    steps: [{
      text: 'Gather 3 Driftwood Planks and the Sailcloth on Driftwood Isle',
      objectives: [
        // any plank in the bag counts (playtest p1: three in the bag and zero on the quest read as a bug);
        // the marker still walks the hero round the beaches to the three washed-up planks
        { kind: 'collect', item: 'driftwood', need: 3, text: 'Pick up Driftwood Planks on the beaches', hint: ['plank_1', 'plank_2', 'plank_3'] },
        { kind: 'collect', item: 'sailcloth', need: 1, text: 'Take the Sailcloth from the gull nest', hint: ['sailcloth_nest'] },
        { kind: 'trigger', id: 'nest:beaten', text: 'See off the mother gull', at: { ia: 'sailcloth_nest' } },
      ],
    }],
    take: [{ item: 'driftwood', count: 3 }, { item: 'sailcloth', count: 1 }],
    rewards: { items: [{ item: 'boat' }], flags: ['boat_ready'] },
    text: { offer: block('mq02.offer'), accept: block('mq02.accept'), remind: block('mq02.remind'), turnin: block('mq02.turnin') },
  },
  {
    id: 'mq03_lighthouse', name: 'The Dark Lamp', kind: 'main', level: 4, giver: 'nana', turnIn: 'fitch', area: 'lighthouse',
    requires: { quests: ['mq02_boat'] },
    summary: "Keeper Fitch writes down every ship that passes. His lamp has been dark for a year. Sail north and ask him about the Marigold.",
    steps: [
      {
        // the marker stands on the hull at the end of the camp dock, not the camp's middle (playtest p1)
        text: 'Board the Sandpiper at the end of the camp dock',
        objectives: [{ kind: 'trigger', id: 'boat:launched', text: 'Board the Sandpiper at the camp dock', at: { at: [...on('driftwood', -49, 121), 'land'], label: 'the Sandpiper' }, alt: { mode: 'sail' } }],
      },
      { text: 'Sail north to Lighthouse Rock', objectives: [{ kind: 'reach', place: 'lighthouse', text: 'Sail to Lighthouse Rock' }] },
      {
        text: "Pirates are at Fitch's door. Fight up the path to him",
        objectives: [{ kind: 'kill', enemies: ['bilgeDeckhand', 'barnacleBruiser'], place: 'lighthouse', need: 5, text: 'Beat the raiders on the path' }],
        marker: { place: 'lighthouse' },
      },
      {
        text: 'Find Keeper Fitch at the top of the rock',
        objectives: [{
          kind: 'talk', npc: 'fitch', text: 'Talk to Keeper Fitch',
          lines: block('mq03.talk'),
        }],
      },
    ],
    // (the first chapter's end is worth a level and a half: Rustjaw is a fair fight at 6, not at 5)
    rewards: { xp: 320, items: [{ item: 'harpoon' }, { item: 'tideBell' }] },
    text: { offer: block('mq03.offer'), accept: block('mq03.accept'), remind: block('mq03.remind'), turnin: block('mq03.turnin'), remindTurnIn: block('mq03.door') },
  },
  {
    id: 'mq04_wreck', name: 'Low Tide at the Marigold', kind: 'main', level: 6, giver: 'fitch', turnIn: null, area: 'wreck',
    requires: { quests: ['mq03_lighthouse'] },
    summary: "The Marigold lies on Wrecker's Teeth, and Marin was aboard. Ring the tide bell, walk in while the sea is out, and get out before it comes back.",
    steps: [
      // (only the sands' own bell: Fitch's rock is nearer to Stiltwick's, and the marker went there, past the sea leaving)
      { text: 'Ring the tide bell on the Stepping Sands', objectives: [{ kind: 'use', ids: ['bell_sands'], text: 'Ring the tide bell on the Stepping Sands' }] },
      {
        text: "Wait at Wrecker's Teeth for the sea to drain off the reef",
        objectives: [{ kind: 'trigger', id: 'tide:low', text: 'Wait at the wreck for low tide', at: { ia: 'chest_marigold' }, alt: { lowTide: true } }],
      },
      {
        text: 'Walk into the Marigold while the sea is out',
        objectives: [{ kind: 'trigger', id: 'wreck:entered', text: 'Walk into the wreck', at: { ia: 'chest_marigold' }, alt: { near: onIsle('wreck', { x: -172, z: 52, r: 11, maxY: 2 }) } }],
      },
      { text: 'Beat Bosun Rustjaw inside the Marigold', objectives: [{ kind: 'kill', enemies: ['rustjaw'], text: 'Beat Bosun Rustjaw', past: true }], marker: { ia: 'chest_marigold' } },
      { text: "Look for Marin in her cabin", objectives: [{ kind: 'use', ids: ['chest_marigold'], text: "Open Marin's sea chest" }] },
      {
        text: 'The sea is coming back. Get out!',
        objectives: [{ kind: 'trigger', id: 'wreck:escaped', text: 'Get out before the sea comes back', at: { place: 'sands' }, alt: { away: onIsle('wreck', { x: -172, z: 52, r: 42 }) } }],
      },
    ],
    rewards: { dollars: 80 },
    doneToast: 'You made it out! The Marigold sinks back under the waves.',
    text: { offer: block('mq04.offer'), accept: block('mq04.accept'), remind: block('mq04.remind') },
  },
  {
    id: 'mq05_lamp', name: 'Light the Lamp', kind: 'main', level: 6, giver: 'fitch', turnIn: null, area: 'lighthouse',
    requires: { quests: ['mq04_wreck'] },
    summary: "Fitch's lens was in Marin's coat. Put it back in the lamp, and find out what it was for.",
    steps: [
      { text: 'Set the lens in the lighthouse lamp', objectives: [{ kind: 'use', ids: ['lighthouse_lamp'], text: 'Set the lens in the lighthouse lamp' }] },
      {
        text: 'Nana has come up from the camp. Talk to her',
        objectives: [{
          kind: 'talk', npc: 'nana_rock', text: 'Talk to Nana Koa',
          lines: block('mq05.talk'),
        }],
      },
      {
        text: 'The light has woken the drowned. Hold the beach under the lighthouse',
        objectives: [{ kind: 'trigger', id: 'ghosts:beaten', text: 'Hold the Strand against the ghost tide', at: { at: pin([-155, -100, 'land'] as const), label: 'the Strand' } }],
      },
    ],
    rewards: { dollars: 60, flags: ['crown_story'] },
    doneToast: 'The lamp is lit, and it points straight down.',
    text: { offer: block('mq05.offer'), accept: block('mq05.accept'), remind: block('mq05.remind') },
  },
  {
    id: 'mq06_skimmer', name: 'The Ray in the Net', kind: 'main', level: 8, giver: 'fitch', turnIn: null, area: 'coral',
    requires: { quests: ['mq05_lamp'] },
    summary: "The beam has found a great manta off Halo Atoll, tangled in pirate nets. Dive down and cut her loose.",
    steps: [
      { text: 'Dive into the Coral Gardens around Halo Atoll', objectives: [{ kind: 'reach', place: 'coral', text: 'Dive into the Coral Gardens', mark: { ia: 'net_1' } }] },
      {
        text: 'Cut the 4 ghost-net anchors in the Coral Gardens',
        objectives: [{ kind: 'use', ids: ['net_1', 'net_2', 'net_3', 'net_4'], need: 4, text: 'Cut the net anchors' }],
        done: { emit: 'skimmer:freed', flags: ['skimmer_freed'] },
      },
    ],
    onStart: { give: [{ item: 'breather' }] },
    rewards: { items: [{ item: 'mantaWhistle' }] },
    doneToast: "The manta is free! Her name is Skimmer. Whistle under water and she'll come.",
    text: { offer: block('mq06.offer'), accept: block('mq06.accept'), remind: block('mq06.remind') },
  },
  {
    id: 'mq07_below', name: 'The Floor of the Sea', kind: 'main', level: 10, giver: null, turnIn: null, area: 'lanternroot',
    requires: { quests: ['mq06_skimmer'] },
    summary: "The manta was wearing Marin's harness. Wherever she took your sister, she is going back there. Hold on.",
    steps: [
      {
        text: 'Ride Skimmer down through the floor of the sea',
        objectives: [{ kind: 'trigger', id: 'deep:arrived', text: 'Ride Skimmer down through the sea floor', at: { at: [...FIRST_SIGHT[0], 'deep'], label: 'the Dry Deep' }, alt: { layer: 'deep' } }],
      },
      {
        text: 'Find Elder Lumen in Lanternroot',
        objectives: [{
          kind: 'talk', npc: 'lumen', text: 'Talk to Elder Lumen',
          lines: block('mq07.talk'),
        }],
      },
    ],
    rewards: { dollars: 80, flags: ['deep_found'] },
    doneToast: 'You found Lanternroot, deep under the sea.',
    text: {},
  },
  {
    id: 'mq08_beacons', name: 'Three Lanterns', kind: 'main', level: 11, giver: 'lumen', turnIn: 'lumen_wall', area: 'lanternroot',
    requires: { quests: ['mq07_below'] },
    summary: "Lumen knows who came here before you, and will not say until the lights are lit. Falls, Kelp, Dunes.",
    steps: [{
      text: 'Light the 3 great lanterns around Lanternroot',
      objectives: [{ kind: 'use', ids: ['beacon_falls', 'beacon_kelp', 'beacon_dunes'], need: 3, text: 'Light the great lanterns' }],
    }, {
      text: 'There is somebody in the light. Run to the wall of water',
      objectives: [{ kind: 'reach', point: { at: [20, 20, 'deep'], r: 14 }, mark: { at: [20, 20, 'deep'], label: 'the wall of water' }, text: 'Run to the wall of water' }],
    }, {
      text: 'Talk to Elder Lumen at the wall',
      objectives: [{ kind: 'talk', npc: 'lumen_wall', text: 'Talk to Elder Lumen', lines: block('mq08.talk') }],
    }],
    rewards: { items: [{ item: 'trident' }], flags: ['beacons_lit'] },
    text: { offer: block('mq08.offer'), accept: block('mq08.accept'), remind: block('mq08.remind'), turnin: block('mq08.turnin') },
  },
  {
    id: 'mq09_gull', name: 'The Grinning Gull', kind: 'main', level: 12, giver: 'odessa', area: 'crown',
    requires: { quests: ['mq08_beacons'] },
    summary: "Marin sold a jewel out of the crown to Captain Scuttle. His ship, the Grinning Gull, never stops moving. Board her anyway.",
    steps: [
      { text: 'Board the Grinning Gull as she circles the Crown Stones', objectives: [{ kind: 'trigger', id: 'ship:boarded', text: 'Board the Grinning Gull', at: { place: 'crown' } }] },
      {
        text: 'Beat Captain Scuttle on the deck of the Grinning Gull',
        objectives: [{ kind: 'kill', enemies: ['captainScuttle'], text: 'Beat Captain Scuttle', past: true }],
        marker: { place: 'crown' },
        done: { give: [{ item: 'maelstromChart' }], toast: 'You took the Maelstrom Chart!' },
      },
    ],
    rewards: { dollars: 250, items: [{ item: 'flintlock' }] },
    text: { offer: block('mq09.offer'), accept: block('mq09.accept'), remind: block('mq09.remind'), turnin: block('mq09.turnin') },
  },
  {
    id: 'mq10_maelstrom', name: 'Into the Maelstrom', kind: 'main', level: 15, giver: 'tully', turnIn: null, area: 'keep',
    requires: { quests: ['mq09_gull'] },
    summary: "Scuttle sold the jewel to Dread Admiral Maw, who wears it at the bottom of the Maelstrom. Sail into the hole and take it back.",
    steps: [
      {
        text: 'Sail into the Maelstrom and ride the spiral down',
        objectives: [{ kind: 'trigger', id: 'maelstrom:descended', text: 'Sail into the Maelstrom', at: { place: 'maelstrom' }, alt: { place: 'keep' } }],
      },
      {
        text: 'Storm Maelstrom Keep and beat Dread Admiral Maw',
        objectives: [{ kind: 'kill', enemies: ['admiralMaw'], text: 'Beat Dread Admiral Maw', past: true }],
        marker: { place: 'keep' },
        done: { give: [{ item: 'shardStorm' }] },
      },
    ],
    rewards: { dollars: 300, flags: ['maelstrom_beaten'] },
    doneToast: 'You have the jewel. Smith Brakka at Emberroot Forge can mend a crown.',
    text: { offer: block('mq10.offer'), accept: block('mq10.accept'), remind: block('mq10.remind') },
  },
  {
    id: 'mq11_ember', name: "The Mountain's Heart", kind: 'main', level: 15, giver: 'brakka', area: 'ember',
    requires: { quests: ['mq10_maelstrom'] },
    summary: "Brakka's family made the crown. To mend it, and to light your way down the Trench, they need a fire that burns under water. It is in a mountain, inside a monster.",
    steps: [
      {
        text: "Climb to Emberpeak's caldera",
        objectives: [{ kind: 'trigger', id: 'summit:reached', text: "Climb to Emberpeak's caldera", at: { at: [...on('ember', 213, 5), 'land'], label: 'the caldera' }, alt: { near: onIsle('ember', { x: 212, z: 5, r: 34, minY: 195 }) } }],
      },
      { text: 'Beat Cindermaw, Tyrant of the Caldera', objectives: [{ kind: 'kill', enemies: ['emberTyrant'], text: 'Beat Cindermaw', past: true }], marker: { at: [213, 5, 'land'] } },
      { text: 'Take the Ember Heart', objectives: [{ kind: 'collect', item: 'emberHeart', text: 'Take the Ember Heart', hint: ['ember_heart'], or: 'forge_lit' }] },
      { text: 'Bring the Ember Heart to the Emberroot Forge', objectives: [{ kind: 'use', ids: ['forge_emberroot'], text: 'Feed the Ember Heart to the forge' }] },
    ],
    rewards: { dollars: 300, items: [{ item: 'pressureLamp' }] },
    text: { offer: block('mq11.offer'), accept: block('mq11.accept'), remind: block('mq11.remind'), turnin: block('mq11.turnin') },
  },
  {
    id: 'mq12_palace', name: 'The Drowned Court', kind: 'main', level: 18, giver: 'brakka', turnIn: null, area: 'palace',
    requires: { quests: ['mq11_ember'] },
    summary: "The last piece is at the bottom of the Trench, with everyone who ever held the sea before Marin. Keep the lamp close.",
    steps: [
      {
        text: 'Dive into the Trench',
        objectives: [{ kind: 'trigger', id: 'trench:entered', text: 'Dive into the Trench', at: { place: 'trench' }, alt: { place: 'trench' } }],
      },
      {
        text: 'Swim the Sunken Palace and beat the Pearl Warden',
        objectives: [{ kind: 'kill', enemies: ['pearlWarden'], text: 'Beat the Pearl Warden', past: true }],
        marker: { place: 'palace' },
        done: { give: [{ item: 'shardPearl' }] },
      },
    ],
    rewards: { dollars: 400 },
    doneToast: 'The whole crown is in your hands. Marin is waiting.',
    text: { offer: block('mq12.offer'), accept: block('mq12.accept'), remind: block('mq12.remind') },
  },
  {
    id: 'mq13_crown', name: 'The Light Left On', kind: 'main', level: 20, giver: null, turnIn: null, area: 'throne',
    requires: { quests: ['mq12_palace'] },
    summary: "The crown is whole. Set it on the Throne of Tides and bring your sister home. Something underneath has been asleep for as long as somebody sat there.",
    steps: [
      {
        text: 'Show Elder Lumen the crown in Lanternroot',
        objectives: [{
          kind: 'talk', npc: 'lumen', text: 'Show Elder Lumen the crown',
          lines: block('mq13.talk'),
        }],
      },
      { text: 'Go down to the Throne of Tides', objectives: [{ kind: 'reach', place: 'throne', text: 'Go down to the Throne of Tides' }] },
      { text: 'Take the weight off Marin', objectives: [{ kind: 'use', ids: ['throne_tides'], text: 'Set the crown on the Throne' }] },
      { text: 'Beat Old Hunger, the Tide-Eater', objectives: [{ kind: 'kill', enemies: ['oldHunger'], text: 'Beat Old Hunger', past: true }], marker: { ia: 'throne_tides' } },
    ],
    rewards: { dollars: 400, items: [{ item: 'charmCrown' }], flags: ['ending_seen', 'endgame', 'ending_pending'] },
    doneToast: 'The sea holds by itself. Marin is coming home.',
    text: {},
  },
];

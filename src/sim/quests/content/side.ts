// Side quests: fourteen people, every band, a different shape each. The words are in src/story/script/side.txt.

import { block, hasBlock } from '../../../story';
import type { Line } from '../../../story';
import type { QuestDef } from '../types';

const script = (id: string): QuestDef['text'] => {
  const say = (k: string): readonly Line[] => { const b = `${id}.${k}`; if (!hasBlock(b)) throw new Error(`no script for ${b}`); return block(b); };
  return { offer: say('offer'), accept: say('accept'), remind: say('remind'), turnin: say('turnin') };
};

export const SIDE_QUESTS: QuestDef[] = [
  // ---- band 1-3 ---------------------------------------------------------------------
  {
    id: 'sq_pincer', name: 'Terror of the Tidepool', kind: 'side', level: 3, giver: 'pip', area: 'driftwood',
    requires: { quests: ['mq01_ashore'] },
    summary: 'Pip swears a crab the size of a wheelbarrow lives in the tidepools and stole his bucket. Pip is nine. Pip is also right.',
    steps: [{ text: 'Beat Old Pincer, Terror of the Tidepool', objectives: [{ kind: 'kill', enemies: ['oldPincer'], text: 'Beat Old Pincer', past: true }] }],
    rewards: { dollars: 40, items: [{ item: 'charmGold' }] },
    text: script('sq_pincer'),
  },

  // ---- band 4-6 ---------------------------------------------------------------------
  {
    id: 'sq_vistas', name: 'Wish You Were Here', kind: 'side', level: 6, giver: 'juno', area: 'driftwood',
    requires: { quests: ['mq05_lamp'] },
    summary: 'Juno painted Marin a year ago, in three places, and lost all three in the wind. Stand where she stood: the Driftwood lookout, the brow of Lighthouse Rock, the north gate of Port Barnacle.',
    steps: [{
      text: 'Stand in the 3 places Marin stood',
      objectives: [{ kind: 'use', ids: ['vista_lookout', 'vista_lighthouse', 'vista_portgate'], need: 3, past: true, text: "Take in Marin's views" }],
    }],
    rewards: { dollars: 60, items: [{ item: 'charmGull' }] },
    text: script('sq_vistas'),
  },
  {
    id: 'sq_gerald', name: 'Gerald Is Missing', kind: 'side', level: 5, giver: 'gus', area: 'hermit',
    requires: { quests: ['mq02_boat'] },
    summary: "Gus's crab Gerald went for a walk three days ago. Gerald doesn't walk. Gerald contemplates. Follow his tiny, dignified footprints.",
    steps: [
      { text: "Look for Gerald's tracks on Hermit's Islet", objectives: [{ kind: 'use', ids: ['clue_gerald_1'], text: "Find Gerald's tracks" }] },
      { text: 'Follow the trail to the Stepping Sands', objectives: [{ kind: 'use', ids: ['clue_gerald_2'], text: 'Follow the trail' }] },
      {
        text: 'Ask around at Castaway Camp',
        objectives: [{
          kind: 'talk', npc: 'pip', text: 'Ask Pip',
          lines: block('sq_gerald.talk'),
        }],
      },
    ],
    rewards: { dollars: 60, items: [{ item: 'charmTurtle' }] },
    text: script('sq_gerald'),
  },
  {
    id: 'sq_tide_race', name: 'Race the Tide', kind: 'side', level: 5, giver: 'wren', area: 'stiltreef',
    requires: { quests: ['mq03_lighthouse'] },
    summary: 'Stilt-oysters only show at low tide, and only for a minute. Ring the Stiltwick bell and pick three off the bared reef before the sea comes back.',
    steps: [
      { text: 'Ring the Stiltwick tide bell', objectives: [{ kind: 'use', ids: ['bell_stiltwick'], text: 'Ring the bell' }] },
      {
        text: 'Grab 3 stilt-oysters before the tide comes back',
        objectives: [{ kind: 'use', ids: ['oyster_1', 'oyster_2', 'oyster_3'], need: 3, text: 'Grab stilt-oysters' }],
        limit: { tideHigh: true, failText: 'The tide is back! The oysters dug in. Wait for the next low tide and try again.' },
      },
    ],
    rewards: { dollars: 50, items: [{ item: 'charmKelp' }, { item: 'pearl', count: 3 }, { item: 'grilledFish', count: 2 }] },
    text: script('sq_tide_race'),
  },
  {
    id: 'sq_ghost', name: 'Ghost Light', kind: 'side', level: 6, giver: 'fitch', area: 'lighthouse',
    requires: { quests: ['mq05_lamp'] },
    summary: "Every night a cold light walks Lighthouse Rock's south beach. It is Fitch's drowned brother Amos, looking for the door. Bring his lantern home.",
    steps: [
      { text: 'At night, find the cold lantern on the south beach', objectives: [{ kind: 'use', ids: ['amos_lantern'], night: true, text: 'Find the cold lantern' }] },
      {
        text: 'Lay 4 Lost Sailors to rest on Lighthouse Rock',
        objectives: [{ kind: 'kill', enemies: ['lostSailor'], place: 'lighthouse', need: 4, night: true, text: 'Lay Lost Sailors to rest' }],
      },
    ],
    rewards: { dollars: 70, items: [{ item: 'charmGhost' }, { item: 'ghostRope', count: 2 }] },
    text: script('sq_ghost'),
  },

  // ---- band 7-9 ---------------------------------------------------------------------
  {
    id: 'sq_emerald', name: 'Emerald Fever', kind: 'side', level: 8, giver: 'barnaby', area: 'mossback',
    requires: { quests: ['mq03_lighthouse'] },
    summary: 'For twenty years Barnaby has bragged about an Emerald Skink he never had. Find him a real one on Mossback before somebody asks to see it. Thin out the brown ones and a green one shows itself.',
    steps: [{ text: 'Beat a rare Emerald Skink on Mossback Isle', objectives: [{ kind: 'kill', enemies: ['mossSkink'], rare: true, text: 'Find a green skink', shows: { after: 4, text: 'Something green slips out of the ferns.' } }], marker: { place: 'mossback' } }],
    rewards: { dollars: 160, items: [{ item: 'charmShark' }] },
    text: script('sq_emerald'),
  },
  {
    id: 'sq_greatmaw', name: 'The Vine That Walks', kind: 'side', level: 9, giver: 'quill', area: 'mossback',
    requires: { quests: ['mq03_lighthouse'] },
    summary: "Quill was mapping Mossback's ruins until something with a great many teeth ate his easel. It's a plant. It walks. Sort it out.",
    steps: [{ text: 'Beat Greatmaw, the Vine That Walks', objectives: [{ kind: 'kill', enemies: ['mossKing'], text: 'Beat Greatmaw', past: true }], marker: { place: 'mossback' } }],
    rewards: { dollars: 150, items: [{ item: 'charmMoon' }] },
    text: script('sq_greatmaw'),
  },

  // ---- band 10-12 ------------------------------------------------------------------
  {
    id: 'sq_skull', name: 'X Marks the Spot', kind: 'side', level: 11, giver: 'rook', area: 'skull',
    requires: { quests: ['mq03_lighthouse'] },
    summary: 'Rook found half a treasure map in a fish. It shows Skull Cove, three hidden levers and a Corsair vault. Rook wants a cut.',
    steps: [
      { text: 'Read the map scratched on the Skull Cove sign', objectives: [{ kind: 'use', ids: ['skull_map'], text: 'Read the sign' }] },
      { text: 'Pull the 3 hidden levers', objectives: [{ kind: 'use', ids: ['lever_skull_1', 'lever_skull_2', 'lever_skull_3'], need: 3, text: 'Pull the hidden levers' }] },
      { text: "Open the Corsairs' vault", objectives: [{ kind: 'use', ids: ['door_skull'], text: 'Open the vault' }] },
      { text: 'Loot the vault', objectives: [{ kind: 'use', ids: ['chest_skull'], text: 'Open the vault chest' }] },
    ],
    rewards: { dollars: 300 },
    text: script('sq_skull'),
  },
  {
    id: 'sq_dim', name: 'Afraid of the Dark', kind: 'side', level: 13, giver: 'dim', area: 'kelpwood',
    requires: { quests: ['mq07_below'] },
    summary: "Dim's light went out. Glimmerfolk aren't supposed to go out. Dim thinks the spark rolled away in the Standing Kelp.",
    steps: [
      { text: "Search the Standing Kelp for Dim's spark", objectives: [{ kind: 'use', ids: ['clue_dim_1'], text: 'Search the kelp' }] },
      { text: 'Follow the trail to the Drowned Fleet', objectives: [{ kind: 'use', ids: ['clue_dim_2'], text: 'Follow the trail' }] },
      { text: 'Get the spark back from the Coral Golem', objectives: [{ kind: 'kill', enemies: ['coralGolem'], place: 'fleet', text: 'Beat the Coral Golem' }], marker: { place: 'fleet' } },
    ],
    rewards: { dollars: 200, items: [{ item: 'boatLantern' }] },
    text: script('sq_dim'),
  },

  // ---- band 13-15 ------------------------------------------------------------------

  // ---- band 16-18 ------------------------------------------------------------------
  {
    id: 'sq_quarry', name: 'Lightning in a Bottle', kind: 'side', level: 17, giver: 'wick', area: 'quarry',
    requires: { quests: ['mq08_beacons'] },
    summary: 'Wick keeps a piece of stormglass for every ship that did not come home, and is five behind. The Stormglass Quarry is full of it, and full of wisps.',
    steps: [{
      text: 'Bring 5 Stormglass from the quarry',
      objectives: [{ kind: 'collect', item: 'stormglass', need: 5, text: 'Gather stormglass', hint: ['stormglass_1', 'stormglass_2', 'stormglass_3', 'stormglass_4', 'stormglass_5'] }],
    }],
    take: [{ item: 'stormglass', count: 5 }],
    rewards: { dollars: 380, items: [{ item: 'charmStorm' }] },
    text: script('sq_quarry'),
  },
  {
    id: 'sq_lastlight', name: 'The Last Bell', kind: 'side', level: 17, giver: 'margo', area: 'lastlight',
    requires: { quests: ['mq09_gull'] },
    summary: "Last Light's bell rang every night so ships knew where the dark water began. Nobody rings it now: the anglers moved in.",
    steps: [
      { text: 'Ring the Last Light bell at night', objectives: [{ kind: 'use', ids: ['bell_lastlight'], night: true, text: 'Ring the bell at night' }] },
      { text: 'Beat 3 Trench Anglers', objectives: [{ kind: 'kill', enemies: ['trenchAngler'], need: 3, text: 'Beat Trench Anglers' }], marker: { place: 'lastlight' } },
    ],
    rewards: { dollars: 400, items: [{ item: 'gingerFizz', count: 3 }] },
    text: script('sq_lastlight'),
  },
  {
    id: 'sq_mother', name: 'Mother of Lures', kind: 'side', level: 18, giver: 'lumen', area: 'hollow',
    requires: { quests: ['mq08_beacons'], level: 14 },
    summary: "Anglers' Hollow glitters like a festival. It isn't one. The Mother of Lures hangs out her lights to catch the lost.",
    steps: [{ text: 'Beat the Mother of Lures in Anglers\' Hollow', objectives: [{ kind: 'kill', enemies: ['hollowMother'], text: 'Beat the Mother of Lures', past: true }], marker: { place: 'hollow' } }],
    rewards: { dollars: 400, items: [{ item: 'charmLure' }] },
    text: script('sq_mother'),
  },

  // ---- endgame (level 20, after the ending) ----------------------------------------------
  {
    id: 'sq_galerider', name: 'The Storm That Hunts', kind: 'side', level: 20, giver: 'odessa', area: 'stormwatch',
    requires: { flags: ['ending_seen'] },
    summary: 'Ships in from Stormwatch tell the same story: a rider in the clouds, lightning for a lance. The Gale-Rider only comes out in a storm.',
    steps: [{ text: 'Find a storm at sea and bring down the Gale-Rider', objectives: [{ kind: 'kill', enemies: ['galeRider'], text: 'Bring down the Gale-Rider', past: true }], marker: { place: 'stormwatch' } }],
    rewards: { dollars: 400, items: [{ item: 'gingerFizz', count: 5 }, { item: 'pearl', count: 5 }] },
    text: script('sq_galerider'),
  },
  {
    id: 'sq_rematch', name: 'Seconds, Anyone?', kind: 'side', level: 20, giver: 'lumen', area: 'throne',
    requires: { flags: ['ending_seen'] },
    summary: 'The sea is crowned, but old things echo. Rustjaw, Scuttle, Maw, the Warden and the Mother of Lures have come back as echoes. Lay them to rest again.',
    steps: [{
      text: 'Lay the five echoes to rest',
      objectives: [
        { kind: 'kill', enemies: ['rustjaw'], text: 'Beat Bosun Rustjaw' },
        { kind: 'kill', enemies: ['captainScuttle'], haunt: 'skull', text: 'Beat Captain Scuttle' },
        { kind: 'kill', enemies: ['admiralMaw'], text: 'Beat Dread Admiral Maw' },
        { kind: 'kill', enemies: ['pearlWarden'], text: 'Beat the Pearl Warden' },
        { kind: 'kill', enemies: ['hollowMother'], text: 'Beat the Mother of Lures' },
      ],
    }],
    rewards: { dollars: 400, items: [{ item: 'gingerFizz', count: 5 }, { item: 'pearl', count: 10 }] },
    text: script('sq_rematch'),
  },
];

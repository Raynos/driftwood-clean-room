// Side quests: every band, all three layers, a different shape each.

import type { QuestDef } from '../types';

export const SIDE_QUESTS: QuestDef[] = [
  // ---- band 1-3 ---------------------------------------------------------------------
  {
    id: 'sq_gulls', name: 'Gull-ty Pleasures', kind: 'side', level: 2, giver: 'nana', area: 'driftwood',
    requires: { quests: ['mq01_ashore'] },
    summary: "The Biscuit Gulls stole Nana's whole batch of biscuits. Again. Teach six of them some manners.",
    steps: [{ text: 'Beat 6 Biscuit Gulls', objectives: [{ kind: 'kill', enemies: ['biscuitGull'], need: 6, text: 'Biscuit Gulls' }] }],
    rewards: { dollars: 25, items: [{ item: 'grilledFish', count: 3 }] },
    text: {
      offer: [
        'Those Biscuit Gulls stole my whole batch. Again. I can hear them up there. Chewing.',
        "Teach six of them some manners? I'll make it worth your while. In biscuits, if there are any left.",
      ],
      accept: ['Aim for the ones with crumbs on their beaks.'],
      remind: ['Six gulls. The fat ones. The ones looking smug.'],
      turnin: ['Six gulls! The rest are sulking on the lookout. Good.', 'No biscuits, sorry. Have some grilled snapper instead.'],
    },
  },
  {
    id: 'sq_pincer', name: 'Terror of the Tidepool', kind: 'side', level: 3, giver: 'pip', area: 'driftwood',
    requires: { quests: ['mq01_ashore'] },
    summary: 'Pip swears a crab the size of a wheelbarrow lives in the tidepools and stole his bucket. Pip is nine. Pip is also right.',
    steps: [{ text: 'Beat Old Pincer, Terror of the Tidepool', objectives: [{ kind: 'kill', enemies: ['oldPincer'], text: 'Old Pincer', past: true }] }],
    rewards: { dollars: 40, items: [{ item: 'charmGold' }] },
    text: {
      offer: [
        "Psst. You beat crabs, right? There's a GIANT one in the tidepools. Old Pincer. He took my bucket.",
        "Nana says he's a myth. Myths don't take buckets. Beat him and I'll put you on the board. In gold pen.",
      ],
      accept: ["Gold pen! I'm not even kidding."],
      remind: ['Old Pincer lives in the tidepools on Driftwood. He is huge. Like, HUGE.'],
      turnin: [
        'You beat Old Pincer?! I take back everything I said about you. Which was nothing. But still.',
        "He dropped this. A golden pincer. Gold! Don't tell Nana I gave it away.",
      ],
    },
  },

  // ---- band 4-6 ---------------------------------------------------------------------
  {
    id: 'sq_vistas', name: 'Wish You Were Here', kind: 'side', level: 4, giver: 'juno', area: 'driftwood',
    requires: { quests: ['mq02_boat'] },
    summary: 'Juno is painting the whole archipelago but keeps falling off things. Scout three views for her: the Driftwood lookout, the brow of Lighthouse Rock and the north gate of Port Barnacle.',
    steps: [{
      text: 'Take in 3 views for Juno',
      objectives: [{ kind: 'use', ids: ['vista_lookout', 'vista_lighthouse', 'vista_portgate'], need: 3, text: 'Views taken in' }],
    }],
    rewards: { dollars: 60, items: [{ item: 'gingerFizz' }] },
    text: {
      offer: [
        "I'm painting the whole archipelago, but I keep falling off things. Could you scout some views for me?",
        'The Driftwood lookout, the brow of Lighthouse Rock and the north gate of Port Barnacle. Tell me what you see.',
      ],
      accept: ["Look for spots where the wind makes you go 'ooh'. That's where the paintings live."],
      remind: ['The Driftwood lookout, the lighthouse brow, the Port Barnacle north gate. Ooh at all three.'],
      turnin: [
        'Was the light pink or more of a peach? Never mind. I can see it on your face.',
        'Here, for your trouble. A painter never forgets a scout. Or a debt. Mostly the debt.',
      ],
    },
  },
  {
    id: 'sq_gerald', name: 'Gerald Is Missing', kind: 'side', level: 5, giver: 'gus', area: 'hermit',
    requires: { quests: ['mq02_boat'] },
    summary: "Gus's crab Gerald went for a walk three days ago. Gerald doesn't walk. Gerald contemplates. Follow his tiny, dignified footprints.",
    steps: [
      { text: "Look for Gerald's tracks on Hermit's Islet", objectives: [{ kind: 'use', ids: ['clue_gerald_1'], text: 'Tracks found' }] },
      { text: 'Follow the trail to the Stepping Sands', objectives: [{ kind: 'use', ids: ['clue_gerald_2'], text: 'Trail followed' }] },
      {
        text: 'Ask around at Castaway Camp',
        objectives: [{
          kind: 'talk', npc: 'pip', text: 'Ask Pip',
          lines: [
            "A crab with one big claw and a judging face? He's in my bucket.",
            'He walked here all by himself! I think he wanted to see the bounty board. Take him home. He keeps glaring.',
          ],
        }],
      },
    ],
    rewards: { dollars: 60, items: [{ item: 'charmTurtle' }] },
    text: {
      offer: [
        "Have you seen Gerald? Crab. This big. Wise eyes. One claw slightly bigger, he's sensitive about it.",
        "He went for a walk three days ago. Gerald doesn't walk. Gerald CONTEMPLATES. Something is wrong.",
      ],
      accept: ['Bless you. Start on the beach. He leaves very small footprints. Very dignified footprints.'],
      remind: ["Follow Gerald's tracks. Please. I've been talking to a coconut and it's not the same."],
      turnin: [
        "GERALD! You absolute adventurer! Look at him. He's pretending he was never gone.",
        'Here. My lucky turtle shell. Gerald says you earned it. Gerald is never wrong.',
      ],
    },
  },
  {
    id: 'sq_tide_race', name: 'Race the Tide', kind: 'side', level: 5, giver: 'wren', area: 'stiltreef',
    requires: { quests: ['mq03_lighthouse'] },
    summary: 'Stilt-oysters only show at low tide, and only for a minute. Ring the Stiltwick bell and pick three off the bared reef before the sea comes back.',
    steps: [
      { text: 'Ring the Stiltwick tide bell', objectives: [{ kind: 'use', ids: ['bell_stiltwick'], text: 'Ring the bell' }] },
      {
        text: 'Grab 3 stilt-oysters before the tide comes back',
        objectives: [{ kind: 'use', ids: ['oyster_1', 'oyster_2', 'oyster_3'], need: 3, text: 'Stilt-oysters' }],
        limit: { tideHigh: true, failText: 'The tide is back! The oysters dug in. Wait for the next low tide and try again.' },
      },
    ],
    rewards: { dollars: 50, items: [{ item: 'bubbleweed', count: 2 }] },
    text: {
      offer: [
        'Stilt-oysters only show at low tide, and only for a minute. Silly things. Delicious things.',
        'Ring the bell, pick three off the bared reef, and get them before the sea does.',
        'If the tide catches you, they dig back in. Then you try again, wetter.',
      ],
      accept: ["Run fast, dear. The sea doesn't wait for anybody. Not even me, and I've asked."],
      remind: ['Ring the bell, wait for the reef to bare, grab three oysters. Quick as you like.'],
      turnin: ['Three! And all your toes still attached. Well done.', 'Keep the pearls, dear. I only want the oysters. Shells and all. Don\'t ask.'],
    },
  },
  {
    id: 'sq_delivery', name: 'Special Delivery', kind: 'side', level: 6, giver: 'tully', area: 'stiltwick',
    requires: { quests: ['mq03_lighthouse'] },
    summary: "Granny Wren ordered a new tiller from Tully two years ago. It's finally done. Sail it from Port Barnacle to Stiltwick.",
    steps: [{
      text: 'Sail the tiller to Granny Wren in Stiltwick',
      objectives: [{
        kind: 'talk', npc: 'wren', text: 'Deliver the tiller',
        lines: ['My tiller! Tully finally finished it? Only took him two years. Tell him thank you. And that he is slow.'],
      }],
    }],
    rewards: { dollars: 90, items: [{ item: 'coconut', count: 2 }] },
    text: {
      offer: [
        "Granny Wren ordered a tiller for her boat. I'd sail it over myself, but I'm busy. Napping, mostly.",
        "Take it to Stiltwick for me? It's light. Ish. Don't use it as a paddle.",
      ],
      accept: ["West, then follow the sea stacks. You can't miss it. People do. But you can't."],
      remind: ['The tiller. Stiltwick. Granny Wren. Not a paddle.'],
      turnin: ["She said I'm slow? I'm thorough. There's a difference. A small one.", 'Thanks for the run. Here is the delivery fee.'],
    },
  },
  {
    id: 'sq_ghost', name: 'Ghost Light', kind: 'side', level: 6, giver: 'fitch', area: 'lighthouse',
    requires: { quests: ['mq05_lamp'] },
    summary: "Every night a cold light walks Lighthouse Rock's south beach. Fitch thinks it is his brother Amos and his drowned crew. Lay them to rest.",
    steps: [
      { text: 'At night, find the cold lantern on the south beach', objectives: [{ kind: 'use', ids: ['amos_lantern'], night: true, text: "Amos's lantern" }] },
      {
        text: 'Lay 4 Lost Sailors to rest on Lighthouse Rock',
        objectives: [{ kind: 'kill', enemies: ['lostSailor'], place: 'lighthouse', need: 4, night: true, text: 'Lost Sailors at rest' }],
      },
    ],
    rewards: { dollars: 70, items: [{ item: 'charmGhost' }, { item: 'ghostRope', count: 2 }] },
    text: {
      offer: [
        "Every night a cold light walks my south beach. It's my brother Amos. He kept this lamp before me.",
        'He drowned with his crew. They still walk at night, lost. Lay them to rest, and find his lantern. Please.',
      ],
      accept: ['Go at night. Only at night. Take a coat. Ghosts are draughty.'],
      remind: ["At night, find Amos's cold lantern on the south beach, and lay four Lost Sailors to rest."],
      turnin: [
        'His lantern. Still cold. Still his.',
        'The beach is quiet tonight. First time in a year. Thank you.',
        "Take his locket. He'd want it used by someone who still walks in the daytime.",
      ],
    },
  },

  // ---- band 7-9 ---------------------------------------------------------------------
  {
    id: 'sq_dive', name: 'The Long Breath', kind: 'side', level: 7, giver: 'teo', area: 'coral',
    requires: { quests: ['mq04_wreck'] },
    summary: 'Teo bets you cannot touch all three pearl buoys on the Halo Atoll shelf inside a minute. Teo is wrong. Probably.',
    steps: [{
      text: 'Touch the 3 pearl buoys on the Halo shelf within 60 seconds',
      objectives: [{ kind: 'use', ids: ['buoy_1', 'buoy_2', 'buoy_3'], need: 3, text: 'Buoys touched' }],
      limit: { seconds: 60, failText: 'Too slow! The buoys reset. Catch your breath and try again.' },
    }],
    rewards: { dollars: 70, items: [{ item: 'bubbleweed', count: 3 }] },
    text: {
      offer: [
        "I touched all three pearl buoys on the Halo Atoll shelf. In one minute! Bet you can't.",
        "They're tied at three depths. Shallow, deep, deeper. One minute from the first touch. Not a minute and a half."],
      accept: ['Go! Wait. You have to say go first. Okay, go!'],
      remind: ['Three buoys on the Halo shelf, one minute from the first touch. Go go go!'],
      turnin: ["No way. NO way. You did it? Okay. Okay! You're the champion. For now.", "Here's my lucky bubbleweed. And my lunch money. Don't tell my mum."],
    },
  },
  {
    id: 'sq_pearls', name: 'Clam Jam', kind: 'side', level: 8, giver: 'marisol', area: 'coral',
    requires: { quests: ['mq04_wreck'] },
    summary: 'The giant clams of the Coral Gardens make pearls the size of gull eggs. Marisol wants five, and will pay in coin and fish.',
    steps: [{
      text: 'Bring 5 Sea Pearls from the giant clams',
      objectives: [{ kind: 'collect', item: 'pearl', need: 5, text: 'Sea Pearls', hint: ['clam_1', 'clam_2', 'clam_3', 'clam_4', 'clam_5'] }],
    }],
    take: [{ item: 'pearl', count: 5 }],
    rewards: { dollars: 120, items: [{ item: 'charmKelp' }, { item: 'grilledFish', count: 2 }] },
    text: {
      offer: [
        "The giant clams in the Coral Gardens make pearls the size of gull eggs. Port's mad for them.",
        "Bring me five and you'll get a cut. And a fish. Everybody gets a fish.",
      ],
      accept: ['Pry gently. Clams remember faces.'],
      remind: ['Five pearls from the giant clams in the Coral Gardens, round Halo Atoll.'],
      turnin: ["Ooh, lovely. That one's got a face in it. Is that a face? Never mind.", "Your cut, your fish, and a kelp knot. You'll swim like you've got gills."],
    },
  },
  {
    id: 'sq_emerald', name: 'Emerald Fever', kind: 'side', level: 8, giver: 'barnaby', area: 'mossback',
    requires: { quests: ['mq03_lighthouse'] },
    summary: 'Barnaby wants an Emerald Skink for the empty spot over his bar: the rare green variant of the Mossback Skink. One in sixteen, he says. He counted.',
    steps: [{ text: 'Beat a rare Emerald Skink on Mossback Isle', objectives: [{ kind: 'kill', enemies: ['mossSkink'], rare: true, text: 'Emerald Skink' }], marker: { place: 'mossback' } }],
    rewards: { dollars: 160, items: [{ item: 'charmShark' }] },
    text: {
      offer: [
        'See that empty spot over the bar? It wants an Emerald Skink. Green as envy, shiny as a lie.',
        'Mossback is full of skinks, but the emerald ones are one in a hundred. Well, one in sixteen. I counted.',
      ],
      accept: ['Bring it back and drinks are on the house. One drink. A small one.'],
      remind: ['An EMERALD skink. Green. Shiny. Not the normal ones, I have plenty of those. Somehow.'],
      turnin: ["Oh, she's a beauty. Look at that shine. She'll scare the regulars nicely.", 'A deal is a deal. Your purse, and a sharktooth charm. Won it in a bet. Long story.'],
    },
  },
  {
    id: 'sq_greatmaw', name: 'The Vine That Walks', kind: 'side', level: 9, giver: 'quill', area: 'mossback',
    requires: { quests: ['mq03_lighthouse'] },
    summary: "Quill was mapping Mossback's ruins until something with a great many teeth ate his easel. It's a plant. It walks. Sort it out.",
    steps: [{ text: 'Beat Greatmaw, the Vine That Walks', objectives: [{ kind: 'kill', enemies: ['mossKing'], text: 'Greatmaw', past: true }], marker: { place: 'mossback' } }],
    rewards: { dollars: 150, items: [{ item: 'gingerFizz', count: 2 }] },
    text: {
      offer: [
        "I'm mapping Mossback's ruins. Well, I was. Something with a great many teeth ate my easel.",
        "They call it Greatmaw. It's a plant. It walks. Plants shouldn't walk. Could you sort it out?",
      ],
      accept: ["If you see my easel, it's the one inside the plant."],
      remind: ['Greatmaw. Mossback. Teeth. Easel. In that order.'],
      turnin: ["Gone? Splendid! I'll finish the map. I'll even put your name on it. Small. In a corner.", "My fee for the job. Don't tell my editor."],
    },
  },

  // ---- band 10-12 ------------------------------------------------------------------
  {
    id: 'sq_glowcaps', name: 'Glow Up', kind: 'side', level: 11, giver: 'mote', area: 'falls',
    requires: { quests: ['mq07_below'] },
    summary: 'Glowcaps light their own way, and Mote wants six for the Lanternroot market. They grow wild out by Glasswater Falls and the Shell Dunes.',
    steps: [{
      text: 'Pick 6 Glowcaps',
      objectives: [{ kind: 'collect', item: 'glowcap', need: 6, text: 'Glowcaps', hint: ['glowcap_1', 'glowcap_2', 'glowcap_3', 'glowcap_4', 'glowcap_5', 'glowcap_6'] }],
    }],
    take: [{ item: 'glowcap', count: 6 }],
    rewards: { dollars: 180, items: [{ item: 'grilledFish', count: 2 }] },
    text: {
      offer: [
        'Glowcaps! Little mushrooms that light their own way. Lovely in soup. Lovelier in lanterns.',
        "Six grow wild out by the Falls and the Dunes. I'd fetch them, but the crawlers like my legs.",
      ],
      accept: ['Pick them by the stem. They giggle if you grab the top.'],
      remind: ['Six glowcaps. Falls, Dunes, round about. They glow. That helps.'],
      turnin: ["Six glowcaps, all glowing! I'll light half the market.", 'Your share. Spend it here. Please. Business has been dim.'],
    },
  },
  {
    id: 'sq_skull', name: 'X Marks the Spot', kind: 'side', level: 11, giver: 'rook', area: 'skull',
    requires: { quests: ['mq03_lighthouse'] },
    summary: 'Rook found half a treasure map in a fish. It shows Skull Cove, three hidden levers and a Corsair vault. Rook wants a cut.',
    steps: [
      { text: 'Read the map scratched on the Skull Cove sign', objectives: [{ kind: 'use', ids: ['skull_map'], text: 'Read the sign' }] },
      { text: 'Pull the 3 hidden levers', objectives: [{ kind: 'use', ids: ['lever_skull_1', 'lever_skull_2', 'lever_skull_3'], need: 3, text: 'Levers pulled' }] },
      { text: "Open the Corsairs' vault", objectives: [{ kind: 'use', ids: ['door_skull'], text: 'Open the vault' }] },
      { text: 'Loot the vault', objectives: [{ kind: 'use', ids: ['chest_skull'], text: 'Vault chest' }] },
    ],
    rewards: { dollars: 300 },
    text: {
      offer: [
        'Found half a treasure map in a fish. True story. It shows Skull Cove and three levers.',
        "Gull Corsairs bury their loot there. Pull the levers, open the vault, split it with me? Sixty-forty. Me sixty.",
      ],
      accept: ["Fine. Fifty-fifty. Don't tell my mum I bargained."],
      remind: ['Skull Cove. Read the sign, pull the levers, open the vault. Then come back. Please come back.'],
      turnin: ['You found it?! Ooh. Ahh. That is a lot of gold for a fish map.', "Here's your half. And then some. I'm feeling generous. And a bit scared of you."],
    },
  },
  {
    id: 'sq_dim', name: 'Afraid of the Dark', kind: 'side', level: 12, giver: 'dim', area: 'kelpwood',
    requires: { quests: ['mq07_below'] },
    summary: "Dim's light went out. Glimmerfolk aren't supposed to go out. Dim thinks the spark rolled away in the Standing Kelp.",
    steps: [
      { text: "Search the Standing Kelp for Dim's spark", objectives: [{ kind: 'use', ids: ['clue_dim_1'], text: 'Search the kelp' }] },
      { text: 'Follow the trail to the Drowned Fleet', objectives: [{ kind: 'use', ids: ['clue_dim_2'], text: 'Follow the trail' }] },
      { text: 'Get the spark back from the Coral Golem', objectives: [{ kind: 'kill', enemies: ['coralGolem'], place: 'fleet', text: 'Coral Golem at the Drowned Fleet' }], marker: { place: 'fleet' } },
    ],
    rewards: { dollars: 200, items: [{ item: 'gingerFizz', count: 2 }] },
    text: {
      offer: [
        "My light went out. Glimmerfolk aren't supposed to go out. It's very embarrassing.",
        "I think my spark rolled away when I was playing in the Standing Kelp. Will you find it? I'm not scared. A bit.",
      ],
      accept: ["It's small and warm and it hums when it's happy. Like me. Usually."],
      remind: ['The Standing Kelp. Look for something warm and hummy. Please hurry, it is very dark in here.'],
      turnin: ["My spark! It's warm! I'm warm! I'm GLOWING!", "I'm not crying, it's just bright. Take my savings. All of them. It's a lot of shells."],
    },
  },

  // ---- band 13-15 ------------------------------------------------------------------
  {
    id: 'sq_bones', name: 'A Bone to Pick', kind: 'side', level: 14, giver: 'brakka', area: 'bonefields',
    requires: { quests: ['mq10_maelstrom'] },
    summary: 'Bone Hounds keep nosing round the Emberroot Forge after Brakka\'s anvil. Thin out the pack in the Bonefields.',
    steps: [{ text: 'Beat 8 Bone Hounds in the Bonefields', objectives: [{ kind: 'kill', enemies: ['boneHound'], place: 'bonefields', need: 8, text: 'Bone Hounds' }] }],
    rewards: { dollars: 220, items: [{ item: 'obsidian', count: 3 }, { item: 'charmEmber' }] },
    text: {
      offer: [
        "Bone Hounds keep nosing round my forge. They want my anvil. It's not even edible. I checked.",
        'Thin out the pack in the Bonefields. Eight should make the rest think twice.',
      ],
      accept: ["Go on. And if they fetch, don't throw anything."],
      remind: ['Eight Bone Hounds in the Bonefields. They come in packs. So bring friends. Or a big sword.'],
      turnin: ['Quiet out there. Good. My anvil thanks you.', "Obsidian, and an ember coal charm. Your blows'll leave things smouldering."],
    },
  },
  {
    id: 'sq_kelp', name: 'Something in the Kelp', kind: 'side', level: 14, giver: 'ines', area: 'kelpshelf',
    requires: { quests: ['mq09_gull'] },
    summary: 'Captain Ines has sailed past the Kelpwood Shelf for thirty years. Lately the kelp grabs back. Clear six Kelp Stalkers.',
    steps: [{ text: 'Beat 6 Kelp Stalkers on the Kelpwood Shelf', objectives: [{ kind: 'kill', enemies: ['kelpStalker'], place: 'kelpshelf', need: 6, text: 'Kelp Stalkers' }] }],
    rewards: { dollars: 240, items: [{ item: 'bubbleweed', count: 2 }, { item: 'gingerFizz', count: 2 }] },
    text: {
      offer: [
        "I've sailed past the Kelpwood Shelf for thirty years. Lately the kelp grabs back.",
        "Kelp Stalkers. They hang still and wait. Clear six and I'll pay. I'm retired, not poor.",
      ],
      accept: ['Swim slow. Watch for kelp that watches you.'],
      remind: ['Six Kelp Stalkers. Kelpwood Shelf, east. The kelp with eyes.'],
      turnin: ["Six! The shelf'll be safe for a season. Kelp grows back. So do grudges.", 'Your pay, and something for the road.'],
    },
  },

  // ---- band 16-18 ------------------------------------------------------------------
  {
    id: 'sq_quarry', name: 'Lightning in a Bottle', kind: 'side', level: 17, giver: 'wick', area: 'quarry',
    requires: { quests: ['mq08_beacons'] },
    summary: 'Wick collects stormglass: lightning that hit the sand and stayed. The Stormglass Quarry is full of it, and full of wisps.',
    steps: [{
      text: 'Bring 5 Stormglass from the quarry',
      objectives: [{ kind: 'collect', item: 'stormglass', need: 5, text: 'Stormglass', hint: ['stormglass_1', 'stormglass_2', 'stormglass_3', 'stormglass_4', 'stormglass_5'] }],
    }],
    take: [{ item: 'stormglass', count: 5 }],
    rewards: { dollars: 380, items: [{ item: 'charmStorm' }] },
    text: {
      offer: [
        'Stormglass is lightning that hit the sand and stayed. The quarry is full of it. Full of wisps, too.',
        "Bring me five chunks. I collect them. Don't ask what for. It's for collecting.",
      ],
      accept: ["Don't hold two pieces together. They argue."],
      remind: ['Five chunks from the Stormglass Quarry, far north-east. Crackly ones.'],
      turnin: ["Ooh. That one crackles. That one's sulking. I love them all.", 'A stormglass bead. Lightning likes you now. Try not to stand under trees.'],
    },
  },
  {
    id: 'sq_lastlight', name: 'The Last Bell', kind: 'side', level: 17, giver: 'margo', area: 'lastlight',
    requires: { quests: ['mq09_gull'] },
    summary: "Last Light's bell rang every night so ships knew where the dark water began. Nobody rings it now: the anglers moved in.",
    steps: [
      { text: 'Ring the Last Light bell at night', objectives: [{ kind: 'use', ids: ['bell_lastlight'], night: true, text: 'Ring the bell at night' }] },
      { text: 'Beat 5 Trench Anglers', objectives: [{ kind: 'kill', enemies: ['trenchAngler'], need: 5, text: 'Trench Anglers' }], marker: { place: 'lastlight' } },
    ],
    rewards: { dollars: 400, items: [{ item: 'gingerFizz', count: 3 }] },
    text: {
      offer: [
        "Last Light's bell used to ring every night, so ships knew where the dark water started.",
        'Nobody rings it now. The anglers moved in. Ring it at night, and clear five of the brutes.',
      ],
      accept: ['At night, mind. Day ringing just annoys the gulls.'],
      remind: ['Last Light, far south-east. Ring the bell after dark, then deal with the anglers.'],
      turnin: ["I heard it! All the way from the tavern. Thought I'd dreamed it.", 'Old Margo pays her debts. Here. Every coin I didn\'t drink.'],
    },
  },
  {
    id: 'sq_mother', name: 'Mother of Lures', kind: 'side', level: 18, giver: 'lumen', area: 'hollow',
    requires: { quests: ['mq08_beacons'], level: 14 },
    summary: "Anglers' Hollow glitters like a festival. It isn't one. The Mother of Lures hangs out her lights to catch the lost.",
    steps: [{ text: 'Beat the Mother of Lures in Anglers\' Hollow', objectives: [{ kind: 'kill', enemies: ['hollowMother'], text: 'Mother of Lures', past: true }], marker: { place: 'hollow' } }],
    rewards: { dollars: 400, items: [{ item: 'charmLure' }] },
    text: {
      offer: [
        "Anglers' Hollow glitters like a festival. It isn't one. Something there hangs out lights to catch the lost.",
        'We call her the Mother of Lures. Three of my lamplighters followed her lights. Put her out.',
      ],
      accept: ["Don't look at the lights. Look at the teeth under the lights."],
      remind: ["Anglers' Hollow, south-west. Ignore the pretty lights. Find the big one."],
      turnin: ["She's gone? The Hollow will be dark now. Honestly dark. The good kind.", 'Take her lure. It still pulls at rare things. Use it for good. Or treasure. Treasure is fine.'],
    },
  },

  // ---- endgame (level 20, after the ending) ----------------------------------------------
  {
    id: 'sq_galerider', name: 'The Storm That Hunts', kind: 'side', level: 20, giver: 'odessa', area: 'stormwatch',
    requires: { flags: ['ending_seen'] },
    summary: 'Ships in from Stormwatch tell the same story: a rider in the clouds, lightning for a lance. The Gale-Rider only comes out in a storm.',
    steps: [{ text: 'Find a storm at sea and bring down the Gale-Rider', objectives: [{ kind: 'kill', enemies: ['galeRider'], text: 'The Gale-Rider', past: true }], marker: { place: 'stormwatch' } }],
    rewards: { dollars: 400, items: [{ item: 'gingerFizz', count: 5 }, { item: 'pearl', count: 5 }] },
    text: {
      offer: [
        'Ships in from Stormwatch tell the same story. A rider in the clouds. Lightning for a lance.',
        'The Gale-Rider. It only comes out in a storm. Find one out at sea, and bring it down.',
      ],
      accept: ['Sail INTO the storm, not away. I know. I know. Just do it.'],
      remind: ['Storms are born at Stormwatch. Go there, wait for weather, look up.'],
      turnin: ['Clear skies over Stormwatch for the first time in years. The fishermen are weeping. Happily.', "The harbour's whole reward fund. Don't spend it all on coconut water."],
    },
  },
  {
    id: 'sq_rematch', name: 'Seconds, Anyone?', kind: 'side', level: 20, giver: 'lumen', area: 'throne',
    requires: { flags: ['ending_seen'] },
    summary: 'The sea is crowned, but old things echo. Rustjaw, Scuttle, Maw, the Warden and the Mother of Lures have come back as echoes. Lay them to rest again.',
    steps: [{
      text: 'Lay the five echoes to rest',
      objectives: [
        { kind: 'kill', enemies: ['rustjaw'], text: 'Bosun Rustjaw' },
        { kind: 'kill', enemies: ['captainScuttle'], text: 'Captain Scuttle' },
        { kind: 'kill', enemies: ['admiralMaw'], text: 'Dread Admiral Maw' },
        { kind: 'kill', enemies: ['pearlWarden'], text: 'The Pearl Warden' },
        { kind: 'kill', enemies: ['hollowMother'], text: 'Mother of Lures' },
      ],
    }],
    rewards: { dollars: 400, items: [{ item: 'gingerFizz', count: 5 }, { item: 'pearl', count: 10 }] },
    text: {
      offer: [
        "The sea is crowned, but old things echo. Rustjaw, Scuttle, Maw, the Warden... they've come back. As echoes.",
        'Echoes are weaker than the real thing. Usually. Lay them all to rest again, and the Deep will be grateful.',
      ],
      accept: ['Think of it as practice. Very dangerous practice.'],
      remind: ['Rustjaw, Scuttle, Maw, the Warden, the Mother. Five echoes. Five lullabies.'],
      turnin: ['Every echo, quiet. The Deep hums a happy note. Can you hear it? No? You will.', 'Take this. All of it. You have earned more than lanterns can say.'],
    },
  },
];

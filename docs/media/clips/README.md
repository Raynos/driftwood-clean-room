# Clips

Short videos of play and of the story's cutscenes, each 10 s or less, H.264 at 30 fps with no sound, frame-stepped on a fixed clock.

Re-shoot: `node tools/media/shoot.mjs clips/` (see `../README.md`). Captions live in `tools/media/clips.js`; regenerate this file with `node tools/media/readme.mjs`.

## Contents

- [Sailing the Sandpiper](#sailing-the-sandpiper)
- [Into a storm](#into-a-storm)
- [Down the Maelstrom](#down-the-maelstrom)
- [The diving bell to the Dry Deep](#the-diving-bell-to-the-dry-deep)
- [A fight on the Grinning Gull](#a-fight-on-the-grinning-gull)
- [The sea pours back in](#the-sea-pours-back-in)
- [A day in ten seconds](#a-day-in-ten-seconds)
- [Down the Twin Palms zipline](#down-the-twin-palms-zipline)
- [Up Emberpeak by its vents](#up-emberpeak-by-its-vents)
- [Skimmer down through the floor of the sea](#skimmer-down-through-the-floor-of-the-sea)
- [A walk through Lanternroot](#a-walk-through-lanternroot)
- [A beach fight with the sword](#a-beach-fight-with-the-sword)
- [The breaking wave](#the-breaking-wave)
- [The trident's chain lightning](#the-tridents-chain-lightning)
- [Bosun's Anchor](#bosuns-anchor)
- [The flintlock, both barrels](#the-flintlock-both-barrels)
- [A fight under water](#a-fight-under-water)
- [The Pearl Warden](#the-pearl-warden)
- [Old Hunger rises](#old-hunger-rises)
- [The opening storm](#the-opening-storm)
- [The sea has walked away](#the-sea-has-walked-away)
- [The Grinning Gull opens fire](#the-grinning-gull-opens-fire)
- [Somebody is on the Throne](#somebody-is-on-the-throne)
- [Up a riser, back into the sea](#up-a-riser-back-into-the-sea)

## Sailing the Sandpiper

[![Sailing the Sandpiper](sailing-p.jpg)](sailing-p.mp4)

Video: [sailing-p.mp4](sailing-p.mp4), 8 s, portrait 402x874, 496 KB.

- **What:** Eight seconds at the helm of the Sandpiper between the Crown Stones: a wide white wake, a turn to the left and back, and the Grinning Gull crossing right ahead with Port Barnacle behind.
- **Where:** Open sea from (-40, 40) north; main quest Light the Lamp.
- **Why:** The boat is a real vehicle you steer yourself, and the pirate ship roams the same water (ZONE-DESCRIPTION.md; src/game/boat.ts, src/game/setpieces.ts).

## Into a storm

[![Into a storm](storm-at-sea.jpg)](storm-at-sea.mp4)

Video: [storm-at-sea.mp4](storm-at-sea.mp4), 8 s, portrait 402x874, 874 KB.

- **What:** Sailing at Stormwatch in a storm: two waterspouts stand in front of the spire, one of them throws the Sandpiper into the air in a burst of white water ('The waterspout throws the Sandpiper!'), and it lands beyond them, close under the rock, with the banner for finding Stormwatch.
- **Where:** Open sea from (-150, -150) toward Stormwatch, a front staged at (-185, -185).
- **Why:** 'Storms you watch come in from far off, with waterspouts and lightning' (ZONE-DESCRIPTION.md; stepStorm in src/game/setpieces.ts).

## Down the Maelstrom

[![Down the Maelstrom](the-maelstrom.jpg)](the-maelstrom.mp4)

Video: [the-maelstrom.mp4](the-maelstrom.mp4), 10 s, portrait 402x874, 1071 KB.

- **What:** Ten seconds down the Maelstrom: the Sandpiper goes over the rim in the rain, heels on the spinning wall of water and is carried round and down until the keep's roofs show below.
- **Where:** The Maelstrom (178, -145), sailed into by script; main quest Into the Maelstrom.
- **Why:** The second mini dungeon is a whirlpool 'which you sail your own boat into and ride down the spiral' (ZONE-DESCRIPTION.md).

## The diving bell to the Dry Deep

[![The diving bell to the Dry Deep](diving-bell.jpg)](diving-bell.mp4)

Video: [diving-bell.mp4](diving-bell.mp4), 10 s, portrait 402x874, 557 KB.

- **What:** The diving bell from the start: 'The bell seals shut. Down we go.' The Sandpiper, glass dome over it, sinks past a Crown Stone through turquoise and dark blue water, out of the ceiling into the Dry Deep between hanging lanterns, and down to the Throne of Tides.
- **Where:** Open sea by the Crown Stones (5, 45), down to the Throne; main quest Into the Maelstrom.
- **Why:** The bell drops your own boat straight down to the Dry Deep and brings it back up (dive() in src/game/traversal.ts).

## A fight on the Grinning Gull

[![A fight on the Grinning Gull](aboard-the-gull.jpg)](aboard-the-gull.mp4)

Video: [aboard-the-gull.mp4](aboard-the-gull.mp4), 7 s, portrait 402x874, 921 KB.

- **What:** Weak: a fight on the Grinning Gull's quarterdeck under way: the deck crew, big red telegraphs, and Captain Scuttle's boss bar, but the Captain's own back fills the lens in most of the second half.
- **Where:** The Gull's helm, wherever she sails; main quest The Grinning Gull.
- **Why:** 'Sail alongside, jump and climb aboard, and fight the pirates on her decks' (ZONE-DESCRIPTION.md; the Gull in src/game/setpieces.ts).

## The sea pours back in

[![The sea pours back in](the-tide-comes-in.jpg)](the-tide-comes-in.mp4)

Video: [the-tide-comes-in.mp4](the-tide-comes-in.mp4), 8 s, portrait 402x874, 193 KB.

- **What:** The sea pours back over the Stepping Sands: bare sand round the Marigold's hull, then foam running in from both sides, and in a few seconds three small sandbars are all that is left of the way across. Stiltwick stands dry on its stilts behind.
- **Where:** A lens over the Stepping Sands, looking out past the Marigold; the tide's own phase, run faster by the shooter.
- **Why:** 'As it climbs again the sea pours back in, fast' (ZONE-DESCRIPTION.md; tidePhase in src/world/env.ts).

## A day in ten seconds

[![A day in ten seconds](a-day-passes.jpg)](a-day-passes.mp4)

Video: [a-day-passes.mp4](a-day-passes.mp4), 10 s, landscape 874x402, 387 KB.

- **What:** A whole day over Driftwood Isle in ten seconds: morning, noon, golden hour, a blue starry night and the next morning, the camp's and lighthouse's lights coming on.
- **Where:** A lens at (-10, 34, 165); the day phase run by the shooter, about 90 times faster than in play.
- **Why:** A long day and a short moonlit night (DAY_LENGTH in src/world/layout.ts; src/render/sky.ts).

## Down the Twin Palms zipline

[![Down the Twin Palms zipline](zipline.jpg)](zipline.mp4)

Video: [zipline.mp4](zipline.mp4), 8 s, portrait 402x874, 412 KB.

- **What:** The ride down the Twin Palms zipline: Kit hangs from the cable by both hands over the Great Driftwood, the root lift and the lagoon, Emberpeak ahead all the way.
- **Where:** From (-91, 81.5) to (-8, 128).
- **Why:** Ziplines are one of the zone's ways around (ZIP_SPOTS in src/sim/quests/content/traversal.ts).

## Up Emberpeak by its vents

[![Up Emberpeak by its vents](ember-vents.jpg)](ember-vents.mp4)

Video: [ember-vents.mp4](ember-vents.mp4), 8 s, portrait 402x874, 489 KB.

- **What:** Up Emberpeak by its vents: Kit runs into the first vent by the red banner, is thrown up beside the lava seam to a ledge, crosses, and the second vent takes him higher.
- **Where:** From the Emberpeak landing (150, 20) up vent_1 and vent_2; main quest The Mountain's Heart.
- **Why:** The vents chain the climb to the caldera (VENT_SPOTS in src/sim/quests/content/traversal.ts).

## Skimmer down through the floor of the sea

[![Skimmer down through the floor of the sea](skimmer.jpg)](skimmer.mp4)

Video: [skimmer.mp4](skimmer.mp4), 8 s, portrait 402x874, 279 KB.

- **What:** Skimmer dives at the floor of the open sea, spiralling down, and the floor lets Kit through: a flash of pale water, 'Discovered: The Throne of Tides', and he glides on under a ceiling of sea with the Dry Deep's lights far below.
- **Where:** Open water in the middle of the sea, started 14 m above the floor; main quest The Floor of the Sea.
- **Why:** The crossing between the two worlds, with no loading screen (through in src/game/traversal.ts).

## A walk through Lanternroot

[![A walk through Lanternroot](lanternroot-walk.jpg)](lanternroot-walk.mp4)

Video: [lanternroot-walk.mp4](lanternroot-walk.mp4), 8 s, portrait 402x874, 798 KB.

- **What:** A run through Lanternroot: the 'Discovered' banner, lanterns on long cords, mushroom houses, Elder Lumen by the great root, waterfalls from the ceiling of the sea and a rainbow over the terraces beyond.
- **Where:** Lanternroot (-70, 118) toward the plaza, y -168.
- **Why:** The Dry Deep is a world of its own with its own places and people (lanternroot() in src/render/sitesDeep.ts).

## A beach fight with the sword

[![A beach fight with the sword](sword-fight.jpg)](sword-fight.mp4)

Video: [sword-fight.mp4](sword-fight.mp4), 8 s, portrait 402x874, 360 KB.

- **What:** A beach fight: light hits and a whirl on crabs, a jelly and a gull in sunglasses, red shapes on the sand before each blow, damage numbers, and the title 'Crab Rangoon'd' for the first crab.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script at level 6. Level 4.
- **Why:** Every swing and kill gives feedback: hit-stop, numbers, a title for a first kill (src/game/actions.ts; the titles in src/sim/quests/content/bounties.ts).

## The breaking wave

[![The breaking wave](breaking-wave.jpg)](breaking-wave.mp4)

Video: [breaking-wave.mp4](breaking-wave.mp4), 6 s, portrait 402x874, 255 KB.

- **What:** The Breaking Wave: a wall of white water leaves the sword and rolls down the sand, then light hits finish a deckhand and a Barnacle Bruiser, and the title 'Swabbed the Deck' comes up.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script. Level 10.
- **Why:** The sword's second skill (docs/DESIGN.md, The player; skillStrike in src/game/combat/fighter.ts).

## The trident's chain lightning

[![The trident's chain lightning](trident-storm.jpg)](trident-storm.mp4)

Video: [trident-storm.mp4](trident-storm.mp4), 7 s, portrait 402x874, 375 KB.

- **What:** The Stormglass Trident against a pirate crew: thrusts that build charge, then Kit lifts it overhead and Stormcall hits, a powder monkey goes up in black smoke, and the fight goes on inside three red telegraphs.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script at level 20. Level 15.
- **Why:** Hits build charge, the charged thrust chains lightning (docs/DESIGN.md; skillStrike in src/game/combat/fighter.ts).

## Bosun's Anchor

[![Bosun's Anchor](anchor-drop.jpg)](anchor-drop.mp4)

Video: [anchor-drop.mp4](anchor-drop.mp4), 6 s, portrait 402x874, 401 KB.

- **What:** Bosun's Anchor: heavy swings that knock a Barnacle Bruiser flat, then the Anchor Drop, a leap and a ground slam, and a last blow that breaks the crab open, under the title 'Swabbed the Deck'.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script at level 13. Level 8.
- **Why:** Slow and heavy, it slams (docs/DESIGN.md; skillStrike in src/game/combat/fighter.ts).

## The flintlock, both barrels

[![The flintlock, both barrels](flintlock.jpg)](flintlock.mp4)

Video: [flintlock.mp4](flintlock.mp4), 5 s, portrait 402x874, 458 KB.

- **What:** The flintlock under water in first person: a shark swims right across the lens, takes two bolts, a Reef Eel comes in jaws first and is shot too, and the title 'Jawbreaker' comes up.
- **Where:** The Coral Gardens (119, -10, 79); main quest Into the Maelstrom.
- **Why:** Aiming drops into first person, and under water the flintlock fires its water barrel (docs/DESIGN.md; src/game/aim.ts).

## A fight under water

[![A fight under water](underwater-fight.jpg)](underwater-fight.mp4)

Video: [underwater-fight.mp4](underwater-fight.mp4), 8 s, portrait 402x874, 477 KB.

- **What:** A fight under water with the trident: thrusts through an eel and a Lantern Jelly, a Stormcall, red telegraphs lying on the sand below, then a Tigerfin Shark lining up its charge.
- **Where:** The Coral Gardens (119, -10, 79), the foes spawned by script at level 18. Level 15.
- **Why:** Underwater combat is a headline feature (ZONE-DESCRIPTION.md, Features).

## The Pearl Warden

[![The Pearl Warden](pearl-warden.jpg)](pearl-warden.mp4)

Video: [pearl-warden.mp4](pearl-warden.mp4), 8 s, portrait 402x874, 308 KB.

- **What:** The Pearl Warden in the Sunken Palace: Kit swims up to it, trident hits land and a Stormcall breaks over it, then it swims up on to the colonnade and winds up its next blow from there.
- **Where:** The Sunken Palace (165, 155), under water; main quest The Drowned Court.
- **Why:** The third mini dungeon's boss (Warden in src/sim/combat/bosses.ts).

## Old Hunger rises

[![Old Hunger rises](old-hunger.jpg)](old-hunger.mp4)

Video: [old-hunger.mp4](old-hunger.mp4), 8 s, portrait 402x874, 590 KB.

- **What:** Old Hunger in the wall of water: jaws wide open, eyes lit and the lantern swinging on its stalk, he drifts behind the pillars and shuts his mouth, two of his arms standing at the arena's rim, Kit small in front.
- **Where:** The Throne of Tides (0, 30), y -212; main quest The Light Left On, the finale started by script.
- **Why:** The final boss at the end of the main quest (startFinale in src/sim/combat/index.ts; the finale in src/game/setpieces.ts).

## The opening storm

[![The opening storm](story-the-storm.jpg)](story-the-storm.mp4)

Video: [story-the-storm.mp4](story-the-storm.mp4), 7 s, desktop 1440x900, 540 KB.

- **What:** The opening, seven seconds of it: a boy in a very small boat at night, 'Is that all you've got?', and the storm answers with a waterspout, '...Please let that be all you've got.', and a white flash.
- **Where:** One of the game's own cutscenes, with its own lens and subtitles; the start of a new game.
- **Why:** The story starts in the middle of it, before a word of explanation (sailIn in src/game/shots/story.ts).

## The sea has walked away

[![The sea has walked away](story-the-sea-leaves.jpg)](story-the-sea-leaves.mp4)

Video: [story-the-sea-leaves.mp4](story-the-sea-leaves.mp4), 7 s, desktop 1440x900, 159 KB.

- **What:** The sea has walked away: Kit on wet sand where the water was, 'The whole sea just... left.', then the Marigold standing high and dry, 'Hello, Marigold.'
- **Where:** One of the game's own cutscenes, with its own lens and subtitles; Low Tide at the Marigold, when the tide bell is answered.
- **Why:** The tide opens the first dungeon, and the wreck is the ship Kit's sister sailed on (mq04.scene in src/story/script/main.txt).

## The Grinning Gull opens fire

[![The Grinning Gull opens fire](story-the-broadside.jpg)](story-the-broadside.mp4)

Video: [story-the-broadside.mp4](story-the-broadside.mp4), 8 s, desktop 1440x900, 374 KB.

- **What:** The Grinning Gull bears down under black sails between the Crown Stones, Captain Scuttle shouting: 'A bathtub! They've sent a boy in a BATHTUB! Fire!', and the first gun goes off.
- **Where:** One of the game's own cutscenes, with its own lens and subtitles; The Grinning Gull, when the ship first sees the Sandpiper.
- **Why:** The pirate ship is met before it is fought (src/game/shots/story.ts).

## Somebody is on the Throne

[![Somebody is on the Throne](story-somebody.jpg)](story-somebody.mp4)

Video: [story-somebody.mp4](story-somebody.mp4), 9 s, desktop 1440x900, 300 KB.

- **What:** Spoiler. The wall of water round the Throne lights up from inside, 'There's somebody in there.', and the lens goes through it to a girl on the seat, holding a crown up with both hands.
- **Where:** One of the game's own cutscenes, with its own lens and subtitles; the end of Three Lanterns.
- **Why:** The place the whole zone points at is somebody Kit knows (src/game/shots/story.ts).

## Up a riser, back into the sea

[![Up a riser, back into the sea](riser.jpg)](riser.mp4)

Video: [riser.mp4](riser.mp4), 8 s, portrait 402x874, 419 KB.

- **What:** Up a riser: a column of bubbles lifts Kit off the terraces of the Dry Deep, past a root lift's line and the hanging undersides of the islands, up to the bright ceiling of the sea.
- **Where:** The Glasswater side of Lanternroot (-92, 23), y -200 and up; main quest Three Lanterns.
- **Why:** Risers are how a player gets back up into the sea without a boat (src/game/traversal.ts).

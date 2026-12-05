# Clips

Short gameplay videos, each 10 s or less, H.264 at 30 fps with no sound, frame-stepped on a fixed clock.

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

## Sailing the Sandpiper

[![Sailing the Sandpiper](sailing-p.jpg)](sailing-p.mp4)

Video: [sailing-p.mp4](sailing-p.mp4), 8 s, portrait 402x874, 1483 KB.

- **What:** Eight seconds at the helm of the Sandpiper heading north between the Crown Stones: the bow cuts foam, the boat leans into a turn, and the Grinning Gull sails across ahead with Port Barnacle behind.
- **Where:** Open sea from (-40, 40) north; main quest Light the Lamp.
- **Why:** The boat is a real vehicle you steer yourself, and the pirate ship roams the same water (ZONE-DESCRIPTION.md; src/game/boat.ts, src/game/setpieces.ts).

## Into a storm

[![Into a storm](storm-at-sea.jpg)](storm-at-sea.mp4)

Video: [storm-at-sea.mp4](storm-at-sea.mp4), 8 s, portrait 402x874, 1709 KB.

- **What:** Sailing into a storm front off Stormwatch: rain sheets, the spire and a waterspout ahead, white water over the bow, until the squall closes in grey and the place banner for Stormwatch comes up.
- **Where:** Open sea from (-150, -150) toward Stormwatch, a front staged at (-185, -185).
- **Why:** 'Storms you watch come in from far off, with waterspouts and lightning' (ZONE-DESCRIPTION.md; stepStorm in src/game/setpieces.ts).

## Down the Maelstrom

[![Down the Maelstrom](the-maelstrom.jpg)](the-maelstrom.mp4)

Video: [the-maelstrom.mp4](the-maelstrom.mp4), 10 s, portrait 402x874, 1700 KB.

- **What:** Ten seconds down the Maelstrom: the Sandpiper caught on the rim, swung round the spinning wall of water and carried down the funnel.
- **Where:** The Maelstrom (178, -145), sailed into by script; main quest Into the Maelstrom.
- **Why:** The second mini dungeon is a whirlpool 'which you sail your own boat into and ride down the spiral' (ZONE-DESCRIPTION.md).

## The diving bell to the Dry Deep

[![The diving bell to the Dry Deep](diving-bell.jpg)](diving-bell.mp4)

Video: [diving-bell.mp4](diving-bell.mp4), 10 s, portrait 402x874, 1898 KB.

- **What:** The diving bell from the start: the Sandpiper on the open sea, the bell seals over her and sinks through the sea, out through the ceiling into the Dry Deep and down toward the Throne of Tides, the place banner coming up.
- **Where:** Open sea near (-30, 40) down to the Dry Deep; main quest Into the Maelstrom.
- **Why:** The bell drops your own boat straight down to the Dry Deep and brings it back up (dive() in src/game/traversal.ts).

## A fight on the Grinning Gull

[![A fight on the Grinning Gull](aboard-the-gull.jpg)](aboard-the-gull.mp4)

Video: [aboard-the-gull.mp4](aboard-the-gull.mp4), 8 s, portrait 402x874, 1660 KB.

- **What:** Weak: a fight on the Grinning Gull's quarterdeck: the hero at the wheel trades blows with the deck crew under Captain Scuttle's boss bar; in the last second the camera drops into the rail.
- **Where:** The Gull's helm, wherever she sails; main quest The Grinning Gull.
- **Why:** 'Sail alongside, jump and climb aboard, and fight the pirates on her decks' (ZONE-DESCRIPTION.md; the Gull in src/game/setpieces.ts).

## The sea pours back in

[![The sea pours back in](the-tide-comes-in.jpg)](the-tide-comes-in.mp4)

Video: [the-tide-comes-in.mp4](the-tide-comes-in.mp4), 10 s, portrait 402x874, 675 KB.

- **What:** The sea pouring back over the Stepping Sands: the bare sandbars by the Marigold go under as the water rises, run by script over ten seconds.
- **Where:** A lens at (-104, 20, 96); the tide phase run from 0.5 to 0.05 by the shooter; in play the sea pours back in about 15 seconds (docs/DESIGN.md, Space).
- **Why:** 'As it climbs again the sea pours back in, fast' (ZONE-DESCRIPTION.md; tidePhase in src/world/env.ts).

## A day in ten seconds

[![A day in ten seconds](a-day-passes.jpg)](a-day-passes.mp4)

Video: [a-day-passes.mp4](a-day-passes.mp4), 10 s, landscape 874x402, 1084 KB.

- **What:** A whole day over Driftwood Isle in ten seconds: morning, noon, golden hour, a blue starry night and the next morning, the camp and lighthouse lights coming on.
- **Where:** A lens at (-10, 34, 165); the day phase run by the shooter, about 90 times faster than in play.
- **Why:** A long day and a short moonlit night (DAY_LENGTH in src/world/layout.ts; src/render/sky.ts).

## Down the Twin Palms zipline

[![Down the Twin Palms zipline](zipline.jpg)](zipline.mp4)

Video: [zipline.mp4](zipline.mp4), 8 s, portrait 402x874, 1207 KB.

- **What:** The ride down the Twin Palms zipline from the Driftwood lookout: over the jungle and the beach, out across the lagoon to Twin Palms, where the place banner comes up.
- **Where:** From (-91, 81.5) to (-8, 128).
- **Why:** Ziplines are one of the zone's ways around (ZIP_SPOTS in src/sim/quests/content/traversal.ts).

## Up Emberpeak by its vents

[![Up Emberpeak by its vents](ember-vents.jpg)](ember-vents.mp4)

Video: [ember-vents.mp4](ember-vents.mp4), 8 s, portrait 402x874, 1090 KB.

- **What:** Up Emberpeak by its vents: the hero walks into the first vent and is thrown up the lava seam from ledge to ledge.
- **Where:** From the Emberpeak landing (150, 20) up vent_1 and vent_2.
- **Why:** The vents chain the climb to the caldera (VENT_SPOTS in src/sim/quests/content/traversal.ts).

## Skimmer down through the floor of the sea

[![Skimmer down through the floor of the sea](skimmer.jpg)](skimmer.mp4)

Video: [skimmer.mp4](skimmer.mp4), 8 s, portrait 402x874, 1254 KB.

- **What:** Skimmer swims the hero down through the open sea, wings wide and trailing light, then levels out over the sandy floor off Driftwood Isle.
- **Where:** Open water from (-30, -60, -40); main quest The Floor of the Sea.
- **Why:** Fast under water: the manta covers the sea floor at speed (ZONE-DESCRIPTION.md; callManta in src/game/traversal.ts).

## A walk through Lanternroot

[![A walk through Lanternroot](lanternroot-walk.jpg)](lanternroot-walk.mp4)

Video: [lanternroot-walk.mp4](lanternroot-walk.mp4), 8 s, portrait 402x874, 1302 KB.

- **What:** A walk through Lanternroot: the lamp posts, glowing mushrooms and waterfalls from the ceiling of the sea, villagers on the paths.
- **Where:** Lanternroot (-70, 118) toward the plaza, y -168.
- **Why:** The Dry Deep is a world of its own with its own places and people (lanternroot() in src/render/sitesDeep.ts).

## A beach fight with the sword

[![A beach fight with the sword](sword-fight.jpg)](sword-fight.mp4)

Video: [sword-fight.mp4](sword-fight.mp4), 8 s, portrait 402x874, 767 KB.

- **What:** A beach fight: light hits and a whirl on crabs, a jelly and a gull, damage numbers, kills, and title banners ('Crab Rangoon'd', 'Puddle Jumper') for the first kill of each kind.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** Every swing and kill gives feedback: hit-stop, numbers, a title for each first kill (src/game/actions.ts; bounties in src/sim/quests/content/bounties.ts).

## The breaking wave

[![The breaking wave](breaking-wave.jpg)](breaking-wave.mp4)

Video: [breaking-wave.mp4](breaking-wave.mp4), 6 s, portrait 402x874, 458 KB.

- **What:** The breaking wave rolls down the sand into a bruiser, a deckhand and a ghost; then the sword finishes them with light hits under a deckhand's red telegraph.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script. Level 10.
- **Why:** The sword's tier-2 skill (docs/DESIGN.md, The player; skillStrike in src/game/actions.ts).

## The trident's chain lightning

[![The trident's chain lightning](trident-storm.jpg)](trident-storm.mp4)

Video: [trident-storm.mp4](trident-storm.mp4), 7 s, portrait 402x874, 702 KB.

- **What:** The Stormglass Trident: thrusts build charge, then Stormcall arcs lightning through a line of pirates (122, 81) and they fall one by one.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** Hits build charge, the charged thrust chains lightning (docs/DESIGN.md).

## Bosun's Anchor

[![Bosun's Anchor](anchor-drop.jpg)](anchor-drop.mp4)

Video: [anchor-drop.mp4](anchor-drop.mp4), 6 s, portrait 402x874, 550 KB.

- **What:** Bosun's Anchor: heavy swings and then the Anchor Drop, a leap and a ground slam in a white shockwave.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** Slow and heavy, it slams (docs/DESIGN.md).

## The flintlock, both barrels

[![The flintlock, both barrels](flintlock.jpg)](flintlock.mp4)

Video: [flintlock.mp4](flintlock.mp4), 7 s, portrait 402x874, 810 KB.

- **What:** The flintlock under water in first person: water-barrel bolts spin out at a Reef Eel and a Tigerfin until both are down.
- **Where:** The Coral Gardens (119, -10, 79).
- **Why:** Under water the flintlock fires its water barrel: a slow spinning bolt that pierces (docs/DESIGN.md).

## A fight under water

[![A fight under water](underwater-fight.jpg)](underwater-fight.mp4)

Video: [underwater-fight.mp4](underwater-fight.mp4), 8 s, portrait 402x874, 945 KB.

- **What:** A fight under water: trident thrusts and two Stormcalls through an eel, a shark and a jelly, red telegraphs on the sand below.
- **Where:** The Coral Gardens (119, -10, 79).
- **Why:** Underwater combat is a headline feature (ZONE-DESCRIPTION.md, Features).

## The Pearl Warden

[![The Pearl Warden](pearl-warden.jpg)](pearl-warden.mp4)

Video: [pearl-warden.mp4](pearl-warden.mp4), 8 s, portrait 402x874, 662 KB.

- **What:** The Pearl Warden fight in the Sunken Palace: its pearls orbit and strike, the hero cuts back with the trident, the boss bar draining.
- **Where:** The Sunken Palace (165, 155), under water; main quest The Drowned Court.
- **Why:** The third mini dungeon's boss (Warden in src/sim/combat/bosses.ts).

## Old Hunger rises

[![Old Hunger rises](old-hunger.jpg)](old-hunger.mp4)

Video: [old-hunger.mp4](old-hunger.mp4), 10 s, portrait 402x874, 1243 KB.

- **What:** Old Hunger rises: the sea pours down around the Throne of Tides, the Tide-Eater lifts out of the water with its eyes lit, and its boss bar comes up.
- **Where:** The Throne of Tides (0, 30), y -212; main quest Crown the Tide, the finale started by script.
- **Why:** The final boss at the end of the main quest (startFinale in src/sim/combat/index.ts; the finale in src/game/setpieces.ts).

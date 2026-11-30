# Features

One showcase per system.

Re-shoot: `node tools/media/shoot.mjs features/` (see `../README.md`). Captions live in `tools/media/shots.js`; regenerate this file with `node tools/media/readme.mjs`.

## Contents

- [The Sandpiper under sail](#the-sandpiper-under-sail)
- [The Broad Sail and the Bow Lantern at night](#the-broad-sail-and-the-bow-lantern-at-night)
- [The diving bell going down](#the-diving-bell-going-down)
- [Beached on any shore](#beached-on-any-shore)
- [Aboard the Grinning Gull](#aboard-the-grinning-gull)
- [The flying-fish race](#the-flying-fish-race)
- [A storm front coming in](#a-storm-front-coming-in)
- [Riding the Maelstrom down](#riding-the-maelstrom-down)
- [Swimming off the beach](#swimming-off-the-beach)
- [Skimmer dives through the floor of the sea](#skimmer-dives-through-the-floor-of-the-sea)
- [The Marigold when the sea pours back in](#the-marigold-when-the-sea-pours-back-in)
- [The Twin Palms zipline](#the-twin-palms-zipline)
- [A riser: a column of sea pouring up](#a-riser-a-column-of-sea-pouring-up)
- [The Emberpeak vents](#the-emberpeak-vents)
- [The harpoon pulls you to a heavy foe](#the-harpoon-pulls-you-to-a-heavy-foe)
- [Ringing a tide bell](#ringing-a-tide-bell)
- [Resting at a campfire](#resting-at-a-campfire)
- [A cache in the Drowned Fleet](#a-cache-in-the-drowned-fleet)
- [The day: dawn](#the-day-dawn)
- [The day: noon](#the-day-noon)
- [The day: dusk](#the-day-dusk)
- [The day: night](#the-day-night)

## The Sandpiper under sail

![The Sandpiper under sail](the-sandpiper.jpg)

- **What:** The Sandpiper from the side under full sail: the hero at the tiller, the red pennant, the wake curling off the stern, Port Barnacle on the horizon.
- **Where:** Open sea near (-40, 30), heading north; main quest Light the Lamp.
- **Why:** 'Your own small sailboat, sailed anywhere': a real vehicle you steer yourself (ZONE-DESCRIPTION.md, In the zone; src/game/boat.ts).

## The Broad Sail and the Bow Lantern at night

![The Broad Sail and the Bow Lantern at night](lantern-at-night.jpg)

- **What:** The Sandpiper at night with the Broad Sail and the Bow Lantern: a pool of warm light on the dark water, the Crown Stones lit blue, stars overhead.
- **Where:** Open sea near (-40, 30), 22:30; both fittings given by script.
- **Why:** 'Fit it out as you level: a bigger sail, a lantern, a diving bell' (ZONE-DESCRIPTION.md; the fittings in src/data/items.ts).

## The diving bell going down

![The diving bell going down](diving-bell.jpg)

- **What:** The diving bell going down: the Sandpiper sealed in a glass bell sinking through the sea toward the glowing Dry Deep below.
- **Where:** Open sea near (-30, 40), the bell started by script; main quest Into the Maelstrom.
- **Why:** The bell takes your own boat straight down to the Dry Deep and back up (dive() in src/game/traversal.ts).

## Beached on any shore

![Beached on any shore](beached.jpg)

- **What:** The Sandpiper run up on Driftwood's south beach beside the camp jetty, the hero still at the tiller, the 'Disembark' prompt showing.
- **Where:** Driftwood Isle's south beach (-58, 128), sailed in by script.
- **Why:** 'Slide into the shallows, beach it on any shore and dive off the bow' (ZONE-DESCRIPTION.md).

## Aboard the Grinning Gull

![Aboard the Grinning Gull](aboard-the-gull.jpg)

- **What:** Aboard the Grinning Gull: the hero at the ship's wheel on the quarterdeck, a pirate at the rail, Captain Scuttle's boss bar across the top, the masts and rigging overhead.
- **Where:** The Grinning Gull's helm, wherever she sails; main quest The Grinning Gull.
- **Why:** 'One pirate ship roams the ocean. Sail alongside, jump and climb aboard, and fight the pirates on her decks' (ZONE-DESCRIPTION.md; the Gull in src/game/setpieces.ts).

## The flying-fish race

![The flying-fish race](flying-fish-race.jpg)

- **What:** Weak: the Flying-Fish Race: the Sandpiper racing past a Crown Stone in a spray of foam; the flying fish themselves do not show in the still.
- **Where:** Open sea near (-40, 30), the happening started by script.
- **Why:** 'Dolphins and flying fish racing the bow' (ZONE-DESCRIPTION.md; flying_fish_race in src/sim/quests/content/happenings.ts).

## A storm front coming in

![A storm front coming in](storm-front.jpg)

- **What:** Sailing into a storm front: rain, grey sky, a waterspout of white water ahead and a lightning strike hitting the boat (-68).
- **Where:** Open sea near Stormwatch (-150, -150), a front staged at (-190, -190).
- **Why:** 'Storms you watch come in from far off, with waterspouts and lightning' (ZONE-DESCRIPTION.md; stepStorm in src/game/setpieces.ts).

## Riding the Maelstrom down

![Riding the Maelstrom down](the-maelstrom-ride.jpg)

- **What:** Riding the Maelstrom down: the Sandpiper on the spinning wall of the whirlpool, white streaks of water all round; the HUD steps back for the ride.
- **Where:** The Maelstrom (178, -145), sailed into by script; main quest Into the Maelstrom.
- **Why:** The whirlpool dungeon is one 'you sail your own boat into and ride down the spiral' (ZONE-DESCRIPTION.md; the spiral in src/game/setpieces.ts).

## Swimming off the beach

![Swimming off the beach](swimming.jpg)

- **What:** Swimming off Driftwood's beach: the hero's head and shoulders above the water, the island and its palms ahead.
- **Where:** Off Driftwood Isle's south beach (-44, 146).
- **Why:** Swimming and diving are core: the surface is the way into everything below (ZONE-DESCRIPTION.md, Features; swim in src/game/player.ts).

## Skimmer dives through the floor of the sea

![Skimmer dives through the floor of the sea](skimmer-through-the-floor.jpg)

- **What:** Skimmer diving with the hero on its back, bubbles streaming, the floor of the sea opening below.
- **Where:** Open water near (-30, -70, -40), above the Dry Deep's ceiling; main quest The Floor of the Sea.
- **Why:** 'Fast under water': the manta is the zone's way to cover the sea floor at speed and to get down into the Dry Deep (ZONE-DESCRIPTION.md; callManta in src/game/traversal.ts).

## The Marigold when the sea pours back in

![The Marigold when the sea pours back in](marigold-flooded.jpg)

- **What:** The Marigold's hold with the sea back in: the hero swimming at the surface of the flooded hold, the hull's ribs standing out of the water.
- **Where:** The Marigold (-172, 46) at high tide; main quest Low Tide at the Marigold.
- **Why:** The wreck is 'walked dry at low tide and swum when the sea pours back in' (ZONE-DESCRIPTION.md).

## The Twin Palms zipline

![The Twin Palms zipline](zipline.jpg)

- **What:** The hero riding the Twin Palms zipline down from the Driftwood lookout, the island's beach below, Emberpeak far off.
- **Where:** The Twin Palms Zipline, from (-91, 81.5) to (-8, 128).
- **Why:** 'Optional extras: ziplines, rope bridges, cliffs' (ZONE-DESCRIPTION.md; ZIP_SPOTS in src/sim/quests/content/traversal.ts).

## A riser: a column of sea pouring up

![A riser: a column of sea pouring up](riser.jpg)

- **What:** A riser in the Dry Deep: the hero lifted up a column of light toward the ceiling of the sea.
- **Where:** The Lanternroot Riser (-92, 23), y about -150.
- **Why:** Risers carry you from the Dry Deep floor back up into the sea (RISER_SPOTS in src/sim/quests/content/traversal.ts).

## The Emberpeak vents

![The Emberpeak vents](ember-vents.jpg)

- **What:** An Emberpeak vent throwing the hero up the mountain in a column of hot air, the lava seam beside him.
- **Where:** vent_1 on Emberpeak (156.5, 21).
- **Why:** Five vents chain the climb from the landing to the caldera (VENT_SPOTS in src/sim/quests/content/traversal.ts; mq11_ember).

## The harpoon pulls you to a heavy foe

![The harpoon pulls you to a heavy foe](harpoon-grapple.jpg)

- **What:** The harpoon has hit a Coral Golem: too heavy to reel in, so it pulled the hero across the sand to it; a 49 and the golem's bar.
- **Where:** The Stepping Sands at low water (-124, 78), the golem spawned by script.
- **Why:** The harpoon 'reels light foes in, pulls you to heavy foes and to cliffs and masts' (docs/DESIGN.md, The player).

## Ringing a tide bell

![Ringing a tide bell](tide-bell.jpg)

- **What:** Ringing the tide bell on the Stepping Sands: the hero at the bell frame on the bar, the sea drawn back.
- **Where:** bell_sands (-126, 81); main quest Low Tide at the Marigold.
- **Why:** Bells call the low tide so you can walk where the sea was (bell_sands in src/sim/quests/content/interactables.ts).

## Resting at a campfire

![Resting at a campfire](campfire.jpg)

- **What:** Resting at Castaway Camp's campfire in the evening: the hero by the fire and kettle, Nana Koa's stall lit behind.
- **Where:** campfire_camp (-70, 105), 20:00.
- **Why:** Campfires are the safe places you rest at and come back to (campfire_camp in src/sim/quests/content/interactables.ts).

## A cache in the Drowned Fleet

![A cache in the Drowned Fleet](cache.jpg)

- **What:** A cache opened in the Drowned Fleet: the chest beside the hero, the sand dollars up by 110, the wrecked hulls glowing behind.
- **Where:** The Drowned Fleet (22, -118), y -202.
- **Why:** Sixteen caches above and below the sea, and finishing the set pays out (CACHE_AT in src/sim/quests/content/collectibles.ts).

## The day: dawn

![The day: dawn](day-dawn.jpg)

(landscape 874x402)

- **What:** Dawn: Driftwood Isle in pink light from the sea, the lighthouse on the horizon.
- **Where:** A lens at (-10, 34, 165), 06:18.
- **Why:** The day is a 15-minute clock (DAY_LENGTH in src/world/layout.ts); these four frames are one lens at four hours.

## The day: noon

![The day: noon](day-noon.jpg)

(landscape 874x402)

- **What:** Noon: the same lens in hard white light, the shallows bright turquoise.
- **Where:** As above, 12:30.
- **Why:** The look is set by the hour (Env.dayPhase in src/world/env.ts; src/render/sky.ts).

## The day: dusk

![The day: dusk](day-dusk.jpg)

(landscape 874x402)

- **What:** Dusk: the same lens in purple and gold, the sea darkening.
- **Where:** As above, 18:42.
- **Why:** The golden hour (Env.golden in src/world/env.ts).

## The day: night

![The day: night](day-night.jpg)

(landscape 874x402)

- **What:** Night: the same lens in blue moonlight, stars over the lighthouse, camp lights on the beach.
- **Where:** As above, 23:00.
- **Why:** 'A short moonlit night, blue, never black' (ZONE-DESCRIPTION.md, Look).

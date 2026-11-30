# The zone, part by part

Every part of the map above and below the sea, by day unless the title says otherwise. The top half is the surface: the islands, the sea and the shallows. The bottom half is the Dry Deep, the dry world under a ceiling of held-up water, and the sea between the two. The HUD is on, as a player sees it, with the story stepped to the point where each place matters.

Re-shoot: `node tools/media/shoot.mjs zone/` (see `../README.md`). Captions live in `tools/media/shots.js`; regenerate this file with `node tools/media/readme.mjs`.

## Contents

- [Castaway Camp](#castaway-camp)
- [Driftwood Isle from the lookout](#driftwood-isle-from-the-lookout)
- [The beach where you wash up](#the-beach-where-you-wash-up)
- [The Stepping Sands at high water](#the-stepping-sands-at-high-water)
- [The Stepping Sands at low water](#the-stepping-sands-at-low-water)
- [Wrecker's Teeth and the Marigold](#wreckers-teeth-and-the-marigold)
- [The Marigold bared at low tide](#the-marigold-bared-at-low-tide)
- [Stiltwick on its sea stacks](#stiltwick-on-its-sea-stacks)
- [On the Stiltwick boardwalks](#on-the-stiltwick-boardwalks)
- [Lighthouse Rock](#lighthouse-rock)
- [The keeper's cottage at the top of the rock](#the-keepers-cottage-at-the-top-of-the-rock)
- [Gullwing Shoals](#gullwing-shoals)
- [Port Barnacle from the harbour](#port-barnacle-from-the-harbour)
- [The quay and market at Port Barnacle](#the-quay-and-market-at-port-barnacle)
- [The upper town and the Soggy Biscuit](#the-upper-town-and-the-soggy-biscuit)
- [The north gate: the road off the edge of the world](#the-north-gate-the-road-off-the-edge-of-the-world)
- [Cutthroat Point](#cutthroat-point)
- [Turtle Rock](#turtle-rock)
- [The Crown Stones](#the-crown-stones)
- [Skull Cove](#skull-cove)
- [The Maelstrom from its rim](#the-maelstrom-from-its-rim)
- [Emberpeak from the sea](#emberpeak-from-the-sea)
- [The Emberpeak landing and the pilgrim stair](#the-emberpeak-landing-and-the-pilgrim-stair)
- [Halo Atoll](#halo-atoll)
- [Twin Palms](#twin-palms)
- [Mossback Isle](#mossback-isle)
- [The ruins on Mossback](#the-ruins-on-mossback)
- [Stormwatch, where the storms are born](#stormwatch-where-the-storms-are-born)
- [Kraken's Teeth](#krakens-teeth)
- [Last Light](#last-light)
- [Hermit's Islet](#hermits-islet)
- [Open sea under the ringed planet](#open-sea-under-the-ringed-planet)
- [Castaway Camp at night](#castaway-camp-at-night)
- [Port Barnacle at night](#port-barnacle-at-night)
- [The lighthouse lit at night](#the-lighthouse-lit-at-night)
- [Sunset over the sea](#sunset-over-the-sea)
- [A storm front at sea](#a-storm-front-at-sea)
- [Stormwatch in a storm](#stormwatch-in-a-storm)
- [The Coral Gardens](#the-coral-gardens)
- [The Kelpwood Shelf](#the-kelpwood-shelf)
- [Down into the Trench](#down-into-the-trench)
- [The floor of the sea, seen from above](#the-floor-of-the-sea-seen-from-above)
- [Lanternroot](#lanternroot)
- [The plaza at Lanternroot](#the-plaza-at-lanternroot)
- [The ceiling of the sea from below](#the-ceiling-of-the-sea-from-below)
- [The Shell Dunes](#the-shell-dunes)
- [Glasswater Falls](#glasswater-falls)
- [The Standing Kelp](#the-standing-kelp)
- [The Drowned Fleet](#the-drowned-fleet)
- [Maelstrom Keep inside its wall of water](#maelstrom-keep-inside-its-wall-of-water)
- [Emberroot Forge](#emberroot-forge)
- [The Bonefields](#the-bonefields)
- [The Throne of Tides](#the-throne-of-tides)
- [Anglers' Hollow](#anglers-hollow)
- [Stormglass Quarry](#stormglass-quarry)
- [The Sunken Palace](#the-sunken-palace)

## Castaway Camp

![Castaway Camp](castaway-camp.jpg)

- **What:** The hero at Castaway Camp on Driftwood Isle: the striped market awning, the kettle frame over the fire, Nana Koa under her quest marker and the camp's tents and stalls, the island's grassy hill behind.
- **Where:** Castaway Camp (-70, 103), the start of the game; main quest Washed Ashore.
- **Why:** The safe hub where a new game begins: 'A fire, a kettle, a bounty board' (PLACES in src/world/layout.ts; mq01_ashore in src/sim/quests/content/main.ts).

## Driftwood Isle from the lookout

![Driftwood Isle from the lookout](driftwood-isle-from-the-lookout.jpg)

- **What:** The hero on the Driftwood lookout, the crow's nest salvaged from the wreck, looking down over the jungle, the beach and the zipline cables; the 'Take in the view' prompt is the vista collectible.
- **Where:** The Driftwood lookout (-93, 80), y 15; main quest A Boat of Your Own.
- **Why:** A climb with a payoff: the lookout is a vista and the launch point of the Lookout and Twin Palms ziplines (lookout() in src/render/sitesSurface.ts; ZIP_SPOTS in src/sim/quests/content/traversal.ts).

## The beach where you wash up

![The beach where you wash up](driftwood-beach.jpg)

- **What:** The hero at the water's edge on the south beach of Driftwood Isle, turquoise shallows and white foam running out to the open sea.
- **Where:** South beach of Driftwood Isle (-58, 128).
- **Why:** Turquoise shallows, white foam and warm sand are the zone's first look (ZONE-DESCRIPTION.md, Look; the shallows shading in src/render/water.ts).

## The Stepping Sands at high water

![The Stepping Sands at high water](stepping-sands-high.jpg)

- **What:** The Stepping Sands at high water: the bars are under a sheet of turquoise water, the Marigold's wreck and Wrecker's Teeth behind, Stiltwick on the horizon.
- **Where:** The Stepping Sands (-131, 74), tide phase 0.05 (high).
- **Why:** 'Sandbars that come and go with the planet': this frame and the next are the same lens, one at each end of the tide (TIDE_HIGH / TIDE_LOW in src/world/layout.ts; Env in src/world/env.ts).

## The Stepping Sands at low water

![The Stepping Sands at low water](stepping-sands-low.jpg)

- **What:** The same lens at low water: the sea has drained off the reef and the sandbars stand bare, a walkable road of sand out toward the Marigold.
- **Where:** The Stepping Sands (-131, 74), tide phase 0.5 (fully low).
- **Why:** 'The planet moves the sea': as it swings low the sea drops 4.5 m and bares paths you could never walk (ZONE-DESCRIPTION.md; Env.lowness in src/world/env.ts).

## Wrecker's Teeth and the Marigold

![Wrecker's Teeth and the Marigold](wreckers-teeth.jpg)

- **What:** Wrecker's Teeth at high water: the Marigold lies broken on the reef among dark rock teeth, the Stepping Sands behind her and Stiltwick on its stacks on the horizon.
- **Where:** Wrecker's Teeth (-172, 52), seen from the north-east.
- **Why:** The first mini dungeon, 'a wreck on the rocks, walked dry at low tide and swum when the sea pours back in' (ZONE-DESCRIPTION.md; wreck() in src/render/sitesSurface.ts).

## The Marigold bared at low tide

![The Marigold bared at low tide](marigold-low-tide.jpg)

- **What:** The Marigold bared at low tide: her broken hull lies on dry sand, cargo spilled along the path through her ribs, the quest marker on the hold.
- **Where:** The Marigold (-172, 52) at low tide; main quest Low Tide at the Marigold, 'Walk into the Marigold while the sea is out'.
- **Why:** The tide is a key: ring a bell, wait for the ebb, walk in dry (mq04_wreck in src/sim/quests/content/main.ts).

## Stiltwick on its sea stacks

![Stiltwick on its sea stacks](stiltwick.jpg)

- **What:** Stiltwick from the sea: stilt houses on sea stacks joined by boardwalks and rope bridges, Granny Wren's prompt at the landing.
- **Where:** Stiltwick (-222, -4), the west edge island.
- **Why:** 'A village that lives on sea stacks', and one of the four edge islands whose road runs off the cube (ZONE-DESCRIPTION.md, Shape; stiltwick() in src/render/sitesSurface.ts).

## On the Stiltwick boardwalks

![On the Stiltwick boardwalks](stiltwick-boardwalk.jpg)

- **What:** The hero on the Stiltwick landing among the long houses, bunting strung overhead, a message bottle's 'Read' prompt beside her.
- **Where:** Stiltwick landing (-214, -10).
- **Why:** A safe village with quests and a collectible at hand (PLACES 'stiltwick', safe; the bottle collectibles in src/sim/quests/content/collectibles.ts).

## Lighthouse Rock

![Lighthouse Rock](lighthouse-rock.jpg)

- **What:** Lighthouse Rock under a rain squall: the red-and-white lighthouse on its cliff, the keeper's cottage, the Lighthouse zipline cable running down; Stormwatch's spire stands far off in the rain.
- **Where:** Lighthouse Rock (-125, -115) by day; main quest The Dark Lamp.
- **Why:** Lighthouse Rock is within reach of Stormwatch's standing storm, so it is often grey and wet here (LOCAL_STORMWATCH in src/game/setpieces.ts).

## The keeper's cottage at the top of the rock

![The keeper's cottage at the top of the rock](lighthouse-top.jpg)

- **What:** The hero on the grassy top of Lighthouse Rock, the foot of the tower and the cottage just ahead, flowers and boulders on the slope.
- **Where:** The top of Lighthouse Rock (-116, -124), y 22; main quest 'Find Keeper Fitch at the top of the rock'.
- **Why:** Keeper Fitch's rock is the second stop of the main quest (mq03_lighthouse in src/sim/quests/content/main.ts).

## Gullwing Shoals

![Gullwing Shoals](gullwing-shoals.jpg)

- **What:** Weak: Gullwing Shoals from above: a ring of reef and a sandbar in clear water with the hero small on it; a green cliffed island fills the top of the frame and the shoals themselves read as plain shallows.
- **Where:** Gullwing Shoals (-68, -48).
- **Why:** 'Reef teeth and seabird colonies', a level 4-6 stretch between the lighthouse and the Crown Stones (PLACES in src/world/layout.ts).

## Port Barnacle from the harbour

![Port Barnacle from the harbour](port-barnacle.jpg)

- **What:** Port Barnacle from over the harbour: the quay and market awnings below, the grand stair, the upper town's tall houses, the clock tower and the north gate's arch at the top.
- **Where:** Port Barnacle (0, -214), the north edge island; main quest The Grinning Gull.
- **Why:** The zone's free port and the north edge island; its gate is the road to the next zone (port() in src/render/sitesSurface.ts; ZONE-DESCRIPTION.md, Shape).

## The quay and market at Port Barnacle

![The quay and market at Port Barnacle](port-barnacle-quay.jpg)

- **What:** The hero on Port Barnacle's quay, the market stalls and harbour row houses ahead, the stair to the upper town behind them.
- **Where:** Port Barnacle quay (4, -184).
- **Why:** Where Harbourmaster Odessa gives the pirate-ship quest and the traders stand (npcs in src/sim/quests/content/npcs.ts).

## The upper town and the Soggy Biscuit

![The upper town and the Soggy Biscuit](port-upper-town.jpg)

- **What:** The hero in the upper town's plaza: the fountain, tall houses with coloured roofs, the arch of the gate behind.
- **Where:** Port Barnacle upper town (-4, -212), y 9.
- **Why:** A town to stand in, not a backdrop: the plaza, the Soggy Biscuit tavern and the clock tower (port() in src/render/sitesSurface.ts).

## The north gate: the road off the edge of the world

![The north gate: the road off the edge of the world](port-north-gate.jpg)

- **What:** The hero under the north gate's arch, the road running on off the edge of the world.
- **Where:** Port Barnacle north gate (0, -236), y 14.
- **Why:** Each edge island has 'a road running off the edge to the rest of the world' (ZONE-DESCRIPTION.md, Shape; the north gate in port()).

## Cutthroat Point

![Cutthroat Point](cutthroat-point.jpg)

- **What:** Cutthroat Point: a rocky headland east of the port in shallow turquoise water, the hero small on its beach, Port Barnacle's roofs at the top left.
- **Where:** Cutthroat Point (44, -204).
- **Why:** 'Where the port keeps its worst': a level 7-9 pirate band next door to the safe port (PLACES in src/world/layout.ts).

## Turtle Rock

![Turtle Rock](turtle-rock.jpg)

- **What:** Turtle Rock: a small green-topped islet in the shallows, the hero on its crown, Port Barnacle across the water.
- **Where:** Turtle Rock (32, -128).
- **Why:** 'It has not moved in a thousand years. Probably.' Small islets and reefs fill the sea between the big islands (ZONE-DESCRIPTION.md, Shape).

## The Crown Stones

![The Crown Stones](crown-stones.jpg)

- **What:** The Crown Stones over open sea: the standing stones with their lit runes, the Grinning Gull pirate ship sailing between them, Port Barnacle beyond.
- **Where:** The Crown Stones (0, 0), seen from the south; main quest The Grinning Gull.
- **Why:** Nine stones in a ring over the Throne of Tides, and the Gull's usual water (the ring in src/render/sitesSurface.ts; the Gull in src/game/setpieces.ts).

## Skull Cove

![Skull Cove](skull-cove.jpg)

- **What:** Skull Cove: the carved skull rock, the corsairs' palisade camp with its black flag and crates, a jetty, Port Barnacle on the horizon.
- **Where:** Skull Cove (95, -68).
- **Why:** 'The Gull Corsairs bury what they steal': a level 10-12 camp with a lever-and-vault side quest (skullCove() in src/render/sitesSurface.ts; sq_skull).

## The Maelstrom from its rim

![The Maelstrom from its rim](the-maelstrom.jpg)

- **What:** The Maelstrom from its rim: a funnel of white-streaked water spinning down out of sight in the open sea, Skull Cove behind.
- **Where:** The Maelstrom (140, -145); main quest Into the Maelstrom.
- **Why:** The second mini dungeon: 'a whirlpool far out at sea, which you sail your own boat into' (MAELSTROM in src/world/layout.ts; the spiral in src/game/setpieces.ts).

## Emberpeak from the sea

![Emberpeak from the sea](emberpeak.jpg)

- **What:** Weak: Emberpeak from the sea: the smoking volcano's flank with its lava seams rises out of the frame; the summit is cut off even from 200 m away.
- **Where:** Emberpeak (212, 5), the east edge island, from the west.
- **Why:** The tallest thing in the zone, a 245 m volcano filling the cube to its top (docs/DESIGN.md, Space; emberpeak() in src/render/sitesSurface.ts).

## The Emberpeak landing and the pilgrim stair

![The Emberpeak landing and the pilgrim stair](emberpeak-landing.jpg)

- **What:** The Emberpeak landing: the charred dock, warning banners and the pilgrim stair climbing the black slope, a lava seam beside it.
- **Where:** Emberpeak landing (150, 22).
- **Why:** Where the climb to the caldera starts: vents throw you from ledge to ledge (VENT_SPOTS in src/sim/quests/content/traversal.ts; mq11_ember).

## Halo Atoll

![Halo Atoll](halo-atoll.jpg)

- **What:** Halo Atoll: a ring of sand and palms around a bright lagoon, the white bell platform on its islet in the middle, the Crown Stones and the lighthouse beyond.
- **Where:** Halo Atoll (70, 105); main quest The Ray in the Net.
- **Why:** 'A ring of sand around a bowl of sky', with a tide bell in the middle and the Coral Gardens around it (atoll() in src/render/sitesSurface.ts).

## Twin Palms

![Twin Palms](twin-palms.jpg)

- **What:** The hero on Twin Palms: two palms, the red hammock between them, the zipline from the Driftwood lookout landing behind.
- **Where:** Twin Palms (-8, 128).
- **Why:** 'Two palms, one hammock': the end of the Twin Palms zipline (ZIP_SPOTS in src/sim/quests/content/traversal.ts).

## Mossback Isle

![Mossback Isle](mossback-isle.jpg)

- **What:** Mossback Isle from the sea: jungle on steep green peaks, the ruined temple on the plateau, the explorers' camp at the landing.
- **Where:** Mossback Isle (-5, 208), the south edge island.
- **Why:** 'Jungle, ruins, and a great many teeth': a level 7-9 island and the south road off the cube (mossback() in src/render/sitesSurface.ts).

## The ruins on Mossback

![The ruins on Mossback](mossback-ruins.jpg)

- **What:** The hero among the ruins on Mossback: a broken colonnade, jungle trees and a glow inside the shrine above.
- **Where:** Mossback ruins (-6, 190), y 16.
- **Why:** A place worth climbing to, with the Mossback zipline at the top (mossback() in src/render/sitesSurface.ts).

## Stormwatch, where the storms are born

![Stormwatch, where the storms are born](stormwatch.jpg)

- **What:** Stormwatch: the dark lightning spire with its copper crown on a small rock, rain falling around it even on a clear day.
- **Where:** Stormwatch (-212, -212), the north-west corner.
- **Why:** 'The storms are born here': the spire always carries a little storm of its own (LOCAL_STORMWATCH in src/game/setpieces.ts).

## Kraken's Teeth

![Kraken's Teeth](krakens-teeth.jpg)

- **What:** Kraken's Teeth: a black rock with the broken masts of three ships sticking up around it.
- **Where:** Kraken's Teeth (212, -214), the north-east corner.
- **Why:** 'Nobody sails here twice': a level 16-18 corner of the sea (PLACES in src/world/layout.ts).

## Last Light

![Last Light](last-light.jpg)

- **What:** Last Light: a bell tower with a lit brazier on a small rock in the south-east corner.
- **Where:** Last Light (224, 224).
- **Why:** 'The last bell before the dark water': it stands over the Trench, the way down to the Sunken Palace, and is one of the four tide bells (bell_lastlight in src/sim/quests/content/interactables.ts).

## Hermit's Islet

![Hermit's Islet](hermits-islet.jpg)

- **What:** The hero on Hermit's Islet, Gus's half-a-rowboat shack and Gerald's pen on the sand behind.
- **Where:** Hermit's Islet (-208, 198), the south-west corner.
- **Why:** 'Population: one, and a crab named Gerald': a side-quest islet (hermit() in src/render/sitesSurface.ts; sq_gerald).

## Open sea under the ringed planet

![Open sea under the ringed planet](open-sea.jpg)

- **What:** The hero sailing the Sandpiper north across open sea between the Crown Stones toward the port, the HUD in sailing mode.
- **Where:** Open sea near (-40, 30), heading north.
- **Why:** 'Your own small sailboat, sailed anywhere' (ZONE-DESCRIPTION.md; src/game/boat.ts).

## Castaway Camp at night

![Castaway Camp at night](night-camp.jpg)

- **What:** Castaway Camp at night: blue moonlit sand, the fire and lanterns glowing warm, stars over the hill.
- **Where:** Castaway Camp (-70, 103) at 22:00.
- **Why:** 'A short moonlit night, blue, never black' (ZONE-DESCRIPTION.md, Look; the night sky in src/render/sky.ts).

## Port Barnacle at night

![Port Barnacle at night](night-port.jpg)

- **What:** Port Barnacle at night: lit windows and lamps along the quay and plaza, the town under a starry sky.
- **Where:** Port Barnacle (0, -214) at 22:00.
- **Why:** Night changes the mood, not the readability: blue, with warm lights (src/render/sky.ts, src/render/toon.ts).

## The lighthouse lit at night

![The lighthouse lit at night](night-lighthouse.jpg)

- **What:** The lighthouse lit at night: the lamp burns at the top of the tower, rain and stars over Lighthouse Rock.
- **Where:** Lighthouse Rock (-125, -135) at 23:00, after Light the Lamp.
- **Why:** The lit lamp is the reward of main quest 5; its beam points at the Crown Stones (lighthouse_lit flag; setLighthouse in src/render/worldFx.ts).

## Sunset over the sea

![Sunset over the sea](dusk-sea.jpg)

- **What:** Sunset over the sea: the hero sails west into a pink and gold sky, the Crown Stones and a distant island in silhouette.
- **Where:** Open sea near (-40, 30), heading west at 18:36.
- **Why:** The long day ends in a golden hour before the short night (Env.golden in src/world/env.ts).

## A storm front at sea

![A storm front at sea](storm-at-sea.jpg)

- **What:** A storm front at sea: the Sandpiper under rain, dark sky, foam on the swell, the Crown Stones grey behind.
- **Where:** Open sea near (-40, 30), a storm front staged over it.
- **Why:** 'Storms you watch come in from far off': ambient fronts drift across the zone with rain, swell, waterspouts and lightning (stepStorm in src/game/setpieces.ts; staged with startFront).

## Stormwatch in a storm

![Stormwatch in a storm](storm-stormwatch.jpg)

- **What:** Stormwatch in a full storm: heavy rain sheets and dark cloud around the spire.
- **Where:** Stormwatch (-212, -212), a storm front staged over it.
- **Why:** The spire's own small storm with a full front on top (setpieces.ts storm; the rain in src/render/setpieceFx.ts).

## The Coral Gardens

![The Coral Gardens](coral-gardens.jpg)

- **What:** The hero swimming in the Coral Gardens: sunlit water, coral fans and rocks on the sand, a fish passing below.
- **Where:** The Coral Gardens around Halo Atoll, (119, -10, 79); main quest The Ray in the Net.
- **Why:** The sea is a layer of its own: 'Every colour the sea ever thought of' (PLACES 'coral'; underwater shading in src/render/water.ts and src/render/post.ts).

## The Kelpwood Shelf

![The Kelpwood Shelf](kelp-shelf.jpg)

- **What:** The hero diving over the Kelpwood Shelf, the deep blue dropping away under her toward the Trench's rock wall.
- **Where:** Kelpwood Shelf (127, -26, 147).
- **Why:** 'Shallow and deep': warm shallows give way to deep blue water that drops into the dark (ZONE-DESCRIPTION.md, Shape).

## Down into the Trench

![Down into the Trench](the-trench.jpg)

- **What:** Looking straight down the Trench: a slot of blue water narrowing between rock walls, glowing specks far below.
- **Where:** The Trench (160, 165), from y -58.
- **Why:** The one place the water goes all the way down, to y -246, to the Sunken Palace (TRENCH in src/world/layout.ts; docs/DESIGN.md, Space).

## The floor of the sea, seen from above

![The floor of the sea, seen from above](sea-floor-ceiling.jpg)

- **What:** Weak: the floor of the sea from above: under the water the ceiling of the Dry Deep shows as a dim surface lit by specks of light; it reads as murky.
- **Where:** Open water near (-30, -40, 60), above the ceiling at y -80; main quest The Floor of the Sea.
- **Why:** The sea is held up: below y -80 lies a dry world (CEIL in src/world/layout.ts; docs/DESIGN.md).

## Lanternroot

![Lanternroot](lanternroot.jpg)

- **What:** Lanternroot from above: the Glimmerfolk village round its rune-ringed plaza, mushroom houses and lanterns hung on vines, the island's roots and the water ceiling overhead.
- **Where:** Lanternroot (-80, 95), y -168, under Driftwood Isle; main quest Three Lanterns.
- **Why:** The hub of the world under the sea, 'its own places, people, quests' (ZONE-DESCRIPTION.md; lanternroot() in src/render/sitesDeep.ts).

## The plaza at Lanternroot

![The plaza at Lanternroot](lanternroot-plaza.jpg)

- **What:** The hero in the Lanternroot plaza: a lamp post, mushroom roofs, glowing vines, waterfalls pouring from the ceiling of the sea.
- **Where:** Lanternroot plaza (-74, 110), y -168.
- **Why:** A dry, glowing world under a ceiling of water (docs/DESIGN.md, the world in one paragraph).

## The ceiling of the sea from below

![The ceiling of the sea from below](dry-deep-ceiling.jpg)

- **What:** Looking up from the Dry Deep: the ceiling of the sea as a sheet of rippling light, an island's root hanging through it.
- **Where:** Under Driftwood Isle (-46, 46), y about -190, looking up.
- **Why:** The Dry Deep's sky is the sea itself, with island roots hanging through (docs/DESIGN.md; the ceiling in src/render/water.ts).

## The Shell Dunes

![The Shell Dunes](shell-dunes.jpg)

- **What:** The Shell Dunes: pale dunes and giant shells, a lantern pavilion on a rise, a 'Light Dune Lantern' prompt, falls of water behind.
- **Where:** The Shell Dunes (-15, 170), y -188; main quest Three Lanterns.
- **Why:** 'Pale sand and shells the size of houses', and one of the three great lanterns (shellDunes() in src/render/sitesDeep.ts).

## Glasswater Falls

![Glasswater Falls](glasswater-falls.jpg)

- **What:** Glasswater Falls: columns of sea pouring down from the ceiling into pools, a domed lantern pavilion between them, a cache prompt.
- **Where:** Glasswater Falls (-150, -20), y -211.
- **Why:** 'Where the sea leaks through' (fallsPools() in src/render/sitesDeep.ts).

## The Standing Kelp

![The Standing Kelp](standing-kelp.jpg)

- **What:** The hero in the Standing Kelp: tall kelp stems with glowing pods, green fronds and lights all around.
- **Where:** The Standing Kelp (-124, -124), y -205.
- **Why:** 'A kelp forest that forgot the water left': level 10-12, home of a great lantern and the Kelproot Lift (PLACES 'kelpwood').

## The Drowned Fleet

![The Drowned Fleet](drowned-fleet.jpg)

- **What:** The hero among the Drowned Fleet: a wrecked hull on its side, spars and planks lit by glowing edges.
- **Where:** The Drowned Fleet (8, -88), y -202.
- **Why:** 'Every ship the Maelstrom ever swallowed', set down gently and left to glow (fleet() in src/render/sitesDeep.ts).

## Maelstrom Keep inside its wall of water

![Maelstrom Keep inside its wall of water](maelstrom-keep.jpg)

- **What:** Maelstrom Keep: a storm-lamp tower and the curtain wall, the whirlpool's spinning water streaming overhead; the hero stands under the buttons at the bottom.
- **Where:** Maelstrom Keep (140, -145), y -120; main quest Into the Maelstrom.
- **Why:** 'A fortress at the bottom, walled in by spinning water' (keep() in src/render/sitesDeep.ts).

## Emberroot Forge

![Emberroot Forge](emberroot-forge.jpg)

- **What:** Emberroot Forge from above: the mountain's root bleeding fire down into the dark, the forge's roof and chimney lit orange at its foot.
- **Where:** Emberroot Forge (165, 22), y -204, under Emberpeak.
- **Why:** Smith Brakka's forge, where the Ember Heart is fed (forge() in src/render/sitesDeep.ts; mq11_ember).

## The Bonefields

![The Bonefields](bonefields.jpg)

- **What:** The Bonefields: the skeleton of a leviathan lying on the pale floor, ribs you can walk under, glow-moss lamps between the bones.
- **Where:** The Bonefields (75, 60), y -214.
- **Why:** 'Something enormous came here to die' (bonefields() in src/render/sitesDeep.ts).

## The Throne of Tides

![The Throne of Tides](throne-of-tides.jpg)

- **What:** The Throne of Tides: the stepped dais, the fluted shell seat with the crystal sockets, the rune ring and nine pillars under the water ceiling; the 'Set the shards' prompt.
- **Where:** The Throne of Tides (0, 0), y -212; main quest Crown the Tide.
- **Why:** The final arena, under the Crown Stones (throne() in src/render/sitesDeep.ts; THRONE in src/world/layout.ts).

## Anglers' Hollow

![Anglers' Hollow](anglers-hollow.jpg)

- **What:** Anglers' Hollow: lure stalks glowing pink and white in the dark between steep walls.
- **Where:** Anglers' Hollow (-195, 195), y -231.
- **Why:** 'Follow the pretty lights. Go on.' A level 16-18 trap of a place (hollow() in src/render/sitesDeep.ts).

## Stormglass Quarry

![Stormglass Quarry](stormglass-quarry.jpg)

- **What:** The hero in Stormglass Quarry: frozen bolts of lightning reaching down from the ceiling, blue crystal on the terraces.
- **Where:** Stormglass Quarry (180, -186), y -226.
- **Why:** 'Lightning, frozen where it struck' (quarry() in src/render/sitesDeep.ts).

## The Sunken Palace

![The Sunken Palace](sunken-palace.jpg)

- **What:** Weak: the Sunken Palace floor in the Trench's water: pale tiles, a colonnade and a lit pearl, the hero small at the bottom; dim and blue.
- **Where:** The Sunken Palace (152, -242, 152); main quest The Drowned Court.
- **Why:** The third mini dungeon, 'swum through entirely under water by the glow of the things that live there' (palace() in src/render/sitesDeep.ts).

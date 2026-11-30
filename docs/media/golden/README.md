# Golden frames

Fixed lenses, HUD off, landscape 874x402: the frames every change to the look is measured against.

Re-shoot: `node tools/media/shoot.mjs golden/` (see `../README.md`). Captions live in `tools/media/shots.js`; regenerate this file with `node tools/media/readme.mjs`.

## Contents

- [The whole zone from outside the cube](#the-whole-zone-from-outside-the-cube)
- [Driftwood Isle](#driftwood-isle)
- [Castaway Camp](#castaway-camp)
- [Castaway Camp at night](#castaway-camp-at-night)
- [The Stepping Sands at low water](#the-stepping-sands-at-low-water)
- [Lighthouse Rock](#lighthouse-rock)
- [Port Barnacle](#port-barnacle)
- [The Crown Stones and the Grinning Gull](#the-crown-stones-and-the-grinning-gull)
- [The Maelstrom](#the-maelstrom)
- [Emberpeak](#emberpeak)
- [Halo Atoll](#halo-atoll)
- [A storm front over Stormwatch](#a-storm-front-over-stormwatch)
- [Sunset at sea](#sunset-at-sea)
- [The Coral Gardens under water](#the-coral-gardens-under-water)
- [Lanternroot](#lanternroot)
- [The ceiling of the sea from below](#the-ceiling-of-the-sea-from-below)
- [Glasswater Falls](#glasswater-falls)
- [The Shell Dunes](#the-shell-dunes)
- [The Bonefields](#the-bonefields)
- [The Throne of Tides](#the-throne-of-tides)

## The whole zone from outside the cube

![The whole zone from outside the cube](the-whole-zone.jpg)

(landscape 874x402)

- **What:** The zone from outside its south-west corner: islands, reefs and sandbars spread across the sea in haze, Emberpeak's cone rising at the far side.
- **Where:** A lens at (-250, 170, 300), looking at the middle of the cube.
- **Why:** One zone in a 500 m cube, 'ocean and islands of every shape and size fill the full footprint' (ZONE-DESCRIPTION.md, Shape; ISLES in src/world/layout.ts).

## Driftwood Isle

![Driftwood Isle](driftwood-isle.jpg)

(landscape 874x402)

- **What:** Driftwood Isle from the south: the camp on the beach, the jungle hill and lookout, the zipline cable to Twin Palms, Lighthouse Rock and the Crown Stones far behind.
- **Where:** A lens at (-10, 34, 165) on Driftwood Isle (-80, 95).
- **Why:** The starting island: everything a new player needs in one view (sitesSurface.ts lookout(); the camp pad in src/world/layout.ts).

## Castaway Camp

![Castaway Camp](castaway-camp.jpg)

(landscape 874x402)

- **What:** Castaway Camp by day: the striped stall, the flag, tents, palms and the jetty on the beach under the green hill.
- **Where:** A lens at (-52, 9, 122) on Castaway Camp (-70, 103), 10:00.
- **Why:** The look reference for the surface: toon shading, coloured shadows, warm sand and turquoise shallows (src/render/toon.ts; ZONE-DESCRIPTION.md, Look).

## Castaway Camp at night

![Castaway Camp at night](castaway-camp-night.jpg)

(landscape 874x402)

- **What:** The same lens at 22:00: the camp lit by its fire and lanterns, the hill blue under a starry sky, the lit lighthouse on the horizon.
- **Where:** As above, 22:00.
- **Why:** Night is 'moonlit, blue, never black' (ZONE-DESCRIPTION.md, Look; night in src/render/sky.ts).

## The Stepping Sands at low water

![The Stepping Sands at low water](stepping-sands-low.jpg)

(landscape 874x402)

- **What:** The Stepping Sands drained at low water: a long bare bar of sand running out toward Wrecker's Teeth, the Marigold on the rocks, Stiltwick on the horizon.
- **Where:** A lens at (-104, 20, 96), tide phase 0.5.
- **Why:** The planet-driven tide (Env in src/world/env.ts; TIDE_LOW in src/world/layout.ts).

## Lighthouse Rock

![Lighthouse Rock](lighthouse-rock.jpg)

(landscape 874x402)

- **What:** Lighthouse Rock: the striped tower and its cottage on a grassy cliff over the open sea, a squall of rain over the rock.
- **Where:** A lens at (-75, 40, -75) on Lighthouse Rock (-125, -135).
- **Why:** A landmark you can see from Driftwood Isle (lighthouse() in src/render/sitesSurface.ts).

## Port Barnacle

![Port Barnacle](port-barnacle.jpg)

(landscape 874x402)

- **What:** Port Barnacle from the south: the quay, the piers and market stalls, the grand stair, the upper town and the north gate on the island's crown.
- **Where:** A lens at (14, 30, -150).
- **Why:** The free port and the north edge island (port() in src/render/sitesSurface.ts).

## The Crown Stones and the Grinning Gull

![The Crown Stones and the Grinning Gull](crown-stones.jpg)

(landscape 874x402)

- **What:** The Crown Stones from the south: the standing stones in the sea, the Grinning Gull sailing between them, Port Barnacle, Skull Cove and Lighthouse Rock round the horizon.
- **Where:** A lens at (0, 42, 82) over the Crown Stones (0, 0).
- **Why:** The middle of the zone, over the Throne of Tides; the pirate ship roams here (src/game/setpieces.ts).

## The Maelstrom

![The Maelstrom](the-maelstrom.jpg)

(landscape 874x402)

- **What:** The Maelstrom from the east: the whirlpool's funnel cut into the sea, white water spiralling down, rings of foam around it.
- **Where:** A lens at (215, 42, -88) over (140, -145).
- **Why:** The whirlpool dungeon you sail into (MAELSTROM in src/world/layout.ts).

## Emberpeak

![Emberpeak](emberpeak.jpg)

(landscape 874x402)

- **What:** Emberpeak from far out at sea: the volcano's steep cone, the lava seam of the pilgrim stair and a smoke plume drifting off its top.
- **Where:** A lens at (-30, 70, 160) on Emberpeak (212, 5).
- **Why:** The highest point of the cube (docs/DESIGN.md, Space; emberpeak() in src/render/sitesSurface.ts).

## Halo Atoll

![Halo Atoll](halo-atoll.jpg)

(landscape 874x402)

- **What:** Halo Atoll: the ring of sand and palms around its lagoon, the bell platform on the islet in the middle, the Crown Stones and Driftwood Isle beyond.
- **Where:** A lens at (104, 26, 140) on Halo Atoll (70, 105).
- **Why:** One of the four tide bells, in the middle of the Coral Gardens (atoll() in src/render/sitesSurface.ts).

## A storm front over Stormwatch

![A storm front over Stormwatch](storm-front.jpg)

(landscape 874x402)

- **What:** A storm front over Stormwatch: a sheet of rain and a waterspout of white water around the spire, the sea grey.
- **Where:** A lens at (-150, 24, -160) on Stormwatch (-212, -212), a storm front staged over it.
- **Why:** Storms you watch come in from far off, with waterspouts and lightning (stepStorm in src/game/setpieces.ts).

## Sunset at sea

![Sunset at sea](sunset-sea.jpg)

(landscape 874x402)

- **What:** Sunset at sea: the Sandpiper sails into a pink and gold sky, an island in silhouette, a Crown Stone at the right edge.
- **Where:** Open sea near (-40, 30), 18:36.
- **Why:** The golden hour between the long day and the short night (Env.golden in src/world/env.ts).

## The Coral Gardens under water

![The Coral Gardens under water](coral-gardens.jpg)

(landscape 874x402)

- **What:** The Coral Gardens under water: sunlit sand and coral, a turquoise rock, fish, the hero swimming in the distance.
- **Where:** A lens at (130, -7, 68) in the Coral Gardens.
- **Why:** The water as a place of its own, with caustics and colour (src/render/water.ts, src/render/post.ts).

## Lanternroot

![Lanternroot](lanternroot.jpg)

(landscape 874x402)

- **What:** Lanternroot in the Dry Deep: coloured mushroom houses round the rune-ringed plaza, lanterns and waterfalls from the ceiling of the sea.
- **Where:** A lens over Lanternroot (-80, 95), y about -150.
- **Why:** The world under the sea, as big as the one above (lanternroot() in src/render/sitesDeep.ts).

## The ceiling of the sea from below

![The ceiling of the sea from below](dry-deep-ceiling.jpg)

(landscape 874x402)

- **What:** The ceiling of the sea seen from below: rippling sheets of light with dark island roots hanging through, glints of life in them.
- **Where:** A lens at (-50, -160, 50) looking up.
- **Why:** The Dry Deep's sky is the held-up sea (docs/DESIGN.md, the world in one paragraph).

## Glasswater Falls

![Glasswater Falls](glasswater-falls.jpg)

(landscape 874x402)

- **What:** Glasswater Falls: white columns of water falling from the ceiling into pools, a lantern pavilion among blue rocks and glowing specks.
- **Where:** A lens over Glasswater Falls (-150, -20).
- **Why:** 'Where the sea leaks through' (fallsPools() in src/render/sitesDeep.ts).

## The Shell Dunes

![The Shell Dunes](shell-dunes.jpg)

(landscape 874x402)

- **What:** The Shell Dunes: pale dunes, giant shells, a pavilion on a ridge, falls of water at the back.
- **Where:** A lens over the Shell Dunes (-15, 170).
- **Why:** Dense and varied, not an empty floor (shellDunes() in src/render/sitesDeep.ts).

## The Bonefields

![The Bonefields](bonefields.jpg)

(landscape 874x402)

- **What:** The Bonefields: a leviathan's ribs and skull on a pale shelf, glowing lamps between the bones, falls at the back.
- **Where:** A lens over the Bonefields (75, 60).
- **Why:** A set piece of the Dry Deep (bonefields() in src/render/sitesDeep.ts).

## The Throne of Tides

![The Throne of Tides](throne-of-tides.jpg)

(landscape 874x402)

- **What:** The Throne of Tides: the dais and shell seat in the middle of a rune ring, nine pillars with lights, stepped terraces round the arena.
- **Where:** A lens over the Throne of Tides (0, 0), y -212.
- **Why:** The final arena (throne() in src/render/sitesDeep.ts).

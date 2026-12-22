# Golden frames

Fixed lenses, HUD off, in portrait, landscape and desktop: the frames every change to the look is measured against. The lenses are framed for a wide screen, so the portrait takes open each one to 72 degrees.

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

<a href="the-whole-zone-p.jpg"><img src="the-whole-zone-p.jpg" height="180" alt="The whole zone from outside the cube, portrait 402x874"></a> <a href="the-whole-zone-l.jpg"><img src="the-whole-zone-l.jpg" height="180" alt="The whole zone from outside the cube, landscape 874x402"></a> <a href="the-whole-zone-d.jpg"><img src="the-whole-zone-d.jpg" height="180" alt="The whole zone from outside the cube, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The zone from outside its south-west corner: ten islands in their rings of pale water on a blue sea, Mossback's twin towers in front, Driftwood and the Crown Stones in the middle, the Maelstrom's white coil and Emberpeak behind.
- **Where:** A lens at (-270, 190, 320), looking at the middle of the cube.
- **Why:** One zone in a 500 m cube, ocean and islands of every shape and size over the whole footprint (ZONE-DESCRIPTION.md, Shape; ISLES in src/world/layout.ts).

## Driftwood Isle

<a href="driftwood-isle-p.jpg"><img src="driftwood-isle-p.jpg" height="180" alt="Driftwood Isle, portrait 402x874"></a> <a href="driftwood-isle-l.jpg"><img src="driftwood-isle-l.jpg" height="180" alt="Driftwood Isle, landscape 874x402"></a> <a href="driftwood-isle-d.jpg"><img src="driftwood-isle-d.jpg" height="180" alt="Driftwood Isle, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Driftwood Isle from the south: the camp on its beach under red cliffs, the jungle and the lookout, Nest Head's arch at the right, the root lift running out over the lagoon, Lighthouse Rock and Stormwatch behind.
- **Where:** A lens at (-10, 34, 165) on Driftwood Isle (-80, 95).
- **Why:** The starting island: everything a new player needs in one view (lookout() in src/render/sitesSurface.ts; the camp pad in src/world/layout.ts).

## Castaway Camp

<a href="castaway-camp-p.jpg"><img src="castaway-camp-p.jpg" height="180" alt="Castaway Camp, portrait 402x874"></a> <a href="castaway-camp-l.jpg"><img src="castaway-camp-l.jpg" height="180" alt="Castaway Camp, landscape 874x402"></a> <a href="castaway-camp-d.jpg"><img src="castaway-camp-d.jpg" height="180" alt="Castaway Camp, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Castaway Camp by day: the red and yellow flag, the striped awning, fish drying on a frame, tents and a jetty on the beach, red cliffs behind, the lookout and the lighthouse above.
- **Where:** A lens at (-52, 9, 122) on Castaway Camp (-70, 103), 10:00.
- **Why:** The look reference for the surface: toon shading, coloured shadows, warm sand and turquoise shallows (src/render/toon.ts; ZONE-DESCRIPTION.md, Look).

## Castaway Camp at night

<a href="castaway-camp-night-p.jpg"><img src="castaway-camp-night-p.jpg" height="180" alt="Castaway Camp at night, portrait 402x874"></a> <a href="castaway-camp-night-l.jpg"><img src="castaway-camp-night-l.jpg" height="180" alt="Castaway Camp at night, landscape 874x402"></a> <a href="castaway-camp-night-d.jpg"><img src="castaway-camp-night-d.jpg" height="180" alt="Castaway Camp at night, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The same lens at 22:00: fire and lantern light on the sand, the cliffs dark red, the hill blue under a starry sky.
- **Where:** As above, 22:00.
- **Why:** A 'short moonlit night, blue, never black' (ZONE-DESCRIPTION.md, Look; night in src/render/sky.ts).

## The Stepping Sands at low water

<a href="stepping-sands-low-p.jpg"><img src="stepping-sands-low-p.jpg" height="180" alt="The Stepping Sands at low water, portrait 402x874"></a> <a href="stepping-sands-low-l.jpg"><img src="stepping-sands-low-l.jpg" height="180" alt="The Stepping Sands at low water, landscape 874x402"></a> <a href="stepping-sands-low-d.jpg"><img src="stepping-sands-low-d.jpg" height="180" alt="The Stepping Sands at low water, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Stepping Sands drained at low water: a broad road of sand from the tide bell out to the slate blades of Wrecker's Teeth, the Marigold among them, Stiltwick behind.
- **Where:** A lens at (-104, 20, 96), tide phase 0.5.
- **Why:** The planet-driven tide (Env in src/world/env.ts; TIDE_LOW in src/world/layout.ts).

## Lighthouse Rock

<a href="lighthouse-rock-p.jpg"><img src="lighthouse-rock-p.jpg" height="180" alt="Lighthouse Rock, portrait 402x874"></a> <a href="lighthouse-rock-l.jpg"><img src="lighthouse-rock-l.jpg" height="180" alt="Lighthouse Rock, landscape 874x402"></a> <a href="lighthouse-rock-d.jpg"><img src="lighthouse-rock-d.jpg" height="180" alt="Lighthouse Rock, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Lighthouse Rock: the striped tower and its cottage on a white chalk cliff, a green slope of flowers down to the Strand, and a dark rain cloud over the lamp.
- **Where:** A lens at (-75, 40, -75) on Lighthouse Rock (-125, -135).
- **Why:** A landmark you can see from Driftwood Isle (lighthouse() in src/render/sitesSurface.ts).

## Port Barnacle

<a href="port-barnacle-p.jpg"><img src="port-barnacle-p.jpg" height="180" alt="Port Barnacle, portrait 402x874"></a> <a href="port-barnacle-l.jpg"><img src="port-barnacle-l.jpg" height="180" alt="Port Barnacle, landscape 874x402"></a> <a href="port-barnacle-d.jpg"><img src="port-barnacle-d.jpg" height="180" alt="Port Barnacle, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Port Barnacle from the south: the round quay with its stalls, the grand stair, timbered houses with coloured roofs, the north gate, and sandstone terraces running off to the east.
- **Where:** A lens at (14, 30, -150).
- **Why:** The free port and the north edge island (port() in src/render/sitesSurface.ts).

## The Crown Stones and the Grinning Gull

<a href="crown-stones-p.jpg"><img src="crown-stones-p.jpg" height="180" alt="The Crown Stones and the Grinning Gull, portrait 402x874"></a> <a href="crown-stones-l.jpg"><img src="crown-stones-l.jpg" height="180" alt="The Crown Stones and the Grinning Gull, landscape 874x402"></a> <a href="crown-stones-d.jpg"><img src="crown-stones-d.jpg" height="180" alt="The Crown Stones and the Grinning Gull, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Crown Stones from the south: the ring of tall stones, runes lit, the Grinning Gull sailing between them, Port Barnacle, the Shoals' Hand, Skull Cove and Lighthouse Rock round the horizon.
- **Where:** A lens at (0, 42, 82) over the Crown Stones (0, 0).
- **Why:** The middle of the zone, over the Throne of Tides; the pirate ship roams here (src/game/setpieces.ts).

## The Maelstrom

<a href="the-maelstrom-p.jpg"><img src="the-maelstrom-p.jpg" height="180" alt="The Maelstrom, portrait 402x874"></a> <a href="the-maelstrom-l.jpg"><img src="the-maelstrom-l.jpg" height="180" alt="The Maelstrom, landscape 874x402"></a> <a href="the-maelstrom-d.jpg"><img src="the-maelstrom-d.jpg" height="180" alt="The Maelstrom, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Maelstrom from the east: arms of white foam wound round a bright hole in the sea, water pouring over its rim, in light rain.
- **Where:** A lens at (215, 42, -88) over (140, -145).
- **Why:** The whirlpool dungeon you sail into (MAELSTROM in src/world/layout.ts).

## Emberpeak

<a href="emberpeak-p.jpg"><img src="emberpeak-p.jpg" height="180" alt="Emberpeak, portrait 402x874"></a> <a href="emberpeak-l.jpg"><img src="emberpeak-l.jpg" height="180" alt="Emberpeak, landscape 874x402"></a> <a href="emberpeak-d.jpg"><img src="emberpeak-d.jpg" height="180" alt="Emberpeak, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Emberpeak from far out at sea: the whole basalt tower with its seam of lava from top to foot, jungle round the shore, Skull Cove and the Maelstrom at the left.
- **Where:** A lens at (-30, 70, 160) on Emberpeak (212, 5).
- **Why:** The highest point of the cube (docs/DESIGN.md, Space; emberpeak() in src/render/sitesSurface.ts).

## Halo Atoll

<a href="halo-atoll-p.jpg"><img src="halo-atoll-p.jpg" height="180" alt="Halo Atoll, portrait 402x874"></a> <a href="halo-atoll-l.jpg"><img src="halo-atoll-l.jpg" height="180" alt="Halo Atoll, landscape 874x402"></a> <a href="halo-atoll-d.jpg"><img src="halo-atoll-d.jpg" height="180" alt="Halo Atoll, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Halo Atoll: the ring of sand and palms round its lagoon, the bell islet in the middle, the Crown Stones and Driftwood's arch beyond.
- **Where:** A lens at (104, 26, 140) on Halo Atoll (70, 105).
- **Why:** One of the four tide bells, in the middle of the Coral Gardens (atoll() in src/render/sitesSurface.ts).

## A storm front over Stormwatch

<a href="storm-front-p.jpg"><img src="storm-front-p.jpg" height="180" alt="A storm front over Stormwatch, portrait 402x874"></a> <a href="storm-front-l.jpg"><img src="storm-front-l.jpg" height="180" alt="A storm front over Stormwatch, landscape 874x402"></a> <a href="storm-front-d.jpg"><img src="storm-front-d.jpg" height="180" alt="A storm front over Stormwatch, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** A storm front over Stormwatch: two white waterspouts round the spire, driving rain, foam in rings on a dark blue sea.
- **Where:** A lens at (-150, 24, -160) on Stormwatch (-212, -212), a storm front staged over it.
- **Why:** Storms you watch come in from far off, with waterspouts and lightning (stepStorm in src/game/setpieces.ts).

## Sunset at sea

<a href="sunset-sea-p.jpg"><img src="sunset-sea-p.jpg" height="180" alt="Sunset at sea, portrait 402x874"></a> <a href="sunset-sea-l.jpg"><img src="sunset-sea-l.jpg" height="180" alt="Sunset at sea, landscape 874x402"></a> <a href="sunset-sea-d.jpg"><img src="sunset-sea-d.jpg" height="180" alt="Sunset at sea, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Sunset at sea: the Sandpiper crosses in front of Nest Head's stone arch, the low sun on the water behind it, a purple and gold sky, a Crown Stone with lit runes at the right.
- **Where:** Open sea near (-40, 30), 18:36.
- **Why:** The golden hour between the long day and the short night (Env.golden in src/world/env.ts).

## The Coral Gardens under water

<a href="coral-gardens-p.jpg"><img src="coral-gardens-p.jpg" height="180" alt="The Coral Gardens under water, portrait 402x874"></a> <a href="coral-gardens-l.jpg"><img src="coral-gardens-l.jpg" height="180" alt="The Coral Gardens under water, landscape 874x402"></a> <a href="coral-gardens-d.jpg"><img src="coral-gardens-d.jpg" height="180" alt="The Coral Gardens under water, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Coral Gardens under water: nets of light on pale sand, fans, sponges and round boulders in every colour, Kit swimming small in the middle.
- **Where:** A lens at (130, -7, 68) in the Coral Gardens.
- **Why:** The water as a place of its own, with caustics and colour (src/render/water.ts, src/render/post.ts).

## Lanternroot

<a href="lanternroot-p.jpg"><img src="lanternroot-p.jpg" height="180" alt="Lanternroot, portrait 402x874"></a> <a href="lanternroot-l.jpg"><img src="lanternroot-l.jpg" height="180" alt="Lanternroot, landscape 874x402"></a> <a href="lanternroot-d.jpg"><img src="lanternroot-d.jpg" height="180" alt="Lanternroot, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Lanternroot in the Dry Deep: mushroom houses with striped caps round the plaza, a tree hung with paper lanterns, crystal lamps on long cords, waterfalls and a rainbow behind.
- **Where:** A lens over Lanternroot (-80, 95), y about -150.
- **Why:** The world under the sea, as big as the one above (lanternroot() in src/render/sitesDeep.ts).

## The ceiling of the sea from below

<a href="dry-deep-ceiling-p.jpg"><img src="dry-deep-ceiling-p.jpg" height="180" alt="The ceiling of the sea from below, portrait 402x874"></a> <a href="dry-deep-ceiling-l.jpg"><img src="dry-deep-ceiling-l.jpg" height="180" alt="The ceiling of the sea from below, landscape 874x402"></a> <a href="dry-deep-ceiling-d.jpg"><img src="dry-deep-ceiling-d.jpg" height="180" alt="The ceiling of the sea from below, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The ceiling of the sea seen from below: bright rippling water for a sky, the dark roots of the islands hanging through it with crystals on them.
- **Where:** A lens at (-50, -160, 50) looking up.
- **Why:** The Dry Deep's sky is the held-up sea (docs/DESIGN.md, the world in one paragraph).

## Glasswater Falls

<a href="glasswater-falls-p.jpg"><img src="glasswater-falls-p.jpg" height="180" alt="Glasswater Falls, portrait 402x874"></a> <a href="glasswater-falls-l.jpg"><img src="glasswater-falls-l.jpg" height="180" alt="Glasswater Falls, landscape 874x402"></a> <a href="glasswater-falls-d.jpg"><img src="glasswater-falls-d.jpg" height="180" alt="Glasswater Falls, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Glasswater Falls: white columns of water falling from the ceiling behind a full rainbow, a lantern pavilion, blue rock in layers and glowing crystals.
- **Where:** A lens over Glasswater Falls (-150, -20).
- **Why:** 'Where the sea leaks through' (fallsPools() in src/render/sitesDeep.ts).

## The Shell Dunes

<a href="shell-dunes-p.jpg"><img src="shell-dunes-p.jpg" height="180" alt="The Shell Dunes, portrait 402x874"></a> <a href="shell-dunes-l.jpg"><img src="shell-dunes-l.jpg" height="180" alt="The Shell Dunes, landscape 874x402"></a> <a href="shell-dunes-d.jpg"><img src="shell-dunes-d.jpg" height="180" alt="The Shell Dunes, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Shell Dunes: pink sand in ripples, giant scallop shells, crystals, a pavilion on the ridge and Lanternroot's lit roofs on its hill behind.
- **Where:** A lens over the Shell Dunes (-15, 170).
- **Why:** Dense and varied, not an empty floor (shellDunes() in src/render/sitesDeep.ts).

## The Bonefields

<a href="bonefields-p.jpg"><img src="bonefields-p.jpg" height="180" alt="The Bonefields, portrait 402x874"></a> <a href="bonefields-l.jpg"><img src="bonefields-l.jpg" height="180" alt="The Bonefields, landscape 874x402"></a> <a href="bonefields-d.jpg"><img src="bonefields-d.jpg" height="180" alt="The Bonefields, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Bonefields: the leviathan's ribs and backbone on a red floor under a hazy, violet sky of sea, spines like towers at the left, a riser's column among the bones.
- **Where:** A lens over the Bonefields (75, 60).
- **Why:** A set piece of the Dry Deep (bonefields() in src/render/sitesDeep.ts).

## The Throne of Tides

<a href="throne-of-tides-p.jpg"><img src="throne-of-tides-p.jpg" height="180" alt="The Throne of Tides, portrait 402x874"></a> <a href="throne-of-tides-l.jpg"><img src="throne-of-tides-l.jpg" height="180" alt="The Throne of Tides, landscape 874x402"></a> <a href="throne-of-tides-d.jpg"><img src="throne-of-tides-d.jpg" height="180" alt="The Throne of Tides, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Throne of Tides: a column of falling water round the seat, carved pillars with fires on top, a ring of bowls, drowned terraces and a rainbow behind.
- **Where:** A lens over the Throne of Tides (0, 0), y -212.
- **Why:** The final arena (throne() in src/render/sitesDeep.ts).

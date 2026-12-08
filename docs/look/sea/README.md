# The sea, beside its targets (lanes W and W2)

Bible §11.9: each frame is our capture (left) beside its painted
target (right). `-d` is the desktop tier at 1440 x 900, `-p` the
phone tier at 402 x 874. The targets exist only for desktop, so the
phone capture stands beside the same target. Rounds are folders; a
round's frames are shot from that round's commit with
`tools/media/shoot.mjs --view d,p golden/<name>`.

Frames, rounds 1 to 3 (lane W): sunset-sea, port-barnacle,
driftwood-isle, the-whole-zone, castaway-camp, the-maelstrom,
storm-front. From round 4 (lane W2): sunset-sea, crown-stones,
driftwood-isle, the-whole-zone, castaway-camp, the-maelstrom; round
5 adds storm-front and halo-atoll. Round 7 (lane W3) adds port-barnacle
and scores each frame against HEAD's capture (`tools/look/score.sh`,
r7/score.md).

## Round 1: the open sea, the shoals and the shore

Built (`src/render/seaSurface.ts`):

- Wavelets in three flat tones over the whole sea, sized to the lens:
  about 3 m at the bow, 10 to 20 m from a hilltop, long dashes at the
  horizon. No tile, so nothing repeats.
- Whitecaps on two wind trains, each a short stroke that is crisp
  ahead and breaks into lace behind; far off they shrink to ticks.
- The sun's image as ribbons on wavelets, and a road at a low sun.
- Clear shoals: the bed shows through, under a fine net of light that
  sits on the bed; a broad net takes over from far off.
- Shore foam measured in metres from the waterline: a crisp line,
  lace behind it, lines of wash running in.
- The deep colour is reached before a shelf's drop, so the drop no
  longer draws a straight outline in the water.

## Round 2: the Maelstrom, the storm, colour and far whitecaps

Built (`src/render/seaSurface.ts`, `src/render/setpieceFx.ts`):

- The Maelstrom: seven ridges wound inward with the current, each a
  wave breaking toward the mouth with a crisp front, feathers combed
  out behind it and holes in its foam; a pale lip that turns over.
- Its throat: a funnel that narrows as it goes down, in glass
  turquoise to deep blue, wound with pointed strokes of white water.
  From over the sea only its inner side is drawn.
- Waterspouts: a third as wide at the sea as before, a corkscrew in
  the outline, strands of water peeled off and wound round the body,
  a crown of spray at the foot, and rings of foam on the sea round it.
- Rain in three curtains at 0.36, 0.6 and 0.86 of the storm's reach,
  each of slanted strokes in sheets. One draw, as before.
- Colour: cobalt in the deep, a step darker toward the horizon;
  turquoise over a shoal from the first hand of water (it was mint
  milk over sand); far less sky laid on the water.
- Whitecaps are sized to the lens like the wavelets, on three trains,
  and far off only the trains lying across the view are drawn, so a
  far cap is a short dash and never a speck or a scratch.
- The sea from below: its wavelets as bright dashes, small and
  crowded far off, long overhead, whitest round the sun.

## Round 3: the sun road, sparkle on the shoals, the storm's sea

- A low sun lays a road of short gold dashes with dark water between,
  crowded down its middle and thinning to the sides (it was sheets of
  the sky's pink).
- Sun sparkle on clear shoals by day.
- Under a storm the sea is a darker navy and more of each crest
  breaks.

Still short of the targets: the Maelstrom's ridges and the storm's
breakers are flat on the surface, where the targets paint raised,
curling water; wave faces near the bow have no translucent green
through their crests; from below, the water's fog (lane V's) tints
the underside pale by 30 m.

## Round 4: swell, contact, the wash, the Maelstrom's bowl

Gap lists round 2 put the sea first: swell faces and broken crests,
contact with landmarks, layered swash, the banked spiral. Built
(`src/render/seaSurface.ts`, `src/render/setpieceFx.ts`):

- **Swell.** A ladder of wave trains, each 1.8 times as long as the
  last, from 5.2 m to 570 m. Each has cusped crests that lean
  forward, wanders along its length and comes in sets. It is a
  crossing sea: every other train runs east, the rest
  south-south-east, so some crests lie across any view. The three
  shortest move the mesh; the shader paints the three that suit each
  pixel's distance, so swells read to the horizon. Each train gives
  dark troughs, lighter faces, a pale line along its crest in dashes,
  and from a low lens a band of lit turquoise under the crest.
- **Broken crests.** White water sits on the swell's own crests, where
  a set stands tall inside a gust: a solid front that spills ahead in
  round tongues, lace behind it. The three wind trains of rounds 1 to
  3 are gone.
- **Lace.** Foam's holes come from a baked field with round-cornered
  cells of mixed sizes, sized to the lens. It replaces the dots.
- **The mesh** is rings round the lens's foot, each cell 4.5% of its
  distance: 0.2 m at the bow, 4.5 m at 100 m. 41k triangles; the grid
  was 51k.
- **Contact.** A map of metres to the nearest collider, baked at boot
  for low, middle and high water, with each thing's lee down the
  swell. Every Crown Stone, pile, boulder and wreck rib gets a collar
  of foam that swells as waves pass, lace round it, and a patch of
  broken water in its lee. A thing with a collider needs nothing else.
- **The wash.** Three sheets, measured in metres from the still
  waterline: the first runs up the sand and slides back, two follow
  on their own beats, and the sand above the first is wet and dark.
- **The Maelstrom.** The bowl is shaded by its lean: the far bank lit
  turquoise, the near bank in its own shade. Thin threads of foam
  follow the turn behind each ridge. From over the sea the throat is
  glass that runs down out of sight; it ended in a tip.

The boats, swimmers and the lens still ride `world/sea.ts`'s five
trains, unchanged. The swell drawn lies below that surface but for its
crests, which top it by at most 0.39 m in a storm; the Sandpiper's
deck is 0.45 m over her waterline (`tests/sea-swell.test.ts`).

Still short of the targets: sunset-sea's swells are fewer and lower
in contrast than the painting's; the Maelstrom's arms are flat strokes
where the target curls them; storm swells do not reach into shoal
water; lace near the lens is angular.

## Round 5: the long waves shaded, broken collars, clear shoals

From the lead's read of round 4 beside its targets, and four notes
from other lanes:

- **The long waves.** The five trains the boats ride were in the mesh
  but not in the paint, so the sea near a lens was a flat sheet. The
  mesh now hands their slope down: troughs are dark, faces lit, and
  their tall crests break in white near the lens. From a low lens a
  band of turquoise lies under each crest.
- **Whitecaps, not scratches.** The pale crest lines are a faint tint
  and the wavelets' own hairlines are gone. A crest breaks in short
  lengths inside a gust, deeper than before, torn by the wavelets.
- **The sun's road** is narrow, gold dashes laid on as paint, and the
  swell breaks it: none in a trough.
- **Collars.** The contact map's fourth channel says which side of a
  thing the swell strikes. That side carries a ragged burst that grows
  as each wave comes through, with spray beyond it; the flanks a thin
  line; the lee a trail of lace drawn out along the wind. No rings.
- **Clear shoals** (lane G's coral in Halo Atoll's lagoon). The sheet
  covers a third of the bed at 1 m and under half at 2 m, and its
  colour is brighter by half to make up: aqua over sand, the bed's own
  colours through it.
- **Shore lines curve** (lane V). Wash and foam read the bed through a
  cubic, as the sand does, so they do not follow the 2 m height grid.
- **From below** (critic r7) the dashes overhead vary in length and
  spacing and have round ends: the water's noise weighs as much as the
  weave of wavelets.
- **The Maelstrom's arms** have torn fronts, a deeper shade under each
  and more lit water on their backs.
- **Storms.** The swell runs into shoaler water and its crests break
  along more of their length; lit faces are teal. The thunderhead is a
  shelf: two rings of round rolls with dark bellies under the pile and
  the anvil, its rim inside the sky's own ring of storm heaps.

Still short: storm-front's sea has no rows of tall breakers; whitecaps
from a height are solid shapes where the targets' are sprays of
flecks; the Maelstrom's arms do not curl over; waterspouts untouched.

## Round 6: deeper values at the helm, lace from a height

- **At the helm** the long waves stand in deeper values: troughs are
  navy, the tone runs 1.4 times as far, and their crests break more
  readily, in lace behind a thinner solid front.
- **From a height** a whitecap is a thin front with a long tail of
  lace that the wind draws out in streaks. It was a solid shape.
- **Storms.** The band of lit water under a crest shows from any
  height under a storm, and troughs are darker.
- **The Maelstrom's arms** fling spray inward off their fronts.
- **Cost.** A pixel is painted with two trains of the ladder, one
  whole and one going out or coming in; it was three. The game's own
  five trains, shaded off the mesh since round 5, are the rest of the
  picture. The pale crest lines are gone. A flat shoal counts as
  shore only as far out as the wash's lines reach.

Still short: storm-front's sea beyond the storm's own ring stays
fair-weather blue (the storm's light is not this lane's); the
Maelstrom's arms are flat paint, torn and shaded, not a wave that
stands up; waterspouts untouched.

## Round 7: real swell, facets, the throat closed, thin wash (lane W3)

The drawn swell was capped at 0.39 m over the game's sea, and that sea
was five gentle sines. The swell is now the game's own:

- **The game rides it.** Three of the ladder's trains, 17, 31 and
  55 m long, falling 0.85, 1.0 and 1.2 m crest to trough, are in
  `world/sea.ts`'s `surfaceAt`: boats, swimmers, buoyancy and the lens
  ride them. The shader's swTrain and the game's `swellTrain` are the
  same function on the same numbers. On open water the sea stands 1.5
  to 2.5 m from trough to crest near the lens; the five sines are cut
  to about half to make room.
- **Where it runs.** A map baked once from the terrain (`swellExposure`)
  says how open each point is: none within 3 m of land at mid water,
  all of it 20 m out, none in calm discs at every jetty and Port
  Barnacle's harbour, none in the Maelstrom's bowl. The depth of still
  water tapers it from 11 m to 1 m, so a shoal or the atoll's lagoon
  barely moves. The GPU reads the same map as a texture.
- **At the helm.** Pitch and roll are capped at 0.28 and 0.22 rad; the
  lens's height follows the swell slowly at the helm and swimming, and
  its floor over the sea rises at once and falls slowly. A swimmer's
  float feeds forward the surface's rise, so a crest never closes over
  her head. A crest hop needs a 3.5 m/s rise, which keeps it to two or
  three a minute at full sail.
- **Facets.** From a low lens the swell's faces are cut into triangles
  a few metres across, each lit flat by the swell's lean at its middle
  and turned a little off true, as the painting cuts them. The sun's
  road breaks on them. Each vertex hands the trains' phase down, so the
  fragment shapes their crests without a sine.
- **Its crests break** where a crest stands tall, in patches some
  metres long, with lace behind. From a height the ladder paints the
  swell as before, with the long sines' whitecaps.
- **The Maelstrom's throat** closes below the bowl's white water, so
  the sea no longer shows through its lower wall, and bands of churn
  wind down it, closer set the deeper they go.
- **The wash** runs up in scallops a few metres across. Its first sheet
  is a crisp line with a narrower fringe of lace, and thin lines of
  wash run out round whatever stands in shoal water.

Scored against HEAD's capture (r7/score.md): the-maelstrom 4.4 to 4.7
(4.6 to 5.0 in an earlier run); every other frame within 0.2 either
way. The swell reads from the helm, but the graders still name the
clouds at sunset-sea and flat open water at crown-stones.

Still short: crown-stones' open water from a height wants long ridges
with torn crests; the storm's transverse breaker is not built; Halo
Atoll's rim and the reef shelves are untouched.

## Round 8: rock heads on the shelves, bold rings of wash (lane W3)

- **Rock heads.** Under 1.5 to 9 m of clear water the shelves carry
  dark knots of rock and reef a few metres across, in clusters, each
  its own size, a second smaller field leaning on the first to make
  clumps. They are deep teal with a lighter top, softer and bluer the
  deeper they lie, and cover the bed under them.
- **Wash from a height.** Each sheet's solid line keeps 3, 2.2 and 1.6
  pixels' width, so the rings of surf round Halo Atoll and the sand
  bars read as strokes from the lenses that look down on them.

Two runs against the frames before round 7 (r8/score.md): halo-atoll
+0.2 and +0.1, driftwood-isle +0.1 and +0.1, stepping-sands-low +0.2
and +0.1, castaway-camp +0.1 and +0.1, the-whole-zone +0.1 and +0.2:
every run up, none worse. The graders' gaps there are now the reef's
coral and the islands' rocks and bluffs, not the water.

The straight white slash across the sand at stepping-sands-low comes
and goes with the order frames are shot in, and HEAD before the swell
shows it too: it is not the sea's.

## Shader cost on the phone tier

`tools/look/seabench.mjs`: the sea mesh alone, 12 draws into a
4096 x 4096 target, least of nine runs, in ms per draw. Measured on
the shared build machine (load average about 50), so only the ratio
means anything, and a third of it is noise.

| Lens  |  Before |      R1 |  R2 |  R3 |  R4 |  R5 |  R6 |  R7 |  R8 |
|-------|--------:|--------:|----:|----:|----:|----:|----:|----:|----:|
| Shoal | 3.0-3.6 | 3.9-4.4 | 3.2 | 3.0 | 3.4 | 3.6 | 3.3 | 3.6 | 3.7 |
| Open  | 3.2-3.7 | 2.6-4.1 | 3.1 | 2.9 | 3.1 | 3.4 | 3.1 | 3.2 | 3.2 |
| Helm  | 1.5-2.0 | 1.7-1.9 | 1.6 | 1.5 | 2.0 | 2.2 | 2.0 | 2.4 | 2.6 |

Round 4 was measured against round 3 in turn, twice each, at a load
average of 12: round 3 gave 3.0, 2.8 and 1.45. The swell's three
trains a pixel cost about 0.3 ms. Texture reads: 7 on open water (the
contact map is the new one), up to 12 at a shore. No new draw; one
new texture, 768 x 768 RGBA, baked at boot.

Texture reads: 11 before; now 6 on open water, 9 or 10 over a shoal.

The sea costs about what it did, within the noise (round 1 measured
a shoal a fifth dearer, round 2 does not). The
net, the foam's cells, the whitecap strokes and the Maelstrom's arms
run only on the pixels that can show them. One draw, as before; one
new 256 x 256 texture, drawn at boot. Both tiers run the same shader:
the phone needed no cheaper path at this cost. Round 2 adds no draw:
the spout's strands and crown are in the spout's mesh, the three
curtains of rain in the rain's.

Round 5 was measured in turn with round 4's sea built on the same
day's tree, which gave 3.3, 3.1 and 2.05: the shared shader chunks
had grown under it. Round 5's own share is 0.1 to 0.3 ms. Foam's
lace is now read only where white water was found, and the second
size of wavelets only where the two sizes cross over.

Round 6 was measured three times in turn with round 4's sea, at a
load average of 12 to 14: the least were 3.2, 3.1 and 2.0 against
3.6, 3.25 and 2.15 for round 4 in the same runs.

Round 7 was measured twice in turn with HEAD's sea (round 5), at a load
average of 17 to 23: the least were 3.62, 3.23 and 2.44 against 3.63,
3.43 and 2.16. At the helm the swell's crests and facets cost about
0.3 ms; over a shoal and on open water it costs nothing measurable.
No new draw; one new 281 x 281 R8 texture (the swell's map).

Round 8, at a load average of 15 to 36 (one quiet pair counted): 3.66,
3.24 and 2.62 against round 7's 3.44, 3.13 and 2.30 in the same pair.
The rock heads cost about 0.2 ms over a shoal; the shoal is not yet back
under 3.5.

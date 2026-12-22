# The look of Driftwood Isle

> Written by: Claude (Opus 5.5, lead of the V2 build), 2026-12-07.
> The plan is `docs/REMASTER-PLAN.md`; the method is the bible.

## The V2 look, declared (bible §11.2.2)

**Anime cel under wild skies.** Jake chose it on 2026-12-07 from two
rounds of painted directions (boards
https://claude.ai/artifact/D4GbHxWWN7SvUnVHdQ5BFr and
https://claude.ai/artifact/VZCJy7kSStoroiuMy8UoDs): "Some combo
between tidecel and anime open world, but i really want to remaster
all the NPC models and a lot of assets, to pop more with more detail
right, think all the 3D zeldas, 3D marios, 3D fire emblems", then
"both anime cel & wild cel look nice", "any kind of combo ... its all
approved". The lead's combination, for the best chance of building it
in three.js on a phone: Anime Cel (H) as the base, with Wild Cel's
(F) skies, clouds, wind streaks and haze; not F's brush textures or
blade-by-blade grass fields.

This replaces the faceted look of `ZONE-DESCRIPTION.md` ("Faceted,
flat-shaded low-poly"), a departure Jake made; the rest of that Look
section holds: turquoise shallows, white foam, lush greens, warm sand,
the ringed planet over the sea, a long bright day and a short moonlit
night, blue never black, the Wind Waker's spirit.

- **Shading.** Smooth anime cel on rounded forms, never visible
  polygon facets: a hard two-tone light step with a soft edge, a
  gentle gradient inside each colour (warm top, cooler base), shade
  tinted by the sky, a coloured rim light on every lit edge. Rock may
  keep chiselled planes as designed shapes, not as triangles.
- **Characters.** The heart of the remaster: high-fidelity anime
  faces (layered eyes with highlights, fine brows, expressive mouths
  as painted textures on clean heads), sculpted hair with shine bands,
  costumes with trims, embroidery, sashes, pouches and folds, distinct
  silhouettes and appealing stylised proportions. Every NPC, the hero,
  every creature family and boss gets this pass; the worst model on
  screen sets the review's animation score.
- **Props and buildings.** Bevelled edges, plank, thatch and tile
  detail, rope lashings, trims, wear and colour variation, all as
  shape and vertex colour, not photo texture.
- **Vegetation.** Rich clumps: flowering bushes, leafy palms, grass
  tufts with bright tips, flowers; sway in the wind.
- **Water.** Glittering turquoise with sparkles, crisp graphic white
  foam shapes, soft light shafts below; the depth colour kept.
- **Sky and air.** Watercolour gradients, big luminous cumulus with
  crisp edges, swirling stylised cloud shapes, curling white wind
  streaks, soft haze fading far isles to a gentle blue.
- **Time.** A long bright day biased to morning and late gold; a short
  blue night with a moon that lights; lanterns and fires pool warm
  light on the ground.
- **The Dry Deep.** Stone, roots and lanterns in the same anime cel
  style, the water ceiling a bright rippled underside with shafts;
  teal and violet with warm counter-light at every lantern; never one
  blue, never grassed over.
- **Brightest point.** By day the sun and the glitter on the water;
  at dusk and night lanterns, fires and the lighthouse lamp; in the
  Dry Deep the lanterns and the ceiling's light. Only emitters bloom.
- **Must not change.** The world as built: every place, quest, NPC
  and their roles; the sea held up over the Dry Deep; the ringed
  planet; the turquoise shallows and foam; Lanternroot's lanterns and
  mushroom houses; the warm camp palette.
- **Targets.** `docs/look/targets/*.jpg` are repainted in this look
  (`tools/look/styles/i-anime-wild.txt`); the earlier faceted targets
  are in git history.

## Real references (bible §11.2.3)

Five numbers each, from real photographs, before any light, fog or
grade change: shadow length to height, horizon height, brightness
steps near to far, far-hill saturation, share of sky. Owed by lane A
(Codex) in phase 0.

Full notes and sources: `docs/look/references.md` (Codex, 2026-12-07).
Luminance is display 0-1, near to mid to far.

| Reference             | Shadow/h | Horizon | Steps            | Far sat | Sky  |
|-----------------------|---------:|--------:|------------------|--------:|-----:|
| 1 Morning reef isle   |      0.6 |    0.26 | 0.74, 0.48, 0.08 |    0.22 | 0.26 |
| 2 Gold-hour village   |      3.0 |    none | 0.40, 0.22, 0.14 |     n/a | 0.00 |
| 3 Open sea, cumulus   |      n/a |    0.50 | 0.04, 0.06, 0.09 |     n/a | 0.50 |
| 4 Moonlit beach, fire |      n/a |    0.60 | 0.12, 0.03, 0.01 |     n/a | 0.60 |
| 5 Reef light shafts   |      n/a |    none | 0.02, 0.07, 0.22 |     n/a | 0.00 |
| 6 Lantern-lit grotto  |      n/a |    0.60 | 0.01, 0.08, 0.13 |    0.50 | 0.20 |

What they say for Driftwood:

- **Far land loses ~80% of its saturation** and turns blue-grey (1);
  the shallows between stay strongly turquoise.
- **A fire lights far more sand than its flame** (4): pools of 10-15 m,
  warm orange to brown, against a cool blue-grey moon fill.
- **Cloud bases share one floor** and read grey-blue; the sunward rim
  is the brightest point (3).
- **Shafts are palest and narrowest at the opening**, softening with
  depth; ledge undersides go deep blue-green, edges still readable (5).
- **Dry rock by a lamp takes amber, falling fast to charcoal**; the
  cool opening is the broad highlight (6): the Dry Deep's model.

## Read receipts (bible "How to read this", 3)

One line per technique, written before that area's first commit:
`§ | API | starting values`.

Lane W2 (Claude Fable 5.2), 2026-12-07, the sea's swell, its contact
with what stands in it, the wash and the Maelstrom's bowl
(`src/render/seaSurface.ts`, `src/render/setpieceFx.ts`). §6.6, §6.7,
§6.10 and §11.9 read whole. The five trains the boats ride
(`world/sea.ts`), the fog, the light and the grade are not moved
(§11.9 rule 2). The swell drawn tops the game's surface by under
0.39 m, less than a deck's height (`tests/sea-swell.test.ts`).

| §    | API                          | Starting values              |
|------|------------------------------|------------------------------|
| 6.10 | Gerstner-style swell in the  | 9 trains, 5.2 m x 1.8^j; the |
|      | vertex shader: cusped crests | first 3 fall .12, .28, .46 m,|
|      | that lean forward, in sets;  | .35 of it over the game's    |
|      | the same function paints 3   | surface; trough .34 of a wave|
|      | trains a pixel, by distance  | ahead of the crest           |
| 6.10 | mesh: rings round the lens's | 144 spokes, cell 4.5% of its |
|      | foot, far rings drawn first  | distance; 41k tris (was 51k) |
| 6.7  | foam on the swell's own      | core .04, lace to .18 of a   |
|      | crests, gated by gust and    | wave; tongues .05; lace cut  |
|      | set; lace from a baked field | .12 to .72, cells .9 m x 2^lv|
| 6.6  | contact: metres to the       | 768 sq RGBA, 3 tide bands and|
|      | nearest collider, baked at   | a lee; reach 12 m; collar    |
|      | boot (the "missed rocks"     | .12-.42 m, lace to 2 m, lee  |
|      | trap)                        | 10 m down the swell          |
| 6.6  | wash: 3 sheets by metres     | sheet .12 m over still water |
|      | from the still waterline;    | on shoals; run-up to 2.6 m;  |
|      | wet sand as a dark glaze     | sheets 1.0-1.5, 1.3 m apart  |
| 6.6  | Maelstrom: bowl shaded by    | steps at -.52 and .58 of its |
|      | its lean; throat as glass    | lean; wall alpha .62, 70 m   |
|      | from over the sea            | deeper, 1.4 wide at its foot |
| 11.9 | pairs in `docs/look/sea/r4`  | 6 frames, d and p, by target |
| 6.10 | the game's five trains       | height x1.1 and lean x2.5 in |
|      | shaded as the mesh stands    | the tone; their crests foam  |
|      | (`vGr`: slope from the mesh) | within 135 m of the lens     |
| 6.7  | crests break in lengths;     | stroke .055 solid, lace to   |
|      | lace read after the strokes  | .26 of a wave; crest tint .3 |
| 6.6  | contact map's A: lee over    | struck side over 4 m: burst  |
|      | .5, the struck side under    | .2-.7 m, lace 1-2 m beyond;  |
|      |                              | collar reach 5 m             |
| 6.6  | clear shoals: thin paint,    | alpha .32 at 1 m, .44 at     |
|      | made up in light             | 2 m; colour x1.5 under 1 m   |
| 6.6  | shore lines: bed through a   | 4 taps at shore pixels; the  |
|      | cubic (`bedSmooth`)          | slope by screen derivatives  |
| 6.9  | thunderhead as a shelf: 2    | rims at .78 and .45 of its   |
|      | rings of rolls, dark bellies | radius; 44 lumps (was 49)    |
| 11.9 | pairs in `docs/look/sea/r5`  | 8 frames, d and p, by target |
| 6.10 | two ladder trains a pixel    | one whole, one fading; share |
|      | (was three); no crest lines  | .67 x 1.8^-f of the tone     |
| 6.7  | whitecap by lens height:     | front .012-.036, tail .42-   |
|      | thin front, long lace tail   | .28 of a wave; wind streaks  |
|      | from a height                | weigh .5 in the lace         |
| 6.10 | at the helm: deeper values;  | tone x1.4, trough x(.4, .55, |
|      | storms: a crest's lit band   | .86); band by max(low lens,  |
|      | from any height              | storm)                       |
| 6.6  | shore reach by the slope     | under min(3.5 m, 14 x slope  |
|      | (flat shoals skip the wash)  | + .45 m) of still water      |
| 11.9 | pairs in `docs/look/sea/r6`  | 8 frames, d and p, by target |
| 6.10 | real swell: three ladder     | 17, 31, 55 m long; .85, 1,   |
|      | trains in `surfaceAt`, read  | 1.2 m high; open 3-20 m off  |
|      | by game and GPU (one map)    | land; depth taper 1-11 m     |
| 6.10 | calm at jetties, harbour;    | discs r 14-32 m; Hs .3 m at  |
|      | helm caps, a slow lens       | jetties; pitch .28 roll .22  |
| 6.10 | facets at the helm: lean at  | 3.6 m x 2^fl(log2(d x .022)) |
|      | a triangle's middle, turned  | jitter .13; gone 35-80 m     |
| 6.7  | ride crests break where tall | patches .085/m; from a       |
|      | in patches, lace behind      | height, sine-swell whitecaps |
| 6.6  | Maelstrom throat shut under  | alpha .86 to .96 by depth;   |
|      | the bowl; churn bands down   | churn x.7, log2 spacing      |
| 6.6  | wash in scallops; thin rings | scallop .75 at 1/30 m; rings |
|      | of wash round shoal things   | to 4-8 m in under 1.2-2.6 m  |
| 11.9 | pairs in `docs/look/sea/r7`  | maelstrom 4.4 to 4.7; the    |
|      |                              | rest within .2 either way    |
| 6.6  | rock heads on the shelves:   | 1.5-9 m deep; G of the 12-   |
|      | dark teal knots in clumps,   | cell field at P x .0095, two |
|      | a lighter top, bluer deeper  | fields; cut .17-.22; a .9    |
| 6.6  | wash lines hold their width  | 3, 2.2, 1.6 px at least      |
|      | from a height                | (was .11, .055, .04 m)       |
| 11.9 | pairs in `docs/look/sea/r8`  | 5 frames; every run up, +.1  |
|      |                              | to +.2 in each of two runs   |

Lane K3 (Claude Fable 5.2), 2026-12-07, the island cliffs, their
turf rims and the shore boulders (`tools/blender/sets/cliffs.py`,
`src/render/cliffRocks.ts`). §4.2, §4.3, §5.4-5.7, §5.13 and §11.9
read whole. The grade, lights, fog and the land's own paint are not
this lane's (§11.9 rule 2): rock form, its bake and where it stands.

| §    | API                          | Starting values              |
|------|------------------------------|------------------------------|
| 4.2  | none: no relief in a shader; | kit rock baked near white,   |
|      | plane changes painted in the | tinted to the land's stone;  |
|      | vertex colour by compass     | three tones: .76, .89, 1     |
| 4.3  | chamfered arrises flagged in | chamfer .11-.2 m desktop,    |
|      | the bake (a lit edge)        | none on the phone or far     |
| 5.4  | each run in two beds, the    | bed at .5-.62 of 8 m, upper  |
|      | upper set back: one ledge    | bed back .5-.9 m; a course   |
|      | line along a face            | 8.4 m (10.4 m of columns)    |
| 5.5  | none: nothing is cut into    | rock stands on the land, no  |
|      | the heightfield              | collider, faces over 51°     |
| 5.6  | `cliffPlan()`: fall lines    | seed slope 1.22, rise 2.6 m, |
|      | foot to brow, tallest first; | runs 8 m then 4.5 m in gaps; |
|      | a run lies back on its face  | lean to 45°, wall .3 m proud |
| 5.7  | two broad buttresses and a   | 110-260 tris a run, 50-110   |
|      | folded wall behind a run;    | phone; plates 6 by 4.5 m on  |
|      | plates on 40-50° scarps      | painted stone, under .5 m    |
|      | a reef's teeth: columns that | blades 3.6 and 5.2 m wide,   |
|      | close to narrow tilted tops; | top .3-.5 of the foot; moss  |
|      | up-facing planes grown over  | on .6 of teeth, .45 Mossback |
|      | `layShoreRocks()`: boulders  | 11 on Driftwood's sand, 6 at |
|      | with a collider each         | Port; .4-1 of kit size       |
| 5.13 | real cliff meshes over 60°:  | far level 30-90 tris past    |
|      | `[near, rim, far]` ranges in | 80 m (60 m phone); one draw  |
|      | one mesh an island; scale 3  | an island, no shadow; rim a  |
|      | on Emberpeak, 2 on Mossback  | strip on the 45° contour     |
| 11.9 | `tools/media/shoot.mjs`,     | both tiers beside the target |
|      | golden lenses and close-ups  | in `docs/look/cliffs/r2/`    |
|      | round 3: teeth and boulders  | in `docs/look/cliffs/r3/`    |
|      | the Trench's lip under the   | in `docs/look/cliffs/lip/`,  |
|      | Coral Gardens: `lipPlan()`,  | 24 pieces in four contour    |
|      | `rimTops()` in deepRocks.ts  | rows, bed over 31° only      |
|      | Emberpeak's fins: tiers set  | tier 22 m, set back 2.1 m;   |
|      | back, tapered broken tops,   | no rock under 11 m; pairs in |
|      | a bare foot; `cliffTops()`   | `docs/look/cliffs/r4/`       |

V3: the islands' cliffs are no longer kit runs. `cliffPlan()`, `cliffTops()` and
the pillars, fins, blades and plates above were replaced by `cliffSkin.ts` and
`cliffPaint.ts` (`docs/v3/handover/coast.md`); the boulders and the reef stay.

Lane S (Claude Fable 5.2), 2026-12-07, the sky's clouds
(`src/render/clouds.ts`, `src/render/cloudField.ts`,
`tools/sky/`). §3 and §11.9 read whole. The sky's gradient, the
fog, the grade and the cloud colours are not moved (§11.9 rule 2):
cloud form, ranks, wisps and their shading only.

| §    | API                          | Starting values              |
|------|------------------------------|------------------------------|
| 3.4  | heaps of lobes painted once  | 10 clouds in 1024 sq; lobes  |
|      | into an atlas of fields (R, G| in 4 sizes, x .4 to .6 each; |
|      | turn, B outline), one mesh of| ranks at 0, 1.4-4, 4-8, 9-19,|
|      | quads on the dome, far first | 22-40 deg; 3.4 to 16 deg tall|
| 3.3  | light in the cloud's frame;  | steps at .2 and .46 (night   |
|      | rim and thin edge lit when   | .4 and .86); rim x .6, glow  |
|      | the sun is behind            | x .3, by back-light squared  |
| 3.1  | dome untouched (lane V)      | no gradient or colour moved  |
| 3.2  | `hazeAmount` per rank        | far x 620 m, crown 300 m up  |
| 3.6  | no noise field, no outline   | base pressed to .5, not cut  |
| 3.7  | wisps: 64 flights of ribbons | 6 to 21 deg long, .3 to .8   |
|      | with 1 to 3 hairs, 1 in 3    | deg wide, alpha .85 by day   |
|      | curled; one wind turn        | drift .0012 + .0009 rad/s    |
| 11.9 | pairs in `docs/look/sky/`    | 7 frames, both tiers, target |

Lane G (Claude Fable 5.2), 2026-12-07, plants, the scatter and the
ground's baked shade (`src/render/veg.ts`, `src/render/scatter.ts`,
`src/render/groundShade.ts`). §6.1 to §6.5, §6.11, §2.4 and §11.9
read whole. Judged by our frame beside its target; no light, fog or
grade number is this lane's (§11.9 rule 2).

| §    | API                          | Starting values              |
|------|------------------------------|------------------------------|
| 6.1  | `InstancedMesh` clumps; wind,| 10-13 bent blades a clump,   |
|      | tread and duck in the vertex | .3-.75 m; tinted to the turf |
|      | (`toonMaterial`); no ink line| under it; low within 7 m of a|
|      | on a blade (alpha veil)      | path, pad or camp            |
| 6.2  | rules run big things first   | trees, bushes, ferns, beds,  |
|      | over a 1 m occupancy grid;   | then grass; thickets where a |
|      | `cluster` noise, `clump`     | noise passes, glades between;|
|      | groups                       | clumps of 3-8 within 1-1.7 m |
|      |                              | spear grass at lips and edges|
| 6.3  | crown of heaps set apart, the| 4-9 lobes; shell of 28-48    |
|      | normals bent to the crown's  | leaves .34-.4 m in the mass's|
|      | heart; a shell of leaves over| own tone, none underneath; a |
|      | the mass; `userData.lod`     | far mass of 20-face lobes    |
|      | `woundTrunk` (flora.ts): a   | 7 strands, .85 of a turn,    |
|      | fluted, twisting great root  | roots 9-14 m out, .32 m high |
| 6.4  | palm: tiers of bent blades on| 15 fronds, 3 tiers, arching; |
|      | a curved, ringed trunk       | far fronds 3 leaflets a side |
|      | kelp tree: stem, 14 leaves,  | 6-leaf crown; bud on every   |
|      | crown; crystal glow halved   | other leaf; crystal glow x.5 |
|      | reef slope: colonies on a 6 m| rock 2-2.9, 2 sponges, 1-2   |
|      | grid, one cell in two        | fans; clear of shelves 2.5 m |
|      | cliff ledges (`cliffTops`):  | shrub x .8 r, drawn to 420 m;|
|      | a shrub or young tree, fern  | tree on half of r 1.5 and up |
| 6.2  | `lipGrass` on the cliffs' rim| up to 2 tufts a .6 m stretch;|
|      | (`cliffPlans`), turf-tinted  | scale .8-2.3 by a 2.2 m noise|
| 6.5  | bush, fern, flower bed: solid| bush 300-520 triangles, bed  |
|      | faceted crowns, bloom caps   | 170, fern 100-180            |
| 6.11 | `thin`: instance count falls | grass from 45 m to 35 % at   |
|      | with distance; `span`: 2-3   | the cull; far mass in the    |
|      | chunks a draw; drawRange LOD | shadow pass and when a draw's|
|      | by a draw's own bounds;      | nearest is past 60 m, phone  |
|      | `sized`: big ones first      | 45; rocks cast from scale 1, |
|      |                              | thin to 20 %; meadow to 250 m|
| 2.4  | one R8 `DataTexture`, surface| phone 1024 a layer (.55 m),  |
|      | and Deep side by side, read  | desktop 2048; baked in 2.5 ms|
|      | at the end of GROUND_PAINT;  | slices after the first frame,|
|      | no draw; `uShadeK` fades in  | fades in over .8 s; built    |
|      |                              | feet: a ring to .5 m and a   |
|      |                              | soft fall to 2 m; scatter    |
|      |                              | feet, crown pools; hollows to|
|      |                              | 8 m; floor .25; squared read;|
|      |                              | dims the Deep's net of light |
| 11.9 | pairs in `docs/look/veg/`    | 5 frames, d and p, by round  |

Lane W (Claude Fable 5.2), 2026-12-07, the sea's surface, shoals,
shore, Maelstrom and spouts (`src/render/seaSurface.ts`). §3.2,
§6.6, §6.7, §6.10 and §11.9 read whole. The wave maths the boats
ride (`world/sea.ts`), the fog, the grade and the exposure are not
moved (§11.9 rule 2): shapes, foam and transparency only.

| §    | API                          | Starting values              |
|------|------------------------------|------------------------------|
| 6.6  | own `ShaderMaterial` (§1.8b) | body by depth: .02-.6, 1.6-8,|
|      | bed depth from the height    | 7-14 m; alpha .22, .64 at    |
|      | texture; no node shader      | .8 m, .93 at 6 m; Fresnel    |
|      |                              | pow 4 x (.14 + .36 on light  |
|      |                              | faces); sun cone .988        |
| 6.7  | whitecaps on 2 wind trains,  | trains 13 and 8.5 m; core    |
|      | gated by swell + gust; lace  | .022, trail .15 of a length; |
|      | from a baked Voronoi (256 sq)| gate .3 to .64; shore foam   |
|      | shore foam by metres from the| line .14-.34 m, lace to 2 m, |
|      | waterline (depth / bed slope)| wash lines every 2.4 m       |
| 6.10 | wavelets in the fragment: 3  | 3.0, 1.9, 1.2 m x 2^lv; lv = |
|      | peaked trains x 2 octaves,   | .45 log2(foot x .05) - .7,   |
|      | sized to the lens (law 5);   | never under 3.2 px tall;     |
|      | no Gerstner, no reflector    | warp 1.6 m at scale .029     |
| 3.2  | `applyAtmosphere` unchanged  | fog not moved; the sea keeps |
|      | on the sea                   | its own colour to the haze   |
| 11.9 | pairs in `docs/look/sea/`    | 7 frames, d and p, by target |

Lane T2 (Claude Fable 5.2), 2026-12-07, painted tiles round 4
(`src/render/tiles.ts`, `src/render/shore.ts`). §4.3, §4.4, §4.6,
§4.8, §4.9 and §11.9 read whole. Judged by our frame beside its
target; no light, fog or grade number is this lane's (§11.9 rule 2).

| §    | API                          | Starting values              |
|------|------------------------------|------------------------------|
| 4.3  | `tileCourse()`: block        | joint 5 cm, x.58, thins to a |
|      | courses from arithmetic, lit | 30% line far off; 4 tones    |
|      | upper edge, shaded lower     | .9-1.1; gone under 2-4 px    |
| 4.4  | zone masks in world xz pick  | Throne r 76: rings 2.6 m of  |
|      | the laid stone: `tileRings()`| 3.6 m blocks, risers .8 m;   |
|      | round the Throne, flags at   | Lanternroot r 48, n.y > .8,  |
|      | Lanternroot, paving only on  | paving span 8.5 m turned 34  |
|      | Port Barnacle                | deg, k 1.1; port r 66        |
| 4.4  | laid stone keeps its true    | paving and Throne: no far    |
|      | size as far as a site's      | layer, out 220-340 m         |
| 4.2  | `tileStone()`: rock and      | 30% of the tile's hue shift  |
|      | cliff paint by its luma      | kept; far layer k x.6        |
| 4.6  | `tileSand()` wet margin by   | wet under .34-.5 m, x(.78,   |
|      | height over the sea, edge    | .73, .66); line -12%; damp   |
|      | bent by noise; a dark line,  | -10% to 1.3 m; wrack specks  |
|      | damp above, a wrack line     | at 1.1 m; turf never shines  |
| 4.4  | `tileSand()` brushed patches | warp 14 m; 20 by 8 m shapes; |
|      | and dune ridges (no fetch)   | +8.5% / -9.5%; ridges 6.2 m  |
|      |                              | (Deep 8 m), ramp +-5%, crest |
|      |                              | +13%, lee -24%; x.3 off the  |
|      |                              | Stepping Sands; bend .22 /m  |
|      |                              | of height                    |
| 4.4  | lighthouse shaft: bands by   | 3 to a turn, 4.6 m apart;    |
|      | angle and height in the site | r 2.5-4.5 m of (-125, -142), |
|      | tile shader                  | y 32.75-53.55, red .7+ only  |
| 4.8  | `shore.ts` decals: ovals     | print 19 by 38 cm, x(.74,    |
|      | that multiply the ground     | .68, .6); step .5 m, feet    |
|      | (dst * src), 3 cm up, each   | .13 m off the line; contact  |
|      | corner on the ground         | shade x(.74, .72, .76); gone |
|      |                              | 60-110 m                     |
| 4.9  | `shore.ts` solids from a     | pebbles r .1-.23 m in twos   |
|      | seed of their own: pebbles,  | and threes, scallops r .2-   |
|      | scallops, starfish, one      | .34, starfish r .24-.38; in  |
|      | merged toon mesh             | drifts, .55 m to turf line   |
| 4.4  | `tileFlagPaint()`: crazy     | 3.1 m cells, jitter .82,     |
|      | paving from jittered cells   | warp 1.6 m; joint 7 cm x.55, |
|      | (Lanternroot's shelf)        | lip +7%; 4 tones .88-1.1     |
| 4.4  | plaza wedges and dais rings  | 16 wedges x.86 / x1.1, rim   |
|      | by angle in the site shader  | from 7.57 m, hub 1.32 m;     |
|      |                              | dais rings .85 m, 1.5 m long |
| 4.3  | `aNose` (`stairNoses()`): a  | front 255, back 64; nosing   |
|      | tread's front edge, found on | +20% over its last quarter,  |
|      | the CPU from level strips    | back -16%; strips .12-.9 m   |
| 4.4  | Port Barnacle's quay wall:   | box 31 by 21 m at (0, -192), |
|      | level courses on the bank    | under 3.7 m; blocks 1.5 by   |
|      | under the pad                | .75 m; wet x(.66, .74, .7)   |
| 4.4  | Deep dune ridges drawn far   | 11 m apart; lee x(.34, .36,  |
|      | stronger (blue light lifts   | .48) from .6 of the ridge;   |
|      | every shade)                 | on slopes to n.y .5-.7       |
| 4.6  | sea bed is sand, not coral:  | coral tile only on pink,     |
|      | `tileSand()` bed ribs under  | orange, violet, teal ground, |
|      | -.7 m, bowed turn about      | k .5; ribs 4.4 m, bow .3;    |
|      |                              | lee x(.46, .6, .82)          |
| 4.4  | wind ridges in two sizes     | 2.6 m: +10% / -20%; 6.2 m at |
|      |                              | x.25; Halo Atoll field .7    |
| 4.6  | wet margin in round lobes    | bend .7 m over 9 m, .24 over |
|      |                              | 3.3 m                        |
| 4.4  | flags broader, joints thin;  | 4.2 m cells; joint 4 cm;     |
|      | plaza a clean medallion      | wedges x.92 / x1.07, no rim  |
|      |                              | blocks, line 2.5 cm          |
| 4.3  | quay: coping course, bigger  | coping from 2.64 m, 2.6 m    |
|      | blocks; treads keep 35% of   | long, x1.12; blocks 2 by .88 |
|      | the tile                     | m; lip to n.y .965           |
| 4.4  | Crown Stones: growth from    | ring r 50 +-5 m; to 5-11 m   |
|      | the splash line, pale flecks | up; flecks +22% over .74     |
| 11.9 | `tools/media/shoot.mjs       | both tiers at the desktop    |
|      | --view d --q tier=...`       | lens, beside the target      |

Lane T3 (Claude Fable 5.2), 2026-12-08, painted tiles round 6
(`src/render/tiles.ts`). §4.3, §4.4, §4.6 and §11.9 read whole.
Judged by our frame beside its target and gated by a blind score
(`tools/look/score.sh`); no light, fog or grade number moved.

| §    | API                          | Starting values              |
|------|------------------------------|------------------------------|
| 4.4  | `tileSand()` dry sand: one   | rolls 13 m, warp 18 m; back  |
|      | skin over broad soft rolls;  | +10%, lee -21% over 2.9 m;   |
|      | no ridge off the Sands       | x.55, x.8 on the Sands       |
| 4.3  | sand grain from arithmetic,  | stipple .3 m +-7%, flecks    |
|      | on dry sand and sea bed:     | -12% in 1 of 5 .48 m cells,  |
|      | stipple, mottle, flecks      | gone .2-.5 m/px; mottle 2%   |
| 4.4  | Stepping Sands ridges lie    | 2.6 m, wind (-.88, -.47);    |
|      | across the bar and taper     | taper noise 11.8 by 3 m      |
| 4.6  | wet margin by height over    | wander x min(1, 4.3 slope);  |
|      | slope: no loops on a flat,   | reach x clamp(9 slope, .2,   |
|      | no wrack line; the atoll's   | 1); line from slope .025;    |
|      | band is narrow and pale      | atoll x.4, x(.88, .85, .8)   |
| 4.4  | tile pick: the wet tile      | sandwet under .42 m; the     |
|      | ends under the margin; no    | 1.6 m cut only on earth      |
|      | cut across beach sand        | colours                      |
| 11.9 | `tools/look/score.sh`, two   | halo +.3 +.4, sands +.4      |
|      | runs; pairs and score.md in  | +.3, coral 0 0               |
|      | `docs/look/tiles/r6`         |                              |

Lane KF (Claude Fable 5.2), 2026-12-07, the Blender kit after lane K
(`tools/blender/sets/port.py`, `lanternroot.py`, `lib/boat.py`,
`src/render/kit`, the swap lines in the site files). §5.9, §4.7,
§4.9, §4.10 and §11.9 read whole. Geometry and its bake only: no
grade, fog or light moved for a gap to a target (§11.9 rule 2).

| §    | API                          | Starting values              |
|------|------------------------------|------------------------------|
| 5.9  | `Site.piece()` into the      | pan tiles .5 x .56 m in      |
|      | site's one mesh; a phone LOD | lined-up columns, butt +.075 |
|      | per piece; `P.atlas` cells   | m, a roll on each joint;     |
|      | for hero buildings           | courses .6 m; boards .3 m    |
| 5.9  | roofs at 100 m: form in      | no painted tile on `rtile`;  |
|      | geometry, never speckle      | cream barge boards outline   |
| 4.7  | none yet: no lettering built | signs stay code-built        |
| 4.9  | `P.rng` seeded from the      | tile tones 70/25/5%; board   |
|      | piece's name; island drift   | tones 2 in 3; drift +-6%     |
| 4.10 | `KIT_BAKE.glow`: a glowing   | colour x (1 + glow x 1.55):  |
|      | face is albedo over 1 in its | window (1, .6, .18) x 2.05,  |
|      | own hue (was white + tint)   | lantern x 3.0; doorway in    |
|      |                              | two bands, floor .3, room .62|
| 11.9 | `tools/media/shoot.mjs       | both tiers at the golden     |
|      | --view d --q tier=...`       | lens beside the target;      |
|      |                              | pairs in `docs/look/kit/r2/` |
| 5.9  | `storm-stage`: one tower     | 16 x 14 butted blocks (8 x   |
|      | stage at r 1, h 1, stretched | 10 phone); lighthouse panes  |
|      | and tinted per stage;        | glow .45; `climb-ladder` 3 m |
|      | `lighthouse-lantern`         | lengths up a mast            |
| 1.4  | far sites, desktop only:     | past 160 m, back at 144 m;   |
|      | `farSwap()` draws a site     | pieces under r .8 dropped;   |
|      | from its phone LOD;          | kept if 4000 tris and 15%    |
|      | `loadFarKit()` in idle time  | saved; `?sitefar=0` off      |
| 5.9  | `valve()`: a fluted shell    | scallop 9 m, clam 4.6 m;     |
|      | fan or round clam bowl; in   | outside glow .16, inside     |
|      | the Deep lit by `glow`, as   | .12, pearl .8                |
|      | baked AO turns cream teal    |                              |
| 5.9  | `crown-obelisk`: rune cut as | recess .12 m, glow .9, on    |
|      | a recess with a lit floor    | two faces; arris lengths     |
|      |                              | 1.6 m; 1144 / 247 tris       |
| 5.9  | `gull-rig` over the code     | cloths 8 x 5 (4 x 2 phone),  |
|      | hull, built to `ship.ts`'s   | belly 1.25 m; shrouds r .045 |
|      | stations; bare poles in code | m; 3272 / 860 tris           |

Lane KF2 (Claude Opus 5.5), 2026-12-08, the Blender kit after lane KF
(`tools/blender/sets/lanternroot.py`). §5.9, §4.10 and §11.9 read
whole. Geometry and its bake only (§11.9 rule 2).

| §    | API                          | Starting values              |
|------|------------------------------|------------------------------|
| 5.9  | `cap()`: the gills a belly   | rim 4.68 m up (was 4.37), to |
|      | from the rim to the wall's   | the wall at 2.86 m; 40       |
|      | head, over the door's arch   | pleats (16 phone), groove    |
|      |                              | .14 of a pleat               |
| 5.9  | brim lobes hang between the  | +-.34 m (4 lobes, 3 and 7    |
|      | doors, curl up over them;    | waves on top); lean .06;     |
|      | the cap leans                | curl to the 12th power of r  |
| 4.10 | pleats lit as paint: crown,  | glow .45, .2, .04; walls     |
|      | flank, groove                | `daub_pale`, flowers .3      |
| 11.9 | board and blind scores in    | 5.0 to 5.4 and 5.3; desk     |
|      | `docs/look/kit/r3/`          | 1.40M to 1.43M; phone 5970   |
| 5.9  | `capHut()` yaw: the front    | toward (-55, 131); lip .02 R |
|      | left and right cottages turn | thick, an 11th wave .025 R;  |
|      | a door to the lens; thin lip | flowers 1.3x, tubs .85 m     |
| 11.9 | `lanternroot-doors.jpg`      | 5.1 to 5.4, 5.2 to 5.5       |
| 5.9  | `bonefields()`: the spine    | spine (.39, -.92) through    |
|      | down the bowl toward the     | (75, 60); ribs w 6.4 to 9.8  |
|      | lens, ribs narrowing to the  | toward the head; skull at    |
|      | skull, which faces the lens  | t -37, yawed to (121.5, 5.7) |
| 11.9 | `bonefields.jpg`             | 4.1 to 5.2, 4.2 to 5.4       |
| 5.9  | `handcart` (port.py) for the | bed 1.3 x 2.4 m at .78; r .6 |
|      | slip hull; `tile_slope` one  | wheels; 2564 / 984 tris;     |
|      | tone per column; dark ridge  | butt lift .045 (was .075)    |
| 5.9  | camp: navy tents, pale hem;  | hut sag .13 (.07), awning    |
|      | cloth sags; flames under a   | .22 (.12); 6 tongues, glow   |
|      | bigger pot                   | .7; pot r .35 (.275)         |
| 11.9 | `port-barnacle.jpg`,         | +.1, +.1 and +.2, +.1; the   |
|      | `castaway-camp.jpg`          | lead's small-item gate       |
| 5.9  | `pearl-clam` turned so the   | `YAW` -.6; lower valve 92 deg|
|      | hinge sits at a diagonal;    | (99), dome .28 (.2); pearl r |
|      | nacre lip on every valve     | .8 at .78; lip r .03-.035 L  |
| 11.9 | `shell-dunes.jpg`            | 5.1 to 5.3, 5.0 to 5.2       |
| 5.9  | Throne pillars: `tstonecol`  | 1.3 turns (2.7); line .28 x  |
|      | slate, two thin strands with | .14 (.46 x .17); cup to 2.85 |
|      | scrolls; cup and claws seat  | claws to 3.5 over the neck;  |
|      | the crown; blades apart      | blades r .4 at .66 (.5, .6)  |
| 11.9 | `throne-of-tides.jpg`        | 5.1 to 5.3, 5.3 to 5.5       |
| 5.9  | `deep-skull` cut in planes,  | collapse .09 then planar 14  |
|      | both horns whole and curving | deg (.2); glow .32; 7733 to  |
|      | up, dark nose and sockets    | 4671 tris (phone 3128, 1734) |
| 11.9 | `bonefields-skull.jpg`       | 5.0 to 5.2, 5.0 to 5.1       |
| 5.9  | `gull-hull`: `mg_plank()`    | 11 strakes a side (6 phone), |
|      | strakes through the Gull's   | lap .035 m; wale at .42 of   |
|      | stations; `skin: false` in   | the girth; 6368 / 1940 tris  |
|      | `ship()` drops the code skin |                              |

Lane K2 (Claude Fable 5.2), 2026-12-07, the Dry Deep's set pieces
and the rock library (`tools/blender/sets/deep.py`, `rocks.py`,
`lib/stone.py`, `src/render/sitesDeep.ts`). §4.3, §5.4-5.7, §5.9 and
§11.9 read whole. The grade, lights and fog are not this lane's
(§11.9 rule 2): geometry and its bake only.

| §    | API                          | Starting values              |
|------|------------------------------|------------------------------|
| 4.3  | `kitGeometry(name)` into the | near-white stone times the   |
|      | scatter's instanced rocks    | instance tint; <= 120 tris   |
|      |                              | desktop, 60 phone; tile 6    |
| 5.4  | `stone.bedded()`: one body   | beds at .45-.5 of height,    |
|      | cut into dipping beds        | dip up to .09, gap .03-.04   |
| 5.5  | none: ledges stay in         | kit rock is laid on the      |
|      | `terrainMesh.ts` (lane V)    | land, never cut into it      |
| 5.6  | `crag()`: runs of jointed    | 1-2 joints a bed, blocks     |
|      | blocks, merged into a site   | drift .02-.04 off true       |
| 5.7  | bmesh hulls, exact boolean   | chamfer .03-.13 m, sharp     |
|      | chips and cracks, weighted   | over 52 deg, chips to .24 m; |
|      | normals (`lib/bake.py`)      | phone drops small chamfers   |
| 5.9  | `Site.piece()`; corner bake; | atlas cell 512 desktop, 256  |
|      | `P.atlas` for hero pieces    | phone; 7 cells in `deep`;    |
|      | (`KIT_ATLAS_MAT`, no draw)   | AO floor .42, edge .26       |
| 11.9 | `tools/media/shoot.mjs`      | views d and p of the golden  |
|      | beside `docs/look/targets/`  | frame, judged whole          |

Lane K5 (Claude Opus 5.5), 2026-12-08, the rock after lanes K3 and
K4: the Dry Deep's walls (`src/render/terrainMesh.ts`). §5.6, §5.7,
§5.13 and §11.9 read whole. Material and form only (§11.9 rule 2).
Kit rock stood in the Shell Dunes' cleft and the Glasswater ravine
(K4's runs, and flush plates) scored lower in three blind runs: the
cleft read as filled (§5.6 trap). The walls are painted instead.

| §    | API                          | Starting values              |
|------|------------------------------|------------------------------|
| 5.13 | `lowerRock()`: the Deep's    | `dRock` 0x8a90cc, `dRock2`   |
|      | wall stone, a mid slate (was | 0x666cac; the Trench keeps   |
|      | a near-black indigo)         | the old dark as `dTrench`    |
| 5.13 | `deepFacet()`: a tone per    | lit 1.35, side .78, away     |
|      | fracture plane, split by the | .45; planes 9 x 4.5 m, tone  |
|      | way the wall looks           | .78 to 1.18                  |
| 11.9 | `rock/r3/deep-walls.jpg`     | dunes 4.8 to 5.0, falls 5.1  |
|      |                              | to 5.4; an earlier run 5.3   |
|      |                              | to 5.6, 5.8 to 6.2           |
| 5.9  | the Bonefields' near bank    | treads 7.5 m deep, risers    |
|      | cut into treads that step up | 2.2 m over 5.6 m; on bearings|
|      | from the floor toward the    | .3 to .7 of the lens side,   |
|      | lens (`lowerRaw`)            | r 24 to 96 m; shell_37 moved |
|      |                              | to the level shelf (54, 23)  |
| 11.9 | `rock/r3/bonefields.jpg`     | 4.2 to 5.1 in both runs; the |
|      |                              | lens bearing held as it was  |
| 5.6  | the islands' stone breaks in | lattice sheared on all axes, |
|      | oblique fracture planes, lit | cells some 3 m, split on the |
|      | or shaded hard (the ground   | diagonal; tone .62 or 1.18   |
|      | paint, `GROUND_PAINT`)       | by tilt 1.3 against the face |
| 5.7  | under a brow, the stone just | a band of the stone share .5 |
|      | below the turf is shaded     | to .9, x .55, where the turf |
|      | (the turf hangs over it)     | lies above (screen slopes)   |
| 5.6  | the bank behind Castaway     | stone from 38 deg, 0xd48a76  |
|      | Camp: all stone under its    | at .6; no scarp plates (K3's |
|      | brow, a rosy terracotta      | `plain` disc, r 15)          |
| 11.9 | `rock/r3/camp-bank.jpg`      | camp 4.8 to 5.3, 4.7 to 5.1; |
|      |                              | driftwood, lighthouse, port  |
|      |                              | +.1 to +.3; none fell        |

Lane I (Claude Fable 5.2), 2026-12-07, the final image
(`src/render/ink.ts`, its hunk in `post.ts`). §10 and §11.9 read
whole. The grade, exposure, toe and fog are not this lane's to move
(§11.9 rule 2): the line and the chain's last passes only.

| §     | API                         | Starting values              |
|-------|-----------------------------|------------------------------|
| 10.12 | `DepthTexture` on the scene | 5 depth reads (desktop 9) in |
|       | target; second difference   | the final pass, no draw, no  |
|       | of w = near/z, nearer side  | normals. Outline: far side   |
|       | only; ink after the grade,  | .03-.09 of the depth behind. |
|       | before the vignette         | Inner line: .012-.03, or a   |
|       |                             | fold .003-.008 where the     |
|       |                             | slope turns over half        |
| 10.12 | width by depth, in pixels   | 3 at 4 m to 2 past 30 m; the |
|       | of a canvas 900 high; ink   | inner line half that on the  |
|       | near black, tinted by the   | desktop; min(.02 .012 .018 + |
|       | colour beneath              | .07c, .3c); outline at .96,  |
|       |                             | inner at .5; pressure +-.12  |
| 10.12 | fade by distance and haze   | 110-340 m (the Deep 70-200), |
|       |                             | x exp(-2.5 dens z^2/(z+160)) |
| 10.12 | the veil is scene alpha:    | 0 = emitter (the bloom mark),|
|       | `veilBlend()` makes blended | 1 = line, over 1 = veiled;   |
|       | draws add their coverage    | water, falls, smoke by their |
|       | (alpha factors ONE, ONE);   | own opacity; an additive     |
|       | additive draws blend alpha  | draw lifts a glow mark and   |
|       | with MAX                    | leaves a veil as it is       |
| 10.12 | `inkOwnLine(reach)` for a   | alpha 2 inside the hull's    |
|       | body with its own ink hull; | reach (16 m), world line     |
|       | `SCREEN_DOOR_VEIL` for the  | from .75 to 1.1 of it; door  |
|       | dots a door cut leaves      | dots veiled from cut .002    |
| 10.1  | FXAA after the line, on the | both tiers once a line is in |
|       | encoded frame (`finish.ts`  | the frame (the desktop keeps |
|       | `EDGES`)                    | MSAA 4 as well): 1 draw      |
| 10.5  | as built by lane V: checked | knee 1.15-1.65, .27, 3 mips; |
|       | only emitters pass the mark | halos the same with the veil |
| 10.6  | hash on `gl_FragCoord` and  | +-.75 of an 8-bit step, on   |
|       | time, after encoding, in    | the frame before it is first |
|       | the final pass              | 8 bits (before FXAA); no     |
|       |                             | grain: the look is clean cel |
| 10.7  | CAS in the final pass, on   | tried at .35 to .75: no      |
|       | scene colour before bloom   | visible gain on flat cel     |
|       |                             | colour, 4 reads; left out    |
| 10.4  | none: exposure is a         | not moved (§11.9 rule 2)     |
|       | constant per key (`fx`)     |                              |
| 11.9  | frames beside the targets   | `docs/look/ink/`: off, on,   |
|       | in `docs/look/targets`; the | both tiers; no light number  |
|       | gap is line and form        | set from a target            |

Lane V (Claude Fable 5.2), 2026-12-07. The room stays on WebGL with
hand-written shaders (§1.8b): every term is GLSL spliced from
`src/render/look.ts`, empty under `?look=old`.

| §     | API                         | Starting values              |
|-------|-----------------------------|------------------------------|
| 1.8b  | `look.ts` splices, own Pass | `?look=old` compiles as was  |
| 10.5  | own mips; mark = 1 - alpha  | knee 1.15-1.65, 0.27, max 4  |
| 10.1  | FXAA pass in display tones  | phone only (MSAA 0), 1 draw  |
| 10.3  | toe after sRGB encode       | day .62 .66 .69 at .045;     |
|       |                             | night .30 .55 1.0 at .10;    |
|       |                             | deep .42 .60 1.0 at .09      |
| 2.8   | CPU bake, one `DataTexture` | 512 sq over 560 m per layer, |
|       | (surface, deep halves) RGBA8| v/(1+.25v); reach 12/15/40 m |
|       |                             | win 1-(d/r)^4, facing .4-1   |
| 4.10  | emitters: albedo over 1     | lantern 3.0 2.05 1.05 (3:2:1)|
| 2.4   | one `InstancedMesh` of discs| multiply 0.62 sky, 0.8 deep; |
|       | (no GTAO: WebGL, own GLSL)  | r = half*1.3+.2 in .42-1.8;  |
|       |                             | core 1-smoothstep(.04,.5,r)  |

Session 2, the cel core and after (the look is anime cel now):

| §     | API                         | Starting values              |
|-------|-----------------------------|------------------------------|
| 4.1   | `Builder.build` creased     | crease 66 deg, area weights; |
|       | normals; terrain `normal`   | near colours blend at the    |
|       | attribute (Int8) from grid  | corner; steep facets keep    |
|       |                             | their plane (`facet` opt)    |
| 10.13 | cel ramp splice, `toon.ts`  | one step at N.L .03, edge    |
|       | (`CEL_RAMP`, `CEL_SUM`)     | fwidth*1.5 in .018-.1; lit   |
|       |                             | .8-1; shade albedo^1.18      |
| 2.10  | `wrap` option on a material | step at N.L -0.3 for leaves  |
| 2.9   | day palette in `sky.ts`     | sun f6ecc4 x.86; sky fill    |
|       |                             | b4aaff x.5; bounce x.34      |
| 4.2   | ground paint splice: blocks | cells .37 .55 .37 per m,     |
|       | and beds, rock by weight    | noise bend 1.3; tones .76    |
|       | (`aRock`) cut by noise      | +.2 +.1; joints -20%         |
| 10.3  | grade, once                 | saturation 1.17, pivot 1.08  |
| 3.1   | dome `ShaderMaterial`: the  | band wander .14, wash +-5%,  |
|       | gradient under two washes   | pale blooms 14%; stars only  |
|       | of the shared noise         | past night .3, above el .1   |
| 3.2   | `hazeAmount()` in look.ts,  | d*d/(d+160); scale height    |
|       | read by solids, clouds, far | 140 m along the ray; cap .9; |
|       | isles; colour from the sky  | colour horizon 70% + mid 30% |
| 3.4   | `clouds.ts`: lobes on a     | 5-7 lobes, 2-3 on each       |
|       | level base, baked into 6    | shoulder, 1-2 on those; lit  |
|       | bearing meshes (1 draw each)| by heap normal 50% + height  |
|       |                             | .5; steps at .40 and .62     |
| 3.3   | wind streaks: 22 ribbons,   | 12-26 deg long, .5-1 deg     |
|       | heading integrated, a curl  | wide, wavy; alpha .7; never  |
|       | at the end; 1 blended draw  | straight (searchlight trap)  |
| 6.6   | sea `ShaderMaterial`: one   | slope .85 + ripple .22; sky  |
|       | smooth normal (the swell's  | mirror x.4; swell tones at   |
|       | gradient), no facets; depth | -.16 and +.2 of the summed   |
|       | bands and wave maths kept   | height, cut with fwidth      |
| 6.6   | glitter: round glints in    | cell = dist/5 m (octaves),   |
|       | cells that grow with range; | radius .05-.12 cell; road    |
|       | a low sun's road of dashes  | 6-10 deg wide, sun el < .5   |
| 6.6   | net of light: `caustic()`   | cut .34-.5 on water to 9 m   |
|       | cut to lines, on the water  | deep and 190 m off; bed cut  |
|       | and on the bed under it     | .5-.68 x.7 + soft x.3        |
| 6.6   | shafts: 18 cards on a 64 m  | 4-10 m wide, 8-17 m long,    |
|       | world lattice, facing the   | x.34 additive; shown only    |
|       | lens; 1 draw, sea only      | under the open sea by day    |
| 6.7   | crests: each wave train's   | trains 37, 21 (61 in storm); |
|       | own crest line, where the   | core .014, lace to .1 of the |
|       | summed sea stands high      | wavelength; gate .3 to .6    |
| 6.7   | shore: scalloped band on    | edge .26-.68 m deep, lace to |
|       | the bed depth, lace behind, | +.5 m, wash at 0.5-2.6 m;    |
|       | one wash line; wake in lace | holes from the shared noise  |
| 6.3   | `veg.ts` crowns: lobes of   | 3-5 big lobes .58-.78 R,     |
|       | icosphere (detail 1) round  | squash .74, 4-7 small on     |
|       | a heart; normals lean to    | top; lean .45 big, .3 small; |
|       | the crown's outward         | three greens up the crown    |
| 6.3   | fronds (palm, fern): one    | palm 13 fronds, 11-14 pairs; |
|       | triangle a leaflet, feet    | leaflet .27 L; one normal a  |
|       | overlapped under the rib    | side, sky .8 + outward .5    |
| 6.3   | bushes: mound of lobes,     | 4-5 lobes, 9 leaves, blooms  |
|       | leaves out of it, blooms in | in 4 clumps of 2-4, 5 petals |
|       | clumps; sown in drifts      | .10-.145 m; `cluster` 9 m    |
| 6.1   | tufts: 3 kinds, 8-10 bent   | tall .36/.5/.66 m, instance  |
|       | blades of 3 triangles, sky  | height s^.7; foot 4aa03e,    |
|       | normals; sown in patches    | tip f4ffa6; `patch` 5-6.5 m  |
| 6.1   | turf painted in the ground  | strokes 3.6:1, lit +16% and  |
|       | shader: combed strokes of   | shade -13%, gone by 120 m    |
|       | lit blade and shade         |                              |
| 6.4   | `windGlsl()` in look.ts:    | m per m of height squared:   |
|       | world height squared, one   | leaf .002, bush .03, blade   |
|       | world direction, gust +     | .16; gust 1.3 and 2.9 rad/s, |
|       | flutter                     | flutter 7 rad/s x.12         |
| 6.4   | `uTread[6]`: blades lie at  | to 22% height inside r:      |
|       | the lens, the hero and foes | hero 1.5 m, foe radius + 1.3 |
|       | within 26 m (actors.ts)     | m; lens .9 to 3.4 m          |
| 9.4   | `duck`: a bush or fern on   | corridor .35 + .45 s to .8 + |
|       | the lens-to-hero line drops | .7 s (s the plant's scale);  |
|       | whole into its root         | trees keep lane C's door     |
| 6.5   | leaf materials: wrap, and   | wrap -.25 leaves, -.6        |
|       | the light step broken into  | blades; dab +-.45 of N.L at  |
|       | dabs by the shared noise    | .37/m; rim .3 and .2         |
| 6.7   | `columnMat()` cel: tongues  | lanes cols/7 x 8 round; a    |
|       | of the shared noise drawn   | cell 22 rows long; cut .40   |
|       | out along the fall; whole   | at the source to .57 at the  |
|       | at the source, torn after,  | end, white +.075; foot from  |
|       | a foot of spray (falls)     | .9; three flat values        |
| 3.7   | rain (cols over 200): a     | two widths (x.5 and x.19 of  |
|       | slanted veil, never cut     | the lanes), slant .5, alpha  |
|       | hard                        | .12 + veil, thinner low down |
| 6.7   | waterspout: body in three   | 6 ribbons: pitch 1.8-4.3     |
|       | values by facing; ribbons   | turns, width .026-.12 turn,  |
|       | of unequal pitch, width and | speed .3-.75; near side only |
|       | speed, pointed as they die  | (both sides make chevrons)   |
| 6.7   | Maelstrom: bowl one         | 02..46 blue to 10..80 teal   |
|       | gradient by radius; arms    | by maelK^2.6; 3 arms, pitch  |
|       | `armStroke()` on a spiral   | 5 ln r, body .1, lace to .23 |
| 3.6   | storm palette: bands of one | zenith 0c1a5a, mid 1b3c92,   |
|       | deep blue; air the horizon  | horizon 3d6cc0; haze x1.9    |
|       | colour, a little thicker    | (was x3.4, slate)            |
| 3.7   | night palette: the moon a   | moon 9cbaff x.56, fill       |
|       | cool key that casts, over a | 3048c4 x.46, bounce x.28;    |
|       | deep blue fill; clouds lit  | cloud lit 9cb6f6, shade      |
|       |                             | 22347e; sea x.65 not x.44    |
| 3.6   | stars in the dome, behind   | 12% of cells, points .4-1.2  |
|       | the cumulus: points, one in | mrad, bright .1-2.4 mrad;    |
|       | six bright                  | down to el .02 at full night |
| 2.6c  | `markFigure()` + uCharLift: | (1, .8, .58) x.9 x max(night |
|       | figures take a warm fill as | x.4, deep x.3), x(.6 + .4    |
|       | the sky dims                | n.y); hero, NPCs, foes       |
| 2.6   | Deep rig + `DEEP_AIR`,      | fog 1f88ae, x(.8,.42,1.12)   |
|       | `DEEP_SIDE`: teal air above | below the eye (-45..12 m);   |
|       | the eye, violet below; wall | side fill violet (.3,.16,.5) |
|       | fill teal one side, violet  | to teal (.1,.4,.48); bounce  |
|       | the other                   | 6a3ab0 x.55; dome falls dark |
| 6.6   | ceiling underside drawn:    | broad net x.026 cut .3-.52,  |
|       | two nets over slow patches; | fine one gone by 150 m; 18   |
|       | shaft cards hung from it    | cards, lattice 384 m, 76-160 |
|       | (planet, far isles hidden)  | m long; floor net cut .5-.68 |
| 2.8   | Deep lamp pools pushed;     | pool x1.7 under the ceiling; |
|       | Lanternroot ground slate,   | ground 6468a8 / 565a9c; post |
|       | plaza posts warm            | lamps ffc070, ff9a5a, ffd67a |
| 4.1   | `capHut` cap: an 18 x 8     | lip cream 25% cap; 22% dark  |
|       | dome with a rolled lip,     | above it, +25% white at the  |
|       | gradient, 7 button spots,   | crown; spots r .13-.25 r;    |
|       | striped gills (no draws)    | Throne columns c4c6e2        |
| 5.13  | `ledges()` in the terrain   | shelf to 1.8 m out, lip .25- |
|       | chunks: a shelf where a 3.3 | 1 m, cut back under; faces   |
|       | m bed crosses a steep face, | over 45 deg, above the tide  |
|       | closed ends, casts shadow   | and in the Deep (not Throne) |
| 5.13  | `leanL`: the Deep's spires  | spire = floor minus its 20 m |
|       | lean, drawn only (height    | opening; over 6 m above its  |
|       | grid untouched)             | foot x.24 sideways, max 7 m  |
| 5.13  | `rootClip()`: island roots  | cut where the bed crosses    |
|       | end on the shore line, not  | the ceiling, edge at ceiling |
|       | on a stair of cells         | height (critic r1 F5, r3 F1) |
| 2.8   | Deep lamp pool is drawn: a  | x.75 outside, x1.6 inside    |
|       | lit disc with an edge       | irradiance .3-.36            |
| 6.7   | spout ribbons thin and      | widths x.7; (.6, .78, .97),  |
|       | storm-lit (critic r3 F3)    | skirt (.84, .92, 1)          |
| 4.2   | Port Barnacle: paving and   | pave d2c0a8 / c4ae98, cliff  |
|       | cliff are two stones; banks | d8a274 / c48c62; turf where  |
|       | and benches are turf        | normal.y < .9-.975           |
| 6.1   | turf palette off the neon   | grass 94c652 / 66b250 / dry  |
|       | lime, with a warm and a     | c0cc5e; warm b6cc58, deep    |
|       | deep green in patches       | 4a9a52 by 9 m fbm, up to 60% |
| 6.11  | far carpet painted in       | in from 50-90 m: clumps at   |
|       | `GROUND_PAINT` where tufts  | x.031, flower specks in 1.6  |
|       | are culled: clumps, flower  | m cells (28%, in drifts),    |
|       | specks in drifts            | gone by 420 m                |
| 6.3   | wildflowers bigger and more | bloom r .13-.19, stem .28-   |
|       | of them, in clumps          | .56; density 34 and 52       |
| 9.3   | boss pulls: one ground disc | `BossMoves` (fx/bossMoves):  |
|       | of strokes running in to    | strokes .3-1.8 m wide, 22%   |
|       | the boss; rim shows only    | in the windup; haul chain 44 |
|       | once the telegraph has gone | links .4 m apart, one draw   |
| 9.3   | lobs, grapeshot, muster,    | particles from their cause:  |
|       | nova, rout: cel shapes on   | shell chips, fuse sparks at  |
|       | the boss or the ground      | the guns, rings off the arm  |
| 2.8   | every glowing plant of the  | `Scatter.lights` baked with  |
|       | Deep is a lamp in the map   | the sites: pool r 2-5.5 m    |
| 2.8   | a value drop between pools  | x .62 where the map's peak   |
|       | in the Deep (not figures)   | is under .06, full by .34    |
| 2.8   | a fall's basin lights its   | r 20 to 9; pavilion lamp     |
|       | rim; the pavilion a warm    | ffb45a r 12 at 3 m; dais     |
|       | lamp; the dais is brightest | e6f6ff r 24, ring r 16 to 11 |
| 6.6   | Deep floor: a net of light  | `DEEP_CAUSTIC`: moving cell  |
|       | as material on all that     | noise 2.5 m, line .028 cell, |
|       | faces up; gives way where   | gone by 230 m; x(1 - .88     |
|       | lamps flood                 | lamp flood); no draw         |
| 6.6   | ceiling: bands, a net whose | bands x.026; net x.057 from  |
|       | cell doubles with distance, | 120 m, halving per doubling; |
|       | a fine net; folds shaded    | fine x.11; fold .8 to 1.22   |
| 6.6   | the vault past the ceiling  | `vaultNet` on the dome, same |
|       | mesh carries the same net   | plane, cells; from el .012   |
| 3.7   | shaft cards wide, soft in   | x.44, near fade 7-14 cells,  |
|       | the Deep, gone seen end-on; | end-on fade .55-.85; dome    |
|       | beams on the dome           | rays .3 from el -.16 to .7   |
| 6.7   | falls: scalloped foam band; | 4k files of crests, 5.5 a    |
|       | splash ring and mist skirt  | unit; ring .7-2.45 r, skirt  |
|       | in the sheet's own geometry | 4.2 r tall, face-on only     |
| 2.8   | plant pools smaller; a pool | `PLANT_POOL` .7; albedo 60%  |
|       | keeps its hue on blue rock; | to grey where blue; candles  |
|       | candles under the ribs      | ffb45a r 9.5                 |
| 5.13  | a measure under the vault:  | `rootPerch` in the beacons   |
|       | a root bough, two hung cap  | site mesh (no draw), near    |
|       | huts, lanterns              | (-28, -100, -9)              |
| 6.6   | the net is a baked caustic: | `causticTex` 256 px, 768 sq  |
|       | rays bent by 12 tiling      | rays, bend .018; `lightNet`  |
|       | swells, read twice          | tile 4.4 m and x.57 turned   |
| 6.6   | Deep net: fine, knots where | up from ny .74 to .86; x0 in |
|       | nets cross, strength waves; | cast shade (floor x.78 too); |
|       | flat ground only, not roofs | off tiles 8-10, 12-15        |
| 6.6   | sea bed: same net for the   | `SEA_NET` tile 8.5 m, in     |
|       | banded one                  | place of caustic() x.42      |
| 6.6   | ceiling recedes; 15 m folds | net x.17, fine x.41 to 170 m |
|       | thinner and fainter far off | contrast x.36 by 480 m       |
| 2.1   | Deep light at a slant so    | sun dir (-.5, 1, -.34), was  |
|       | pillars cast across a floor | (.18, 1, .12); box 46 to 34  |
| 6.7   | a column is thin at its     | face 0-.62, far wall x.45,   |
|       | sides; a fall ends in mist; | base fade last 3.5%; ring on |
|       | no ring on a slope          | level ground only (.45 m)    |
| 5.2   | sand dries without a step;  | +.4 from h .2 to 1.1; wreck  |
|       | Wrecker's flat is sand      | slate .55 to .12             |
| 6.6   | Deep net by slope, shade,   | up ny .84 to .95, x ndl .62  |
|       | patch and place; quiet      | to .84; patches .1 to 1.45;  |
|       | under the lens              | x.5 inside 10 m, x1 by 45 m  |
| 6.6   | net strength by place       | Throne 1, Glasswater .36,    |
|       | (`NET_PLACE`)               | Shell Dunes 0, elsewhere .6  |
| 5.13  | hanging roots are wound of  | `DEEP_UNDER`: two sine sets  |
|       | strands in three values;    | .8 and .62 per m of height;  |
|       | roots marked in `aRock`     | crevice x.4, crown +.6, +.42 |
| 6.7   | falls and risers braided:   | 4 lenses round a fall, 3 a   |
|       | crossing streams, lenses in | riser; 3.2 r tall; sides     |
|       | 3 values; ragged sides      | ragged by +-.25; no core     |
| 5.9   | perch decks carry the door  | deck 1.5 r, was 1.05 r       |
|       | steps                       |                              |
| 5.13  | Port Barnacle stands on cut | `STEEP_PORT` .75: stone from |
|       | stone: its banks are rock   | ny .75 to .85 (else .6 to    |
|       | faces, turf on level tops   | .7); shelves to ny .81 there |
| 5.2   | Port cliff stone is tan     | `cliffWarm` dcb48e, c89c78   |
|       |                             | (was d8a274, c48c62)         |
| 2.8   | camp: a lantern by the flag | post at (-69.9, 111.3); hung |
|       | under the awning, on the    | at (-71.4, 100.1), (-65.1,   |
|       | board, each with its pool   | 104); reach 7 m              |
| 4.10  | Lanternroot pendants are    | octa .46 k, 1.6 tall, glow   |
|       | cut jewels in six hues      | .95 (was .34, 1.35, 1.3)     |
| 4.10  | bulbs strung round the      | every 1.5 m, octa .19 (was   |
|       | whole ring of houses        | 5 a string, .12); to 24 m    |
| 6.6   | no net on Lanternroot hill  | x0 inside r 34, back by 51 m |
| 3.2   | far isles keep a body: blue | `FAR_BODY` (`far: true`):    |
|       | not ghost; dark top, misty  | .72 to luma x (.52, .8, 1.2) |
|       | foot; dusk violet at gold   | haze cap .3 peak, .72 foot   |
| 3.4   | a cloud's day shade is cool | `DAY.cloudShade` a4c0e8      |
|       | blue-grey, not lavender     | (was 9fb4ee)                 |
| 5.13  | Driftwood's stone starts at | `STEEP_DRIFT` ny .56 to .64  |
|       | 50 degrees: turf shoulders  | (was .6 to .7)               |
| 5.13  | no terrain shelf where lane | `K3_ISLE`: driftwood, port,  |
|       | K3's cliff modules stand    | lighthouse, faces ny < .64   |
| 10.1  | no black specks under MSAA: | `CEL_SUM`: pow(max(albedo,   |
|       | a colour run past its edge  | 0), 1.18); isolated dark px  |
|       | is clamped before pow()     | 87 to 6 at Port (desktop)    |
| 6.6   | the Deep's ceiling is long  | water.ts: one net 20 x 40 m  |
|       | folds: a pool, two tones, a | (was 15 m + a fine one), 3   |
|       | thin white seam; pleats     | tones by fold depth; sky.ts  |
| 6.6   | roots: coiled blue strands  | `DEEP_UNDER`: 2 layers, warp |
|       | lying over darker ones      | 14 rad, crown/body/crevice   |
| 6.6   | ceiling seams are thin and  | water.ts `gat`: white core   |
|       | pale; white gathers in a    | and glow only in patches     |
|       | few patches (critic r7)     | (noise 0.0047, .54 to .72)   |
| 6.7   | a riser tapers, has ragged  | worldFx.ts: top r 0.55, side |
|       | soft sides, thins as it     | fade .08-.95, -80% by the    |
|       | climbs, clears near the eye | top, clear under 2-16 m      |
| 5.13  | Emberpeak's molten seam: a  | traversalFx.ts `SEAM_MAT`:   |
|       | crusted channel, branching  | one ribbon mesh on the rock  |
|       | cracks, a glow; 1 draw      | behind the 4 vents, unlit    |
| 4.3   | the wet margin's edge is a  | `groundHSmooth`: cubic read  |
|       | curve, not the grid's       | of the height texture, 4     |
|       | polygon (Halo Atoll)        | taps within 3 m of the sea   |
| 6.6   | the Deep's floor is lit in  | `DEEP_CAUSTIC`: a broad net, |
|       | broad soft cells; the fine  | 12.5 m a tile, carries the   |
|       | net is a sparkle in them    | light; fine x .14 to .44     |
| 6.7   | a fall strikes in a crown   | `fallGeometry`: strip uv.y   |
|       | of white tongues; no draw   | 6-7, r 1.0-1.75, 2.6 r high  |
| 6.6   | ceiling: a second net of    | water.ts `nX`: the baked net |
|       | ripples crosses the folds,  | at 150 x 64 m, turned across |
|       | pinching to knots of white  | the run; line .4-.58, knot   |
|       |                             | .82-.97 (lane V3)            |
| 6.6   | lanterns hang on chains     | `rootPerch`: 14 on the lip,  |
|       | from the root over the lens | drops 7 to 25 m, 1.7-2.3 k   |
| 4.10  | Lanternroot pendants in     | cage of 4 + 4 ribs, finial;  |
|       | dark cages; knee-high lamp  | 9 posts at r 15.2, 14 out to |
|       | posts round the plaza       | 28 m where level (lane V)    |
| 6.6   | no hanging root strands     | dropped: read as straight    |
|       |                             | spikes (score r3, -0.3)      |
| 11.9  | pairs in `docs/look/v3/c1`  | ceiling d +.3, p +.2; root   |
|       |                             | +.1/+.2; dunes +.1           |
| 6.7   | waterspout seen through:    | setpieceFx.ts: alpha .92 to  |
|       | thin where it faces the     | .42 by facing, silhouette    |
|       | lens, lit edge at its side  | .3-.06 lit .66, .84, 1       |
| 6.7   | spray crown at the foot,    | crown .13 high, r .45+8.5y;  |
|       | torn into fine jets         | jets: noise x13 (lane V3)    |
| 11.9  | pairs in `docs/look/v3/c4`  | storm d 5.0 to 5.3, p 5.0    |
|       |                             | to 5.3                       |
| 5.13  | sea-bed banks are sand: no  | terrainMesh.ts: stone weight |
|       | stone paint between -6.5 m  | x0 from -3.4 to -22 m (back  |
|       | and the Trench's walls      | by -30 m); a defect fix,     |
|       |                             | critic r7 (paint-test-d)     |
| 11.9  | pairs in `docs/look/v3/c2`  | coral d 5.0 tie; p 4.5 to    |
|       |                             | 4.7                          |
| 6.7   | a fall's lenses are tall    | worldFx.ts: 4 lenses round,  |
|       | sheets in its own blue, lit | .95 per len (was 1.56); 86%  |
|       | at the rim and the middle;  | of strands kept (was 70%);   |
|       | more strands, whiter        | sheet .56 (.44) (lane V3)    |
| 11.9  | pairs in `docs/look/v3/c5`  | falls d +.2 in 5 runs, p +.1 |
|       |                             | to +.3; small-item rule      |

Lane A (Claude Fable 5.2), 2026-12-07, characters (`src/render/models`):

| §     | API                         | Starting values              |
|-------|-----------------------------|------------------------------|
| 7.1   | `faceAtlas()` canvas, 4x6   | 512 wide (phone 256); lids,  |
|       | cells, one per look; drawn  | whites, iris, mouths; one    |
|       | by `charMaterial` layers    | program for every character  |
| 7.2   | `Sculpt` lofts, balls, tubes| head 22x14, limbs 10 round;  |
|       | with welded normals         | phone detail x0.58           |
| 7.3   | two bones a vertex, blended | elbow, knee +-4 cm; waist    |
|       | by height in the rest pose  | 12 cm; skirts hips + a leg   |
| 7.4   | `FaceLook` iris, `eyeScale` | scale .84-1.1 by build       |
| 7.5   | `aChar` xy = face plane in  | eyes at x .37, y -.13, r .3; |
|       | head radii, z = mask        | mouth y -.6, r .25           |
| 7.6   | iris its own layer, not     | gaze shift to .085 cell;     |
|       | mirrored; glow adds over 1  | glow +.45 of the iris        |
| 7.8   | lid, white, mouth cells in  | blink half, shut .07 s, half;|
|       | `uFaceSt`; `setExpression`  | talk a shape every 1/9 s     |
| 7.10  | fixed `boundingSphere` on   | r 2.7 m at .95 m; far body   |
|       | near, far and hull meshes   | past 25 m, ink line to 16 m  |
| 8.1   | head turn then iris shift,  | head 72% to .7 rad, eyes the |
|       | lens read in onBeforeRender | rest; within 11 m, not hero  |
| 10.13 | inverted hull, `BackSide`   | 7.2 mm along the rest normal;|
|       | basic material, own lighter | ink = vertex colour x .16    |
|       | geometry                    | .11 .13; none on the nose    |
| (new) | hair shine band, spliced    | ring at .5 head radii, rides |
|       | after normal_fragment_maps  | .22 with the view normal     |
| 7.1   | atlas now 4x8 cells: brow   | brow rest = lid top x1.3 +   |
|       | its own cell, `uFaceBrow`   | .42; lift to .24, tilt +-.34 |
|       | (rest, lift, tilt); a grin  | rad; eyes x .4, y -.15, r    |
|       | cell with teeth             | .37; mouth r .3              |
| 7.9   | face light: `vFaceN` after  | normal 84% to (0, .28, .96); |
| 2.10  | skinnormal_vertex, fed to   | N.L +.34, slope x.09 within  |
|       | the ramp by `TOON_DAB`      | .1 of the step; cast shadow  |
|       |                             | on the face at 38%           |
| (new) | `costumeAtlas()` canvas,    | 512 (phone 256), 2x2 tiles:  |
|       | one per look, laid by       | print, band, weave, emblem;  |
|       | `aTex` (uv, tile) with      | print .16 m a repeat; band   |
|       | `textureGrad`               | 10 cm at a hem, 4 cm a cuff  |
| 8.2   | `plantLegs()`: two-bone IK  | step = reach at a hip drop   |
|       | (law of cosines) in the     | of .05-.12 leg; duty .1-.62; |
|       | hips' frame, run and sprint | skirts x.72 step, x.5 lift;  |
|       |                             | G8 slide 0 to .005 H         |
| 4c    | `bake.ts`: `bakeLater(geo)` | 16 rays (phone 10, far 8),   |
| bake  | fills `aBake` (open, curve) | reach .22 m, bias 3 mm; grid |
|       | from rays against the mesh  | cell reach/8 to reach/2; 5   |
|       | itself, in idle slices;     | ms slices; ridge = 85 /m or  |
|       | `bakeIntoColor` for others  | welded normals apart by .29  |
| 4c    | `charMaterial` tints albedo | crease x (.6, .47, .56) from |
| paint | by `vBake` before the ramp  | open .92 down to .2; groove  |
|       | (bands stay flat)           | -16%; ridge +14% +.04; the   |
|       |                             | painted face takes a fifth   |
| 4c    | fingers: four tubes with    | near body only (q > .7);     |
| form  | two joints and a thumb; ink | hand x1.12; sole welt 8 mm,  |
|       | hull keeps one finger slab  | heel, cuff roll; shorts cuff |
| 4c    | appeal builds: teen 4.3     | teen head r .182 on legs     |
| form  | heads, elder 3.3; rib ring, | .37+.34; hand x1.26, foot    |
| v5    | deltoid ring x1.14, forearm | x1.3; elder chest .216, arm  |
|       | x1.15, calf x1.16           | .078; shirt roll 2 cm        |
| 4c    | hair as locks: `lock()`     | spiky: 5 fringe + 10 mane +  |
| hair  | tubes, each shaded at root  | 10 back locks, w .4-.6 R;    |
|       | and point; spikes carry a   | bun: 4 swept + 4 temple      |
|       | shine band at .46-.62       | waves w .44 R, th .27 R      |
| 4c    | pack 33x32x20 cm, flap, 3   | buckle = 4-sided torus frame |
| kit   | straps, side pockets, roll  | + pin; cuff 7 cm, rolled     |
|       | 54 cm; wrist cuffs; sash 2  | rims; sash 14 cm, tails .4   |
|       | turns + knot ring + tails   | and .31 m on sashL/R         |
| 4c    | bake reads louder           | reach .3 m; crease x (.5,    |
| paint |                             | .37, .5) from open .96 to    |
| v5    |                             | .3; groove -20%; ridge +24%  |
|       |                             | +.07                         |
| 4c    | `make(q, fine, ink, shell)` | phone hull drops flap, sole, |
| LOD   | the ink hull leaves out     | second sash turn, ear locks; |
|       | what carries no line        | hero 5950, NPC max 5856      |
| 4c    | `creatureKit.sculptRig()`:  | near q 1 (phone .6), far .4  |
| kit   | near, far and hull bodies,  | at 18 m, hull .6 (phone .4), |
|       | bake, ink line, a material  | ink to 16 m; `frame(pos, n)` |
|       | per body with `uGlow`       | stands a part on a surface   |
| 6.x   | hit flash and tints are rim | emissive x (.22 + 2 rim^2);  |
|       | light: `RIM_F` after        | `uGlow` rgb x a x (.1 + 1.7  |
|       | emissivemap_fragment        | rim^2); ward (.4, .85, 1) at |
|       |                             | .55 +- .2, 3 rad/s; frenzy   |
|       |                             | (1, .22, .08) .65 +- .35, 14 |
| 4c    | `hot(hex, k)`: glow that    | colour x (1 + k): lava .45,  |
|       | keeps its hue (the strong   | crystal 1.1; glowc() (1 + c) |
|       | channels pass 1)            | washes to white              |
| 4c    | `crab.ts`: shell ball with  | shell .5 x .3 x .42, rim 7   |
| crab  | a scalloped rim over a body | scallops 4 cm down; eye r    |
|       | ball; eyes of 5 forms; arm, | .115, stalk .3; claw k .8 to |
|       | palm, 2 fingers; legs of 3  | 2.2; legs .25 out, 3 parts;  |
|       | parts on `knee*` bones      | near 6-8k tris, phone 4.2k   |
| 8.x   | crab states from the input: | flip pi in .22 s, rock .15   |
|       | `flip`, `sp` dazed / tuck,  | at 6 rad/s, legs 13 rad/s;   |
|       | `ward`, `frenzy`, dead      | daze sway .17 at 4.2; tuck   |
|       |                             | drops .8 of the leg height   |
| 4c    | `creaturePaint.ts`: strokes | 512 (phone 256); tile 0 wood |
| paint | on a clear ground over the  | grain (54 streaks, 2 knots), |
|       | vertex colour, by `aTex` on | 2 rust (22 blooms, 9 runs,   |
|       | the costume path            | 46 pits), 1 pitting; the     |
|       |                             | tile must not change across  |
|       |                             | a quad (it is interpolated)  |
| 4c    | Rustjaw's wreck: 18 staves  | tub 1.3 x the shell wide,    |
| boss  | as boards, 2 iron bands, a  | .46 tall, front staves .34-  |
|       | mast, 4 barnacle clusters;  | .46 of it; near 11k tris,    |
|       | plated claw, tusks, bell    | phone 6.2k drawn             |
| 4c    | `creatureKit.dome(prof,     | `at(az, v, lift)` gives the  |
| kit   | warp)`: a body turned on a  | place and facing for a part  |
|       | wheel; `paintedEye()`: rim, | laid on it; eye light on the |
|       | iris, pupil, two lights     | viewer's left                |
| 4c    | `bake.ts` weld key is exact | half a mm a step, 16 m each  |
| bake  | (the hash welded a point to | way; a smooth dome bakes     |
|       | its mirror through the axis)| with no bright patches       |
| 4c    | `jelly.ts` `blob()`: dome   | R .56, H .74; near 4.2k      |
| soft  | on a scalloped skirt, cap   | tris, phone 2.2k drawn;      |
|       | in drips, 5 fins on a slant,| bones + `top`, `crest`,      |
|       | painted face, gloss, bubbles| `lobe`                       |
| 4c    | blob states: `small` (a     | flung .5 s, trembles .7 s    |
| soft  | teardrop droplet, no fins), | before 3.5 s (the sim's      |
|       | `merged` (two lobes into    | MERGE_T); lobes join in .6 s |
|       | one)                        | and ring 1.1 s               |
| 4c    | `jelly.ts` `jelly()`: bell  | lantern R .6, abyss 1.0,     |
| soft  | with frilled rim and        | wisp .38; near 4.0-7.0k      |
|       | underside, collar, 4 ribbon | tris, phone 2.5-4.0k drawn;  |
|       | arms, 5 bead tentacles      | bones + `rim`, `eyes`,       |
|       |                             | `a0-3`, `b0-3`               |
| 4c    | jelly states: the strike of | rim x1.2, glow .42 in its    |
| soft  | an attack flares the rim    | own colour; `sp` 'blink' to  |
|       | and lights its edge         | 5% of its size at .35 s, to  |
|       |                             | 1.6 as tall as wide; 'fade'  |
| 4c    | glass: a vertex below 0 in  | paler by .6 where it faces   |
| glass | `aChar.w` (`glassy()`);     | the lens (dot > .15), rim    |
|       | `uGlassA` lets the inside   | light .32 x fresnel^3;       |
|       | show in a blended material  | `KitOpts.glass` .5 lantern,  |
|       | (`GLASS`: desktop, not      | .55 wisp; bell drawn last    |
|       | `?glass=0`); no extra draw  | (`drawLast()`), inner far    |
|       |                             | wall and heart inside it     |
| 4c    | `fish.ts` `fish()`: a body  | six looks in `FISH` (hw, up, |
| fish  | lofted nose to tail on the  | dn outlines of 7 keys); 30 x |
|       | old spine, a hinged jaw     | 22 body; near 4.8-6.8k tris, |
|       | with teeth in both rows,    | phone 2.6-3.6k drawn; bones  |
|       | ball eyes under a lid       | + `tail`; bosses keep old    |
| 4c    | `fan()`: a rayed fin, its   | 20 round (5 rays a face),    |
| fish  | edge scalloped, forked for a | scallop .12 (angler .32),    |
|       | tail; `crest()`: a spined   | fork .32; crest dips to .66  |
|       | back; `leaf()`: a kelp leaf | between spines; leaf rib .6  |
| 4c    | fish states: the breach     | coil bend .8, strike pitch   |
| fish  | (`lunge`) coils then throws | .7; flop roll 90 deg, slap   |
|       | nose up; `sp` 'flop' on its | 13 rad/s, lifts .12 tall;    |
|       | side; 'hopback'; 'reel'     | hop pitch -1 to 1 in .6 s    |
| 4c    | lineup: `Creature.mid`,     | a long body stands with its  |
| fish  | `faceSpan`                  | middle over the disc; a face |
|       |                             | view no wider than faceSpan  |
| 4c    | `flyer.ts` `flyer()`: gull, | three looks in `FLYERS`; a   |
| fly   | hawk, moth on the old bones | wing 1.05 m x `span`, elbow  |
|       | + `feet`; a wing is one     | at .12 + .5 span; near       |
|       | blade cut into 11 feathers, | 6.1-6.9k tris, phone 3.2-    |
|       | bent at the elbow by skin   | 3.7k drawn; boss keeps old   |
| 4c    | `sp` 'grounded': on the     | body y = tall/2 - .6 x       |
| fly   | breast, wings fallen, head  | `rad` (the sim rests the     |
|       | rolling; the dive folds the | origin .6 radius up); head   |
|       | wings, feet forward         | rolls .42 rad at 4.2 rad/s   |
| 4c    | `creatureKit` `fan()`,      | fan takes `col(r, w)`, ray   |
| kit   | `basis()` (from fish.ts):   | lines `line` .4, `rows`;     |
|       | fins, tails, moth wings     | moth wing: spot at r .66     |
| 4c    | lineup view `top` (60 deg   | `--views top`; cin `lift`    |
| tool  | up, yaw -30); cin `lift`    | .33 for a grounded flyer     |
| 4c    | `beast.ts` `beast()`: skink | two looks in `BEASTS`; near  |
| beast | (moss mound, ferns, a       | 7.8k / 9.5k tris, phone      |
|       | mushroom, cream jaw, blue   | 5.1k / 5.8k drawn; old       |
|       | tongue) and hound (skull    | bones (the hound's head      |
|       | mask, 5 ribs a side,        | bone is .2 higher, on its    |
|       | vertebrae, tall ears)       | neck); leg x .32 / .17       |
| 4c    | `sp` 'dazed': legs spread,  | splay .5 rad, sway .12 at    |
| beast | body swaying, head hanging  | 2.6 rad/s, head roll .4 at   |
|       | and rolling; the howl       | 4.4; howl head -1.0 rad;     |
|       | (`cast`); the charge        | charge head +.4              |
| 4c    | beast legs bent in the rest | hound: stifle +.13, hock     |
| beast | shape (one bone each)       | -.13 at y .3; skink: elbow   |
|       |                             | and knee .25 out, foot .3    |
| 4c    | lineup: `Creature.faceY`;   | the face view looks at that  |
| tool  | `--rare`                    | height; `--rare` shoots the  |
|       |                             | rare of each creature        |
| 4c    | `plant.ts` `plant()`: the   | one look in `PLANTS` (vine;  |
| plant | Snapvine (dome and bowl of  | the Greatmaw keeps the old   |
|       | a head, 17 teeth, eyes on   | body); near 8.3k tris, phone |
|       | its lip, thorned stalk,     | 5.4k drawn; old bones plus   |
|       | bulb, 8 leaves, 8 roots,    | wL1-2, wR1-2, `cup`, `ring`  |
|       | two whips)                  |                              |
| 4c    | the tangle (`cast`): roots  | ring up .5, wide 1.15, shut  |
| plant | rear open, then the ring    | to .4 in .4 of the strike;   |
|       | shuts and the whips slam    | whips lift .75 then -1.0     |
| 4c    | `sp` 'duck': the stalk      | stalk y .28, head .62, leaf  |
| plant | drawn into the bulb, leaves | tips in to .5 and up .5; in  |
|       | closed round the head       | or out in .29 s              |
| 4c    | critic fixes: crab `spread` | bruiser .75: the arm out by  |
| crit  | (claws held at its sides)   | it, the forearm back by .6   |
|       | a lure crab's eyes: white,  | stalker stalk .12, eye .85;  |
|       | dark iris, round pupil,     | lures rise .3 + .5 |f|, end  |
|       | under higher, smaller lures | at .85 of it, bulb .042      |
|       | a blob's face keeps .8 of   | eyes bone scaled against     |
|       | its shape under stretch     | the body's                   |
|       | the eel's head tapers to a  | nose keys .5 / .5 / .62;     |
|       | muzzle; 4 teeth a side and  | fins swept back and down     |
|       | two front fangs             |                              |
|       | the angler's tail stalk; 6  | end keys .2 / .26 / .24;     |
|       | spaced teeth a side         | fan set in .3 of a segment   |
|       | a wisp's blink shrinks it   | see the jelly states row     |
|       | whole                       |                              |
|       | the eel's frill is a sail:  | height .8 to .16 of tall by  |
|       | tallest behind the head,    | root t, .008 thick; tail fan |
|       | thin; a wave in its height  | 1.5 tall; s0-4 pitch .2 rad  |
|       | a glass bell has a floor    | a disc .93 R at -.05 R, on   |
|       | inside its rim              | the rim's weights            |
| beast | a stagger that lasts is the | dazed pose from .3 s of      |
|       | wall daze (no `sp` for it)  | stagger, in at 6 /s          |
| boss  | Rustjaw's barnacle lob      | small claw up 2.3 rad and    |
|       | (`ranged`): tear from the   | shut by .8 of the windup;    |
|       | hull, throw overarm         | thrown to .15, out .22 m     |
|       | his chain haul (`cast`):    | out level .32 m in .18 of    |
|       | great claw thrown, shut on  | the strike, shut by .24;     |
|       | the chain, hauled in        | hauled to .95 up, lean -.65  |
| rout  | `sp` 'rout' (a boss's add   | crab: claws up 1.55 +- .25,  |
|       | once the boss is down)      | pincers .8; hound: tail      |
|       |                             | -1.4, head turns +-.55;      |
|       |                             | jelly: .86 wide, tipped .4   |
| boss  | the Greatmaw: the Snapvine  | K 1.75 on bones, body, reach;|
|       | grown, twisted trunk, two   | arms uL1-2, uR1-2 on s1; 12  |
|       | more thorned arms, horns,   | roots; head x1.22; hull q .42|
|       | sap, a root skirt           | (phone .28), near phone .46  |
|       | its attacks: chomp, a lash  | heavy lunge; slam: arms      |
|       | of every arm, thorn burst   | swung +-.8; burst: ring 1.2+ |
|       | the Gale-Rider: the hawk    | K 1.75; chord x1.35, taper   |
|       | grown, slate head, white    | .55; ribbon zigzag both      |
|       | mask, crest, lightning on   | faces; 7 plumes, 5 tail      |
|       | the wings, gold tips        | streamers; ground .5 tall K  |
|       | the Pearl Warden: spear     | len 5.6, tall 1.9; 9 shells; |
|       | snout, pearl brow in gold,  | crest 4 faces; banners on    |
|       | shell ruff, crystal crest,  | pecs, pelvics, back, belly;  |
|       | pearl plates, banners       | tail set .3 into the body    |
|       | Old Hunger: whale-size maw, | len 16, 5 segs, 8 uneven     |
|       | three eyes a side, lures,   | teeth; lure on the side + 4; |
|       | spines, barnacles, scars    | 7 barnacle sites a side      |
|       | all four, budget            | under 10k near + ink, 6k     |
|       |                             | phone; 2 draws; far 5 x len  |
| 4c    | the hawk's hand: each       | chord x (1 - .6 sstep(.25,   |
| crit  | primary's tip overhangs the | 1, t)); past t .45, 4 rows a |
|       | next one's root, a stepped  | feather, chord x .5 to 1.22  |
|       | trailing edge               | across each                  |
|       | the skink's tongue: a flat  | .052 wide, .013 thick; pink  |
|       | strip lolling over the lip, | to blue from .45 to .8 of    |
|       | a groove down it            | its length                   |
|       | the skink's moss: a mantle  | 9 cushions down the spine to |
|       | of cushions spilling down   | the tail root, 2 rows a      |
|       | both flanks, 7 ferns        | flank (phone: 3 a side)      |
|       | `paintedEye` is round, and  | rim 20 sides, iris 18, pupil |
|       | can have a white and a lid  | 14; iris .7 w, .86 h in a    |
|       | (the Pufferpop's: amber     | white .92; lid a tube, .025  |
|       | iris, white either side)    | to .11 h thick               |
|       | the Snapjaw's scowl: a      | lip a tube r .055 tall, up   |
|       | thick yellow lip under fat  | 2.6 r into the cheeks; teeth |
|       | cream teeth, in dark gums   | .66 fat, at .9 of the jaw    |
| boss  | the Pearl Warden dressed as | visor .21 wide x .34 tall,   |
|       | the knight (it swims): a    | gold past .78 of its rim;    |
|       | gold-rimmed visor, a shell  | chest plate s .13-.36 round  |
|       | chest plate, two clawed     | the belly +-.95; arms .09 to |
|       | arms hanging under it       | .06 tall thick, 3 claws      |
| boss  | the Warden swims upright,   | spine s0-3 bent x -(.34, .3, |
|       | head level, body curled     | .22, .14) x 1.75 x lean .95; |
|       | under it; level in the dash | level by .3-1 of the windup, |
|       | (sim pearl on its brow)     | -.12 in it; brow .7 up .94 on|
|       | the Gale-Rider perches out  | wings x 1.1, z -+1.25 (down  |
|       | of a fight, wings hung down | the flank, top out), hands   |
|       | its flanks; on aggro it     | x .12; lift .6 s: screech to |
|       | screeches, wings flung up   | .16-.3, wings base 1.1, then |
|       | and wide, then climbs       | climbs (no attack in it)     |
| boss  | the Greatmaw's trunk is     | trunk, arms, head y through  |
|       | longer and thicker, three   | y + .4 sstep(.25, 1.25, y);  |
|       | vines wound round it, the   | bones on the same heights;   |
|       | hibiscus at its middle      | vines r .09-.062, 1.75 turns |
| boss  | Old Hunger's maw gapes: an  | roof vaulted .42 UP(s) in an |
|       | arched upper lip, palate    | arch over .8 HW; nose lifted |
|       | ridged and darkening back,  | .14 tall to s .08; jaw idle  |
|       | a broad pleated jaw         | .17 rad; teeth front-loaded  |
| hawk  | a hard brow ridge sloping   | brow rolled inner-down .42;  |
|       | to the beak, three swept    | 3 brow + 2 cheek feathers a  |
|       | brow feathers and two cheek | side (flat tubes); primaries |
|       | ones; split primaries       | split at t > .6 (chord x .1) |


Lane T (Claude Opus 5.5), 2026-12-07, painted surface tiles
(`src/render/tiles.ts`, the `TILES` chunk in `toon.ts`, `tools/tex`):

| §     | API                         | Starting values              |
|-------|-----------------------------|------------------------------|
| 4.12  | `DataArrayTexture` -> one   | 17 tiles, 512 (phone 256),   |
| 5.9   | KTX2 UASTC array, mipped;   | stored over its mean, 0.5 =  |
|       | triplanar by world position | x1; weights n^4, taps under  |
|       | (phone: the one face it     | .03 skipped; side faces keep |
|       | looks along, one fetch)     | the painting's up as up      |
| 4.4   | terrain picks one tile a    | turf g-max(r,b) > .08, meadow|
|       | pixel from vertex colour,   | where noise > .6; path lum < |
|       | rock weight and height      | .36; paving r-b < .48r; wet  |
|       |                             | sand under sea +.9 +-.8 m;   |
|       |                             | cliff under n.y .55          |
| 5.9   | site tile from kit colour   | grey s < .16 (paving up,     |
|       | and facing (`aTile`, layer  | rock side); wood 18-50 deg;  |
|       | + 1, 0 = none)              | straw slope s .55-.72;       |
|       |                             | roof slope s > .3            |
| 4.3   | paint fades by distance,    | 28-42 m phone (bias +.6),    |
|       | tinted by vertex colour     | 55-90 m desktop; spans 0.7-7 |
|       |                             | m; strength .6-.9            |
| 4.12  | far layer held to golden-   | span x3.3 at full strength,  |
|       | frame distance (150-250 m), | turf 75%; in 36-48 m phone   |
|       | plus a slow ALU mottle      | (one fetch), 45-95 desktop;  |
|       |                             | out 280-440 m; mottle +-11%  |
| 4.12  | site paint keeps its size   | out 220-340 m, both tiers    |
|       | and holds as far            |                              |
| 4.4   | the Deep: Throne terraces   | deepstone k 1.15 within 76 m |
|       | and floor are dressed       | of the Throne; elsewhere     |
|       | stone, other rock is rock   | rock/cliff, pale floor sand  |
| 4.2   | stone and turf pushed past  | rock 1.3, cliff 1.35, turf   |
|       | the painting's contrast     | 1.1 (mix past 1, floor 0)    |
| 5.9   | `aTile` +128: an up face's  | the triangle's longer leg    |
|       | rows run along z (boards)   | nearer z than x              |
| 6.5   | bark on trunks: scatter     | hue 12-45, s .15-.75, l .12- |
|       | `tagPlantTiles` per vertex  | .66; span 1.6 m              |
| 4.4   | coral on the reef bed       | under sea -1.5 m, chroma >   |
|       |                             | .42 of the brightest channel |

## Faults named three times (law 2)

None yet.

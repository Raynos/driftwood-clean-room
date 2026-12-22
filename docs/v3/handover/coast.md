# Handover: the coast lane

Frame pairs are in `docs/v3/art/coast/`, `-before` and `-after` of the same
fixed camera, desktop and phone, some by dusk and night. Nobody outside the
lane has judged them yet.

## Done

### 1. Each island in its own stone (`0767dd5`, `4cfc73c`)

- Wrong before: Port and Driftwood were a wedding cake of level steps with
  smooth walls; the other islands were V2's leaning concrete slabs, and the
  reef's teeth ended in chess pieces.
- Now: `src/render/cliffSkin.ts` builds each island's cliffs in the shapes its
  stone breaks into, and `src/render/cliffPaint.ts` draws the cracks.

| island     | stone     | known by                                |
|------------|-----------|-----------------------------------------|
| Port       | sandstone | tan blocks, clefts, turf on the ledges  |
| Driftwood  | sandstone | the same in terracotta                  |
| Lighthouse | chalk     | white rounded bays, strings of flint    |
| Emberpeak  | basalt    | six-sided columns in broken tiers       |
| Mossback   | karst     | grey bellies over hollow feet, moss     |
| Wrecker's  | slate     | leaning blades, snapped across          |

- The cracks are one small tiling drawing a stone (256 px, five layers, made
  at boot), kept as distances, so a crack is a clean line near and far.
- The sea marks every foot: a dark band to the tide's mark, weed under it, and
  white water climbing the stone from the sea's own level.
- Ledges carry shrubs, ferns and spear grass (`scatter.ts`), by the stone.
- The land's bare stone reads the same drawing (`terrainMesh.ts`), so the town
  and camp bluffs, the lagoon wall and Mossback's terraces are drawn too.
- Nothing solid moved. Port's and Driftwood's walls are laid by `cliffBeds.ts`
  as before and the skin stands inside them; elsewhere the land is the solid.
- The drawn land is let down behind the rock (`drawnLand`, `sink`), never where
  a body can walk and never where it would open a gap.
- V2's slab planner (`cliffPlan`, `cliffTops`) is gone. `cliffs.glb` stays: the
  reef and the shore's boulders use it.

### 2. The boat's wake (`0767dd5`)

- Wrong before: three strips of tiled lace with straight seams; round white
  dots for spray.
- Now: `wake.ts` is one ribbon with no seam. Two arms go from solid foam to
  threads, white water churns behind the transom, a curl runs off the bow.
  Spray is dashes thrown along their own path (`PT.fleck` in `vfx.ts`).

### 3. The white band under water (`0767dd5`)

- The sky's dome showed through below the horizon. `sky.ts` now draws far water
  there while the lens is in the sea, and hides clouds, planet and far isles.

### 4. Plants in the lens (`0767dd5`)

- The "leaf" at the Mossback ruins was the flat mossy top of a V2 slab. It went
  with the slabs, and the turf rim now stands out half as far.
- Real plants: any clump the lens comes up against folds away, and grass that
  hangs from a brow folds off a hero under it (`look.ts` `windGlsl`, `duck`).

## Cost

`tools/look/budget.mjs`, all draws / triangles. Before is `be518b2`; after also
holds what other lanes merged in between.

| view          | phone before | phone after  | desk before   | desk after    |
|---------------|--------------|--------------|---------------|---------------|
| camp          | 215 / 667k   | 219 / 663k   | 291 / 1.01M   | 298 / 1.00M   |
| camp-chase    | 248 / 726k   | 252 / 720k   | 300 / 1.19M   | 306 / 1.18M   |
| camp-night    | 234 / 684k   | 237 / 680k   | 313 / 1.03M   | 319 / 1.03M   |
| port-barnacle | 185 / 564k   | 189 / 552k   | 224 / 965k    | 233 / 958k    |
| port-chase    | 161 / 508k   | 167 / 497k   | 182 / 953k    | 193 / 958k    |
| lanternroot   | 138 / 703k   | 133 / 703k   | 159 / 1.30M   | 154 / 1.31M   |
| throne        | 119 / 636k   | 119 / 636k   | 145 / 1.21M   | 145 / 1.21M   |
| shell-dunes   | 148 / 833k   | 148 / 828k   | 196 / 1.59M   | 196 / 1.59M   |
| sunset-sea    | 195 / 773k   | 188 / 597k   | 270 / 1.30M   | 240 / 941k    |
| whole-zone    | 191 / 737k   | 194 / 658k   | 265 / 1.02M   | 275 / 968k    |

The worst phone view gains 4 draws, for the plants on ledges. All the cliffs are
about 37k triangles (29k on a phone), one draw an island; the drawing takes about
a second to make on the loaded Mac.

## Looked at

By day, dusk and night, from boats at 30 to 120 m, beaches and tops, both tiers,
as still frames. Not watched in motion, and not run on an iPhone.

## Open, weakest first

- Emberpeak's shaded side is one dark mass near the foot; the columns read best
  in side light and at dusk.
- Driftwood's stone arch still wears the old purple tile and stepped underside
  (it is a site model, `sites.ts`), and now looks foreign beside the cliffs.
- Moss on a steep face stretches its leaves a little when seen from below.
- The land still stands through the skin in places. It wears the same cracks, so
  it reads as rock, but there the wall is flatter than its neighbours.
- The wall beside the lagoon stair is still broad and smooth between its cracks.
- Chalk in shade leans lilac.
- On Mossback's terraces the moss cushion is a flat strip from close up.
- The currents under water are thick white lines, bright at night.

## Traps

- A colour over 1 is light given off (`toon.ts`). Stone tones pushed red past 1
  and the rock glowed in patches at night. `cliffTide` clamps; keep it last.
- Do not make the skin's walls stand out of `cliffBeds.ts`' solids, or a body
  sinks into drawn rock. `tests/kit-cliffs.test.ts` measures the other islands:
  no rock over ground a hero can stand on, none far off the land at chest height.
- `sink` must end with its raising passes. Ending on a lowering pass left a hole
  under the turf at Lighthouse Rock.
- To give another island cliffs: a row in `CLIFF_ISLES` (`cliffRocks.ts`) with a
  stone, tints, the middle lines of its hills and its tiers.

- `sand` in `CLIFF_ISLES` hides rock in a disc (the pink slab by the camp's
  jetty). Use it only over faces with no solid, or a body meets an unseen wall.

## For other lanes

- `tools/look/coast.mjs` shoots every cliff, the wake, the undersea and six
  chase views among plants, by tier and hour.
- The lane overwrote an old `vite.log` of another lane in the shared scratchpad.
- `tools/land/everything.ts` prints the skins in place of the slabs.
- Touched outside the lane: `game.ts` and `gfx.ts` (the drawn land is handed to
  `buildTerrainMeshes`), `boatView.ts`, `vfx.ts` (one particle), `toon.ts` (one
  option, `inkKeep`), `look.ts` (`duck`), `scatter.ts` (plants on ledges).

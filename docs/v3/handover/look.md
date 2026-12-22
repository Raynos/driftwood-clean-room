# Handover: the look lane

Newest first. Frame pairs are in `docs/v3/art/look/<item>/`, `-before` and
`-after` of the same fixed camera. Nobody outside the lane has judged them yet.

## Done

### 1. Clean violet shade (`f8d1135`)

- Wrong before: soot round every post and rock, trunks and jungle floor crushed
  to black, stippled shadow edges that crawled, mustard sand.
- Now: `src/render/shade.ts` filters the sun's shadow by a tent (4 taps phone,
  9 desktop, no noise) and cuts it once. `uShadeFloor` gives shade a violet
  floor, set by the hour in `sky.ts`. The grade in `post.ts` pivots and never
  clips a dark. The ground-shade multiply ends at violet, not black. The shadow
  map stands still while the sun creeps and steps 0.4 degrees at a time.
- Cost: no new pass, draw or texture; the filter takes the place of three's.

### 2. Ink follows objects; hits keep their colours (`cf56d5c`)

- Wrong before: black contours ran across dunes, far ropes broke into dashes,
  a slam was a white dome and struck foes were white cut-outs.
- Now: turf, sand and leaves write alpha 1.25 into the scene (`ink.ts`
  `inkGround`) and take a line only where land ends against the far distance.
  Things thinner than the pen lose it past 22 m. Ink is tinted by what it lies
  on. The hit flash is a warm edge light (`rig.ts`). Additive particles are
  laid over the frame, premultiplied, not summed (`vfx.ts`); rings are thinner.
- Cost: no draw, pass or texture read added.

### 3. Leafy crowns and bushes, turf painted to match (`39758d2`)

- Wrong before: crowns were smooth balls, palms flat paddles, turf a blur.
- Now: `src/render/leafCards.ts` draws one 512 px atlas at boot (about 0.2 s)
  and folds small cards to face the lens round a dark core. The sun's pass cuts
  the same leaves, so shade under a tree is dapple. `veg.ts` builds crowns,
  bushes and fronds from cards. Turf in `terrainMesh.ts` is stamped from the
  same atlas (one read in place of two), and `tiles.ts` lays no tile on it near.
- Cost, draws / triangles, phone: camp 212 / 578k to 213 / 577k, whole zone
  189 / 668k to 189 / 676k. Desktop camp 288 / 895k to 287 / 895k. Overdraw is
  up (cut-out leaves) and is not measured on an iPhone.
- Pairs: `docs/v3/art/look/3-leaves/`.

### 4. Painted foam, calmer near water (`da4d21a`)

- Wrong before: shore foam was a stipple of single pixels, shallows were milk,
  a dark stain lay beside the camp dock, near swells were blue polygons.
- Now (`seaSurface.ts`): the shore's slope comes from the four height reads the
  shader already makes (screen derivatives of a half-float map made the dots).
  Foam is a net of threads that fades whole. The shoal is clear teal. Painted
  rock heads start at 2.6 m, not 1.2 m. The near facets are gone.
- Cost: no texture read, pass or draw added. `seabench.mjs` phone, least of
  three runs in turn, V2 to now: shoal 4.19 to 4.00 ms, open 3.33 to 3.31, helm
  2.97 to 2.24. The machine was loaded (V2 read 3.66 over shoals when idle), so
  the 3.5 ms target is not shown to be met.
- Pairs: `docs/v3/art/look/4-water/`.

### 5. The cliff at Port Barnacle, and horizon islands (`da4d21a`)

- Wrong before: loose slabs leaned on a heap of brown noise; the far isles were
  grey cones.
- Now: `src/render/cliffBeds.ts` traces the land's contours at every bed's
  height and stands each up as a wall of broad planes with a lit lip and a
  ledge. It reads only the height function, so it follows any island shape.
  Bare island stone everywhere is painted in the same beds (`terrainMesh.ts`),
  and `tiles.ts` no longer lays the strata tile on it. The horizon wears
  `farIsles.ts`: table mountain, fin, twin peak, long back, volcano.
- Body: walls too steep to walk (over 50 degrees) are solid, one convex slab a
  plane (`layBedSolids`). On 39 to 50 degree slopes the stone lies back along
  the land. Everything keeps 3.4 m off a trail.
- To give another island its cliff: `beds: true` in `CLIFF_ISLES`
  (`cliffRocks.ts`), a call to `layBedSolids` in its site, then look at it.
- What it cost to make: about 200 lines, no Blender work and no download; about
  0.2 s to build at boot for Port.
- Port and Driftwood wear them. Driftwood was switched on by the three steps
  above plus one `avoid` disc: its reach took in Wrecker's Teeth, whose slate
  had been wearing orange slabs. Budget before and
  after, with a rebase in between: no view gained more than 3 draws, and views
  of Driftwood changed by under 10k triangles.
- Pairs: `docs/v3/art/look/5-cliff/`, `docs/v3/art/look/5b-driftwood/`.

### 6. The colour script (`d976d64`)

- Wrong before: the whole Deep was one navy under a web of light lines, and
  every noon on the surface had the same sky.
- Now: `src/render/palettes.ts` is the one table; `sky.ts` lays the place the
  lens is in over the hour. The Deep's ground colours are in `terrainMesh.ts`.
  The light net on its floor is a quarter to a half of what it was, and off at
  the Forge. The Maelstrom is emerald. By night the surface palettes are out.
- Cost: colours only; no draw, pass or read.
- Pairs: `docs/v3/art/look/6-colour/`.
- The `deep` lane owns how its places look: change a row here freely.

The Deep's rows: key light, fill from above, fill from below, far air, rim.

| place       | light   | above   | below   | air     | rim     |
|-------------|---------|---------|---------|---------|---------|
| (between)   | #ffdcb4 | #a48ee6 | #b06ab8 | #2b9cb0 | #ffe6cc |
| dunes       | #ffd8ae | #ac92e8 | #b06ab8 | #3cacbe | #ffe6cc |
| lanternroot | #c8b8ff | #766ade | #7a44b4 | #2278a8 | #ffd8a0 |
| throne      | #d4ecff | #6a7ee6 | #5a46b8 | #1f7cc0 | #fff0c0 |
| forge       | #ffc08a | #9a80c0 | #ff7040 | #c87058 | #ffb060 |
| kelpwood    | #f2f2a0 | #5cb8a4 | #3a7a5a | #1f8a74 | #e8ffb0 |
| falls       | #e6fff6 | #6cb0ec | #4a78c8 | #48b8cc | #e0ffff |
| bonefields  | #ffeccc | #aea0dc | #9a78b8 | #9aa0c8 | #fff0d0 |
| hollow      | #d89cff | #6a44c8 | #b03a9c | #4a2a8a | #ff9ce0 |
| quarry      | #dcf4ff | #6a9cf0 | #6a6ad8 | #68b0dc | #e8ffff |
| fleet       | #ffcf94 | #6a9ac4 | #6a5a8c | #1f7a80 | #ffd8a0 |
| keep        | #c4ffe0 | #5a94c0 | #4a4a9c | #1a8c84 | #b8ffe0 |
| palace      | #ffe09a | #9a7ad0 | #9a3a78 | #3a6a9c | #ffe0a0 |

Ground: rose sand and violet rock between places, pearl on the Shell Dunes,
ivory on the Bonefields, plum ash at the Forge, bottle green in the Standing
Kelp. Match dressing to `light` on its lit side and `above` in shade; `air` is
what it fades to. Let what glows be the one accent a place has: gold in
Lanternroot, orange at the Forge, magenta in the Hollow. The painted Shell Dunes
in `docs/v3/art/places/` is the measure.

## Cost now

`tools/look/budget.mjs`, all draws / triangles. Phone caps: 300 and 1.0M. The
two columns also hold what `land` and others added in between.

| view          | phone V2   | phone now  | desktop now |
|---------------|------------|------------|-------------|
| camp          | 212 / 578k | 214 / 644k | 288 / 967k  |
| camp-chase    | 247 / 629k | 249 / 695k | 300 / 1.12M |
| camp-night    | 230 / 594k | 234 / 661k | 312 / 989k  |
| port-barnacle | 182 / 469k | 181 / 498k | 219 / 803k  |
| port-chase    | 160 / 426k | 159 / 438k | 184 / 804k  |
| lanternroot   | 126 / 604k | 127 / 607k | 148 / 1.19M |
| throne        | 103 / 489k | 108 / 507k | 130 / 1.05M |
| shell-dunes   | 142 / 707k | 140 / 705k | 186 / 1.44M |
| sunset-sea    | 144 / 476k | 178 / 634k | 235 / 964k  |
| whole-zone    | 189 / 668k | 190 / 689k | 264 / 943k  |

## Motion

Looked at as frames taken from five phone clips (sailing, zipline, sword fight,
the tide coming in, a day passing), not watched at speed. Foam, shade edges and
palettes held from frame to frame. The walk from one Deep place to the next, and
leaves close to the lens, have not been looked at in motion.

## Open, weakest first

- No iPhone reading. Leaf overdraw and the sea shader are the two to measure.
- Lighthouse, Emberpeak, Mossback and Wrecker's Teeth still wear leaning slabs.
- Port's town-side bluff and Driftwood's camp bluff are soft paint, not beds.
- The Deep's pillars and props are dark; the Forge is still close to one hue.
- The void under Anglers' Hollow is flat navy; the fleet's hulls are too cyan.
- The boat's wake is a tiled lace with straight seams, and its spray is dots.
- A leaf fills the lens at `zone/mossback-ruins` on desktop.

## Traps

- Scene alpha now has four meanings: 0 glow, 1 plain, 1.25 ground, 2 veiled.

- A colour that looked right under the old grade is now lighter in shade: the
  old one crushed it. Do not darken a palette to get "contrast" back; use tone.
- `?look=old` still draws the old look. Keep new code behind `LOOK_NEW`/`lk()`.
- Check a push script's typecheck by its exit code. With `pipefail` on, piping
  it to `grep` in an `if` reads a failure as a pass; it cost this lane one push
  whose suite was run only afterwards (`cd4e45e`).
- Shoot from a frozen copy of the tree: an edit while the kit shoots from a live
  dev server lands in the frames.

## For other lanes

- `land`: `scatter.ts` materials for leaves are wrapped in `withLeafCards` and
  each leafy type has its own depth material. New leafy geometry needs `aLeaf`
  (built by `veg.ts`) or `tagNoLeaf`.
- `combat`: `src/render/rig.ts` flash colour and `src/render/vfx.ts` blend, ring
  width and hit star changed here. Rings still face the lens; a slam's ring
  should lie on the ground.
- `land`: this lane touched `sites.ts` and `sitesSurface.ts` (one
  `layBedSolids` call each), and `models/kit.ts` (`solidSlab`, new).
- `ground`: at `zone/mossback-ruins` the lens now sits inside a fern.
- Shade colour by place or hour: `U.uShadeFloor` (`src/render/toon.ts`).

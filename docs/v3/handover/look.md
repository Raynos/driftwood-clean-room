# Handover: the look lane

Newest first. Frame pairs are in `docs/v3/art/look/<item>/`, `-before` and
`-after` of the same fixed camera. Nobody outside the lane has judged them yet.

## Done

### 1. Clean violet shade (dapple comes with item 3)

- Wrong before: soot round every post and rock, trunks and jungle floor crushed
  to black, stippled shadow edges that crawled, mustard sand.
- Now: `src/render/shade.ts` filters the sun's shadow by a tent (4 taps phone,
  9 desktop, no noise) and cuts it once. `uShadeFloor` gives shade a violet
  floor, set by the hour in `sky.ts`. The grade in `post.ts` pivots and never
  clips a dark. The ground-shade multiply ends at violet, not black. The shadow
  map stands still while the sun creeps and steps 0.4 degrees at a time.
- Cost: no new pass, draw or texture; the filter takes the place of three's.

### 2. Ink follows objects; hits keep their colours

- Wrong before: black contours ran across dunes, far ropes broke into dashes,
  a slam was a white dome and struck foes were white cut-outs.
- Now: turf, sand and leaves write alpha 1.25 into the scene (`ink.ts`
  `inkGround`) and take a line only where land ends against the far distance.
  Things thinner than the pen lose it past 22 m. Ink is tinted by what it lies
  on. The hit flash is a warm edge light (`rig.ts`). Additive particles are
  laid over the frame, premultiplied, not summed (`vfx.ts`); rings are thinner.
- Cost: no draw, pass or texture read added.

### 3. Leafy crowns and bushes, turf painted to match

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

### 4. Painted foam, calmer near water

- Wrong before: shore foam was a stipple of single pixels, shallows were milk,
  a dark stain lay beside the camp dock, near swells were blue polygons.
- Now (`seaSurface.ts`): the shore's slope comes from the four height reads the
  shader already makes (screen derivatives of a half-float map made the dots).
  Foam is a net of threads that fades whole. The shoal is clear teal. Painted
  rock heads start at 2.6 m, not 1.2 m. The near facets are gone.
- Cost: no texture read, pass or draw added.
- Pairs: `docs/v3/art/look/4-water/`.

### 5. The cliff at Port Barnacle, and horizon islands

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
- Pairs: `docs/v3/art/look/5-cliff/`.

### 6. Colour script (being wired and judged now)

`src/render/palettes.ts` is the one table. The Deep's rows, for the `deep` lane:
key light, fill from above, fill from below, far air, rim. Values may still move
a little as I judge them.

| place       | light   | above   | below   | air     | rim     |
|-------------|---------|---------|---------|---------|---------|
| (between)   | #ffdcb4 | #9a86e0 | #a45ab4 | #2b9cb0 | #ffe6cc |
| dunes       | #ffd8ae | #a48ae4 | #a45ab4 | #38a4b8 | #ffe6cc |
| lanternroot | #c8b8ff | #6a62d8 | #7a44b4 | #2278a8 | #ffd8a0 |
| throne      | #d4ecff | #5a72e0 | #5a46b8 | #1f7cc0 | #fff0c0 |
| forge       | #ffb27a | #9a5a9c | #e0582c | #7a3448 | #ffb060 |
| kelpwood    | #f2f2a0 | #4aa898 | #3a7a5a | #1f8a74 | #e8ffb0 |
| falls       | #e6fff6 | #5aa8e8 | #4a78c8 | #48b8cc | #e0ffff |
| bonefields  | #ffecc4 | #9c90d0 | #8a6ab0 | #7a88b8 | #fff0d0 |
| hollow      | #d89cff | #6a44c8 | #b03a9c | #4a2a8a | #ff9ce0 |
| quarry      | #dcf4ff | #6a9cf0 | #6a6ad8 | #68b0dc | #e8ffff |
| fleet       | #ffcf94 | #5a8ab8 | #6a5a8c | #1f7a80 | #ffd8a0 |
| keep        | #c4ffe0 | #4a84b8 | #4a4a9c | #1a8c84 | #b8ffe0 |
| palace      | #ffe09a | #8a6ac8 | #9a3a78 | #3a6a9c | #ffe0a0 |

Ground: rose sand and violet rock between places, pearl on the Shell Dunes, ivory
on the Bonefields, plum ash at the Forge, bottle green in the Standing Kelp.
Match dressing to `light` on its lit side and `above` in shade; `air` is what it
fades to. Let what glows be the one accent a place has: gold in Lanternroot,
orange at the Forge, magenta in the Hollow. The painted Shell Dunes in
`docs/v3/art/places/` is the measure.

## Traps

- Scene alpha now has four meanings: 0 glow, 1 plain, 1.25 ground, 2 veiled.

- A colour that looked right under the old grade is now lighter in shade: the
  old one crushed it. Do not darken a palette to get "contrast" back; use tone.
- `?look=old` still draws the old look. Keep new code behind `LOOK_NEW`/`lk()`.
- Shoot from a frozen copy of the tree: an edit while the kit shoots from a live
  dev server lands in the frames.

## For other lanes

- `land`: `scatter.ts` materials for leaves are wrapped in `withLeafCards` and
  each leafy type has its own depth material. New leafy geometry needs `aLeaf`
  (built by `veg.ts`) or `tagNoLeaf`.
- `combat`: `src/render/rig.ts` flash colour and `src/render/vfx.ts` blend, ring
  width and hit star changed here. Rings still face the lens; a slam's ring
  should lie on the ground.
- `ground`: at `zone/mossback-ruins` the lens now sits inside a fern.
- Shade colour by place or hour: `U.uShadeFloor` (`src/render/toon.ts`).

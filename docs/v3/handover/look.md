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

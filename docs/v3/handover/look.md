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

## Traps

- A colour that looked right under the old grade is now lighter in shade: the
  old one crushed it. Do not darken a palette to get "contrast" back; use tone.
- `?look=old` still draws the old look. Keep new code behind `LOOK_NEW`/`lk()`.
- Shoot from a frozen copy of the tree: an edit while the kit shoots from a live
  dev server lands in the frames.

## For other lanes

- Shade colour by place or hour: `U.uShadeFloor` (`src/render/toon.ts`).

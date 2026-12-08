# Lane G handover (plants, baked shade), 9 Dec

Paths: src/render/veg.ts, scatter.ts, models/flora.ts, groundShade.ts,
tests/ground-shade.test.ts, docs/look/veg/. Tree clean, nothing staged,
no server, no browser. Scratch: scratchpad/laneG (wip/ equals HEAD).

## Commits (newest first; only e29d5d1 was after the score gate)
- e29d5d1 long grass hangs over every cliff lip in tufts; broadleaf and
  flowers at Driftwood's bluff feet. Score: camp 5.2->5.5, 5.3->5.5; camp
  night +0.2, +0.2; lighthouse +0.2, +0.2. Mean +0.2: small-item rule.
- 3f02bfe Deep floor rocks under 1.5 m have no collider (snags 9 -> 7).
- 695853d shrubs and young trees on Emberpeak's fin ledges (cliffTops).
- b7307c4 coral on the Trench lip's rock (rimTops).
- 227040c mid-sized coral colonies on the Coral Gardens slope.
- 758817d green skirt at Emberpeak's foot.
- 73592e0 Glasswater: crystals keep colour, kelp trees have crowns.
- bd1bc6c broadleaf crowns broad and level; more fern on Driftwood.
- 8bdcab5 palms: arching fronds, ringed trunks; Halo lagoon coral.
- ea55dfe Lanternroot's root is plum bark with roots over the ground.
- d356088 spear grass on lips and beach edges; crowns as heaps.
- b88261d budget tool holds the chase yaw (fixed a 320k swing).
- 81b0a0f, 65ed226 round 2: sliced shade bake, far LOD, reef coral.

## Parked
- Lone tufts and flowers on the camp's sand (two rules at the end of the
  "gap list r3" block in scatter.ts celRules) are committed but do not
  show at the camp: the placement loop keeps plants off the camp's pad.
- Lip grass: the grader calls the longest blades "too stringy" and the
  fringe too uniform. veg.ts lipGrass(): widen and shorten the blades.
- The shade bake has only been timed on a throttled desktop, not a phone.
- Halo lagoon coral barely shows from above until W2 clears the water.

## Next three, biggest first
1. Camp (grader's biggest gap, about 20% of the frame, x48 y32): a
   planted slope in tiers behind the camp, with rock shelves showing, and
   a bank of leaves and flowers by the left tent thinning onto the sand.
   scatter.ts: Driftwood rules in celRules(); for the sand, place by hand
   with put() (after the rule loop) round the pad's edge.
2. Luminous growths in ledge joints (16 points: dry-deep-ceiling,
   Glasswater, Throne). Ask K4 for ledge tops on the Deep's rock, shaped
   like cliffTops; plant lanternFlower, glowShroom and crystal with put(),
   as the Emberpeak ledge block in scatter.ts does.
3. Lanternroot (9 points): leaves along the arching green stem. The stem
   is in src/render/sitesDeep.ts lanternroot() (not G's file); the trunk
   is models/flora.ts woundTrunk(), which could carry a climbing stem.

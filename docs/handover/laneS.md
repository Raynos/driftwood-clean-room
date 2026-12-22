# Lane S handover: the sky's clouds, wisps and the planet

Files: src/render/clouds.ts, cloudField.ts, cloudCells.ts (generated), tools/sky/cloudAtlas.ts,
tools/sky/bake-clouds.ts, public/tex/cumulus.png. The planet and ring shaders in sky.ts are lane V's file.
After changing cloudAtlas.ts run `npx tsx tools/sky/bake-clouds.ts` (writes the PNG and cloudCells.ts).

## Commits this session
- 611fdd1, fc00893, 593ec05, 9207810: painted cumulus in ranks, wisps, cel-lit from a baked atlas. Two draws
  and about 13k triangles in place of 9 meshes and 261k. Committed before the
  blind gate existed.
- 2a5f843: the ringed planet is a round ball with curling bands; its ring is
  fourteen arcs with gaps. Not compared.
- 6ac09d4: at dawn and dusk great billows stand either side of the low sun; every cumulus has round billows and
  puffs along its base; storm banks swell up from the horizon. Two blind runs against the same commit without
  it: sunset-sea closer in both, storm-front a little, emberpeak unchanged
  (docs/look/sky/r6/score.md).

## Not measured
- tools/look/budget.mjs was not re-run for 6ac09d4. It adds 20 quads to the one cumulus draw (13 by the sun,
  7 in a storm), so draws are unchanged; phone fill at dusk (large overlapping quads) is unmeasured.
- 6ac09d4 was shot at desktop and phone tiers in desktop view only; no portrait frame.
- docs/LOOK.md "Sky and air" does not yet mention the low sun's banks.

## Parked
- Nothing uncommitted. Scratch variants are in /private/tmp/claude-501/s/041042624194/scratchpad/laneS/r6/:
  - b (every great heap in an overlapping cluster): emberpeak was worse in both
    runs, dropped.
  - d (rounder billows with fewer small lobes): storm-front and emberpeak a
    little worse; the readers missed the small scallops, so the committed atlas
    keeps three depths of lobes.

## Next 3, biggest first
1. Storm-front's left bank (23% of that frame): the 7 storm banks are placed by rng and turn with the dome, so
   the frame gets one by luck. Place them relative to the storm's bearing, as the sun's banks are placed
   relative to the sun (cloudField.ts SUN table; clouds.ts vertex shader `bySun`). Needs the storm's position
   as a uniform. Their tone is pale; W2's thunderhead is 0x10164a bellies, 0x4050a8 flanks.
2. Emberpeak and day frames: the readers say "several cloud tops still look
   squared off". Cause: the top floors in cloudAtlas.ts heap() are single lobes
   of 0.68-0.84 of the one below; add a crown of 2-3 unequal lobes.
3. "Wispy upper edges" at sunset: a first try (chains of shrinking lobes in the atlas) read as spikes and was
   removed. Better as short ribbons in buildStreaks placed by the sun's banks.

## Note
cloudField.ts PITCH holds the old cell proportions so the ranks keep their spacing; changing a cell's shape
no longer reshuffles every view. The sun's banks hide when uSunDir.y > 0.45 or uSkyNight > 0.8.

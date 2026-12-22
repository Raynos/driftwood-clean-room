# Lane E (engine) handover, 9 Dec

## Commits (engine work, judged by tests, budgets and identical frames, not by the blind gate)
- 8ce7cf8: the spawn layout is local. Each place lays out its camps from its own seed (a hash of its id) and a fixed
  share (`PLACE_SLOTS`, src/sim/combat/spawner.ts), so new ground in one place moves only that place's camps.
  Camp and slot counts per place are unchanged (Driftwood 13, was 12). tests/spawner-local.test.ts proves it.
  Pacing duel: a camp on a tiny sea rock is skipped.
- 3b3c95d: the Dry Deep's scatter casters are batched, one draw per variant (src/render/scatter.ts batchDeepCaster).
  A shadow-only twin keeps the shadows. Desktop Shell Dunes 383 -> 185 draws. Frames bit-identical (shell-dunes,
  throne); with the twin's shadow off, 1068 pixels of shell-dunes-d change.
- 50d2f82: TraversalFx's zone-wide prop mesh (98k triangles) is cut into 80 m cells above and below the ceiling
  (src/render/cells.ts splitByCell). Desktop Shell Dunes 1.60M -> 1.45M triangles; port-chase 966k -> 771k.
  All 20 golden frames match on d and p, apart from run-to-run noise (storm, sunset) and character poses.

## Parked: upper-layer twin batching (not started in code; window too short for the 40-frame proof)
The per-chunk upper scatter is 116 main + 38 shadow draws at desktop camp-chase, so it's worth about 100 draws there.
Plan, all in src/render/scatter.ts:
- Generalise batchDeepDetail with a per-chunk prefix count: the main pass takes the thinned count (store it on
  Batch in update(), since b.mesh is null once batched); the shadow twin takes min(thinned, casters), the `sized`
  prefix, which already comes first.
- Types with veg LOD (geometry.userData.lod) need two main batches per variant: near chunks (!b.far, draw range
  [lod0, end)) and far chunks (b.far, range [0, lod1)). Set the far one's range in its onBeforeRender and restore
  it in onAfterRender. The twin always draws [0, lod1), the same hooks as the per-chunk code today (~line 890).
- Instance spheres: use scatterBounds with the leaf/blade wind (already handles wind).
- Proof: tools/look/budget.mjs both tiers; all 20 golden frames on d and p from HEAD vs change. The deep frames are
  bit-stable; storm-front and sunset-sea are noisy run to run.

## Next 3, biggest first
1. The upper twin batching above (about 100 draws back on islands, both tiers).
2. Site far-LOD by distance to the nearest point is too conservative for big sites. In the Shell Dunes view,
   Throne (165k) and Lanternroot (152k) stay near at about 170 m (src/render/sites.ts farSwap, FAR_SITE). Changing it
   changes the look, so it needs a blind comparison.
3. The beacons site (r 189, 57k) and other sprawling sites are never far-swapped or culled in parts. Split them by
   cell like cells.ts (src/render/sites.ts buildSites; `bs.radius < 150`).
Tools: a per-object triangle breakdown is scratchpad/by.js, run through a private budget.mjs `--by <dir>` hook
(not committed).
K5 note: with its Bonefields basin, tests/quests-content fails on shell_37 (61,27), too steep (told K5).

# Lane C handover (camera, traversal, physics, routes, HUD)

## Commits this session (all defect fixes, gated by tsc + vitest + snags)
- 9b897eb UNSTICK: a body wedged in the air in a crevice is set on open ground.
- 389d6be Low-tide whistle and boarding; zipline prompt; Z dives on desktop.
- cdebc6c Routes respect the Keep wall and its gates, decks and shoals; sea lanes turn.
- feddd11 Chase camera comes to one rest yaw at any frame rate (no flip).
- aaf07e4 Deep scatter colliders have rounded rims: Deep snags 11 -> 9.
- a1f1ca8 Hero stands and walks in a crease of two steep faces (Shell Dunes canyon).
- 0df8fe2 Only gentle creases (< 38 deg along the crease line): no gully climbing.
- 89b00ba Landings come ashore where the land climbs (Emberpeak landing).
- 19f9293 No walk up a bank from a shore spot (Forge riser shelf swims on).
- e0cf1b8 Deep walks go round site slabs, scatter rocks and steep faces (A*, 1 m grid).
- 9d67c36 Meadow stair slants across the camp bluff (lane KF2's proposal), w 1.1.
- 13c4599 Deep walks judge climbs between cell floors: never up a canyon wall.
- Reviewed W3's swell diff (8b47bee): slow pivot while riding, dt guard on float.

## Parked
- Shell Dunes canyon in the full snag world: walkLine stops at 25.8,-212,128.4
  (cause "land 40 deg", touching terrain only). The terrain-only rig walks it
  (game-player "a crease underfoot"). The difference is not found yet.
  Repro: laneC/priv/tests/scratch/cy.test.ts.
- Deep snags now 7 (ceiling 9): scatter 206.7,-138.8 and 220.1,-120.6 are
  knee-high walls (render/scatter.ts). Flat stops at -64,-64 and -152,-90
  are unexplained.

## Next 3
1. The canyon stop above: compare the rig (tests/game-player.test.ts rig) with
   tools/bots/snagwalk.ts buildSnagWorld at 25.8,128.4. Suspects: walkLine's
   2 m look-ahead steering in a 1 m V, or the crease test (physics.ts
   CharacterMover.move, CREASE_FACING / CREASE_TAN) missing a third contact.
2. Deep walk paths: 22 of 60 random blocked walks still fail, mostly ends
   against cliffs or rocks (ways.ts findDeepPath, DEEP_FREE, BODY_R). Snap a
   blocked end to the nearest open cell before A*.
3. Swimmer's lens near the water still steps to surf±0.3 at its own point
   (camera.ts ~line 300). Give it W3's seaFloor rise-fast/fall-slow if
   playtests show bobbing (W3 owns it and will ask first).

# Sky Reach: what a full remake bought

Paths are relative to `/Users/raynos/projects/game-demos/sky-reach-clean-room`.
I read documents, code and git, and viewed about 30 frames. I did not run or
hear the game, or see the R2 reviewers' own shots (kept outside the repo).

## 1. The room and its state

A flying-islands zone: hoverboard, wind rivers, a kite town (Kitewick) that
takes off, ten chapters, levels 1-12, 45 objectives.

- **Last game code:** `d5d15e8`, 17 Dec. Since then only media and docs; the
  last commits are the 30 s trailer (18 Dec).
- **Plan:** 31 of 35 items ticked (`NEXT.md`). Work stopped at the weekly usage
  reserve.
- **Owed:** 7C ordinary-play polish, 8A freeze, 8B independent and real-iPhone
  evidence, 8C decisions with Jake. All of `docs/BORROW-R2.md` is unbuilt.
- **Open bug:** Continue after a full browser quit sometimes restored an older
  save. R2 did not reproduce it, and did not rule it out.

## 2. What changed, and the scores

Commits `438ccb3..1d674b3`: town rebuilt as a flyable ship; new cast, enemies,
islands, foliage, wind roads, map and ending.

| Review          | Commit    | Who          |  All |   G |   P |
|-----------------|-----------|--------------|-----:|----:|----:|
| R1              | `7dfbbcf` | outside pair | 5.8  | 6.3 | 5.3 |
| V2-BASELINE     | `a13582b` | room's own   | 7.12 | 7.5 | 6.3 |
| V2-CANDIDATE    | `9c70aa4` | room's own   | 7.24 | 7.8 | 6.8 |
| R2              | `e932bcd` | outside pair | 6.82 | 7.2 | 6.0 |

- **The fair before/after is R1 to R2: 5.8 to 6.82.**
- **"Baseline" is not the before.** It was scored 518 commits into the remake.
- V2-CANDIDATE calls itself "internal agent observations". It scored an earlier
  build 0.42 above the outside pair, and 0.83 above on polish.
- Outside lanes scored separately, then a third merged. They read repo docs, so
  call them independent, not strictly blind.
- They hand-played levels 1-5 at most; later bands used fixtures, bots or
  workshop starts.

**Rows that moved (R1 to R2):** loading 0 to 7, chat 4 to 7, done-check 4 to 7,
hero model, biomes and bosses 6 to 8, first five minutes, core loop and camera
controls 5 to 7.

**Rows that did not:** composition 6, built well 5, combat animation 6, enemy
animation 6, economy 6, light 7, no-slop 6. **"Every seen m2 polished" fell from
7 to 5.** No row reached 9; fourteen reached 8.

## 3. Best rows and how they were made

- **Look, biomes (G1, G5: 8).** V1 and V2 frames are a real step: V1 Kitewick is
  plain huts on grass, V2 a timber market with signs, cloth and lit windows
  (`docs/media/golden/kitewick-square-l.jpg`; V1 via `git show ad83760:` same
  path). One rule held it: gold light, plum shade, cyan only for wind. All
  geometry shares one vertex format and material family.
- **Traversal (W7, M8: 8).** Wind is one data type that carries the player,
  draws the ribbons and feeds route guidance. Jake chose the handling by playing
  variants side by side.
- **Signature moment (W12: 8).** Minute one's toy kite returns as flying the
  whole town (`docs/media/features/casting-off-l.jpg`).
- **Hub and title (M3, U1: 8, both already 8 in R1), map (U7: 8).** The title is
  a live scene with a draggable kite (`docs/media/hud/title-p.jpg`).

## 4. Cost, breakage, and remake versus evolve

**Cost (verified in git):** 620 commits in about 22 hours. `src` grew from 111
files and 40k lines to 533 files and 109k; test files from 51 to 135.

**What it broke or left:**

- Triangles up 34-56% at matched views (`docs/look/PERFORMANCE.md`). GPU p95
  passes 16.7 ms in 9 of 12 samples on an M5 Pro. No phone figure exists.
- Traps R2 and the room found: the ledge under Kitewick, the board wedged for
  30 s under the Orchard bridge, market stairs that swallow players.
- The camera still enters scenery. Baseline frame
  `docs/reviews/baseline/captures/astra/hand/108-screen.jpg` is a phone screen
  filled with red cloth.
- State bugs: Continue drops the first-person weapon; Space closes the end card.

**Verdict: the remake won on looks and story, not on score per effort.** R1 to
R2 gains: Mossgate +1.31, Signal Dunes +1.16, Sky Reach +1.02, Pine Hollow
+1.02, Driftwood +0.88, Brasscap +0.65, Nalati +0.10 (I did not check how the
others were built). The pre-remake `BORROW-R1.md` projected 6.8 from a short fix
list; the remake scored 6.82. The rows holding polish down are edges,
collision, camera and hit weight. Attention went elsewhere: 272 commits touched
`src/world`; 53 touched the player controller, 10 physics and 9 the camera.

**For V3:** remake content and art where they are weak, but evolve and harden
one movement, collision and camera core first, then freeze it.

## 5. Five lessons for Driftwood V3

1. **Polish is the space between set pieces.** The room's own sums: the best row
   from each of the three leaders gives only 7.34, and 7.62 even with perfect
   framing, traversal and physics (`docs/V2-FULL-REMAKE-PLAN.md`). A 9 needs the
   7s lifted everywhere, plus zero traps.
2. **More surface lowers polish unless every surface is finished.** Set an area
   budget. No new place ships until it passes an orbit from below, behind and
   after a fall. Undersides got a dedicated pass (`docs/look/ISLANDS-V2.md`) and
   the low route still scored 5.
3. **A feature that exists can score as missing.** `src/game/game.ts:266-271`
   already has 45/85 ms hit-stop, and had it in V1; neither lane saw any. At the
   22-30 fps they measured, 45 ms is about one frame. My inference: judge by a
   frame-stepped clip (pose, recoil, bar drop), not by code.
4. **Test plausible mistakes, not the route.** Two full touch-bot campaigns (45
   of 45 objectives, about 27 minutes each) coexisted with traps that reviewers
   hit in minutes. Fuzz wrong turns, falls, early launches and stair sides.
5. **Let Jake choose feel early, and get outside scores mid-build.** Four
   side-by-side trials settled handling and light on day one. The outside review
   came after the budget was spent, so its fix list is unbuilt.

## 6. Portable pieces

Driftwood already has an unstuck watch, route graph, cloud field and hit-stop,
so those are left out. A quick grep there found nothing like items 3-5.

1. **Wind rivers:** `src/world/flow.ts` (240 lines; needs only three.js and a
   noise helper). Mouth easing, landing fade, bend look-ahead, lane priority.
   Suits sea currents and storm winds.
2. **Board handling as data:** `src/player/boardHandling.ts` (37 lines). Named
   tunes that can be A/B tested; apply to the Sandpiper and the manta.
3. **Foot planting:** `src/entities/movement/gait.ts` + `foot.ts` (425 lines).
   Stride follows real displacement, even on moving decks. Needs a rig adapter.
4. **Frame governor:** `src/render/governor.ts` (215 lines, pure logic). R2 notes
   portrait clarity suffers when it cuts resolution, so set a floor.
5. **Foliage:** `src/render/leafAtlas.ts` + `canopy.ts` (355 lines), baked leafy
   shoots. R2 still called some trees "card-flat"; treat as a start.
6. **Rock and wood surface:** `src/world/geology.ts` + `src/render/detail.ts`
   (331 lines). One bedding function drives both cliff cuts and shader; one
   four-channel texture covers stone, road and timber.
7. **Distance tiers in one draw call:** `src/world/artDistance.ts` (112 lines),
   with `src/util/meshBuilder.ts`. Drops whole decorations by range.
8. **Touch campaign bot:** `tools/playtest/campaign-touch.mjs` (1,617 lines).
   Real touches, no teleports. Room-specific; port the method, add lesson 4.

**Do not port the camera as is.** `src/player/camera.ts` sweeps carefully but
only against solid colliders, and the new island ornaments have none
(`ISLANDS-V2.md`). That may explain some clipping; I did not test it.

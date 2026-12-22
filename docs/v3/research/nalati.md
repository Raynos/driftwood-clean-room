# Nalati: what a huge V2 bought, and what Driftwood should take

Repo root `N` = `/Users/raynos/projects/game-demos/nalati-clean-room`.
"Verified" = I read the code, git, a GLB or a frame. Nothing was run.
R1 and R2 are the blind outside reviews: R1 at `62b9bfe` (1 Dec), R2 at
`08bc26a` (15 Dec). Gate 4 is the room's own judging.

## 1. State

- A Kazakh steppe zone about horses: 16 chapters, 44 places, 38 enemies,
  races, herding and a mounted final boss.
- Last work: a riding, browser and screens push and the R2 review (15 Dec),
  then a trailer (18 Dec, `0d90fa4`). No game work since R2.
- V2 is not shipped; it waits on Jake (`NEXT.md`). Real-phone play, frame
  rate and sound are unproven.
- Owed: `BORROW-R2.md` (11 fixes, 5 themes, projected 6.93). Of the room's
  27 quality bars one is met, by machine (`docs/LEDGER.md`).

## 2. Why V2 gained only +0.1

| Category  |   R1 |   R2 |
|-----------|-----:|-----:|
| Graphics  | 6.33 | 6.33 |
| Zone      | 7.08 | 7.17 |
| MMO       | 6.42 | 6.25 |
| Animation | 5.88 | 6.00 |
| UI        | 4.90 | 6.00 |
| Polish    | 6.33 | 5.83 |
| Overall   | 6.16 | 6.26 |

**The whole net gain equals the loading screen.** U2 went 0 to 6. With U2
held at 0, R2 is 6.16 (my arithmetic). Of 54 scored rows, 12 rose, 14 fell
and 28 stood still. The spend was 1,228 commits (460 touching `src/`) and
about 55,000 added lines in `src/` (verified in git).

Causes, strongest first. The facts are cited; the weighting is my reading.

1. **Work went to breadth, not to named gaps.** Six of R1's ten gaps
   return in R2: fights hidden in grass, no chat, snags, unseen
   happenings, brick barrow, HUD stacking. `src/world/barrow.ts` got two
   commits. V2 added five chapters, two camp moves and new activities;
   zone quests still fell 8 to 7.
2. **The plan was right, then dropped.** `V2-PLAN.md` sections 2 and 11
   said "bigger is not the cure" and finish one corner first. A day later
   `PUSH-24H.md` had five lanes, no bake-offs and reviewers only at the
   end; `REMASTER-ZONE.md` said "breadth first". 13 Dec had 684 commits.
3. **Failing its own gate stopped nothing.** At Gate 4 no bar satisfied
   both reviewers. Fixes were filed "fixed, unjudged", then Jake ruled
   the bars ship as short, with no more reviewer rounds.
4. **Checks proved the wrong thing.** The final gate passed 27 of 28, yet
   R2's bot flagged the lens on 249 of 104,842 and 637 of 77,366 frames,
   and riders still wedged.
5. **New bodies, old motion.** Hero model rose 5 to 7, but hero motion,
   combat animation and enemy animation each fell a point. The rider GLB
   has 66 joints and **zero clips** (verified). V1's 18-joint procedural
   animator still drives it (`src/actors/figure.ts:4-8`); its file gained
   only about 160 changed lines.
6. **New systems made new polish faults.** Mount opens Marat's talk; a
   race prompt steals "Get down"; "taken on the run" stalls at night.

Only the horse was deeply finished, and it gave the best rise: A8, 6 to 8.

## 3. The character pipeline

**What it is.** Headless Blender scripts and no generated meshes, in
`blender/` of the sibling repos `nalati-horse-clean-room` and
`nalati-rider-clean-room`, and `N/tools/beasts/room`. They make the cage,
weights, bakes and LODs, then a GLB; the game poses bones in code. The two
trial horse walks came from a CC0 clip and Muybridge plates
(`docs/CREDITS.md`).

| Body   | Joints | Near tris | GLB     | Maps on disk |
|--------|-------:|----------:|--------:|-------------:|
| Horse  |     58 |    13,915 | 0.47 MB |     ~0.67 MB |
| Wolf   |     32 |    13,914 | 0.85 MB |       2.0 MB |
| Rider  |     66 |    27,914 | 1.05 MB |       5.4 MB |
| Marat  |     67 |    13,727 | 0.70 MB |       3.4 MB |

Horse and beasts also have ~4k and ~0.9k levels. `public/bodies` is 75 MB.

**Phone cost** (no device measured): by summed map sizes an NPC is about
26 MB on the card and the rider 55 MB, so a phone holds three built NPCs
(`DECISIONS.md` ~2330). Riding memory on a desktop proxy is 1,177 MB
against a 1,200 cap.

**Quality, from frames I viewed.**

- *Horse: good.* Convincing at 5 m, with real gaits
  (`docs/look/horse/in-game.jpg`). The room reports foot slide under
  2 cm. Its own check still fails 21 of 36 skin regions.
- *Wolf: fair. Leopard: poor.* Plank legs and a mask face
  (`docs/look/beasts/`).
- *People: poor.* After six face rounds they are uncanny, with one shared
  head and mannequin shoulders (`docs/look/people/nose-round6.jpg`,
  `docs/look/zone/feast-seat1/board.jpg`). Jake on round 5: "better and
  worse". The simpler early face in `docs/look/rider/board.jpg` looks
  better to me.

**Should Driftwood use it?**

- **Hero and NPCs: no.** Driftwood's stylised cast already scores 7 for
  hero, enemies and NPCs in its R2; Nalati's score 7, 6 and 6. Semi-real
  heads would clash with its look.
- **Creatures: method only.** One hero creature, such as Skimmer, could
  get a sculpted cage, smooth weights, helper bones and three LODs in
  Driftwood's own shader. Trial one before any roll-out.
- **Spend on motion.** Driftwood's motion rows are all 6 (A2, A3, A5, A7).
  Nalati shows that a better mesh does not lift them. It never tried
  authored or captured human clips, so it says nothing about those.

## 4. Best rows and modules

R2 rows at 8: zone depth, bosses, non-combat activities, pillar, mounts,
title screen. No row reached 9.

Best idea: one verb, riding, taught early and paid off in the finale.

## 5. Five lessons for Driftwood V3

1. **Close the review's list before adding anything.** Put every R2 gap
   and fix on one page, each with a player-visible check. No new chapters
   or systems until all are re-judged.
2. **Finish one slice to 9 and let a fresh reviewer stop the spread.** If
   the slice is short, do not copy it. "Fixed, unjudged" counts as open.
3. **Animation is its own project.** Starts, stops, planted turns, slopes,
   weapon-specific swings, two hit poses and a death per family. Nalati
   had hit-stop in code (`src/game/fight-body.ts`) and reviewers still saw
   weightless blows: judge from video at play distance.
4. **Polish is interactions.** One owner for prompts, camera, HUD centre
   and collision, tested in combination: NPC plus mount, fight plus
   banner, cave plus boom.
5. **Have a person play early.** Jake's play notes on herding came on 15
   Dec, the last build day, and overturned a riding difficulty the plan
   and its tests had defended.

## Portable pieces

Paths are under `N`. I did not try porting any.

| # | Piece                            | Path                          |
|---|----------------------------------|-------------------------------|
| 1 | Foot-slide meter and gait strips | `tools/motion/`               |
| 2 | Distance-driven stride, planted  | `src/actors/gait.ts`          |
|   | feet, footfall events            |                               |
| 3 | Camera-only solids for props     | `src/play/lens-solids.ts`     |
|   | and tree crowns                  |                               |
| 4 | Stuck scan and lens gate; pair   | `tools/gate/stuck-scan.mjs`,  |
|   | with hand play                   | `tools/gate/lens.mjs`         |
| 5 | Clumsy-player tests: late, bad   | `tests/arcade-*.test.ts`      |
|   | input must win, idle must lose   |                               |
| 6 | Talk staging: shots, skip,       | `src/play/staging.ts`,        |
|   | break-off when a foe comes       | `src/play/stage-shots.ts`     |
| 7 | Browser guard and full screen    | `src/core/page-guard.ts`,     |
|   |                                  | `src/core/fullscreen.ts`      |
| 8 | Per-view instance culling        | `src/core/instance-cull.ts`   |

Take 1, 3, 4 and 5 first: they aim at Driftwood's 5.67 polish and its
animation rows. Piece 5 suits its unfair opening and bosses.

## Not checked

I watched no video, so motion judgements come from strips, scores and
code. I searched the large logs (DECISIONS, FEEL, V2-BUILD) rather than
reading them in full, and did not open INVENTORY.

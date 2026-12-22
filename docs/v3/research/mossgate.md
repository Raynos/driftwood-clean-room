# Mossgate Hollow: what Driftwood V3 should take from it

Paths are inside `/Users/raynos/projects/game-demos/mossgate-clean-room`
unless marked DW (Driftwood); stills are under `docs/media/`. I viewed 23
Mossgate and 12 DW images but no clips; motion claims are the reviews'.

## 1. What it is and where it stands

A lamplighter zone: land sleeps as pencil on paper, and each fire lit paints
it. 14 regions, 13 chapters, 17 enemy kinds.

Outside blind reviews (merged scores):

| Review (commit)  | All  | G    | W    | M    | A    | U    | P    |
|------------------|-----:|-----:|-----:|-----:|-----:|-----:|-----:|
| R1               | 5.76 | 5.67 | 6.17 | 6.33 | 6.12 | 5.10 | 5.17 |
| R2 (`f985a3c`)   | 7.07 | 7.17 | 7.33 | 7.25 | 6.88 | 7.10 | 6.67 |
| R3 (`ae09fae`)   | 6.94 | 7.17 | 7.25 | 7.17 | 6.88 | 7.20 | 6.00 |

- **Done last:** saves and Unstuck (`7d9ed0c7`, `b8ff8527`, `354d83a7`, 8
  Dec), then trailers (18 Dec). Those three are the only commits to `src`
  since R3.
- **Owed:** nearly all of `docs/BORROW-R3.md`. Still in HEAD: respawn falls
  back to `hollow_pond` (`src/sim/sim.ts:330`), and Mother Brindle's rude
  title (`src/data/roster.ts:94`), which R2 listed as fix-first. I found no
  commit that claims to seal the Long Stair hole.
- `NEXT.md` mostly dates from 4 Dec and is stale. No real iPhone was ever
  used; U4 and P6 are `?` in all three reviews.

## 2. Best rows and how they were made

No row has passed 8. R3's 8s: G1, G5, W2-W5, W12, M3, M4, M9, M12, A1, U1, U7.

- **G1 and W12, the waking land.** One live world map holds how awake each
  spot is (`src/world/maps.ts`). `lookPigment()` in `src/render/look.ts:31`
  mixes paper and paint from it, with a noisy front. Living things carry an
  `ALIVE` define and stay in colour (`src/art/rig.ts`). The look is
  also the quest and the boss rule.
- **G5, distinct regions.** Each has its own ground, tree and light, written
  as a palette table before building (`docs/LOOK.md`), then road earth and
  haze per region (`bd4dfa8`).
- **A1, hero, 7 to 8 between R2 and R3.** Face, eyes and blush painted on one
  curved surface (`src/art/lamplighter-head.ts`); mantle and scarf cut as
  cloth rows (`src/art/mantle.ts`).
- **A7, NPC motion, 5 to 7.** R3 credits talk poses, expressions, queues and
  walkers. Little life code changed, so part may be reviewer variation.
- **W5, Old Hush, 7 to 8.** Light, relight and defend a hearth mid-fight
  (`src/game/combat/hush.ts`).

## 3. Why ~900 commits did not raise R3

**Most were not game changes.** `f985a3c..ae09fae` is 922 commits. 627 touch
only `docs/`; 166 touch `src`. They added 1.04M lines of docs against 12,235
of source. The burst ran about 18 hours, 5-6 Dec.

**The review machine never accepted anything.** All 655 rows of
`docs/look/ledger.jsonl` read "diagnostic". The mega plan records 0 of its
required 20 loops. One loop called for 57,600 rendered views.

**The faults that held the score were left alone.** Between R2 and R3,
`src/data`, `src/sim`, `src/game/combat` and `src/audio` have zero changed
lines. R2's verdict said "fairness and flow, not looks" stop it. There is no
`ROUND-2.md`. The Long Stair hole, R2's gap 1, was reproduced again in R3 and
drove W10, P4 and P5 to 5. The fall in P accounts for about 0.11 of the 0.13
overall drop.

**Graphics stayed level: all six G rows are identical.** My reading:

- *The frames did improve.* Same camera, meadow at `01d4b2e` and at R3:
  `docs/look/gauntlet/benchmarks/meadow-awake-clean-control.jpg` against
  `docs/media/golden/06-meadow-awake-d.jpg`. Crowns, flowers, clouds and
  mountains are far better.
- *It swapped one 8 for another.* The R2 ink look was already an 8 in G1
  (`docs/look/ink/yard-d.jpg`).
- *The worst surfaces stayed bad.* Cliffs and caves got commits, but R3 still
  cites the Ford bank, quarry, bog slopes and caves
  (`golden/17-cold-hearth-d.jpg`: flat floor, black void).
- *G4 stayed 6* because it is camera work: missed scripted shots and phone
  fights.

**Animation cancelled out.** A1 and A7 rose; A4 fell 8 to 7 and A8 8 to 6
after the cast was resculpted (`78211c12`). `rig.ts` did not change. The cause
of the A8 drop is not proven.

**Self-scores ran high.** The room's own Codex critic gave 7.78 on
`e3844f1`; the outside review gave 7.07 the same day. Single rows also move
by 1 with no code behind them (W6, W7), so a 0.1 change is noise.

## 4. Its cel look against Driftwood's, from frames

**Mossgate is better at:**

- Foliage: layered leaf masses with lit tops and cool undersides. DW trees
  are smooth green blobs (DW `golden/castaway-camp-d.jpg`).
- Hero close-up: face, hair and cloth (`cast/hero-lamplighter-d.jpg`).
- Ground: flowers, worn road edges, dappled shade. DW sand is often empty
  (DW `combat/beach-band-p.jpg`).
- Night lamp pools on turf and walls (`golden/04-hollow-night-d.jpg`).

**Mossgate is worse at:**

- Large rock: cliffs are smeared streaks (`golden/08-bog-tor-d.jpg`,
  `zone/quarry-wide-d.jpg`). DW rock has stronger shapes but flat facets.
  Neither is solved.
- Below ground: black void, where DW's Deep has a lit water ceiling
  (DW `golden/shell-dunes-d.jpg`), though DW's is too uniformly blue.
- Colour control: lime-yellow grass dominates. DW's sea, sky and red-orange
  accents group more clearly.
- Clean finish: black shards by the yard wall in
  `golden/02-hollow-morning-d.jpg`.

## 5. Five lessons for V3

1. **Fix the review's fix-first list before any look work, and replay each
   item.** Mossgate shipped a known hole twice. DW's equivalents are the
   Trench route, the unbeatable bosses and Old Pincer (DW
   `docs/REVIEW-R2.md`).
2. **Raise the worst surface, not the best view.** Rank by area seen in play:
   for DW, rock faces, the Deep floor, the Trench and the palace. Do rock
   first; Mossgate offers no answer to copy.
3. **Budget animation as its own lane.** Mossgate's humans share 13 short
   coded clips, foes fade out instead of dying, and NPCs reuse talk poses.
   A 9 needs per-weapon chains, real deaths, hit reactions and trade idles.
4. **Keep the judging light.** Locked cameras, one outside blind review per
   milestone, a dozen played phone frames. Cap it at about 10% of effort.
5. **Tie the look to play.** The waking land is the one idea that lifts
   several rows. DW needs its sea or tide to change the world visibly and
   often.

I found no evidence here that any one technique reaches 9.

## Portable pieces

DW already has lamp map, contact discs, quiet HUD, notice lane, edge marks,
Unstuck and a snag walker. Mossgate's toon is a raw `ShaderMaterial`; DW's
extends `MeshLambertMaterial`. Geometry should port; shaders need rewriting.

| Piece                                  | Use in Driftwood             |
|----------------------------------------|------------------------------|
| `src/world/oak-crown.ts`, `crown.ts`   | Leafy crowns, near and far   |
| `src/art/lamplighter-head.ts`          | Hero face, hair, painted eye |
| `src/art/mantle.ts`                    | Cut cloth, scarf folds       |
| `src/game/fallframing.ts` (72 lines)   | Boss and hero kept in frame  |
| `src/game/combat/tells.ts` and test    | Wind-up floors, damage caps  |
| `src/world/road-verge.ts`              | Broken path and sand edges   |
| `lookPigment()` with `maps.ts`         | A world state you can see    |
| `tools/look/camera-lock.mjs`           | Same-camera before and after |

`fallframing.ts` shifts the projection, so it never moves the camera into a
wall. It landed before R3, yet R3 still saw Old Hush's defeat miss, so test
it on DW's bosses.

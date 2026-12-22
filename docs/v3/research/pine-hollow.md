# Pine Hollow: what Driftwood V3 can take from it

Repo: `/Users/raynos/projects/game-demos/pine-hollow-clean-room` at `66974ee`. Paths below are relative to it. "Verified" means I read the code, the git history or the frame. I ran nothing. I viewed 14 game frames, all shot on 4 Dec.

## 1. What it is, and its state

A misty pine forest with dwarven mines below and an elven town in the crowns, joined by rides. It has levels 1-15, nine main quests and first-person guns, in three.js + Rapier.

- **V2 was built in about 14 hours** (3 Dec 18:40 to 4 Dec 08:36, git log), then stopped on a usage limit.
- **Done since:** trailers, and a "never stuck" save and rescue rebuild (`c819ab9`, 8 Dec).
- **Owed:**
  - All of `docs/BORROW-R2.md`. I saw no commit for it.
  - Camera lane, stopped early: lens in a solid on 8 walk frames, 14 of 102 talk shots bad (lane's own count).
  - Flinch, carry, sweep and sit poses, whose code hooks exist undrawn.
  - Lodge at 677 phone draw calls against a ceiling of 330.
  - Any test on a real phone.
- **WebGPU spike:** `NEXT.md` says it lives on a local branch, but neither the branch nor commit `d891042` is in this clone. Treat the code as lost. `docs/REMASTER-PLAN.md` keeps the result: it worked, at 2.1-3.0x the CPU per render call.

## 2. The rounds

R1 and R2 are outside reviews (Opus + Codex + merger). The interims are the room's own, each by one blind Opus reviewer.

| Review     | Commit    | G   | W   | M   | A   | U   | P   | All  |
|------------|-----------|-----|-----|-----|-----|-----|-----|------|
| R1 merged  | `3602db8` | 5.8 | 6.1 | 5.4 | 4.3 | 5.5 | 5.3 | 5.40 |
| Interim R2 | `43ed911` | 5.8 | 5.4 | 5.4 | 4.6 | 6.7 | 5.0 | 5.56 |
| Interim R3 | `3566c94` | 5.8 | 6.0 | 5.9 | 4.9 | 6.5 | 6.0 | 5.89 |
| Interim R4 | `f98a55d` | 6.3 | 6.3 | 5.7 | 4.9 | 7.0 | 5.9 | 6.07 |
| R2 merged  | `035c546` | 6.8 | 7.0 | 6.9 | 5.9 | 6.4 | 5.5 | 6.42 |

What changed before each:

- **Interim R2** (177 commits): new colliders, enemy AI, rifle, hunter, animals, audio, performance.
- **Interim R3** (135): safe first minute, Continue fixed, camera pops 494 to 55, frame budget.
- **Interim R4** (85): crafting, caches, puzzles, boss length, hit-stop, rebuilt bear, stag and owl.
- **Final** (88): stagger, eight or more people per hub, camera kept off lanterns.

How the interims compared with the final:

- **The total was a good forecast.** Interim R4 gave 6.07; the final's Opus lane gave 6.18. Codex's 6.98 lifted the merge to 6.42. Like for like, V2 gained about 0.9: Opus 5.23 to 6.18, Codex 6.09 to 6.98.
- **Single rows were not.** Eleven rows moved by 2 or more. Up: M9 4 to 8, M3 5 to 8. Down: U3, U5, U10, P5. Part is real fixes, part reviewer spread, so do not steer by one reviewer's row score.
- **Polish barely moved:** 5.33 to 5.50 across 485 commits.

## 3. Best rows, and how they were won

Final 8s: G5, W2, W8, W11, M3, M9, M10.

- **W11 happenings:** a horn call with distance and countdown, a smoke column, hunters who answer, and failures that change the place (`src/game/happenings.ts`, `src/game/life/herald.ts`, `scars.ts`).
- **M3 hub:** interim R4 counted 2-4 people per hub and scored 5. The towns lane wrote a census, then gave each hub 8-11 people with two idles and a task loop (`docs/R4C-TOWNS.md`). The final scored 8.
- **M10 audio:** rebuilt by measurement. Each sound renders offline, gets a loudness target, and a script writes the trims. Reviewers scored coverage only; nobody has listened.
- **Collision:** a bot drives the real controller along every route. Road snags went 48 to 0, and all indoor routes and 35 arrivals are clean (`docs/SOLID.md`). P4 still rose only 3 to 5: reviewers stuck on a bridge edge and river banks, and the bot's off-road lines still showed 95 stucks.
- **Performance:** first frame 4.53M to 1.90M triangles and 767 to 339 calls on desktop, with image diffs at noise level (`docs/PERF.md`). P6 is still `?`: headless only.

## 4. What held it under 6.5

Final 5s: W10, A6, U3, U5, P1-P4.

1. **Finish swings within one frame.** I saw this directly. The Hollow King is a dark deer with flat neon-green antlers (`docs/media/combat/the-hollow-king-d.jpg`). The aimed lever rifle is a gold block filling the lower centre (`hud/aiming-d.jpg`). Mossfall's log has bare black spikes (`golden/mossfall-d.jpg`).
2. **People.** Stiff, near-identical bodies. In `hud/talking-d.jpg` Maren is small and blank beside a large post.
3. **Fights feel crowded despite a cap of two.** `src/game/ai/slots.ts` caps ordinary attackers, but bosses are exempt, and reviewers met four stalkers, a treant and two legends at once.
4. **Breadth beat finishing.** Camera and towns stopped unfinished, and stage 6 (the whole-game pass) was never reached.
5. **HUD noise:** the horn card and stacked toasts.

## 5. Five lessons for V3

1. **Polish needs its own stage and an exit test.** Adding systems raised W and M by about 1 and 1.5, and P by 0.2. Freeze content, then walk every place with a defect list until it is empty.
2. **Test where players stray, not just the route.** Run the bot along edges, banks, docks, stair lips and boat landings. Driftwood's P4 is also 5, for shore joins and the boat beaching.
3. **Turn each review complaint into a counter before fixing it.** The lens bot cut porch frames with the lens in a post from 269 to 2; the census did the same for hubs.
4. **The worst object sets the score.** Rank every hero, boss, held item and speaker at play distance, and fix from the bottom.
5. **Check findings against code, and keep docs true.** The review and `BORROW-R2.md` say the dodge sound never plays. `src/game/fight.ts:68` plays it, and did at the reviewed commit; `docs/AUDIO.md` was stale.

## 6. Portable pieces, in order

Driftwood already has attack slots, hit-stop, the rescue watch, world stamps and a headless snag audit (`tools/bots/snagwalk.ts`), so those are left out.

| # | Piece                | Where                              | For    |
|---|----------------------|------------------------------------|--------|
| 1 | Lens bot             | `scripts/lensbot.js`, `lens.sh`    | G4, P3 |
| 2 | Lens keep-clear list | `src/game/lensprops.ts`            | G4, P4 |
| 3 | Thin-post fade       | `src/game/occluders.ts`            | G4, M9 |
| 4 | Loudness pipeline    | `scripts/audio-measure.mjs`,       | M10    |
|   |                      | `audio-mix.mjs`,                   |        |
|   |                      | `src/audio/measure.ts`             |        |
| 5 | Step-round footing   | `src/game/footing.ts`              | P4, M8 |
| 6 | Walk grid for people | `src/game/life/walkgrid.ts`,       | A7, M1 |
|   |                      | `walkprobe.ts`                     |        |
| 7 | Hub census and plans | `scripts/hub-census.mjs`,          | A7, M3 |
|   |                      | `src/game/life/hubs.ts`, `town.ts` |        |
| 8 | Culling and batching | `src/world/lod.ts`, `batch.ts`,    | P6     |
|   |                      | `scripts/perf*`                    |        |

- **Effort:** 2, 3, 5 and 6 are mostly pure logic. 1, 4 and 7 are tied to this game's debug handle, sound ids or layout, so port the method and rewrite the hooks.
- **Piece 8 is headroom, not a fix.** Driftwood's review measured 114-186 draws in most views. Take it only if V3 adds much denser scenes.
- **Port 1 to 3 first.** Driftwood's review names the camera jamming into the hero's head, crates and palms (its gap 9).

## Not checked

Audio by ear, frame rate, any phone, and the reviewers' own captures, which are outside the repo. Lane numbers (lens, census, snags, triangles) are the room's own measurements.

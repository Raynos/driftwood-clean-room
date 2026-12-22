# Brasscap Mesa: what a Driftwood V3 can use

"R1" and "R2" are the outside two-reviewer reviews at `6bb9a5f` (6.17) and
`55cc218` (6.82). "Room critic" is the room's own blind agent. `B/` is
brasscap-clean-room, `D/` is driftwood-clean-room. I read files and viewed
17 frames on disk. I ran no game and no test.

## 1. What it is and where it stands

A western zone: mesa town, canyon, mines, 13 main quests, a train boss.

- **Last look work:** a two-day push, 347 commits between the reviews. The
  remaster was paused on 3 Dec, "not complete" (`B/docs/plans/`).
- **Since R2:** never-stuck saves, two mob-in-rock fixes, media tools, a
  trailer. No `ROUND-2.md` exists, so `BORROW-R2` looks unworked.
- **Owed (`B/NEXT.md`):**
  - 17 of 19 faults from golden round 8 (room critic 5.7);
  - all 27 faults from play round 3 (room critic 5.8 desktop, 5.9 phone);
  - 60 fps on a real iPhone, and Jake's sign-off.

## 2. What produced +0.65

My arithmetic from the merged tables: 27 rows rose, 2 fell.

| Category | R1   | R2   | Share of the +0.65 |
|----------|-----:|-----:|-------------------:|
| UI       | 5.40 | 6.70 |               0.22 |
| MMO      | 5.92 | 6.83 |               0.15 |
| Zone     | 6.92 | 7.42 |               0.08 |
| Animated | 6.12 | 6.62 |               0.08 |
| Graphics | 6.67 | 7.00 |               0.06 |
| Polish   | 6.00 | 6.33 |               0.06 |

- **Three missing things gave 0.20, about a third.** Title 2 to 8, loading
  3 to 6, chat and shop 4 to 7. Driftwood already scores 8, 8 and 7 there:
  not repeatable.
- **Fairness and life:** combat, feels alive and NPC motion each 4 to 6,
  systems 6 to 8.
- **The remaster bought little.** At least 129 commits are titled Base, Look
  or Light. Graphics added 0.06, and "look and feel" fell 8 to 7.
- **Noise is as large as the gain.** R2's two drafts were 6.52 and 7.17,
  also 0.65 apart.

## 3. Best rows, and how they were made

R2 gave 8 to light, distinct biomes, zone depth, quests, enemies, non-combat
activities, happenings, signature, hub, systems and title.

- **Method:** pure rule files with tests, then thin wiring. `NEXT.md`
  claims 1,387 tests pass.
- **Data tests act as design rules:** `bands.test.ts` (no foe two bands up
  within 120 m of an early quest step) and `hunts.test.ts` (enough quarry
  within 130 m of the marker).
- **Bosses tuned by a fair bot** without damage cheats. Boiler Bess went from
  5,780 to 4,250 HP and from x1.45 to x0.8 damage. The bot then beat her
  alone in 88 s but lost with her crew (`B/docs/round-1/combat.md`).

**Already in Driftwood:**

- `D/src/sim/combat/slots-logic.ts`: a credited port, extended with one
  attacker at levels 1-3, a rouse cap and a leash.
- `D/src/front/front-logic.ts`: same state machine, extended.
- Notice queue and quiet HUD: equivalents, credited to Mossgate.
- Fair bot, snag audit, planted feet (run and sprint only), see-through
  props: Driftwood has its own.

## 4. What held it under 7

1. **The lens.** R2's top gap: inside tents and porches, foe behind the hero.
   `D127.jpg` shows bare tent planes filling the left half of the frame.
2. **Unfair reads.** Three to four attackers at the Stranded Stage despite
   the cap of two; burrowed wyrms killed a geared level 8 in 12 s.
3. **Snags** on porches and fences (physics 5, unchanged from R1).
4. **A crowded phone fight:** 10 to 13 thumb buttons (HUD minimal 5).
   `P428.jpg` shows eight HUD groups above the hero.
5. **Cheap close-ups:** splayed box guns (`D272.jpg`), the Queen as pale
   boxes (`boss-silver-queen-p.jpg`), empty plain and slab mesas
   (`high-rim-d.jpg`), a shop with a blank half (`shop-d.jpg`).
6. **"Done" was not done.** The story bot passed all 13 quests, yet R2's
   assisted run stalled at Rosa and Wen until the save was reloaded. The
   camera lane reported foes standing beside the hero; two hours later the
   room critic still counted them hidden in 10 of 24 fight frames.

Driftwood beats Brasscap on "feels alive" (8 to 6), world systems (8 to 6)
and camera controls (8 to 7). Brasscap leads on "done" (7 to 4) and stability
(7 to 6). Those two rows are the whole polish gap, 5.67 to 6.33.

## 5. Five lessons for V3

1. **Finishability first.** Moving "done" from 4 to 9 alone lifts Driftwood's
   polish by 0.83. Fix the Trench route and the last two bosses before looks.
2. **Judge from recorded play, not posed frames.** The room's notes say
   its golden frames showed none of the first play bugs. Gate on counts: lens
   in solid 0, foe hidden 0, attackers over cap 0.
3. **A rule needs a check in the real game.** Unit tests passed while events,
   tents and burrowers broke the rule. Log violations in a
   15-minute run.
4. **Fix form in geometry.** Eight golden rounds, by my reading mostly
   shader and colour, ended at 5.7: "no shader gives rubble and ledges".
5. **Polish is the worst thing in each close-up.** Budget hands,
   held weapons, boss skin, contact shadows and empty panels as named work.
   No Brasscap row reached 9, so its methods are a floor, not a route to 9.

## Portable pieces, best first

"Missing" means no match by name or in the nearest files I read.

| # | Piece (under `B/`)                  | Driftwood today    |
|---|-------------------------------------|--------------------|
| 1 | `tools/look/firstplay.sh` and       | Bots and a still-  |
|   | `critic-play-brief.md`              | frame critic only  |
| 2 | `bandLeaks`, `eliteLeaks` in        | Missing            |
|   | `src/game/data/spawn-sites.ts`      |                    |
| 3 | `sideSwing`, `postHold`,            | Missing; its fight |
|   | `pickShoulder` in `camera-logic.ts` | camera sits behind |
| 4 | `src/ui/spread-logic.ts`            | Random jitter only |
| 5 | `src/game/stride-logic.ts`          | Missing            |
| 6 | `src/chars/stride.ts` and           | Feet planted in    |
|   | `tools/look/strip.mjs`              | run, sprint only   |
| 7 | `src/game/data/hunts.test.ts`       | Missing            |
| 8 | `src/world/rails-logic.ts`          | Missing            |

1. Plays six minutes through real input, on desktop and phone, onto contact
   sheets for a blind critic.
2. Should have caught Old Pincer beside the first boat quest's plank.
3. Swings the arm up to 0.62 rad so hero and foe stand side by side. Not
   proven: see section 4, item 6. Port it with a hidden-foe counter.
4. Keeps damage numbers and name plates from overlapping.
5. Steps round posts and corners. Physics still scored 5 with it, so
   pair it with Driftwood's snag audit.
6. The room measured sole slide at a walk falling from 84% to 3% of body
   speed. R2 still gave hero motion 6, citing turns, stops and landings.
7. Fails when a kill quest's marker lacks quarry nearby. R2 still found one
   marker between two packs, so also test the distance to the nearest foe.
8. Hip-high guards on deadly drops: they stop a sprint, a jump clears them.
   Lowest value for an island.

**Do not port:** rock shading (still reads as flagstones in
`main-street-d.jpg`), first-person guns, the desktop panel layout, or the
daily rules and late shop (Driftwood already scores 8 on reasons to return).

## Not checked

Sound, clips, frame rate, and whether R2's bugs still occur.

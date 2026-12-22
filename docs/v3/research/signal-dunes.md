# Signal Dunes: research for Driftwood V3

Paths are under `/Users/raynos/projects/game-demos/signal-dunes-clean-room`. R1 and R2 are the outside two-reviewer reviews (R1 at `5c25392`, R2 at `2cbb10a`). I viewed 16 images (some are contact sheets) and strips cut from two clips. I ran no game and no tests.

## 1. What it is, and its state

It is a 500 m desert MMO zone for levels 1-15. It has ten chapters, an oasis hub, a rideable worm and a final boss that is the skyline mountain.

- **Last code:** `b5521f8` (15 Dec), a pass on lock-on, touch, Chart and rescues. No `src` or `test` change since R2, only the reviews and a 30 s trailer (18 Dec).
- **Room's own claims:** 1,557 tests pass; 95 of 124 outcomes verified at `e147376`; 0 of 8 work orders closed.
- **Owed:** all of `docs/BORROW-R2.md`. First is an unaided run from level 1 to the credits. Also owed: real-phone play, five new players, two blind visual rounds, and a 5.3 MB main chunk.

## 2. What produced 5.94 → 7.10

| Category  |   R1 |   R2 | Change |
|-----------|-----:|-----:|-------:|
| Graphics  | 6.00 | 7.33 |  +1.33 |
| Zone      | 6.92 | 7.33 |  +0.42 |
| MMO       | 6.25 | 7.00 |  +0.75 |
| Animation | 5.50 | 7.25 |  +1.75 |
| UI        | 5.50 | 7.20 |  +1.70 |
| Polish    | 5.50 | 6.50 |  +1.00 |

**Much of the jump was filling holes from a low base.** (My arithmetic.)

- The loading screen (U2) went 0 → 8. That row alone is worth 0.13 of the 1.16.
- A7 NPC animation rose 3 points (4 → 7).
- Fifteen rows rose 2: G1, G2, G3, M1, M4, M9, A1, A4, A6, A8, U3, U5, U8, U10, P3.
- Seventeen rows did not move, including W10 built well (5), P4 physics (5), M8 movement (6) and M2 levels (6).
- U6 fell 7 → 6: no minimap on the phone.

**Plan steps that paid** (my link from commits to rows):
- Light, sky and far shadows, then authored geometry for the town, wreck, creatures and courier (G, A).
- Townspeople on jobs, and speakers who turn and gesture (A7, M1).
- A rebuilt HUD, Chart, Pack and chat (U).

**The headline idea paid least.** V2-PLAN centred on fighting on moving sand (`src/combat/wakes.ts`, 412 lines). W12 signature stayed at 8, and M7 combat rose only 5 → 6.

**Staffing.**
- The plan landed 13 Dec 04:46 and the main build ran to 14 Dec 06:41, about 26 hours.
- R1 to R2 is 1,178 commits, 384 of them merges, with +62,444 lines in `src` and +24,702 in `test`.
- Work ran on main plus `v2/combat`, `v2/story`, `v2/touch`, `v2/ui` and `v2/audio`.
- The stop rule guards "weekly Codex usage", so Codex probably built it. Commits from 13-14 Dec name no model.

**Gates.**
- Tests, type check and build in clean detached checkouts.
- Ten fixed 10-second gameplay takes per layout, with draw and triangle caps (184 / 671k on phone).

**What failed.**
- Work spread to every order before order 1 closed. The plan had said to finish one fight first.
- The blind visual gate and all human-play gates stayed open.
- The room's pilots read game state, so they passed where reviewers got stuck. Neither reviewer reached the ending unaided.
- The camera tests logged zero lens intersections in their cases. R2 still found it inside ribs, golems and boss rock.

## 3. Best rows

No R2 row is above 8. Nineteen rows score 8, none in Polish.

- **A4, A8 creatures (8).** Each has its own geometry, e.g. `src/render/creatures/shellBody.ts`. In `docs/look/critic/r28/chips.jpg` a whole shell plate tears off Old Clatter. It is the best hit in the room.
- **A1 hero (8).** `src/entities/travellingCoat.ts`, `humanoidKit.ts`, `cloth.ts`. Blue and gold reads well at phone size.
- **G1, G3 look (8).** Ledges are in the mesh (`src/world/rocks.ts`), with near and far sun shadows (`src/render/sunDepth.ts`). `docs/media/golden/first-sight-d.jpg` and `well-pool-d.jpg` hold up.
- **U2 loading (8).** `src/entry.ts` and `src/ui/arrival.ts` paint before the renderer loads. Driftwood already has 8 here.

## 4. What held it at 7.1

1. **Getting about (W10 5, P4 5, M8 6).** The camel snags on walls and fails a timed event. The route marker loops, and loose banks trap the player.
2. **Camera in tight places (G4 6).** The repair in `critic/r54/orbit.jpg` avoids clipping by looking steeply down, which leaves the hero small.
3. **Ordinary combat (M7 6, A3 7).** In `docs/media/clips/scimitar-fight.mp4` the hit is mostly numbers. The hero then stands in a neutral pose for over a second, under a "gathers to leap" caption that stays up.
4. **Foot contact (A2 6).** Weak on banks and ledge releases.
5. **Busy fight HUD (U3 6).** Sound captions sit mid-screen.
6. **Uneven finish.** Plain wild camels and jackals (`combat/skitterers-d.jpg`), flat dungeon walls, bare gates. In `features/imra-p.jpg` the speaker is not clearly framed.
7. **No proven ending (P7 6).**

## 5. Five lessons for a V3 aiming at 9s

1. **This recipe has a ceiling.** V2-RESEARCH claims no merged row above 8 in 648 entries across 12 sibling reviews. Breadth moves 5s to 7s. Averaging 9 needs rows at 9 and 10, so reach that on one fight and one street before spreading.
2. **Polish is the in-between.** Dunes added 62,000 lines and its physics row stayed at 5. Give collision, mounts, routes, prompts and camera their own lane from day one, with a veto.
3. **Gate on blind play, not pilots.** Use a fresh agent with only the screen and normal controls. Its first use here (`critic/r18`) quickly found a lamp blocking the view and misread buttons. Run it daily, and unaided to the credits.
4. **Judge ordinary seconds.** Pick random 10-second clips, not hero takes. Check starts, misses, recoveries and deaths.
5. **Make hits change the body.** The plate break beats any number popup. Give every common enemy a visible broken state, a directional flinch and its own death. Teach any signature mechanic in the first fight, or it earns nothing.

### Portable pieces

Most read a global `G`, so port the logic, not the file. Driftwood already has attack slots (`src/sim/combat/slots-logic.ts`), hit-stop, a camera boom sweep and foot planting in runs.

| Piece               | Path in `src/`          | Use in Driftwood    |
|---------------------|-------------------------|---------------------|
| Contact lease       | `enemies/tokens.ts`     | Slot held until the |
|                     |                         | last shot lands     |
| Attack footwork     | `combat/footwork.ts`    | Swings that travel, |
|                     |                         | swept by collision  |
| Shared pose keys    | `combat/duelPose.ts`    | Art and hitbox read |
|                     |                         | the same keyframes  |
| Sole planting       | `entities/`             | Feet on slopes and  |
|                     | `humanoidAnim.ts:938`   | moving supports     |
| Lock framing        | `entities/duelFrame.ts` | Keep hero and foe   |
|                     |                         | in frame            |
| Look-ahead boom     | `entities/cameraArm.ts` | Ease in before a    |
|                     |                         | wall, not at it     |
| Attack state on bar | `ui/attackRead.ts`      | Windup, danger and  |
|                     |                         | opening, by target  |
| Take harness        | `tools/look/lenses.mjs` | Fixed-clock takes,  |
|                     | (repo root)             | HUD and clean pairs |

Take the two camera pieces as ideas to test: this room's camera still scored 6. The strongest candidates are the contact lease, footwork and shared pose keys. They target Driftwood's weakest combat rows: M7 5, A3 6 and A5 6 (Driftwood R2).

**Not checked:** whether the tests pass today, sound, live frame rate, and how cleanly any piece ports.

# V3 lanes: how seven agents share one repo

The plan is `docs/V3-MASTER-PLAN.md`. Read sections 4, 5 and 8, then your own
lane below, then `docs/v3/research/driftwood-systems.md` or
`driftwood-look.md` (file and line for every known fault). Line numbers there
are from `b91469c`, so check them.

## Rules for every lane

- **Opus 5.6 only.** Never start a Fable agent. Do not start subagents.
- **Work in your own worktree.** Set it up once, from the worktree's root:
  `cp -Rc /Users/raynos/projects/game-demos/driftwood-clean-room/node_modules .`
  Never edit, stash or check out anything in the main checkout.
- **Push small, tested commits to `main`,** several a day:
  `git fetch origin`, `git rebase origin/main`, `npm run typecheck`, the tests
  your change touches, then `git push origin HEAD:main`. Never force. `main`
  must always build and run. Before a large merge, run the whole suite.
- **Stage by path.** Never `git add -A`, `git commit -a`, or `--no-verify`.
  End each message with these two lines:
  `Claude-Session: https://claude.ai/code/session_01RWPv9Mww27HfGJEuZUnp5M`
  `Assisted-by: Claude:claude-opus-5-6`
- **Own your files.** If you need a change in another lane's file, keep it
  tiny and say so in your handover, or message that lane.
- **Browsers are headless and muted, always.** One at a time per lane. Use your
  own dev-server port. Stop only processes you started; never kill Chrome by
  name.
- **The Mac is shared and busy.** Run vitest with `--maxWorkers=3`. Never judge
  a frame time or a wall-clock test while others run: count work instead.
- **Heavy jobs take a slot:** `tools/slot.sh <command>` for full test runs,
  browser shoots and Blender renders. Four run at once across all lanes. Close
  your browser as soon as you have your frames; never leave the game running.
- **Scratch** goes in the session scratchpad or `tmp/`, not in commits.
- **The story is being rewritten.** Do not polish quest text or build anything
  that only makes sense for one quest's current plot. Systems are safe.
- **Done means shown.** A fix has a test that failed before and passes now, or
  before and after frames you have looked at, phone and desktop. "Fixed, not
  judged" is open. Do not score your own look work; a fresh reviewer will.
- **Three tries** on any one look change, then drop it or write it up.
- **Keep a handover** at `docs/v3/handover/<lane>.md`: done with commit ids,
  open, traps, what other lanes must know. Update it with each push, so a
  fresh agent could take over. Markdown tables fit in 80 columns.

## Lanes and files

| Lane   | Owns                                                        |
|--------|-------------------------------------------------------------|
| ground | `src/world/ways.ts`, `src/game/{player,physics,boat,        |
|        | unstuck,camera,traversal}.ts`, new `src/game/shots/`        |
| land   | `src/world/{terrain,layout,sea,noise}.ts`, `src/sim/quests/ |
|        | positions.ts`, `src/game/world-stamp.ts`, saves,            |
|        | placements in `src/render/{sites*,scatter}.ts`              |
| combat | `src/sim/combat/`, `src/game/combat/`, melee in             |
|        | `src/game/actions.ts`, `src/data/roster.ts`                 |
| aim    | `src/game/input.ts`, and what it extracts first:            |
|        | `src/game/{aim,swim,cameraFp}.ts`                           |
| screen | `src/ui/`, `src/front/`, `src/sim/quests/engine.ts`,        |
|        | `src/game/life/`, `tools/polish/`                           |
| hero   | new `src/render/chars/`, `public/chars/`, `tools/blender/`  |
| look   | `src/render/` light, ground, plants, rock, sea and sky      |

Later lanes: story, voices, music and cutscenes, led by the main session.

### ground
1. One walk map baked from the real colliders. Routes, townsfolk, the tracker
   and tests all use it. It replaces the hand-made graph and straight walks.
2. Fix-first 10: 0.5 m steps, 45 degree slopes and docks without a jump; every
   allowed snag in `tests/snags.test.ts` gone.
3. Routes that include sailing and a dive leg, so the Trench has a real route.
4. Fix-first 9: the boat never stuck over 2 s, on any coast, at low tide.
5. The camera eases in before scenery and is never inside a solid. Add an
   in-solid counter that the polish run can read.
6. One camera director in `src/game/shots/`, replacing the eight writers of
   `cam.shot`: cuts, moves, actor marks, subtitles, phone portrait framing,
   hold to skip, world and tide held, one guaranteed clean-up, hero safe.
   Study Nine Dragon's scene player for the shape of it.

### land
1. Island-relative positions for everything on an island, with no change to
   where things stand (prove it with a test).
2. Kind saves: a moved world puts the player on the nearest safe floor. V2
   saves start again, with a clear message.
3. Islands in grey (plan 5.9): Driftwood grows north and north-east,
   Lighthouse west and north, new land at the Shoals bared by the tide, a
   jungle inside Mossback, a back street and harbour at Port, more stilt
   houses at Stiltwick. The map stays 500 m. Nothing may block a sea lane.
4. A top-down map picture and eye-level frames of each, for Jake.

### combat
1. Make the test bot honest: real dash length under water, heal wait, breath,
   Old Hunger included. Share one set of constants with the player.
2. Plan 5.3: visible freeze on both bodies, camera-facing swings, freer feet,
   attacks held through a roll, no snap through walls, then counters, swap
   strikes, breaks and finishers.
3. Easy, normal and hard. Normal first: a fair player wins within 3 tries, in
   2 to 4 minutes. The `screen` lane builds the menu for it.
4. Fix-first 5, 6, 7 and 8, and a wind-up on every hit. Each boss
   over-commits once per phase for 2.5 s.
5. A rhythm, combo and finisher for each of the six weapons (timing and rules;
   the final animation comes from `hero`).

### aim
1. First push, within the hour: extract gun aim from `actions.ts`, swimming
   from `player.ts` and the first-person view from `camera.ts` into your own
   files with no behaviour change, so the other lanes can work freely.
2. Plan 5.4 in full, with three feels to choose from by URL flag.
3. Plan 5.5's controls in full, and fix the C and Z tip. Add sea currents as
   a system; `land` places them.
4. Settings values for aim speed, aim help, field of view, invert and gyro;
   `screen` draws them.

### screen
1. `tools/polish/`: one command that measures the section 4 table and writes
   a report. Run it on `b91469c` first and commit V2's numbers.
2. Fix-first 2, 3, 4 and 11. Every giver talkable in every weather and state,
   every marker reachable, tested for all of them.
3. The Trench buoy and tracker legs, on top of `ground`'s route.
4. HUD: one quest chip, one toast, health in fights, 7 thumb buttons at most,
   folded chat, area rings on both maps, map shows height.
5. The settings and difficulty menus, subtitles with a size setting.
6. A Restart after the ending, and stats explained.

### hero
The test that decides the method: one hero, about 25 clips, in the game.
1. Prove the path end to end with a plain figure: Blender in background mode,
   skeleton, clips, GLB, loader, blend tree, foot planting, gear sockets.
2. Then the real hero from the pictures in `docs/v3/art/hero/` (they land
   while you work). Taller, teen anime proportions, spiky hair, neckerchief,
   sailor clothes, real hands, cloth and hair that move, a drawn face that can
   act and move its mouth. Never semi-real.
3. 6 to 12k triangles on the phone, about 1 MB of texture. Behind a URL flag
   until it wins a blind pair against today's hero.
4. Write down the method and its real cost, so the cast can follow it.

### look
1. Plan 5.1 item 1: clean violet shadows, no crushed black, leaf dapple.
2. Ink that follows objects, not dunes. Hits stop turning foes white.
3. Leafy trees and bushes, painted ground that matches them.
4. Painted foam and calmer near water, at no more cost than today.
5. One real cliff at Port Barnacle, as the test for all cliffs, and real
   horizon islands.
6. A colour script: one palette per place and time, the Deep first.
Judge every change on phone and laptop, and stay inside the budget file.

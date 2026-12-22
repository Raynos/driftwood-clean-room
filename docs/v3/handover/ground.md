# Handover: the `ground` lane

## Done

**Camera: never in a solid** (`src/game/camera.ts`, `src/game/lens.ts`).
Every sweep starts at the hero's chest, goes up to the pivot, out to the
shoulder, then back along the boom. The boom looks 0.55 s ahead and comes in at
11 m/s. Old and new rig, same play, six seeds, 167,040 frames each, headless:

| Frames                    |   Old |   New |
|---------------------------|------:|------:|
| Lens inside a solid       |   966 |     0 |
| Near plane cuts a solid   | 1,267 |     0 |
| Lens cuts (over 25 m/s)   | 2,392 | 1,129 |
| Lens on the hero, desktop | 2,644 | 2,247 |
| Lens on the hero, phone   |   712 |   980 |

Trunks and posts up to 0.6 m round are left out of the first two rows: they are
not drawn near the lens. They are counted apart, as `thin`.

**Boat: never stuck** (`src/game/boat.ts`, `Systems.steerToward`). Driven aground
round every island at low tide, then steered off: every bearing, two run-ins,
five headings, only where 20 m of the heading is clear water.

| Runs held over 2 s       |          Old |        New |
|--------------------------|-------------:|-----------:|
| Bad / all                | 647 of 3,778 | 0 of 3,145 |
| Longest without a metre  |       6.42 s |     1.82 s |

The land changed between the two (Driftwood and Lighthouse grew).
`BOATCOAST=1 npx vitest run tests/game-boat-coast.test.ts` runs them all.

**The walk map** (`src/world/walkmap.ts`, `Physics.walkProbe`). Half-metre cells,
every floor, islands and Deep, baked in the game from the placed colliders.
`tests/walkmap.test.ts` walks 300 random paths with the real mover: none of 150
fail on the islands, 2 of 150 in the Deep (the Fleet's hull at 12.2,-98.8, and
101.2,-57.3).

**Routes, tracker, villagers on that map** (`f6fb5a9`, `2120b99`). Routes have
sail and dive legs and use the bell: camp to the Trench is "Sail to The Trench,
dive to The Sunken Palace". The arrow's metres follow the way's turns.
Villagers walk round what stands in the way: 75 steps inside a solid before, 9
after, in 600 s of rounds (`tests/folk-reach.test.ts`).

**The feet** (`src/game/physics.ts`, `CharacterMover`). Three causes of stops:
a body closer to a wall than the controller's 2 cm skin could not move at all;
one 2 m facet over 50 degrees stopped a walk up a gentler hill; and repeats of
one wall hid the wall across a gully. The audit now uses the solids the browser
builds, and calls a leg fair only where the body fits.

| Snags                        | Old feet | New feet |
|------------------------------|---------:|---------:|
| Islands, the audit's grid    |        3 |        0 |
| Deep, the audit's grid       |        7 |        0 |
| Islands, a grid not tuned on |        4 |        2 |
| Deep, a grid not tuned on    |       17 |        4 |

The first two "old" counts are from before the fair rule was tightened. Cliffs
over 50 degrees that can be climbed: 14 before, 15 after, of 1,667.

**The camera director** (`src/game/shots/`). `game.director` is the one writer of
scripted shots; `cam.shot` is left for the console and tools, and a test fails
if any other file in `src` writes it. Scenes are data (`SceneDef`): shots, moves,
marks, subtitles, a name card, hold to skip, world and tide held, hero safe, one
way out (`stop`). The sail-in and the bosses' entrances run on it.
`tests/shots.test.ts` (36 tests).

## Open

- Camera: cuts are halved, not gone. On the phone the lens is close on the hero
  more often than before (0.6% of frames against 0.4%). Not looked at in a
  browser yet. Scripted shots, the boat and rides are not in the bot's play.
- Six snags on the second grid, listed by `tools/bots/snags.sh`. Ceilings for
  it are `OFF_GRID_CEILING` in `tests/snags.test.ts`.
- Routes are ready 19 to 32 s after load on a busy Mac. Until then the arrow
  points straight at the goal.
- `tools/bots/story.js` was moved to the new routes and has not been run.
- Director: Old Hunger's shot, talk, title, ending, lift and Maelstrom shots go
  through it but have not been looked at since. Hold to skip: tests only.

## For other lanes

- `game.walk` is the walk map: `path`, `ground`, `joined`, once `done`.
- `buildWays(T, flights, map)` takes the map, or null for built ways only.
  `Ways.route` takes a `budget`; `thinking` says it needs another call.
- `Folk.path` is the villagers' way round, set by `life.ts` once the map is done.

- `screen`: read `game.cam.solid` in the polish run: `frames`, `inside`,
  `clipped`, `thin`, `secs`, `longest`, `spots`; `reset()` starts it again.
- `CameraRig.tooClose` leaves the hero out of the frame when the lens is on him.

- A scene holds the world with `player.held` and `env.held`. Do not use
  `player.setScripted(true)` for one: foes drop the hero.
- `director.holds` says a scene has the screen (`hud.cine` does not).
- Files of yours I touched, small edits: `systems.ts`, `game.ts`, `hud.ts`,
  `intro.ts`, `ending.ts`, `title.ts`, `title.css`, `front.ts`, `setpieceFx.ts`,
  `env.ts`, `story/story.ts`, `.gitignore`.

## Traps


- `tests/camera-solid.test.ts` with `CAMSOLID=1` prints every cut and place.
- One short seed swings the "lens on the hero" count twofold. Compare several.

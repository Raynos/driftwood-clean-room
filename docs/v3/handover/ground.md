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
fail on the islands, 3 of 150 in the Deep.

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
- Routes, tracker and townsfolk still use the old graph; the walk map is next.
- Snag ceilings are still 6 (islands) and 9 (Deep).
- Director: Old Hunger's shot, talk, title, ending, lift and Maelstrom shots go
  through it but have not been looked at since. Hold to skip: tests only.

## For other lanes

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

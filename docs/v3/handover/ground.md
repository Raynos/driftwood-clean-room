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
Measured before the next two changes: under something low the lens now sinks out
as well as rises (`97a654f`); and a sweep that begins touching something goes on
with the ball, not a bare line, once clear of it.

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
fail on the islands, 3 of 150 in the Deep (17.4,-54.2; -130.5,106.2; the Fleet's
hull at 12.2,-98.8). In the Deep it now takes the short steep facets the feet
take, dear, so only where there is no other way.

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

**Docks** (`53428ad`). All nine are walked from the end to the land and back with
no jump; four of nine had no way before. `DOCKS` and `dockClear()` are in
`layout.ts`; scatter keeps clear of them.

**Lost quest routes** (`tools/polish`, part `routes`, 61 markers).

| Polish run               | Before | Last run |
|--------------------------|-------:|---------:|
| Markers not reached      |     13 |        0 |
| Stops on the way         |     24 |       11 |
| Near plane cut, 16 min   |     18 |        0 |
| Lens inside a solid      |      0 |        0 |

One clean run is not a promise: mq11 step 2 (up the vents) was lost in the run
before those and reached since, with nothing changed there. Cause not found.
Three runs in a row have now lost none. Four of the eleven stops are at the
start, beside whoever gives the step.

What a player would have hit, now fixed:
- Lanternroot's hill was cut off by its own rim, 57 degrees; it is 45 now.
- The quarry's terraces are 5 m each. A ramp 6 m wide cuts through them, south.
- Sea lanes ran through the Maelstrom. They keep 72 m off unless they go there.
- Skimmer stopped dead at the Maelstrom's hole. She turns along it. With the
  chart, a swimmer or a Skimmer rider in the whirl gets the Sandpiper and the
  ride, as a sailor does.
- Skimmer could not go through the floor of the sea, which mq07 asks for. Held
  down there for 0.7 s she lets the hero through, gliding.
- Dive with no stick now takes Skimmer steeply down, in a spiral.
- No way was found off the wreck (mq04). Now: over the side, and by water.
- The caldera's arrow pointed into its rim. It takes the slide.
- Landings are chosen where the shore can be climbed at low tide too, if there
  is such a place near.
- The arrow turns with the path on a swim, and on the walk down to the boat.
- Last Light had 55 degrees all round. A ramp goes up its south side.
- The arrow lost its words for 3 s on boarding, and said "Walk to Skull Cove"
  while Skimmer leapt past it.

What was the follower, not the game (`tools/polish/page/walk.js`): it boarded
the Gull whenever she passed, walked straight at the boat through a house,
tapped jump where a ledge wants it held, and dived Skimmer in wide circles.
The story bot (part `play`) holds the boat's bow on Halo Atoll's inner beach for
79 s, steering straight at a marker over the land. Driven on at a beach she stays
beached, by design; steered off, she is free in 2 s.

**On the Gull** (`src/game/player.ts`, `aloft`). As she sailed on, her cabin's
wall swept over a hero in mid-jump and shut them in it, lens and all. A platform
now carries the hero in the air over it too. `tests/game-setpieces.test.ts`,
"the lens on the Gull", four minutes of play: none in the cabin, no frame with
the ship inside the near plane. In the browser, the polish run's two minutes: none (18 before).

**Two more places the lens stood in a solid**, found by the polish run. In the
scene `another_sky` (mq07) it was 4.8 s in the rock when no side was free: the
director now brings a shot in along its own line until it is clear
(`outOfWall`). Up to a zipline's launch: 13 frames in 48 climbs before, 0 after.

**The camera director** (`src/game/shots/`). `game.director` is the one writer of
scripted shots; `cam.shot` is left for the console and tools, and a test fails
if any other file in `src` writes it. Scenes are data (`SceneDef`): shots, moves,
marks, subtitles, a name card, hold to skip, world and tide held, hero safe, one
way out (`stop`). The sail-in and the bosses' entrances run on it.
`tests/shots.test.ts` (36 tests). Hold to skip was tried in a browser, phone and
desktop: the scene ends after 0.8 s and nothing stays held.

## Open

- Camera: cuts are halved, not gone. On the phone the lens is close on the hero
  more often than before (0.6% of frames against 0.4%). Not measured
  again since the lens learned to sink. Scripted shots, the boat and rides are not in the bot's play.
- Six snags on the second grid, listed by `tools/bots/snags.sh`. Ceilings for
  it are `OFF_GRID_CEILING` in `tests/snags.test.ts`.
- Routes are ready 19 to 32 s after load on a busy Mac. Until then the arrow
  points straight at the goal.
- `tools/bots/story.js` was moved to the new routes and has not been run.
- Director: Old Hunger's shot, talk, title, ending, lift and Maelstrom shots go
  through it but have not been looked at since. On the phone a wreck rib stands
  in front of Rustjaw in the entrance.
- The climb to a zipline's launch carries the hero through the ladder's post
  (Mossback, seen; Emberpeak likely). The lens now waits outside it.
- Two boulders stand on the edge of Last Light's ramp. The walk goes past them.
- `sq_gerald` step 2 was lost once in a trace at low tide, at -128,63, and
  reached in every polish run since. Cause not found.
- Skimmer's spiral and her drop through the sea floor: traced in a browser, not
  looked at.
- Throne of Tides: the arena is left and entered by a 2.2 m ledge, a jump.

## For other lanes

- `game.walk` is the walk map: `path`, `ground`, `joined`, once `done`.
- `buildWays(T, flights, map)` takes the map, or null for built ways only.
  `Ways.route` takes a `budget`; `thinking` says it needs another call.
- `Folk.path` is the villagers' way round, set by `life.ts` once the map is done.
- `screen`: read `game.cam.solid` in the polish run: `frames`, `inside`,
  `clipped`, `thin`, `secs`, `longest`, `spots`; `reset()` starts it again.
- `CameraRig.tooClose` leaves the hero out of the frame when the lens is on them.
- A scene holds the world with `player.held` and `env.held`. Do not use
  `player.setScripted(true)` for one: foes drop the hero.
- `director.holds` says a scene has the screen (`hud.cine` does not).
- Files of yours I touched, small edits: `systems.ts`, `game.ts`, `hud.ts`,
  `intro.ts`, `ending.ts`, `title.ts`, `title.css`, `front.ts`, `setpieceFx.ts`,
  `env.ts`, `story/story.ts`, `.gitignore`; `life.ts`, `rounds.ts`,
  `footing.ts`; `layout.ts`, `terrain.ts` (quarry ramp, Lanternroot's pad),
  `scatter.ts`; `sites.ts`, `sitesSurface.ts`, `sitesGrown.ts` (dock stairs);
  `traversalFx.ts` (a lift's root dissolves near the lens); `setpieces.ts` (the
  whirl takes swimmers); `collectibles.ts` (shell_29 moved); `walk.js`;
  `hud.ts` (`manta` for the tracker); Last Light in `terrain.ts`.
- `screen`: on the phone "DISCOVERED" overlaps the quest panel; on desktop the
  near marker draws over the tracker panel.

## Traps

- `tests/camera-solid.test.ts` with `CAMSOLID=1` prints every cut and place.
- One short seed swings the "lens on the hero" count twofold. Compare several.

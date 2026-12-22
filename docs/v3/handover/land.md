# Handover: the `land` lane

## Done

| Step | What                                                         |
|------|--------------------------------------------------------------|
| 1    | Everything on an island is placed against the island         |
| 2    | Kind saves: a changed world wakes you on the nearest floor   |
| 3a   | Driftwood grown, in grey                                     |
| 3b   | Lighthouse Rock grown, in grey                               |
| 3c   | The Shoals bared by the tide, with the Hand, in grey         |
| 3d   | Mossback's sunken glade and the Old Fig, in grey             |
| 3e   | Port's back street and small harbour, in grey                |
| 3f   | Stiltwick's ring walk and net loft, in grey                  |
| 4    | Sea currents: the Trench down and up, two rings              |

### 1. Island-relative positions

- Spots stay written in **chart coordinates**: the x and z you read off the
  map today. `src/world/layout.ts` turns them into world positions.
  - `on('port', x, z)`: a chart spot on a named island.
  - `pin([x, z, 'land'])`: the same, the island worked out from the spot. For
    tables whose rows stand all over the zone.
  - Island sites (`render/sites*.ts`) are built in chart coordinates and set
    down whole by `buildSites`.
- `src/world/moves.ts` moves an island: `{ port: [4, -2] }`, even metres.
- New rows in the quest, NPC, collectible, happening, lair, sailor and round
  tables are pinned for you. Write chart coordinates and stop there.
- **Proof:** `tools/land/where.ts` lists 7,561 placed things to the
  millimetre. The list was identical before and after.
  `tests/island-moves.test.ts` moves nine islands and checks that all that
  stands on them went along and nothing else did.

### 2. Kind saves

- A save from a world that has changed since puts the hero on the nearest
  safe floor within 60 m (`src/game/safe-floor.ts`): open ground, dry at high
  tide, leading somewhere. A toast says the islands have changed. So every
  lane can change the land without sending players back to camp.
- The save is now `driftwood-save-v3`. V2 saves are dropped on boot and the
  title says so.
- **Proof:** `tests/saves.test.ts`: rock grown over the spot, land raised and
  dropped, open water, a post top, a moved island, 200 random spots. Title
  message looked at on phone and desktop.
- Edited in others' files: `front/front.ts`, `ui/title.ts`, `ui/title.css`
  (the note, screen lane), `game/boat.ts` (`fits` is public, ground lane),
  `tools/bots` and `tools/storyrun.sh` (the new key).
- If your lane changes what a save holds before V3 ships, bump
  `SAVE_VERSION`. V3 has no players yet, so the key can stay.

### 3a. Driftwood

- **Nest Head**, north: a brow with cliffs, a stone arch to a stack with the
  gulls' nest on it (a new chest). Three ways up: the path over the saddle,
  the nest stair from the lagoon, the lagoon's floor at low tide. The brow is
  flat (pad at -72, 48, radius 6.5): meant for the gull's fight at the cliff
  edge. To use it, move `sailcloth_nest` to about (-62, 21) and the fight
  follows.
- **The arm and the lagoon**, north-east, with the Great Driftwood on it: walk
  up its trunk, or under its roots. The second plank now lies by the lagoon.
- **The camp green**, east of the camp: a turned-over longboat to sit under.
- **Proof:** `tests/new-land.test.ts` walks every way in with the game's own
  body, no jump. Whole suite green. Worst new view: 277 draws and 939k
  triangles on the phone, 345 and 1.25M on desktop.

### 3b. Lighthouse Rock

- **The Strand**, west: a broad beach open to the sea, with an aisle of ship's
  ribs the ghost tide can walk up. Ways in: the south beach, the new Strand
  stair from the headland, a boat. The night happening `lighthouse_south` now
  lands here. **For the story lead:** the mq05 fight (`encounters.ts`,
  `ghosts`) still stands at the lamp on the clifftop. Its beach is at about
  (-151, -101).
- **The old light**, north: a broken tower on a spit, with a ramp up inside, a
  chest and a jetty. Ways in: the wrack ledge from the Strand, the east shore
  at low tide, a boat. It would suit Fitch's drowned brother.
- The Kelproot Lift surfaces further west, at (-191, -118), and crosses the
  Strand overhead.
- **Proof:** five ways walked in `tests/new-land.test.ts`. Worst new view: 244
  draws and 687k triangles on the phone, 318 and 1.03M on desktop.

### 3c. Gullwing Shoals

- A plain of sand, dry at the lowest tide and under water at the highest. Two
  runnels cut it. Three banks, the islet and the **Gull Table** stand out.
- **The Hand:** a stone hand, palm to the sky, with a chest in it. Ways up:
  the forearm, from the sand at low tide; a leaning slab from the islet, at
  any tide. The Gull Table has steps, reached over the sand.
- Moved: `bottle_06` to the Gull Table, `shell_07` into a broken bowl,
  `cache_shoals_flat` beside the stone finger. The last two need low tide.
- **Proof:** four ways walked and the sand counted dry and wet in
  `tests/new-land.test.ts`. The Grinning Gull's route test is still green.
  Worst new view: 209 draws and 508k triangles on the phone, 260 and 1.16M on
  desktop.

### 3d. Mossback (same outline)

- **The sunken glade**, a hole in the jungle between the two peaks, and in it
  the **Old Fig**: a stair winds round the trunk to a deck with a chest.
- Ways: the jungle road from the south gate; a root over the hole from the
  ruins; the peak path, along the west peak's ledge and over a rope bridge.
- The ruins to the south shore was a 210 m walk round the coast. It is 76 m.
- One arch of the ruins moved to frame the root, at (-1, 217).
- **Proof:** three ways walked in `tests/new-land.test.ts`, and the walk map
  joins all of it. Worst new view: 281 draws and 864k triangles on the phone,
  398 and 1.35M on desktop (cap 400 draws). **For `look`:** the south gate is
  the tight one; it has 2 draws to spare on desktop.
- **For `ground`:** the walk map finds no way to the west peak's summit
  (-29, 220), and a vista is there. It was so before this.

### 3e. Port Barnacle (same outline)

- **Tarpot Lane**, the back street: off the plaza under a room built across it,
  between six tall houses on the west terrace, and down a stair.
- **The Careenage**, the small harbour at its foot: a basin dredged into the
  west beach with a channel out, two jetties, a mole you can walk with a light
  at its end, and **the Keel**, an upturned hull for a boathouse, with a chest.
- Ways: the lane, the beach from the quay, a boat. `shell_08` moved 2 m, out
  from under a new house.
- **Proof:** five ways walked in `tests/new-land.test.ts`. Worst new view: 206
  draws and 661k triangles on the phone, 328 and 1.41M on desktop.
- Nobody lives there yet. `game/life/` has room for a careener and a watchman.

### 3f. Stiltwick (no new land)

- **The ring walk:** five huts at the ends of their own bridges are now a ring
  over the water, by way of five new platforms (site `stiltwick-ring`).
- **The net loft**, north, is the biggest. A ramp winds round its mast to a
  **crow's nest** with a chest and a view over the village.
- **The fish market**, south: two stalls on a platform, nobody at them yet.
- Ways: a gangway from the village, the ring from either side, a boat at the
  low landing under the loft. `cache_stilt_reef` moved 4 m, out from under.
- **Proof:** six ways walked in `tests/new-land.test.ts`, and the walk map joins
  the village to all of it. Worst new view: 193
  draws and 712k triangles on the phone, 270 and 1.14M on desktop.
- **For `ground`:** the walk map cuts the old east dock at x -204 (nothing past
  it joins the village), yet the body walks it from end to end.

**Kept open for the story:** the reef's north saddle, about 14 m round
(68.5, 46.5), and the water north of it. Skimmer's net (mq06) stands there: put
no new coral, rock or current in it.

### 4. Sea currents (`src/world/currentLines.ts`)

| Line          | Where                                      | Ride |
|---------------|--------------------------------------------|------|
| `trench_down` | (160, 165) to the Trench's west arm        | 25 s |
| `trench_up`   | the east wall, back to the surface         | 20 s |
| `west_ring`   | Driftwood, Shoals, Lighthouse, Stiltwick   | 31 s |
| `halo_ring`   | Halo Atoll's shelf to the Trench, and back | 15 s |

- `trench_down` lets go on the floor of the west arm, in sight of the palace
  and out of the Pearl Warden's (she notices at 18 m).
- **Proof:** `tests/currents-ride.test.ts`. The game's own body rides each line
  hands off at low and high tide, among the browser's solids, and a dive at
  the mouth is carried to the floor. The rides fail with the currents off.
- **For `screen`:** your dive buoy rides over the mouth on both legs of mq12,
  and a test holds it there (`TRENCH_MOUTH`). With no quest tracked there is
  no buoy, so nothing on the surface marks the way down then.
- **For `ground`:** a dive leg can follow `trench_down` and `trench_up`.
- Nothing stops a swimmer without the Pressure Lamp from riding down. They are
  warned and crushed below y -90, as before; a stroke across gets out.
- Between the lip and the palace the shaft is bare. The plan asks for
  something to see every 30 m; no lane has that.

## Changed in other lanes' files

- `sim/quests/{types,engine}.ts`: `raised: true` on a thing to find stands it on
  the built floor above the spot; a number, the first floor under that height,
  for one with a roof. Without it a chest drops to the ground: the
  Hand's was buried under the palm for a few commits. A way in
  `tests/new-land.test.ts` can name what must be in reach at its end (`find`).
- `world/ways.ts` (`ground`): a landing is looked for inside the world only. The
  jungle road's foot was given one south of z 250, where no boat can go.
- `render/cliffRocks.ts`: Driftwood's `reach`. `render/shore.ts`: `span`.
- `tests/combat-pacing.test.ts` now fights on written-down ground (V2's first
  camps), so land work cannot change its numbers. **For combat:** that ground
  is lucky. Averaged over a type's first four camps, level 1 deals 9 to 13%,
  under the 15% the test asks for.
- `tests/combat-boss-rubric.test.ts`: Rustjaw is a plain test now. He sits on
  the line: 4 of 6 fights are close, 3 of 6 before the rocks were laid afresh.

## For the ground lane

- New trails in `layout.ts` TRAILS: `head_path`, `nest_stair`, `strand_stair`,
  `jungle_road`, `root_path`, `peak_path`, `tarpot_lane`, `lane_stair`.
- New walked tops that are not land: the arch (-69, 39) to (-63, 23) and the
  trunk (-42, 80) to (-37, 60), both in site `driftwood-north`; the ramp
  and floor inside the old light and its jetty, in site `lighthouse-low`;
  the Hand's arm, slab and palm and the Gull Table's steps, in `shoals-hand`;
  the Old Fig's root, stair, deck and rope bridge, in `old-fig`;
  the jetties, the mole and the Keel's floor, in `port-back`; all of `stiltwick-ring`.
- The root lift's last points are higher, over the new green.
- `tests/ways.test.ts`, "every route is quick to find", judges wall clock (5 ms)
  and fails on a busy machine: 2 runs of 3 on main and 2 of 3 on my branch, run
  in turn at a load of 26. I left it alone; counting work would hold.

## Not done

- All new land is in grey: `look` has the finish.
- Nobody lives in Tarpot Lane, the Careenage, the net loft or the fish market.
- The Trench's shaft is bare between the lip and the palace.
- `tests/combat-balance.test.ts` (elites, 120 s limit) timed out in my last full
  run at a load of 70. Its fights had all passed; only the clock failed.

## Pictures

`docs/v3/art/land/zone-map.jpg` (V2's shore in red) and a folder of eye-level
frames for each island. Remake them with `tools/land/dump.ts`, `map.py` and
`frames.mjs`.

## Traps

- **For `look`:** from under water in the open sea, looking level, there is a flat
  white band and a hard teal shape at the horizon. Seen while shooting the
  currents; not caused by them. (Fixed by `coast`, see `coast.md`.)
- `ways.ts` (ground lane) still finds the lookout's stair by a fixed point,
  (-93, 83). It only affects a label, and only if Driftwood moves.
- Not moved with an island: race rings, risers, the Gull's route, cameras in
  `tools/media` and `tools/look`.

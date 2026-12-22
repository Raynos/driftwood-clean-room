# Handover: the `land` lane

## Done

| Step | What                                                         |
|------|--------------------------------------------------------------|
| 1    | Everything on an island is placed against the island         |
| 2    | Kind saves: a changed world wakes you on the nearest floor   |
| 3a   | Driftwood grown, in grey                                     |
| 3b   | Lighthouse Rock grown, in grey                               |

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

## Changed in other lanes' files

- `render/cliffRocks.ts`: Driftwood's `reach`. `render/shore.ts`: `span`.
- `tests/combat-pacing.test.ts` now fights on written-down ground (V2's first
  camps), so land work cannot change its numbers. **For combat:** that ground
  is lucky. Averaged over a type's first four camps, level 1 deals 9 to 13%,
  under the 15% the test asks for.
- `tests/combat-boss-rubric.test.ts`: Rustjaw is a plain test now. He sits on
  the line: 4 of 6 fights are close, 3 of 6 before the rocks were laid afresh.

## For the ground lane

- New trails in `layout.ts` TRAILS: `head_path`, `nest_stair`, `strand_stair`.
- New walked tops that are not land: the arch (-69, 39) to (-63, 23) and the
  trunk (-42, 80) to (-37, 60), both in site `driftwood-north`; the ramp
  and floor inside the old light and its jetty, in site `lighthouse-low`.
- The root lift's last points are higher, over the new green.

## Pictures

`docs/v3/art/land/zone-map.jpg` (V2's shore in red) and a folder of eye-level
frames for each island. Remake them with `tools/land/dump.ts`, `map.py` and
`frames.mjs`.

## Traps

- `ways.ts` (ground lane) still finds the lookout's stair by a fixed point,
  (-93, 83). It only affects a label, and only if Driftwood moves.
- Not moved with an island: race rings, risers, the Gull's route, cameras in
  `tools/media` and `tools/look`.

# Handover: the `land` lane

## Done

| Step | What                                                         |
|------|--------------------------------------------------------------|
| 1    | Everything on an island is placed against the island         |
| 2    | Kind saves: a changed world wakes you on the nearest floor   |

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

## Traps

- `ways.ts` (ground lane) still finds the lookout's stair by a fixed point,
  (-93, 83). It only affects a label, and only if Driftwood moves.
- Not moved with an island: race rings, risers, the Gull's route, cameras in
  `tools/media` and `tools/look`.

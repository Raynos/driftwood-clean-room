# Handover: the `land` lane

## Done

| Step | What                                                         |
|------|--------------------------------------------------------------|
| 1    | Everything on an island is placed against the island         |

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

## Traps

- `ways.ts` (ground lane) still finds the lookout's stair by a fixed point,
  (-93, 83). It only affects a label, and only if Driftwood moves.
- Not moved with an island: race rings, risers, the Gull's route, cameras in
  `tools/media` and `tools/look`.

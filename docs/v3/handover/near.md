# Handover: the near lane

The world at arm's length, and the lens out of rock. Pairs of frames are in
`docs/v3/art/near/`: left is before, right is after, `-d` desktop, `-p` phone.

## Done

| Commit     | What                                                       |
|------------|------------------------------------------------------------|
| `e8bd6ba1` | Stone, hulls, glass and the Forge at arm's length           |
| `1873ccd9` | The first frame after a snap has a clear bearing            |
| `8e79b35a` | Rustjaw clear of the ribs; the hero no speck on a phone     |
| `5df4dded` | `tests/near.test.ts` and the tools in `tools/near/`         |
| `9986a675` | Emberpeak's pipes keep their count wherever the isle is     |
| `a08630ff` | A hero lost behind rock is found again by himself           |
| `a4862bfa` | The water round the Keep clears where the lens is on it     |
| `3a3eef2a` | The Marigold floods with water, not with white foam         |
| `364f4804` | A claw, sail or shroud against the lens dissolves           |

- **Teeth and hull:** the reef is split into blades, with cracks and tide weed.
  The Marigold has patches, barnacles, weed and a waterline (`hullDress.ts`).
- **Emberpeak:** the broad south columns are bundles of narrower pipes.
- **Forge:** the white boxes are a hearth with coals and hung swords.
- **Keep:** the "half-sunk signs" were a gull mark cut by the ground. It is now
  painted on the floor (`gullMark.ts`).
- **Falls:** less mist between the lens and the hero.

## The camera, measured

Frames in which the hero is out of the picture, or the lens is within 1.2 m of
him. `nearbase` is the tree before this lane.

| Where                              | Before     | After     |
|------------------------------------|------------|-----------|
| Warden, at the Trench wall, phone  | 473 of 780 | 65 of 780 |
| Warden, at the Trench wall, desk   | 211 of 780 | 36 of 780 |
| Rustjaw's fight, phone             | 344 / 6000 | 52 / 6000 |
| Rustjaw's fight, desktop           | 328 / 6000 | 0 / 6000  |
| Gull's deck, desktop               | 384 / 3000 | 150 / 3000|
| Gull's deck, phone                 | 0 / 3000   | 34 / 3000 |

- One run each, and a fight never plays out twice the same: trust the large
  differences only. The Gull on a phone did not get better by this count.
- The count cannot see rock or sail drawn in front of him. Look at the sheets.
- Swimming freely round the Warden (not at the wall) was no better: 26 frames
  before and 29 after on the phone, 0 and 29 on the desktop, of about 1,370.
- The views are in `tools/near/fights.json` (`wall` is the Trench wall). In
  `war` the first 130 lost frames are the Warden's own entrance, not a fault.

## Still weak

- **Marigold on the phone:** Kit is seen for most of the flood, but there are
  still moments, near the end in the hold, when the lens is against his back.
  The sea just outside her hull is still thick with foam.
- **Gull:** sails and masts away from the lens still cross the frame. On the
  desktop the lens still drops to bare deck for a moment beside the stair.
- **Trench wall on the phone:** at one crystal ledge he is still hidden.
- **Rustjaw:** when he stands right on the lens he is a ghosted shape over most
  of the picture. The hero is seen through him, but it is not pretty.
- **Kraken's Teeth** from across the sand changed little; the gain is close to.
- **Brakka's skin and hair** are only partly parted under the Deep's lamps.
- **Not done:** the full walk (item 8). Seen in passing and left: plain Palace
  columns, pale Lighthouse walls, a flat box round a faller over the Stormglass
  Quarry, dark triangles on Mossback.
- **Not measured since:** draws and triangles with `tools/look/budget.mjs`. The
  phone views shot for this lane were under 300 draws and 1.0M triangles.
  The wreck on a desktop was up to 1.46M triangles.

## Tried and dropped

- Pulling the shoulder in when the boom is short. It broke the test that the
  view comes to rest at one yaw at every frame rate (`camera-walls.test.ts`).

## Traps

- The boom is swept against solids only. The Deep's drawn shelves stand up to
  1.8 m proud with no solid, so they are their own mesh with the screen door
  (`terrainMesh.ts`). Anything else drawn proud of its solid needs the same:
  `toonMaterial({ screenDoor: true })`.
- `DOOR_NEAR` (`screenDoor.ts`) thins creatures from 3.4 to 1.5 m of the lens.
  The camera turns it off in scenes and in first person. A new creature
  material must take `DOOR_NEAR_CUT` as `foes/mat.ts` does. Rustjaw's and the
  Warden's close shots were looked at with it in, and their faces are whole;
  first person was only read in the code.
- `findHim` waits a quarter second, and never while the player is turning the
  view. Its speed is five times the usual swing, only while he is lost.
- `seaSurface.ts` keeps its own copy of where the Marigold lies (`WRECK_AT`).
  If `WRECK` in `setpieces.ts` moves or turns, change it there too.
- Emberpeak's pipe count divides by 1.93, not 2: at 2 the count changed when
  the island moved (`tests/island-moves.test.ts`).
- Two `shoot.mjs` runs into one `--out` folder overwrite each other's files.

## Files of other lanes that were changed

`camera.ts`, `director.ts`, `shots/stage.ts`, `shots/story.ts`, `kit.ts`,
`ship.ts`, `sitesSurface.ts`, `sitesDeep.ts`, `look.ts`, `toon.ts`, `vfx.ts`,
`worldFx.ts`, `cliffPaint.ts`, `cliffSkin.ts`, `descent.ts`, `actors.ts`,
`homesFx.ts`, `terrainMesh.ts`, `seaSurface.ts`, `setpieceFx.ts`,
`screenDoor.ts`, `foes/mat.ts`.

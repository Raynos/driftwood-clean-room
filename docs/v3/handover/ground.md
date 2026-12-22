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

## Open

- Camera: cuts are halved, not gone. On the phone the lens is close on the hero
  more often than before (0.6% of frames against 0.4%). Not looked at in a
  browser yet. Scripted shots, the boat and rides are not in the bot's play.
- Boat, walk map, routes, snags, director: not pushed yet.

## For other lanes

- `screen`: read `game.cam.solid` in the polish run: `frames`, `inside`,
  `clipped`, `thin`, `secs`, `longest`, `spots`; `reset()` starts it again.
- `CameraRig.tooClose` leaves the hero out of the frame when the lens is on him.

## Traps

- `tests/camera-solid.test.ts` with `CAMSOLID=1` prints every cut and place.
- One short seed swings the "lens on the hero" count twofold. Compare several.

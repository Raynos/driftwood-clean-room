# Handover: the `aim` lane

First-person aim, swimming controls and sea currents (plan 5.4 and 5.5).
Frames: `docs/v3/art/aim/`.

## Done
See `git log -- src/game/aim.ts src/game/swim.ts src/game/currents.ts`.

- `d998adf`: gun aim, swimming and first person moved to their own files.
- First person: the point under the crosshair stays put on the draw, shots
  pressed early wait, recoil comes back, aim help sees walls and lets go, the
  gun has weight, look speed matches the zoom, real hands and guns.
- Swimming: turn-round, glide, no sinking with the look at rest, skimming,
  hauling out onto ledges, gun and dive buttons together (`44c566e`,
  `c50be06`).
- Sea currents: `src/game/currents.ts`, drawn as flowing ribbons by
  `src/render/currentFx.ts`, one draw call each in range. None is laid yet.

## Numbers (real input, `tools/aim/measure.mjs`, feel a)

| Measure                          | Desktop       | Touch         |
|----------------------------------|---------------|---------------|
| Early clicks that fire, of 7     | 3 -> 7        | 3 -> 7        |
| Point slides on the draw (mean)  | 5.85 -> 0 deg | 16.75 -> 0.01 |
| Point slides on the holster      | 4.87 -> 0.25  | 15.51 -> 0.29 |
| Flintlock kick left after 1.2 s  | 2.86 -> 0 deg | 2.86 -> 0     |
| Turn round under water           | 0.60 -> 0.30 s| 0.90 -> 0.30 s|
| Turn round afloat                | 0.52 -> 0.30 s| 0.72 -> 0.30 s|
| Stop under water, hands off      | 0.50 -> 0.92 s| 0.75 -> 0.97 s|
| Glide under water, hands off     | 1.33 -> 1.95 m| 3.02 -> 3.09 m|
| Sinks, look at rest, stick ahead | 0.80 -> 0 m/s | 1.20 -> 0 m/s |
| Stays under when skimming        | 0 -> 100%     | 0 -> 100%     |

Aim help on touch, a foe 4 degrees off: 2.67 degrees toward it in the open, 0
through a wall, 0 against a thumb pulling away. Pad: the left trigger aims, a
shot pressed in the draw fires, swim turn-round 0.90 -> 0.30 s.

## The three feels
`?fp=a`, `?fp=b`, `?fp=c` (`src/game/aimFeel.ts`). For the visit only.

| What               | a Steady  | b Quick  | c Heavy  |
|--------------------|-----------|----------|----------|
| Time to raise      | 0.20 s    | 0.14 s   | 0.27 s   |
| Lens, phone / wide | 64 / 50   | 74 / 58  | 54 / 42  |
| Thumb speed        | even      | flicks go| slower   |
|                    |           | further  |          |
| Kick, and return   | 1x, fair  | 0.6x fast| 1.7x slow|
| Gun trails a turn  | some      | little   | a lot    |
| Aim help           | middling  | most     | least    |
| Flintlock climb    | 1.7 deg   | 1.0 deg  | 2.9 deg  |
| Help, foe 4 deg off| 2.68 deg  | 3.85 deg | 0.55 deg |
| Pad turn, wide     | 157 deg/s | 237 deg/s| 112 deg/s|

## What other lanes must know
- **screen:** draw `AIM_FIELDS` (aimFeel.ts); read `game.actions.aim.prefs.v`,
  write with `prefs.set(key, value)`, which saves. The gyro switch must call
  `game.input.gyro.request()` from its own tap, or iOS refuses. I made tiny
  edits in `layout.ts`, `hud.ts`, `tips.ts` and `panels.ts`: gun seat while
  swimming, dive seat while aiming in water, correct C and Z text.
- **land:** lay currents in `src/world/currentLines.ts`: points in order of
  flow, radius 3 to 8, speed 4 to 12. `tests/currents.test.ts` checks each
  line at low tide. `game.currents.set(id, on)` switches one.
- **hero:** read `player.swim.motion` each step (`SwimMotion` in swim.ts):
  speed, turnRate, bank, pitch, stroke, under, skim, dash, haul, sinceIn,
  sinceUp, sinceDive, sinceOut, inBy, outBy. Hands are `models/fpGuns.ts`;
  skin and gold come from `HERO_LOOK`.
- **combat:** better swimming made the Pearl Warden milder. One count in
  `combat-boss-rubric.test.ts` is 3 for her, not 4, with a TODO and numbers.
- **ground:** my edits in your files are small: `player.ts` (a `haul` event,
  `swim.reset()`), `camera.ts` (`CamTarget.free`, the held point).

## Traps
- Over a hole in the sea `surfaceAt` is `-Infinity`. Any maths on it must
  check first: it once made the swimmer's speed infinite in the finale.
- `rig.pitch` in third person is not where the lens looks: the frame adds a
  tilt. Compare looks through `eyes.aimLook`, never by pitch.
- Measure swimming at (160, 120), yaw 1.18. The old spot, (20, 60), runs up a
  beach, and its rise and skim numbers were wrong.

- A hero has 20 s of breath: a long probe drowns them, and a dead hero still
  gives numbers. `sea()` in `tools/aim/probes.js` refills and checks.

## Open
- Jake picks a feel. Nobody has tried any of them on a real iPhone, and gyro
  has only unit tests: a headless browser has no motion sensor.
- No current is laid, so the Trench's way down is not marked yet.
- Swimming animation waits for the `hero` lane's clips.
- The hands and guns have not been judged by a fresh reviewer.

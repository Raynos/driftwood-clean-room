# Handover: the foes lane

The creatures Kit fights, as sculpted, painted, hand-keyed bodies. People
(deckhands, sailors, captains) belong to the hero lane.
`?foes=old` brings V2's back, and so does a file that fails to load.
Frames: `docs/v3/art/foes/`: `*-pair.jpg` (V2 left or above, V3 right or
below, same place and lens), `*-phone.jpg`, `*-strips.jpg` (every clip).

## Done

| Creature       | Desktop | Phone | Files, phone | Clips |
|----------------|---------|-------|--------------|-------|
| Pearl Warden   | 12,156  | 5,856 | 463 KB       | 21    |
| Old Hunger     | 13,908  | 6,422 | 457 KB       | 25    |
| one arm (of 4) | 2,467   | 1,102 | 85 KB        | 8     |
| Rustjaw        | 9,416   | 5,092 | 358 KB       | 22    |
| Old Pincer     | 4,846   | 2,748 | 216 KB       | 19    |
| Sand Scuttler  | 3,010   | 1,682 | 124 KB       | 15    |

Every one is a single mesh: one draw, one more for its ink line near the
lens, one in the shadow map. Files are sent for at 95 m (60 for the crab, on
the way down to the Throne for Old Hunger). Nothing is loaded at start.

- **Pearl Warden:** a sea dragon in court dress, her pearl over the eyes.
- **Old Hunger:** an angler with a wreck on its back, a ship's lamp for a
  lure, and one eye sewn shut that opens only when it is stranded.
- **Rustjaw:** a hermit crab; the Marigold's bell is his shell. Shut, slam,
  spin and death are all the bell coming down over him, so `bossFx.ts` no
  longer draws its own bell once he wears this body.
- **Old Pincer:** a small king with one enormous fist; every attack starts
  with where he drags it.

## How it works

- `tools/blender/foes/build.py <name>` sculpts (signed distance fields in
  `sdf.py`, pulled to a mesh, cut down and unwrapped by headless Blender),
  paints in numpy, and writes `public/foes/`. `--clips` writes only the clips
  (5 s). `gang.sh <name> <dir>` makes a turnaround and strips, no browser.
- `shoot.mjs` stages a creature in the real game and prints a contact sheet:
  `tools/slot.sh node tools/blender/foes/shoot.mjs --id rustjaw --out a.jpg
  --cells "guard@0.6,atk:haul@0.75,stagger@1;hp=0.2" [--old] [--tier phone]`.
  It needs a dev server on port 5493.
- `crabs.py` builds any crab from a `Kind` (sizes, colours, hooks for what is
  its own); `crab_clips.py` has what every crab does.
- `src/render/foes/`: `load.ts` files, `mat.ts` the skin and its ink,
  `body.ts` the mesh, `player.ts` clips and flinches, `pick.ts` which clip
  the sim's state asks for, `view.ts` a creature, `hunger.ts` the last boss,
  `index.ts` the list (`FOE_LOOKS`): one line there puts a creature in.
- The atlas's alpha says how much a texel shines (over 0.78) and how early a
  wound opens there (under it). Bosses and elites crack open from two thirds
  of their health down and stand differently from half.

## For other lanes

- **combat:** each attack clip has two marks, the end of the wind-up and of
  the blow, and is stretched to your times; change them freely. A new attack
  id needs a clip `atk_<id>` (or its `anim` name), or `tests/foes.test.ts`
  says so. Rustjaw and Old Pincer now fill their radius; V2's did not.
- **story:** `vars.intro` 1 to 0 plays `enter`; at 1 it holds `mourn`.
- **A fallen boss** lies 2.3 s before it goes up (V2: 0.75 s).

## My edits in shared files

- `src/render/actors.ts`: `EnemyView.v3`, `wear()`, `s.e`, the time a body lies.
- `src/render/models/creatures.ts`: `CreatureInput.e`.
- `src/render/bossFx.ts`: leaves out what a V3 body has itself (pearl, eye,
  arms, bell).

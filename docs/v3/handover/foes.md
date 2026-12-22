# Handover: the foes lane

The creatures Kit fights, as sculpted, painted, hand-keyed bodies. People
(deckhands, sailors, captains) belong to the hero lane.
`?foes=old` brings V2's back, and so does a file that fails to load.
Frames: `docs/v3/art/foes/`: `*-pair.jpg` (V2 left or above, V3 right or
below, same place and lens), `*-phone.jpg`, `*-strips.jpg` (every clip).

## Done

| Creature         | Desktop | Phone | Files, phone | Clips |
|------------------|---------|-------|--------------|-------|
| Pearl Warden     | 12,156  | 5,856 | 463 KB       | 21    |
| Old Hunger       | 13,908  | 6,422 | 456 KB       | 25    |
| one arm (of 4)   | 2,467   | 1,102 | 86 KB        | 8     |
| Rustjaw          | 9,416   | 5,092 | 359 KB       | 22    |
| Old Pincer       | 4,846   | 2,748 | 218 KB       | 19    |
| Sand Scuttler    | 3,010   | 1,682 | 126 KB       | 15    |
| Barnacle Bruiser | 3,826   | 2,544 | 198 KB       | 15    |
| Puddle Jelly     | 1,756   | 986   | 71 KB        | 11    |
| Biscuit Gull     | 2,306   | 1,328 | 90 KB        | 11    |
| Lantern Jelly    | 2,884   | 1,390 | 117 KB       | 10    |
| Reef Eel         | 2,092   | 1,154 | 86 KB        | 10    |

Every one is a single mesh: one draw, one more for its ink line near the
lens, one in the shadow map. Files are sent for at 95 m (60 to 70 for the
small ones; on the way down to the Throne for Old Hunger). Nothing is loaded
at start.

Phone views at rest cost the same with these as with `?foes=old`: camp-chase
251 draws and 720k triangles (253 and 720k), shell-dunes 149 and 823k (the
same). Fights with a boss close by were not measured this way.

- **Pearl Warden:** a sea dragon in court dress, her pearl over the eyes.
- **Old Hunger:** an angler with a wreck on its back, a ship's lamp for a
  lure, and one eye sewn shut that opens only when it is stranded.
- **Rustjaw:** a hermit crab; the Marigold's bell is his shell. Shut, slam,
  spin and death are all the bell coming down over him, so `bossFx.ts` no
  longer draws its own bell once he wears this body.
- **Old Pincer:** a small king with one enormous fist; every attack starts
  with where he drags it.
- **Sand Scuttler:** fists up, a starfish for a badge. **Bruiser:** a reef for
  a hat and claws it keeps shut like doors, until it strikes.
- **Puddle Jelly:** a pool that swallowed a picnic and wears the umbrella.
  **Biscuit Gull:** a bandit with the last biscuit. **Lantern Jelly:** a paper
  lantern with a jelly in it. **Reef Eel:** a ribbon eel, all grin.

## How it works

- `tools/blender/foes/build.py <name>` sculpts (signed distance fields in
  `sdf.py`, pulled to a mesh, cut down and unwrapped by headless Blender),
  paints in numpy, and writes `public/foes/`. `--clips` writes only the clips
  (5 s). `gang.sh <name> <dir>` makes a turnaround and strips, no browser.
- `shoot.mjs` stages a creature in the real game and prints a contact sheet:
  `tools/slot.sh node tools/blender/foes/shoot.mjs --id rustjaw --out a.jpg
  --cells "guard@0.6,atk:haul@0.75,stagger@1;hp=0.2" [--old] [--tier phone]`.
  It needs a dev server on port 5493. `kill@0.3` strikes it down for real, so
  the throw and its own death are seen together; `;small=1` is a droplet.
- `crabs.py` builds any crab from a `Kind` (sizes, colours, hooks for what is
  its own); `crab_clips.py` has what every crab does.
- `src/render/foes/`: `load.ts` files, `mat.ts` the skin and its ink,
  `body.ts` the mesh, `player.ts` clips and flinches, `pick.ts` which clip
  the sim's state asks for, `view.ts` a creature, `hunger.ts` the last boss,
  `index.ts` the list (`FOE_LOOKS`): one line there puts a creature in.
- The atlas's alpha says how much a texel shines (over 0.78) and how early a
  wound opens there (under it). Bosses and elites crack open from two thirds
  of their health down and stand differently from half.
- A bone named `sq` is a sign, not a joint: its turn about x, over 90 degrees,
  is how far a soft body is stretched or squashed. `face.py` has eyes and lids.

## For other lanes

- **combat:** each attack clip has two marks, the end of the wind-up and of
  the blow, and is stretched to your times; change them freely. A new attack
  id needs a clip `atk_<id>` (or its `anim` name), or `tests/foes.test.ts`
  says so. Rustjaw and Old Pincer now fill their radius; V2's did not.
- **story:** `vars.intro` 1 to 0 plays `enter`; at 1 it holds `mourn`.
- **deaths (`fx/deaths.ts`):** you throw the small ones; their own death clip
  runs on top at 1.6 times its pace, so keep the throw's arc low.
- **Rustjaw at high tide** sits in his bell and can be seen (`vars.shell`).
- **A fallen boss** lies 2.3 s before it goes up (V2: 0.75 s).

## My edits in shared files

- `src/render/actors.ts`: `EnemyView.v3`, `wear()`, `s.e`, the time a body lies,
  and `hidden` (Rustjaw's bell stays in sight).
- `src/render/models/creatures.ts`: `CreatureInput.e`.
- `src/render/bossFx.ts`: leaves out what a V3 body has itself (pearl, eye,
  arms, bell).

## Not done

- V2 bodies still: snapjaw, pufferpop, the sharks, anglers and rays, skinks and
  hounds, snapvine, hawks and moths, abyss jelly, storm wisp, the deep's crabs
  (glow, cinder, stalker), and the bosses Moss King, Ember Tyrant, Hollow
  Mother and Gale-Rider. The crabs among them can start from `crabs.py`.
- A Puddle Jelly that runs back together does not show the second lobe V2 did.
- Rares are tinted gold like V2's, not painted anew.
- No outside review has judged these yet.

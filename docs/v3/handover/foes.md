# Handover: the foes lane

The creatures Kit fights, as sculpted, painted, hand-keyed bodies. People
(deckhands, sailors, captains) belong to the hero lane.
`?foes=old` brings V2's back, and so does a file that fails to load.
Frames: `docs/v3/art/foes/`: `*-pair.jpg` (V2 left or above, V3 right or
below, same place and lens), `*-phone.jpg`, `*-strips.jpg` (every clip).

## Done

| Creature         | Desktop | Phone | Files, phone | Clips |
|------------------|---------|-------|--------------|-------|
| Pearl Warden     | 12,156  | 5,856 | 470 KB       | 22    |
| Old Hunger       | 13,908  | 6,422 | 466 KB       | 26    |
| one arm (of 4)   | 2,467   | 1,102 | 85 KB        | 8     |
| Rustjaw          | 9,416   | 5,092 | 363 KB       | 23    |
| Old Pincer       | 4,846   | 2,748 | 222 KB       | 20    |
| Cindermaw        | 6,450   | 3,424 | 354 KB       | 20    |
| Hollow Mother    | 6,018   | 3,126 | 348 KB       | 22    |
| Greatmaw         | 6,590   | 3,504 | 263 KB       | 18    |
| Gale-Rider       | 4,688   | 2,666 | 253 KB       | 19    |
| Sand Scuttler    | 3,010   | 1,682 | 130 KB       | 16    |
| Barnacle Bruiser | 3,160   | 2,172 | 222 KB       | 16    |
| Cinder Crab      | 3,054   | 1,718 | 196 KB       | 16    |
| Glow Crawler     | 3,080   | 1,778 | 176 KB       | 18    |
| Hollow Stalker   | 2,840   | 1,576 | 160 KB       | 17    |
| Puddle Jelly     | 1,756   | 986   | 70 KB        | 11    |
| Lantern Jelly    | 2,884   | 1,390 | 117 KB       | 10    |
| Abyss Jelly      | 2,972   | 1,790 | 234 KB       | 12    |
| Stormglass Wisp  | 508     | 352   | 62 KB        | 12    |
| Biscuit Gull     | 2,306   | 1,328 | 89 KB        | 11    |
| Ash Hawk         | 2,316   | 1,358 | 106 KB       | 11    |
| Lantern Moth     | 2,082   | 1,266 | 121 KB       | 11    |
| Reef Eel         | 2,092   | 1,154 | 86 KB        | 10    |
| Snapjaw          | 2,188   | 1,290 | 92 KB        | 14    |
| Pufferpop        | 1,974   | 1,026 | 89 KB        | 13    |
| Tigerfin         | 2,602   | 1,576 | 110 KB       | 15    |
| Trench Angler    | 2,878   | 1,722 | 117 KB       | 14    |
| Kelp Stalker     | 2,460   | 1,482 | 125 KB       | 14    |
| Mossback Skink   | 2,922   | 1,640 | 158 KB       | 16    |
| Bone Hound       | 2,882   | 1,572 | 181 KB       | 15    |
| Snapvine         | 2,778   | 1,448 | 112 KB       | 14    |

Every one is a single mesh: one draw, one more for its ink line near the
lens, one in the shadow map. Files are sent for at 95 m (60 to 70 for the
small ones; on the way down to the Throne for Old Hunger). Nothing is loaded
at start.

Phone views at rest cost the same with these as with `?foes=old`: camp-chase
251 draws and 720k triangles (253 and 720k), shell-dunes 149 and 823k (the
same).

Close boss fights on the phone tier, the boss alone at 7 to 9 m in its guard
(Old Hunger at the wall with his four arms), beside `?foes=old`:

| Boss, close by | Draws V2 | Draws V3 | Triangles V2 | Triangles V3 |
|----------------|----------|----------|--------------|--------------|
| Pearl Warden   | 32       | 32       | 211,706      | 218,700      |
| Rustjaw        | 109      | 111      | 277,654      | 281,980      |
| Old Pincer     | 150      | 153      | 544,409      | 547,621      |
| Cindermaw      | 147      | 147      | 534,231      | 536,427      |
| Hollow Mother  | 147      | 146      | 534,843      | 535,739      |
| Greatmaw       | 146      | 147      | 535,355      | 536,591      |
| Gale-Rider     | 150      | 151      | 544,301      | 544,535      |
| Old Hunger     | 153      | 161      | 674,106      | 678,826      |

- **Pearl Warden:** a sea dragon in court dress, her pearl over the eyes.
- **Old Hunger:** an angler with a wreck on its back, a ship's lamp for a
  lure, and one eye sewn shut that opens only when it is stranded.
- **Rustjaw:** a hermit crab; the Marigold's bell is his shell. Shut, slam,
  spin and death are all the bell coming down over him, so `bossFx.ts` no
  longer draws its own bell once he wears this body.
- **Old Pincer:** a small king with one enormous fist; every attack starts
  with where he drags it.
- **Cindermaw:** a crab with a volcano for a hat and a furnace grin. **Hollow
  Mother:** a porcelain face that drops open, five lures, a veil, her eggs.
- **Greatmaw:** a flytrap king: petals for a mane, moss for a beard, two maces
  on vines. **Gale-Rider:** a hawk with a cloud for a mane and lightning wings.
- **Sand Scuttler:** fists up, a starfish for a badge. **Bruiser:** a reef for
  a hat and claws it keeps shut like doors, until it strikes. **Cinder Crab:**
  Cindermaw's child. **Glow Crawler:** a rhino beetle with a miner's gems.
  **Hollow Stalker:** two scythes and a lure.
- **Puddle Jelly:** a pool that swallowed a picnic and wears the umbrella.
  **Lantern Jelly:** a paper lantern with a jelly in it. **Abyss Jelly:** a
  lady of the drowned court, a sky sewn on her gown. **Stormglass Wisp:** a cut
  stone with a temper and six shards.
- **Biscuit Gull:** a bandit with the last biscuit. **Ash Hawk:** its crest is
  alight. **Lantern Moth:** four painted wings and a lit abdomen.
- **Reef Eel:** a ribbon eel, all grin. **Snapjaw:** underbitten and insulted.
  **Pufferpop:** a worrier; twice the fish when it swells. **Tigerfin:** a
  shark in a tiger's coat. **Trench Angler:** nearly all lid. **Kelp Stalker:**
  hangs on its tail being weed, then is a snake.
- **Mossback Skink:** a ruff, two toadstools, a leaf for a tail. **Bone
  Hound:** still wears the collar. **Snapvine:** ducks and its leaves shut.

### Reading the body, not the paint

`read.py <outdir> <creature...>` draws every wind-up in black, no floor marks,
from where the player stands, and scores how far its held outline is from the
guard's, from its nearest neighbour's, and for how much of the wind-up it is
plain. 76 of the 77 wind-ups of 29 creatures pass (over 0.35, 0.35 and 60%);
the Puddle Jelly's does not, because it squashes and the tool does not draw
that. Sheets: `art/foes/*-read.jpg`.

Struck and broken: a boss flinches by how much the blow took, 1.2 to 1.6 times
a common foe's; when one is broken or staggered it plays `fall` once (thrown
up, then down) before it lies in `stagger`.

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
  `--jobs file` shoots many sheets out of one browser, a line each.
- Families, each a `Kind` with outlines, colours and hooks for what is its own,
  and a file of what all of them do: `crabs.py` + `crab_clips.py`, `birds.py`,
  `fishes.py`, `beasts.py` (feet stay planted), `plants.py`. A new crab, bird,
  fish, beast or plant is about 40 lines.
- `src/render/foes/`: `load.ts` files, `mat.ts` the skin and its ink,
  `body.ts` the mesh, `player.ts` clips and flinches, `pick.ts` which clip
  the sim's state asks for, `view.ts` a creature, `hunger.ts` the last boss,
  `index.ts` the list (`FOE_LOOKS`): one line there puts a creature in.
- The atlas's alpha says how much a texel shines (over 0.78) and how early a
  wound opens there (under it). Bosses and elites crack open from two thirds
  of their health down and stand differently from half.
- A bone named `sq` is a sign, not a joint: its turn about x, over 90 degrees,
  is how far a soft body is stretched or squashed; `puff` the same for a body
  that swells all over. `face.py` has eyes and lids.
- `kit.py` bakes its own shade (7 s, no Blender, no slot) and scales the charts
  to fill the atlas, so the second batch is sharper for the same bytes.

## For other lanes

- **combat:** each attack clip has two marks, the end of the wind-up and of
  the blow, and is stretched to your times; change them freely. A new attack
  id needs a clip `atk_<id>` (or its `anim` name), or `tests/foes.test.ts`
  says so. Rustjaw and Old Pincer now fill their radius; V2's did not.
- **story:** `vars.intro` 1 to 0 plays `enter`; at 1 it holds `mourn`.
- **deaths (`fx/deaths.ts`):** you throw the small ones; their own death clip
  runs on top at 1.6 times its pace, so keep the throw's arc low.
- **Rustjaw at high tide** sits in his bell and can be seen (`vars.shell`).
- **combat, a red test on main:** `combat-followups` (the five lairs' echoes)
  fails since `e567890a`: the six seconds of peace after a boss falls also keep
  the next lair from waking. It passes with the combat files from before it.
- **A fallen boss** lies 2.3 s before it goes up (V2: 0.75 s).

## My edits in shared files

- `src/render/actors.ts`: `EnemyView.v3`, `wear()`, `s.e`, the time a body lies,
  and `hidden` (Rustjaw's bell stays in sight).
- `src/render/models/creatures.ts`: `CreatureInput.e`.
- `src/render/bossFx.ts`: leaves out what a V3 body has itself (pearl, eye,
  arms, bell).

## Not done

- **The Drowned Sentinel and the Coral Golem** are the hero lane's (its cast
  files); I never began them.
- **Cindermaw's new fight** (mend-play) was not on main yet: he has clips for
  claw, volley and eruption, and an opening lies in `stagger`. New attacks
  need clips in `tyrant_clips.py`.
- A Puddle Jelly that runs back together does not show the second lobe V2 did.
- Rares are tinted gold like V2's, not painted anew.
- No outside review has judged the second batch yet.

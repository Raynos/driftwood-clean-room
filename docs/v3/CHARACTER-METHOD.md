# How a V3 character is made

The hero proved it; the cast follows it. Everything is numbers in Python:
no `.blend`, no hand painting, no generated mesh. Look at
`docs/v3/art/hero/v3/` for what it gives.

## The path

1. **Picture first.** A sheet Jake has picked: front, three-quarter, back, head.
2. **Skeleton** (`tools/blender/chars/rig.py`). One set of bone names for all.
   A body is a dictionary of heights and lengths. Rest rotations are identity.
3. **Sculpt** (`hero_sculpt.py` on the kit in `mesh.py`). One function a
   garment: lofts for limbs and head, a smoothed quad cage for shirt and
   shorts, curved locks for hair, soft boxes for gear. Closed pieces turn
   themselves right side out. `lod` sets rows and columns.
4. **Fit** (`fit` in the sculpt). A short table carries sculpted heights to worn
   heights. Change proportions there, never in the garments.
5. **Paint** (`hero_paint.py` on `paint.py`). Every texel knows its place on
   the body, so folds, seams, stitches and wear are functions of place.
   Blender bakes occlusion once, in the background (`hero_ao.py`).
6. **Face** (`charMat.ts`, `faceRig.ts`). Drawn in the shader from 18 numbers.
   A new face is one `FacePlace`: eye, mouth and brow places and colours.
7. **Clips** (`clips_hero.py`, `pose.py`). Poses in shares of leg and arm, so a
   new body solves the same clips again. Contacts and strike marks are stored.
8. **Look, twice.** `strip.mjs` for the lab, `ingame.mjs` for the real game.

```
python3 tools/blender/chars/hero_build.py <outdir> --clips   # 20 to 90 s
cp <outdir>/hero* public/chars/
tools/slot.sh node tools/blender/chars/strip.mjs --char hero run:8@90,30
tools/slot.sh node tools/blender/chars/ingame.mjs run combo swim craft cost
```

## Cost of the hero

| What                      | Phone    | Desktop  | Today's hero |
|---------------------------|----------|----------|--------------|
| Triangles in the mesh     | 9,165    | 21,011   |              |
| Draws a frame, with sword | 4        | 5        | 4 on phone   |
| Triangles drawn, a frame  | 23,153   | 63,353   | 7,889 phone  |
| Body file                 | 274 KB   | 576 KB   |              |
| Atlas file                | 34 KB    | 65 KB    |              |
| Atlas size                | 768      | 1024     |              |
| Clips, shared             | 224 KB   | 224 KB   |              |

The mesh is drawn three times: body, ink hull (to 16 m) and shadow. The atlas
is not GPU-compressed: 3 MB on the phone and 5.6 MB on desktop once uploaded,
over the 1 MB aim. KTX2 would bring both under it.

## What the next character costs

Free: skeleton, solver, clips, animator, feet, springs, face, material, tools.
New: a body dictionary, garment functions (about 300 lines for the hero, many
reusable), a paint file (about 130 lines), a `FacePlace`, spring bones. The
hero took about nine builds to look at and correct. Expect fewer for one who
shares his garments, and the same for a new shape such as a skirt or a beard.

## The cast

One of the folk is Kit's drawing worn by another body (`cast.py`): a table of
heights, widths and limb lengths, the garments that differ, a paint function
(`cast_paint.py`), poses (`clips_cast.py`) and a drawn face whose place goes in
the GLB. To add a person: a `Figure` class, a `PAINT` entry, a `PEOPLE` entry,
the sheet in `docs/v3/art/cast/`, then their look in `FOLK` (`load.ts`).

```
python3 tools/blender/chars/cast_build.py nana <outdir> --clips  # 1 to 2 min
cp <outdir>/nana.* public/chars/          # not the .png nor ao-in.npz
tools/slot.sh node tools/blender/chars/strip.mjs --char nana sit_down:8@90,25
tools/slot.sh node tools/blender/chars/ingame.mjs nana throne
```

`--flat` skips Blender. `peek.py` draws a body beside its sheet in numpy, with
no browser: settle the shape and the paint there, the face in the lab.

`folk.ts` drives them: clips by the game's word for the pose, or by name for a
scene (`game.actors.folk('nana')?.play('offer')`, then `.release()`); planted
feet, springs, blinks, eyes on whoever is near, the mouth of whoever speaks.
Everybody has idle, idle_look, talk, walk, sit, sit_down and stand_up (Lumen,
who holds a staff, never sits). Files
are fetched when a person first comes within 130 m; V2's figure stands in
until then, and stays if the download fails. `?folk=old` keeps V2's.

Past 14 m a body draws its far model (`simplify.py`): a shorter index list over
the same vertices, so it costs its indices and no second mesh.

## The people Kit fights

The same bodies with a fighter's mind (`foe.ts`). Sculpt in `pirates.py` and
`captains.py`, paint beside them, clips in `clips_pirates.py` and
`clips_captains.py`. A figure is named for its look in `looks.ts`: the lost
sailor is `ghost`, Scuttle `captain`, Maw `admiral`. To add one: the figure,
its paint, its clips, the look in `FOES` (`load.ts`), a line each in `ARMS` and
`FACES` (`foe.ts`), and its wearer in `tests/chars-foe.test.ts`.

- **An attack's clip has the attack's id** from `defs.ts` and is keyed at that
  attack's own seconds. `marks=dict(wind=, hit=)` are the ends of the wind-up
  and of the strike; the driver pins them to the fight's clock, so a retimed
  attack still lands when its danger shape says. Later blows of a flurry sit
  at even shares between the two marks.
- Needed besides: idle, idle_look, ready, walk, run, hurt_a, hurt_b, stagger,
  dead. A body is cleared 0.75 s after it falls: be down by 0.55 s.
- `DRAWS` (`foe.ts`) swaps what the right hand holds during a clip.
- `FACE['mark']`: gap, gold, grill (all gold), patch, blank, glow.
- `APART` names pieces baked away from the body, or a scabbard prints its
  shadow on the coat it swings against.
- A bone in `EXTRA` that no name in `springs.ts` matches is not sprung: code
  moves it (Scuttle's hat).

## A crowd from one wardrobe

Past the first dozen nobody starts from nothing. `wardrobe.py` is a `Figure`
whose garments are methods: shirts, coats, gowns, aprons, boots, clogs, hats,
scarves, beards, buns, plaits, satchels. A person is a class of 5 to 25 lines:

- `PARTS`: the garments worn, by name, in order.
- `FIT_Y`, `GIRTH`, `HEAD`, `CHIN`, `ARM`, `LEG`: the body under them.
- `FACE`, `EXTRA`: the drawn face, and the bones that swing.
- a `wears(name, ...)` line of paint (`folk_paint.py`): skin, hair, a colour
  for each chart, and `aged`, `freckles`, `cheeks`, `shaven` or `tired`.
- a `person(name, stance, work, cheer, ...)` line of clips (`clips_folk.py`).

| File           | Who                                                   |
|----------------|-------------------------------------------------------|
| `villagers.py` | the thirteen of camp, port and Stiltwick              |
| `deepfolk.py`  | Mote, Flicker, Wick, Dim, Brakka: one Deep base       |
| `fighters.py`  | gunner, corsair, marine, sentinel, golem              |
| `sailors.py`   | the eight other players                               |
| `residents.py` | the nine of the new land                              |

`bodyOf(look, id)` in `load.ts` picks the body: a person's own id first, so two
who share a look in the quest data are not twins, then their look.

`cast_build.py <who> <outdir> --half --flat` paints at half size with no
Blender: settle a new person there, then build in full.

## For something that is not a person

These know nothing of a human body, so import them:

| File          | What it gives                                          |
|---------------|--------------------------------------------------------|
| `mesh.py`     | lofts, tubes, cages, `Body.grid`, weights, atlas pack  |
| `rig.py`      | `Skeleton`: names, parents, places                     |
| `paint.py`    | `Canvas`, `Brush`: strokes, stitches, noise by place   |
| `charbuild.py`| attributes, the Blender shading bake, atlas files      |
| `simplify.py` | the far model's index list                             |
| `glbchar.py`  | body and clip GLB writers                              |
| `peek.py`     | a preview in numpy                                     |

`pose.py`, `cast.py` and `clips_cast.py` assume two arms and two legs. In the
game `clips.ts` (`sample`, `Pose`) and `charMat.ts` are free of that too, but
`CharBody` hangs sockets on `foreL/R`, `handL/R`, `hips`, `chest` and `head`.

## Traps

- A held staff wants `lock=True` and the same wrist height in every key
  (`P.hands`), or its foot slides; a stab wants no lag, or the shaft whips up.
- Two thin sheets back to back: no ink on them, the back one's hull covers the
  front. Dark inside and bright from behind means the winding is wrong.
- Teleporting into the Deep plays its first-sight scene, which holds every
  spoken line until it ends.
- Many pieces sharing one patch of paint share its baked shading too: name such
  charts in `BARE` (`cast_paint.py`), or one lock's corner shows on them all.
- A chart cut into fewer cells than it has pieces overflows in silence and
  paints its neighbours (the golem's eyes went to rock). Count the pieces.
- Hair under a hat: call `under()`, or use `tricorn`, which pushes it in.
- An open sheet over cloth needs its winding checked in `peek.py`; closed
  pieces turn themselves.

- Thin cloth under a raised arm folds: drop its ink weight or the hull shows.
- A flat panel seen edge-on is all rim: the rim light is scaled by curvature.
- In a scripted shot `combat.scene` is on and no enemy fights: the `foe` scene
  in `scenes.mjs` holds it off.
- A lock seen end-on is all edge: hair keeps a fifth of the rim light.
- The clips are baked for one body. After any change to `rig.py` or `FIT_Y`,
  build with `--clips`.
- `tools/blender/chars/plain.py` bakes the same clips file on the plain figure
  and prints foot slide. The bodies share proportions, so either may write it.

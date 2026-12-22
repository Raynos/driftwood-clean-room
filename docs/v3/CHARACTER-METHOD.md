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

`heroV3.ts` and `loadHeroV3` are written for the hero. A villager needs a small
driver of their own over `CharBody` and `Animator`, and a crowd needs a lighter
level than 9,000 triangles; neither exists yet.

## Traps

- Thin cloth under a raised arm folds: drop its ink weight or the hull shows.
- A lock seen end-on is all edge: hair keeps a fifth of the rim light.
- The clips are baked for one body. After any change to `rig.py` or `FIT_Y`,
  build with `--clips`.
- `tools/blender/chars/plain.py` bakes the same clips file on the plain figure
  and prints foot slide. The bodies share proportions, so either may write it.

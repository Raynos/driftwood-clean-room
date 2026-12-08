# The Blender kit: hand-over notes (lane K)

What exists, how it fits together, what is left. The scripts are the source; GLBs and atlases they
export are committed; a .blend never is.

## Pipeline

    bash tools/blender/build.sh <set>            # build, meshopt, copy atlases, write digest
    bash tools/blender/build.sh <set> --only=a,b --lod=0 --preview=1 --stats=1
                                                 # partial: left in ~/.cache/driftwood-blender/<set>/build
    bash tools/blender/build.sh --check <set>    # rebuild into the cache, compare the digest

- `targets.json`: per set the script, build files, meshopt pairs, `copy` pairs (atlases), feeds.
- `sets/<set>.py`: one function per piece, `SET = {name: fn}`, `run('<set>', SET)` under
  `if __name__ == '__main__'` (so another set can import its pieces: port imports camp's awning).
- `lib/kit.py`: `Piece` (bmesh primitives that tag faces: material, island, bevel, end grain, glow)
  and compound helpers (deck boards, thatch courses, barrels, crates, stone blocks). `PAL` is the
  palette; material suffixes `_alt`, `_b`, `_dark` are tones of the base (bake.py `colour_of`).
- `lib/bake.py`: triangulate, weighted normals, Cycles AO into a corner attribute, per-island tone
  drift, end grain, grime; welds into arrays. Hero pieces with `P.atlas = True` are also unwrapped
  and baked into a 512 (desktop) / 256 (phone) cell: R AO, G thin-shell inside AO (1 - G = convex
  edges), B broad AO. `runner.py` stacks a set's cells into `<set>[.phone].atlas.webp`.
- `lib/glb.py`: GLB with POSITION, NORMAL, COLOR_0 (linear base), `_BAKE` = (ao, bevel flag, glow,
  tile code / 64), `_ATLAS` = (u, v, (cell + 1) / 16) for atlas pieces; root extras carry the atlas
  cell count. Axes: game (x, y, z) = Blender (x, z, -y); a piece's front (game +z) is Blender -Y.
- LOD: every piece is built twice, `P.lod = 0` desktop and `1` phone (fewer segments, bevels under
  `P.lod_bevel` dropped, nails skipped). Phone pieces stay under 5k triangles (6k for heroes).
- `--stats=1` prints a piece's triangles by material: use it when a piece is heavy.
- `Piece.add_bm` needs bmesh vertex indices (it calls `index_update`); `build_object` names the
  faces Blender's validate drops when a piece has degenerate or repeated faces.

## The game side (src/render/kit)

- `pieces.ts`: `loadKit()` (awaited before the sites build) loads every set in `SETS` for the tier.
  `unpack` finishes vertex colour from the bake (`finish`, look constants in `bakeLook.ts`).
  `Site.piece(name, matrix, code, tint?)` (models/kit.ts): with the piece loaded, `code` runs
  against a throwaway builder so colliders, lights, anchors and flights stay and only its drawing
  goes; `placeKit` merges the piece into the site's one mesh (no new draws). `?kit=0` and
  `?look=old` draw the primitives.
- Tint: materials named `roof*`, `paint*`, `stripe*` are baked near white; the tile code carries
  +32; `placeKit` multiplies them by the placement's `tint` (one house serves every roof colour).
- Tiles: the bake names a painted tile per material (bake.py `TILE_OF`: planks, thatch, shingles,
  paving, rock, bark, sailcloth, rope); `placeKit` writes `aTile` (lane T2 owns tiles; contract
  unchanged: TILE + 1, 0 = none).
- Atlas: `atlas.ts` reads each set's atlas into one `DataArrayTexture`; `placeKit` writes `aKit`
  (u, v, layer + 1); the site material samples it via `KIT_ATLAS_MAT`, spread into toonMaterial's
  own splice options in sites.ts (no toon.ts change). Atlas vertices skip the vertex AO and edge.
- Sites place pieces with `K('name', matrix, (m) => primitive(m), tint?)`. The kit test
  (tests/kit-pieces.test.ts) finds names after `K('`, `hasKit('` and in `? 'a' : 'b'` and checks
  each is built for both tiers in some set, and the triangle caps.

## Sets so far

| Set  | Pieces                                                        |
|------|---------------------------------------------------------------|
| camp | hut, awning, tents, crates, barrels, sacks, fire, board, rack |
|      | easel, flag, dock, steps, lantern posts, root trestles        |
| port | town house, tavern (atlas), stall, gate towers, clock tower   |
|      | gate arch                                                     |

Root trestles (root-arch, root-arch-lantern, root-leg) are placed by src/render/traversalFx.ts.

## Shots and budget

Test copy: `git archive HEAD` into a scratch dir, overlay the kit files, vite on its own port,
headless agent-browser only, game muted. Budget: `node tools/look/budget.mjs` (views include
port-barnacle, port-chase, camp, camp-chase). Last numbers (all draws / all triangles):

| View            | Desktop       | Phone         |
|-----------------|---------------|---------------|
| camp-chase      | 306 / 919k    | 261 / 646k    |
| port-quay       | 162 / 1.10M   | 133 / 590k    |
| port-chase      | 154 / 1.08M   | 151 / 631k    |

Comparisons: docs/look/kit/camp/*.jpg, docs/look/kit/port/*.jpg.

## Next (gap list r1, docs/look/gaps/r1/gaps.md, K items)

1. Lanternroot's mushroom cottages (16): gilled scalloped caps over timber posts, round windows,
   arched doors, flower boxes. Site code: src/render/sitesDeep.ts lanternroot() (lane K2's file:
   change only the swap lines and tell K2). Reuse port.py `window`, `door`, `timber_frame`;
   use `P.atlas = True` and a `roof`-style tinted cap material if the caps vary in colour.
2. Port Barnacle (11): the quay houses use the town house; still primitive: the town walls
   (`s.wall` crenellated), the boatwright's shed (`s.hut` blue roof), the crane, the docks
   (`s.dock`: camp's dock piece is 13 m; build a port dock at 15 m), the fountain.
3. The camp's cook tent, lashed shelters and furniture (9): suspended pot, barrel hoops, stitched
   canvas; lash the curved shelter posts (the root trestles).
4. Hulls, rigging and spars on the wrecks and boats (6): sitesSurface.ts wreck(), models/ship.ts.
5. The storm tower's ladder and collars; the atoll bell on four capped posts (sitesSurface atoll()).

## Atlas versus vertex colour

The town house and tavern carry the atlas; everything else is vertex colour. Compare
docs/look/kit/port/atlas-vs-vertex.jpg before rolling it out to Nana's hut and the lighthouse
(set `P.atlas = True` in the piece, add the set's atlas files to `copy` in targets.json).

## Commit hygiene

Stage explicit paths only. Other lanes keep work in progress under tools/blender (K2: lib/stone.py,
lib/shot.py, sets/deep.py); `git add tools/blender` sweeps it in.

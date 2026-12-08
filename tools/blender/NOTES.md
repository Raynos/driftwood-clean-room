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
- Far sites (desktop): once a site has been drawn, sites.ts fetches every set's phone GLB in idle
  time as the far kit (`loadFarKit`, 2.7 MB; vertex bake, no atlas), then builds each site's far
  geometry between frames (`Site.build()` returns the builder, `far`): the code part plus each
  piece's phone LOD, without pieces under 0.8 m of half diagonal that do not glow (a barrel, a
  sack). Until then a site draws whole. sites.ts swaps the mesh's geometry in `onBeforeRender` once the lens is 160 m
  from the site's bounding sphere, and back at 144 m; the swap shows a frame later. A far geometry
  is kept only if it saves 4000 triangles and 15%, and only for a site under 150 m in radius.
  `?sitefar=0` turns it off, `?sitefar=<m>` moves the line; `mesh.userData.lod` holds both.
- `window.__dwKit` is set once the kit has settled; tools/look/budget.mjs and the media kit's
  adapter wait on it, so no view is sampled while a set is still downloading. Its `far` is
  'pending' until the far sites are built ('off' on phone); the harness waits on that too.

## Sets so far

| Set         | Pieces                                                 |
|-------------|--------------------------------------------------------|
| camp        | hut, awning, tents, crates, barrels, sacks, fire,      |
|             | board, rack, easel, flag, dock, steps, lantern posts,  |
|             | root trestles, the zipline masts' ladder               |
| port        | town house, tavern (atlas), stall, gate towers, clock  |
|             | tower, gate arch, town wall, stair wall, boat shed,    |
|             | harbour crane, 15 m dock, fountain, hull on the slip,  |
|             | rowboat, stilt hut, the Sandpiper's hull, the atoll's  |
|             | bell plinth, Stormwatch's collar and its stage of      |
|             | blocks, the Marigold wreck, the lighthouse's lantern   |
| lanternroot | cap cottage (atlas): Lanternroot's mushroom houses     |

Lane KF's additions (2026-12-07):

- `lib/boat.py`: a clinker hull from a few numbers (`Hull`), with `planking` (laps, holes for a
  wreck), `lining`, `backbone`, `gunwales`, `transom`, `ribs`, `thwart`, and `rowboat`.
- Glow: a glowing face is its own colour times `1 + glow * KIT_BAKE.glow` (1.55), so amber glass
  glows amber (bible §4.10). Pick the pane colour first (`glass_w`), then the glow.
- `rtile` is a tinted roof with no painted tile: its tiles are geometry (`tile_slope` in port.py),
  which reads as a regular grid from the golden camera where the shingle tile turned to speckle.
- `ashlar`, `ashlar_warm`, `ashlar_pale` are dressed stone with no painted tile; walls and towers
  are built of blocks 0.85 m and up so the joints do not swarm at a distance.
- A flat disc under a rim bakes dark (every corner is in the rim's shade): give it an inner ring
  and a middle point (the clock dial is a lathe for this reason).
- `plank_house` in port.py is the boarded house behind the boat shed and the stilt hut.
- Walls are placed by `kitWall()` in sitesSurface.ts (stretches the piece to the wall's length and
  height; `Site.wall` still lays the collider). The kit test also reads names after `kitWall(s, '`.
- Build a piece into both GLBs before adding its swap line: the kit test runs in the shared tree.
- The Sandpiper (`sandpiper-hull`) is drawn by src/render/boatView.ts through `kitGeometry()`, not by a
  site. She is built to the stations boatView.ts and src/game/life/fittingsView.ts share (`SP` in port.py):
  keep them, or the fittings' bands sink into the planking. Rudder, tiller, sails and flag stay live meshes.
- Shadow proxies (lane K2, `s.piece(name, m, code, tint, true)`): the big pieces cast from what their code
  draws. Opted in: cottages, houses, tavern, stalls, shed, gate towers, walls, piers, stilt huts.
- Nana's hut is on the atlas (`camp.atlas.webp`, one cell). The lighthouse is still code-built: lane T2
  paints its bands, so talk to T2 before building a kit lighthouse.
- Lamplight on a wall is paint: `spill()` in lanternroot.py lays glowing bands round a window or a door.
- The Marigold (`marigold-hull`) is built to the stations of src/render/models/ship.ts (`mg_stations()` in
  port.py), so the code ship behind her still lays the decks you walk and casts her shadow.
- Boards and tiles are butted, never gapped: a 2 cm gap between two boxes shows the dark inside as specks.
- `storm-stage` is one tower stage at radius 1 and height 1; the game stretches and tints it per stage.
  `lighthouse-lantern` sits on the code shaft (lane T2's bands) from the gallery up; its panes glow and the
  lamp's beam stays the game's. `climb-ladder` is 3 m of ladder that traversalFx.ts stacks up a mast.
- Lanternroot's gills (lane KF2, gap list r3) are a pleated belly from the cap's rim down to the wall at `GILL_Z`,
  just over the door's arch: steep enough to face the golden lens (35-45 degrees down) as a pale band, and the
  wall, doors and windows still show under it. Pleats are lit as paint (crown .45, flank .2, groove .04). The
  brim hangs in four lobes between the doors and curls up over each door and side (`droop()` < 0 lifts only the
  very edge), and the cap leans (`CAP_TILT`). The cottage's phone LOD is 5970 of 6000: no more room on phone.
- The Shell Dunes' shells (`shell-scallop`, `shell-fan`, `pearl-clam`) all come from `valve()` in
  lanternroot.py: a fluted fan with a rim, or a round clam bowl. In the Deep an unlit cream goes grey-blue
  and baked AO turns the grooves teal, so a shell's outside carries a small `glow` (glowing faces skip AO).
  `valve(lip=(mat, r))` rolls a bead of nacre along the rim. `pearl-clam` turns itself by `YAW` so the
  hinge sits back at a diagonal to the Shell Dunes lens; its pearl sits down in the lower bowl.
- The Throne's pillars (deep.py) are their own mid slate stone, `tstonecol`, under two thin strands of
  carving a half turn apart, scrolls curling off them; the capital's cup stands up to the code-drawn Crown
  crystal and four gold claws close round its foot. The seat's blades alternate `shard` and `shardv`.
- `crown-obelisk` (port.py) has its origin at the code shaft's shoulder, 32 m of shaft below it. The rune
  is a recess with a lit floor, on the face toward the ring and the one away from it.
- `gull-rig` (port.py) is everything the Grinning Gull carries above the hull that ship.ts builds: sails,
  yards, shrouds, stays, the gunwale rail and the stern lantern. setpieceFx.ts builds her bare-poled when
  the piece is loaded. Its stations are a copy of ship.ts's, like the Marigold's.
- `gull-hull` (port.py) planks the Gull with the Marigold's helpers: `mg_at()` reads the stations on top
  of `_ST`, and `gull_hull` lays `GL` (24 x 7 m) there while it builds. ship.ts's `skin: false` leaves out
  the code planking, rail cap and transom; walls, decks, guns and masts stay the game's.
  Her gun ports are gaps in the strakes between `GP0` and `GP1` of the girth, at ship.ts's gun positions.

Root trestles (root-arch, root-arch-lantern, root-leg) are placed by src/render/traversalFx.ts.

## Shots and budget

Test copy: `git archive HEAD` into a scratch dir, overlay the kit files, vite on its own port,
headless agent-browser only, game muted. Budget: `node tools/look/budget.mjs` (views include
port-barnacle, port-chase, camp, camp-chase). Last numbers (all draws / all triangles):

| View            | Desktop       | Phone         |
|-----------------|---------------|---------------|
| camp-chase      | 287 / 1.08M   | 220 / 795k    |
| whole-zone      | 248 / 896k    | 189 / 906k    |
| port-barnacle   | 215 / 939k    | 160 / 635k    |
| port-chase      | 181 / 964k    | 148 / 641k    |
| lanternroot     | 315 / 1.37M   | 214 / 631k    |

(Desktop after the far sites, 2026-12-07; without them camp-chase was 1.37M and whole-zone 1.29M.
Phone as measured after the shadow proxies.)

Comparisons: docs/look/kit/camp/*.jpg, docs/look/kit/port/*.jpg.

## Next (gap list r1, docs/look/gaps/r1/gaps.md, K items)

1. Done (KF): Lanternroot's mushroom cottages, `sets/lanternroot.py`, placed by `capHut()` in
   src/render/sitesDeep.ts (lane K2's file; lane V's `rootPerch()` hangs two more).
2. Done (KF): Port Barnacle's walls, shed, crane, docks, fountain and slip hull; Stiltwick's huts,
   pier, rowboats and props. Still code-built there: stair treads, quay edge, pier stairs (lane
   T2 paints them), the rope bridges, bunting, signs.
3. Done (KF, KF2): Nana's hut has a striped sailcloth roof sagging between its lacings, the root trestles
   are stout and bound, both tents are navy with a pale hem (`tent-amber` keeps its name, not its colour),
   and the fire is built up under a bigger pot. Port's quay has a `handcart` where the slip hull stood.
4. Hulls, rigging and spars on the wrecks and boats (6): sitesSurface.ts wreck(), models/ship.ts.
5. The storm tower's ladder and collars; the atoll bell on four capped posts (sitesSurface atoll()).

## Atlas versus vertex colour

The town house and tavern carry the atlas; everything else is vertex colour. Compare
docs/look/kit/port/atlas-vs-vertex.jpg before rolling it out to Nana's hut and the lighthouse
(set `P.atlas = True` in the piece, add the set's atlas files to `copy` in targets.json).

## Commit hygiene

Stage explicit paths only. Other lanes keep work in progress under tools/blender (K2: lib/stone.py,
lib/shot.py, sets/deep.py); `git add tools/blender` sweeps it in.

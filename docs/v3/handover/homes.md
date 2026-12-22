# Handover: the `homes` lane

The places the land lane laid in grey, finished, and the people who live there.
Frames, before and after: `docs/v3/art/homes/<place>/`.

## How it is built

- **The look** is one Blender kit set, `tools/blender/sets/homes.py`, with a
  small sculpting library, `tools/blender/lib/sculpt.py` (forms melted together
  as distance fields, then decimated). Build it with
  `tools/slot.sh tools/blender/build.sh homes`; it needs the shared model lock.
- **The shapes** stay in `src/render/sitesGrown.ts`. Each is
  `s.piece(name, matrix, code)`: `code` is the land lane's rough shape and still
  lays every collider, light and anchor. Without the kit the old look draws.
- **What moves** is `src/render/homesFx.ts`: washing, pennants, ribbons, vines,
  moored boats that ride the tide, smoke. One mesh and one draw a place, no
  shadow, drawn only from near by.
- **The Old Fig's crown** is `src/render/scatter.ts`: the island's own bushes,
  in batches the forest already draws.

## The places

| Place       | To find               | The story                          |
|-------------|-----------------------|------------------------------------|
| Tarpot Lane | cats by the tar pot   | they take turns on its warm side   |
| The Keel    | a rib notched inside  | a child's height, year by year     |
| Careenage   | the hull on the hard  | half scraped; Hob is still at it   |
| Stiltwick   | humbugs in the nest   | a watch that nobody keeps          |
| Old Fig     | two lamps on its floor| the ruins' people left them lit    |
| Strand      | the comber's bench    | one small shoe, kept by itself     |
| Old Light   | the lens on its floor | somebody still keeps a light on it |
| Stack       | the gulls' nest       | what the bird took, a wheel too    |
| The Hand    | candles in the palm   | ribbons tied round the thumb       |

The "whale ribs" are a lost ship's ribs. The land lane had built them so and the
ghost tide walks up through them.

## The people

Nine, each with a post, a round, two day lines and one night line. **None is in
`tools/voice/cast.json` yet, so the recorder stops until they are cast.**

- `dorrit` Dorrit Pike, laundress, Tarpot Lane. A brisk woman in her fifties,
  quick and knowing, a gossip who never names names.
- `caskie` Old Caskie, tar boiler, Tarpot Lane. An old man, slow, smoky and
  fond, solemn about silly things.
- `clover` Clover, night baker, Tarpot Lane. A young woman, always yawning by
  day, dignified about biscuits, wide awake at night.
- `hob` Hob Tanner, hull scraper, the Careenage. A gruff man in his forties,
  flat and tired, soft underneath.
- `sela` Sela, pot-mender, the Keel. A woman in her thirties, dry and proud,
  unhurried.
- `minnow` Minnow, crab catcher, the Keel. A child of eight, matter of fact,
  whispers at night.
- `osk` Osk Brine, fishmonger, Stiltwick. A big booming man in his fifties who
  drops to a confiding mutter.
- `tansy` Tansy, bridge keeper, Stiltwick. A cheerful woman in her forties,
  practical, pleased with the bridges.
- `pell` Pell, loft hand, Stiltwick. A wistful young man, mutters, longs for his
  lost hats.

Someone who stands on a built floor (Stiltwick) has `raised` in `npcs.ts`: the
height to look for that floor from. `tests/folk-reach.test.ts` checks it.

## Touched outside this lane

- `src/render/actors.ts`: every chest in the zone wears the kit's `sea-chest`.
- `src/render/sitesSurface.ts`: Mossback's south road has small sunken treads
  where it climbs into the glade; a level slab stood out of the slope.
- `src/game/game.ts` builds and updates `homesFx`. `src/sim/quests/types.ts` and
  `engine.ts` carry `raised`. `src/render/kit/pieces.ts` lists the set.
- `tools/blender/lib/bake.py`: a piece may colour itself by place (`P.paint`).
- `tests/kit-pieces.test.ts`: this set's landmarks are on the list that may carry
  more triangles than a prop (`table-face`, the whole Gull Table, has 4,342).
- `tools/land/frames.mjs` takes a session, an hour, a tag and small sizes.

## Traps

- The scratchpad is shared by every lane in the session. I unpacked a tree over
  the `aim` lane's old `scratchpad/base`, and put it back to `d998adf`, checked
  file by file. I also replaced the finished look lane's `scratchpad/shoot.sh`
  and did not restore it. Work in a folder with your lane's name.
- Editing sources while a dev server is being shot reloads the page and loses
  the run. Shoot from a server with `hmr: false` and `watch: null`.

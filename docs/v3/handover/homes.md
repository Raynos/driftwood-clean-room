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
- `src/render/cliffRocks.ts`: `9cc7ef91` (fix(world)) had built the Hand and the
  arch again in `cutStone.ts` while this lane was finishing them. I shot both
  versions from the same spots and kept one of each: **the arch is theirs** (it
  is the cliffs' own stone; mine looked like timber from the sea) and **the Hand
  is this lane's kit piece**. The Hand is off the list in `cliffRocks.ts`;
  `handPlan` is left in `cutStone.ts`, unused, in case somebody prefers it.
- `src/render/sitesGrown.ts`, Gull Table: the land lane's stair began inside the
  rock and was buried. The way up is now a leaning slab with fallen stones.
- `src/render/sitesSurface.ts`: Stiltwick, Port and the wreck have `nearOnly`.
- `src/render/sitesSurface.ts`: Mossback's south road has small sunken treads
  where it climbs into the glade; a level slab stood out of the slope.
- `src/game/game.ts` builds and updates `homesFx`. `src/sim/quests/types.ts` and
  `engine.ts` carry `raised`. `src/render/kit/pieces.ts` lists the set.
- `tools/blender/lib/bake.py`: a piece may colour itself by place (`P.paint`).
- `tests/kit-pieces.test.ts`: this set's landmarks are on the list that may carry
  more triangles than a prop (`table-face`, the whole Gull Table, has 4,342).
- `tools/land/frames.mjs` takes a session, an hour, a tag and small sizes.

## Budget

`tools/look/budget.mjs`, main at `0d50779` against this work on top of it, all
passes, draws / triangles. "Before" is that main.

| View          | Phone before | Phone after | Desk before | Desk after  |
|---------------|--------------|-------------|-------------|-------------|
| camp          | 219 / 663k   | 219 / 657k  | 294 / 1.00M | 299 / 1.08M |
| camp-chase    | 253 / 720k   | 252 / 708k  | 306 / 1.18M | 307 / 1.24M |
| camp-night    | 233 / 681k   | 234 / 678k  | 316 / 1.03M | 318 / 1.11M |
| port-barnacle | 190 / 552k   | 199 / 556k  | 232 / 958k  | 253 / 1.05M |
| port-chase    | 169 / 497k   | 177 / 499k  | 196 / 961k  | 208 / 974k  |
| shell-dunes   | 148 / 828k   | 148 / 813k  | 196 / 1.59M | 196 / 1.59M |
| sunset-sea    | 196 / 642k   | 197 / 563k  | 275 / 1.15M | 243 / 988k  |
| whole-zone    | 194 / 658k   | 194 / 557k  | 274 / 968k  | 277 / 1.06M |

The dearest of the new places' own views (`tools/land/frames.mjs --small`):

| View             | Phone before | Phone after | Desk before | Desk after  |
|------------------|--------------|-------------|-------------|-------------|
| jungle-road      | 287 / 944k   | 289 / 859k  | 414 / 1.38M | 417 / 1.48M |
| camp-green       | 283 / 879k   | 285 / 892k  | 334 / 1.21M | 334 / 1.24M |
| on-the-deck      | 280 / 719k   | 280 / 725k  | 394 / 1.16M | 396 / 1.23M |
| top-of-the-stair | 226 / 653k   | 240 / 697k  | 343 / 1.35M | 361 / 1.48M |

- **Phone:** the dearest view fell from 944k to 892k triangles; draws at the
  dearest went from 287 to 289.
- **Desktop:** the dearest by triangles is still the Shell Dunes, unchanged. The
  dearest by draws rose by two or three (316 to 318, 414 to 417). Mossback's
  south road was over 400 before this lane.
- **Download:** the kit set adds 4.2 MB on desktop, 1.8 MB on the phone.

What keeps it down, all on `Site` in `src/render/models/kit.ts`:

- `proxied`: pieces whose simple code shape casts the shadow for them.
- `nearOnly`: small things and rooms, not drawn from far off.
- `farAt`: where this site goes over to its far geometry on desktop (100 m).
- A phone has no far geometry. It draws the one mesh shorter: past 90 m without
  the small things, past 160 m as the simple shapes that cast its shadow
  (`sites.ts`, `onBeforeRender`). Port goes from 105k triangles to 24k.
- Tarpot Lane is two meshes and the Careenage a third, so the houses behind a
  lens that looks out to sea are not drawn.

## Open

- The nine new speakers have no voices yet (see The people).
- Zoomed in from just past 160 m on a phone, Port's houses lose their timbering
  and a roof can change shade. I could not see it at the game's own zoom.
- `drift-arch` is still in the kit file and nothing places it. Take it out of
  `tools/blender/sets/homes.py` at the next build.
- The tables above were measured just before `9cc7ef91` came in. Driftwood's and
  the Shoals' views were shot again after it and are level or lower.
- The desktop draw rise above. The people are most of it: six of them stand in
  the view from the head of the stair.
- `ribs-aisle` puts the lens behind the figurehead; that is the shot's spot, not
  the player's camera.

## Traps

- The scratchpad is shared by every lane in the session. I unpacked a tree over
  the `aim` lane's old `scratchpad/base`, and put it back to `d998adf`, checked
  file by file. I also replaced the finished look lane's `scratchpad/shoot.sh`
  and did not restore it. Work in a folder with your lane's name.
- Editing sources while a dev server is being shot reloads the page and loses
  the run. Shoot from a server with `hmr: false` and `watch: null`.
- `tests/combat-balance.test.ts` has 120 s written into it and times out on a
  loaded Mac. With 900 s it passes here (114 s) and on main (129 s).
- Check that no old dev server holds your port before you measure: I once
  measured last hour's code. Start vite itself, not `npx vite`, so that killing
  the pid you hold stops it.

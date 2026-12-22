# Lane `deep`: the Dry Deep and the last act's places

Worktree `agent-ac4130ec062e5fdaa`, dev port 5461. Code: `src/render/deep/`.

Done (ids in `git log --oneline -- src/render/deep`): the Throne and its states;
the three lanterns; the Drowned Court; the nine places, their finds, growth and
sky; the Trench's chain and Maw's yard; the cabin, the coat, the crown pieces.

## The Throne of Tides: the state API

`game.throne` (`src/render/deep/throneRing.ts`) is the ring of water round the
Throne and whoever is inside it.

```ts
game.throne.set('open', 2.5); // hold a state, reached over 2.5 s; 0 cuts to it
game.throne.release();        // hand it back to the save, over 1.5 s
game.throne.state;            // the state now
game.throne.isHeld;           // a cutscene holds it
game.throne.marinAt;          // Vector3: her figure's root in the world (feet)
game.throne.marin.setPose(p, secs); // 'crown' | 'bowed' | 'hold' | 'none'
game.throne.crowns;           // { old, mended } meshes, already in her hands
```

| State    | What is seen                          | Stops a body |
| -------- | ------------------------------------- | ------------ |
| `dark`   | a standing column of murk             | yes          |
| `lit`    | sunrise in the water, her outline     | yes          |
| `open`   | its foot lifts 12 m; walk in anywhere | no           |
| `broken` | ring falls, crown gone, she sits bowed| no           |
| `held`   | she stands, crown in hands, a beam    | no           |
| `quiet`  | flowers on the seat, crown over it    | no           |

With nothing held, the save picks the state (`throneStateFor`):

| Save                                  | State    |
| ------------------------------------- | -------- |
| fewer than three `beacon_*` flags     | `dark`   |
| all three, or `beacons_lit`           | `lit`    |
| mq13 on step 1 or 2                   | `open`   |
| mq13 step 3, Old Hunger's phase 0, 1  | `broken` |
| mq13 step 3, phase 2                  | `held`   |
| mq13 finished, or `ending_seen`       | `quiet`  |

A scene must `release()` when it ends, or be stopped: a held state stays held.

Where things are, for lenses (the floor is y -212, the seat faces +z, south):
the ring is 10.5 m in radius; her eyes when seated are near (0, -209.4, -2.7);
she stands at (0, -211.1, -1.2); the bowls are an arc at 12.1 m from (4.9, 11)
to (10.7, 5.6). `World.raycast` passes through the ring, so the director's
`clear` test sees her from outside; bodies and the player's own boom do not
(collision group `G_WATER`, `physics.ts`).

**She is the real Marin now** (lane `hero`): `src/render/chars/marinSitter.ts`
keeps the `Sitter` surface. `makeMarin()` sits in until her files are here, or
for good if they never come. From `bowed` to `hold` she takes 3.3 s to rise,
the crown in both hands, and covers the step from the seat herself. A scene
can ask her for more: `game.throne.marin.folk?.play('hug_in', 0.3, 'hug')`.
Her mouth follows her lines by itself.

`src/render/deep/tideCrown.ts`: `makeCrown('old' | 'mended')` and
`makeCrownPiece('wreck' | 'storm' | 'pearl')`, about 0.62 m and 0.34 m.

The finale's own 46 m hole (`Sea.throneMode`) is separate and unchanged.

The pieces lie where the story finds them (`storyProps.ts`): the wreck's in the
pocket of Marin's coat, the pearl one on the palace's empty throne, each until
Kit has it. The storm piece is on Captain Scuttle: his scene has to show it,
with `makeCrownPiece('storm')`.

## The great lanterns

`game.lanternSky` (`lanternSky.ts`) watches the three `beacon_*` flags. A lit
lantern lifts the sagging sky over it by about 20 m, warms ground, air and
ceiling round it, and stands a shaft of light on it, for good. Nothing to call:
set the flag. `game.lanternSky.lit = (id) => boolean` swaps the source.
The shared uniform is `U.uLanterns` (`toon.ts`).

## The places, region by region

`spots.ts` holds points only; `regions.ts` draws them. The look lane's
`DEEP_PLACES` colours the light, air and ground; nothing here forks it.

| Place       | On its skyline             | What glows |
| ----------- | -------------------------- | ---------- |
| Lanternroot | a tree hung with lanterns  | gold       |
| Falls       | a rainbow in the spray     | ice blue   |
| Kelp        | the mother kelp, its fruit | yellow     |
| Dunes       | a nautilus, half buried    | shell pink |
| Fleet       | a ship stood on her stern  | lamp amber |
| Bonefields  | two banded tusks           | pale gold  |
| Forge       | a hammer nobody can lift   | orange     |
| Hollow      | an angler's skull and lure | magenta    |
| Quarry      | a crane with a storm in it | sky blue   |

- **A new find:** add a point to `FIND_AT`. Its kind and light follow from the
  place it is nearest. Plants and rocks keep off it (`deepKeepOut`).
- **Ground cover** (`cover.ts`): grass, stones and lit sprouts laid round the
  lens, three draws. One row in `TURF` is one place. It keeps off anything
  solid, so a new site needs no edit.
- **The sky** (`water.ts` ceiling, `skyLife.ts`): takes the air of the place
  under the lens; fish schools, mantas and whale shadows are one draw.

## The Drowned Court and the cabin

- `court.ts`: six crowned sleepers. Nothing solid stands within 11 m of the
  middle or in the way in (`tests/deep-places.test.ts`).
- `cabin.ts`: one wall of Marin's cabin by the sea chest in the Marigold. The
  coat is near (-174.7, -1.3, 49.5) at low tide, in chart metres (`onIsle`).
- `Site.plain(fn)` (`models/kit.ts`) draws without painted tiles. Use it for
  cloth, skin and gilding: the tile rule reads a gold robe as boards.

## The dive and the keep

`descent.ts`: a ship's chain down the shaft's north wall with something lit
every 28 m, clear of `trench_down` and `trench_up` (a test holds it to that:
move a current line and it tells you). Maw's yard is laid into the keep's own
site; nothing solid stands within 14 m of its middle.

## Edits in other lanes' files

| File                    | Edit                                      |
| ----------------------- | ----------------------------------------- |
| `game/physics.ts`       | `G_WATER`, one argument on `addBox`       |
| `game/game.ts`          | makes and steps this lane's parts         |
| `render/toon.ts`        | `U.uLanterns` and three shader splices    |
| `render/water.ts`       | the ceiling's sag, warmth and air         |
| `render/scatter.ts`     | keeps off `deepKeepOut()`                 |
| `render/sites.ts`       | the new sites; `untile` after the tiles   |
| `render/models/kit.ts`  | `Site.plain`, `Site.untile`               |
| `render/sitesSurface.ts`| the wreck calls `marinsCabin`             |

## Frames and traps

`tools/slot.sh node tools/deep/frames.mjs --set regions --out tmp/deep` (sets
in `tools/deep/views.mjs`; `--js` sets a state first). Do not save a source
file while it runs: vite reloads the page under it.

`docs/v3/art/deep/<subject>-<phone|desktop>.jpg`: before on top, after below.
`lanterns-*` has three rows: before, unlit now, lit now. "Before" is `b1c6690`,
older than the look lane's palettes and the new Kit, so part of the change in
colour is theirs.

`tools/look/budget.mjs`, all draws / triangles (phone caps 300 and 1.0M):

| Phone view  | Now        | Desktop    |
| ----------- | ---------- | ---------- |
| lanternroot | 133 / 702k | 154 / 1.3M |
| throne      | 119 / 636k | 145 / 1.2M |
| shell-dunes | 148 / 828k | 196 / 1.6M |


- `glowc(hex, 1)` blooms to white. Anything whose hue must show wants under 0.7.
- Additive materials need `ADD` (`light.ts`): plain `AdditiveBlending`
  multiplies by an alpha this renderer uses for something else.
- `ways.test.ts` needs `--hookTimeout=120000` on a busy Mac.

## Open

- **The Trench's lip is over the phone cap:** 1.58M triangles looking down from
  y -30. It was 1.37M before this lane; most of it is the sea bed round the
  hole. It is not one of the budget tool's views.
- **The Throne's frames show the stand-in Marin.** Lane `hero` has since seated
  the real one (`MarinSitter`, `340f936`): shoot `--set throne` again with her.
- **The storm piece has no place in the world,** only a model.
- **From the edge of the Dunes** a lit lantern shows as its shaft and the warm
  ground; the lifted sky is out of frame until you walk in or look up.
- **The Forge, Hollow and Quarry shapes** were judged on desktop and one phone
  view each, not walked to on a phone.

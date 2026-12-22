# Handover: the mend-world lane

What looked broken, blank or unfinished in `docs/v3/REVIEW-HALFWAY.md`, by its
numbers. Frame pairs are in `docs/v3/art/mend-world/`: before is `0d50779`.

## Done

### #6 Puffs (`src/render/vfx.ts`)

- Wrong before: flat white discs and cream balls, some as wide as the screen.
- Now: `PT.puff` is a drawn cloud in two tones, `PT.spray` (9) a torn fan of
  water, `PT.flame` (10) a tongue of fire. Every function name is as it was.
- Each kind has a cap in screen size (puff 0.17 of the height, drops 0.03,
  rings 0.42) and `keepClear` thins what stands between the lens and a scene's
  subject.

### #16 Warnings (`src/render/fx/groundMarks.ts`)

- A mark lies on the floor the fighters stand on: the land, a deck (it rides
  with the Gull), the wreck, the Deep. It no longer climbs walls and rails.
- Through a solid it shows as a broken line, so it is never lost. Shape, place
  and time are unchanged (`tests/ground-marks.test.ts`).

### #11 The sky after the Deep (`src/render/sky.ts`)

- A sudden move of the lens settles the dome at once, not over 30 seconds.

### #12 Holes in the sea

- **White slabs under water:** the coast lane's cliffs had already closed them.
  What was left was a ruled line at eye height, where the far surface and the
  dome disagreed, and black outlines of kelp with no kelp. The dome now meets
  the surface; the ink goes with the water (`ink.ts`, `wet`), 9 to 44 m.
- **Pale slabs in the sea seen from land** (Halo, Emberpeak, the lagoon): past
  the edge of the shelf no bed is drawn, so the sky's haze came up through the
  water with the grid's ruled edges. The dome under the horizon is now water.
- Drowned cliffs were white all over with black holes: foam now stays at the
  water's skin, and off gentle slopes.

### #17 Gullwing Shoals (`src/render/cutStone.ts`)

- The fallen "arch" was grey boxes. It is a giant's hand of carved chalk with a
  bronze bracelet; the solids are part of the same plan, so nobody walks inside.
- `carve` makes any such piece: rings along a line, faceted, in the cliffs' own
  material (one draw an island). Driftwood's arch is made with it too.

### #18 Blank rock

- `cliffPaint.ts`: within 15 m of the lens the stone gains chips, pits with a
  lit lip, and lichen. `terrainMesh.ts`: flat tops of rock are drawn from above
  (they were stretched blank), and the reef isles' slate is a shade lighter.
- Emberpeak's columns come down to the path where the green runs up the hill.
- Last Light's four piers are laid in courses.

### #20 The Trench (`src/render/deep/descent.ts`, `trenchDive.ts`)

- `kingsStair`: five crowns of stone you fall through, four kings sixteen
  metres tall with their backs to the wall, and the spine of a great eel. One of
  them every 32 m at most; a test holds that, and that they stand clear of both
  currents.
- `shaftGlow` lights them. The lamp map keeps one height for each spot of
  ground, so lamps hung over one another came out dark.
- `TrenchDive`: 150 lights in two strings that wake below you, one draw; and the
  encounter, an angler as long as a boat, whose lamp hangs among them at
  y -150. It wakes when a diver passes -131, comes with its mouth open, misses
  by an arm, and is gone until you leave the Trench. It does no harm.
- `currentFx.ts`: the current's ribbons are smooth curves (a test holds the turn
  under 12 degrees a step), soft, pointed at both ends and half as bright. Where
  a king, a crown or the angler is behind them (`TrenchDive.sight`) two in three
  stand aside. The dash's long tail and its going show the way the water pushes.
- The dark and light curtain over the rim: `toon.ts` gave water the colour of
  the middle of the stretch looked through, so a wall at 60 m and open water
  beside it were two flat blues with a ruled edge. `seenMid` weighs it by what
  is seen; the dome (`sky.ts`) uses the same sum. Change one, change both.
- The black hairs there were kelp, thinner than the ink's pen: kelp is broader,
  takes no ink (`swayKelp`) and goes at 90 m.

**Correction.** The message of commit `1b444699` says the look down from the lip
went "from 1.58M to 0.83M triangles". That is wrong: it set the deep lane's
figure for its own view against a different, cheaper view of mine. By the deep
lane's own tool and view the lip was still over the cap at that commit (1060k).
It is under it now. Draws and triangles on the phone, cap 300 and 1000k:

| Phone view                      | `0d50779`   | Mine alone | On main    |
| ------------------------------- | ----------- | ---------- | ---------- |
| `trench-lip` (tools/deep)       | 244 / 1468k | 194 / 974k | 152 / 644k |
| `sea-trench`, dearest of 8 ways | 338 / 1757k | 215 / 976k | 176 / 686k |
| `sea-shelf`, dearest of 8 ways  | 307 / 1599k | 173 / 886k | 155 / 652k |
| `rock-teeth`, dearest of 8 ways | 293 / 1343k | 195 / 522k | 184 / 534k |
| The quarry, dearest of 8 ways   | 273 / 1278k | 270/1157k  | 115 / 573k |

The last column has the `smooth` lane's `unseen.ts` with it, which leaves out
what stands behind the land. Mine (`seaSight.ts`, `gfx.ts`, `scatter.ts`): from
under water nothing is drawn that stands clear of the sea (its underside is
painted solid), nor what is behind more water than can be seen through; coral
thins from 35 m; and the Deep is drawn down the Maelstrom's throat only where a
line can clear the near rim (from the Teeth it was all drawn, unseen).

### Smaller things

- **Icicles at Halo Atoll** were the wall of the Maelstrom's throat, drawn
  over the sea in front of it. It is now hidden behind the water.
- **The blue disc over Nana** was the shop mark: it is a purse with a coin.
- **Quest marks** are drawn gold signs that turn to the lens, keep to a size and
  go within 1.5 m of it.
- **Rain** is not drawn when the lens is under water.
- **The title's gull** fades out from 9 to 5 m from the lens.
- **Far lightning** no longer veils a clear noon in grey.

### The tour (every named place and a point between, eight ways)

- **A black box** beside the head path: a ledge laid where the ground has no
  stone colour (`terrainMesh.ts`).
- **Mossback and the jungle road:** blank green slabs are mossy flagstones.
- **Falls:** the frame went white by the water; spray and sheet thin near
  the lens.
- **Halo Atoll's bell floor** is a tide dial. **The quarry** has stormglass, not
  plain spikes; **the Hollow** has ringed fangs with gums; stalagmites have
  bands.
- **The nine standing stones** round the Throne ended in the sea, cut off flat
  like boxes. They go on as broken rock to a point.
- **Wind strokes** near the lens were white planks, and end on a white arch on
  the sea. **Emberpeak's shrine** no longer burns white.
- **The Deep's falls** stood in the sea by the Maelstrom as pale stripes.

## Still weak

- On the Gull a mark still bends up a hand's width over the guns' carriages.
- Kraken's Teeth and the wreck's hull are still large dark planes, better drawn
  than they were. Emberpeak's columns are plain at the foot from the south.
  signs belong to `homes`; I left them.
- Some turns put the lens against rock (Gullwing south-west, Last Light north):
  the `ground` lane's camera.
- The falls' mist is still many small clouds round Kit.

## Edits in other lanes' files

`game.ts` (marks' floor, dive, ribbons' sight, falls), `fx/bossMoves.ts`,
`fx/moments.ts`, `actors.ts` (signs), `seaLife.ts`, `sitesDeep.ts`,
`sitesSurface.ts`, `currentFx.ts` (aim). New
solids: the hand at Gullwing, the crowns and the kings. The walk map's own test
(`tests/walkmap.test.ts`) passes with them; no path was moved.

## Tools

`tools/mend/go.sh <name> --set <set> --form desktop,portrait --tag <tag>` builds
the tree as it is and queues for a slot; frames land in `tmp/mend/`. Sets are in
`tools/mend/views.mjs`. A storm or a Deep view leaves its weather or its scene
to the next: shoot such views on their own. `--set tour` turns right round at
every named place and on the ways between. In a view's `js`, `PICK(u, v)` names
what is drawn at a point of the frame and `DEAR(n)` lists what costs most, as
the renderer draws it.

# Remaster: Driftwood Isle

A graphics remaster takes this room to the maximum look and feel. The
method is `docs/HOW-TO-GRAPHICS-BIBLE.md`: read its ten laws first,
then each area's section whole before building in it. It starts when
Jake says to remaster this room, not before.

## Keep

The water: turquoise shallows, white foam and depth colour. The audit
names Driftwood's water as one of the three ideas in the nine rooms
worth carrying forward. The look, in `ZONE-DESCRIPTION.md`:

> Faceted, flat-shaded low-poly with toon lighting: coloured shadows
> and a rim of light on every edge. Never photoreal, never grey.
> Turquoise shallows, white foam, lush greens, warm sand, chunky
> faceted clouds, and the ringed planet always hanging over the sea.
> A long bright day and a short moonlit night, blue, never black.

The facets stay. The remaster gives them light, air and form.

## What reads as prototype

Graphics scored 6.7 of 10 at `1df6973`, which is still the room's head.
The audit's read: toy islands, faceted clouds. Like the other one-shot
rooms it is flat colour on faceted shapes, lit by a sun and an ambient
term. The room's own captions add: the floor of the sea from above
"reads as murky"; the Sunken Palace is "dim and blue"; bosses are small
in frame; the Emberpeak summit is cut off. In the night golden frame the
camp's lanterns light nothing around them *(inference, from the still)*.
The weakest areas: atmosphere and sky (bible §3), form and terrain
(§5), effects and camera (§9).

## Where the picture is made today

- `src/render/gfx.ts`: three's `WebGLRenderer` (line 40), PCF sun
  shadows, no three tone mapping. `src/render/` is 23 files.
- `toon.ts`: the shared uniforms `U` and the toon shading every solid
  uses: banded sun, coloured shadows, rim, aerial haze and a water
  volume with caustics.
- `water.ts`: the sea, the water ceiling over the Dry Deep and the
  walls of standing water; its waves mirror `src/world/sea.ts`.
- `sky.ts`: the day, gold and night palettes, sky dome, planet, chunky
  clouds, far isles, and a texel-snapped shadow camera.
- `post.ts`: HDR target, bloom (knee from 0.82 to 1.5, strength 0.55),
  grade, vignette, underwater wobble, flashes.
- 37 hand-written `ShaderMaterial` uses in 11 files, one
  `onBeforeCompile`, three 0.187. No model files: every asset is
  already made in code.

## Numbers to hold

`docs/DESIGN.md` targets 60 fps on a phone; nothing has been measured
on the iPhone 17 Pro (`docs/NEXT.md`). Measure the baseline there, or
label every number "desktop viewport".

## Already in the room

- `docs/media/`: 155 stills in three views, golden frames, clips;
  captions start "Weak:" where a frame falls short.
- `tools/bots/open.sh` opens the game at 402 x 874; `window.__dw` has
  `tp`, `day(p)` and `tide(p)`. No look doc yet: start `docs/LOOK.md`.

## First five from the bible

In build order, light first.

1. **bible §2.8, fixed lamps baked into a map.** The night is "a little
   spooky", and its lanterns pool no light; warm pools against a blue
   moon is the case the bible says works.
2. **bible §2.4, contact: GTAO, and a disc under every figure.** Small
   figures on pale sand and decks need a dark line at the ground.
3. **bible §3.1–3.2, one atmosphere model.** Sky, sea horizon, far isles
   and the haze in `toon.ts` read one function, so far isles take the
   sky's colour.
4. **bible §3.3–3.4, clouds.** Keep them chunky and faceted, but build
   them as lobes on a level base, lit by thickness toward the sun.
5. **bible §5.13, the silhouette check.** Toy islands: cliffs, ledges
   and sea stacks get their shape in the mesh, not in the shader.

## Traps that apply

- **The water (bible §6.6, the river as a node shader: unproven).** No
  room has proved a water rebuild. The Western room's river port was
  neutral and showed square foam from lattice noise (law 4). Port the
  sea as it is; change it last, frame against frame.
- **The port (bible §1.6).** An unmatched `ShaderMaterial` draws
  nothing, silently. With 37 of them, the sea among them, make an
  unknown shader an error.
- **Flat shading (bible §1.7).** Screen-derivative normals lose
  precision far out on the phone; two files use `dFdx`. Give far meshes
  their normal.
- **Law 9.** The bloom knee starts below white (0.82). Bloom tight and
  high, or the shallows and sand wash out.
- **Law 8.** Storm fronts: a storm as one colour mixed into everything
  is mud (the Western room's dust storm failed three passes).
- **Law 10.** Shoot the phone tier with every change.

## One night, in order

1. Baseline: shoot the golden frames in three views, HUD off; write
   the read receipt and the look lines into `docs/LOOK.md`.
2. Render base: `WebGPURenderer` with the bridge (bible §1.1, §1.6),
   or stay on WebGL (§1.8); the sea must look the same either way.
3. Lamp pools baked into a map for every camp, port and village at
   night (§2.8).
4. Contact discs and GTAO on the desktop tier (§2.4).
5. One atmosphere: sky, horizon, far isles and haze from one function
   (§3).
6. Clouds rebuilt as faceted lobes on a level base (§3).
7. Re-shoot every golden frame, phone tier included, and compare.

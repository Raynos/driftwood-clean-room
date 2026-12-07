# The look of Driftwood Isle

> Written by: Claude (Opus 5.5, lead of the V2 build), 2026-12-07.
> The plan is `docs/REMASTER-PLAN.md`; the method is the bible.

## The V2 look, declared (bible §11.2.2)

**A sunlit toy sea, cut from facets and lit like a painting.** Every
shape is faceted and flat-shaded; light gives the facets their value
steps, a coloured shade and a bright rim. The remaster keeps the
facets and gives them light, air and form.

From `ZONE-DESCRIPTION.md`, word for word:

> - Faceted, flat-shaded low-poly with toon lighting: coloured shadows
>   and a rim of light on every edge. Never photoreal, never grey.
> - Turquoise shallows, white foam, lush greens, warm sand, chunky
>   faceted clouds, and the ringed planet always hanging over the sea.
> - A long bright day and a short moonlit night, blue, never black.
> - The Wind Waker as the inspiration.

- **Style.** Faceted low-poly toon. Two value bands and a soft step
  between, shade tinted by the sky (blue-violet by day, indigo at
  night), a warm rim on every lit edge. No outlines, no paper, no
  photo texture. Material breakup comes from vertex colour by facet
  (strata, wear, wet line), never from noise in the shader.
- **Time.** A long bright day biased to morning and late gold; a short
  blue night with a moon that lights.
- **Weather.** Clear; storm fronts as moving bands of dark cloud with
  a bright far edge and soft rain streaks.
- **Palette.** Surface: turquoise shallows to deep cobalt, white foam,
  warm sand (never grey), lush greens with yellow tips, rock warm
  ochre and lilac, not grey. Dry Deep: deep teal and violet with warm
  counter-lights (lanterns, glow roots, ember vents) in every place;
  never one blue, never black.
- **Brightest point.** By day the sun disc and the foam crests; at
  dusk and night lanterns, fires and the lighthouse lamp; in the Dry
  Deep the lanterns and the glow of the water ceiling's ripples.
  Nothing else blooms.
- **Must not change.** The water (turquoise shallows, white foam,
  depth colour); the facets; the ringed planet over the sea; the
  sea-held-up silhouette (island roots through the ceiling); the warm
  camp palette; Lanternroot's lanterns and mushroom houses.

## Real references (bible §11.2.3)

Five numbers each, from real photographs, before any light, fog or
grade change: shadow length to height, horizon height, brightness
steps near to far, far-hill saturation, share of sky. Owed by lane A
(Codex) in phase 0.

Full notes and sources: `docs/look/references.md` (Codex, 2026-12-07).
Luminance is display 0-1, near to mid to far.

| Reference             | Shadow/h | Horizon | Steps            | Far sat | Sky  |
|-----------------------|---------:|--------:|------------------|--------:|-----:|
| 1 Morning reef isle   |      0.6 |    0.26 | 0.74, 0.48, 0.08 |    0.22 | 0.26 |
| 2 Gold-hour village   |      3.0 |    none | 0.40, 0.22, 0.14 |     n/a | 0.00 |
| 3 Open sea, cumulus   |      n/a |    0.50 | 0.04, 0.06, 0.09 |     n/a | 0.50 |
| 4 Moonlit beach, fire |      n/a |    0.60 | 0.12, 0.03, 0.01 |     n/a | 0.60 |
| 5 Reef light shafts   |      n/a |    none | 0.02, 0.07, 0.22 |     n/a | 0.00 |
| 6 Lantern-lit grotto  |      n/a |    0.60 | 0.01, 0.08, 0.13 |    0.50 | 0.20 |

What they say for Driftwood:

- **Far land loses ~80% of its saturation** and turns blue-grey (1);
  the shallows between stay strongly turquoise.
- **A fire lights far more sand than its flame** (4): pools of 10-15 m,
  warm orange to brown, against a cool blue-grey moon fill.
- **Cloud bases share one floor** and read grey-blue; the sunward rim
  is the brightest point (3).
- **Shafts are palest and narrowest at the opening**, softening with
  depth; ledge undersides go deep blue-green, edges still readable (5).
- **Dry rock by a lamp takes amber, falling fast to charcoal**; the
  cool opening is the broad highlight (6): the Dry Deep's model.

## Read receipts (bible "How to read this", 3)

One line per technique, written before that area's first commit:
`§ | API | starting values`.

Lane V (Claude Fable 5.2), 2026-12-07. The room stays on WebGL with
hand-written shaders (§1.8b): every term is GLSL spliced from
`src/render/look.ts`, empty under `?look=old`.

| §     | API                         | Starting values              |
|-------|-----------------------------|------------------------------|
| 1.8b  | `look.ts` splices, own Pass | `?look=old` compiles as was  |
| 10.5  | own mips; mark = 1 - alpha  | knee 1.15-1.65, 0.27, max 4  |
| 10.1  | FXAA pass in display tones  | phone only (MSAA 0), 1 draw  |
| 10.3  | toe after sRGB encode       | day .62 .66 .69 at .045;     |
|       |                             | night .30 .55 1.0 at .10;    |
|       |                             | deep .42 .60 1.0 at .09      |
| 2.8   | CPU bake, 2 `DataTexture`s  | 512 sq over 1024 m per layer,|
|       | (surface, deep), RGBA8      | v/(1+.25v); reach 12/15/40 m |
|       |                             | win 1-(d/r)^4, facing .4-1   |
| 4.10  | emitters: albedo over 1     | lantern 3.0 2.05 1.05 (3:2:1)|
| 2.4   | one `InstancedMesh` of discs| multiply 0.62 sky, 0.8 deep; |
|       | (no GTAO: WebGL, own GLSL)  | r = half*1.3+.2 in .42-1.8;  |
|       |                             | core 1-smoothstep(.04,.5,r)  |

## Faults named three times (law 2)

None yet.

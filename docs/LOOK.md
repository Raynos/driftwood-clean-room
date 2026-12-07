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

| Reference | Shadow/height | Horizon | Steps | Far sat | Sky |
|-----------|---------------|---------|-------|---------|-----|
| (owed)    |               |         |       |         |     |

## Read receipts (bible "How to read this", 3)

One line per technique, written before that area's first commit:
`§ | API | starting values`.

| §     | API | Starting values |
|-------|-----|-----------------|
| (none yet) |  |                 |

## Faults named three times (law 2)

None yet.

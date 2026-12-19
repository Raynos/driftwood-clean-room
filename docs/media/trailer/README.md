# The trailer

![Poster: the whole archipelago at once](driftwood-trailer-30s-poster.jpg)

## Driftwood Isle in 30 s

A bright ring of islands lies under a huge ringed planet, and beneath
their sea hangs a second world that has the water for its sky. On the
way there you fly up a mountain on warm air, ride a zipline and a manta,
walk out to a wreck as the tide drains away, and sail under a pirate
ship's guns to the rim of a whirlpool. Then a diving bell takes you down
to the Pearl Warden's palace and to Old Hunger, a sea beast whose jaws
fill the screen.

## The files

| File                               | What it is               | Size    |
|------------------------------------|--------------------------|---------|
| `driftwood-trailer-30s.mp4`        | The master, 1080p, sound | 39.4 MB |
| `driftwood-trailer-30s-web.mp4`    | The same, for a website  | 23.1 MB |
| `driftwood-trailer-30s-loop.mp4`   | 720p, silent, no card    | 7.7 MB  |
| `driftwood-trailer-30s-poster.jpg` | Frame 0 of the master    | 0.3 MB  |

Watch [the master](driftwood-trailer-30s.mp4), [the web
copy](driftwood-trailer-30s-web.mp4) or [the
loop](driftwood-trailer-30s-loop.mp4). All are H.264 High at 30 fps. The
loop is the first 26 s, the shots before the title card, so it crops
cleanly on a tall screen.

- What: 16 shots and a card in three acts: the world (the archipelago,
  Port Barnacle, the camp by firelight, Lanternroot under the sea), the
  play (the warm-air vent, the zipline, the tide, Skimmer, a barnacle
  bruiser, the Grinning Gull's broadside, the trident's lightning), and
  the spectacle (the Maelstrom, the diving bell, the Pearl Warden, Old
  Hunger at the Throne of Tides).
- Where: every shot is a scene in `tools/media/trailer/shots.js`; the
  edit is `trailer-30` in `cuts.json`, the sound design
  `design-30.json`, the card `trailer.cards.logo30` in
  `tools/media/adapter.js`. The storyboard and the checks are in
  [TRAILER-30.md](TRAILER-30.md).
- Why: an island zone whose sea is held up over a second world, and the
  ways down into it (ZONE-DESCRIPTION.md; docs/DESIGN.md).
- How: the HUD is off and every frame is recorded on a fixed clock. The
  sound is the game's own score and effects, rendered offline, over a
  layer of booms, risers and hits. Staging is the same as the stills:
  the story is stepped to the right quest, foes are spawned, the hero
  cannot die, lenses are held.

## Remaking it

One command, with `serve.mjs` running on a build ("Re-shooting it" in
`../README.md`):

```sh
node tools/media/shoot.mjs trailer
```

It records the shots and the card, renders the score, cuts, masters and
reviews, and replaces the four files here only when the review passes.
After a change to the edit or the sound alone, `trailer/make.mjs --from
<frames>` does the same from frames already recorded, in about a minute
or two.

In this master the card comes up one frame early, on frame 779, so its
loop was cut by hand to end one frame sooner, at 25.97 s: `make.mjs
--copies` would catch a frame of the card. Its blurred last frame was
left off, so it is 899 frames long. Both came from a frame the old cut
lost at the card; `cut.mjs` keeps it now, and a remade trailer is 900
frames with the card on frame 780.

# The trailer

![Poster: somebody is on the Throne, inside the wall of
water](driftwood-trailer-30s-poster.jpg)

## Driftwood Isle V3 in 30 s

A boy in a very small boat shouts at a storm. He is looking for his
sister. The sea walks away from a wreck, there is a second sky under the
water, a pirate ship opens fire, and somebody is sitting inside a wall of
light: "...You're late."

The words are the game's own recorded lines, the music is its own theme
(Tidecaller), and the pictures are its own scenes and fights.

## The files

| File                               | What it is               | Size    |
|------------------------------------|--------------------------|---------|
| `driftwood-trailer-30s.mp4`        | The master, 1080p, sound | 39.2 MB |
| `driftwood-trailer-30s-web.mp4`    | The same, for a website  | 22.9 MB |
| `driftwood-trailer-30s-loop.mp4`   | 720p, silent, no card    | 7.6 MB  |
| `driftwood-trailer-30s-poster.jpg` | The poster               | 0.3 MB  |

All are H.264 High at 30 fps.

- The storyboard is [TRAILER-V3.md](TRAILER-V3.md). V2's storyboard and
  checks are kept in [TRAILER-30.md](TRAILER-30.md); V2's films are in the
  Git history.
- Every shot is a scene in `tools/media/trailer/shots.js` (the `v3-`
  ones). The edit, with its voices and music, is `trailer-30` in
  `cuts.json`.
- Filmed on the frozen build of 22 December 2026 (`d87eba03`). One shot,
  Marin's "You're late", is from that morning's build: the new recording
  began with the camera still flying down to the Throne.

## Remaking it

One command, with `serve.mjs` running on a build ("Re-shooting it" in
`../README.md`):

```sh
node tools/media/shoot.mjs trailer
```

It records the shots and the card, lays the voices over the theme, cuts,
masters and reviews, and replaces the four files here only when the
review passes. After a change to the edit or the sound alone,
`trailer/make.mjs --from <frames>` does the same from frames already
recorded, in about two minutes.

Look at the first frames of every new shot before you keep it. On a busy
machine a scene can start recording while its camera is still on the way.

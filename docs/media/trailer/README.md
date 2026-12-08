# Trailers

Two cuts, 30 s and 15 s, each in landscape (1920x1080) and portrait
(1080x1920), H.264 at 30 fps with AAC sound at -16 LUFS. Every shot is
the game itself with the HUD off, recorded frame by frame on the fixed
clock; the edit is cut to a 104 bpm grid (the score's daytime theme),
and the sound is the game's own generative score and effect recipes
rendered offline through its own mix (`tools/media/trailer/audio.ts`,
from `src/audio`). The last six beats are the title card. Staging is
the same as the stills: the story is stepped to the right quest, foes
are spawned, the hero cannot die, lenses are held.

| File                                                       | Length |
|------------------------------------------------------------|--------|
| [driftwood-30s.mp4](driftwood-30s.mp4)                     | 30 s   |
| [driftwood-30s-portrait.mp4](driftwood-30s-portrait.mp4)   | 30 s   |
| [driftwood-15s.mp4](driftwood-15s.mp4)                     | 15 s   |
| [driftwood-15s-portrait.mp4](driftwood-15s-portrait.mp4)   | 15 s   |

## The 30 s cut

![Poster, 30 s](driftwood-30s-poster.jpg)

The zone from outside the cube, Castaway Camp from the air, the
Sandpiper under sail, the Twin Palms zipline, the sea pouring back
over the Stepping Sands, Skimmer through the Coral Gardens and down
through the floor of the sea, Lanternroot in the Dry Deep, the diving
bell breaking through the ceiling, then the fights: the sword on the
sands, the trident's lightning, the deck of the Grinning Gull, a
storm at sea, the Maelstrom, the Pearl Warden lunging at the lens,
and Old Hunger looming over the hero at the Throne of Tides; then the
card. The score moves title, day,
underwater, deep, combat, boss and victory, with the game's own sail,
zipline, tide, splash, manta, bell, sword, lightning, cannon, thunder
and roar effects on the cuts.

- What: the zone top to bottom in the order a player meets it, the
  surface first, then the sea, then the Dry Deep, then the fights.
- Where: every shot is a scene in `tools/media/trailer/shots.js`
  with its place; the edit is `tools/media/trailer/cuts.json`.
- Why: an island zone whose sea is held up over a second world, and
  the ways down into it (ZONE-DESCRIPTION.md; docs/DESIGN.md).
- Weak: the Grinning Gull shot is a fight at arm's length on her
  deck, crew and blades close to the lens; the dive through the floor
  of the sea is mostly open blue water; the tide shot is a quiet beat
  between two fast ones; and in portrait the title runs nearly edge
  to edge.

![Poster, 30 s portrait](driftwood-30s-portrait-poster.jpg)

## The 15 s cut

![Poster, 15 s](driftwood-15s-poster.jpg)

The zone, the Sandpiper, Skimmer in the Coral Gardens and through the
floor of the sea, Lanternroot, the sword fight, the Gull's deck and
Old Hunger, then the card.

![Poster, 15 s portrait](driftwood-15s-portrait-poster.jpg)

## Re-cutting

See "Re-shooting it" in `../README.md`, step 4. The shots are
recorded once per aspect; `cuts.json` takes frames from each by beat,
so a re-cut needs no new recording. Run `trailer/render.mjs` from the
scratch build copy with Vite's cache pointed outside `node_modules`
(it is a symlink to the repo's).

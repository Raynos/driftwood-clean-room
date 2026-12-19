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
| [driftwood-trailer-30s.mp4](driftwood-trailer-30s.mp4) new | 30 s   |
| [driftwood-30s.mp4](driftwood-30s.mp4)                     | 30 s   |
| [driftwood-30s-portrait.mp4](driftwood-30s-portrait.mp4)   | 30 s   |
| [driftwood-15s.mp4](driftwood-15s.mp4)                     | 15 s   |
| [driftwood-15s-portrait.mp4](driftwood-15s-portrait.mp4)   | 15 s   |

## The polished 30 s cut (new, 2026-12-18)

![Poster, polished 30 s](driftwood-trailer-30s-poster.jpg)

The new cut, landscape only, beside the older ones until it has been
watched and approved. It is held to a thirty-point bar (the hero faces
the lens, no HUD in the world, a moving lens on every shot, every cut
on the beat) and shows as much of the game as 30 s holds: the whole
archipelago, Port Barnacle, the camp by firelight and Lanternroot
under the sea; then the warm-air vent, the zipline, the tide draining
off the Marigold's causeway, Skimmer, a barnacle bruiser turned on his
back, the Grinning Gull's broadside and the trident's lightning; then
the Maelstrom, the diving bell dropping into the Dry Deep, the Pearl
Warden, and the hero charging Old Hunger at the Throne of Tides; then
the card over Halo Atoll and Emberpeak.

- What: [driftwood-trailer-30s.mp4](driftwood-trailer-30s.mp4),
  1920x1080, 30 fps, about 10 Mbps (about 40 MB), sound mastered to
  -14 LUFS with a sound-design layer (booms, risers, whooshes, hits,
  a sting) under the game's own score and effects.
- How: the storyboard, the list of what the room is proud of and the
  bar's table are in [TRAILER-30.md](TRAILER-30.md). Shots are the
  `t30-` scenes in `tools/media/trailer/shots.js`, the edit is
  `trailer-30` in `cuts.json`, the sound design is `design-30.json`.
- Remake: `render.mjs trailer-30`, then `cut.mjs <frames> <out>
  trailer-30 --aspect l`, then `polish.mjs --video <cut> --score
  <frames>/trailer-trailer-30.wav --design
  tools/media/trailer/design-30.json --out <polished>`, then
  `levels.mjs <polished> --design tools/media/trailer/design-30.json
  --out docs/media/trailer/driftwood-trailer-30s.mp4` (it rides the
  loudness act by act), then `review.mjs <mp4> --out <dir> --card 26`
  (it checks the format and writes a strip per shot to read).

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

## Three more (8 Dec)

Three cuts made from first principles beside the two above, each with
its own shots, edit, score and supers (lines of type laid over the
picture in the game's own UI face). Same formats, same grid, same
sound. The end card is the game's own title-screen logo over the
island at dusk (`trailer.cards.logo` in the adapter).

| File                                                     | Length |
|----------------------------------------------------------|--------|
| [driftwood-main-45s.mp4](driftwood-main-45s.mp4)         | 45 s   |
| [driftwood-main-45s-portrait.mp4][m-p]                   | 45 s   |
| [driftwood-world-30s.mp4](driftwood-world-30s.mp4)       | 30 s   |
| [driftwood-world-30s-portrait.mp4][w-p]                  | 30 s   |
| [driftwood-quests-30s.mp4](driftwood-quests-30s.mp4)     | 30 s   |
| [driftwood-quests-30s-portrait.mp4][q-p]                 | 30 s   |

[m-p]: driftwood-main-45s-portrait.mp4
[w-p]: driftwood-world-30s-portrait.mp4
[q-p]: driftwood-quests-30s-portrait.mp4

### Main, 45 s

![Poster, main](driftwood-main-45s-poster.jpg)

The game in three acts. Dawn on the sea ("You wash up with a
driftwood sword"), Castaway Camp, the Sandpiper under sail ("Set
sail"), racing a fish past the sea stacks, the zipline, the Stepping
Sands draining, the lighthouse at night. Black: "The sea is held up".
Down through the Crown Stones, the ceiling and on to the Throne
("Go deeper"), Lanternroot, a whale over the deep, Skimmer, the
Glasswater Falls. Then the fights: a storm, the Grinning Gull's
broadside, the sword's wave, the Maelstrom, the trident, the Gull's
deck, Admiral Maw, the Pearl Warden. Black: "Crown the tide". Old
Hunger rises; the logo. Score: title, day, sail, night, silence,
underwater, deep, combat, boss, silence, finale, victory.

- Weak: the dawn opening is the sea and the island, the hero is not
  in it; the whale is small in its frame; Admiral Maw's fight is far
  from the lens.

### World, 30 s

![Poster, world](driftwood-world-30s-poster.jpg)

"Above the sea: islands of every kind": the zone, the port,
Stiltwick, the lighthouse, the atoll, Emberpeak. "Long golden days",
"Short blue nights", "Storms you see coming". "Below the sea: a
whole dry world": the dive at the Falls, Lanternroot, a whale, the
Shell Dunes, the Bonefields, the quarry, the Throne. "Above and
below: 41 places to explore"; the logo.

- Weak: the storm shot ends on a white lightning flash; the
  Bonefields and the quarry are both deep blue and read alike.

### Quests, 30 s

![Poster, quests](driftwood-quests-30s-poster.jpg)

The HUD on, as played (desktop layout, chat hidden). Nana Kai's first
words ("The Tide Crown: a story in 13 quests"), the crab fight and
its title, "Quest 4: Low tide at the Marigold" (the tide bell, the
sands, Rustjaw's boss bar), "Quest 6: The ray in the net", "Quest 9:
The Grinning Gull", "Quest 10: Into the Maelstrom", "Six weapons, on
land and under water" (harpoon, flintlock, anchor), a quest done and
a level up ("And on the side: 21 side quests, 5 bosses"), the Pearl
Warden, "Quest 13: Crown the tide" with Old Hunger's bar; the logo.

- Weak: the Quest 4 kicker sits close to the game's own toast at the
  top; in portrait the Gull's deck is seen from over the rail, not
  from among the crew.

![Poster, main portrait](driftwood-main-45s-portrait-poster.jpg)

### How they are made

The shots are the block "The three trailers of 2026-12-08" in
`tools/media/trailer/shots.js`
(`screen: true` ones record the whole page, HUD and all, one
screenshot per stepped frame); the edits are `main`, `world` and
`quests` in `cuts.json`. `render.mjs main world quests` renders the
sound and the supers, `cut.mjs ... main world quests` cuts them.

## Re-cutting

See "Re-shooting it" in `../README.md`, step 4. The shots are
recorded once per aspect; `cuts.json` takes frames from each by beat,
so a re-cut needs no new recording. Run `trailer/render.mjs` from the
scratch build copy with Vite's cache pointed outside `node_modules`
(it is a symlink to the repo's).

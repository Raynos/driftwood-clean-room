# How the 30 s trailer was made

`driftwood-trailer-30s.mp4`: 1920x1080, 30 fps, about 10 Mbps, -14
LUFS. Made 2026-12-18 against the shared trailer bar (B1-B30, the
thirty points every room's polished trailer is held to). This is the
fourth pass: blind reviews scored the first two 6/10 and the third
7.5/10 (see "What the fourth pass fixed"). The edit is `trailer-30` in
`tools/media/trailer/cuts.json`, its shots are the `t30-*` scenes in
`tools/media/trailer/shots.js`, the card is the adapter's `logo30`,
and the sound-design layer is `tools/media/trailer/design-30.json`
(`polish.mjs`, then `levels.mjs`).

## What the room is proud of (B26)

Ticked only where a stranger should be able to name it from the cut:
23 of 32 (72%), under the bar's 80%. The last pass ticked 26, and a
blind reviewer could read about 22. Background glimpses no longer
count.

- [x] The whole archipelago in its cube: every island at once (zone)
- [x] Emberpeak, the smoking mountain, lava and light shaft (zone, card)
- [x] The Maelstrom, the boat on its rim (maelstrom)
- [x] Port Barnacle: town, walls, grand stair, quays (port)
- [x] Castaway Camp at night: fire, board, castaways (camp)
- [x] The Dry Deep: the sea as a ceiling (lantern, bell)
- [x] Lanternroot, the lantern village under the sea (lantern, bell)
- [x] Lighthouse Rock (zipline)
- [x] The Twin Palms zipline, hands on the cable (zipline)
- [x] The tide draining the Stepping Sands (tide)
- [x] Wrecker's Teeth and the wreck of the Marigold (tide)
- [x] Halo Atoll, a ring of sand round a lagoon (vent, card)
- [x] Skimmer, the manta mount, under the sea (skimmer)
- [x] The Coral Gardens' reef (skimmer, trident)
- [x] Shore foes: the barnacle bruiser (sword)
- [x] The trident's chain lightning (trident, warden)
- [x] Reef foes: reef eel, lantern jelly (trident)
- [x] The Grinning Gull and her broadside (broadside)
- [x] The Sandpiper under sail (broadside, maelstrom)
- [x] The ringed planet (zipline)
- [x] The diving bell dropping into the Dry Deep (bell)
- [x] The Pearl Warden in the lit Pearl Palace (warden)
- [x] Old Hunger at the Throne of Tides (finale, hunger)
- [ ] The sword's breaking wave: thrown at Old Hunger, but at that
      size it reads as a white slash
- [ ] The Crown Stones: background only, behind the Gull
- [ ] Glasswater Falls: a thread of white in the zone shot only
- [ ] A sunset at sea: cut, one more boat seen side-on
- [ ] A storm: cut for the same reason
- [ ] Swimming: a swimmer at the surface is under opaque water
- [ ] The harpoon: first person in play, too small seen from outside
- [ ] The Grinning Gull's deck fight: lanterns cut by the near plane
- [ ] Whales and dolphins: never long enough to read

Not on the list but in the cut: the warm-air vent that lifts the hero
up Emberpeak's flank (vent).

## The storyboard (B21)

16 picture shots and the card at 120 bpm: 60 beats of 0.5 s, 15 whole
frames each, every cut on its beat (`"grid": true`). The score is
played at that tempo too (below). Times are seconds.

### 0-7 s, the world

1. 0.0, 4 beats, **zone**. The whole archipelago. Crane down and in.
   Boom, title state from its full bar.
2. 2.0, 3 beats, **port**. Port Barnacle. Descending push.
3. 3.5, 3 beats, **camp**. Castaway Camp by firelight, Emberpeak's
   lava behind. Slow push.
4. 5.0, 4 beats, **lantern**. The hero walks out through Lanternroot
   under the sea's ceiling. The lens backs off ahead of him. Riser.

### 7-18.5 s, the play

5. 7.0, 3 beats, **vent**. The hero, arms out and face to the lens,
   climbs from the foot of the frame to its top on a warm-air vent,
   Halo Atoll below. Boom, explore_day state.
6. 8.5, 4 beats, **zipline**. Off the lookout, past the lens and away
   towards Emberpeak, the planet overhead.
7. 10.5, 4 beats, **tide**. The sea drains at once and the causeway
   to the Marigold comes up, the planet behind. Slow push.
8. 12.5, 2 beats, **skimmer**. The hero on Skimmer over the reef.
9. 13.5, 3 beats, **sword**. One on one with a barnacle bruiser; the
   heavy blow at 14.5 turns him on his back. Combat state.
10. 15.0, 4 beats, **broadside**. The Gull's guns fire over the
    Sandpiper and the balls come down round her.
11. 17.0, 3 beats, **trident**. Chain lightning at 17.5 through the
    eel to the jelly, then a thrust. Riser.

### 18.5-26 s, the spectacle

12. 18.5, 3 beats, **maelstrom**. The Sandpiper on the rim, a small
    orbit. Boom, finale state.
13. 20.0, 3 beats, **bell**. The bell sinks through the Dry Deep
    past Lanternroot.
14. 21.5, 3 beats, **warden**. Two thrusts, a sweep, then lightning
    into the Pearl Warden.
15. 23.0, 4 beats, **finale**. The hero charges into Old Hunger's
    opening jaws, the lens running with him. Boom, roar.
16. 25.0, 2 beats, **hunger**. All of Old Hunger's head and the hero
    before it: the wave flies, the hit at 25.5 snaps his jaw shut
    and throws his head up and back.

### 26-30 s, the card

17. 26.0, 8 beats, **card-logo30**. "Driftwood Isle" over Halo Atoll,
    Emberpeak behind. Victory state, sting.

## The bar (B1-B30)

B1-B6 are `review.mjs`'s report on the shipped file. The rest is read
by eye from its frames, by the lane that made it, not a blind reviewer.

| Item | Pass | Note                                                     |
|------|------|----------------------------------------------------------|
| B1   | yes  | 1920x1080, 30 fps, yuv420p, H.264 High, 29.97 s          |
| B2   | yes  | 10.3 Mbps, 39.4 MB                                       |
| B3   | yes  | -14 LUFS, true peak -2.2 dBTP, no silence                |
| B4   | yes  | frame 0 is the whole archipelago in daylight             |
| B5   | yes  | no flat frame, no repeated frame                         |
| B6   | yes  | shots 1.0-2.0 s, card 4.0 s; the detector also reads Old |
|      |      | Hunger's hit flash at 25.47 as a cut                     |
| B7   | part | face or three-quarter, but the zipline ends on his back  |
|      |      | and a spin in the Warden fight shows it for some frames  |
| B8   | yes  | strides look right in the walk and the charge            |
| B9   | yes  | hands on the cable; no clipping; crab's feet on the sand |
| B10  | yes  | one subject per shot                                     |
| B11  | part | every foe is fought or fights; the trident stops a       |
|      |      | little short of the Warden, the spark bridges it         |
| B12  | yes  | no foe bars, markers, rings or telegraphs                |
| B13  | yes  | stray cables folded away; only the ridden line is drawn  |
| B14  | part | a faint line on the sea in the card's first two frames;  |
|      |      | the bell starts below the sea's ceiling                  |
| B15  | yes  | every underwater shot has a subject                      |
| B16  | yes  | two sailing shots and the bell, all different            |
| B17  | yes  | every lens moves on an eased glide                       |
| B18  | part | a lamp post enters the lantern shot for its last frames; |
|      |      | the bell's pennant leaves the top                        |
| B19  | part | the boat heads right in broadside, left at the Maelstrom |
| B20  | yes  | day, firelit night, lantern light, lit palace            |
| B21  | yes  | acts at 0, 7 and 18.5 s, a riser into each               |
| B22  | yes  | cuts and score share one 120 bpm pulse                   |
| B23  | yes  | in-points mid-move, last hits within half a second       |
| B24  | yes  | no supers                                                |
| B25  | yes  | title over living Halo Atoll, text on plates             |
| B26  | no   | 23 of 32 (72%); the bar asks for 80%                     |
| B27  | yes  | 13 places, 3 rides, 2 ships, 2 weapons, 2 bosses         |
| B28  | yes  | Maelstrom, bell, Warden, the charge, the blow            |
| B29  | yes  | no hole at a change of state, card included              |
| B30  | yes  | booms, risers, whooshes, hits, sting                     |

## What the fourth pass fixed

Only the shots the third review named were shot again.

- Vent: the riding pose holds both arms up before the face. The
  adapter's `pose('updraft', 'fall', 'smile')` draws the falling pose
  for it, the lens climbs slower than he does, and only the far side of
  each column of air is drawn, so nothing washes over his face.
- Hunger: the shot starts later in the swing, the burst is bigger, and
  flash, ring and recoil fall together on 25.5. The game places the
  boss afresh each step and opens his bite in one frame, so the recoil
  and the jaw are put on his bones.
- Trident and Skimmer: lenses turned to the reef, off the pale void
  where the sea floor ends.
- Bell: starts after the sky's clouds and the tree's far model swap.
- Tide: the drain starts with the shot; a push, no cropped bell frame.
- Maelstrom: a small orbit. Warden: wider, the tail in the frame.
- Zone: tilted up, Emberpeak's peak whole; new poster from it.
- Card: the logo lands in half the time and covers a line the game
  draws on the sea there; it shows for the card's first two frames.

## What the third pass fixed

- Tempo: the score's states run at 76 to 150 bpm in play, so a grid at
  one of them misses the others' beats. The edit now has its own `bpm`
  and `audio.ts` plays every state it uses at that tempo, with short
  crossfades (`fade`), a chosen starting `bar` and a `gain` each.
- Sags: no 2-3 s crossfade holes, and no voice limit in the offline
  render (it was dropping the quiet notes after a change of state).
- The crab fight is one on one, seen from the hero's front quarter,
  and each blow lands as the blade comes round (`late`).
- The trident hits what the hero faces; both foes are in front.
- The Gull's balls are aimed at the sloop and splash round her.
- Old Hunger gets a close charge and a blow that shows his whole head.
- The rock-wall opening, the falls, the sunset, the night boat and the
  storm are gone; the lit camp, the walk through Lanternroot and the
  vent are new.
- Struck foes flush instead of going white for several frames.

## Notes for the next pass

- The sim puts a walking foe back on its ground every step, so a foe
  that floats in the frame is lowered in its view (`yOff`), not in
  `e.pos`.
- Old Hunger's hit circle sits well inside his mouth: a sword swing
  never reaches him, the breaking wave does.
- The harpoon seen from outside, the caldera's crab and the anchor slam
  were tried and dropped.

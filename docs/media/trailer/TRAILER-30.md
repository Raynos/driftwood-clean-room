# The polished 30 s trailer

`driftwood-trailer-30s.mp4`: 1920x1080, 30 fps, about 10 Mbps, -14
LUFS. Made 2026-12-18 against the shared trailer bar (B1-B30, the
thirty points every room's polished trailer is held to), then remade
the same day after a blind review failed the first cut at 6/10 (see
"What the second pass fixed"). The edit is `trailer-30` in
`tools/media/trailer/cuts.json`, its shots are the `t30-*` scenes in
`tools/media/trailer/shots.js`, the card is the adapter's `logo30`,
and the sound-design layer is `tools/media/trailer/design-30.json`
(`polish.mjs`).

## What the room is proud of (B26)

Ticked: in the cut and readable on screen. 26 of 32 are in (81%).

- [x] The whole archipelago in its cube: every island at once (t30-zone)
- [x] Emberpeak, the smoking mountain, lava and light shaft (zone, card)
- [x] The Maelstrom: its funnel from the air, the boat on its rim
      (t30-zone, t30-maelstrom-b)
- [x] Port Barnacle: town, walls, grand stair, quays (t30-port)
- [x] The Dry Deep: the sea as a ceiling, the island's roots (t30-ceiling)
- [x] Lanternroot, the lantern village under the sea (ceiling, bell)
- [x] Glasswater Falls, the sea pouring into the Dry Deep (t30-falls)
- [x] Lighthouse Rock, by day and lit at night (zipline, night)
- [x] The Twin Palms zipline, hands on the cable (t30-zipline)
- [x] The tide: the planet pulls the sea off the Stepping Sands (t30-tide)
- [x] Wrecker's Teeth and the wreck of the Marigold (t30-tide)
- [x] The Crown Stones (t30-broadside, behind the Gull)
- [x] Halo Atoll, a ring of sand round a lagoon (the card)
- [x] Skimmer, the manta mount, under the sea (t30-skimmer)
- [x] The Coral Gardens' reef (t30-skimmer, t30-trident)
- [x] The sword's breaking wave, run across the frame (sword, finale)
- [x] Shore foes: barnacle bruiser, bilge deckhand (t30-sword)
- [x] The trident's chain lightning under water (t30-trident)
- [x] Reef foes: reef eel, tigerfin, lantern jelly (t30-trident)
- [x] The Grinning Gull and her broadside (t30-broadside)
- [x] The Sandpiper under sail (broadside, sunset, storm, Maelstrom)
- [x] A sunset at sea (t30-sunset)
- [x] The ringed planet over a lit night sea (t30-night)
- [x] The diving bell, through the ceiling into the Dry Deep (t30-bell)
- [x] A storm: rain and the spout round Stormwatch's spire (t30-storm)
- [x] The Pearl Warden in the lit Pearl Palace (t30-warden)
- [x] Old Hunger beached at the Throne of Tides, fought by the hero,
      his bone hounds round them (t30-finale)
- [ ] Swimming: a swimmer at the surface is under opaque water and
      does not read from above it; under water it reads as diving
- [ ] The harpoon: it aims in first person, a viewmodel at the lens
- [ ] The Grinning Gull's deck fight: lanterns cut by the near plane
- [ ] Whales and dolphins: a fin at most, never long enough to read
- [ ] Stiltwick, the village on sea stacks: no slot left in act 1
- [ ] Castaway Camp: its cables cross every framing of it

## The storyboard (B21)

18 picture slots, 104 bpm, 52 beats, every cut on its beat
(`"grid": true`). Times are seconds on the trailer's clock. Every boat
runs left to right.

### 0-8 s, the world

1. 0.00, beats 0-4, **t30-zone**. The whole archipelago from high in
   the cube's corner. Camera: a long crane down and in. Sound: boom,
   title state.
2. 2.31, beats 4-7, **t30-port**. Port Barnacle from the sea. Camera:
   descending push. Sound: whoosh, the port bell.
3. 4.04, beats 7-11, **t30-ceiling**. Under the sea: the sea's ceiling
   and Driftwood Isle's root in light shafts, then a late, fast tilt
   down to Lanternroot (late, so the Deep's far sky never shows).
   Sound: whoosh, deep state, bubbles, discover.
4. 6.35, beats 11-14, **t30-falls**. Glasswater Falls. Camera: truck
   and push. Sound: whoosh, splash, riser into 8 s.

### 8-20 s, the play

5. 8.08, beats 14-16, **t30-zipline**. The hero on the Twin Palms
   zipline, hands on the cable, Lighthouse Rock behind. Camera: leads,
   front quarter. Sound: boom, hit, sail state, zipline.
6. 9.23, beats 16-18, **t30-tide**. The sea drains off the Stepping
   Sands past the Marigold's wreck. Camera: high push from the open
   sea, the cables behind it. Sound: hit, tide rush.
7. 10.38, beats 18-20, **t30-skimmer**. The hero on Skimmer over the
   reef. Camera: leads from the front quarter. Sound: manta call.
8. 11.54, beats 20-23, **t30-sword**. The breaking wave runs across the
   frame through a crab and a deckhand who both attack. Camera: hero
   on the left third, three-quarter front. Sound: combat state, wave
   cast, hits.
9. 13.27, beats 23-25, **t30-trident**. Chain lightning across an eel,
   a tigerfin and a jelly, all alive to the cut. Camera: three-quarter
   front, push in. Sound: thrust, lightning.
10. 14.42, beats 25-28, **t30-broadside**. The Sandpiper abeam of the
    Grinning Gull as her guns fire. Camera: off the bow quarter. Sound:
    three cannons, splash, hits.
11. 16.15, beats 28-30, **t30-sunset**. The Sandpiper into the sunset.
    Camera: off her bow quarter, leading. Sound: sail catch, splash.
12. 17.31, beats 30-32, **t30-night**. The ringed planet over Lighthouse
    Rock at night, stars, a fin in the swell. Camera: low crane up.
    Sound: finale state, tide bell, hit, the swell into the bell.
13. 18.46, beats 32-35, **t30-bell**. The diving bell drops out of the
    sea's ceiling over Lanternroot's glow. Camera: north of the bell,
    sinking with it. Sound: dive, tide rush, splash, riser into 20 s.

### 20-26 s, the spectacle

14. 20.19, beats 35-37, **t30-storm**. The Sandpiper runs through a
    storm at Stormwatch. Camera: drifts across her line. Sound: boom,
    hit, boss state, thunder.
15. 21.35, beats 37-39, **t30-maelstrom-b**. The boat on the
    Maelstrom's rim. Camera: high, leading. Sound: hit, splash.
16. 22.50, beats 39-41, **t30-warden**. The Pearl Warden whole in its
    lit palace, the hero's trident at it. Camera: side-on, pushing in.
    Sound: hit, thrust, shell hit, screech.
17. 23.65, beats 41-45, **t30-finale**. Old Hunger beached, whole on
    the left; the hero on the right, face on, mid-swing; the breaking
    wave runs across the floor and hits him on beat 43 (24.81 s).
    Camera: 16 m off the hero's side, pushing in. Sound: heavy swing,
    wave cast, roar, crit and a design hit on beat 43.

### 26-30 s, the card

18. 25.96, beats 45-52, **card-logo30**. "Driftwood Isle" over Halo
    Atoll with Emberpeak behind at golden hour; the tag line and the
    three verbs on dark plates. Sound: victory state, sting.

## The bar (B1-B30)

Read from `review.mjs`'s report and its strips on the shipped file.

| Item | Pass | Note                                                      |
|------|------|-----------------------------------------------------------|
| B1   | yes  | 1920x1080, 30 fps, yuv420p, H.264 High, 30.00 s, faststart|
| B2   | yes  | 10.3 Mbps, 39.5 MB                                        |
| B3   | yes  | -13.8 LUFS, true peak -1.2 dBTP, no drop-out              |
| B4   | yes  | frame 0 is the whole archipelago in daylight              |
| B5   | yes  | no flat frame (hit flashes are part-frame)                |
| B6   | yes  | 18 shots, 1.1-2.3 s, card 4.0 s, no freeze                |
| B7   | yes  | face or three-quarter in every hero shot; none from behind|
| B8   | yes  | rides and swings move with the ground; no turning on spot |
| B9   | yes  | hands on the zipline cable, sword away; weapons out       |
| B10  | yes  | one subject per shot                                      |
| B11  | yes  | every foe in frame attacks or reacts; no swing at air     |
| B12  | yes  | `A.clean`: no foe bars, quest markers, rings, telegraphs  |
| B13  | yes  | zipline and root-lift cables framed out; no near clips    |
| B14  | yes  | no tint seams, no sky under the sea                       |
| B15  | yes  | the underwater shots all have a subject                   |
| B16  | yes  | boat in 4 slots and the bell, each a different set piece  |
| B17  | yes  | every lens moves on an eased glide                        |
| B18  | yes  | heroes on thirds; bosses whole; card text on plates       |
| B19  | yes  | every boat runs left to right                             |
| B20  | yes  | day, sunset, planet-lit night, storm, lit palace          |
| B21  | yes  | world 0-8, riser into 8.08, play 8-20, spectacle 20-26    |
| B22  | yes  | cuts on beats, each with an onset; the big hit on beat 43 |
| B23  | yes  | in-points mid-move; trident ends before any death         |
| B24  | yes  | no supers                                                 |
| B25  | yes  | title over living Halo Atoll, plates behind the tag line  |
| B26  | yes  | 26 of 32 (81%)                                            |
| B27  | yes  | 17 places, 2 rides, 2 boats, 2 weapons, 2 bosses, weather |
| B28  | yes  | 20-26 s: storm, Maelstrom, two bosses, the big hit        |
| B29  | yes  | score carried through 16-19 s (finale state, cues)        |
| B30  | yes  | booms 0/8.08/20.19, risers, whooshes, hits, sting         |

## What the second pass fixed

A blind review of the first cut scored it 6/10. What it failed on, and
what changed:

- The hero shot and Old Hunger shot (hero alone, swinging at air, the
  back of the head; the boss bobbing alone) are now one shot of the
  two together, in his beached phase, the wave hitting on a beat.
- The beach fight: the idle ghost is gone, the lens is side-on with
  the hero on the left third, both foes attack and the wave crosses
  the frame.
- The zipline: the adapter lifts the hero until the hands close on
  the cable and puts the sword away for the ride (clean mode only).
- Cables: the tide, ceiling and bell shots and the card are reframed
  (the bell drops west of Lanternroot, the card is over Halo Atoll).
- Tint seam and sky under the sea: reframed out.
- Sunset and night were one shot twice: the night is now the ringed
  planet over Lighthouse Rock; every boat runs left to right.
- The Pearl Warden: framed whole, the palace's lit floor and columns
  in frame.
- Sound: a cue on every cut beat, hits on the quiet cuts, the big
  impact on beat 43, the finale state and a swell through 16-19 s.
- The trident shot ends with every foe alive; the card's tag line sits
  on a plate.

## Notes for the next pass

- The storm's lightning is off in t30-storm: each strike whites the
  whole frame for a few frames, which reads as a flash cut.
- Old Hunger is put straight into his third phase for t30-finale: in
  the first two he is in the falling sea or swimming laps, too high or
  too close for a lens that also holds the hero.

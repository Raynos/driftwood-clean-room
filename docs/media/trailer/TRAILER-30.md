# The polished 30 s trailer

`driftwood-trailer-30s.mp4`: 1920x1080, 30 fps, about 10 Mbps, -14
LUFS. Made 2026-12-18 against the shared trailer bar (B1-B30, the
thirty points every room's polished trailer is held to). The edit is
`trailer-30` in `tools/media/trailer/cuts.json`, its shots are the
`t30-*` scenes in `tools/media/trailer/shots.js`, and the sound-design
layer is `tools/media/trailer/design-30.json` (`polish.mjs`).

## What the room is proud of (B26)

Ticked: in the cut. 24 of 29 are in (83%).

- [x] The whole archipelago in its cube: every island at once (t30-zone)
- [x] Emberpeak, the smoking mountain, and its light shaft (t30-zone)
- [x] The Maelstrom from the air, its funnel in the sea (t30-zone)
- [x] Port Barnacle: town, walls, grand stair, quays (t30-port)
- [x] The Dry Deep: the sea as a ceiling, the island's roots (t30-ceiling)
- [x] Lanternroot, the lantern village under the sea (t30-ceiling)
- [x] Glasswater Falls, the sea pouring into the Dry Deep (t30-falls)
- [x] Lighthouse Rock and the Twin Palms zipline (t30-zipline)
- [x] The tide: the planet pulls the sea off the Stepping Sands (t30-tide)
- [x] Skimmer, the manta mount, under the sea (t30-skimmer)
- [x] Swimming and the Coral Gardens' reef (t30-skimmer, t30-trident)
- [x] The sword and its breaking-wave skill (t30-sword, t30-hero)
- [x] Shore foes: barnacle bruiser, bilge deckhand, lost sailor
      (t30-sword)
- [x] The trident's chain lightning under water (t30-trident)
- [x] Reef foes: reef eel, tigerfin, lantern jelly (t30-trident)
- [x] The Grinning Gull and her broadside (t30-broadside)
- [x] The Sandpiper under sail (t30-broadside, sunset, night, storm)
- [x] A sunset at sea (t30-sunset)
- [x] A lit night: the boat lantern under the stars (t30-night)
- [x] The diving bell, through the ceiling into the Dry Deep (t30-bell)
- [x] A storm: rain, the spout round Stormwatch's spire (t30-storm)
- [x] The Maelstrom up close, the boat on its rim (t30-maelstrom-b)
- [x] The Pearl Warden, boss of the Pearl Palace (t30-warden)
- [x] Old Hunger and the Throne of Tides, the sea falling round the
      arena (t30-hunger, t30-hero)
- [ ] Castaway Camp (it is the card's living picture, not a shot)
- [ ] The harpoon: it aims in first person, a viewmodel near the lens
- [ ] The Grinning Gull's deck fight: lanterns cut by the near plane
- [ ] Whales and dolphins: never in frame long enough to read
- [ ] Stiltwick, the village on sea stacks: no slot left in act 1

## The storyboard (B21)

19 picture slots, 104 bpm, 52 beats. Every cut is on a beat
(`"grid": true`). Times are seconds on the trailer's clock.

### 0-8 s, the world

1. 0.00, beats 0-4, **t30-zone**. The whole archipelago from high in
   the cube's corner, Emberpeak and its light shaft, the Maelstrom.
   Camera: a long crane down and in. No hero. Sound: boom, title
   state, the score's open.
2. 2.31, beats 4-7, **t30-port**. Port Barnacle from the sea. Camera:
   descending push toward the grand stair. No hero. Sound: whoosh,
   the port bell.
3. 4.04, beats 7-11, **t30-ceiling**. Under the sea: the lens looks up
   at the sea's ceiling and Driftwood Isle's root, then tilts down to
   Lanternroot's glowing caps. Camera: tilt-down with a drift. No
   hero. Sound: whoosh, deep state, bubbles, discover.
4. 6.35, beats 11-14, **t30-falls**. Glasswater Falls into the Dry
   Deep, the pavilion between them. Camera: truck right and push in.
   No hero. Sound: whoosh, splash, riser into 8 s.

### 8-20 s, the play

5. 8.08, beats 14-16, **t30-zipline**. The hero rides the Twin Palms
   zipline, Lighthouse Rock behind. Camera: leads, three-quarter
   front, low. Hero faces the run. Sound: boom, sail state, zipline.
6. 9.23, beats 16-18, **t30-tide**. The Stepping Sands as the tide
   drains: sandbars rise out of the sea. Camera: slow push. Sound:
   whoosh, tide rush.
7. 10.38, beats 18-20, **t30-skimmer**. The hero on Skimmer the manta
   over the reef. Camera: flanks from the front quarter. Hero faces
   the way the manta swims. Sound: whoosh, manta call, bubbles.
8. 11.54, beats 20-23, **t30-sword**. On the sands: the sword's
   breaking wave scatters three shore foes, then a combo. Camera:
   three-quarter front, pushes in. Hero faces the foes. Sound:
   combat state, wave cast, hits; design hit on the wave.
9. 13.27, beats 23-25, **t30-trident**. Under water: the trident's
   chain lightning across an eel, a tigerfin and a jelly. Camera:
   three-quarter front, pushes in. Hero faces the foes. Sound:
   whoosh, lightning, hits.
10. 14.42, beats 25-28, **t30-broadside**. The Sandpiper abeam of the
    Grinning Gull as her guns fire across the hero's bow. Camera:
    off the bow quarter, both ships. Sound: whoosh, three cannons,
    splash; design hits on the volley.
11. 16.15, beats 28-30, **t30-sunset**. The Sandpiper sailing into the
    sunset. Camera: off her bow quarter, leading. Sound: whoosh,
    explore-night state, sail catch, creak.
12. 17.31, beats 30-32, **t30-night**. The lit boat at night, stars
    and islands behind. Camera: leads off the bow. Sound: splash.
13. 18.46, beats 32-35, **t30-bell**. The diving bell drops out of the
    sea's ceiling into the Dry Deep above Lanternroot. Camera:
    follows down beside the bell, tilting down. Sound: whoosh,
    underwater state, dive, bubbles, discover; riser into 20 s.

### 20-26 s, the spectacle

14. 20.19, beats 35-37, **t30-storm**. The Sandpiper crosses a storm
    at Stormwatch: rain, the spout round the spire. Camera: a fixed
    lens drifting across her line. Sound: boom, boss state, thunder.
15. 21.35, beats 37-39, **t30-maelstrom-b**. The boat on the rim of
    the Maelstrom, the funnel wall round her. Camera: high, leading
    off the bow. Sound: whoosh, splash, tide rush; design hit.
16. 22.50, beats 39-41, **t30-warden**. The Pearl Warden's charge
    meets the hero's trident in the Pearl Palace. Camera: side-on to
    both, pushing in. Hero faces the boss. Sound: whoosh, thrust,
    shell hit, screech.
17. 23.65, beats 41-43, **t30-hunger**. Old Hunger rises over the
    Throne of Tides as the sea falls round the arena. Camera: low
    push toward the boss. Hero behind the lens (the boss is the
    subject). Sound: whoosh, boss phase, roar; design hit.
18. 24.81, beats 43-45, **t30-hero**. The hero, low and three-quarter,
    throws the sword's breaking wave at Old Hunger. Camera: low,
    front three-quarter, pushes in. Hero faces the boss. Sound:
    whoosh, heavy swing, wave cast, crit; design hit.

### 26-30 s, the card

19. 25.96, beats 45-52, **card-logo**. "Driftwood Isle" over Castaway
    Camp at golden hour, the lens drifting; the tag line and "Wash up
    · Set sail · Go deeper". Sound: victory state, quest done, sting.

## The bar (B1-B30)

Read from `review.mjs`'s report and its strips on the shipped file.

| Item | Pass | Note                                                      |
|------|------|-----------------------------------------------------------|
| B1   | yes  | 1920x1080, 30 fps, yuv420p, H.264 High, 30.00 s, faststart|
| B2   | yes  | 10.2 Mbps, 39 MB                                          |
| B3   | yes  | -13.7 LUFS, true peak -1.1 dBTP, no drop-out              |
| B4   | yes  | frame 0 is the whole archipelago in daylight              |
| B5   | yes  | no flat frame (storm strikes turned off, see below)       |
| B6   | yes  | 19 shots, 1.1-2.3 s, card 4.0 s, no freeze                |
| B7   | yes  | face or three-quarter in every hero shot; none from behind|
| B8   | yes  | runs and rides move with the ground; no turning on a spot |
| B9   | yes  | staged on the ground or in the water, weapon out          |
| B10  | yes  | one subject per shot                                      |
| B11  | yes  | every swing hits a foe in frame; foes made tough to last  |
| B12  | yes  | `A.clean`: no foe bars, quest markers, rings, telegraphs  |
| B13  | yes  | no clip; near-lens rocks and lanterns staged out          |
| B14  | yes  | no pop-in or seams seen in the strips                     |
| B15  | yes  | the underwater shots all have a subject                   |
| B16  | yes  | no place, angle or action twice                           |
| B17  | yes  | every lens moves on an eased glide                        |
| B18  | yes  | horizon level; nothing under the card's text band         |
| B19  | yes  | moves flow; act changes step up                           |
| B20  | yes  | day, sunset, lit night, storm, glowing Deep               |
| B21  | yes  | world 0-8, riser into 8.08, play 8-20, spectacle 20-26    |
| B22  | yes  | every cut on the frame nearest its beat                   |
| B23  | yes  | in-points mid-move, out before the move dies              |
| B24  | yes  | no supers                                                 |
| B25  | yes  | title card over living Castaway Camp, in the safe area    |
| B26  | yes  | 24 of 29 (83%)                                            |
| B27  | yes  | 14 places, 2 mounts, 2 vehicles, 3 weapons, 2 bosses      |
| B28  | yes  | 20-26 s cuts every 1.15 s on the boss and set pieces      |
| B29  | yes  | score states follow the acts; effects on their pictures   |
| B30  | yes  | booms 0/8.08/20.19, riser, whooshes, hits, sting          |

## Notes for the next pass

- The storm's lightning is off in t30-storm: each strike whites the
  whole frame (the post flash) for a few frames, and review reads it
  as a 0.13 s cut. A strike far from the hero flashes less; a shot
  built round one bolt would need its own strip check.
- The harpoon aims in first person, so it has no third-person shot.
- Old Hunger's arena fills with falling sea for 4 s after the finale
  starts; a lens inside 44 m is crossed by it, so the shot starts
  after it has passed.

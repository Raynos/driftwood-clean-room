# Zone review, round 2: Driftwood

> Written by: Claude (Opus 5.5 merger lane)

A review of this game as an MMO zone, made 2026-12-08 at commit
`dca81c8`. Two reviewers played it separately and scored 56 criteria
out of 10 in six groups (G graphics, W zone and content, M a good and
fun MMO, A animation and detail, U UI and HUD, P polish); a third
merged the two. A `?` means nobody had the evidence to score it. Read
"Top ten gaps" and "Fix-first" for what to do next; `BORROW-R2.md`
beside this file is the build brief that follows from it.

**Evidence paths.** `O/` and `C/` are the Opus reviewer's shots and
logs and the Codex reviewer's captures and logs; they are kept outside
this repo. `CS/` and `Z/` are this repo at the commit above, and `M/`
is its `docs/media/`.

## How the zone was played (both drafts)

- Opus: a fresh save from the title by hand in phone portrait, 0 to 13 min
  of game clock (L1 to L4, mq01, most of mq02, a side quest, a lost
  happening, Old Pincer, five deaths); the room's story bot from that save
  through mq03 to L6; forged saves `mq10-level13.raw` (bot beat Dread
  Admiral Maw in 45 s), `mq12-level16.raw` (mq12 from Brakka, the Trench
  dived by hand from the sea surface, the Pearl Warden twice at L17) and
  `level19-final.js` (Old Hunger four times at L19, sword, 5 coconuts);
  every screen in mouse and touch modes. Debug teleports for the band 4-6
  fight, the Trench approach and the Warden retry.
- Codex: a fresh save by hand for 15:00 of game clock in portrait and
  landscape touch (L1 to L7: the boat by 3:39, Lighthouse Rock, Stiltwick
  and its raid, Port Barnacle, Cutthroat Point, The Dark Lamp; about five
  deaths); save and continue into desktop; staged fights in every band via
  the room's `MEDIA_ADAPTER.story`; The Drowned Court from the Deep floor
  (stalled) and from the sea (worked); the Warden won at L18 (anchor, 10
  coconuts, hand opening then the room's input-only bot with a leftover
  dodge listener); the throne-socket walk stalled and was staged onto the
  dais; Old Hunger won at L20 (anchor, 15 coconuts, hand opening then the
  room's finale bot at skill 0.6); the completion card and Keep exploring.

## Scores

`O` and `C` are the two drafts; `Sc` is the merged score.

| Id  | Criterion                       |  O |  C | Sc |
|-----|---------------------------------|---:|---:|---:|
| G1  | Look and feel                   |  8 |  8 |  8 |
| G2  | Detail of the zone              |  6 |  7 |  6 |
| G3  | Light and image                 |  7 |  7 |  7 |
| G4  | Composition                     |  6 |  7 |  6 |
| G5  | Biomes look distinct            |  7 |  8 |  7 |
| G6  | Effects                         |  8 |  7 |  8 |

| Id  | Criterion                       |  O |  C | Sc |
|-----|---------------------------------|---:|---:|---:|
| W1  | First five minutes              |  7 |  7 |  7 |
| W2  | Zone depth                      |  7 |  7 |  7 |
| W3  | Zone quests                     |  8 |  6 |  7 |
| W4  | Zone enemies                    |  7 |  7 |  7 |
| W5  | Special bosses                  |  6 |  7 |  6 |
| W6  | Combat activities               |  7 |  6 |  7 |
| W7  | Non-combat activities           |  8 |  8 |  8 |
| W8  | Exploring pays                  |  7 |  7 |  7 |
| W9  | Density and flow                |  6 |  6 |  6 |
| W10 | Built well                      |  5 |  5 |  5 |
| W11 | Happenings                      |  8 |  7 |  8 |
| W12 | Pillars and signature           |  8 |  8 |  8 |

| Id  | Criterion                       |  O |  C | Sc |
|-----|---------------------------------|---:|---:|---:|
| M1  | Feels alive                     |  8 |  7 |  8 |
| M2  | Levels and bands                |  7 |  6 |  6 |
| M3  | A hub                           |  7 |  8 |  8 |
| M4  | Quests, chat, shops as systems  |  8 |  7 |  8 |
| M5  | Loot and economy                |  7 |  7 |  7 |
| M6  | Core loop                       |  6 |  7 |  6 |
| M7  | Combat is fun                   |  5 |  6 |  5 |
| M8  | Movement and mounts             |  7 |  7 |  7 |
| M9  | Camera controls                 |  8 |  8 |  8 |
| M10 | Audio                           |  7 |  7 |  7 |
| M11 | World systems and return        |  8 |  7 |  8 |
| M12 | Verdict                         |  6 |  6 |  6 |

| Id  | Criterion                       |  O |  C | Sc |
|-----|---------------------------------|---:|---:|---:|
| A1  | Main character model            |  7 |  7 |  7 |
| A2  | Main character motion           |  6 |  6 |  6 |
| A3  | Combat animations               |  6 |  7 |  6 |
| A4  | Enemy models                    |  7 |  8 |  7 |
| A5  | Enemy animations                |  6 |  7 |  6 |
| A6  | NPC models                      |  7 |  7 |  7 |
| A7  | NPC animations                  |  6 |  6 |  6 |
| A8  | Mounts and creatures            |  7 |  7 |  7 |

| Id  | Criterion                       |  O |  C | Sc |
|-----|---------------------------------|---:|---:|---:|
| U1  | Title screen                    |  8 |  8 |  8 |
| U2  | Loading screen                  |  8 |  8 |  8 |
| U3  | HUD minimal                     |  6 |  5 |  6 |
| U4  | HUD on the phone                |  ? |  ? |  ? |
| U5  | HUD on desktop                  |  7 |  7 |  7 |
| U6  | Minimap                         |  7 |  7 |  7 |
| U7  | Zone map                        |  8 |  7 |  7 |
| U8  | Character and inventory         |  7 |  7 |  7 |
| U9  | Quest HUD and log               |  7 |  6 |  6 |
| U10 | Chat and shop UI                |  7 |  7 |  7 |
| U11 | Hints once, no dev chrome       |  7 |  7 |  7 |

| Id  | Criterion                       |  O |  C | Sc |
|-----|---------------------------------|---:|---:|---:|
| P1  | No placeholder                  |  7 |  7 |  7 |
| P2  | No slop                         |  6 |  6 |  6 |
| P3  | Every seen m², 360°             |  6 |  6 |  6 |
| P4  | Physics                         |  5 |  5 |  5 |
| P5  | Stability                       |  7 |  6 |  6 |
| P6  | Frame rate                      |  ? |  ? |  ? |
| P7  | Sanity check of done            |  3 |  4 |  4 |

## Category scores

| Category              | Score | ?s | Opus | Codex |
|-----------------------|------:|---:|-----:|------:|
| G Graphics            |  7.00 |  0 | 7.00 |  7.33 |
| W Zone and content    |  6.92 |  0 | 7.00 |  6.75 |
| M MMO                 |  7.00 |  0 | 7.00 |  6.92 |
| A Animated, detailed  |  6.50 |  0 | 6.50 |  6.88 |
| U UI and HUD          |  7.00 |  1 | 7.20 |  6.90 |
| P Polished            |  5.67 |  1 | 5.67 |  5.67 |
| **Overall**           |  6.68 |  2 | 6.73 |  6.74 |

## Criteria

### G: Graphics

**G1 Look and feel: 8** (opus 8, codex 8)

- Strength: The style is set from the first frame: a painted Wind Waker sky
  over the camp on the title, the sail-in on the Sandpiper's deck in
  turquoise shallows under the oversized ringed planet, cut-paper cloud
  banks and weathered timber. The lookout puts several islands, wreckage and
  the lighthouse in one view, and sailing out of Port Barnacle past the
  Crown Stones reads as one confident toon world; nothing looks like AI
  concept art.
- Weakness: The Dry Deep loses the style's warmth: blue on blue with few
  value steps, faceted rocks with nothing to read (the Forge Riser floor,
  the Trench water column), and the Maelstrom Keep is a plain blue stone
  box. On foot, shoulder-height leaves and stippled edges can take over the
  frame, so the busy camp path is a weaker introduction than the beach or
  the lookout.
- Evidence: O/p-002-title.png, O/p-003-intro.png, OB/184547-tick.png,
  O/d-005-sail.png, OB/185317-tick.png, C/lookout-deck-live.png,
  C/wash-ashore.png, C/camp-crab-path.png, OS/golden-d.jpg

**G2 Detail of the zone: 6** (opus 6, codex 7)

- Strength: Castaway Camp is dense and looks used: stalls, awnings, stacked
  crates, barrels, flags, lanterns, flowers, a pier and a zipline tower.
  Port Barnacle's half-timbered houses and market stalls are well dressed,
  the meadows carry flowers and grass clumps, and reef colour, wreck
  fragments and built stairs give the islands scale.
- Weakness: Much of the rock is big flat-shaded slabs with no surface detail
  (Port Barnacle's retaining walls, Lighthouse Rock's ledge, the Deep
  floor), and the stretches between sites carry far less than the
  settlements. The Trench is an empty blue column and the Sunken Palace is
  pale lilac slabs and columns on a flat void. On foot, sharp slopes and
  repeated tufts turn noisy.
- Evidence: O/d-011-l13.png, OB/184119-tick.png, O/d-019-trench-mid.png,
  O/d-020-trench-bottom.png, O/d-016-to-trench.png, C/meadow-entry.png,
  C/lookout-top.png, C/sunken-palace-live.png,
  M/zone/port-barnacle-quay-d.jpg
- Merge: Codex's 7 leaned on library frames of the quay and the coral
  gardens; the played shots of Port Barnacle's walls, the Trench and the
  palace hold it at 6.

**G3 Light and image: 7** (opus 7, codex 7)

- Strength: Toon light with coloured shadows and a rim; sunlit canvas, dark
  hut undersides and bright turquoise foam hold together at the beach. A
  pink and violet sunset, a blue (never black) night with lanterns, a storm
  that darkens and rains, and caustics in the shallows change the mood
  across the 15-minute day.
- Weakness: The night beach goes grey and flat and night values swallow
  small details, while some steep grass and rock faces look uniformly bright
  at noon. In the Dry Deep the light is one blue wash with glowing props, so
  forms do not sit in it, and contact shadows under props are weak.
- Evidence: O/p-030-pincer.png, O/p-032-pincer-fight.png, O/p-035.png,
  OB/185637-tick.png, C/feeding-frenzy-live.png, C/lookout-deck-live.png,
  M/golden/castaway-camp-night-d.jpg, M/golden/sunset-sea-d.jpg

**G4 Composition: 6** (opus 6, codex 7)

- Strength: From the sea, the roads and the lookout the views are framed:
  the lookout's rails, cables and red pennant frame the coastal reveal, the
  lighthouse rock sits across the bay from the plank beach, the volcano
  spire stands behind the palms, and Port Barnacle's stair climbs to its
  gate. The camp path alternates sheltered corners with open water.
- Weakness: In play the camera often loses the frame: it jams into the
  hero's head and backpack against rock behind the camp shack, into crates,
  palms and a crystal at the throne, goes hard into the hero below the
  lookout, and frames a rock face for minutes in the Deep. In portrait at
  Nana's stall the awning fills half the screen, and a close dialogue or a
  steep bank can push the speaker or the next route to the frame's edge.
- Evidence: O/d-001-hud.png, O/p-037.png, O/p-021.png, O/d-026-hunger-2.png,
  OB/185637-tick.png, O/p-006.png, O/p-024.png (good),
  C/lookout-deck-live.png, C/lookout-climb.png, C/nana.png
- Merge: Both drafts saw the camera jam; Opus logged it in more places, so
  6.

**G5 Biomes look distinct: 7** (opus 7, codex 8)

- Strength: On the surface each place reads at a glance by shape and colour:
  the camp's striped orange canvas, the red-white lighthouse, Port
  Barnacle's red roofs, the lava-seamed Emberpeak spire, the atoll ring,
  Lanternroot's mushroom and shell houses, the Crown Stones' obelisks. Going
  below shifts the palette and the spatial scale together under the luminous
  water ceiling.
- Weakness: Below the sea the places blur into one strong blue and violet:
  Glasswater, the Shell Dunes, the Bonefields and the Forge floor differ by
  props more than by shape, colour and light, so wayfinding there leans on
  the near landmark or the map.
- Evidence: OS/zone-d.jpg, OS/golden-d.jpg, O/p-029-pincer.png,
  OB/185317-tick.png, O/d-015-map-mq12.png, C/lookout-deck-live.png,
  C/feeding-frenzy-live.png, C/bonefields-live.png,
  M/golden/shell-dunes-d.jpg, M/golden/glasswater-falls-d.jpg
- Merge: Codex's 8 rested its Deep claim partly on library goldens (Shell
  Dunes, Glasswater); the played Deep shots from both drafts show the blur,
  so 7.

**G6 Effects: 8** (opus 8, codex 7)

- Strength: A storm front sailed into had rain, a lightning bolt and a
  waterspout that threw the Sandpiper, and the Maelstrom makes the sea feel
  active. Telegraph cones, rings and sectors are clear and on-style, with
  readable coloured traces for land and aerial attacks, plus hit numbers,
  slash trails, the happening's light pillar and flares, white water, foam
  and wake.
- Weakness: Some effects read as flat white strokes: foam trails laid across
  the water like sharp lines, and the water surface seen from below looks
  like scribbles in the sky. Warning sectors, edge arcs and combat feedback
  stack in a dense gull fight, and the Trench and palace have almost no
  particle life.
- Evidence: O/d-010-bruiser.png, O/p-032-pincer-fight.png,
  O/p-034-after.png, O/p-018-sands.png, C/feeding-frenzy-live.png,
  C/zipline-live.png, M/clips/storm-at-sea.mp4, M/golden/the-maelstrom-d.jpg
- Merge: The 8 rests on a played storm (rain, lightning and a waterspout
  throwing the boat in O/d-010-bruiser.png), not only on library frames.

### W: Good zone, good content, good world

**W1 First five minutes: 7** (opus 7, codex 7)

- Strength: A real hook: sail in under an impossible sky, wash up, and Nana
  Koa names the stakes with jokes; the first task, a waypoint and a route
  line ("Walk to the foot of the meadow stair") are on screen at once. The
  meadow opens on a vista of the bay with other sailors already fighting
  crabs, and the Codex run had beaten four scuttlers, turned them in and
  earned the Sandpiper inside five game minutes.
- Weakness: It is punishing: both fresh runs died to Old Pincer, a level-3
  elite at 290 HP about 10 m from a plank on the boat quest's route, within
  the first two to five minutes, and crab packs kill on the stair. The
  marker to the meadow leads the eye into the camp slope (a backtrack east
  of the tents), the crow's-nest stair took a second approach, and tips
  overlap the HUD in mouse mode at phone width.
- Evidence: O/p-004-intro2.png, O/p-007-talk.png, O/p-012.png,
  O/p-014-fight.png, O/p-022-elite.png, C/wash-ashore.png,
  C/meadow-entry.png, C/boat-earned.png, C/death-landscape.png,
  C/play-log.md

**W2 Zone depth: 7** (opus 7, codex 7)

- Strength: Three layers (islands, sea, Dry Deep) with about 40 named places
  over bands 1-20, three dungeons, a roaming pirate ship, the Trench and the
  Throne; the boat, settlements, reef islands and the Deep change what you
  do from place to place. Between them the drafts crossed the camp, the
  Stepping Sands, Lighthouse Rock, Stiltwick, Gullwing Shoals, Port
  Barnacle, Cutthroat Point, the Maelstrom Keep, Emberroot Forge, the
  Bonefields, the Stormglass Quarry, the Trench and the Throne.
- Weakness: The Deep and the open sea are wide but thin: long walks over
  bare faceted floor between sites, and the 240 m Trench descent has one
  jelly in it; some sites are a single prop group in open sea. Parts of the
  late story ask for traversal the zone does not guide, which leaves some of
  the breadth hard to use.
- Evidence: O/d-015-map-mq12.png, O/t-006-map-portrait.png,
  O/d-019-trench-mid.png, OS/zone-d.jpg, C/deep-live.png,
  C/sailing-live.png, C/band-results.json, C/trench-route.json

**W3 Zone quests: 7** (opus 8, codex 6)

- Strength: 13 main quests with many steps each (The Tide Crown) and 21
  named, joking side quests ("Gull-ty Pleasures"), a reward card on every
  offer, and turn-ins that pay (coconut water, the harpoon, the tide bell
  clapper, the Sandpiper). Nana's opening runs from the kettle and the crabs
  to small tasks that pay out the boat, and the story moves across all three
  layers.
- Weakness: The main quest alternates inventive journeys with big kill and
  collection counters, and the late steps are thin ("Dive into the Trench"
  is one long swim down an empty column). Three required steps break the
  guided path: the lighthouse step's objective sat on a ledge or a roof out
  of reach (Fitch on the cottage roof at 36 m with no talk prompt), the
  Drowned Court gives no route from the Deep floor, and the walk to the
  throne sockets stalled; the last two bosses wall most tries (P7).
- Evidence: O/p-016.png, O/t-007-journal-portrait.png, OB/184119-tick.png,
  O/d-020-trench-bottom.png, C/boat-earned.png, C/boat-offer.png,
  C/pip-bounty.png, C/fitch-live.png, C/trench-route.json,
  C/throne-walk-result.json
- Merge: Opus 8 credits the written breadth; Codex 6 the broken handoffs.
  Both are true, so 7.

**W4 Zone enemies: 7** (opus 7, codex 7)

- Strength: A roster of 39 kinds across six bands with rare variants ("Swift
  Trench Angler", the Marrow hound) and five elites with affixes. Met in
  play: Sand Scuttlers that circle on slopes, Puddle and Rainbow Jellies,
  Snapjaws, Biscuit Gulls that bank and dive, Bilge Deckhands, Cutthroats
  and Powder Monkeys, a Barnacle Bruiser, Coral Golems, Bone Hounds, Hollow
  Stalkers, Trench Anglers and Abyss Jellies, each suited to its ground or
  water.
- Weakness: Old Pincer, a soft-gate elite, sits on the first main quest's
  path, so a new player meets him before the first level feels earned, and
  packs of three crabs on the stair kill a level-4 hero. Packs are often a
  patch of one creature rather than a mixed encounter, and some flyers and
  swimmers read by their health bar before their movement.
- Evidence: O/p-021.png, O/p-029-pincer.png, O/p-035.png,
  O/d-023-warden-2.png, OS/combat-d.jpg, C/manual-crabs.png,
  C/feeding-frenzy-live.png, C/pincer-tidepool.png, C/band-results.json

**W5 Special bosses: 6** (opus 6, codex 7)

- Strength: Old Hunger is a true set piece: four tentacles at the rim, then
  the arena floods and the angler charges through it, with phase
  checkpoints, an exposed eye and a throne to set the crown in. The Pearl
  Warden changes depth, Old Pincer has a tidepool and named warnings, and
  Maw, Scuttle, Rustjaw and Cindermaw each have a lair and a bar.
- Weakness: "Never fought by accident" fails at the first elite: both fresh
  runs met Old Pincer while fetching a quest plank, one at low health. Dread
  Admiral Maw is a human-sized pirate in a bare blue courtyard, the Warden
  fights in a lilac void, and the Warden (13,481 HP with adds) and Old
  Hunger (17,420 HP, hitting from out of frame while the hero sits on the
  throne) are long and walling (P7).
- Evidence: OB/184957-tick.png, O/d-023-warden-2.png,
  O/d-028-hunger-tentacle.png, O/d-032-hunger-p1.png, O/d-026-hunger-2.png,
  C/pincer-tidepool.png, C/death-landscape.png, C/pearl-during-trial.png,
  C/old-hunger-phase2.png, C/boss-results.json
- Merge: Codex's own run met Old Pincer by accident, which is the
  criterion's own fail line, so 6.

**W6 Combat activities: 7** (opus 7, codex 6)

- Strength: Timed happenings of different kinds were played between the
  drafts: Low-Tide Treasure (dig before the sea returns), Storm Front, Whale
  Song, Feeding Frenzy and the Stiltwick raid with its waves; the code also
  has Ghost Tide and the Flying-Fish Race. A bounty board pays a joke title
  for every first kill, and gull dives and the pirate's combo give different
  timings to counter.
- Weakness: In play they blur into "get to the pillar before the timer runs
  out", and the first-kill bounties leave the target fight as it stands.
  Gull heights and overlapping reinforcements make the camp event hard to
  read, and bounty titles fire as toasts in the middle of a fight.
- Evidence: O/p-017.png, O/p-020.png, O/p-030-pincer.png,
  O/d-016-to-trench.png, C/feeding-frenzy-live.png,
  C/stiltwick-raid-portrait.png, C/bounty-board.png, C/pip-bounty.png
- Merge: Codex played two kinds and scored 6; with Opus's three more, five
  kinds were played, so 7.

**W7 Non-combat activities: 8** (opus 8, codex 8)

- Strength: Sailing your own boat with fittings, swimming and diving,
  Skimmer the manta, 6 ziplines, 11 root risers, 5 vents, a tide you change
  with a bell, a race, bottle notes and shells, a painter and a hermit to
  talk to. Codex climbed the lookout, rode the Twin Palms cable over the
  bay, found a bottle on the far side, swam back and took the boat out;
  these toys change how you reach objectives.
- Weakness: The boat runs aground on low-tide sandbars again and again ("the
  Sandpiper is aground; wading out to whistle her off" three times in two
  minutes, beached by Port Barnacle, grounded on the shoal). A narrow stair
  and the dock edge took several approaches, and some late traversal needs
  quest gating or a precisely approached prompt.
- Evidence: O/d-005-sail.png, OB/184817-tick.png, OB/184907-tick.png,
  O/p-028-juno.png, O/d-018-trench-dive.png, C/zipline-live.png,
  C/sailing-live.png, C/bottle-twin-palms.png, C/grounded-sandpiper.png,
  M/features/riser-d.jpg

**W8 Exploring pays: 7** (opus 7, codex 7)

- Strength: 24 message bottles with two-line jokes, 40 golden shells, vistas
  and caches, and "rumoured" places on the map that fill in as you find
  them, with set rewards. Beach detours paid with a bottle, a ledger entry
  and materials, Twin Palms had a second find at its landing, and the crow's
  nest helps spot shores before sailing.
- Weakness: Nothing in the world hints at a secret: small rewards read only
  once the prompt is close, the finds list lives in the journal, and routes
  to them compete with the quest marker and nearby aggro. The Trench and the
  Deep floor reward the long walk with little.
- Evidence: O/p-ui-KeyM.png, O/t-007-journal-portrait.png, C/bottle.png,
  C/bottle-twin-palms.png, C/plank-beach.png, C/lookout-deck-live.png,
  R/src/sim/quests/content/collectibles.ts

**W9 Density and flow: 6** (opus 6, codex 6)

- Strength: Something new turns up often: other sailors, a happening called
  with a countdown, a fail, an elite, a storm at sunset, a painter at her
  easel. The opening clusters a new place, dialogue, a climb and a fight
  into one short circuit; interactions (one per 47-79 s) and set pieces (the
  sail-in, the lookout and zipline, the boat, the storm and Old Pincer, the
  lighthouse cable) are in the target bands.
- Weakness: Notices came one per 36 s in one run and one per 61 s in the
  other, so only one met the 20-40 s target, and both had long quiet
  stretches (a 142 s notice gap, a 213 s interaction gap) from repeat
  climbs, low-tide approaches, and deaths with walks back from camp.
  Engagement bunches in the first five minutes.
- Evidence: W9 table below; O/p-017.png, O/p-028-juno.png,
  O/p-032-pincer-fight.png, C/timed-observations.tsv, C/play-log.md

**W10 Built well: 5** (opus 5, codex 5)

- Strength: A route graph walks you leg by leg ("Climb the stairs to the
  lookout"), the meadow stair and lookout steps work from their proper foot,
  roads lead to the edge islands, the chart and tracker steer toward named
  landings, and Unstuck frees you from a bank.
- Weakness: Snags on the main path: the lighthouse step's marker stands on a
  ledge above a rock face the room's bot could not leave for 4 minutes, and
  Fitch waited on a roof with no prompt; the dock and lookout took several
  tries; the boat beaches on low-tide bars; the hero wedged behind the camp
  shack and the bot on the Deep floor near the Forge Riser. The Deep floor
  has no ground route to the Trench (an objective and nothing to walk), and
  the walk to the throne sockets stalled. The room's own snag audit scores
  islands 4 of 6.
- Evidence: OB/184119-tick.png, OB/184907-tick.png, OB/185637-tick.png,
  O/p-018-sands.png, O/p-040.png, C/lookout-foot.png, C/low-tide-bank.png,
  C/fitch-live.png, C/fitch-recovered.json, C/trench-route.json,
  C/throne-walk-result.json, R/docs/NEXT.md

**W11 Happenings: 8** (opus 8, codex 7)

- Strength: All three parts are there and both drafts met them: a countdown
  chip, fail branches (Low-Tide Treasure lost as the tide came back, Feeding
  Frenzy timed out, the Stiltwick raid expired), and a signal from afar (a
  light pillar with flares that reads from 150 m, the raid seen from the
  approach). Sailors are called to it and talk about it in zone chat
  afterwards.
- Weakness: Where to stand to engage is hard to read when a raid spreads
  across the boardwalk and the beach below, and the dig spots did not show
  from the beach. The chip stacks with the crew list and the quest banner in
  mouse-mode portrait.
- Evidence: O/p-017.png, O/p-018-sands.png, O/p-020.png, O/p-040.png,
  O/d-016-to-trench.png, C/feeding-frenzy-live.png,
  C/stiltwick-raid-portrait.png, C/lookout-deck-live.png

**W12 Pillars and signature: 8** (opus 8, codex 8)

- Strength: The held-up sea is a real idea and the game is built on it as
  traversal rules: a planet-driven tide that bares reefs, the player's own
  boat, a dry world under a ceiling of water, the Maelstrom ride down, the
  Trench, the Throne flood. "The sea is held up. Go and see what is under
  it." is the whole pitch, and seeing the planet and lighthouse from the
  lookout, then taking the cable over the bay, is specific to Driftwood.
- Weakness: The under-world half, the signature, is the weakest-looking
  half, and it takes a long time to become a normal part of the main quest;
  the broken last transition (Deep floor to Trench) keeps the
  surface-to-Deep arc from landing as clearly as the opening.
- Evidence: O/p-002-title.png, O/d-019-trench-mid.png,
  O/d-032-hunger-p1.png, C/lookout-deck-live.png, C/zipline-live.png,
  C/bonefields-live.png, M/trailer/driftwood-main-45s.mp4

### M: Good and fun MMO

**M1 Feels alive: 8** (opus 8, codex 7)

- Strength: A "Crew nearby" list of named sailors with levels and classes
  ("Kala Reef", "Sunny Pell, 8 Gunner") doing things (fighting a Sand
  Scuttler, heading to Low-Tide Treasure), sailors in boats at sea, folk at
  their trades, and Nana and Pip moving on their rounds. Zone chat says
  grats on your level, warns of storms, points out a shiny jelly and jokes.
- Weakness: The sailors and chat are simulated, chat repeats themes (storms,
  crabs) within a session, and replies are a short menu. Away from the
  populated spots and events, some crossings have little player-scale
  activity.
- Evidence: O/p-012.png, O/p-017.png, O/d-005-sail.png, OB/184547-tick.png,
  C/chat-portrait.png, C/chat-reply.png, C/feeding-frenzy-live.png,
  C/play-log.md

**M2 Levels and bands: 6** (opus 7, codex 6)

- Strength: Levels 1-20 with a level ring, band labels on the map ("Lv
  10-12"), foes' level dots by colour, con-coloured nameplates, yellow "!"
  givers and "Lv 2" on quest cards; a level-8 Powder Monkey kill took the
  hero to level 7.
- Weakness: Kills are not the only way up: discovery XP took the hero from
  level 1 to 2 before the first kill and the first turn-in to 3, so the
  kills-to-levels rhythm is soft. No grey "!" for a low quest was seen, and
  "Lv 3 Old Pincer" showed no con colour readable in play.
- Evidence: O/p-ui-KeyM.png, O/d-015-map-mq12.png, O/p-032-pincer-fight.png,
  O/t-007-journal-portrait.png, C/boat-offer.png, C/manual-crabs.png,
  C/cutthroat-results.json, C/play-log.md

**M3 A hub: 8** (opus 7, codex 8)

- Strength: Castaway Camp puts a main quest giver and vendor (Nana Koa), the
  bounty clerk Pip, a board, a painter, a fire and the dock within a short
  walk; the Codex run talked to Nana and Pip, collected bounty money and
  spent it on a fitting before sailing. Port Barnacle adds givers, traders
  and a safe haven, and Lanternroot is the Deep's hub.
- Weakness: The camp is small and crowded for its camera, traffic around the
  tents makes the last metres to a moving NPC awkward, and the camp's one
  trader leaves most gear comparison to later ports.
- Evidence: O/p-007-talk.png, O/p-008.png, O/d-011-l13.png,
  OB/183542-turnin-mq02_boat-nana.png, C/portrait-approach.png, C/nana.png,
  C/bounty-board.png, C/pip-bounty.png, C/shop-transaction.png

**M4 Quests, chat, shops as systems: 8** (opus 8, codex 7)

- Strength: Every verb worked in play for both drafts: accept with a reward
  card, track by route legs, turn in with lines, a journal with Where and
  Now; chat with six quick phrases that get answered; a shop with Buy,
  Fittings and Sell tabs (the tiller wrap bought for 9, a crab shell sold
  for 2); the boat and the gold persist through save and continue.
- Weakness: In mouse mode at phone width the dialogue squeezes into a
  one-word column with the quest card over the buttons, and the typewriter
  and choice reveal cost extra taps. The tracker's route label lags the
  step, and chat is six authored phrases.
- Evidence: O/p-008.png, O/p-009-shop-fittings.png, O/p-016.png,
  O/p-ui-KeyJ.png, C/boat-earned.png, C/chat-reply.png,
  C/shop-transaction.png, C/play-log.md

**M5 Loot and economy: 7** (opus 7, codex 7)

- Strength: Sand dollars from kills and quests, a first kill pays a title
  and a bounty, coconut water as a sink, boat fittings from 210 to 600 with
  stat lines, charms at 500 and 650 as a long sink, weapon compare ("Attack
  10 > 14 +4") and swaps, sell values.
- Weakness: Early on a 55-dollar bounty buys several cheap camp upgrades at
  once, so there is little to weigh before the first sail; by L19 the hero
  sits on 2,793 sand dollars with little to buy, and drops are mostly
  materials.
- Evidence: O/p-009-shop-fittings.png, O/t-005-bag-portrait.png,
  C/pip-bounty.png, C/shop-fittings.png, C/shop-transaction.png,
  C/wren-shop.png, M/hud/shop-p.jpg

**M6 Core loop: 6** (opus 6, codex 7)

- Strength: Fight, level, unlock a weapon or a fitting, sail somewhere
  harder: crabs pay materials, bounties and levels, the gathering leg pays a
  steerable boat, and Opus's 15 minutes ended on a payoff (the boat quest
  done, level 5, set sail).
- Weakness: The curve is spiky: about five deaths in each fresh run's first
  13-15 minutes, a long easy middle (Maw in 45 s), then two bosses that beat
  a level-matched hero on most tries. Between rewards more time went to
  finding a route (the lookout approach, an event, the shallow dock) than to
  fighting for an upgrade.
- Evidence: OB/185039-complete-mq10_maelstrom.png, O/d-023-warden-2.png,
  O/d-032-hunger-p1.png, C/turn-in-ashore.png, C/boat-earned.png,
  C/sailing-live.png, C/play-log.md

**M7 Combat is fun: 5** (opus 5, codex 6)

- Strength: Telegraphs drawn on the ground before the hit, an off-screen
  warning arc that pointed at incoming gulls, rolls that clear a blow and
  perfect dodges, heavy finishers, an area skill, interrupts, weak points
  and boss phases; crabs and gulls ask for different height and timing.
- Weakness: Not fair often enough: three crabs at once on the stair, the
  camp event pressing from several directions with a foe out of the melee
  plane, the Pearl Warden plus two adds taking 452 HP in about 10 s, Warden
  warnings long before you can follow it up or down, and Old Hunger hitting
  a hero seated on the throne from out of frame. Boss HP (about 130 light
  hits) makes the end a grind, and the late bosses fell only to near-perfect
  dodging (P7).
- Evidence: O/p-037.png, O/p-022-elite.png, O/d-023-warden-2.png,
  O/d-026-hunger-2.png, R/src/data/balance.ts, C/feeding-frenzy-live.png,
  C/death-landscape.png, C/boss-results.json
- Merge: Both fresh runs died about five times in 15 minutes and both saw
  more than two attackers, so the fairness bar is missed: 5.

**M8 Movement and mounts: 7** (opus 7, codex 7)

- Strength: Run, sprint, double jump, roll, swim, dive (Z) at about 5 m/s
  down, sail a boat that answers heading and throttle, ride Skimmer,
  zipline; the hero and boat carry momentum that makes the terrain and the
  sea feel physical.
- Weakness: The boat beaches often at low tide, and wading out to whistle
  breaks the flow. Deep water to shore and dock edges take repeated inputs,
  a shore that looks walkable can need a hop, a long approach or Unstuck,
  and climbing to the lookout stalled.
- Evidence: O/d-018-trench-dive.png, OB/184907-tick.png, O/d-005-sail.png,
  OS/clips2.jpg, C/zipline-live.png, C/sailing-live.png,
  C/low-tide-bank.png, C/unstuck-return.png

**M9 Camera controls: 8** (opus 8, codex 8)

- Strength: the camera rule (third person, first person while the bow is drawn) met: drawing the harpoon slides to first person at eye level
  in 0.26 s with a crosshair and a fire button, holstering slides back, and
  on desktop right-click is a toggle (camera blend 0 to 1 and back). Third
  person follows movement and takes drag-look, and fight framing keeps the
  foe in view.
- Weakness: The first-person viewmodel is a plain yellow box, and the close
  first-person cut takes a beat to orient in a crowded fight. Thumb-aim
  precision is untested off the device; camera collision is scored under G4
  and P4.
- Evidence: O/t-008-aim-fp.png, C/desktop-third-person.png,
  C/desktop-first-person.png, C/aim-results.json, R/src/game/input.ts,
  R/src/game/camera.ts

**M10 Audio: 7** (opus 7, codex 7)

- Strength: Coverage only, as neither lane can hear: generative music for 11
  regions in 5 modes each (day, night, under, combat, boss) with distinct
  sail, town, underwater, Deep and finale states, a finale theme for Old
  Hunger, about 58 SFX bindings over weapons, materials and enemy moves, and
  ambience for surf, wind, night and submerged movement; the trailers carry
  the game's score.
- Weakness: Several islands share one exploration score and lean on ambience
  for distinction. Nobody has heard it yet (the room's NEXT says every look
  ran muted), so mix and impact stay `?` until Jake listens.
- Evidence: R/src/audio/regions.ts, R/src/audio/bindings.ts,
  R/src/game/sound.ts, R/src/sim/api.ts

**M11 World systems and return: 8** (opus 8, codex 7)

- Strength: A 15-minute day with a short blue night, a planet tide that
  exposes routes ("High tide, low in 2:55" under the minimap), roaming storm
  fronts, timed happenings, bounties, collectible sets and level-20 boss
  echoes: the same route changes over time and there are at least three
  reasons to come back.
- Weakness: The tide also strands the boat and leaves routes awkward for
  minutes (a cycle of six minutes and more), which turns a system into a
  chore. The echo rematches sit behind the walled ending.
- Evidence: O/p-004-intro2.png, O/p-019-sands.png, O/p-030-pincer.png,
  O/p-032-pincer-fight.png, C/lookout-deck-live.png, C/low-tide-bank.png,
  C/bottle-twin-palms.png, C/bounty-board.png

**M12 Verdict: 6** (opus 6, codex 6)

- Strength: Both drafts would come back for the world, the sailing, the chat
  and the quick early rewards, and the last boss's phases with the Crown
  resolving gave the staged run a real payoff.
- Weakness: Neither draft finished it by a normal run: the Trench route is
  untold, the throne approach stalled, and the late bosses beat most tries.
  Without a balance and route pass, neither would start another long fresh
  run of a zone built this way.
- Evidence: O/d-033-hunger.png, C/old-hunger-phase2.png, C/ending-live.png,
  C/boss-results.json

### A: Well animated, well detailed

**A1 Main character model: 7** (opus 7, codex 7)

- Strength: A chibi castaway with spiky hair, a face that reads up close,
  layered sailor clothes, gloves, boots, a bedroll pack, belts, pouches and
  a red neckerchief; the sword grows by form, and the anchor, trident and
  harpoon show in hand. The bag portrait gives the model room.
- Weakness: Hands are simple blocks, the clothing has little texture, hair
  spikes are flat close up, and costume parts overlap when the camera
  presses in. Progress shows through weapons and icons more than through the
  outfit.
- Evidence: O/p-ui-KeyI.png, O/t-005-bag-portrait.png,
  O/d-027-hunger-look.png, O/d-001-hud.png, C/lookout-climb.png,
  C/wash-ashore.png, C/hero-desktop.png

**A2 Main character motion: 6** (opus 6, codex 6)

- Strength: The hero leans into the run and rolls low; swim, dive, sail,
  zipline and seated poses, a sprawled death and a step-up on stairs,
  without a pose snap on every transition.
- Weakness: No feet planted on slopes; feet and body height jump where the
  lookout stair meets the platform, the hero scoots sideways on narrow
  edges, idle reads stiff in dialogue, and starts and stops have no clear
  motion.
- Evidence: O/p-022-elite.png, O/d-018-trench-dive.png,
  O/d-032-hunger-p1.png, C/meadow-entry.png, C/lookout-top.png,
  C/zipline-live.png, C/low-tide-bank.png, M/clips/sword-fight.mp4

**A3 Combat animations: 6** (opus 6, codex 7)

- Strength: Swing trails, a light chain that sweeps through several crabs
  with hit reactions, crit numbers, a heavy finisher, a whirl skill, hit
  flashes and enemy death bursts; telegraph timing and recovery make it
  readable when to roll or counter.
- Weakness: Hits read light: neither draft saw clear hit-stop or knock-back,
  the swing arcs are short, the early combo slides over the ground faster
  than the feet sell its weight, and against flyers and some close contacts
  the blade swings through empty space.
- Evidence: O/p-034-after.png, O/d-023-warden-2.png, OS/clips1.jpg,
  OS/combat-d.jpg, C/manual-crabs.png, C/feeding-frenzy-live.png,
  M/clips/sword-fight.mp4
- Merge: The rubric names hit-stop; neither draft saw it, and both weakness
  paragraphs say the weight is not sold, so 6.

**A4 Enemy models: 7** (opus 7, codex 8)

- Strength: Sand Scuttlers with eye stalks and claws, gull wings, pink
  jellies, golems, the Pearl Warden as a plated fish with fins, Old Hunger's
  angler with lures and teeth: each reads by silhouette across busy effects,
  and named enemies' proportions say which fights are bigger before the bar
  appears.
- Weakness: The human foes (deckhands, marines, Admiral Maw) are the hero's
  doll with a hat, rare variants lean on colour and glow over the base
  silhouette, and in dark arenas the hit flash and the health bar can be the
  clearest part of an enemy; bosses and elites read small in their stills.
- Evidence: O/p-021.png, O/d-023-warden-2.png, O/d-032-hunger-p1.png,
  OB/184957-tick.png, C/manual-crabs.png, C/golem-live.png,
  C/pearl-during-trial.png, C/old-hunger-combat.png, M/combat/README.md,
  M/combat/rare-d.jpg
- Merge: Codex's 8 did not weigh the human foes sharing the hero's body,
  which fails "each type distinct by silhouette", so 7.

**A5 Enemy animations: 6** (opus 6, codex 7)

- Strength: Idle, chase, telegraphed windups with named warnings (Old
  Pincer), flee at low HP and phase moves; Scuttlers circle and
  double-pinch, and gulls bank, line up and dive instead of sharing a ground
  idle.
- Weakness: Little motion character between beats: crabs slide, the Warden
  hangs, hit reactions are faint, and attack motion and damage timing drift
  apart when a foe comes from above or behind on a slope. Both drafts found
  the floor pattern and the edge arc easier to read than the creature.
- Evidence: O/p-034-after.png, O/d-023-warden-1.png to -6, OS/clips2.jpg,
  C/feeding-frenzy-live.png, C/pincer-tidepool.png, C/play-log.md,
  M/clips/pearl-warden.mp4
- Merge: Both drafts say the telegraph is read from the floor, not the body;
  with faint hit reactions, 6.

**A6 NPC models: 7** (opus 7, codex 7)

- Strength: Nana Koa (wide straw hat, patterned star-print dress, sash, a
  kettle-side palette) is the best model in the game; Juno the painter, Pip,
  Tully, Brakka, Lumen and the later givers each have their own outline,
  role and dress.
- Weakness: Many sailors and background townsfolk share the hero's body and
  kit, the Port Barnacle trader is a plain figure, and side-on conversations
  cut faces with scenery.
- Evidence: O/p-007-talk.png, O/p-028-juno.png, O/d-011-l13.png, C/nana.png,
  C/pip-bounty.png, C/lumen-live.png, M/hud/dialogue-offer-desktop.jpg

**A7 NPC animations: 6** (opus 6, codex 6)

- Strength: A talk camera that frames the speaker, NPCs who turn to face the
  hero, Juno at her easel, folk at the fire, Nana and Pip moving on their
  rounds, sailors sailing and fighting.
- Weakness: Talk is a near-still pose with text and short repeated gestures,
  no reactions to the hero were seen, and the camera at times frames the
  nearest tent better than the speaker's face.
- Evidence: O/p-007-talk.png, O/p-016.png, O/p-028-juno.png, C/nana.png,
  C/portrait-camp.png, C/pip-bounty.png

**A8 Mounts and creatures: 7** (opus 7, codex 7)

- Strength: The Sandpiper with its striped sail, wake and fittings leans and
  trims under sail; Skimmer the manta has its own flapping silhouette;
  dolphins, gulls and a whale put weight and scale into the water.
- Weakness: Skimmer's motion is mostly glide with little wing beat, the sail
  does not luff or fill visibly, and close camera cuts hide how the rider
  and the mount connect.
- Evidence: O/d-005-sail.png, OB/184547-tick.png, OS/clips2.jpg,
  C/sailing-live.png, M/clips/skimmer.mp4, M/features/the-sandpiper-d.jpg

### U: UI and HUD well designed

**U1 Title screen: 8** (opus 8, codex 8)

- Strength: A painted title and a strong wordmark over the live world, which
  changes with where you are (the camp for a new game, the Dry Deep for an
  L19 save); a save card with chapter, level, place and time played; one big
  Continue or Wash ashore, then the sail-in shows the setting before handing
  over control.
- Weakness: The title text and bright moving clouds behind the tagline cover
  the sky's best part and blur the lettering, and "Best with sound on" is
  the only hint for a muted browser. The new trailers explain the two-world
  premise better than the title does.
- Evidence: O/p-002-title.png, O/d-002-title-continue.png, O/t-002-hud.png,
  C/title-touch.png, C/continue-title.png, C/sail-in.png,
  M/trailer/driftwood-main-45s.mp4

**U2 Loading screen: 8** (opus 8, codex 8)

- Strength: Worth looking at: a framed illustration, a skip-a-stone mini
  game, lore tips ("Nobody sails to Kraken's Teeth twice"), and a percentage
  with a checklist of named world steps ("Raising the islands", "Waking the
  tide") even through shader warm-up.
- Weakness: On a warm load it shows only briefly, so the first tip can
  vanish before it is read or the toy tried; in portrait the tip, the toy
  and the stage list fill the lower half.
- Evidence: O/p-001-load.png, C/loading.png, C/desktop-loading.png,
  M/hud/loading-p.jpg

**U3 HUD minimal: 6** (opus 6, codex 5)

- Strength: In touch mode the HUD is minimal out of combat: a quest line top
  left, the minimap, four menu icons and the thumb buttons, with health
  hidden until a fight and chat folded to a badge. Contextual prompts keep
  the middle open, and timers and damage warnings give fights context.
- Weakness: In mouse mode (desktop, and any phone-width window) health and
  level are always on; the happening chip, the tide chip, the crew list, the
  "Quest complete" banner and the tracker compete for the top edge instead
  of handing off one slot; loot lines stack on the left; and the desktop
  chat opens by default.
- Evidence: O/t-003-hud-portrait.png, O/p-017.png, O/d-001-hud.png,
  OB/185039-complete-mq10_maelstrom.png, C/wash-ashore.png,
  C/feeding-frenzy-live.png, C/lookout-deck-live.png
- Merge: Codex's "health visible outside fights" holds in mouse mode only;
  its own touch shot (C/wash-ashore.png) has no health bar out of combat, so
  6.

**U4 HUD on the phone: ?** (opus ?, codex ?)

- Notes: Measured in emulation (`?touch`): portrait 402x874 has six thumb
  buttons (attack 84 px, jump 60, skill 60, dodge 58, ranged 50, whistle
  48); landscape 874x402 has attack 74 px (18.5 % of the height, the
  anchor's figure) and the others 46-56 px. Both are under the seven-button
  budget, icons only, the middle open but for the waypoint, and the stick
  moved the hero in both; the ranged button turns the cluster into aim and
  fire.
- Weakness: The portrait chat badge and the quest and tide areas fill the
  edges, and combat warnings can cut across the hero in landscape. Safe-area
  fit, reach and touch feel need the iPhone (pilot anchor: `?` for every
  lane).
- Evidence: O/t-003-hud-portrait.png, O/t-004-hud-landscape.png,
  O/t-008-aim-fp.png, C/manual-crabs.png, C/hud-landscape.png,
  C/portrait-perf.json

**U5 HUD on desktop: 7** (opus 7, codex 7)

- Strength: A full MMO HUD: a level ring and HP bar, a minimap with place
  and tide, a tracker with route legs, an action bar with key labels (LMB,
  V, Q, RMB, G, C, R, Tab, X), a boss bar, and menu icons for the bag,
  journal and settings.
- Weakness: Zone chat is a panel always open in the lower left, often "The
  channel is quiet."; the bar shows unavailable entries; there is no target
  frame for normal foes beyond the nameplate; and timers, labels and alerts
  crowd some fights.
- Evidence: O/d-005-sail.png, OB/184957-tick.png, O/d-027-hunger-look.png,
  C/desktop-hud.png, M/hud/fight-desktop.jpg

**U6 Minimap: 7** (opus 7, codex 7)

- Strength: Readable at a glance: the quest diamond, givers, foes as dots,
  the hero's heading and view cone, the boat, with the place name and tide
  time under it; it turns blue in the Deep, and the chart is one tap away.
- Weakness: Small in mouse-mode portrait; nearby markers and foe dots crowd
  the quest marker near camp; and a destination's height reads worse than
  its bearing (the camp and lookout route).
- Evidence: O/p-005.png, O/d-005-sail.png, O/t-003-hud-portrait.png,
  C/wash-ashore.png, C/lookout-deck-live.png, C/lookout-climb.png

**U7 Zone map: 7** (opus 8, codex 7)

- Strength: Three layer tabs (Surface, Sea, Dry Deep) keep the zone's
  vertical shape, with fog, rumoured names to choose a way by, band labels,
  a legend of enemy, quest, trader and discovery marks, the tracked quest's
  route as a dashed line, zoom and recentre.
- Weakness: The links between layers are easy to miss, and where it matters
  most the map misleads: it draws a straight line from the Forge to the
  Court across the Deep floor, where no route exists, instead of the dive
  from the sea surface. In mouse mode at phone width the map gets a narrow
  strip beside the legend.
- Evidence: O/t-006-map-portrait.png, O/d-015-map-mq12.png, O/p-ui-KeyM.png,
  C/map-portrait.png, C/trench-route.json
- Merge: Single-zone cap 8. You cannot plan the one route that matters most
  (into the Trench) from it, which both drafts found, so 7.

**U8 Character and inventory: 7** (opus 7, codex 7)

- Strength: Bag and Hero are one panel away: a turnable paper doll with
  melee, ranged and two charm slots, a grid of everything carried with
  rarity frames and counts, a compare panel and an item card that explains a
  weapon's skill, and one-tap swaps in touch.
- Weakness: In mouse mode at phone width the bag's right column is clipped
  ("Driftwood S"); stats are one icon-only row; the early bag stretches
  sparse contents over a tall panel with item text far from the selected
  slot; and the charm and ranged icons need learning.
- Evidence: O/t-005-bag-portrait.png, O/p-ui-KeyI.png, C/bag-portrait.png,
  C/hero-desktop.png, M/hud/bag-landscape.jpg

**U9 Quest HUD and log: 6** (opus 7, codex 6)

- Strength: The tracker names the next leg ("Climb the stairs to the
  lookout") with progress, the log has Now and Where with distance and
  direction plus Bounties and Finds tabs, current and finished quests read
  apart, and reward cards make accept and turn-in clear.
- Weakness: The next step is not always clear: the leg label lags the step
  ("Walk to the foot of the meadow stair" after the turn-in), the lighthouse
  line described planks while the route sent the hero up for sailcloth and
  later pointed at an unreachable ledge, "Pests cleared 0/5" gave no hint
  where the pests were, and on the Deep floor the Trench objective stays up
  with no usable route.
- Evidence: O/t-007-journal-portrait.png, O/p-ui-KeyJ.png,
  OB/184119-tick.png, C/journal-portrait.png, C/lookout-climb.png,
  C/trench-route.json
- Merge: Both drafts found the same lag and the same dead Trench leg; the
  criterion is "always clear", so 6.

**U10 Chat and shop UI: 7** (opus 7, codex 7)

- Strength: Chat is an icon with an unread badge in touch mode, with six
  quick replies that get answered; the shop has Buy, Fittings and Sell tabs,
  quotes the effect and price before you buy, and is fast.
- Weakness: On desktop the chat is a permanent panel and the reply grid
  takes room when open; the price is the buy button, which takes a moment to
  learn; and the shop is a plain list with no item preview.
- Evidence: O/p-004-intro2.png, O/p-008.png, O/t-003-hud-portrait.png,
  O/d-005-sail.png, C/chat-reply.png, C/shop-fittings.png, C/shop-sell.png,
  C/shop-transaction.png

**U11 Hints once, no dev chrome: 7** (opus 7, codex 7)

- Strength: Hints come once each (WALK, LOOK, ROLL, Heavy), interact verbs
  are contextual and written for the player, the title tips are in voice,
  and no dev chrome reached a player.
- Weakness: One hint ran off both screen edges at phone width in mouse mode,
  WASD hints show in a phone-sized window without touch, the opening tips,
  quest UI and world notices overlap in purpose, and the late Trench route
  stays opaque after very specific early instructions.
- Evidence: O/p-005.png, O/p-023.png, O/p-025.png, C/camp-outskirts.png,
  C/loading.png, C/unstuck-menu.png

### P: Polished and detailed, no slop

**P1 No placeholder: 7** (opus 7, codex 7)

- Strength: No stencils, grid floors or grey: the camp, the lookout, the
  dock, the islets, the bounty board and the shop are shaped and textured
  for their roles in one coastal language.
- Weakness: Near-placeholder pieces remain: the Maelstrom Keep courtyard is
  a box of tiled blue walls, the Sunken Palace columns are untextured slabs,
  bank rock is plain slabs with shallow material beside the finished tents
  and timber, and the harpoon viewmodel is a yellow box.
- Evidence: OB/184957-tick.png, O/d-020-trench-bottom.png,
  O/t-008-aim-fp.png, C/meadow-stair.png, C/lookout-deck-live.png,
  C/stiltwick-approach.png, C/sunken-palace-live.png

**P2 No slop: 6** (opus 6, codex 6)

- Strength: One style holds on the surface: canvas, wood, bright plants, sea
  foam and the character palette feel like one place, and the Deep carries
  some of the same silhouettes under the water ceiling.
- Weakness: Half-assed corners: the empty Trench, the palace void, the
  blue-wash Deep floor, slab rocks at Port Barnacle beside fine houses. Some
  camera-facing surfaces flash with stipple, close grass takes over the
  frame, and the underwater approach to the lighthouse showed bright cutaway
  gaps near the cliff.
- Evidence: O/d-019-trench-mid.png, O/d-011-l13.png, OB/185637-tick.png,
  C/camp-crab-path.png, C/camp-outskirts.png, C/keeper-path-current.png,
  C/deep-live.png

**P3 Every seen m², 360°: 6** (opus 6, codex 6)

- Strength: The camp, the bay, the lookout and the throne hold up from
  several angles in play, and turning back from the main bearing still shows
  neighbouring islands, posts and shore dressing.
- Weakness: Where the camera jammed it showed the backs of rocks as big flat
  facets and the insides of props; tent sides, rail joins and long rock
  edges are simpler at walking distance; and the far shore and the Deep
  floor between hubs are bare beside the hero views.
- Evidence: O/d-001-hud.png, O/p-040.png, OB/185637-tick.png,
  C/orbit-live.jpg, C/lookout-deck-live.png, C/camp-crab-path.png,
  M/zone/sunken-palace-d.jpg

**P4 Physics: 5** (opus 5, codex 5)

- Strength: No falls through the world; swimming, diving, the meadow stair,
  boarding from the water and the zipline behave; respawn and the camp
  rescue button put you on open ground.
- Weakness: The boat beaches and stalls; the camera clips into the hero and
  props; the dock approach stalls and the lookout stair lip drops you on a
  sideways move; small shore depth changes need a jump or a swim where they
  look walkable; Old Hunger's slam hits a hero locked on the throne, and Old
  Pincer's slam reaches through bushes.
- Evidence: OB/184907-tick.png, O/d-001-hud.png, O/d-026-hunger-2.png,
  O/p-021.png, C/meadow-entry.png, C/lookout-climb.png, C/low-tide-bank.png,
  C/board-sandpiper.png, C/unstuck-return.png

**P5 Stability: 6** (opus 7, codex 6)

- Strength: No console errors in either session (only three.js
  `toNonIndexed` warnings) and no crash; death and restart, the menus, and
  save and continue work, saves reload under the world-stamp rule, and the
  menu's Unstuck got the hero off a bank.
- Weakness: Soft locks a player can meet: the Deep floor gives the Trench
  objective with no route (the room's bot timed out 90 m short), the walk to
  the throne sockets stalled for the bot and two hand approaches, and the
  lighthouse step's marker or giver sat out of reach (the bot stuck 4+ min).
  The bot also wedged on the Deep floor near the Forge Riser for 4 minutes,
  and the room's own record has a Deep crevice wedge.
- Evidence: OB/184119-tick.png, OB/185637-tick.png, O/p-ui-Escape.png,
  C/unstuck-menu.png, C/continue-title.png, C/trench-route.json,
  C/throne-walk-result.json, R/docs/STORYRUN.md
- Merge: No crash, but three required steps can strand a player who doesn't
  know the trick, so 6.

**P6 Frame rate: ?** (opus ?, codex ?)

- Notes: Headless at the 30 fps cap under shared-machine load: 23-30 fps.
  Phone tier at 402x874: 114 draws, 497k triangles; the portrait raid 68
  calls, 188k triangles; landscape at Lighthouse Rock 179 calls, 423k;
  desktop tier sailing 186 draws, 670k triangles, 66 textures; the Warden
  fight 173 calls, 1.38M triangles; Chromium heap 353-359 MB.
- Weakness: None of it is a phone measure: real iPhone pacing and thermals
  are unmeasured, so `?` under the ruling.
- Evidence: C/portrait-perf.json, C/landscape-perf.json,
  C/boss-results.json, C/play-log.md, Opus play log (`__dw.stats()`)

**P7 Sanity check of done: 4** (opus 3, codex 4)

- Strength: Death and restart work, seen about ten times across both runs:
  "Washed Up" names the killing move, "Get back up" respawns at camp, a
  nearby haven or near the boss, with phase checkpoints and quest progress
  kept. The zone-complete card exists and was seen ("The Tide Crown is
  whole. Level 20 echoes of every boss now walk the zone"), and Keep
  exploring returns to a live hero with the endgame set. Both late bosses
  can fall at level: the Warden at L18 with the anchor on two coconuts, Old
  Hunger at L20 on five.
- Weakness: No fresh run reached the boss: the fresh saves stopped at L6 and
  L7 (mq03), and the room's record has its bot at mq12. The way on needs
  staging or knowledge the game does not give: the Trench is reached only by
  diving about 240 m from the sea surface over (160, 165), with no route
  from the Deep floor, and the throne-socket approach stalled and was
  staged. The bosses beat a fair player: the room's bot 0 of 8 (Warden, L18)
  and 0 of 3 (Old Hunger, L20), Opus 0 of 2 and 0 of 4 one level under with
  the drift sword and 5-6 coconuts, and the two wins came with bot dodging
  and 10 and 15 coconuts supplied (a boosted run).
- Evidence: O/d-018-trench-dive.png, O/d-019-trench-mid.png,
  O/d-020-trench-bottom.png, O/d-023-warden-*.png, O/d-026-hunger-*.png,
  C/ending-live.png, C/keep-exploring.json, C/boss-results.json,
  C/trench-sea-entry.json, C/trench-route.json, C/throne-walk-result.json,
  C/death-landscape.png, R/docs/STORYRUN.md
- Merge: Two of three parts seen (death and restart; the complete card, in a
  boosted run). Bosses beatable but walling, so 4, not 3.

## W9 timings

Two fresh saves, by game clock with tool pauses left out. Opus: phone
portrait, 790 s. Codex: portrait then landscape, 900 s. Loot, chat and
repeat toasts are not notices (pilot anchor).

| Measure                   | Opus | Codex | Target        |
|---------------------------|-----:|------:|--------------:|
| Notices                   |   13 |    25 |               |
| Seconds per notice        |   61 |    36 | 20-40         |
| Longest notice gap (s)    |    - |   142 |               |
| Interactions              |   10 |    19 |               |
| Seconds per interaction   |   79 |    47 | 60-120        |
| Longest interaction gap   |    - |   213 |               |
| Set pieces                |    2 |     3 | 1 per 5-15 min|
| Deaths in the window      |    5 |    ~5 |               |

Opus's beats (s): sail-in and camp reveal 0-10 (N, S); Nana Koa 40
(I); meadow vista 95 (N); crabs with Kala Reef 100 (I, N); turn-in
180 (I); Low-Tide Treasure called 190 (N); Stepping Sands boat 250
(N); the happening lost to the tide 285 (N); Old Pincer, death 305
(N, I); plank, lighthouse across the bay 350 (I, N); Juno 415 (N, I);
Rainbow Jellies and the spire 460 (I, N); Storm Front at sunset 505
(N, S); Old Pincer won in the storm 540 (S, I); screens 630 (I);
lookout stair at night 660 (N); the storm's pillar 790 (N).

Codex's set pieces: the lookout and Twin Palms zipline at 2:26, the
first Sandpiper launch at 4:01, the lighthouse cable at 13:50. Its
notices ran 13, 6 and 6 across the three five-minute thirds; the
return swims and deaths between Lighthouse Rock and Stiltwick made
the longest gaps (`C/timed-observations.tsv`, `C/play-log.md`).

Read together: interactions and set pieces are in band; the notice
cadence met the target in one run and missed it in the other, and both
runs front-load the first five minutes, then go quiet in deaths and
walks back.

## Top five strengths

1. A world with its own idea, built all the way down: the sea held up by a
   ringed planet, a tide you can see and change, a dry world under a ceiling
   of water, and the Trench and the Throne beneath it (W12, G1).
2. Traversal is the setting: your own Sandpiper with fittings, the Twin
   Palms cable and five more ziplines, risers, vents, swimming, diving and
   Skimmer give reasons to read coastlines and plan crossings (W7, M8).
3. It feels like an MMO zone: named sailors with levels and classes nearby,
   zone chat that reacts to you, and happenings with a countdown, a fail
   branch and a pillar of light that call adventurers (M1, W11).
4. The first session pays off on a surface that sings: Nana, Pip, crabs,
   bounties and a fitting lead to the boat under your own sail inside five
   minutes, in a Wind Waker toon look that holds at sunset and in a storm
   with a waterspout (W1, M3, G1, G6).
5. Front end and systems breadth: the title, the loading toy and lore, the
   save card, a clean touch HUD in both phone layouts, the the camera rule (third person, first person while the bow is drawn) camera, and
   13 main and 21 side quests, six weapons, fittings, a three-layer map with
   fog and rumours, bounties and collectibles (U1, U2, M4, M9, W3).

## Top ten gaps (ranked by how much fixing each raises W and M)

1. The ending beats a fair player. The Pearl Warden (13.5k HP, adds) and Old
   Hunger (17.4k HP) fell only to near-perfect bot dodging with 10 and 15
   coconuts; the room's bot is 0 of 8 and 0 of 3 at level, Opus 0 of 2 and 0
   of 4. Tune boss HP and damage, coconut supply, or put a stronger weapon
   on the way (P7, M6, M7, M12, W5).
2. No told route into the Trench. It is reached only by diving about 240 m
   from the sea surface over (160, 165); the Deep floor has no route, the
   map draws a line across it, and the tracker gives no leg. Add a "go up
   and dive" leg or a real Deep path (W10, U7, U9, P5, P7).
3. The opening is unfair. Old Pincer (an L3 elite at 290 HP) sits by a plank
   on the first boat quest's route and killed both fresh runs; packs of
   three crabs kill on the stair; about five deaths per run in the first 15
   minutes. Move or flag the elite and cap packs at two (W1, W4, W5, M6,
   M7).
4. Required stops out of reach. The Dark Lamp's marker on a ledge above a
   rock face (the bot stuck 4+ min) and Fitch on the cottage roof with no
   talk prompt; the throne-socket walk stalled and needed staging. Keep
   givers and prompts on reachable ground (W3, W10, P5).
5. Unfair hits: more than two attackers, the Warden striking while you
   cannot follow its depth, Old Hunger slamming a hero held on the throne
   from out of frame, Old Pincer's slam through bushes (M7, P4).
6. The Dry Deep and the Trench are thin and blue: long walks over bare
   faceted floor, an empty 240 m column, a palace of plain lilac slabs, Maw
   in a bare blue courtyard, and places that blur into one blue (W2, W5, W8,
   G2, G5, P2).
7. The boat beaches at low tide again and again, and the dock and shore
   joins take several tries (W7, M8, P4).
8. Long crossings with nothing to find and secrets the world never hints at:
   add visible signals, short stops and shore activities between sites (W8,
   W9, M11).
9. Camera collision: it jams into the hero's head, crates, palms and
   crystals, and frames rock faces for minutes (G4, P3, P4).
10. Mouse-mode HUD at narrow widths and on desktop: always-on HP, stacked
    chips, an always-open chat panel, clipped bag and dialogue columns (U3,
    U5, U8, M4).

## Fix-first list

- No P criterion scored 0-2.
- Broken: no route from the Dry Deep floor to the Trench; the map's line and
  the tracker point across the floor, and the only way in is an untold
  surface dive over (160, 165) (both drafts; the room's STORYRUN finding
  19).
- Broken: the walk to the throne sockets stalled for the room's bot and two
  hand approaches and had to be staged (Codex only; Opus's forged save
  started past this step).
- Broken: The Dark Lamp's marker on an unreachable ledge (Opus; the bot
  stuck 4+ min) and Fitch waiting on the cottage roof with no prompt until
  he returned to his post (Codex).
- Broken balance: the Pearl Warden and Old Hunger beat a fair, level-matched
  player on almost every recorded try (room 0 of 8 and 0 of 3; Opus 0 of 6;
  Codex's two wins bot-assisted).
- Broken: Old Hunger hits a hero held seated on the throne with the boss out
  of frame.
- Broken: the Sandpiper grounding on low-tide bars over and over.

## Verdict

Driftwood Isle has a real idea and a fun opening: the sea held up by a
ringed planet, a Wind Waker surface that sings at sunset and in a storm,
sailors, chat and happenings that can be won or lost, and a boat of your own
inside five minutes. It is not yet a fun MMO zone at the bar, for three
reasons. It is unfair early: Old Pincer by the first quest's plank and packs
of crabs killed both fresh runs about five times in 15 minutes. It cannot be
finished by a normal run: the Trench is reached only by a surface dive
nothing points to, the throne sockets stalled, and the last two bosses beat
a fair player on almost every try, though both can fall at level to
near-perfect dodging and the "Tide Crown is whole" card works. And the
under-sea half, its signature, is its thinnest and bluest. A balance pass on
the opening and the last two bosses, a told route into the Trench, reachable
givers, and a dressing pass on the Deep and the boss arenas would take it
from 6.7 to a solid 7.5.

## Disagreements

No criterion differed by 3 or more. U4 and P6 were `?` in both drafts
and stay `?` under the iPhone ruling. The coordinator flagged two
contested facts to check even where the scores sat within 2; both were
settled from the record, without new play.

| Id  | Opus | Codex | Merged | Settled by                           |
|-----|-----:|------:|-------:|--------------------------------------|
| U4  |    ? |     ? |      ? | iPhone ruling; layouts in the notes  |
| P6  |    ? |     ? |      ? | iPhone ruling; headless figures kept |
| P7  |    3 |     4 |      4 | ending card seen; bosses beatable    |
| P5  |    7 |     6 |      6 | three steps strand an unguided run   |
| M7  |    5 |     6 |      5 | both opening runs died about 5 times |

**(1) Can the story be finished? (P7, P5, W3, W5, M12.)** The drafts agree
on the Trench more than their summaries suggest: both found the Deep-floor
route dead (Codex's `C/trench-route.json`: no route, the room's input-only
bot timed out 90 m short at (167, -221, 76); the room's own STORYRUN finding
19) and both entered from the sea (Opus by hand, `O/d-018` to `d-020`;
Codex's `C/trench-sea-entry.json` fires `trench:entered` at (159, -29,
162)). The real split was the bosses. Codex's `C/boss-results.json` records
a Warden win at L18 (anchor, 11 perfect dodges, 476 damage taken, two
coconuts, quest done, level 19) and an Old Hunger win at L20 (the room's
finale bot at skill 0.6, 53 hits, 11 dodges, five coconuts, `boss:end
won=true`), then the completion card (`C/ending-live.png`) and a live hero
after Keep exploring. Opus's losses came one level under each boss with the
drift sword equipped and 5-6 coconuts (the forged `mq12-level16.raw` and
`level19-final.js` saves; `O/d-023-warden-2.png` at L17) and an input-only
loop that rolled only on the nearest foe's windup and could not follow the
Warden's depth. Against that, the room's own record at the same SHA's
balance (no balance commit since 6ddf111) is 0 of 8 for the Warden at L18
and 0 of 3 for Old Hunger at L20 at skill 0.6. So: the story can be
finished, the card works, and the bosses can fall at level, but only with
near-perfect dodging, the anchor and a coconut stock, and only after an
untold dive and a staged socket approach. Opus's "far too strong to beat" is
too strong; Codex's two wins are bot-assisted. P7 takes Codex's 4 (two of
three parts seen: death and restart, and the complete moment in a boosted
run); P5 takes Codex's 6 because the Trench handoff, the throne sockets and
the lighthouse step each strand a player who doesn't know the trick.

**(2) Early difficulty (W1, W4, W5, M6, M7).** Both opening runs tell the
same story once Codex's play log is read beside Opus's: Codex died to Old
Pincer by Crush in the first two minutes while fetching the west-beach
plank, again in the Feeding Frenzy, to a Deckhand combo at about 5:00, on
the lighthouse roof approach and in the beach fight at about 14:00 (about
five deaths in 15 minutes, `C/play-log.md`); Opus died five times in 13
minutes, twice to Old Pincer about 10 m from the first plank and to packs of
three crabs. Codex's W5 weakness ("I initially met Old Pincer while looking
for a nearby quest pickup") is the criterion's own fail line. So the elite
on the first quest's route and the death rate are merged findings, not one
draft's. M7 takes Opus's 5, W5 Opus's 6, M6 Opus's 6; W1 stays at 7 because
the hook and the clear way are real.

**Other calls within 2 points.** Where a score of 8 rested on library
frames, the played shots decided: G5 (Codex 8 on Shell Dunes and Glasswater
goldens) to 7, G2 (Codex 7 partly on the quay and coral goldens) to 6. G6
keeps Opus's 8 because it rests on a played storm. A4 drops Codex's 8 to 7
for the human foes that share the hero's body. U3 takes Opus's 6: Codex's
"health visible outside fights" holds in mouse mode, but its own touch shot
`C/wash-ashore.png` has no health bar out of combat. U7 takes Codex's 7: the
map misleads on the one route that matters most. W3 is 7 between Opus's
breadth (8) and Codex's broken handoffs (6); W6 is 7 because five happening
kinds were played between the drafts.

## Launch

The reviewers played a copy of this repo at `dca81c8` (`git archive`
into a scratch folder, an install there, then `npx vite` on a free
port), at 402x874 portrait with touch and on desktop.


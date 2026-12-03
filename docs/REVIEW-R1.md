# Zone review, round 1: Driftwood

> Written by: Claude (Opus 5.5 merger lane)

A review of this game as an MMO zone, made 2026-12-01 at commit
`8e44c79`. Two reviewers played it separately and scored 56 criteria
out of 10 in six groups (G graphics, W zone and content, M a good and
fun MMO, A animation and detail, U UI and HUD, P polish); a third
merged the two. A `?` means nobody had the evidence to score it. Read
"Top ten gaps" and "Fix-first" for what to do next; `BORROW-R1.md`
beside this file is the build brief that follows from it.

**Evidence paths.** `O/` and `C/` are the Opus reviewer's shots and
logs and the Codex reviewer's captures and logs; they are kept outside
this repo. `CS/` and `Z/` are this repo at the commit above, and `M/`
is its `docs/media/`.

## How it was played

Both lanes played a fresh save by hand for 15 minutes of game clock in
phone portrait (402x874, dpr 2, `?touch`), then landscape (874x402) and
desktop (1440x900), and both stopped short of walking up to Keeper Fitch
on Lighthouse Rock.

1. **Opus:** hand run from "Wash ashore" to Fitch (level 1 to 7), with
   one teleport to Fitch after three failed walk routes. Then the zone's
   level-13 save (`tools/bots/saves/mq10-level13.raw`) for Port
   Barnacle, the harpoon in first person, Greatmaw, and bands 7-9, 10-12
   and 13-15, reached by teleport. Admiral Maw by the zone's fair bot
   (`tools/bots/trial.sh`, skill 0.6) and Old Hunger by
   `tools/bots/final-fair.sh 0.6 15` from the level-19 save; the ending
   trigger was re-fired by hand to capture the cinematic.
2. **Codex:** hand run to level 5, the boat and a second approach to
   Lighthouse Rock. Then `tools/playbot.js` on the same save (teleports,
   level boosts, direct strikes, forced `wreck:escaped` and
   `ship:boarded`) to the finale at level 19, boosted to 20, a
   debug-opened shop for coconuts, the east tentacle by hand and the
   rest by `tools/bots/final-bot.js`. A staging tab fought bands 1-3 to
   16-18 by hand at the exact portrait size, plus Old Pincer at level 3.

Neither lane heard audio (headless). This merge settled its one
disagreement from the zone's code and the reviewers' captures and logs;
no browser or server was started.

## Launch

The reviewers played a copy of this repo at `8e44c79` (`git archive`
into a scratch folder, an install there, then `npx vite` on a free
port), at 402x874 portrait with touch and on desktop.

## Scores

| Id  | Score | Id  | Score | Id  | Score | Id  | Score |
|-----|------:|-----|------:|-----|------:|-----|------:|
| G1  | 7     | W9  | 5     | M11 | 7     | U5  | 5     |
| G2  | 6     | W10 | 3     | M12 | 6     | U6  | 7     |
| G3  | 7     | W11 | 6     | A1  | 6     | U7  | 6     |
| G4  | 5     | W12 | 8     | A2  | 6     | U8  | 5     |
| G5  | 8     | M1  | 4     | A3  | 7     | U9  | 7     |
| G6  | 7     | M2  | 6     | A4  | 7     | U10 | 2     |
| W1  | 5     | M3  | 5     | A5  | 7     | U11 | 5     |
| W2  | 8     | M4  | 4     | A6  | 6     | P1  | 7     |
| W3  | 7     | M5  | 4     | A7  | 4     | P2  | 6     |
| W4  | 7     | M6  | 5     | A8  | 7     | P3  | 5     |
| W5  | 7     | M7  | 5     | U1  | 8     | P4  | 4     |
| W6  | 6     | M8  | 6     | U2  | 0     | P5  | 4     |
| W7  | 7     | M9  | 6     | U3  | 4     | P6  | ?     |
| W8  | 6     | M10 | 7     | U4  | ?     | P7  | 6     |

### Category and overall scores

| Category                               | Score | `?` |
|----------------------------------------|------:|----:|
| G: Graphics                            |  6.67 |   0 |
| W: Good zone, good content, good world |  6.25 |   0 |
| M: Good and fun MMO                    |  5.42 |   0 |
| A: Well animated, well detailed        |  6.25 |   0 |
| U: UI and HUD well designed            |  4.90 |   1 |
| P: Polished and detailed, no slop      |  5.33 |   1 |
| **Overall** (mean of the six)          |  5.80 |   2 |

Opus's draft came to 5.80 and Codex's to 6.05. Category scores average
the scored criteria; the overall averages the six unrounded category
scores.

## Disagreements

Both drafts reviewed the same SHA. Only one criterion differed by 3 or
more or had a `?` on one side.

| Id  | Opus | Codex | Merged | What settled it                     |
|-----|-----:|------:|-------:|-------------------------------------|
| M10 | ?    | 8     | 7      | Rubric: score coverage; code read   |

**M10.** Opus left audio `?` because it couldn't be heard; Codex scored
the coverage. RUBRIC.md says a lane "lists what exists (music per place
and fight, SFX coverage, ambience) and scores the coverage; the sound
itself is `?` until Jake listens", so the row takes a number. Reading
`src/game/sound.ts`, `src/audio/patterns.ts` and `src/audio/bindings.ts`
confirms wide coverage: ten music states with separate combat, boss and
finale music, eleven ambience layers mixed by place, and about 78 named
SFX bound to hits by material, enemy attacks, water, boats, quests and
bosses. It is 7 rather than 8 because the music is by state, not by
place: the named regions (Emberpeak, Mossback, Skull Cove) all share the
day theme.

### Close calls and corrected findings

- **M3 (5 against 7):** kept 5. Both lanes found every vendor's "wares"
  option dead (confirmed at `src/sim/quests/engine.ts:723` and
  `src/ui/hud.ts:226`: the shop id sits on a follow-up view whose only
  option is "Done") and the camp unsafe, so the hub is not finished and
  working.
- **M9 (7 against 6):** took 6. Opus didn't test right-click; Codex's
  `desktop-input.json` shows right-click plays a heavy swing with aim
  false, and `src/game/input.ts:88` maps button 2 to 'heavy'. That is a
  miss on the desktop toggle.
- **U2 (1 against 0):** took 0. `index.html` paints only a #0b2a5a body
  fill; there is no loading screen at all, which is "Missing" on the
  scale.
- **W10 (3 against 4):** took 3. Both lanes failed to walk to Keeper
  Fitch, a main-quest NPC, and the zone's own `tools/playbot.js:49`
  teleports to the lookout nest.
- **Corrected from Opus's draft:** "no timer and no fail branch" (W11),
  "no waves" (W6) and "no race" (W7) are wrong against
  `src/sim/quests/content/happenings.ts`, which has seven timed
  happenings with fail lines, including Raid and Feeding Frenzy waves
  and a Flying-Fish ring race; Codex logged Feeding Frenzy failing at
  exactly 100 s. The claim that every phone button is at least 44 pt is
  wrong for swap (42 and 40 px in `touch-layout.json`). The
  `setpieces.ts:1347` "wander" citation is the waterspouts, not
  creatures, so it was dropped from M1.

## G: Graphics

### G1 Look and feel: 7

**Strength.** Its own toon style holds: chunky faceted islands,
saturated teal water, a ringed planet in the sky and a spiky-haired hero
whose gear shows. The title is a live 3D camp under that planet, with a
gold logo and a distant lighthouse, and the Dry Deep (Lanternroot) and
the ending's glowing underside of the sea are real wow frames. It never
reads as AI-concept slop.

**Weakness.** The wow is uneven. Away from the set pieces, big plain
faceted cliffs (Lighthouse Rock, the Skull Cove walls, the Mossback
slopes) fill the frame with flat grey, brown or green planes, and bright
grass and hard-edged shadows can take over the close camera. After dark
the Marigold wreck reads as a black mass with barely enough detail to
navigate.

**Evidence.** O/shots/p-title.png, p-intro-1.png, p-desk-drydeep.png,
p-ending-a.png, p-summit-2.png, p-band10-1.png; C/01-title.png,
C/05-scuttlers.png, C/82-marigold.png; M/golden/lanternroot.jpg

### G2 Detail of the zone: 6

**Strength.** Castaway Camp, Port Barnacle and Stiltwick are well
dressed: huts, docks, bunting, lanterns, crates and palms, and
Stiltwick's planked stairs, rail ropes and tied rowboats give the
village a reason to sit where it does. Lanternroot has hanging lanterns,
glowing pillars, mineral clusters and mushroom houses, the Mossback ruin
has columns and a crystal, and underwater there is coral, kelp and a
caustic sea floor.

**Weakness.** Between the dressed spots the land is sparse: cliffs,
slopes and embankments are broad bare triangles with no rock detail,
scatter or texture, and hut walls are plain up close. The open sea
between isles is empty. The density is right for the hubs and thin for
the 30-odd places in between.

**Evidence.** O/shots/p-walk-1.png, p-port.png, p-greatmaw-1.png,
p-desk-dive.png, p-skull.png, p-summit-2.png;
C/105-stiltwick-boardwalk.png, C/170-lanternroot-a.png, C/43-lookout.png

### G3 Light and image: 7

**Strength.** The 15-minute day runs through a warm dusk into a blue
night with a dense star field, and storms turn the sky slate blue with
rain curtains. Sunlit sand, pale foam and long island silhouettes give
the waterline depth, and shadows anchor hero and props. In the Dry Deep
the luminous caustics overhead work as a real light source with warm
pools round the lamps, and the Maelstrom Keep has its own cyan shafts.

**Weakness.** Some interiors and cliff faces sit in flat ambient light
with no shadow shape, so forms read as cut-outs (the Skull Cove cage
frame, the desktop Mossback cliff), and short daylight shadows show
noisy edges on some banks. At night the Marigold loses nearly all timber
separation while the stars stay at full brightness, and the port rain
reads as grey vertical stripes.

**Evidence.** O/shots/p-nest-take.png, p-sail-day.png, p-vista-2.png,
p-port.png, p-maw-5.png; C/95-atoll-dive.png, C/101-stiltwick-plaza.png,
C/82-marigold.png; M/golden/dry-deep-ceiling.jpg

### G4 Composition: 5

**Strength.** The planned views are good: the sail-in, the plank vista
to Stiltwick, the lighthouse and the stilt village seen across long
water approaches, the root-lift shot that layers lift, island roots and
bright ceiling, the fixed boss arenas and the ending's climb out of the
Throne. Vista points frame real landmarks.

**Weakness.** The gameplay camera often ends up badly placed: squeezed
under awnings and against walls in camp, inside palm fronds on the
zipline, framing a wall in dialogue, the sail filling the top half on
boarding, and hull, grass or slope across most of the screen near the
Marigold and the lookout. In landscape a hut's arches cut across the
hero, and in the Old Pincer fight rocks and a palm split the enemy from
its telegraph.

**Evidence.** O/shots/p-walk-1.png, p-crabs-2.png, p-talk-3.png,
p-zip.png, p-boat-board.png, p-land-explore.png, p-plank.png;
C/85-lighthouse-from-sea.png, C/179-root-lift-mid.png,
C/82-marigold.png, C/43-lookout.png, C/38-pincer-windup.png

### G5 Biomes look distinct: 8

**Strength.** Every place reads at a glance: the sandy camp, the
stilt-village shallows, the lighthouse rock, the exposed wreck reef, red
Emberpeak with ash and embers, the jungle ruins of Mossback, the
storm-lit glassy Maelstrom Keep, the teal coral sea, the dark Shell
Dunes, the blue lantern-lit Dry Deep and the violet Throne. Shape,
colour and light all change, and the Dry Deep's roots overhead change
the horizon as much as the palette.

**Weakness.** The small surface isles (Twin Palms, Hermit's Islet,
Turtle Rock) share the same sand ring, banks, green cap and palms, and
Skull Cove reads as a generic cliff rather than a skull. At depth, loose
blue fog flattens some transitions between neighbouring low areas.

**Evidence.** O/shots/p-ember.png, p-greatmaw-2.png, p-maw-3.png,
p-desk-drydeep.png, p-desk-dive.png, p-final-8.png;
C/79-stepping-sands.png, C/95-atoll-dive.png, C/135-10-12-before.png,
C/179-root-lift-mid.png

### G6 Effects: 7

**Strength.** The effects are on style and plentiful: a cyan slash arc,
whirl and heavy-finisher swooshes, sword trails, damage numbers, crab
attack lines, water curtains, caustics and bubbles. Maw throws tidal
rings and bubble bursts, Old Hunger glows and floods the arena before a
"Stranded" eye phase, ash hawks shed embers and a storm throws a
waterspout.

**Weakness.** Big effects bury the read: in the Maw fight bubbles and
rings flood the screen and hide the boss, and in portrait the finale's
flood flashes hide the hero and the floor. Close combat stacks damage
text, target framing and danger colours on one model. Rain is flat
stripes, entry splashes are small, and a vista find has no camera beat,
only a toast.

**Evidence.** O/shots/p-fight-crab-3.png, p-greatmaw-2.png, p-maw-3.png,
p-final-3.png, p-shoot-hawk-1.png, p-port.png, p-vista-1.png;
C/38-pincer-windup.png, C/118-old-hunger-first.png,
C/165-flood-phase.png, C/133-cutthroat-fight.webm

## W: Good zone, good content, good world

### W1 First five minutes: 5

**Strength.** The hook is strong. A five-second crash and sail-in lands
you 14 m from Castaway Camp, and Nana Koa has witty lines and a first
task with a reason (the crabs and her coconuts). The tracker and
waypoint point the way, and the first fights take you from level 1 to 3
in about 25 seconds.

**Weakness.** The way is not clear on the ground: a cliff walls the camp
from the crab meadow (the only way down is an east ramp), and the first
marker pulls uphill across steep facets. Jellies and gulls chased the
hero back into camp and local lightning hit for 20 HP a strike; dialogue
doesn't pause, so both lanes died at the hub in the opening minutes. The
shop Nana offers does not open.

**Evidence.** O/playlog.md 0:00-5:00; O/shots/p-intro-1.png,
p-talk-1.png, p-crabs-1.png, p-respawn.png, p-fight-gull.png;
C/02-intro.png, C/03-ashore.png, C/04-nana.png, C/manual-play-log.json

### W2 Zone depth: 8

**Strength.** It is a big zone: 20 surface places, 3 sea places and 11
Dry Deep places, bands from 1-3 up to 20, on two map layers with a boat,
a whirlpool descent and an underwater layer. The first places already
span a tidal crossing, a wreck you walk into, inhabited harbours and a
reef you can dive, and the lower layer has its own settlements, arenas
and threats. None of the places visited was filler.

**Weakness.** Much of the depth is slow to reach: one 15-minute hand run
saw only four places, and the first route-changing reward arrives after
the lookout. The straits between islands are long swims or sails with
little to do, several small isles look like filler on the map, and both
lanes reached the later depth by save, teleport or bot.

**Evidence.** Z/src/world/layout.ts:112-150; O/shots/p-desk-map.png,
p-skull.png, p-mossback.png, p-ember.png, p-desk-drydeep.png;
C/79-stepping-sands.png, C/95-atoll-dive.png, C/100-stiltwick.png,
C/136-dunes-fight.webm, C/167-unlocked-chart-deep.png

### W3 Zone quests: 7

**Strength.** The main quest is a long chain with a reason: Nana's
commission turns scavenged planks and sailcloth into a real boat, then
you light the lighthouse lamp, take Scuttle's chart into the Maelstrom,
storm Maelstrom Keep and beat Dread Admiral Maw, talk to Smith Brakka at
Emberpeak and "Crown the Tide" against Old Hunger, with the harpoon,
breather and Skimmer paid out on the way. Side quests have character and
payoffs (Pip's missing bucket and the nearby elite, the gull hunt,
Fitch), and the bounty board pays titles.

**Weakness.** The steps are mostly "talk to X, go to Y, kill Z", with
little local twist. The plank tour ends in a much harder route-finding
task (the climb to Fitch) than its text suggests, and Fitch says Nana's
idle line on Lighthouse Rock. Both lanes needed bots for the later chain
(one helper forced `wreck:escaped` and `ship:boarded`), so the manual
pacing across all 13 quests is unverified.

**Evidence.** O/shots/p-board-claimed.png, p-fitch-talk.png,
p-maw-3.png, p-final-3.png; O/playlog.md "Fitch idle line";
C/47-quest-log.png, C/68-sailcloth.png, C/72-board-sandpiper.png,
C/quest-bot-log.json

### W4 Zone enemies: 7

**Strength.** Each band has several distinct types: scuttling crabs,
hopping jellies, diving gulls and night ghosts early; lost sailors,
Bilge Deckhands and Barnacle Bruisers at Lighthouse Rock; skinks and
Cutthroats at Mossback and Cutthroat Point; corsairs and tigerfins at
Skull Cove; Glowback Crawlers, Bone Hounds and web-throwing Hollow
Stalkers below; ash hawks at Emberpeak. There is a rare golden crab and
tougher variants, and named elites (Old Pincer, Greatmaw, Cindermaw,
Mother of Lures, Gale-Rider) sit in their places; Old Pincer is
recognisable on sight.

**Weakness.** Elites don't gate: Greatmaw (level 9) died to nine swings
from a level-13 hero, nothing stops you walking past one, and regular
foes joined the Old Pincer exchange and muddied it. Packs collect on
route goals and chase you back to camp, and five foes aggroed at once on
the Lighthouse Rock climb.

**Evidence.** Z/src/data/roster.ts:81-91; O/shots/p-greatmaw-2.png,
p-fight-rock-1.png, p-band13-1.png; C/38-pincer-windup.png,
C/130-lighthouse-fight.webm, C/136-dunes-fight.webm,
C/142-hollow-fight.webm

### W5 Special bosses: 7

**Strength.** The bosses are real set pieces, both behind story steps.
Dread Admiral Maw fights in a walled arena at the bottom of the
Maelstrom, with a "LEVEL 15 · BOSS" bar, tidal rings and a trident sweep
and thrust. Old Hunger starts only when you set the shards, and its
tentacles, flood and "Stranded: strike the eye" phase turn the Throne
into three different spaces before the ending cinematic; Old Pincer's
guarded claw makes the beach elite feel different from ordinary crabs.

**Weakness.** Both bosses were finished by the zone's fair bots, not by
thumb; only Old Hunger's east tentacle was fought by hand. Old Hunger
took 16 coconuts in 133 s at bot skill 0.6 in one run, which looks
potion-gated, Maw's bubble effects hide its tells, and Old Hunger's
first warnings land while the opening presentation fills the frame.
Entering the Marigold before its quest still spawned Rustjaw, a fight by
accident, and the close wreck camera lost the space to the hull.

**Evidence.** O/trial-maw.log (won, 49 s, 0 deaths, 30 telegraphs, min
HP 24 %); O/trial-final.log (won, 133 s, 16 potions);
O/shots/p-maw-3.png, p-maw-5.png, p-final-3.png, p-final-8.png;
C/old-hunger-log.json (won, 87 s, 0 deaths, 7 coconuts left);
C/119-old-hunger-opening.webm, C/125-old-hunger-assisted.webm,
C/82-marigold.png

### W6 Combat activities: 6

**Strength.** Fights have different purposes: the starter kill quest,
the named-elite hunt, Pip's first-kill payouts and a bounty board of 39
creatures with joke titles. Feeding Frenzy ran timed gull waves through
camp in play, and the code adds a two-wave Raid (at camp, Stiltwick, the
port or Lanternroot) and a three-wave Ghost Tide at night, besides rare
variants, elites and bosses to hunt.

**Weakness.** As played, the activities are mostly "find and kill a
count": neither lane found an arena or a contract, and the bounties are
passive claims, not jobs you take on. The Frenzy swarm made using the
board and dialogue in camp more dangerous, it repeated, and neither of
its two runs reached a clean success. The Raid was seen only in code.

**Evidence.** O/shots/p-board.png, p-board-claimed.png, p-sail-1.png;
C/22-scuttler-fight.png, C/46-pip-dialog.png, C/49-board.png,
C/manual-play-log.json; Z/src/sim/quests/content/happenings.ts:31-51

### W7 Non-combat activities: 7

**Strength.** There is plenty to do without a fight: sailing the
Sandpiper, ziplines (the lookout line to Twin Palms), vista points (of
10), shells (of 40), bottles with notes, caches, low-tide dig spots,
tide bells, root lifts between the Dry Deep and camp, swimming and
diving, and the Skimmer manta as a fast ride. The code adds a
Flying-Fish ring race for the boat and a Low-Tide Treasure dig.

**Weakness.** The zipline is about three seconds long, a vista is a
toast with XP and no camera beat, and several activities are just "touch
it to collect". No puzzle was found, and neither lane met the race in
play. Several traversal rewards sit behind early climbing or quests, and
the first launch gave little sign of a way out when the keel hit a bank.

**Evidence.** O/shots/p-zip.png, p-vista-1.png, p-plank.png,
p-sail-day.png, p-desk-dive.png; C/72-board-sandpiper.png,
C/95-atoll-dive.png, C/148-zipline.webm, C/152-skimmer.webm,
C/178-root-lift-use.webm; Z/src/sim/quests/content/happenings.ts:55-72

### W8 Exploring pays: 6

**Strength.** Climbing the lookout paid a vista and a view of Mossback,
the planks led to a shell and a view of Stiltwick, and a bottle off the
west route opened a readable note and advanced a collection. Walking the
coast found Stepping Sands, the exposed wreck and routes between
villages and reefs; the rare golden crab drops extra, low tide opens dig
spots, and the journal's Finds tab tracks the collections.

**Weakness.** The hints are weak: the map doesn't name undiscovered
places, there are no secret markers or rumours, and the minimap can't
say whether a find is above, below or on a practical path. Early rewards
are modest counts more than stories, and one of the best early detours
took several tries because the hillside didn't read as a route.

**Evidence.** O/shots/p-lookout-top.png, p-nest.png, p-plank.png,
p-talk-1.png; C/53-bottle.png, C/79-stepping-sands.png,
C/81-wreck-approach.png, C/manual-play-log.json

### W9 Density and flow: 5

**Strength.** Interactions meet the bar in both hand runs (about one
every 45 s in one, 53 s in the other). Once the boat arrives (8 to 9
minutes in) the flow is good: the Sandpiper, the bounty board, the Ghost
Tide, the Crown Stones and a dolphin, Stepping Sands and the Marigold,
Lighthouse Rock, a storm with a waterspout, and the reefs, often a
notice every 10 to 30 seconds.

**Weakness.** Notices ran one per 60 s in one run and one per 35 s in
the other, past or at the slow end of the 20-40 s bar, with gaps of 80
to 160 s, and both openings stalled on the camp cliff, the lookout and
deaths at the hub. There were one or two set pieces in 15 minutes, and
pickups and chats cluster a few seconds apart and then go quiet.

**Evidence.** W9 table below; O/playlog.md "W9 notices";
C/manual-play-log.json, C/108-manual-15min.png

### W10 Built well: 3

**Strength.** Camp roads and docks lead somewhere, the exposed sandbar
leads straight to the wreck, and Stiltwick's dock and rising planks
reach the plaza. The lookout, planks and ziplines are purpose-built
routes, the boat makes the sea a road, and the compass, sea landmarks
and waypoint help you recover after a swim.

**Weakness.** Traversal snags everywhere. The camp is walled from the
first quest and the starter waypoint points straight through a bank; the
hero catches on the shop counter; the lookout's first step is 1.6 m
above the slope, so walkers end up under the deck and need an aligned,
held double jump. Neither lane found a walk route to Keeper Fitch on the
Lighthouse Rock summit, a main-quest NPC, and the zone's own playbot
teleports to the nest and its media stops below the summit. The boat
grounds on sandbars at low tide, and a melee bot stalled on the Mossback
slopes.

**Evidence.** O/playlog.md camp, lookout and summit;
O/shots/p-crabs-1.png, p-stairs-side.png, p-summit.png, p-summit-2.png;
C/43-lookout.png, C/59-stairs-aligned.png, C/67-lookout-jump.png,
C/77-underway.png, C/108-manual-15min.png; Z/tools/playbot.js:49

### W11 Happenings: 6

**Strength.** Seven happenings in the code each carry a timer and a fail
line: Storm Front, Ghost Tide, Raid, Feeding Frenzy, Low-Tide Treasure,
the Flying-Fish Race and Whale Song. In play, Feeding Frenzy started
without the player and logged its failure exactly 100 game seconds later
on two attempts, the Ghost Tide announces itself while you sail, a storm
rolls in with rain and a waterspout that throws the Sandpiper, and the
tide rises and falls with the map saying "tide low".

**Weakness.** The timer and the fail branch were easier to read in the
log than in play: there is no visible countdown, and the warning shares
the HUD with quests and loot. The early draw repeated the same camp
swarm instead of pulling you outward, and most happenings arrive as a
toast or as weather rather than an event you join, win or lose.

**Evidence.** C/manual-play-log.json;
Z/src/sim/quests/content/happenings.ts; O/shots/p-sail-1.png,
p-sail-2.png, p-port.png; O/playlog.md 10:05 and 11:50;
M/zone/storm-at-sea.jpg

### W12 Pillars and signature moment: 8

**Strength.** "The sea is held up" is a real pillar: the planet hangs
overhead, the Dry Deep lies under the sea with waterfalls going up, a
root lift carries you past the underside of the island you started on,
and the ending climbs from the Throne up through the water column to the
sky. Tides change where you can walk, the finale drains, floods and
reopens one room, and sailing a little boat between toy isles is the
signature, with real charm.

**Weakness.** The signature shows late. The first eight to ten minutes
are a generic beach, one hill and one reach of shallow water, while the
title promises the world under the sea at once. Both lanes reached the
strongest payoff with save or bot help.

**Evidence.** O/shots/p-title.png, p-sail-day.png, p-desk-drydeep.png,
p-ending-a.png, p-ending-c.png; C/01-title.png, C/81-wreck-approach.png,
C/165-flood-phase.png, C/178-root-lift-use.webm, C/127-finale-latest.png

## M: Good and fun MMO

### M1 Feels alive like an MMO: 4

**Strength.** There is life without you: the Ghost Tide, storms, a
dolphin, gulls and fish, timed events, and creatures that wander and
respawn in about three minutes. Port Barnacle, Stiltwick and Lanternroot
have several NPCs, and Nana, Pip and the Stiltwick villagers have
distinct voices and local concerns.

**Weakness.** There are no other adventurers, no chat and no async sign
of other players, and NPCs stand at their posts with a subtle idle sway
and no routines. It plays as a single-player adventure, not an MMO zone.

**Evidence.** O/shots/p-port.png, p-desk-drydeep.png, p-sail-2.png;
C/04-nana.png, C/104-teo.png, C/manual-play-log.json;
Z/src/render/actors.ts

### M2 Levels from kills, bands, con colours: 6

**Strength.** Levelling from kills is quick and clear (level 1 to 3 in
25 seconds, level 7 by about 12 minutes), and kills and XP matter to
surviving fights. Nameplates show "Lv N", and the map shows the band
("Lv 4-6") under each discovered place.

**Weakness.** Levels also come from discovery (level 2 before a kill)
and quest rewards, and the early pace is too fast. Con colour is weak:
nameplate level text looked the same orange or yellow for a foe four
levels under (Greatmaw) and one over (an ash hawk), though some targets
were colour-coded. Quest givers carry coloured shapes with no clear grey
cue for a trivial quest.

**Evidence.** O/shots/p-greatmaw-2.png, p-shoot-hawk-1.png,
p-desk-map.png; O/playlog.md 2:56; C/manual-play-log.json,
C/38-pincer-windup.png, C/166-unlocked-chart-surface.png

### M3 A hub: 5

**Strength.** Castaway Camp has a fire, Nana Koa (quest giver and
vendor), Pip the bounty clerk, a physical board that records first
kills, and a dock. Stiltwick (Granny Wren, Teo) and Port Barnacle
(Tully, Odessa) are distinct second settlements with their own
merchants, and Lanternroot has Elder Lumen.

**Weakness.** The vendors can't be used: "Let me see your wares" never
opens the shop, at Nana, Odessa or Wren. The camp is also unsafe, since
enemies and the Frenzy swarm follow you in and kill you at the board or
mid-talk.

**Evidence.** O/shots/p-wares.png, p-shop.png, p-board.png;
C/46-pip-dialog.png, C/49-board.png, C/101-stiltwick-plaza.png,
C/103-stiltwick-shop-line.png; Z/src/sim/quests/engine.ts:721-724,
Z/src/ui/hud.ts:221-229

### M4 Quests, chat and shops as systems: 4

**Strength.** Quests accept, track (a tracker plus a waypoint with the
distance) and turn in cleanly, and the journal updates as they advance.
Dialogue choices work, and Pip pays bounties and opens the elite hunt in
one conversation.

**Weakness.** Buying and selling are broken from play: the shop option
shows one line and "Done", and selling exists only inside that
unreachable panel. There is no chat at all: no HUD surface, and Enter
does nothing. Two of the six verbs are dead and one is missing.

**Evidence.** Z/src/sim/quests/engine.ts:721-724,
Z/src/ui/hud.ts:221-229; O/shots/p-shop.png, p-shop-forced.png;
C/35-shop-line.png, C/47-quest-log.png, C/103-stiltwick-shop-line.png,
C/163-desktop-right-click.png

### M5 Loot and economy: 4

**Strength.** Kills drop materials and sand dollars (932 by level 13,
2,793 by level 19), coconuts heal, and Pip's claim adds money and a
title. Weapons (sword, anchor, trident, harpoon, flintlock, blunderbuss)
are real upgrades, and the shop logic works when forced open: a coconut
bought for 12 sold back for 6.

**Weakness.** With the shop unreachable, the currency has no sink in
play, so the coin total never changes a decision. Drops are mostly coin
and coconuts, and power comes from levels and story gear, not from loot
or buying.

**Evidence.** O/shots/p-bag.png, p-hero.png, p-desk-explore.png;
C/48-bounties.png, C/115-shop-debug-buy.png, C/116-shop-debug-sell.png;
Z/src/ui/panels.ts:250-257

### M6 Core loop: 5

**Strength.** You fight, level fast, unlock weapons, skills, breathing
and riding, and go to harder bands across the sea. Scuttler kills lead
into a gathering chain whose payoff is the Sandpiper, and both 15-minute
hand sessions ended on that payoff: the boat and the open sea.

**Weakness.** The loop leans on levels, not gear, with no working shop
and little loot. Returns to camp and the lookout bottleneck slow the
cadence, and at 15 minutes the next goal was still a climb to Fitch
after failed crossings and fights. Out-levelled elites fold (Greatmaw),
while a band-level ash-hawk pack killed the hero in nine seconds.

**Evidence.** O/playlog.md; O/shots/p-greatmaw-2.png, p-band13-1.png;
C/22-scuttler-fight.png, C/70-boat-reward.png, C/108-manual-15min.png,
C/quest-bot-log.json

### M7 Combat is fun: 5

**Strength.** Telegraphs are clear red ground rectangles and rings, the
dodge roll has i-frames, the swing chain ends in a heavy finisher that
staggers pirates, and an area skill handles clusters. Old Pincer's
guard, a hound rush and Old Hunger's floor changes each ask for a
different answer, bosses have phases, and the opening log showed at most
two enemies' warnings overlapping.

**Weakness.** It is not fair: five foes aggroed at once on Lighthouse
Rock, packs pile on at Anglers' Hollow, ash hawks at their own band
landed 18 hits in nine seconds, and Old Hunger needed 16 coconuts at bot
skill 0.6. Dialogue, the map, the bag and menus don't pause, so both
lanes took deaths at the hub. Warnings read poorly when the camera faces
a bank or the attacker is to the side, and no off-screen warning was
seen.

**Evidence.** O/playlog.md deaths 1-5; O/trial-final.log;
O/shots/p-fight-rock-1.png, p-death.png; C/manual-play-log.json,
C/38-pincer-windup.png, C/130-lighthouse-fight.webm,
C/139-hound-fight.webm, C/142-hollow-fight.webm,
C/122-old-hunger-hand.webm

### M8 Movement and mounts: 6

**Strength.** Running (6.5 m/s), sprinting (9.5 m/s), a held double jump
with mid-air correction and a dodge feel snappy. Swimming does about 5
m/s and the boat about 12 m/s and can be whistled to you, Skimmer gains
speed fast, and ziplines, root lifts and look-down diving all work.

**Weakness.** Climbing is snaggy: a direction that looks clear stalls
against a slope or a shallow bank (the stairs, the summit, Mossback).
The boat grounds at low tide and needed four headings to free, and the
camera and keel make it less predictable than its speed suggests. Diving
needs you to look steeply down while swimming forward, which isn't
taught.

**Evidence.** O/shots/p-sail-day.png, p-zip.png, p-desk-dive.png,
p-stairs-side.png; Z/src/game/player.ts:756; C/67-lookout-jump.png,
C/77-underway.png, C/84-swim-north.png, C/148-zipline.webm,
C/152-skimmer.webm

### M9 Camera controls: 6

**Strength.** It meets the camera rule (third person, first person while the bow is drawn)'s swap: drawing the harpoon (F, or the touch
button in both phone layouts) goes to first person with a crosshair, a
fire button and a barrel swap, and holstering returns to third person.
The swap is instant and clean, and aimed fire at ash hawks worked (8
shots, 1 kill).

**Weakness.** On desktop, right-click is not an aim toggle: under
pointer lock it plays the heavy swing with aim false and the camera
blend at zero, because `src/game/input.ts:88` maps button 2 to the heavy
attack. The ranged layout adds a second fire button on the left,
crowding the thumbs in both phone layouts.

**Evidence.** O/shots/p-ranged-fp.png, p-shoot-hawk-1.png;
C/156-landscape-aim.png, C/157-portrait-aim.png, C/159-desktop-aim.png,
C/desktop-input.json; Z/src/game/input.ts:88

### M10 Audio: 7

**Strength.** Scored on coverage, unheard. A procedural music engine has
ten states (title, day, night, sail, town, underwater, Dry Deep, combat,
boss, and a finale used for Old Hunger and the ending), with combat
music that holds and lingers. Eleven ambience layers mix by place (surf,
open sea, wind, birds, jungle at Mossback and Emberpeak, night,
underwater, deep, storm, forge fire, the Maelstrom), and about 78 named
SFX cover footsteps by surface, swings by weapon, hits by material,
enemy attacks by kind, water, boat, travel, quests and bosses, placed in
3D.

**Weakness.** Music is by state, not by place: Emberpeak, Mossback and
Skull Cove share the day theme, and only towns and the Dry Deep get
their own. All of it is synthesised, and the mix, the weight and whether
warnings read by ear were not heard; the sound itself stays `?` until
Jake listens.

**Evidence.** Z/src/game/sound.ts:8-46; Z/src/audio/patterns.ts:310-444;
Z/src/audio/bindings.ts; Z/src/audio/sfx.ts

### M11 World systems and return: 7

**Strength.** A 15-minute day and night cycle (night adds Lost Sailors),
storms, and tides that cover and expose routes, change the map ("tide
low") and open dig spots, while events run on their own timers. Reasons
to return include shells of 40, vistas of 10, bottles, bounty titles,
rare variants, tidal finds and, after the end, "level 20 echoes of every
boss".

**Weakness.** No daily or rotating content was seen, and the first event
schedule repeated a camp swarm instead of drawing you outward. The
post-game echoes were seen only as ending text, and the zone's NEXT.md
says they were never looked at.

**Evidence.** O/shots/p-nest-take.png, p-port.png, p-desk-map.png,
p-ending-c.png; C/53-bottle.png, C/79-stepping-sands.png,
C/127-finale-latest.png, C/128-postgame-return.png; Z/docs/NEXT.md:41

### M12 Verdict: 6

**Strength.** By the time the boat sails into a storm with a ghost tide
on the horizon, you want the next isle, and the root lift, the boss
arenas and Old Hunger's three-form fight pay the boat-and-depth premise
off. Both lanes would play another zone built on this sea.

**Weakness.** The friction on the way (the walled camp, unpaused deaths
at the hub, the dead shop, the lighthouse climb) would lose many players
before the boat, and both lanes would hesitate to replay the opening as
it stands.

**Evidence.** O/playlog.md; C/67-lookout-jump.png,
C/103-stiltwick-shop-line.png, C/125-old-hunger-assisted.webm,
C/178-root-lift-use.webm

## A: Well animated, well detailed

### A1 Main character model: 6

**Strength.** Spiky brown hair, a red scarf, a square backpack, boots
and gold trim read at chase distance. Weapons show on the back and in
the hand (sword, anchor, harpoon), and late crown gear and a glowing
blade set the hero apart.

**Weakness.** The face is plain from most angles, and the hands and
boots are blocky beside the best creatures. The backpack fills most of
the torso in the chase view, and gear changes the silhouette little
beyond the weapon, so there is little sense of worn progression.

**Evidence.** O/shots/p-band7-1.png, p-maw-3.png, p-desk-explore.png;
C/05-scuttlers.png, C/160-desktop-hud.png, C/170-lanternroot-a.png

### A2 Main character motion: 6

**Strength.** Starts, stops and turns are quick and readable, the hero
leans into a run, and sprinting into a leap has real acceleration and
recovery. The jump, double jump, roll, swim strokes and zip pose make
each state legible.

**Weakness.** Feet don't settle on steep slopes or stairs, which the
zone's NEXT.md also notes; on steep banks the capsule stalls abruptly
and the feet skid or sit at odd angles. Snags show no stumble or climb,
just a stop, and the lookout steps give no cue for the next step.

**Evidence.** O/shots/p-stairs-side.png, p-maw-5.png, p-desk-dive.png;
C/43-lookout.png, C/67-lookout-jump.png, C/148-zipline.webm

### A3 Combat animations: 7

**Strength.** The sword chain has distinct starts and a sweep with
readable reach, ending in a heavy finisher with a whirl, and the anchor
and trident read as heavy. In the clips, hit-stop, trails, flashes,
numbers and enemy collapse separate contact, kill and miss, and blocks
visibly interrupt the impact.

**Weakness.** The hit-stop is light and small foes react little, so in a
pack the impact reads from the floating numbers before the body.
First-person ranged fire has little recoil, and in the finale hero and
target vanish into the tentacle and flood effects.

**Evidence.** O/shots/p-fight-crab-3.png, p-greatmaw-2.png,
p-shoot-hawk-1.png; C/38-pincer-windup.png, C/130-lighthouse-fight.webm,
C/133-cutthroat-fight.webm, C/122-old-hunger-hand.webm

### A4 Enemy models: 7

**Strength.** The silhouettes are distinct: scuttlers and the crowned
Old Pincer, the toothy vine-walking Greatmaw, knife-wielding pirates,
hounds, spider-like Hollow Stalkers, glowing-eyed ash hawks, gulls and
jellies, the spectral anchor-bearing Admiral Maw and Old Hunger's vast
face and eye. The best hold up with the camera in motion.

**Weakness.** The low-level crabs and jellies are simple, surface crabs
and Dry Deep crawlers share one family form, and the lighthouse sailors
and bruisers are reskinned humanoids. Overlap and glow make the small
variants hard to pick out in a group.

**Evidence.** O/shots/p-greatmaw-2.png, p-shoot-hawk-1.png, p-maw-5.png,
p-final-8.png; M/combat/old-hunger.jpg; C/38-pincer-windup.png,
C/133-cutthroat-fight.webm, C/139-hound-fight.webm,
C/145-quarry-fight.webm

### A5 Enemy animations: 7

**Strength.** Scuttlers move sideways, gulls and hawks dive, pirates
step into their cuts, and attacks have wind-ups with ground telegraphs
that lead the hit by enough to see. The bosses have readable sweeps and
slams, Old Hunger's grounded and airborne tentacles signal different
attacks, and the boss bots read 30 and 47 telegraphs.

**Weakness.** Idle and move loops on the small foes are stiff, and hit
reactions are a flash more than a flinch. An off-camera bird or a hidden
hound warns through the overlay more than through its motion, and on
steep ground enemy feet come loose from the surface.

**Evidence.** O/shots/p-fight-rock-1.png, p-maw-5.png; O/trial-maw.log,
O/trial-final.log; C/130-lighthouse-fight.webm, C/139-hound-fight.webm,
C/122-old-hunger-hand.webm

### A6 NPC models: 6

**Strength.** Nana Koa, Pip, Keeper Fitch, Odessa, Granny Wren (glasses
and purple) and the Glimmerfolk (Elder Lumen, with glowing eyes that
suit the Dry Deep) are each recognisable, built in the hero's faceted
style with warm accents.

**Weakness.** The human NPCs share the hero's body kit and face and
differ mainly by colour and hat, which shows at dialogue distance. The
role marker can dominate a small or distant NPC's silhouette.

**Evidence.** O/shots/p-talk-4.png, p-fitch.png, p-desk-drydeep.png;
C/04-nana.png, C/46-pip-dialog.png, C/101-stiltwick-plaza.png

### A7 NPC animations: 4

**Strength.** NPCs idle with a little sway, turn to face you, and play a
talk loop in dialogue that is paced with the words.

**Weakness.** There are no routines and no reactions to fights, weather
or night. Across repeated visits they stand at their marks, with no
movement tied to a kettle, a shop, a schedule or nearby attackers.

**Evidence.** O/shots/p-talk-3.png, p-wares.png; C/04-nana.png,
C/102-wren.png, C/104-teo.png, C/169-lanternroot-orbit.webm;
Z/src/render/actors.ts

### A8 Mounts and creatures: 7

**Strength.** The boat rocks, heels and pitches and its sail fills,
Skimmer flaps and banks into turns, the dolphin and gulls move
naturally, the zipline carry pose reads in motion, and the Maelstrom
spiral and the waterspout animate well.

**Weakness.** The hero holds one seated or hanging pose through these
rides, and beaches and obstacles stop the boat abruptly. The boat's wake
is modest.

**Evidence.** O/shots/p-sail-1.png, p-sail-2.png, p-boat-board.png;
C/72-board-sandpiper.png, C/77-underway.png, C/148-zipline.webm,
C/152-skimmer.webm

## U: UI and HUD well designed

### U1 Title screen: 8

**Strength.** A live 3D camp under the ringed planet, large rounded gold
lettering, the tagline "The sea is held up. Go and see what is under
it." and one "Wash ashore" button, then a five-second sail-in with a
Skip button. It sets the tone at once.

**Weakness.** The logo hides much of the view in portrait and leans on
shadows. The first title offers no Continue or New game (a new game
needs `?new` or the settings menu), and the replay menu keeps the same
hierarchy when both show.

**Evidence.** O/shots/p-title.png, p-intro-1.png; C/01-title.png,
C/02-intro.png, C/162-desktop-title.png

### U2 Loading screen: 0

**Strength.** Startup is short on a dev server, and the live title takes
over cleanly once the scene is ready.

**Weakness.** There is no loading screen: `index.html` paints a plain
#0b2a5a fill while the JS loads, with no logo, art or progress.

**Evidence.** O/shots/p-loading-0.png; C/161-desktop-load.webm,
C/164-loading-frame.png; Z/index.html

### U3 HUD: 4

**Strength.** The HUD changes with context: boat mode shows only the
sail and coconut buttons, aiming swaps in the crosshair and fire
buttons, the boss bar shows only in boss fights, and menus clear several
elements. The objective, the nearest talk prompt and the biggest action
are easy to find.

**Weakness.** HP, the level ring, coins and the quest text never leave.
Level Up, Discovered and vista banners stack mid-screen with loot and XP
toasts (more than one toast slot), a NEW QUEST banner drew over the menu
buttons, and in the Dry Deep a waypoint sat behind the whistle button.

**Evidence.** O/shots/p-vista-1.png, p-fight-gull.png, p-band7-1.png,
p-desk-explore.png; C/03-ashore.png, C/105-stiltwick-boardwalk.png,
C/155-landscape-hud.png, C/156-landscape-aim.png,
C/170-lanternroot-a.png

### U4 HUD on the phone: ?

**Strength.** Measured in emulation only (anchor: `?` for every lane).
Portrait 402x874: eight action buttons while exploring (swap, ranged,
jump, skill, whistle, coconut, dodge, attack) plus a contextual interact
prompt; the attack button is about 85 CSS px at bottom right; the level
ring and HP sit top left, and a 95 px minimap with three menu icons top
right. Landscape 874x402: the primary is 80 px, 20 % of the height, and
stays put when a weapon is drawn or holstered.

**Weakness.** Swap measured 42 px in portrait and 40 px in landscape,
under 44 pt. The slots move between layouts (HP from top left to bottom
centre, the minimap from top right to top left), banners and the
waypoint sit in the middle band, a waypoint fell behind a control, and
ranged mode adds a left fire button, for 8 to 9 buttons in a fight
against a budget of 7. Thumb reach and Safari safe areas are unmeasured.

**Evidence.** O/shots/p-band7-1.png, p-shoot-hawk-1.png,
p-land-explore.png, p-vista-1.png; C/touch-layout.json,
C/155-landscape-hud.png, C/156-landscape-aim.png,
C/158-portrait-hud.png, C/170-lanternroot-a.png

### U5 HUD on desktop: 5

**Strength.** The desktop HUD is clean and keyed: an action bar at
bottom centre with captions (LMB, Q, F, R, Tab, X) for attack, skill,
draw, potion, gear cycling and whistle; menu icons with B, J and Esc at
top left; a square minimap with the quest tracker below it at top right;
and a compact player frame above the bar.

**Weakness.** It is sparse, not a full GW2-style MMO HUD: no chat dock,
no target frame outside bosses, no buffs and no XP bar beyond the ring.
Persistent bars and the outlined target prompt carry the phone HUD's
weight, and "Click to play" sits over the hero until the pointer is
grabbed.

**Evidence.** O/shots/p-desk-explore.png, p-desk-drydeep.png;
M/hud/exploring-d.jpg; C/159-desktop-aim.png, C/160-desktop-hud.png,
C/desktop-input.json

### U6 Minimap: 7

**Strength.** The minimap is round and readable: terrain colours, a
north mark, the heading cone, enemy dots, the quest diamond, the place
name and a tide gauge in its corner. It helped read the reef channels
and pick the right end of the lighthouse swim.

**Weakness.** It shows no NPC or vendor icons, and the tide gauge is
cryptic until learned. Town and reef names truncate in tight portrait
space, and vertical objectives are ambiguous when the marker and the
arrow sit on the same patch.

**Evidence.** O/shots/p-band7-1.png, p-greatmaw-1.png, p-ember.png;
C/24-zone-map.png, C/95-atoll-dive.png, C/158-portrait-hud.png

### U7 Zone map: 6

**Strength.** Two charted layers (the Isles, and the Dry Deep, which
unlocks along the journey), a terrain render with the names and level
bands of discovered places, the player arrow, quest and boat markers, a
status line ("Day · tide low · your quest is below the sea") and a
two-step zoom. With a late save you can plan a route from it.

**Weakness.** On a fresh save it is a bare render with no names, and
undiscovered places stay unlabelled. There is no legend and no visible
fog, few pins (no vendors, bounties, finds, landings or climbs), and the
zoom follows the player with no free pan. It doesn't pause: one lane
lost 39 HP with it open.

**Evidence.** O/shots/p-map.png, p-map-zoom.png, p-desk-map.png;
C/166-unlocked-chart-surface.png, C/167-unlocked-chart-deep.png,
C/168-deep-chart-zoom.png

### U8 Character and inventory: 5

**Strength.** The bag shows clean, on-style item icons in a grid split
into melee, ranged and charms, and the item detail says what is
equipped. The Hero tab lists XP, breath, health, armour, crit chance,
weapon skill and title progress, and weapons can be equipped.

**Weakness.** There is no paperdoll or hero preview, the Hero tab is a
plain list, and gear has no side-by-side comparison. Opening the
full-screen bag doesn't pause, so the hero can take damage beneath it.

**Evidence.** O/shots/p-bag.png, p-hero.png; C/17-bag.png,
C/18-hero.png, C/manual-play-log.json

### U9 Quest HUD and log: 7

**Strength.** The tracker always names the next step and its target
("Talk to Tully", "Storm Maelstrom Keep and beat Dread Admiral Maw")
with a counter and colour-coded status, and a screen-edge waypoint shows
the distance. The journal shows the objective in context, the completed
quests, and separate Quests, Bounties and Finds tabs.

**Weakness.** The goal gives a distance but not the walkable approach,
worst on a steep two-level site like the lookout or Lighthouse Rock. The
log is mostly empty space with little history, the waypoint stays on
mid-screen in fights, and long objective text plus combat and event UI
can take over the top of the portrait screen.

**Evidence.** O/shots/p-talk-1.png, p-maw-3.png, p-band10-1.png;
C/43-lookout.png, C/47-quest-log.png, C/48-bounties.png,
C/165-flood-phase.png

### U10 Chat and shop UI: 2

**Strength.** A shop panel exists, with Buy and Sell tabs, prices, item
effects, cash and an All action, and its buttons respond fast when it is
forced open through the debug handle.

**Weakness.** There is no chat (no icon, badge or input), and the vendor
tap never opens the shop at any hub, so buying and selling are
impossible for a player, not just slow.

**Evidence.** O/shots/p-shop.png, p-shop-forced.png; C/35-shop-line.png,
C/103-stiltwick-shop-line.png, C/115-shop-debug-buy.png,
C/116-shop-debug-sell.png; Z/src/ui/hud.ts:221-229,
Z/src/ui/panels.ts:250-257

### U11 Hints once, no dev chrome: 5

**Strength.** The settings menu has "How to play" for touch and
keyboard, prompts like "E Talk Elder Lumen" appear only in range, and
render counters and other dev probes stay off the player HUD.

**Weakness.** Hints are missing where they are needed: the lookout
stairs, a grounded boat, diving (look down while swimming) and the boat
whistle aren't taught. "Discovered" banners repeat at full size on every
arrival, and a persistent "Click to play" badge states the input mode,
not why a route fails.

**Evidence.** O/shots/p-desk-drydeep.png, p-desk-explore.png,
p-intro-3.png; C/03-ashore.png, C/16-settings.png,
C/59-stairs-aligned.png, C/160-desktop-hud.png

## P: Polished and detailed, no slop

### P1 No placeholder: 7

**Strength.** No stencils, grid floors or stand-in blocks: the world,
the hero, weapons, creatures, NPCs, HUD icons and the major structures
are finished, authored models in one style, on the beach and in the Dry
Deep alike.

**Weakness.** The big untextured cliff planes at Lighthouse Rock and
Skull Cove and the flattest far walls read close to grey blockout at eye
level. The loading fill and the anonymous coloured NPC marker are plain
beside the bespoke art.

**Evidence.** O/shots/p-summit-2.png, p-band10-1.png; C/01-title.png,
C/101-stiltwick-plaza.png, C/164-loading-frame.png,
C/170-lanternroot-a.png

### P2 No slop: 6

**Strength.** One style holds across the surface, the sea, the Dry Deep
and the Throne; the palette, lamps and rounded UI match the world, and
the daylight sea-to-village transitions are consistent.

**Weakness.** There are half-assed corners: Fitch says Nana's line, the
lookout steps start too high, the dialogue camera frames a wall, and a
death screen was laid over an open dialogue. Darkness hides a built site
at chase height, some stepped edges show seams up close, and the polish
drops sharply between a directed framing and a hard bank at the same
site.

**Evidence.** O/shots/p-talk-3.png, p-respawn.png, p-stairs-side.png,
p-fitch-talk.png; C/82-marigold.png, C/95-atoll-dive.png,
C/169-lanternroot-orbit.webm

### P3 Every seen m² polished: 5

**Strength.** The hubs, the boss arenas and Lanternroot hold up from all
round: a near-full turn there kept lamps, huts, roots and the moving
ceiling in every direction, and the root lift's long view still shows
middle and far structures.

**Weakness.** The reverse angles are sparser. Off-route cliff faces and
long flat stretches are bare in foot-level orbit frames, walking under
the lookout deck shows unfinished undersides, and a camera inside fronds
and awnings shows the backs of meshes. The wreck and the lookout don't
hold their composition from all sides.

**Evidence.** O/shots/p-lookout-look.png, p-zip.png, p-crabs-2.png;
C/169-lanternroot-orbit.webm, C/170-lanternroot-a.png,
C/171-lanternroot-b.png, C/179-root-lift-mid.png, C/82-marigold.png

### P4 Physics works: 4

**Strength.** Bodies collide, the waterline changes what is walkable,
and the boat floats and grounds believably. Knock-back and the roll
behave, and the zipline landing and the root lift return you to control.

**Weakness.** The hero snags on counters and step edges, stalls on the
starter hillside, can end up beneath the lookout steps metres below the
pickup, and stalls on the steep faces of the summit route. The camera
clips into fronds, walls and the Marigold hull, the boat sticks on
sandbars, and a melee bot stalled on the Mossback slopes until moved.

**Evidence.** O/playlog.md camp, lookout and summit; O/shots/p-zip.png;
C/43-lookout.png, C/60-lookout-deck.png, C/77-underway.png,
C/82-marigold.png, C/150-zipline-arrival.png

### P5 Stability: 4

**Strength.** Neither hand run logged a page or console error, the world
kept simulating through a dev-server drop, and respawn works ("You wake
up, a little sore. Nothing lost but some pride."). Both boss runs
completed with no hang, and the completed quest persisted through a
reload.

**Weakness.** The shop is a hard break. Menus, the map, the bag and
dialogue don't pause, so you die mid-talk, and a Nana conversation
survived death and respawn and blocked movement until dismissed. The
Lighthouse Rock summit is a soft lock for a walker: neither lane reached
Keeper Fitch, a main-quest NPC, on foot.

**Evidence.** O/playlog.md; O/shots/p-death.png, p-respawn.png,
p-summit.png; C/browser-errors-opening.txt, C/32-respawn-dialog.png,
C/manual-play-log.json

### P6 Frame rate: ?

**Strength.** Headless Chrome on a shared host, both lanes at 60 fps.
Phone portrait: 16.7 ms at p50, p95 and max, 107 to 145 draw calls, 194k
to 252k triangles, 30 textures and a 145 MB heap. Landscape aiming: 301
calls and 377k triangles. Desktop: 268 to 307 calls and 352k to 409k
triangles.

**Weakness.** Nothing ran on a phone, and the zone's NEXT.md says no
person has played it through on a real iPhone. Portrait aim dipped to 54
fps near a resize, and all of it is snapshots from a shared machine.

**Evidence.** O/playlog.md "Perf" (`__dw.stats()`);
C/manual-play-log.json, C/touch-layout.json, C/desktop-input.json;
Z/docs/NEXT.md:13

### P7 Sanity check of done: 6

**Strength.** Two of the three parts were seen in both lanes, and the
third in a boosted form. Death and restart: seen many times, waking at
camp or Port Barnacle with nothing lost. Zone complete: the zone's fair
bot killed Old Hunger (133 s with 16 coconuts in one run; 87 s, no
deaths and seven coconuts left in the other), the 20-second climb out of
the Throne played, "Driftwood Isle: The Tide Crown is whole" and "Keep
exploring" showed, and the done state held after reload. One save went
from level 1 to the finished level-20 finale with no imported save.

**Weakness.** That fresh run was boosted by the zone's own tools: bot
travel, teleports, level boosts, direct strikes, a debug-opened shop and
two forced triggers (`wreck:escaped`, `ship:boarded`). The other lane
used the zone's level-13 and level-19 saves and fired the ending trigger
by hand to capture it. The untouched route to Fitch, onto Captain
Scuttle's ship and out of the Marigold still needs a fresh walk, and
NEXT.md logs no human playthrough.

**Evidence.** O/trial-final.log (`won: true, ending: true`);
O/shots/p-ending-a.png, p-ending-c.png, p-respawn.png;
C/quest-bot-log.json, C/old-hunger-log.json, C/127-finale-latest.png,
C/postgame-lift-log.json; Z/tools/playbot.js:11-75; Z/docs/NEXT.md:13

## W9 timings

Two hand runs, both phone portrait from a fresh save. Opus timed the
game clock from "Wash ashore" (t0 = 57 s). Codex timed from control on
the beach; before 6:29 its game clock sometimes ran during tool work,
which stretches its early gaps, so its rates are if anything
conservative. Both left loot, XP, chat and repeated toasts out of the
notices, as the anchor asks.

| Measure             | Opus run       | Codex run      | Bar          |
|---------------------|----------------|----------------|--------------|
| Notices in 15 min   | 15             | 26             | 22-45        |
| Mean notice gap     | 60 s           | 35 s           | 20-40 s      |
| Longest notice gap  | 160 s          | 80 s           | -            |
| Interactions        | about 1 / 45 s | 17, 1 / 53 s   | 1 / 1-2 min  |
| Set pieces          | 2              | 1 + arrival    | 1 / 5-15 min |
| Level at 15:00      | 7              | 5              | -            |

Opus's notices (game clock):

| Clock | Notice                                  | Kind        |
|------:|-----------------------------------------|-------------|
|  0:00 | Sail-in arrival                         | set piece   |
|  0:07 | Castaway Camp discovered                | place       |
|  0:20 | Nana Koa                                | NPC         |
|  3:00 | Lookout; Mossback seen across the sea   | sighting    |
|  5:50 | Stiltwick from the planks               | sighting    |
|  7:20 | Dusk falls                              | event       |
|  7:44 | Vista point, then night and stars       | reveal      |
|  7:52 | Zipline                                 | place       |
|  8:20 | The Sandpiper (boat gift)               | reveal      |
|  8:30 | Bounty board                            | place       |
| 10:05 | Ghost Tide, Crown Stones, a dolphin     | event       |
| 10:15 | Lighthouse Rock                         | place       |
| 11:50 | Storm and waterspout                    | set piece   |
| 12:00 | Rare golden crab                        | sighting    |
| 14:30 | Keeper Fitch                            | NPC         |

Codex's notices: 0:00 beach, 0:06 camp, 0:55 Scuttlers, 2:00 low tide,
3:15 lightning, 3:54 eastern gull shore, 5:14 boat commission, 5:22
Feeding Frenzy, 5:43 south shore, 6:37 Old Pincer, 6:45 west beach, 6:57
north beach, 7:10 lookout, 7:21 Pip and the board, 7:50 bottle, 8:09
night ghosts, 8:54 lookout deck, 9:08 first launch, 10:13 Stepping
Sands, 10:20 the Marigold, 11:13 Lighthouse Rock, 11:36 Twin Palms,
12:04 Coral Gardens, 12:24 Halo Atoll, 13:43 Stiltwick, 14:17 Stiltwick
Reef. Its one set piece was walking the bared reef into the exposed
Marigold at 10:21; its longest interaction gap was 0:22 to 4:47, fights
and recovery.

## Top 5 strengths

1. **Scale, layers and biomes.** 34 places over the surface, the sea and
   the Dry Deep, bands 1-20, and each region reads at a glance:
   Emberpeak, Mossback, the Maelstrom Keep, Lanternroot, the Shell Dunes
   and the Throne are all distinct (G5, W2).
2. **A pillar with a payoff.** "The sea is held up" carries from the
   title planet through tides that change the route, a root lift past
   the island's underside and the Dry Deep, to a finale that drains and
   floods one room and an ending that climbs out of the sea (W12, U1).
3. **Boss set pieces and a finale that lands.** Dread Admiral Maw and
   three-form Old Hunger each have an arena, a boss bar, telegraphs and
   phase beats; setting the shards is deliberate, and the ending hands
   the world back (W5, P7).
4. **Ways to travel and a live sea.** The Sandpiper, Skimmer, ziplines,
   root lifts, swimming and diving, plus tides, storms with waterspouts,
   a 15-minute day with a starry night, and timed happenings like the
   Ghost Tide (W7, M8, M11, W11).
5. **Quests with character that pay out movement.** Nana's commission
   builds the boat, Pip turns a first kill into a title and a payout,
   and the wreck, the harpoon, the breather and Skimmer each open new
   play; the harpoon swaps cleanly to first person (W3, M6, M9).

## Top 10 gaps (ranked by W and M gain)

1. **The shop never opens from dialogue.** No buying or selling, no
   currency sink, no use for the hub vendors at Nana, Odessa or Wren
   (M3, M4, M5, M6, U10).
2. **Nothing pauses and the hub isn't safe.** Dialogue, the map, the bag
   and menus let you die; a death screen drew over a dialogue and a
   dialogue survived respawn and blocked movement; swarms and packs
   follow you into camp (M7, W1, M3, P5).
3. **The starter path and the lookout climb.** The camp is walled from
   the first quest, the waypoint points through a bank, and the
   lookout's first step is 1.6 m high and needs an aligned, held double
   jump nobody teaches (W1, W9, W10, M8).
4. **No walk route to Keeper Fitch.** Neither lane reached the
   Lighthouse Rock summit on foot, and the zone's own bot and media
   teleport or stop below (W10, W3, P5, P7).
5. **Unfair fights.** Five-foe aggro on Lighthouse Rock, packs at
   Anglers' Hollow, band-level ash hawks that kill in nine seconds, a
   coconut-gated Old Hunger and no off-screen warnings (M7, W4, W5).
6. **A slow opening.** Notices every 35 to 60 seconds against a bar of
   20-40, and the signature (sea, depth) shows only after eight to ten
   minutes (W9, W12, W1).
7. **The first departure.** The new boat grounds on sandbars at low tide
   with no sign of the deep channel or what to do (W7, W10, M8).
8. **No MMO life.** No other adventurers, no chat, no async presence,
   and NPCs with no routines or reactions (M1, A7, U10).
9. **Activities and gates that don't bite.** Elites don't gate and con
   colours don't show; happenings have no visible marker or countdown
   and the early draw repeats the camp swarm; no arena or contract (W4,
   M2, W6, W11).
10. **Camera and HUD clutter.** The camera jams under awnings, into
    fronds and against the hull; HP, level and coins never leave, and
    banners stack mid-screen (G4, P4, U3).

## Fix-first

No P criterion scored 0-2. U2 scored 0: there is no loading screen. The
broken mechanics:

- **The shop:** `shopOpt` (`src/sim/quests/engine.ts:721-724`) puts the
  `shopId` on a follow-up view whose only option is "Done" (kind 'bye'),
  while `src/ui/hud.ts:226` reads `shopId` from the first view, which
  has none, so `onShop` never fires. Broken at Nana, Odessa and Wren.
- **Pausing and death:** the map, the bag, the settings menu and
  dialogue don't pause or shield the player; a death screen stacks over
  an open dialogue, and a Nana dialogue survived respawn and blocked
  movement until dismissed.
- **The Lighthouse Rock summit:** no walk route to Keeper Fitch, a
  main-quest NPC, was found by either lane.
- **The lookout:** its first stair step is 1.6 m above the slope.
- **Desktop aim:** right-click plays a heavy swing
  (`src/game/input.ts:88`) instead of toggling aim with a ranged weapon
  drawn.
- **Assisted-only transitions:** the helper had to force `wreck:escaped`
  and `ship:boarded`; check both with normal inputs, and why entering
  the Marigold before its quest spawns Rustjaw.
- **Keeper Fitch's idle line** is Nana's ("Lighthouse Rock is north of
  here..."), said on Lighthouse Rock.

## Verdict

Driftwood is a big, charming toy-boat zone with a real pillar, the sea
held up over a glowing Dry Deep, with distinct biomes, a sea that
changes your route, two proper boss set pieces and a finale that pays
off; at its best, the first sail into a storm and a ghost tide, it is a
fun zone at the bar and both reviewers would play another built on it.
What stops it is friction, not content: a shop that never opens, menus
and talk that let you die in a hub that isn't safe, a camp walled off
from its first quest, a lookout whose first step is 1.6 m high, a
lighthouse summit neither lane reached on foot, and fights that pile
five foes on you, so the first ten minutes cost too many retries and the
later chain needed bots. It also plays as a single-player adventure
rather than an MMO zone, with no chat, no other adventurers and NPCs who
stand still. Fix the fix-first list and the traversal and most of the W
and M gap closes.

```json
{
 "zone": "Driftwood",
 "side": "cleanroom",
 "sha": "8e44c79f7d6ca7f9954bc94d54827b458733c680",
 "author": "merged",
 "scores": {
  "G1": 7,
  "G2": 6,
  "G3": 7,
  "G4": 5,
  "G5": 8,
  "G6": 7,
  "W1": 5,
  "W2": 8,
  "W3": 7,
  "W4": 7,
  "W5": 7,
  "W6": 6,
  "W7": 7,
  "W8": 6,
  "W9": 5,
  "W10": 3,
  "W11": 6,
  "W12": 8,
  "M1": 4,
  "M2": 6,
  "M3": 5,
  "M4": 4,
  "M5": 4,
  "M6": 5,
  "M7": 5,
  "M8": 6,
  "M9": 6,
  "M10": 7,
  "M11": 7,
  "M12": 6,
  "A1": 6,
  "A2": 6,
  "A3": 7,
  "A4": 7,
  "A5": 7,
  "A6": 6,
  "A7": 4,
  "A8": 7,
  "U1": 8,
  "U2": 0,
  "U3": 4,
  "U4": null,
  "U5": 5,
  "U6": 7,
  "U7": 6,
  "U8": 5,
  "U9": 7,
  "U10": 2,
  "U11": 5,
  "P1": 7,
  "P2": 6,
  "P3": 5,
  "P4": 4,
  "P5": 4,
  "P6": null,
  "P7": 6
 },
 "opus": {
  "G1": 7,
  "G2": 6,
  "G3": 7,
  "G4": 5,
  "G5": 8,
  "G6": 7,
  "W1": 5,
  "W2": 8,
  "W3": 7,
  "W4": 7,
  "W5": 7,
  "W6": 6,
  "W7": 7,
  "W8": 7,
  "W9": 5,
  "W10": 3,
  "W11": 6,
  "W12": 8,
  "M1": 4,
  "M2": 6,
  "M3": 5,
  "M4": 3,
  "M5": 4,
  "M6": 6,
  "M7": 5,
  "M8": 6,
  "M9": 7,
  "M10": null,
  "M11": 7,
  "M12": 6,
  "A1": 7,
  "A2": 6,
  "A3": 6,
  "A4": 7,
  "A5": 6,
  "A6": 6,
  "A7": 4,
  "A8": 6,
  "U1": 8,
  "U2": 1,
  "U3": 4,
  "U4": null,
  "U5": 5,
  "U6": 7,
  "U7": 6,
  "U8": 5,
  "U9": 7,
  "U10": 2,
  "U11": 6,
  "P1": 7,
  "P2": 6,
  "P3": 5,
  "P4": 4,
  "P5": 4,
  "P6": null,
  "P7": 6
 },
 "codex": {
  "G1": 8,
  "G2": 7,
  "G3": 7,
  "G4": 5,
  "G5": 8,
  "G6": 8,
  "W1": 5,
  "W2": 8,
  "W3": 7,
  "W4": 7,
  "W5": 7,
  "W6": 6,
  "W7": 8,
  "W8": 6,
  "W9": 5,
  "W10": 4,
  "W11": 6,
  "W12": 8,
  "M1": 5,
  "M2": 6,
  "M3": 7,
  "M4": 4,
  "M5": 4,
  "M6": 5,
  "M7": 5,
  "M8": 6,
  "M9": 6,
  "M10": 8,
  "M11": 7,
  "M12": 6,
  "A1": 6,
  "A2": 6,
  "A3": 7,
  "A4": 8,
  "A5": 7,
  "A6": 6,
  "A7": 4,
  "A8": 7,
  "U1": 8,
  "U2": 0,
  "U3": 4,
  "U4": null,
  "U5": 6,
  "U6": 7,
  "U7": 6,
  "U8": 6,
  "U9": 7,
  "U10": 2,
  "U11": 5,
  "P1": 7,
  "P2": 6,
  "P3": 5,
  "P4": 4,
  "P5": 5,
  "P6": null,
  "P7": 6
 },
 "notes": {
  "G1": {
   "s": "Its own toon style holds: chunky faceted islands, saturated teal water, a ringed planet in the sky and a spiky-haired hero whose gear shows. The title is a live 3D camp under that planet, with a gold logo and a distant lighthouse, and the Dry Deep (Lanternroot) and the ending's glowing underside of the sea are real wow frames. It never reads as AI-concept slop.",
   "w": "The wow is uneven. Away from the set pieces, big plain faceted cliffs (Lighthouse Rock, the Skull Cove walls, the Mossback slopes) fill the frame with flat grey, brown or green planes, and bright grass and hard-edged shadows can take over the close camera. After dark the Marigold wreck reads as a black mass with barely enough detail to navigate.",
   "e": "O/shots/p-title.png, p-intro-1.png, p-desk-drydeep.png, p-ending-a.png, p-summit-2.png, p-band10-1.png; C/01-title.png, C/05-scuttlers.png, C/82-marigold.png; M/golden/lanternroot.jpg"
  },
  "G2": {
   "s": "Castaway Camp, Port Barnacle and Stiltwick are well dressed: huts, docks, bunting, lanterns, crates and palms, and Stiltwick's planked stairs, rail ropes and tied rowboats give the village a reason to sit where it does. Lanternroot has hanging lanterns, glowing pillars, mineral clusters and mushroom houses, the Mossback ruin has columns and a crystal, and underwater there is coral, kelp and a caustic sea floor.",
   "w": "Between the dressed spots the land is sparse: cliffs, slopes and embankments are broad bare triangles with no rock detail, scatter or texture, and hut walls are plain up close. The open sea between isles is empty. The density is right for the hubs and thin for the 30-odd places in between.",
   "e": "O/shots/p-walk-1.png, p-port.png, p-greatmaw-1.png, p-desk-dive.png, p-skull.png, p-summit-2.png; C/105-stiltwick-boardwalk.png, C/170-lanternroot-a.png, C/43-lookout.png"
  },
  "G3": {
   "s": "The 15-minute day runs through a warm dusk into a blue night with a dense star field, and storms turn the sky slate blue with rain curtains. Sunlit sand, pale foam and long island silhouettes give the waterline depth, and shadows anchor hero and props. In the Dry Deep the luminous caustics overhead work as a real light source with warm pools round the lamps, and the Maelstrom Keep has its own cyan shafts.",
   "w": "Some interiors and cliff faces sit in flat ambient light with no shadow shape, so forms read as cut-outs (the Skull Cove cage frame, the desktop Mossback cliff), and short daylight shadows show noisy edges on some banks. At night the Marigold loses nearly all timber separation while the stars stay at full brightness, and the port rain reads as grey vertical stripes.",
   "e": "O/shots/p-nest-take.png, p-sail-day.png, p-vista-2.png, p-port.png, p-maw-5.png; C/95-atoll-dive.png, C/101-stiltwick-plaza.png, C/82-marigold.png; M/golden/dry-deep-ceiling.jpg"
  },
  "G4": {
   "s": "The planned views are good: the sail-in, the plank vista to Stiltwick, the lighthouse and the stilt village seen across long water approaches, the root-lift shot that layers lift, island roots and bright ceiling, the fixed boss arenas and the ending's climb out of the Throne. Vista points frame real landmarks.",
   "w": "The gameplay camera often ends up badly placed: squeezed under awnings and against walls in camp, inside palm fronds on the zipline, framing a wall in dialogue, the sail filling the top half on boarding, and hull, grass or slope across most of the screen near the Marigold and the lookout. In landscape a hut's arches cut across the hero, and in the Old Pincer fight rocks and a palm split the enemy from its telegraph.",
   "e": "O/shots/p-walk-1.png, p-crabs-2.png, p-talk-3.png, p-zip.png, p-boat-board.png, p-land-explore.png, p-plank.png; C/85-lighthouse-from-sea.png, C/179-root-lift-mid.png, C/82-marigold.png, C/43-lookout.png, C/38-pincer-windup.png"
  },
  "G5": {
   "s": "Every place reads at a glance: the sandy camp, the stilt-village shallows, the lighthouse rock, the exposed wreck reef, red Emberpeak with ash and embers, the jungle ruins of Mossback, the storm-lit glassy Maelstrom Keep, the teal coral sea, the dark Shell Dunes, the blue lantern-lit Dry Deep and the violet Throne. Shape, colour and light all change, and the Dry Deep's roots overhead change the horizon as much as the palette.",
   "w": "The small surface isles (Twin Palms, Hermit's Islet, Turtle Rock) share the same sand ring, banks, green cap and palms, and Skull Cove reads as a generic cliff rather than a skull. At depth, loose blue fog flattens some transitions between neighbouring low areas.",
   "e": "O/shots/p-ember.png, p-greatmaw-2.png, p-maw-3.png, p-desk-drydeep.png, p-desk-dive.png, p-final-8.png; C/79-stepping-sands.png, C/95-atoll-dive.png, C/135-10-12-before.png, C/179-root-lift-mid.png"
  },
  "G6": {
   "s": "The effects are on style and plentiful: a cyan slash arc, whirl and heavy-finisher swooshes, sword trails, damage numbers, crab attack lines, water curtains, caustics and bubbles. Maw throws tidal rings and bubble bursts, Old Hunger glows and floods the arena before a \"Stranded\" eye phase, ash hawks shed embers and a storm throws a waterspout.",
   "w": "Big effects bury the read: in the Maw fight bubbles and rings flood the screen and hide the boss, and in portrait the finale's flood flashes hide the hero and the floor. Close combat stacks damage text, target framing and danger colours on one model. Rain is flat stripes, entry splashes are small, and a vista find has no camera beat, only a toast.",
   "e": "O/shots/p-fight-crab-3.png, p-greatmaw-2.png, p-maw-3.png, p-final-3.png, p-shoot-hawk-1.png, p-port.png, p-vista-1.png; C/38-pincer-windup.png, C/118-old-hunger-first.png, C/165-flood-phase.png, C/133-cutthroat-fight.webm"
  },
  "W1": {
   "s": "The hook is strong. A five-second crash and sail-in lands you 14 m from Castaway Camp, and Nana Koa has witty lines and a first task with a reason (the crabs and her coconuts). The tracker and waypoint point the way, and the first fights take you from level 1 to 3 in about 25 seconds.",
   "w": "The way is not clear on the ground: a cliff walls the camp from the crab meadow (the only way down is an east ramp), and the first marker pulls uphill across steep facets. Jellies and gulls chased the hero back into camp and local lightning hit for 20 HP a strike; dialogue doesn't pause, so both lanes died at the hub in the opening minutes. The shop Nana offers does not open.",
   "e": "O/playlog.md 0:00-5:00; O/shots/p-intro-1.png, p-talk-1.png, p-crabs-1.png, p-respawn.png, p-fight-gull.png; C/02-intro.png, C/03-ashore.png, C/04-nana.png, C/manual-play-log.json"
  },
  "W2": {
   "s": "It is a big zone: 20 surface places, 3 sea places and 11 Dry Deep places, bands from 1-3 up to 20, on two map layers with a boat, a whirlpool descent and an underwater layer. The first places already span a tidal crossing, a wreck you walk into, inhabited harbours and a reef you can dive, and the lower layer has its own settlements, arenas and threats. None of the places visited was filler.",
   "w": "Much of the depth is slow to reach: one 15-minute hand run saw only four places, and the first route-changing reward arrives after the lookout. The straits between islands are long swims or sails with little to do, several small isles look like filler on the map, and both lanes reached the later depth by save, teleport or bot.",
   "e": "Z/src/world/layout.ts:112-150; O/shots/p-desk-map.png, p-skull.png, p-mossback.png, p-ember.png, p-desk-drydeep.png; C/79-stepping-sands.png, C/95-atoll-dive.png, C/100-stiltwick.png, C/136-dunes-fight.webm, C/167-unlocked-chart-deep.png"
  },
  "W3": {
   "s": "The main quest is a long chain with a reason: Nana's commission turns scavenged planks and sailcloth into a real boat, then you light the lighthouse lamp, take Scuttle's chart into the Maelstrom, storm Maelstrom Keep and beat Dread Admiral Maw, talk to Smith Brakka at Emberpeak and \"Crown the Tide\" against Old Hunger, with the harpoon, breather and Skimmer paid out on the way. Side quests have character and payoffs (Pip's missing bucket and the nearby elite, the gull hunt, Fitch), and the bounty board pays titles.",
   "w": "The steps are mostly \"talk to X, go to Y, kill Z\", with little local twist. The plank tour ends in a much harder route-finding task (the climb to Fitch) than its text suggests, and Fitch says Nana's idle line on Lighthouse Rock. Both lanes needed bots for the later chain (one helper forced `wreck:escaped` and `ship:boarded`), so the manual pacing across all 13 quests is unverified.",
   "e": "O/shots/p-board-claimed.png, p-fitch-talk.png, p-maw-3.png, p-final-3.png; O/playlog.md \"Fitch idle line\"; C/47-quest-log.png, C/68-sailcloth.png, C/72-board-sandpiper.png, C/quest-bot-log.json"
  },
  "W4": {
   "s": "Each band has several distinct types: scuttling crabs, hopping jellies, diving gulls and night ghosts early; lost sailors, Bilge Deckhands and Barnacle Bruisers at Lighthouse Rock; skinks and Cutthroats at Mossback and Cutthroat Point; corsairs and tigerfins at Skull Cove; Glowback Crawlers, Bone Hounds and web-throwing Hollow Stalkers below; ash hawks at Emberpeak. There is a rare golden crab and tougher variants, and named elites (Old Pincer, Greatmaw, Cindermaw, Mother of Lures, Gale-Rider) sit in their places; Old Pincer is recognisable on sight.",
   "w": "Elites don't gate: Greatmaw (level 9) died to nine swings from a level-13 hero, nothing stops you walking past one, and regular foes joined the Old Pincer exchange and muddied it. Packs collect on route goals and chase you back to camp, and five foes aggroed at once on the Lighthouse Rock climb.",
   "e": "Z/src/data/roster.ts:81-91; O/shots/p-greatmaw-2.png, p-fight-rock-1.png, p-band13-1.png; C/38-pincer-windup.png, C/130-lighthouse-fight.webm, C/136-dunes-fight.webm, C/142-hollow-fight.webm"
  },
  "W5": {
   "s": "The bosses are real set pieces, both behind story steps. Dread Admiral Maw fights in a walled arena at the bottom of the Maelstrom, with a \"LEVEL 15 · BOSS\" bar, tidal rings and a trident sweep and thrust. Old Hunger starts only when you set the shards, and its tentacles, flood and \"Stranded: strike the eye\" phase turn the Throne into three different spaces before the ending cinematic; Old Pincer's guarded claw makes the beach elite feel different from ordinary crabs.",
   "w": "Both bosses were finished by the zone's fair bots, not by thumb; only Old Hunger's east tentacle was fought by hand. Old Hunger took 16 coconuts in 133 s at bot skill 0.6 in one run, which looks potion-gated, Maw's bubble effects hide its tells, and Old Hunger's first warnings land while the opening presentation fills the frame. Entering the Marigold before its quest still spawned Rustjaw, a fight by accident, and the close wreck camera lost the space to the hull.",
   "e": "O/trial-maw.log (won, 49 s, 0 deaths, 30 telegraphs, min HP 24 %); O/trial-final.log (won, 133 s, 16 potions); O/shots/p-maw-3.png, p-maw-5.png, p-final-3.png, p-final-8.png; C/old-hunger-log.json (won, 87 s, 0 deaths, 7 coconuts left); C/119-old-hunger-opening.webm, C/125-old-hunger-assisted.webm, C/82-marigold.png"
  },
  "W6": {
   "s": "Fights have different purposes: the starter kill quest, the named-elite hunt, Pip's first-kill payouts and a bounty board of 39 creatures with joke titles. Feeding Frenzy ran timed gull waves through camp in play, and the code adds a two-wave Raid (at camp, Stiltwick, the port or Lanternroot) and a three-wave Ghost Tide at night, besides rare variants, elites and bosses to hunt.",
   "w": "As played, the activities are mostly \"find and kill a count\": neither lane found an arena or a contract, and the bounties are passive claims, not jobs you take on. The Frenzy swarm made using the board and dialogue in camp more dangerous, it repeated, and neither of its two runs reached a clean success. The Raid was seen only in code.",
   "e": "O/shots/p-board.png, p-board-claimed.png, p-sail-1.png; C/22-scuttler-fight.png, C/46-pip-dialog.png, C/49-board.png, C/manual-play-log.json; Z/src/sim/quests/content/happenings.ts:31-51"
  },
  "W7": {
   "s": "There is plenty to do without a fight: sailing the Sandpiper, ziplines (the lookout line to Twin Palms), vista points (of 10), shells (of 40), bottles with notes, caches, low-tide dig spots, tide bells, root lifts between the Dry Deep and camp, swimming and diving, and the Skimmer manta as a fast ride. The code adds a Flying-Fish ring race for the boat and a Low-Tide Treasure dig.",
   "w": "The zipline is about three seconds long, a vista is a toast with XP and no camera beat, and several activities are just \"touch it to collect\". No puzzle was found, and neither lane met the race in play. Several traversal rewards sit behind early climbing or quests, and the first launch gave little sign of a way out when the keel hit a bank.",
   "e": "O/shots/p-zip.png, p-vista-1.png, p-plank.png, p-sail-day.png, p-desk-dive.png; C/72-board-sandpiper.png, C/95-atoll-dive.png, C/148-zipline.webm, C/152-skimmer.webm, C/178-root-lift-use.webm; Z/src/sim/quests/content/happenings.ts:55-72"
  },
  "W8": {
   "s": "Climbing the lookout paid a vista and a view of Mossback, the planks led to a shell and a view of Stiltwick, and a bottle off the west route opened a readable note and advanced a collection. Walking the coast found Stepping Sands, the exposed wreck and routes between villages and reefs; the rare golden crab drops extra, low tide opens dig spots, and the journal's Finds tab tracks the collections.",
   "w": "The hints are weak: the map doesn't name undiscovered places, there are no secret markers or rumours, and the minimap can't say whether a find is above, below or on a practical path. Early rewards are modest counts more than stories, and one of the best early detours took several tries because the hillside didn't read as a route.",
   "e": "O/shots/p-lookout-top.png, p-nest.png, p-plank.png, p-talk-1.png; C/53-bottle.png, C/79-stepping-sands.png, C/81-wreck-approach.png, C/manual-play-log.json"
  },
  "W9": {
   "s": "Interactions meet the bar in both hand runs (about one every 45 s in one, 53 s in the other). Once the boat arrives (8 to 9 minutes in) the flow is good: the Sandpiper, the bounty board, the Ghost Tide, the Crown Stones and a dolphin, Stepping Sands and the Marigold, Lighthouse Rock, a storm with a waterspout, and the reefs, often a notice every 10 to 30 seconds.",
   "w": "Notices ran one per 60 s in one run and one per 35 s in the other, past or at the slow end of the 20-40 s bar, with gaps of 80 to 160 s, and both openings stalled on the camp cliff, the lookout and deaths at the hub. There were one or two set pieces in 15 minutes, and pickups and chats cluster a few seconds apart and then go quiet.",
   "e": "W9 table below; O/playlog.md \"W9 notices\"; C/manual-play-log.json, C/108-manual-15min.png"
  },
  "W10": {
   "s": "Camp roads and docks lead somewhere, the exposed sandbar leads straight to the wreck, and Stiltwick's dock and rising planks reach the plaza. The lookout, planks and ziplines are purpose-built routes, the boat makes the sea a road, and the compass, sea landmarks and waypoint help you recover after a swim.",
   "w": "Traversal snags everywhere. The camp is walled from the first quest and the starter waypoint points straight through a bank; the hero catches on the shop counter; the lookout's first step is 1.6 m above the slope, so walkers end up under the deck and need an aligned, held double jump. Neither lane found a walk route to Keeper Fitch on the Lighthouse Rock summit, a main-quest NPC, and the zone's own playbot teleports to the nest and its media stops below the summit. The boat grounds on sandbars at low tide, and a melee bot stalled on the Mossback slopes.",
   "e": "O/playlog.md camp, lookout and summit; O/shots/p-crabs-1.png, p-stairs-side.png, p-summit.png, p-summit-2.png; C/43-lookout.png, C/59-stairs-aligned.png, C/67-lookout-jump.png, C/77-underway.png, C/108-manual-15min.png; Z/tools/playbot.js:49"
  },
  "W11": {
   "s": "Seven happenings in the code each carry a timer and a fail line: Storm Front, Ghost Tide, Raid, Feeding Frenzy, Low-Tide Treasure, the Flying-Fish Race and Whale Song. In play, Feeding Frenzy started without the player and logged its failure exactly 100 game seconds later on two attempts, the Ghost Tide announces itself while you sail, a storm rolls in with rain and a waterspout that throws the Sandpiper, and the tide rises and falls with the map saying \"tide low\".",
   "w": "The timer and the fail branch were easier to read in the log than in play: there is no visible countdown, and the warning shares the HUD with quests and loot. The early draw repeated the same camp swarm instead of pulling you outward, and most happenings arrive as a toast or as weather rather than an event you join, win or lose.",
   "e": "C/manual-play-log.json; Z/src/sim/quests/content/happenings.ts; O/shots/p-sail-1.png, p-sail-2.png, p-port.png; O/playlog.md 10:05 and 11:50; M/zone/storm-at-sea.jpg"
  },
  "W12": {
   "s": "\"The sea is held up\" is a real pillar: the planet hangs overhead, the Dry Deep lies under the sea with waterfalls going up, a root lift carries you past the underside of the island you started on, and the ending climbs from the Throne up through the water column to the sky. Tides change where you can walk, the finale drains, floods and reopens one room, and sailing a little boat between toy isles is the signature, with real charm.",
   "w": "The signature shows late. The first eight to ten minutes are a generic beach, one hill and one reach of shallow water, while the title promises the world under the sea at once. Both lanes reached the strongest payoff with save or bot help.",
   "e": "O/shots/p-title.png, p-sail-day.png, p-desk-drydeep.png, p-ending-a.png, p-ending-c.png; C/01-title.png, C/81-wreck-approach.png, C/165-flood-phase.png, C/178-root-lift-use.webm, C/127-finale-latest.png"
  },
  "M1": {
   "s": "There is life without you: the Ghost Tide, storms, a dolphin, gulls and fish, timed events, and creatures that wander and respawn in about three minutes. Port Barnacle, Stiltwick and Lanternroot have several NPCs, and Nana, Pip and the Stiltwick villagers have distinct voices and local concerns.",
   "w": "There are no other adventurers, no chat and no async sign of other players, and NPCs stand at their posts with a subtle idle sway and no routines. It plays as a single-player adventure, not an MMO zone.",
   "e": "O/shots/p-port.png, p-desk-drydeep.png, p-sail-2.png; C/04-nana.png, C/104-teo.png, C/manual-play-log.json; Z/src/render/actors.ts"
  },
  "M2": {
   "s": "Levelling from kills is quick and clear (level 1 to 3 in 25 seconds, level 7 by about 12 minutes), and kills and XP matter to surviving fights. Nameplates show \"Lv N\", and the map shows the band (\"Lv 4-6\") under each discovered place.",
   "w": "Levels also come from discovery (level 2 before a kill) and quest rewards, and the early pace is too fast. Con colour is weak: nameplate level text looked the same orange or yellow for a foe four levels under (Greatmaw) and one over (an ash hawk), though some targets were colour-coded. Quest givers carry coloured shapes with no clear grey cue for a trivial quest.",
   "e": "O/shots/p-greatmaw-2.png, p-shoot-hawk-1.png, p-desk-map.png; O/playlog.md 2:56; C/manual-play-log.json, C/38-pincer-windup.png, C/166-unlocked-chart-surface.png"
  },
  "M3": {
   "s": "Castaway Camp has a fire, Nana Koa (quest giver and vendor), Pip the bounty clerk, a physical board that records first kills, and a dock. Stiltwick (Granny Wren, Teo) and Port Barnacle (Tully, Odessa) are distinct second settlements with their own merchants, and Lanternroot has Elder Lumen.",
   "w": "The vendors can't be used: \"Let me see your wares\" never opens the shop, at Nana, Odessa or Wren. The camp is also unsafe, since enemies and the Frenzy swarm follow you in and kill you at the board or mid-talk.",
   "e": "O/shots/p-wares.png, p-shop.png, p-board.png; C/46-pip-dialog.png, C/49-board.png, C/101-stiltwick-plaza.png, C/103-stiltwick-shop-line.png; Z/src/sim/quests/engine.ts:721-724, Z/src/ui/hud.ts:221-229"
  },
  "M4": {
   "s": "Quests accept, track (a tracker plus a waypoint with the distance) and turn in cleanly, and the journal updates as they advance. Dialogue choices work, and Pip pays bounties and opens the elite hunt in one conversation.",
   "w": "Buying and selling are broken from play: the shop option shows one line and \"Done\", and selling exists only inside that unreachable panel. There is no chat at all: no HUD surface, and Enter does nothing. Two of the six verbs are dead and one is missing.",
   "e": "Z/src/sim/quests/engine.ts:721-724, Z/src/ui/hud.ts:221-229; O/shots/p-shop.png, p-shop-forced.png; C/35-shop-line.png, C/47-quest-log.png, C/103-stiltwick-shop-line.png, C/163-desktop-right-click.png"
  },
  "M5": {
   "s": "Kills drop materials and sand dollars (932 by level 13, 2,793 by level 19), coconuts heal, and Pip's claim adds money and a title. Weapons (sword, anchor, trident, harpoon, flintlock, blunderbuss) are real upgrades, and the shop logic works when forced open: a coconut bought for 12 sold back for 6.",
   "w": "With the shop unreachable, the currency has no sink in play, so the coin total never changes a decision. Drops are mostly coin and coconuts, and power comes from levels and story gear, not from loot or buying.",
   "e": "O/shots/p-bag.png, p-hero.png, p-desk-explore.png; C/48-bounties.png, C/115-shop-debug-buy.png, C/116-shop-debug-sell.png; Z/src/ui/panels.ts:250-257"
  },
  "M6": {
   "s": "You fight, level fast, unlock weapons, skills, breathing and riding, and go to harder bands across the sea. Scuttler kills lead into a gathering chain whose payoff is the Sandpiper, and both 15-minute hand sessions ended on that payoff: the boat and the open sea.",
   "w": "The loop leans on levels, not gear, with no working shop and little loot. Returns to camp and the lookout bottleneck slow the cadence, and at 15 minutes the next goal was still a climb to Fitch after failed crossings and fights. Out-levelled elites fold (Greatmaw), while a band-level ash-hawk pack killed the hero in nine seconds.",
   "e": "O/playlog.md; O/shots/p-greatmaw-2.png, p-band13-1.png; C/22-scuttler-fight.png, C/70-boat-reward.png, C/108-manual-15min.png, C/quest-bot-log.json"
  },
  "M7": {
   "s": "Telegraphs are clear red ground rectangles and rings, the dodge roll has i-frames, the swing chain ends in a heavy finisher that staggers pirates, and an area skill handles clusters. Old Pincer's guard, a hound rush and Old Hunger's floor changes each ask for a different answer, bosses have phases, and the opening log showed at most two enemies' warnings overlapping.",
   "w": "It is not fair: five foes aggroed at once on Lighthouse Rock, packs pile on at Anglers' Hollow, ash hawks at their own band landed 18 hits in nine seconds, and Old Hunger needed 16 coconuts at bot skill 0.6. Dialogue, the map, the bag and menus don't pause, so both lanes took deaths at the hub. Warnings read poorly when the camera faces a bank or the attacker is to the side, and no off-screen warning was seen.",
   "e": "O/playlog.md deaths 1-5; O/trial-final.log; O/shots/p-fight-rock-1.png, p-death.png; C/manual-play-log.json, C/38-pincer-windup.png, C/130-lighthouse-fight.webm, C/139-hound-fight.webm, C/142-hollow-fight.webm, C/122-old-hunger-hand.webm"
  },
  "M8": {
   "s": "Running (6.5 m/s), sprinting (9.5 m/s), a held double jump with mid-air correction and a dodge feel snappy. Swimming does about 5 m/s and the boat about 12 m/s and can be whistled to you, Skimmer gains speed fast, and ziplines, root lifts and look-down diving all work.",
   "w": "Climbing is snaggy: a direction that looks clear stalls against a slope or a shallow bank (the stairs, the summit, Mossback). The boat grounds at low tide and needed four headings to free, and the camera and keel make it less predictable than its speed suggests. Diving needs you to look steeply down while swimming forward, which isn't taught.",
   "e": "O/shots/p-sail-day.png, p-zip.png, p-desk-dive.png, p-stairs-side.png; Z/src/game/player.ts:756; C/67-lookout-jump.png, C/77-underway.png, C/84-swim-north.png, C/148-zipline.webm, C/152-skimmer.webm"
  },
  "M9": {
   "s": "It meets the camera rule (third person, first person while the bow is drawn)'s swap: drawing the harpoon (F, or the touch button in both phone layouts) goes to first person with a crosshair, a fire button and a barrel swap, and holstering returns to third person. The swap is instant and clean, and aimed fire at ash hawks worked (8 shots, 1 kill).",
   "w": "On desktop, right-click is not an aim toggle: under pointer lock it plays the heavy swing with aim false and the camera blend at zero, because `src/game/input.ts:88` maps button 2 to the heavy attack. The ranged layout adds a second fire button on the left, crowding the thumbs in both phone layouts.",
   "e": "O/shots/p-ranged-fp.png, p-shoot-hawk-1.png; C/156-landscape-aim.png, C/157-portrait-aim.png, C/159-desktop-aim.png, C/desktop-input.json; Z/src/game/input.ts:88"
  },
  "M10": {
   "s": "Scored on coverage, unheard. A procedural music engine has ten states (title, day, night, sail, town, underwater, Dry Deep, combat, boss, and a finale used for Old Hunger and the ending), with combat music that holds and lingers. Eleven ambience layers mix by place (surf, open sea, wind, birds, jungle at Mossback and Emberpeak, night, underwater, deep, storm, forge fire, the Maelstrom), and about 78 named SFX cover footsteps by surface, swings by weapon, hits by material, enemy attacks by kind, water, boat, travel, quests and bosses, placed in 3D.",
   "w": "Music is by state, not by place: Emberpeak, Mossback and Skull Cove share the day theme, and only towns and the Dry Deep get their own. All of it is synthesised, and the mix, the weight and whether warnings read by ear were not heard; the sound itself stays `?` until Jake listens.",
   "e": "Z/src/game/sound.ts:8-46; Z/src/audio/patterns.ts:310-444; Z/src/audio/bindings.ts; Z/src/audio/sfx.ts"
  },
  "M11": {
   "s": "A 15-minute day and night cycle (night adds Lost Sailors), storms, and tides that cover and expose routes, change the map (\"tide low\") and open dig spots, while events run on their own timers. Reasons to return include shells of 40, vistas of 10, bottles, bounty titles, rare variants, tidal finds and, after the end, \"level 20 echoes of every boss\".",
   "w": "No daily or rotating content was seen, and the first event schedule repeated a camp swarm instead of drawing you outward. The post-game echoes were seen only as ending text, and the zone's NEXT.md says they were never looked at.",
   "e": "O/shots/p-nest-take.png, p-port.png, p-desk-map.png, p-ending-c.png; C/53-bottle.png, C/79-stepping-sands.png, C/127-finale-latest.png, C/128-postgame-return.png; Z/docs/NEXT.md:41"
  },
  "M12": {
   "s": "By the time the boat sails into a storm with a ghost tide on the horizon, you want the next isle, and the root lift, the boss arenas and Old Hunger's three-form fight pay the boat-and-depth premise off. Both lanes would play another zone built on this sea.",
   "w": "The friction on the way (the walled camp, unpaused deaths at the hub, the dead shop, the lighthouse climb) would lose many players before the boat, and both lanes would hesitate to replay the opening as it stands.",
   "e": "O/playlog.md; C/67-lookout-jump.png, C/103-stiltwick-shop-line.png, C/125-old-hunger-assisted.webm, C/178-root-lift-use.webm"
  },
  "A1": {
   "s": "Spiky brown hair, a red scarf, a square backpack, boots and gold trim read at chase distance. Weapons show on the back and in the hand (sword, anchor, harpoon), and late crown gear and a glowing blade set the hero apart.",
   "w": "The face is plain from most angles, and the hands and boots are blocky beside the best creatures. The backpack fills most of the torso in the chase view, and gear changes the silhouette little beyond the weapon, so there is little sense of worn progression.",
   "e": "O/shots/p-band7-1.png, p-maw-3.png, p-desk-explore.png; C/05-scuttlers.png, C/160-desktop-hud.png, C/170-lanternroot-a.png"
  },
  "A2": {
   "s": "Starts, stops and turns are quick and readable, the hero leans into a run, and sprinting into a leap has real acceleration and recovery. The jump, double jump, roll, swim strokes and zip pose make each state legible.",
   "w": "Feet don't settle on steep slopes or stairs, which the zone's NEXT.md also notes; on steep banks the capsule stalls abruptly and the feet skid or sit at odd angles. Snags show no stumble or climb, just a stop, and the lookout steps give no cue for the next step.",
   "e": "O/shots/p-stairs-side.png, p-maw-5.png, p-desk-dive.png; C/43-lookout.png, C/67-lookout-jump.png, C/148-zipline.webm"
  },
  "A3": {
   "s": "The sword chain has distinct starts and a sweep with readable reach, ending in a heavy finisher with a whirl, and the anchor and trident read as heavy. In the clips, hit-stop, trails, flashes, numbers and enemy collapse separate contact, kill and miss, and blocks visibly interrupt the impact.",
   "w": "The hit-stop is light and small foes react little, so in a pack the impact reads from the floating numbers before the body. First-person ranged fire has little recoil, and in the finale hero and target vanish into the tentacle and flood effects.",
   "e": "O/shots/p-fight-crab-3.png, p-greatmaw-2.png, p-shoot-hawk-1.png; C/38-pincer-windup.png, C/130-lighthouse-fight.webm, C/133-cutthroat-fight.webm, C/122-old-hunger-hand.webm"
  },
  "A4": {
   "s": "The silhouettes are distinct: scuttlers and the crowned Old Pincer, the toothy vine-walking Greatmaw, knife-wielding pirates, hounds, spider-like Hollow Stalkers, glowing-eyed ash hawks, gulls and jellies, the spectral anchor-bearing Admiral Maw and Old Hunger's vast face and eye. The best hold up with the camera in motion.",
   "w": "The low-level crabs and jellies are simple, surface crabs and Dry Deep crawlers share one family form, and the lighthouse sailors and bruisers are reskinned humanoids. Overlap and glow make the small variants hard to pick out in a group.",
   "e": "O/shots/p-greatmaw-2.png, p-shoot-hawk-1.png, p-maw-5.png, p-final-8.png; M/combat/old-hunger.jpg; C/38-pincer-windup.png, C/133-cutthroat-fight.webm, C/139-hound-fight.webm, C/145-quarry-fight.webm"
  },
  "A5": {
   "s": "Scuttlers move sideways, gulls and hawks dive, pirates step into their cuts, and attacks have wind-ups with ground telegraphs that lead the hit by enough to see. The bosses have readable sweeps and slams, Old Hunger's grounded and airborne tentacles signal different attacks, and the boss bots read 30 and 47 telegraphs.",
   "w": "Idle and move loops on the small foes are stiff, and hit reactions are a flash more than a flinch. An off-camera bird or a hidden hound warns through the overlay more than through its motion, and on steep ground enemy feet come loose from the surface.",
   "e": "O/shots/p-fight-rock-1.png, p-maw-5.png; O/trial-maw.log, O/trial-final.log; C/130-lighthouse-fight.webm, C/139-hound-fight.webm, C/122-old-hunger-hand.webm"
  },
  "A6": {
   "s": "Nana Koa, Pip, Keeper Fitch, Odessa, Granny Wren (glasses and purple) and the Glimmerfolk (Elder Lumen, with glowing eyes that suit the Dry Deep) are each recognisable, built in the hero's faceted style with warm accents.",
   "w": "The human NPCs share the hero's body kit and face and differ mainly by colour and hat, which shows at dialogue distance. The role marker can dominate a small or distant NPC's silhouette.",
   "e": "O/shots/p-talk-4.png, p-fitch.png, p-desk-drydeep.png; C/04-nana.png, C/46-pip-dialog.png, C/101-stiltwick-plaza.png"
  },
  "A7": {
   "s": "NPCs idle with a little sway, turn to face you, and play a talk loop in dialogue that is paced with the words.",
   "w": "There are no routines and no reactions to fights, weather or night. Across repeated visits they stand at their marks, with no movement tied to a kettle, a shop, a schedule or nearby attackers.",
   "e": "O/shots/p-talk-3.png, p-wares.png; C/04-nana.png, C/102-wren.png, C/104-teo.png, C/169-lanternroot-orbit.webm; Z/src/render/actors.ts"
  },
  "A8": {
   "s": "The boat rocks, heels and pitches and its sail fills, Skimmer flaps and banks into turns, the dolphin and gulls move naturally, the zipline carry pose reads in motion, and the Maelstrom spiral and the waterspout animate well.",
   "w": "The hero holds one seated or hanging pose through these rides, and beaches and obstacles stop the boat abruptly. The boat's wake is modest.",
   "e": "O/shots/p-sail-1.png, p-sail-2.png, p-boat-board.png; C/72-board-sandpiper.png, C/77-underway.png, C/148-zipline.webm, C/152-skimmer.webm"
  },
  "U1": {
   "s": "A live 3D camp under the ringed planet, large rounded gold lettering, the tagline \"The sea is held up. Go and see what is under it.\" and one \"Wash ashore\" button, then a five-second sail-in with a Skip button. It sets the tone at once.",
   "w": "The logo hides much of the view in portrait and leans on shadows. The first title offers no Continue or New game (a new game needs `?new` or the settings menu), and the replay menu keeps the same hierarchy when both show.",
   "e": "O/shots/p-title.png, p-intro-1.png; C/01-title.png, C/02-intro.png, C/162-desktop-title.png"
  },
  "U2": {
   "s": "Startup is short on a dev server, and the live title takes over cleanly once the scene is ready.",
   "w": "There is no loading screen: `index.html` paints a plain #0b2a5a fill while the JS loads, with no logo, art or progress.",
   "e": "O/shots/p-loading-0.png; C/161-desktop-load.webm, C/164-loading-frame.png; Z/index.html"
  },
  "U3": {
   "s": "The HUD changes with context: boat mode shows only the sail and coconut buttons, aiming swaps in the crosshair and fire buttons, the boss bar shows only in boss fights, and menus clear several elements. The objective, the nearest talk prompt and the biggest action are easy to find.",
   "w": "HP, the level ring, coins and the quest text never leave. Level Up, Discovered and vista banners stack mid-screen with loot and XP toasts (more than one toast slot), a NEW QUEST banner drew over the menu buttons, and in the Dry Deep a waypoint sat behind the whistle button.",
   "e": "O/shots/p-vista-1.png, p-fight-gull.png, p-band7-1.png, p-desk-explore.png; C/03-ashore.png, C/105-stiltwick-boardwalk.png, C/155-landscape-hud.png, C/156-landscape-aim.png, C/170-lanternroot-a.png"
  },
  "U4": {
   "s": "Measured in emulation only (anchor: `?` for every lane). Portrait 402x874: eight action buttons while exploring (swap, ranged, jump, skill, whistle, coconut, dodge, attack) plus a contextual interact prompt; the attack button is about 85 CSS px at bottom right; the level ring and HP sit top left, and a 95 px minimap with three menu icons top right. Landscape 874x402: the primary is 80 px, 20 % of the height, and stays put when a weapon is drawn or holstered.",
   "w": "Swap measured 42 px in portrait and 40 px in landscape, under 44 pt. The slots move between layouts (HP from top left to bottom centre, the minimap from top right to top left), banners and the waypoint sit in the middle band, a waypoint fell behind a control, and ranged mode adds a left fire button, for 8 to 9 buttons in a fight against a budget of 7. Thumb reach and Safari safe areas are unmeasured.",
   "e": "O/shots/p-band7-1.png, p-shoot-hawk-1.png, p-land-explore.png, p-vista-1.png; C/touch-layout.json, C/155-landscape-hud.png, C/156-landscape-aim.png, C/158-portrait-hud.png, C/170-lanternroot-a.png"
  },
  "U5": {
   "s": "The desktop HUD is clean and keyed: an action bar at bottom centre with captions (LMB, Q, F, R, Tab, X) for attack, skill, draw, potion, gear cycling and whistle; menu icons with B, J and Esc at top left; a square minimap with the quest tracker below it at top right; and a compact player frame above the bar.",
   "w": "It is sparse, not a full GW2-style MMO HUD: no chat dock, no target frame outside bosses, no buffs and no XP bar beyond the ring. Persistent bars and the outlined target prompt carry the phone HUD's weight, and \"Click to play\" sits over the hero until the pointer is grabbed.",
   "e": "O/shots/p-desk-explore.png, p-desk-drydeep.png; M/hud/exploring-d.jpg; C/159-desktop-aim.png, C/160-desktop-hud.png, C/desktop-input.json"
  },
  "U6": {
   "s": "The minimap is round and readable: terrain colours, a north mark, the heading cone, enemy dots, the quest diamond, the place name and a tide gauge in its corner. It helped read the reef channels and pick the right end of the lighthouse swim.",
   "w": "It shows no NPC or vendor icons, and the tide gauge is cryptic until learned. Town and reef names truncate in tight portrait space, and vertical objectives are ambiguous when the marker and the arrow sit on the same patch.",
   "e": "O/shots/p-band7-1.png, p-greatmaw-1.png, p-ember.png; C/24-zone-map.png, C/95-atoll-dive.png, C/158-portrait-hud.png"
  },
  "U7": {
   "s": "Two charted layers (the Isles, and the Dry Deep, which unlocks along the journey), a terrain render with the names and level bands of discovered places, the player arrow, quest and boat markers, a status line (\"Day · tide low · your quest is below the sea\") and a two-step zoom. With a late save you can plan a route from it.",
   "w": "On a fresh save it is a bare render with no names, and undiscovered places stay unlabelled. There is no legend and no visible fog, few pins (no vendors, bounties, finds, landings or climbs), and the zoom follows the player with no free pan. It doesn't pause: one lane lost 39 HP with it open.",
   "e": "O/shots/p-map.png, p-map-zoom.png, p-desk-map.png; C/166-unlocked-chart-surface.png, C/167-unlocked-chart-deep.png, C/168-deep-chart-zoom.png"
  },
  "U8": {
   "s": "The bag shows clean, on-style item icons in a grid split into melee, ranged and charms, and the item detail says what is equipped. The Hero tab lists XP, breath, health, armour, crit chance, weapon skill and title progress, and weapons can be equipped.",
   "w": "There is no paperdoll or hero preview, the Hero tab is a plain list, and gear has no side-by-side comparison. Opening the full-screen bag doesn't pause, so the hero can take damage beneath it.",
   "e": "O/shots/p-bag.png, p-hero.png; C/17-bag.png, C/18-hero.png, C/manual-play-log.json"
  },
  "U9": {
   "s": "The tracker always names the next step and its target (\"Talk to Tully\", \"Storm Maelstrom Keep and beat Dread Admiral Maw\") with a counter and colour-coded status, and a screen-edge waypoint shows the distance. The journal shows the objective in context, the completed quests, and separate Quests, Bounties and Finds tabs.",
   "w": "The goal gives a distance but not the walkable approach, worst on a steep two-level site like the lookout or Lighthouse Rock. The log is mostly empty space with little history, the waypoint stays on mid-screen in fights, and long objective text plus combat and event UI can take over the top of the portrait screen.",
   "e": "O/shots/p-talk-1.png, p-maw-3.png, p-band10-1.png; C/43-lookout.png, C/47-quest-log.png, C/48-bounties.png, C/165-flood-phase.png"
  },
  "U10": {
   "s": "A shop panel exists, with Buy and Sell tabs, prices, item effects, cash and an All action, and its buttons respond fast when it is forced open through the debug handle.",
   "w": "There is no chat (no icon, badge or input), and the vendor tap never opens the shop at any hub, so buying and selling are impossible for a player, not just slow.",
   "e": "O/shots/p-shop.png, p-shop-forced.png; C/35-shop-line.png, C/103-stiltwick-shop-line.png, C/115-shop-debug-buy.png, C/116-shop-debug-sell.png; Z/src/ui/hud.ts:221-229, Z/src/ui/panels.ts:250-257"
  },
  "U11": {
   "s": "The settings menu has \"How to play\" for touch and keyboard, prompts like \"E Talk Elder Lumen\" appear only in range, and render counters and other dev probes stay off the player HUD.",
   "w": "Hints are missing where they are needed: the lookout stairs, a grounded boat, diving (look down while swimming) and the boat whistle aren't taught. \"Discovered\" banners repeat at full size on every arrival, and a persistent \"Click to play\" badge states the input mode, not why a route fails.",
   "e": "O/shots/p-desk-drydeep.png, p-desk-explore.png, p-intro-3.png; C/03-ashore.png, C/16-settings.png, C/59-stairs-aligned.png, C/160-desktop-hud.png"
  },
  "P1": {
   "s": "No stencils, grid floors or stand-in blocks: the world, the hero, weapons, creatures, NPCs, HUD icons and the major structures are finished, authored models in one style, on the beach and in the Dry Deep alike.",
   "w": "The big untextured cliff planes at Lighthouse Rock and Skull Cove and the flattest far walls read close to grey blockout at eye level. The loading fill and the anonymous coloured NPC marker are plain beside the bespoke art.",
   "e": "O/shots/p-summit-2.png, p-band10-1.png; C/01-title.png, C/101-stiltwick-plaza.png, C/164-loading-frame.png, C/170-lanternroot-a.png"
  },
  "P2": {
   "s": "One style holds across the surface, the sea, the Dry Deep and the Throne; the palette, lamps and rounded UI match the world, and the daylight sea-to-village transitions are consistent.",
   "w": "There are half-assed corners: Fitch says Nana's line, the lookout steps start too high, the dialogue camera frames a wall, and a death screen was laid over an open dialogue. Darkness hides a built site at chase height, some stepped edges show seams up close, and the polish drops sharply between a directed framing and a hard bank at the same site.",
   "e": "O/shots/p-talk-3.png, p-respawn.png, p-stairs-side.png, p-fitch-talk.png; C/82-marigold.png, C/95-atoll-dive.png, C/169-lanternroot-orbit.webm"
  },
  "P3": {
   "s": "The hubs, the boss arenas and Lanternroot hold up from all round: a near-full turn there kept lamps, huts, roots and the moving ceiling in every direction, and the root lift's long view still shows middle and far structures.",
   "w": "The reverse angles are sparser. Off-route cliff faces and long flat stretches are bare in foot-level orbit frames, walking under the lookout deck shows unfinished undersides, and a camera inside fronds and awnings shows the backs of meshes. The wreck and the lookout don't hold their composition from all sides.",
   "e": "O/shots/p-lookout-look.png, p-zip.png, p-crabs-2.png; C/169-lanternroot-orbit.webm, C/170-lanternroot-a.png, C/171-lanternroot-b.png, C/179-root-lift-mid.png, C/82-marigold.png"
  },
  "P4": {
   "s": "Bodies collide, the waterline changes what is walkable, and the boat floats and grounds believably. Knock-back and the roll behave, and the zipline landing and the root lift return you to control.",
   "w": "The hero snags on counters and step edges, stalls on the starter hillside, can end up beneath the lookout steps metres below the pickup, and stalls on the steep faces of the summit route. The camera clips into fronds, walls and the Marigold hull, the boat sticks on sandbars, and a melee bot stalled on the Mossback slopes until moved.",
   "e": "O/playlog.md camp, lookout and summit; O/shots/p-zip.png; C/43-lookout.png, C/60-lookout-deck.png, C/77-underway.png, C/82-marigold.png, C/150-zipline-arrival.png"
  },
  "P5": {
   "s": "Neither hand run logged a page or console error, the world kept simulating through a dev-server drop, and respawn works (\"You wake up, a little sore. Nothing lost but some pride.\"). Both boss runs completed with no hang, and the completed quest persisted through a reload.",
   "w": "The shop is a hard break. Menus, the map, the bag and dialogue don't pause, so you die mid-talk, and a Nana conversation survived death and respawn and blocked movement until dismissed. The Lighthouse Rock summit is a soft lock for a walker: neither lane reached Keeper Fitch, a main-quest NPC, on foot.",
   "e": "O/playlog.md; O/shots/p-death.png, p-respawn.png, p-summit.png; C/browser-errors-opening.txt, C/32-respawn-dialog.png, C/manual-play-log.json"
  },
  "P6": {
   "s": "Headless Chrome on a shared host, both lanes at 60 fps. Phone portrait: 16.7 ms at p50, p95 and max, 107 to 145 draw calls, 194k to 252k triangles, 30 textures and a 145 MB heap. Landscape aiming: 301 calls and 377k triangles. Desktop: 268 to 307 calls and 352k to 409k triangles.",
   "w": "Nothing ran on a phone, and the zone's NEXT.md says no person has played it through on a real iPhone. Portrait aim dipped to 54 fps near a resize, and all of it is snapshots from a shared machine.",
   "e": "O/playlog.md \"Perf\" (`__dw.stats()`); C/manual-play-log.json, C/touch-layout.json, C/desktop-input.json; Z/docs/NEXT.md:13"
  },
  "P7": {
   "s": "Two of the three parts were seen in both lanes, and the third in a boosted form. Death and restart: seen many times, waking at camp or Port Barnacle with nothing lost. Zone complete: the zone's fair bot killed Old Hunger (133 s with 16 coconuts in one run; 87 s, no deaths and seven coconuts left in the other), the 20-second climb out of the Throne played, \"Driftwood Isle: The Tide Crown is whole\" and \"Keep exploring\" showed, and the done state held after reload. One save went from level 1 to the finished level-20 finale with no imported save.",
   "w": "That fresh run was boosted by the zone's own tools: bot travel, teleports, level boosts, direct strikes, a debug-opened shop and two forced triggers (`wreck:escaped`, `ship:boarded`). The other lane used the zone's level-13 and level-19 saves and fired the ending trigger by hand to capture it. The untouched route to Fitch, onto Captain Scuttle's ship and out of the Marigold still needs a fresh walk, and NEXT.md logs no human playthrough.",
   "e": "O/trial-final.log (`won: true, ending: true`); O/shots/p-ending-a.png, p-ending-c.png, p-respawn.png; C/quest-bot-log.json, C/old-hunger-log.json, C/127-finale-latest.png, C/postgame-lift-log.json; Z/tools/playbot.js:11-75; Z/docs/NEXT.md:13"
  }
 },
 "verdict": "Driftwood is a big, charming toy-boat zone with a real pillar, the sea held up over a glowing Dry Deep, with distinct biomes, a sea that changes your route, two proper boss set pieces and a finale that pays off; at its best, the first sail into a storm and a ghost tide, it is a fun zone at the bar and both reviewers would play another built on it. What stops it is friction, not content: a shop that never opens, menus and talk that let you die in a hub that isn't safe, a camp walled off from its first quest, a lookout whose first step is 1.6 m high, a lighthouse summit neither lane reached on foot, and fights that pile five foes on you, so the first ten minutes cost too many retries and the later chain needed bots. It also plays as a single-player adventure rather than an MMO zone, with no chat, no other adventurers and NPCs who stand still. Fix the fix-first list and the traversal and most of the W and M gap closes.",
 "top_strengths": [
  "Scale, layers and biomes. 34 places over the surface, the sea and the Dry Deep, bands 1-20, and each region reads at a glance: Emberpeak, Mossback, the Maelstrom Keep, Lanternroot, the Shell Dunes and the Throne are all distinct (G5, W2).",
  "A pillar with a payoff. \"The sea is held up\" carries from the title planet through tides that change the route, a root lift past the island's underside and the Dry Deep, to a finale that drains and floods one room and an ending that climbs out of the sea (W12, U1).",
  "Boss set pieces and a finale that lands. Dread Admiral Maw and three-form Old Hunger each have an arena, a boss bar, telegraphs and phase beats; setting the shards is deliberate, and the ending hands the world back (W5, P7).",
  "Ways to travel and a live sea. The Sandpiper, Skimmer, ziplines, root lifts, swimming and diving, plus tides, storms with waterspouts, a 15-minute day with a starry night, and timed happenings like the Ghost Tide (W7, M8, M11, W11).",
  "Quests with character that pay out movement. Nana's commission builds the boat, Pip turns a first kill into a title and a payout, and the wreck, the harpoon, the breather and Skimmer each open new play; the harpoon swaps cleanly to first person (W3, M6, M9)."
 ],
 "top_gaps": [
  "The shop never opens from dialogue. No buying or selling, no currency sink, no use for the hub vendors at Nana, Odessa or Wren (M3, M4, M5, M6, U10).",
  "Nothing pauses and the hub isn't safe. Dialogue, the map, the bag and menus let you die; a death screen drew over a dialogue and a dialogue survived respawn and blocked movement; swarms and packs follow you into camp (M7, W1, M3, P5).",
  "The starter path and the lookout climb. The camp is walled from the first quest, the waypoint points through a bank, and the lookout's first step is 1.6 m high and needs an aligned, held double jump nobody teaches (W1, W9, W10, M8).",
  "No walk route to Keeper Fitch. Neither lane reached the Lighthouse Rock summit on foot, and the zone's own bot and media teleport or stop below (W10, W3, P5, P7).",
  "Unfair fights. Five-foe aggro on Lighthouse Rock, packs at Anglers' Hollow, band-level ash hawks that kill in nine seconds, a coconut-gated Old Hunger and no off-screen warnings (M7, W4, W5).",
  "A slow opening. Notices every 35 to 60 seconds against a bar of 20-40, and the signature (sea, depth) shows only after eight to ten minutes (W9, W12, W1).",
  "The first departure. The new boat grounds on sandbars at low tide with no sign of the deep channel or what to do (W7, W10, M8).",
  "No MMO life. No other adventurers, no chat, no async presence, and NPCs with no routines or reactions (M1, A7, U10).",
  "Activities and gates that don't bite. Elites don't gate and con colours don't show; happenings have no visible marker or countdown and the early draw repeats the camp swarm; no arena or contract (W4, M2, W6, W11).",
  "Camera and HUD clutter. The camera jams under awnings, into fronds and against the hull; HP, level and coins never leave, and banners stack mid-screen (G4, P4, U3)."
 ],
 "fix_first": [
  "The shop: `shopOpt` (`src/sim/quests/engine.ts:721-724`) puts the `shopId` on a follow-up view whose only option is \"Done\" (kind 'bye'), while `src/ui/hud.ts:226` reads `shopId` from the first view, which has none, so `onShop` never fires. Broken at Nana, Odessa and Wren.",
  "Pausing and death: the map, the bag, the settings menu and dialogue don't pause or shield the player; a death screen stacks over an open dialogue, and a Nana dialogue survived respawn and blocked movement until dismissed.",
  "The Lighthouse Rock summit: no walk route to Keeper Fitch, a main-quest NPC, was found by either lane.",
  "The lookout: its first stair step is 1.6 m above the slope.",
  "Desktop aim: right-click plays a heavy swing (`src/game/input.ts:88`) instead of toggling aim with a ranged weapon drawn.",
  "Assisted-only transitions: the helper had to force `wreck:escaped` and `ship:boarded`; check both with normal inputs, and why entering the Marigold before its quest spawns Rustjaw.",
  "Keeper Fitch's idle line is Nana's (\"Lighthouse Rock is north of here...\"), said on Lighthouse Rock."
 ]
}
```

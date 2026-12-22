# Zone review, round 3: Driftwood

> Written by: Claude (Opus merger lane)

A review of this game as an MMO zone, made 2026-12-22 at commit
`a7e9b13`. Two reviewers played it separately and scored 56 criteria
out of 10 in six groups (G graphics, W zone and content, M a good and
fun MMO, A animation and detail, U UI and HUD, P polish); a third
merged the two. A `?` means nobody had the evidence to score it. Read
"Top ten gaps" and "Fix-first" for what to do next; `BORROW-R3.md`
beside this file is the build brief that follows from it.

**Evidence names.** "Opus:" names are the Opus reviewer's shots and
logs, "Codex:" names the Codex reviewer's captures and logs, and
"Merge:" names the merger's own shots; all three are kept outside this
repo. "Media:" is this repo's `docs/media/`.

## Scores

| Category                   |   Merged | ? | Opus | Codex |
|----------------------------|---------:|--:|-----:|------:|
| G: Graphics                |     8.17 | 0 | 8.17 |  7.67 |
| W: Good zone and content   |     7.83 | 0 | 8.08 |  7.17 |
| M: Good and fun MMO        |     7.67 | 0 | 8.00 |  6.92 |
| A: Well animated, detailed |     7.88 | 0 | 8.00 |  7.50 |
| U: UI and HUD              |     7.30 | 1 | 7.90 |  6.90 |
| P: Polished, no slop       |     6.50 | 1 | 7.50 |  6.00 |
| **Overall**                | **7.56** | 2 | 7.94 |  7.03 |

## Method

- **Agreement.** The drafts never differ by 3 or more, and both leave U4 and
  P6 as `?`. Where they differ by 1 or 2 I kept the score with the stronger
  evidence, or the number between when each draft showed something the other
  missed.
- **What I replayed.** On the fixed 60 Hz clock with real touch input, from
  Codex's and Opus's own saves: the lookout climb, the first waypoint, the
  Lanternroot riser and Port Barnacle. The clock takes the Mac's heavy load
  out of the result. It matters for W10, U9, P4 and P5.
- **Blindness.** The Codex reviewer says a session brief showed an
  older Driftwood total before it played, and that its scores come from its
  own play. I judged each of its rows by the cited captures and logs, not by
  its number. Its low W10 and U9 held up when replayed; its P5 reason (a
  blocked harbour) did not. I saw no earlier total and opened no earlier
  review. While looking for the V3 stills I did list a few recent commit
  titles in the room's repo; they held no scores.
- **The phone crash.** Jake told us today that the game is "kind of crashing
  on my phone", his own iPhone: it refreshes or crashes, and memory is
  suspected. Neither lane could see this from desktop Chrome with a
  phone-sized view. It counts under P5. A fix is being built elsewhere and is
  not credited here.
- **Input in Codex's opening.** Its first 15 minutes used keyboard and mouse
  in a portrait window, so those captures show the desktop hotbar at phone
  width. I did not use them against the phone layout.

## G: Graphics (8.17, 0 `?`)

| Id | Criterion            | Score | Opus | Codex |
|----|----------------------|------:|-----:|------:|
| G1 | Look and feel        |     9 |    9 |     8 |
| G2 | Detail of the zone   |     8 |    8 |     7 |
| G3 | Light and image      |     8 |    8 |     8 |
| G4 | Composition          |     7 |    7 |     7 |
| G5 | Biomes look distinct |     9 |    9 |     8 |
| G6 | Effects              |     8 |    8 |     8 |

**G1 Look and feel: 9**

Strength: One confident ink-and-cel style holds from the storm opening to the
last supper: painted clouds, a huge ringed planet, bold outlines, turquoise
water, orange cliffs and Kit's red neckerchief. It reads like Wind Waker grown
up, not a copy. The Dry Deep, a land under a hanging sea, is a second wow as
strong as the first.

Weakness: The loading art is an older, faceted look the game no longer has.
Long open-water swims fall back to plain blue, distant rock needles repeat,
and dithered cutouts break up clean edges close to foliage.

Evidence: Opus: s-open.jpg, s-33.jpg, s-64.jpg; Codex: 05-shore.png,
07-camp.png; Media: golden/*-p.jpg

**G2 Detail of the zone: 8**

Strength: Port Barnacle has bunting, stalls, cranes and timber houses with lit
windows on every side. The camp's tied poles, crates and starfish give it a
lived-in scale, the Marigold has plank seams and debris, and Lanternroot and
the forge are dressed as fully as the first island.

Weakness: The seabed between landmarks is thin during the dive. Grass on the
starter hill repeats in thick curtains, and some cliff, floor and timber faces
turn into large flat planes when the camera gets close.

Evidence: Opus: s-64.jpg, 333-lantern.jpg, s-60.jpg; Codex: 13-stairs.png,
128-wreck-board.png; Media: golden/port-barnacle-p.jpg

**G3 Light and image: 8**

Strength: Dawn, noon, dusk, night and storm each have their own palette, with
long warm shadows under people and props. Lit windows, the lighthouse beam,
caustics and light shafts through the sea ceiling do real work, so water and
dry floor read as different spaces.

Weakness: In boss fights the image can go very dark or wash to white with
impact flashes. Rain and foreground water at the Throne wash detail out of
faces, and night on the camp beach is flat at a distance.

Evidence: Opus: s-58.jpg, s-65.jpg, s-37.jpg; Codex: 138-north-ridge.png,
171-dive.png, 200-old-hunger-emerges.png

**G4 Composition: 7**

Strength: Views from the road are framed: the Crown Stones, lighthouse and
Emberpeak anchor almost every horizon, and the camp's clothesline, mast and
rails lead the eye. Cutscenes frame faces and hands well, and the ending is
composed shot by shot.

Weakness: The camera fails in the big fights. Inside Old Hunger the portrait
frame is often one flat blue or pink wall; Rustjaw and Scuttle put planks,
sail or the boss at the lens. Foliage, hut edges and awnings also fill
ordinary frames.

Evidence: Opus: s-45.jpg, s-46.jpg, s-37.jpg, s-20.jpg; Codex:
193-scuttle-fight.png, 06-koa-approach.png

**G5 Biomes look distinct: 9**

Strength: Every region reads at a glance above and below the sea: palm camp,
white port, red volcano, mushroom village, bone dunes, blue falls, purple
hollow, pearl palace. Shape, colour and light all change. Both reviewers could
tell places apart without their labels.

Weakness: The small surface islets share one rock and grass kit and the
shallow reefs look alike. Some Palace stone reads as a simpler version of the
Keep's masonry.

Evidence: Opus: s-56.jpg, s-33.jpg, s-34.jpg; Codex: 125-wreck-entry.png,
204-palace-undersea.png, 214-lanternroot-arrival.png; Media: golden/*-p.jpg

**G6 Effects: 8**

Strength: Foam, wakes, caustics, rain, lightning and waterspouts all match the
drawn style. Hits have chunky sparks, rings and big numbers, and foam marks
the tide line. The whirlpool ride is the best effect in the zone.

Weakness: The event beacon is a pale column with a hard vertical edge that
covers up to a third of the screen when you are near it. Ink, trails and hit
flashes pile up on the crowded deck and in the final boss until the first part
of a move is hidden.

Evidence: Opus: s-39.jpg, 034a.jpg, s-45.jpg; Codex: 48-beach-plank.png,
118-stair-foot-night.png, 193-scuttle-fight.png

## W: Good zone and content (7.83, 0 `?`)

| Id  | Criterion             | Score | Opus | Codex |
|-----|-----------------------|------:|-----:|------:|
| W1  | First five minutes    |     8 |    9 |     7 |
| W2  | Zone depth            |     9 |    9 |     8 |
| W3  | Zone quests           |     9 |    9 |     7 |
| W4  | Zone enemies          |     8 |    8 |     7 |
| W5  | Special bosses        |     8 |    8 |     8 |
| W6  | Combat activities     |     7 |    7 |     7 |
| W7  | Non-combat activities |     8 |    8 |     8 |
| W8  | Exploring pays        |     7 |    8 |     7 |
| W9  | Density and flow      |     8 |    8 |     7 |
| W10 | Built well            |     5 |    6 |     4 |
| W11 | Happenings            |     8 |    8 |     8 |
| W12 | Its own pillars       |     9 |    9 |     8 |

**W1 First five minutes: 8**

Strength: It opens in a storm at sea, voiced, and washes you ashore with one
goal: find your sister. By 1:40 the Opus player had talked, fought, levelled
and met an ambush; by 2:30 an event was running. The Codex player turned in
the first quest inside five minutes.

Weakness: The way is not clear. The first waypoint after Nana Koa points
through her own hut: followed literally on the fixed clock, Kit stood at the
counter for 40 s. The Codex player doubled back round a hut and died in the
first fight while still learning the camera. Three planks on a beach is a
plain second quest.

Evidence: Opus: log/play1.txt clock 0-300, s-open.jpg; Codex: opening-play.md
0:00-4:56, 25-crabs.png; Merge: h02.jpg

**W2 Zone depth: 9**

Strength: 37 named places on two layers, for levels 1 to 20, with six story
bosses and optional ones. The seabed is a full second map with its own town,
not a cave. A tide-flat crossing, a dive, a moving pirate deck, a dry Keep and
a flooded palace each have their own way in and out.

Weakness: Several outer islets are one chest and one view, and the dive down
is long and empty. Repeated crossings between giver, boat and target stretch
some small objectives.

Evidence: Opus: 392b.jpg, s-56.jpg, s-33.jpg; Codex: 123-low-tide-wreck.png,
190-scuttle-landscape.png, src/tmp/road/r3/run.log

**W3 Zone quests: 9**

Strength: Thirteen main quests tell one voiced story with a turn, a
confession, a villain with a reason and an ending that lands. Allies you
helped come back in the last fight, and a supper pays off the first scene.
Side quests are short and funny, and the writing is the best of any part here.

Weakness: Many steps are plain errands: planks, nets, three lanterns, and
walks back along the same path. When all is done the log only says to look for
marks, with no pointer to the boss echoes.

Evidence: Opus: s-50.jpg, s-45.jpg, log/run-r3.log, 391b.jpg; Codex:
39-koa-reward.png, 67-plank-prompt.png, src/tmp/road/r3/run.log

**W4 Zone enemies: 8**

Strength: 39 creatures on the bounty list, several per band, with Swift,
Frenzied and Warded variants. Crab pinches, gull dive lines, bombs you can bat
back, golems, sabres and an angler's lure each need a different answer. Both
lanes fought every band, and Old Pincer at level 3 was a true soft gate.

Weakness: Some elites are hollow: Swift Admiral Gull died in about six
seconds. Crabs and gulls repeat across the first shores and pirates across the
middle levels, and a player may see little of the rare variants early.

Evidence: Opus: 392a.jpg, s-34.jpg, s-57.jpg, log/play1.txt; Codex:
later-play.md, 116-old-pincer.png, 208-cutthroat-fight.png

**W5 Special bosses: 8**

Strength: Each boss is a set piece in its own arena: a drained wreck, a
sailing ship, a keep under a whirlpool, the throne itself. Rustjaw uses his
bell, Maw his rings and marines, and Old Hunger has three real phases with
separate tentacles to break. Fight lines make Maw and Scuttle people, not
health bars.

Weakness: The camera spoils the largest moments, and boarding the Gull starts
with a gang-up that is hard to read. Old Hunger's flood phase beat the Opus
player three times running: food is not refilled for a retry, and nothing says
his tentacles are the target.

Evidence: Opus: s-37.jpg, s-39.jpg, s-45.jpg to s-50.jpg; Codex:
later-play.md, 185-rustjaw-hit.png, 203-old-hunger-exchange.png

**W6 Combat activities: 7**

Strength: Raids, the timed Feeding Frenzy, ambushes, lone elites, a lamp to
defend and boss echoes after the story all exist and differ. The Echo of
Captain Scuttle was waiting at Skull Cove as promised, and the bounty board is
a working first-kill loop.

Weakness: There is no arena or wave trial you can choose to enter. The board
only pays for first kills you were making anyway, so it is a trophy list, not
contracts. A raid is cancelled when a boss starts nearby.

Evidence: Opus: 393a.jpg, 394b.jpg, log/play1.txt; Codex: 55-frenzy-clear.png,
157-bounties-claimed.png

**W7 Non-combat activities: 8**

Strength: The Flying-Fish Race, lost once and won once, is a proper little
event. You can cross the bared Stepping Sands on foot, dive, grapple, ride
ziplines and root lifts, and take Skimmer through the sea floor. There are
tide bells, a three-lever riddle and ten vistas.

Weakness: The race has no arrow to the next ring. A vista is only a notice,
with no camera move, and at Kraken's Teeth a rock stood in the view. Race the
Tide has a frozen clock, and little here is a puzzle to solve.

Evidence: Opus: s-58.jpg, s-59.jpg, 398a.jpg, 394b2.jpg; Codex:
123-low-tide-wreck.png, 210-lookout-vista.png, 211-zipline-ride.png

**W8 Exploring pays: 7**

Strength: 24 letters from Marin in bottles, 40 golden shells, 16 caches, 10
vistas and many chests, all counted on one Finds page. The letters are funny
and add to the story, vistas mark nearby finds on the map, and a chest after a
fight at Cutthroat Point felt earned.

Weakness: The story path never crosses them: after the bot's whole story the
page read 0 of 24, 0 of 40, 0 of 10 and 0 of 16. Chests mostly hold coins and
pearls, small glints are easy to miss, and both lanes reached most finds with
a debug move.

Evidence: Opus: 392b.jpg, 393b.jpg, 394a2.jpg; Codex: 170-twin-palms.png,
209-cutthroat-cache.png

**W9 Density and flow: 8**

Strength: Both lanes timed 15 minutes on their own and hit the target: 34 and
30 notices, one per 26 to 30 s, with a set piece at least every 5 minutes. It
ebbs well: sail, land, fight, climb, storm, quiet town.

Weakness: Averages hide lumps. The camp stacks events and banners, the lookout
held the Codex player for minutes, and Old Pincer took the Opus player over
three minutes with losses.

Evidence: W9 table below; Opus: log/play1.txt; Codex: opening-play.md

**W10 Built well: 5**

Strength: Stairs, ropes, lifts, ziplines and boat docks give several ways
everywhere, and swimming is always a way out. The tide opens a readable
walking route to the wreck. No place stopped a player for good: the two bot
stalls are not player traps.

Weakness: The waypoint is the weak system. At the lookout, in quest 2, it
flips between the stair's foot and its top about once a second: walking at it
on the fixed clock went back and forth for over 80 s and never climbed. It
also points through Koa's hut, a Stiltwick hut, the Port Barnacle breakwater
and Maw's wall, and flipped for 75 s at the lighthouse.

Evidence: Opus: s-22.jpg, s-38.jpg, s-41.jpg, 120-*.jpg; Codex:
90-lookout-turn.png, 162-stair-ramp.png; Merge: g01.jpg, h02.jpg,
b02-toboat.jpg, f02-wedge.jpg

**W11 Happenings: 8**

Strength: Seven kinds, each with a timer, a tally and a real fail branch, and
both lanes saw won and lost results. A light column marks them from afar,
other sailors call them in chat, and one ran out by itself while the player
was away.

Weakness: The column looks broken up close. Starting a boss wipes the event,
losing costs only the reward, and the same Feeding Frenzy came back before the
boat quest was done.

Evidence: Opus: s-59.jpg, 392b.jpg, log/play1.txt; Codex: 55-frenzy-clear.png,
130-wreck-deckhand-fail.png

**W12 Its own pillars: 9**

Strength: The sea that leaves, and the land beneath it, is a true signature,
and most systems use it. Low tide changes where you can walk, and falling
through the sea floor into a sky made of water is a moment people will
describe to friends.

Weakness: The tide threatens less than it promises, because its clock stops
during the Rustjaw step. The strongest sea and depth ideas come after a start
whose guidance can stall you.

Evidence: Opus: s-33.jpg, s-50.jpg, log/play1.txt clock 586; Codex:
123-low-tide-wreck.png, 200-old-hunger-emerges.png

## M: Good and fun MMO (7.67, 0 `?`)

| Id  | Criterion                 | Score | Opus | Codex |
|-----|---------------------------|------:|-----:|------:|
| M1  | Feels alive like an MMO   |     7 |    8 |     6 |
| M2  | Levels and bands          |     7 |    8 |     7 |
| M3  | A hub                     |     8 |    8 |     8 |
| M4  | Quest, chat, shop systems |     8 |    8 |     7 |
| M5  | Loot and economy          |     7 |    7 |     7 |
| M6  | Core loop                 |     8 |    8 |     7 |
| M7  | Combat is fun             |     7 |    8 |     6 |
| M8  | Movement and mounts       |     8 |    8 |     7 |
| M9  | Camera controls           |     8 |    9 |     7 |
| M10 | Audio (coverage)          |     8 |    8 |     7 |
| M11 | World systems and return  |     8 |    8 |     7 |
| M12 | Verdict                   |     8 |    8 |     7 |

**M1 Feels alive like an MMO: 7**

Strength: Named adventurers with a level and class sail, fight, chat and react
to what happens near you. Boats and the pirate ship cross the horizon on their
own business, and events start and end without you.

Weakness: It is a small cast of eight, and their chat lines soon repeat. Chat
is six quick replies with no typing. People in the port mostly stand at their
posts, and neither lane caught a convincing daily routine.

Evidence: Opus: 110-chat.jpg, s-35.jpg, s-65.jpg; Codex: 45-chat.png,
130-wreck-deckhand-fail.png

**M2 Levels and bands: 7**

Strength: Bands are clear by place, and the main path keeps pace: the bot
ended at level 19 to 20 with no grind. Bar colours and level numbers show
danger, the log gives each quest a level, and the sword visibly grows at level
5.

Weakness: Both players ran ahead: three levels over by the lamp, and level 6
while still on quest 2, which softens the middle. The colours' meaning is
never explained, and a giver's level is not obvious.

Evidence: Opus: 391b.jpg, log/run-r3.log, s-35.jpg; Codex: 126-wreck-map.png,
166-blade-growth.png

**M3 A hub: 8**

Strength: Four home towns with vendors, fires, quest givers and jokes.
Castaway Camp packs a keeper, a clerk, a painter and a bounty board into a
small loop, and after the ending Marin lives there. Port Barnacle is a real
harbour town.

Weakness: There is one board in the whole zone and it only pays out. Later
hubs give fewer reasons to return, and the camp itself has few once the boat
is built.

Evidence: Opus: 390-after.jpg, 393a.jpg, 340-port.jpg; Codex: 10-koa-talk.png,
154-juno.png, 156-bounties.png

**M4 Quest, chat, shop systems: 8**

Strength: Accept, track, turn in, buy, sell and use all worked in both lanes,
with purse and health changing by the amounts shown. The quest card shows
rewards before you accept, and junk has per-item and sell-all buttons.

Weakness: Buying is one tap per item with no quantity. A sell row does nothing
unless you hit its price, tapping outside the button does not advance talk,
and mouse-to-chat focus is awkward under pointer lock.

Evidence: Opus: 104.jpg to 108-sold.jpg, 341-1.jpg; Codex: 40-shop-buy.png,
44-sold.png, 45-chat.png

**M5 Loot and economy: 7**

Strength: Weapons with different feels, charms, boat fittings and food give
real choices. Early coins matter, food changes a fight, and boss drops grow
your blade.

Weakness: Money loses its point: the end save holds 5,700 sand dollars. Most
drops are junk to sell, and neither lane found a late sink that could use that
purse.

Evidence: Opus: 105-shop.jpg, 322-bag.jpg, s-50.jpg; Codex: 40-shop-buy.png,
157-bounties-claimed.png, 209-cutthroat-cache.png

**M6 Core loop: 8**

Strength: Fight, level, new weapon, harder place works from the first crab.
The Opus player's first 15 minutes or so ended on Rustjaw, a true payoff; the
Codex player had a finished quest, a won event and a grown weapon.

Weakness: Trouble at the lookout can shift that payoff from travel to
incidental kills. Coins drop out of the loop late, and food runs out at the
worst moment.

Evidence: Opus: log/play1.txt clock 0-1076, 125-win.jpg; Codex:
39-koa-reward.png, 166-blade-growth.png

**M7 Combat is fun: 7**

Strength: Combos, a heavy, a whirl, guard breaks, perfect dodges and
finishers, with ground telegraphs and off-screen arrows. Timed play did twice
the damage of mashing against Rustjaw, and at most two foes attack at once on
the default setting.

Weakness: When the camera is inside a boss you cannot see the tell that kills
you. On Scuttle's deck several sources can hit in the same instant, and
auto-facing can turn you to a wall or away from the threat. Rustjaw is long if
you mash, and used-up food means a bare retry.

Evidence: Opus: s-20.jpg, s-37.jpg, s-48.jpg; Codex: later-play.md,
fair-difficulty.json, 192-scuttle-start.png

**M8 Movement and mounts: 8**

Strength: Running, sprint, double jump, glide, climbing, swimming, grapple and
ziplines all chain. The Sandpiper comes to a whistle and is quick, Skimmer
does about 25 m/s, and the whirlpool ride is a joy.

Weakness: The boat needs a wide turn and gives no hint of it. In Port Barnacle
it can float below a kerb or inside the breakwater, so a short step becomes a
detour. In the water the whistle calls Skimmer only, and slopes can steer Kit
off his line.

Evidence: Opus: s-39.jpg, s-59.jpg, 302-*.jpg; Codex: 211-zipline-ride.png,
214-lanternroot-arrival.png; Merge: a07-skimmer.jpg, b03-jump.jpg

**M9 Camera controls: 8**

Strength: Right-click aim is a toggle, checked in both lanes, and drawing goes
to true first person with a fine harpoon model on phone and desktop. Three aim
feels, aim help, turn-to-aim and inverted look are settings.

Weakness: The first desktop right-click only takes the mouse and leaves the
weapon holstered. In melee the view turns sharply by itself when foes are
near, and foes at arm's length fill the first-person view.

Evidence: Opus: s-60.jpg, s-66.jpg, 392d.jpg; Codex: aim-*.jsonl,
194-quick-aim-landscape.png, 197-maw-tell.png

**M10 Audio (coverage): 8**

Strength: 13 recorded music tracks cover day, night, sail, town, deep, trench,
underwater, combat, bosses and finale, and the game was seen switching between
them by place and fight. 505 voice clips cover story and townsfolk, with four
volume sliders and subtitle sizes.

Weakness: Nobody has listened: the sound itself, its mix and its weight are
`?` until Jake does. The score is for coverage only.

Evidence: Opus: src/public/music, src/public/voice, 392d.jpg; Codex:
music-coverage.json, later-play.md

**M11 World systems and return: 8**

Strength: Day and night, storms and a visible tide clock all change what you
see and can reach. After the ending there are boss echoes, 39 bounties,
collections and unmet happenings, and three difficulty levels give a reason to
replay.

Weakness: There is no daily or weekly pull and no shared goal. The log after
the ending does not point at any of what is left.

Evidence: Opus: 392b.jpg, 394b.jpg, 390-after.jpg; Codex:
123-low-tide-wreck.png, 157-bounties-claimed.png, src/tmp/road/r3/023-end.jpg

**M12 Verdict: 8**

Strength: Both reviewers would play the next zone, one mostly to see these
people again, the other to see where the movement goes. The ending is warm and
earned, and Keep exploring is offered straight away.

Weakness: The last boss is where the camera is worst, so the final fight is
the least comfortable part. Both want steadier routes and cameras before a
longer campaign.

Evidence: Opus: s-50.jpg, s-46.jpg; Codex: later-play.md,
203-old-hunger-exchange.png

## A: Well animated, detailed (7.88, 0 `?`)

| Id | Criterion            | Score | Opus | Codex |
|----|----------------------|------:|-----:|------:|
| A1 | Hero model           |     8 |    8 |     8 |
| A2 | Hero motion          |     7 |    8 |     7 |
| A3 | Combat animation     |     8 |    8 |     8 |
| A4 | Enemy models         |     8 |    8 |     8 |
| A5 | Enemy animation      |     8 |    8 |     7 |
| A6 | NPC models           |     9 |    9 |     8 |
| A7 | NPC animation        |     7 |    7 |     7 |
| A8 | Mounts and creatures |     8 |    8 |     7 |

**A1 Hero model: 8**

Strength: Kit has a clear silhouette, big hair, scarf, patched shorts and a
face that acts. The anchor, sword, harpoon gun and charms show on his body,
and the blade visibly grows.

Weakness: The clothes stay the same for the whole story, so gear identity
comes only from the weapon. Hands are simple in close cutscenes.

Evidence: Opus: 322-bag.jpg, s-63.jpg, s-50.jpg; Codex: 42-bag.png,
166-blade-growth.png

**A2 Hero motion: 7**

Strength: Run, sprint, jump, land and stop flow without popping in stepped
frames, with dust at the feet. Swimming, sailing, riding and the zipline have
their own poses.

Weakness: Feet sometimes skate or hang against a cliff going uphill. Turning
on the spot is quick and a little weightless, and small corrections on slopes
can read as a spin.

Evidence: Opus: s-61.jpg, s-63.jpg; Codex: 113-headland.png,
205-palace-fight.png, 211-zipline-ride.png

**A3 Combat animation: 8**

Strength: The anchor swings with real weight: wind-up, sweep, overhead slam
into a crouch. Hit-stop, white flash, knockback and the break-and-finish beat
sell each blow, and the perfect dodge has its own silhouette.

Weakness: Boss reactions to normal hits are small. Flashes, big numbers, rails
and near-side foes can hide the pose and the contact point.

Evidence: Opus: s-63.jpg, s-37.jpg, s-41.jpg; Codex: 185-rustjaw-hit.png,
198-maw-desktop.png

**A4 Enemy models: 8**

Strength: Pirates, golems, stalkers, bone hounds and gulls carrying food are
distinct by outline alone. Rustjaw's bell and shell read at once, and Old
Hunger, with a wreck on his back and a lamp on his brow, is a superb design.

Weakness: Up close, Old Hunger's tentacle bulbs and belly are big plain shapes
and Rustjaw's mouth is uneven. Common pirates share one body, and early crabs
differ mostly by colour.

Evidence: Opus: s-57.jpg, s-34.jpg, s-50.jpg; Codex: 181-rustjaw-intro.png,
203-old-hunger-exchange.png

**A5 Enemy animation: 8**

Strength: Wind-ups read before the ground marker does, and each boss attack
has its own pose: the bell slam, Maw's planted trident, the angler's lure.
Scuttle fights with a swagger. Deaths and stuns are clear.

Weakness: Close to the big bosses the motion is lost off screen, and through
plants or rails only the floor paint is left to read. Small crabs and gulls
have few moves.

Evidence: Opus: s-37.jpg, s-40.jpg, s-57.jpg; Codex: 185-rustjaw-hit.png,
206-palace-angler.png

**A6 NPC models: 9**

Strength: A cast you would know from a shadow: Nana Koa, Pip in the paper hat,
Keeper Fitch, Odessa in the blue coat, Elder Lumen, Marin. Faces are drawn
with real character and hold up in close shots.

Weakness: Background port folk repeat a few bodies and hats. In play a post,
roof or bright effect often stands between the camera and a face.

Evidence: Opus: s-50.jpg, 341-1.jpg, 391a.jpg, 333-lantern.jpg; Codex:
10-koa-talk.png, 154-juno.png

**A7 NPC animation: 7**

Strength: Story talk is acted: Marin holds the crown overhead, hugs, sits and
laughs over supper. People blink, use their hands and turn to you.

Weakness: The open world is mostly idles: over 12 s in the port square the
vendor only shifted weight. Work rounds and lamplighting are in the code, but
neither lane caught one.

Evidence: Opus: s-50.jpg, s-49.jpg, s-65.jpg; Codex: 17-pip.png, 154-juno.png

**A8 Mounts and creatures: 8**

Strength: Skimmer has soft wing beats, glowing spots and a saddle, and banks
as you steer. The Sandpiper leans, trims and throws a wake, and dolphins and
gulls keep the sea busy.

Weakness: Skimmer often hides under the surface line, so you see mostly water.
Ambient land animals are few, and the boat can sit under a quay as if left
there.

Evidence: Opus: 302-*.jpg, s-36.jpg; Codex: 190-scuttle-landscape.png; Merge:
a07-skimmer.jpg, b05-sail1.jpg

## U: UI and HUD (7.30, 1 `?`)

| Id  | Criterion               | Score | Opus | Codex |
|-----|-------------------------|------:|-----:|------:|
| U1  | Title screen            |     9 |    9 |     8 |
| U2  | Loading screen          |     7 |    7 |     7 |
| U3  | HUD                     |     6 |    7 |     6 |
| U4  | HUD on the phone        |     ? |    ? |     ? |
| U5  | HUD on desktop          |     8 |    8 |     7 |
| U6  | Minimap                 |     7 |    8 |     7 |
| U7  | World and zone map      |     8 |    8 |     8 |
| U8  | Character and inventory |     8 |    8 |     7 |
| U9  | Quest HUD and log       |     6 |    8 |     6 |
| U10 | Chat and shop UI        |     7 |    8 |     7 |
| U11 | Hints                   |     7 |    8 |     6 |

**U1 Title screen: 9**

Strength: A living view of the world with the logo, the planet and the sea. On
return it shows your own place, chapter and level. One clear button starts or
continues.

Weakness: Little of weight. The logo and hint take a large share of a portrait
screen, and the return card is a touch small.

Evidence: Opus: 003-title.png, 019.jpg, 300-title.jpg; Codex: 03-intro.png

**U2 Loading screen: 7**

Strength: Eight named steps, changing tips and a stone-skipping toy to play
while you wait. It is a kind idea and it works by touch.

Weakness: The picture behind it is the older faceted art, with different
clouds and planet from the game, and it comes first. The toy, tips and eight
labels compete for the lower half of a portrait screen.

Evidence: Opus: 001-load.png, 002-load.png; Codex: 01-loading.png,
02-title.png

**U3 HUD: 6**

Strength: Context decides: riding, sailing, aiming, fighting and talking each
show their own buttons, and health fades when full. The screen centre stays
clear in a quiet moment.

Weakness: In portrait, things stack at the top left. An echo boss writes its
title over its own health bar, checked in two captures; the purse sits under
the boss name; and quest, event, target, chat and reward lines run at once,
against the rule of one chip and one toast.

Evidence: Opus: 395-palace.jpg, 394b.jpg, 124-*.jpg; Codex:
48-beach-plank.png, 118-stair-foot-night.png

**U4 HUD on the phone: ?**

Strength: Measured in emulation only, at 402x874 and 874x402: the main button
is about 84 px in portrait and 74 px in landscape, others 46 to 60 px, with
six or seven in a fight. Buttons kept their places, and left-handed layout and
text size are settings.

Weakness: Not scored: it needs a real iPhone. Seen in emulation: a hint half
under the jump button, landscape toasts under the stick, subtitles near the
health slot, and the portrait overlaps in U3.

Evidence: Opus: s-66.jpg, s-41.jpg, 200-land.jpg; Codex: 185-rustjaw-hit.png,
192-scuttle-start.png

**U5 HUD on desktop: 8**

Strength: A proper MMO layout: hotbar with key labels and cooldowns, target
frame, XP bar, square map, tracker, party list and chat. Panels open as
windows, not blown-up phone sheets.

Weakness: Text on the map, purse, tracker and utility chips is small at
1440x900. Stacked warnings can cover the middle of a boss fight, and no way to
change hotbar keys was found.

Evidence: Opus: 320-desk.jpg, s-32.jpg, s-34.jpg; Codex: 197-maw-tell.png,
198-maw-desktop.png

**U6 Minimap: 7**

Strength: Drawn like a sea chart, round on phone and square on desktop, with
the tide clock built in. Quest, event, vendor and fire marks are clear, and it
changes for the Dry Deep.

Weakness: Dense dots on a small island or ship are hard to tell apart on a
phone, event rings are hard to pick out while racing, and dark blue on navy is
low in contrast. It does not show that a target is above you.

Evidence: Opus: s-59.jpg, s-66.jpg, s-34.jpg; Codex: 126-wreck-map.png,
162-stair-ramp.png

**U7 World and zone map: 8**

Strength: Three layers (Surface, Sea, Dry Deep), fog with a percent, a legend,
rumoured places and pins. Both players planned real trips from it. Capped at 8
for a single zone.

Weakness: It does not show clearly how to get between the layers or how high a
landing is, and the large search ring can hide the quest pin on a tiny island.

Evidence: Opus: 110-map.jpg, 321-map.jpg; Codex: 57-plank-north-map.png,
122-shoals-map.png

**U8 Character and inventory: 8**

Strength: Your hero turns in 3D beside clear slots, stats and items, with
skills and titles on the next tab. It works both as a phone sheet and as a
desktop window.

Weakness: Many items are only for sale and crowd the grid later on, while the
grid is mostly empty early. The detail card sits far from the item you picked.

Evidence: Opus: 110-bag.jpg, 322-bag.jpg; Codex: 42-bag.png, 43-hero.png

**U9 Quest HUD and log: 6**

Strength: NOW and WHERE lines in the log make the step plain, with a bearing
and a count. The tracker names the kind of leg (walk, swim, sail, lift) and
the metres.

Weakness: The next step is not always clear, which is this row's test. The leg
text flips about once a second at the lookout and lighthouse stairs. At Port
Barnacle it says 21 m by the quay stairs when the boat is 9 m straight ahead,
and on the surface it still says to ride the riser up.

Evidence: Opus: 110-log.jpg, 323-log.jpg, s-22.jpg; Codex:
90-lookout-turn.png, 188-harbour-whistle.png; Merge: g01.jpg, a03-surface.jpg,
c01-spot.jpg

**U10 Chat and shop UI: 7**

Strength: Chat is one icon with a badge on the phone and a small window on
desktop, split into Zone and Ledger. The shop is clear, with prices, owned
counts and sell-all.

Weakness: No buy quantity, and a sell row is dead except for its small price.
No typed chat on desktop, where a player expects it, and the open chat takes
much of a portrait screen.

Evidence: Opus: 105-shop.jpg, 107-sell.jpg, 421-chat.jpg; Codex: 44-sold.png,
45-chat.png

**U11 Hints: 7**

Strength: Hints come once at the moment of use (move, swim, ride, dive,
whistle) in plain words, and death gives one useful tip. A How to play page
sits in the menu, and no dev text was seen.

Weakness: Nothing hints at the key trick of the last boss, and the same roll
tip came after every death to him. Route text and long speech lines compete
with the newest hint.

Evidence: Opus: 377-dead.jpg, 392d.jpg, s-47.jpg; Codex: 06-koa-approach.png,
106-lift-commit.png, 151-stair-lip.png

## P: Polished, no slop (6.50, 1 `?`)

| Id | Criterion              | Score | Opus | Codex |
|----|------------------------|------:|-----:|------:|
| P1 | No placeholder         |     8 |    8 |     7 |
| P2 | No slop                |     7 |    8 |     7 |
| P3 | Every seen m² holds up |     7 |    7 |     6 |
| P4 | Physics                |     6 |    7 |     5 |
| P5 | Stability              |     4 |    7 |     5 |
| P6 | Frame rate             |     ? |    ? |     ? |
| P7 | Sanity check of done   |     7 |    8 |     6 |

**P1 No placeholder: 8**

Strength: Neither lane met a grey box, stand-in or missing model on either
layer. Props, item art and weapons are all modelled, and people met have a
face, voice and name.

Weakness: The loading picture is left over from an older version of the game.
Some cliffs, thick steps, posts and distant roofs are very simple when seen
close or from behind.

Evidence: Opus: s-56.jpg, s-64.jpg, 001-load.png; Codex: 13-stairs.png,
125-wreck-entry.png

**P2 No slop: 7**

Strength: One hand seems to have made everything, from buttons to bosses. The
text is edited, funny and free of filler.

Weakness: Three clear misses sit in plain sight: the old loading art, the
hard-edged beacon, and the echo title over its own bar. Dither fades leave a
stipple that sits apart from the clean style.

Evidence: Opus: 034a.jpg, 395-palace.jpg, 001-load.png; Codex:
48-beach-plank.png, 193-scuttle-fight.png

**P3 Every seen m² holds up: 7**

Strength: A full turn in Port Barnacle has no bad side, and far regions
entered cold were all finished. Backs and undersides seen from the zipline and
the water are real.

Weakness: Close to walls the camera shows bare planes, once a whole screen of
sand. The camp cliff, the ground under the lookout and the long seabed swims
are the weakest.

Evidence: Opus: s-64.jpg, s-56.jpg, 044-1.jpg; Codex: 84-lookout-base.png,
151-stair-lip.png

**P4 Physics: 6**

Strength: Neither lane fell through the world, and the moving pirate ship
carries you solidly through a whole fight. Swimming, grapple, rolls and
landings are stable.

Weakness: The camera passes into wrecks, bodies and awnings, and foes stand
inside the hero at close range. Held toward its marker in the inner harbour,
the boat does not move at all (15 s, fixed clock). Kit wedged behind the camp
hut, and under the hull at low tide he gets no board prompt.

Evidence: Opus: s-37.jpg, s-45.jpg, s-38.jpg; Codex: 113-headland.png,
192-scuttle-start.png; Merge: f02-wedge.jpg, e02-wedge.jpg

**P5 Stability: 4**

Strength: No page errors in either lane on desktop Chrome, no fall through the
world, and deaths and saves recover. An Unstuck button exists. Both bot stalls
are bot faults: with real inputs a player leaves the riser at once and boards
the harbour boat after one hop.

Weakness: On Jake's own iPhone, the device the game is made for, this V3 build
is "kind of crashing on my phone" (22 Dec): it refreshes or crashes, with
memory suspected. That is a device report, not a lane's capture; desktop
Chrome with a phone-sized view cannot show it. The inner harbour at Port
Barnacle also holds a player who trusts the marker, though not for good.

Evidence: Jake's device report, 2026-12-22; Opus: s-38.jpg, log/run-r2.log;
Codex: src/tmp/road/r1/run.log, src/tmp/road/r2/run.log; Merge:
a04-after-push.jpg, a07-skimmer.jpg, b03-jump.jpg, f03-west.jpg

**P6 Frame rate: ?**

Strength: Not scored. The fixed 60 Hz clock gives repeatable play, but says
nothing about speed on a device.

Weakness: No frame rate was measured on a phone. Both lanes ran on a heavily
loaded Mac. Jake reports that this build refreshes or crashes on his iPhone,
memory suspected, so heap and heat need measuring there together with frame
rate.

Evidence: none measured; Jake's device report, 2026-12-22

**P7 Sanity check of done: 7**

Strength: All three parts were seen. Bots cleared all 13 quests from level 1
to the ending without an edited save, death and retry work with boss
checkpoints, and the ending has a proper card with Keep exploring.

Weakness: No single run went from start to end: each lane needed three legs,
and Codex moved the boat once with a debug tool. The stalls behind that were
the bot's, not the game's. Neither player beat the last boss unaided, and no
full run on a phone exists.

Evidence: Opus: log/run-r1.log, log/run-r2.log, log/run-r3.log, s-50.jpg;
Codex: src/tmp/road/r1/run.log, src/tmp/road/r2/run.log,
src/tmp/road/r3/run.log, 26-restart.png, src/tmp/road/r3/023-end.jpg

## W9 timings

Both lanes timed their first 15 minutes on the game clock, tool pauses left
out. Counts are by judgement, so plus or minus three.

| Measure       | Target           | Opus             | Codex               |
|---------------|------------------|------------------|---------------------|
| Notices       | one per 20-40 s  | 34, one per 26 s | 30, one per 30 s    |
| Interactions  | one per 1-2 min  | about 1 a min    | 20, one per 45 s    |
| Set pieces    | one per 5-15 min | 7                | 3, one per 5 min    |
| Longest lull  | short            | 20 s walk        | 2:24, plank to lift |
| Longest fight | -                | 192 s, 3 losses  | not timed           |

Codex's three windows of five minutes held 13, 10 and 7 notices. Opus had
reached Rustjaw by 10:06; Codex was still on quest 2 at 15:00, held up at the
lookout.

## Disagreements

No criterion differed by 3 or more, and none was `?` in only one draft, so
this table is empty by the rule. The rows below differed by 2 and were checked
by replay or by opening the captures, because they carry the most weight.

| Id  | Opus | Codex | Merged | Settled by                                  |
|-----|-----:|------:|-------:|---------------------------------------------|
| W10 |    6 |     4 |      5 | Replay: lookout trap real, harbour passable |
| U9  |    8 |     6 |      6 | Replay: the leg text flips once a second    |
| W1  |    9 |     7 |      8 | Replay: first waypoint runs through a hut   |
| P5  |    7 |     5 |      4 | Jake's phone report; both stalls bot-only   |
| P4  |    7 |     5 |      6 | Replay: boat pinned in the inner harbour    |
| P7  |    8 |     6 |      7 | All parts seen, but never in one run        |
| M7  |    8 |     6 |      7 | Boss sheets: good fights, blind camera      |
| M1  |    8 |     6 |      7 | Both saw a small cast and few routines      |
| M9  |    9 |     7 |      8 | Toggle works; first click only takes mouse  |
| W3  |    9 |     7 |      9 | Opus played the ending and side quests      |
| U11 |    8 |     6 |      7 | Hints are good; route text competes         |

P5 is the one row set below both drafts, on a fact neither could see.

### Port Barnacle: what a real player meets

- **Codex's finding (the boat can't be boarded): a bot stall.** From its own
  quest 9 save the boat floats about 5 m off, below a low kerb. One jump over
  the kerb and Board shows within 2 s; from the exact spot where the bot
  stood, walking straight at the boat shows it in about 1 s. I boarded and
  sailed out to the Gull with no debug move (b03-jump.jpg, b05-sail1.jpg,
  c02-nojump.jpg).
- **What is wrong there:** the tracker says "Walk down to your boat, 21 m" and
  points back up the quay while the boat is about 9 m ahead. Without the jump,
  Kit just walks against the kerb (b02-toboat.jpg, c01-spot.jpg).
- **Opus's finding (the boat wedges): true.** On its quest 10 save the marker
  is behind the breakwater. With the stick held at it, the boat did not move
  in 15 s. Pushed west, she was clear of the harbour in about 3 s
  (f02-wedge.jpg, f03-west.jpg). At low tide a swimmer under the hull gets no
  Board prompt until he comes up (e02-wedge.jpg).
- **Verdict:** a player can lose a minute or two here, but is not stuck.
  Swimming to the Maelstrom also works: the whirlpool takes Kit and puts him
  in the boat (Merge: atwall).

### The Lanternroot riser stall

Only the bot is stuck. Its code lets go of the stick and holds jump for as
long as Kit swims in the column. From its last save I rode the riser and held
jump to the surface; the stick then moved Kit 5 m in the first second, and the
whistle put him on Skimmer at once (a03-surface.jpg, a04-after-push.jpg,
a07-skimmer.jpg). Opus's bot sat for up to 54 s at a time in the Palace riser
the same way. The game's own part is small: on the surface the tracker still
says to ride the riser up.

### The lookout in quest 2

From Codex's after-quest-1 save, walking at whatever waypoint the screen
shows: Kit reached the stair at 13 s, then the text flipped between "Walk to
the foot of the stairs" and "Climb the stairs to the lookout" about once a
second until the test ended at 101 s, and he never climbed (g01.jpg). A player
who looks up can see the stair and take it, as the Opus player did, there and
back in about 40 s. So it is a real fault, not the Mac's load, and not a lock.

## Top five strengths

1. The sea that leaves and the land beneath it. Low tide changes where you can
   walk, and falling through the sea floor into the Dry Deep is a signature
   people will describe to friends.
2. A story with a heart: thirteen voiced quests, funny, with a turn and a
   supper scene that pays off the first minute.
3. One confident ink-and-cel style across two layers, every mood of light and
   many regions you never confuse.
4. Bosses set in their own places (a drained wreck, a moving ship, a keep
   under a whirlpool, a throne), fought with heavies, breaks, perfect dodges
   and true first-person aim.
5. A full, dense MMO zone for one player: a notice every 26 to 30 s, four home
   towns, events that start and fail without you, and ways across by foot,
   boat, manta, cable and lift.

## Top ten gaps, by how much fixing them lifts W and M

1. It crashes or refreshes on Jake's iPhone, memory suspected (his device
   report on the V3 build, 22 Dec, not a lane's capture). On the device the
   game is made for, nothing else counts until it stays up (P5, P6, and every
   W and M row on a phone).
2. The waypoint cannot be trusted (W10, W1, U9). It flips every second at the
   lookout in quest 2 and at the lighthouse, and points through Koa's hut, a
   Stiltwick hut, the harbour wall and Maw's wall.
3. The camera in boss fights (W5, M7, M12, G4, P4). Old Hunger, Rustjaw and
   Scuttle fill or block the lens, worst in portrait, so the last fight is the
   least comfortable.
4. Port Barnacle's harbour (W10, M8, P4). The whistled boat floats below a
   kerb or inside the breakwater, the tracker sends you the long way round,
   and the marker then holds the boat against the wall. Bring the boat outside
   the wall.
5. Old Hunger's flood phase and retries (W5, M7, U11). Say what to hit, and
   give back some food at a checkpoint.
6. No combat activity you choose to enter (W6). Add an arena, or repeatable
   contracts on the bounty board.
7. Levels and coins lose their meaning (M2, M5, M6). Side play puts you three
   levels ahead, and 5,700 sand dollars are left at the end with nothing worth
   buying.
8. The world outside events is still (M1, A7). Port folk stand at their posts
   and chat lines repeat. Show the routines the code already has.
9. Finds sit off the story's path (W8, W7). The whole story passes none of the
   bottles, shells, caches or vistas; vistas have no camera move, the race no
   arrow, and Race the Tide a clock frozen at 0:16.
10. The portrait screen stacks up (U3, P2). Echo titles cover their own health
    bar, the event beacon is a hard-edged column, and quest, event and reward
    lines compete.

## Fix first

Nothing in P scored 0 to 2. These are broken or near-broken:

- The iPhone crash or refresh (P5). Measure memory and frame rate on the
  phone, on the V3 build and on the fix. Source: Jake's device report; no lane
  could see it.
- The lookout waypoint in quest 2 (g01.jpg): hold the stair's foot as the
  target until the player is on the stair, and do the same at the lighthouse
  path.
- The first waypoint of the game, which points through Nana Koa's hut
  (h02.jpg).
- Port Barnacle: float the whistled boat outside the breakwater, point the
  tracker at her, and route the marker round the wall (c01-spot.jpg,
  f02-wedge.jpg). Show the board prompt from under the hull too
  (e02-wedge.jpg).
- The camera inside a boss, Old Hunger first (Opus s-45.jpg, s-46.jpg,
  s-48.jpg), then the Scuttle deck.
- The tide clock stuck at 0:16 in quest 4's boss step, which empties Race the
  Tide (src/game/wreckTide.ts, holdLow; Opus 120-*.jpg).
- The echo boss title drawn over its own health bar in portrait (Opus
  395-palace.jpg, 394b.jpg).
- The hard-edged event beacon (Opus 034a.jpg) and the old faceted loading
  picture (Opus 001-load.png).
- The wedge between the camp hut and the rock (Codex 113-headland.png).

## Verdict

Yes, this is a fun MMO zone at the bar, and in story, style and sense of place
it goes past it. Both reviewers would play another one. The fall through the
sea floor is a real surprise, the jokes land, and the ending is earned. Three
things hold it back, and none of them is content. It crashes or refreshes on
Jake's iPhone, by his own report, and that comes first because the phone is
where it is meant to be played. The waypoint misleads, from the first minutes
on. And the camera loses the hero in the fights that matter most. Nothing in
the story traps a player: the two stalls the bots hit are the bots' own.
Sound, touch feel and frame rate still need Jake and a real phone.

## Launch

The reviewers played a copy of this repo at `a7e9b13` (`git archive`
into a scratch folder, an install there, then `npx vite` on a free
port), at 402x874 portrait with touch and on desktop.


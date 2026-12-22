# Handover: the `road` lane

The second half of the story, quests 6 to 13, played to the supper and the end
card with real keys and mouse. No teleport, no forced tide, no gifts.

    SLOTS=6 tools/slot.sh node tools/bots/road.mjs --name r1 \
      [--save tmp/road/r0/after-mq11_ember.json] [--until mq09_gull]

It leaves in `tmp/road/<name>/`: `run.log` (the bot, and every tracker line,
hint and spoken line), `trace.txt` (where the hero was each 4 s, and what the
tracker said), `ledger.json`, a save after each quest, a frame at each step.

## What was played

Run `w3`: **one unbroken run, fresh save to the end card**, desktop, seed 3,
bot skill 0.6, 33 min 48 s of play, no falls, nothing staged (tree 4c6564e6).
Seed 2 also reached the end card with no falls, in two pieces: `w1` stopped in
quest 9 at the riser fault below, and `w2` went on from the save after quest 8.

| Quest           | Min | Falls | Longest wait s | Level in / plan |
|-----------------|----:|------:|---------------:|----------------:|
| mq01_ashore     | 0.5 |     0 |              0 |           1 / 1 |
| mq02_boat       | 0.4 |     0 |              0 |           3 / 2 |
| mq03_lighthouse | 1.0 |     0 |              0 |           4 / 4 |
| mq04_wreck      | 3.3 |     0 |              7 |           6 / 6 |
| mq05_lamp       | 2.4 |     0 |              4 |           8 / 6 |
| mq06_skimmer    | 2.2 |     0 |              4 |           9 / 8 |
| mq07_below      | 1.1 |     0 |              0 |         10 / 10 |
| mq08_beacons    | 3.3 |     0 |              0 |         11 / 11 |
| mq09_gull       | 6.6 |     0 |             10 |         13 / 12 |
| mq10_maelstrom  | 1.8 |     0 |              4 |         15 / 15 |
| mq11_ember      | 3.8 |     0 |              6 |         16 / 15 |
| mq12_palace     | 2.6 |     0 |              0 |         18 / 18 |
| mq13_crown      | 4.8 |     0 |             23 |         19 / 20 |

The bot reads talk and scenes fast: a person takes longer.

## Bosses

Seconds of the winning try. Every boss fell on the first try in `w1` to `w3`.

| Boss            | Seed 2 | Seed 3 | Coconuts, seed 3 |
|-----------------|-------:|-------:|-----------------:|
| Rustjaw         |     92 |     96 |                4 |
| Captain Scuttle |     53 |     55 |                2 |
| Admiral Maw     |     75 |     77 |                0 |
| Cindermaw       |     40 |     37 |                2 |
| Pearl Warden    |     90 |     73 |                3 |
| Old Hunger      |    107 |    121 |                7 |

With no coconuts at all, at level 19, Old Hunger took seven tries and six tries
(`b10`, `b11`), and the Warden three (`b8`): the bot could not use the shop yet.

## What stopped the road, and the fix

- **The Throne's bowl had no way out on foot** (quest 7 lands you in it). Four
  ramps (`THRONE_RAMPS`), and no route shown through the standing wall of water.
- **Pits in the Dry Deep with no way out.** After 5 s in one a riser breaks
  through beside you (`src/game/wayOut.ts`), and the tracker points at it.
- **Skimmer beached herself** turning in shallow water. She rides on.
- **The story left the tracker** when a favour was taken in the same talk.
- **Out of the Trench by swimming, the tracker sent you back down** 200 m to the
  riser you had passed. It now says to swim up.
- **Over the Gull's side in Scuttle's fight** she sailed off at 6 m/s. She heaves
  to within 130 m, and the tracker says to swim to her side and climb the net.
- **A storm front over the supper** stood four 47 m waterspouts in the camp and
  across the end card. No storm, raid or race runs while the story closes.
- **A riser lets go five metres inside the sea**, and the tracker still said
  "Ride the Fleet Riser up" to somebody hanging there. It says to swim up.
- "To get back up, find a riser" came again with every ten metres walked. It is
  said once in four minutes.

Each has a test. The bot's own faults (it swam in the palace riser, waited on
the surface over the palace, hunted Old Hunger's body behind the wall and could
not work the shop) are fixed in `tools/bots/story.js`.

## The second review

| Item | State                                                             |
|------|-------------------------------------------------------------------|
| 1    | Proved with real input: out of the bowl by a ramp, on to Lumen    |
| 2    | Z dives while riding; the ride bar and the thumb have the button  |
|      | The mark is over open sea at (64, -4)                             |
| 4    | `wreckTide.ts` (3058766a) landed after the review: the sea goes   |
|      | back out by itself. Tested there; I did not play it again         |
| 7    | Second half done, by test only: the bot never fell overboard      |
| 14   | The repeated way-up hint is gone                                  |

## Traps

- Port 5471 was another lane's server: my first runs played that tree. The tool
  now uses 5587 and refuses a port that is taken.
- `road.mjs` builds the working tree as it starts. Edits after that are not in
  the run; two bots at once in one worktree are not safe.

## Open

- **Most bosses fall faster than the two minutes asked for** (Scuttle and
  Cindermaw under one). Not tuned here: no boss is unbeatable.
- **Port Barnacle's jetty.** A swimmer who comes in under it, near (-8, -183),
  cannot climb the bank there, and the tracker says "On towards Harbourmaster
  Odessa". The way up is the jetty's side at (-9, -179), with a jump, 4 m off.
  The bot lost 70 s and about 150 s here. A swim leg should not count as done
  under the deck it leads to (`WayTracker.update`, the 3 m test).
- The boat can sit aground off the Port at low tide, (10, -180): 50 s for the
  bot, which did not back off.
- A fall in the palace puts you back at Port Barnacle, 350 m from the fight.
- Phone layout with touch: not played. Levels study: not done.
- The echo bosses went to the `fight` lane.

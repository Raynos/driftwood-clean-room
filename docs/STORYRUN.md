# The story run (rubric P7)

`tools/storyrun.sh [--layout phone|desktop]` plays a fresh save from the
title screen toward the ending card by real input, and names every place it
sticks. Rubric row P7 is scored only on such a run: no forged save, no
teleports, no flags, one death and a restart.

## How it plays

- The game served is a `git archive HEAD` copy (never the working tree), on
  port 5417 or the next free port, in a headless, muted agent-browser with its
  own profile on disk. Phone is 402x874 touch (`?touch`); desktop 1440x900.
- The run clears the save, taps the title's play button for real, lets the
  sail-in play, then evals `tools/bots/story.js`.
- The player in `story.js` READS `window.__dw` (quest marker, who is hostile,
  the prompt, the route graph of `src/world/ways.ts`) and ACTS only through
  DOM events the game's own input layer listens to:
  - phone: touch PointerEvents - the floating stick on the left, taps on HUD
    buttons, drags on the look pad, taps on dialog options, the bag, the shop
    and the death card;
  - desktop: KeyboardEvents (WASD, Shift, E, Space, C, R, X, B, Esc, digits),
    mouse PointerEvents on the action bar, a real click on the canvas for the
    pointer lock and mouse movement under it.
- It does what a decent player does: follows the tracked quest by the route
  graph (trails, stairs, ziplines, lifts, vents, sea lanes), and off the
  graph walks a path over the ground that keeps to slopes a hero can
  climb; sails and swims, rolls clear of warned blows with probability
  0.6, drinks coconut water when low, rests before a boss, wears a
  stronger weapon from the bag, buys coconuts from a vendor when low.
- The death: with the boat quest in hand it swims out from the camp and
  stays under until the air runs out (unless something killed it first),
  then taps the death card's button; the card is shot.
- Browsers are closed under the run every few minutes by something outside
  it (every lane's agent-browser sessions die together). The shell copies
  the game's own autosave and the player's tally (deaths, rolls, boss
  fights) out of the page every 15 s; when the page is lost it reopens,
  puts that save back where the game keeps it and taps Continue. Nothing is
  written that this run's own play did not write; a loss costs at most the
  30 s between autosaves. Each reopen is logged.
- Output: `docs/look/storyrun/<layout>/run.log` (each main-quest step with
  game time and wall time) and a shot of the title, every turn-in, every
  quest that completes without a turn-in, the first death, and the ending.
  Exit 0 at the ending card, 1 naming the step where it stuck, 2 at the cap.

## Results

Run 5 (fresh saves, 22:09, HEAD 12566b7 and later bot fixes; resumed
from the run's own save after each browser loss and two driver restarts):

- phone: mq01 to mq07 done by real input in 26 min wall (title, sail-in,
  scuttlers, boat, Lighthouse Rock, Rustjaw won first try, low-tide wreck,
  lamp, ghost nets, the dive to the Dry Deep). One death and restart early
  (raid at the camp, "Get back up" tapped). In mq08 (Three Lanterns): the
  Deep floor around the Shell Dunes and Glasswater lanterns (findings 1
  and 9).
- desktop: mq01 to mq06 in 23 min wall, same beats by keyboard and mouse;
  mq07's dive drowned once at Halo Atoll, then on.
- After lane C's fixes (9b897eb): desktop went on through mq08, mq09
  (Scuttle boarded by input and won first try, 25 s, 8 rolls of 17
  warnings) and mq10 (Maw: one death, won the second, 32 s), and is in
  mq11. Trial from a forged save on Emberpeak's landing: vents,
  Cindermaw, the Ember Heart and the forge all by input in under 2 min.
- Where it stands (8 Dec, 07:55, HEAD 6ddf111), neither has reached
  the ending card (logs: docs/look/storyrun/<layout>/run.txt):
  - desktop: mq01-mq11 done by input (Cindermaw beaten after the vent
    re-entry fix); in mq12 "Enter the Trench". Down on the Deep floor at
    (165, -222, 76) there is no way to the Trench at (160, 165): the
    route graph has none and the ground path climbs 82 m (finding 19).
    Deaths so far: 9.
  - phone: mq01-mq07 done, in mq08 with 0 of 3 lanterns (back on its own
    23:46 save after finding 16). It walks out of the Shell Dunes pit to
    the canyon mouth on 13c4599, then is led back in (34-pit-again.jpg).
- Trials from forged saves: mq11 passes end to end; mq12 Pearl Warden
  0 of 8 at L18; mq13 reaches Old Hunger, 0 of 3 at L20 (11, 12).
- Run 4 (20:55) reached mq08 on both layouts and stuck in the Glasswater
  gorge (finding 1); its shots are not kept.

## Findings

Lane C fixed 1 to 9 (9b897eb, 389d6be, cdebc6c). Each place the run
stuck or a player would; owner lanes: C camera, physics, traversal, site
geometry; F2 src/sim/combat, systems.ts, input.ts; U2 src/ui;
L src/game/life; V src/render; A src/render/models.

### 1. Wedged mid-fall in the Dry Deep (C: physics, terrain)

- Step: mq08_beacons (Three Lanterns), on the way to the Glasswater and
  Shell Dunes lanterns.
- What happened: in the narrow crevices of the Deep floor the hero stops
  in mid-air, velocity -40 m/s down, not grounded, not moving. Jump, roll
  and the stick do nothing; the HUD shows no way out. Reloading the page
  frees it (the hero comes back grounded on the same spot). Seen in the
  phone run at -114,-225,-10 (falls) and in a lab at 24,-212,134 and
  22,-212,138 (dunes), twice in a row in the same crevice field.
- Shots: `findings/deep-falls-wedged-phone.jpg`,
  `findings/deep-crevice-wedged.jpg`.
- A real player would be softlocked until they reload. Owner C.

### 2. No boat at the Port Barnacle quay at low tide on phone (U2, F2)

- Step: any boat leg that starts at Port Barnacle, e.g. after dying there
  (lane F2 saw the bot whistle forever there).
- What happened: at low tide the jetty end stands 5.4 m over the water;
  `systems.whistle` wants you within 4 m of the water, so the whistle says
  "The Sandpiper can't reach you here. Find open water." In the water the
  phone HUD hides the whistle button unless you own the manta whistle
  (`hud.ts`, the `av.add('whistle')` line), and once you do, a whistle in
  the water calls Skimmer instead. The phone player's only way is to drop
  off the jetty onto the sand the ebb has bared and whistle there; nothing
  says so. Desktop X works in the water.
- Shot: `findings/port-jetty-low-tide.jpg`.
- Fixed in the bot (whistles only from the water's edge, walks off the
  jetty). Game bug for a real phone player. Owners U2 (button) or F2
  (whistle range on a quay).

### 3. The Twin Palms zipline offers no prompt from the lookout (C)

- Step: any route from the lookout down to the camp.
- What happened: `zip_palms` sits at y 15 on the ground under the
  lookout deck while its cable starts on the deck (21.7); standing on the
  deck there is no prompt. The bot logs `no prompt at the start of zip the
  lookout -> Driftwood Isle` and walks down instead.
- Owner C (traversal content, ways).

### 4. The boat runs aground on straight sea lanes at low tide (C)

- Step: mq05 / mq06 sailing from Lighthouse Rock to Halo Atoll.
- What happened: the sea lanes in `ways.ts` are straight landing to
  landing and cross shoals that dry at low tide; the Sandpiper grounds and
  the player has to wade out and whistle her off. The bot does this; a
  player sailing by the quest marker meets the same shoals.
- Owner C.

### 5. `ways.route()` has no way onto built decks (C)

- `route()` returns no legs when the target is on a built deck over
  walkable ground (the lookout, the lighthouse gallery): it tests the
  ground under the deck. The bot adds the stair climb itself.
- Owner C.

### 6. Desktop swimming down needs the mouse (F2)

- There is no key to dive while swimming on desktop (phone has the down
  button); you look down with the mouse and swim forward. The bot does
  that under pointer lock. Owner F2 (`input.ts`) if a key is wanted.

### 7. The route graph walks through Maelstrom Keep's wall (C)

- Step: mq11_ember, leaving the Keep for Brakka.
- `ways.ts` joins the Keep (140,-145) straight to the Keep Riser's foot
  (110.5,-135.6); the line crosses the curtain wall (r 20.5). The only
  way out is the south-west gate by the quay. The bot goes by the gate and
  round the wall at r 25. Owner C.

### 8. Riser pairs missing in the route graph (C)

- `riser_falls` has an out spot and no foot; `riser_throne` has a foot
  and no out. Nothing can be routed up from Glasswater Falls, which is
  where the gorge of finding 1 is. Owner C.

### 9. Pits on the Dry Deep floor (C)

- Step: mq11_ember, from Brakka's forge toward the Forge Riser.
- Near 153,-211,34 the hero drops into a pit whose walls the height map
  calls climbable (under 50 degrees in 2 m cells) but the body cannot
  climb; a bone hound stands on the rim. Together with finding 1 the Deep
  floor's collision is rougher than `terrain.lowerAt` says. Owner C.

### 13. The V of the Shell Dunes crevice holds a walking hero (C)

- Step: mq08_beacons, to beacon_dunes, phone, after 9b897eb. At
  (22, -212, 137) the crevice floor is a V about 1 m wide; walking
  either way the capsule rides the two walls and goes nowhere. UNSTICK
  never fires: the body moves 0.3 m between touch-downs, over its 0.15 m.
  Stuck 900 s: docs/look/storyrun/phone/31-stuck.jpg.
- A player gets out by jumping along the floor to the south-east mouth
  (58, 100), as the bot now does when it makes no headway.

### 14. The swim way to Emberpeak's landing ends under a bank (C)

- Step: mq11_ember, desktop. `swim:ember_ledge0` comes ashore at
  (136, 1, 27); from there to the landing (150, 5, 22) the bank rises
  2.6 m in 2 m, past the body's 50 degrees. The hero stands in the shallows
  under it; it took the bot 4 min and a death to get up. A walkable way
  up from the water starts at (144, 40) to (147, 45).
- The bot now walks the ground up from where it is held; the way's
  shore point would better sit at about (145, 42).

### 15. Emberpeak's shore walk ends under a turf brow (C, V)

- Step: mq11_ember, desktop, on 89b00ba (after finding 14's fix). The
  route still lands the hero at "Emberpeak" and walks it to the landing
  from (138, 1, 25), a rock shelf in the surf under the cliff's turf
  rim, beside the jetty. The hero cannot climb from there; 900 s stuck:
  docs/look/storyrun/desktop/14-stuck.jpg. A Storm Front hit it for
  about 90 a strike while it stood there (the bot now stops resting when
  its health drops and goes on).

### 11. The Pearl Warden outlasts a fair player at L18 (F2)

- Step: mq12_palace, trial from a forged save at L17-18 (quest level 18),
  wearing the anchor, phone, skill 0.6.
- With the swim-dash dodge on: 0 wins in 2 (lost after 55 s, 25
  warnings, 13 rolls; after 31 s, 13 warnings, 11 rolls). Before the bot
  dodged in the water: 0 in 6. The killing blow is "Charge Through".
  Scuttle (0.6) and Maw went down in 1-3 tries at their levels.
- Owner F2 (balance), or a stronger weapon on the way to the palace.

### 12. Old Hunger outlasts a fair player at L20 (F2)

- Step: mq13_crown, trial from a forged save at "Set the three shards"
  (L20, the anchor, phone, skill 0.6). The shards set, the fight starts.
- 0 wins in 3: lost after 189 s (64 warnings, 36 rolls), 186 s (58, 32)
  and 127 s (36, 25). After each death the hero comes back on the
  Throne's rim and walks back in. The bot buys no better weapon on the
  way (none is given by the story; the anchor is from mq09).
- Owner F2 (balance). mq13's walk to Lumen, the descent to the Throne and
  setting the shards all went by input.

### 17. Rock slabs close the walk from the Shell Dunes to Lanternroot (C)

- Step: mq08_beacons, phone, after beacon_dunes, on 89b00ba. The way
  `walk:lanternroot>dunes` is a straight line; at about (-36, -200, 149)
  the hero walks into a gully between rock slabs that the height map does
  not have, so a path planned on the ground runs into them. The bot backs
  out by the open side and marks them, but every plan leads back:
  docs/look/storyrun/findings/dunes-gully-phone.jpg.
- The way could carry the turns of a walkable path, as sea lanes do.

### 18. Vent 3 lets go short of ledge 3 on desktop (C or bot)

- Step: mq11_ember, desktop, HEAD e29d5d1. vent_3 (180.9, 17.8) runs to
  150 m; the hero rode it to 117 m, then was out of the column 6 m to
  the side and glided down to the sea (ledge 3 is at 133 m). Seen twice.
  The bot now steers back into the column when pushed out below the
  height a glide needs (6ddf111); with that it reached the caldera and
  beat Cindermaw. A player blown out would have to do the same.

### 19. No way from the Deep floor to the Trench (C)

- Step: mq12_palace "Enter the Trench", desktop, HEAD 6ddf111. The hero
  is on the Deep floor at (165, -222, 76) after mq11; the target is at
  (160, 165). `route()` returns nothing; the bot's ground path ends 82 m
  short. Lane C noted the Throne, Quarry and Palace spots have no walk
  across the Deep floor: docs/look/storyrun/desktop/19-mq12-trench.jpg.

### 16. A resume once started a new game (tooling, fixed)

- 00:56: the run's save did not reach the reopened page, so the title's
  button began a new game, and the 15 s copy-out overwrote the run's
  save with it. The phone run went back to its own 23:46 save, read
  from the old browser profile (the one lantern lit since was lost).
  The driver now refuses to press the title's button unless the page
  holds the run's save, and never keeps a save with fewer main quests
  done than the one it has.

### 10. Browsers go blank about once a minute (tooling, not the game)

- Sessions on the machine go to about:blank, sometimes once a minute.
  Not the lead's audio watchdog (one kill all night). Part of it was this
  lane: an agent-browser call into a live session without the run's own
  AGENT_BROWSER_ARGS relaunches that session's browser, blank. Inspecting
  a run must use the same args (the driver's own calls do). The rest is
  other lanes or load (load average 15 to 50).
- The run starts a fresh session and throwaway profile per driver start
  (a reused one came back blank after a few kills), keeps its own daemon
  namespace and puts its own autosave back on each reopen: a loss costs
  at most 30 s of play; each reopen is in the log.

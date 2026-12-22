# Driftwood systems and defects (HEAD b91469c)

Read-only. "Verified" means I read the code or ran the test. Nothing was played, no browser was started, and look and sound were not judged. The 6.68/10 is the blind outside review at dca81c8; STORYRUN figures are the room's own.

Tests I ran at normal timeouts all pass: boss rubric, slots, ways, quest-ways, perf, spawner and rounds (62), then unstuck and snags (47, 1 skipped). The perf and `buildWays` failures did not recur, so both look like machine load. I did not run the full suite.

## 1. The 11 "Fix first" items

| #  | Item             | State                             | Size |
|----|------------------|-----------------------------------|------|
| 1  | Trench route     | Still broken                      | M    |
| 2  | Throne sockets   | Partly fixed, unproven            | S-M  |
| 3  | Lamp and Fitch   | Still broken                      | S    |
| 4  | Tracker          | Partly fixed                      | M    |
| 5  | Late bosses      | Still broken                      | M    |
| 6  | Unfair hits      | Still broken                      | S-M  |
| 7  | Old Pincer       | Still broken                      | S    |
| 8  | Attacker cap     | Works; the crowd is a design gap  | S-M  |
| 9  | Boat groundings  | Partly fixed                      | M    |
| 10 | Steps and slopes | General rule met; joins remain    | M    |
| 11 | Phone-width mouse| Still broken by design            | S-M  |

**1. Trench.** The route graph skips sea places (`src/world/ways.ts:731,747`) and water risers (`:789`), and has no "dive" leg. The marker (`quests/engine.ts:582`) falls to the slot floor near y -240, so the tracker treats a sea dive as a Deep walk and finds no route. The massif walls (`terrain.ts:406-424`) allow no dry way in. `trench:entered` needs a submerged hero (`systems.ts:402`). The playthrough test teleports past all this (`playthrough.test.ts:483`).
Fix: a dive leg (Forge Riser, sail, dive, palace), a surface marker at (160,165) with a buoy, and Brakka saying so. A real Deep-floor tunnel is L, because a height map cannot hold one.

**2. Throne.** ffe62a6 fixed open ring walls being read as solid, which probably caused the stall (my inference); its tests walk to the centre from r 30. Two gaps remain. The prompt is at (0,0), radius 4 (`interactables.ts:72-77`), while the glowing sockets hang about 6.5 m up at z -4.3 on a solid seat back (`sitesDeep.ts:182-197`), so a hero arriving from the north stops outside the radius. And no test walks from rim to prompt.
Fix: prompt radius 7 or a prompt on the dais front, plus an approach test from the riser.

**3. Fitch.** His storm shelter (-119.4,-137.6) (`life/rounds.ts:69-73`) is inside his own hut's footprint (`sitesSurface.ts:118`). `life.ts:167` samples ground from above the 2.4 m roof, so he can be placed on it, beyond the 2.5 m talk height (`systems.ts:545`). Shelters are never checked for blocking, and storm or fight beats "quest giver waiting". Mechanism read, not simulated. The place also has no `mark` (`layout.ts`), so its marker is a bare centre point.
Fix: move the shelter, let quest-waiting win, add a mark, and test every giver in every state.

**4. Tracker.** Legs are named now. Still wrong: re-routing every 3 s, a leg clears only within 3 m, and kill quests point at a single centre (`engine.ts:613-631`). I found no area ring on either map.

**5. Late bosses.** Yes, a headless harness exists: `src/sim/combat/fairbot.ts`, run by `tests/combat-boss-rubric.test.ts:14` for Rustjaw, Scuttle, Maw and the Warden. **Old Hunger is missing.** The harness is too kind: the Warden passes headless, yet the real-input bot was 0 of 8 (STORYRUN). It allows restarts, rolls 5.5 m under water (`fairbot.ts:30`; the game's swim dash is 4.2, `player.ts:40`), and has no 4 s heal cooldown, camera or breath cost. Warden about 13,480 HP; Old Hunger about 17,420, with a charge worth 30% of the hero's health.
Fix the harness first, then tune.

**6. Unfair hits.** Old Hunger has `intro = 0` (`bosses.ts:624`) while `setpieceFx.ts:433-443` holds the camera on the wall for 3.4 s with the hero vulnerable. The Warden engages across 26 m of height (`bosses.ts:530`) but its body stays within 7 m (`:104`), so it shoots heroes it cannot be reached by.
Fix: no attacks during a shot; engage and shoot only inside the reachable band.

**7. Old Pincer.** Lair (-104,112) (`spawner.ts:47`). plank_1 is 13.9 m away and plank_3 14.1 m (`interactables.ts:13-15`); his notice range is 12 m plus 3 m of wander.
Fix: move two planks, add an elite nameplate, and test lair-to-objective distance.

**8. Attackers.** The cap limits swings, not bodies. Three foes may be awake (`slots-logic.ts:30`), and that limit covers only untagged foes (`safe.ts:62`). The stair ambush is tagged, spawns three already angry, then adds the Golden Scuttler (`game/combat/ambush.ts`). That is very likely the review's "more than two". The swing cap also rises to 2 at level 4.
Fix: ambush of two, waiting foes farther out, limits that count tagged foes.

**9. Boat.** A pinned hull frees itself only when backing or steering, and only to water within 6 m (`boat.ts:345-349,432`).
Fix: search 40 m, count any input, dredge main lanes, test the whole coast at low tide.

**10. Steps.** Tests prove a 0.5 m step and a 45° slope need no jump. The snag audit still allows 6 spots on the islands and 9 in the Deep (`tests/snags.test.ts`). These are joins where land and site colliders disagree.

**11. Narrow mouse.** `formFor` returns "desktop" for any mouse, whatever the width (`ui/layout.ts:92`); scale follows height only (`hud.ts:204`); the HUD and panel CSS have no width rules. `tools/hud-check.mjs` never tests it.
Fix: a compact mouse form.

## 2. System state and effort to reach a 9

| System          | State today                                 | Effort |
|-----------------|---------------------------------------------|--------|
| Hit feel        | Hit-stop 50-90 ms, but bodies keep moving   | M      |
| Animation       | Code-posed, 28 moves plus springs           | L      |
| Camera walls    | Strong code, no in-solid counter            | M      |
| Boat            | Good ride, groundings                       | M      |
| Happenings      | One at a time, simple waves and digs        | M      |
| Sailors, NPCs   | Timed routes, 22 NPCs, 170 barks            | M      |
| Loot            | 12 charms, sword grows; few build choices   | M-L    |
| Audio by place  | 11 regions, all synthesised, unheard by me  | M      |
| Tracker, map    | Legs yes, areas no                          | M      |
| Desktop HUD     | Fixed bar form, no narrow form              | M      |
| Settings        | 5 sliders and left-hand mode                | S-M    |
| Onboarding      | 7 one-time tips; one is wrong (section 5)   | S-M    |
| Performance     | 2 tiers, no automatic step-down found       | M      |

Hit-stop is invisible because `game.ts` stops the simulation but keeps feeding real time to hero, enemies and effects. Freezing the two bodies involved is a small change. Settings lack invert-Y, FOV, subtitles, shake, colour, text size and rebinding.

## 3. Structure that slows polish

1. **Three descriptions of the ground** (height map, site colliders, route graph), each patched to suit the others. **Rebuild:** one baked walk mesh from real colliders for routes, NPCs and tests.
2. **Straight-line walks** between graph spots. The walk mesh replaces them.
3. **World stamp** (`world-stamp.ts`): any collider change sends saved players to the quest respawn. Keep the rule, but use the walk mesh to snap to the nearest safe floor.
4. **One camera slot**, `cam.shot`, written by eight files with no owner. **Rebuild** as the shot director (section 4).
5. **Two combat players that disagree.** Share one set of constants.
6. **Place centre doubles as quest marker.** Require an explicit mark.
7. **Absolute coordinates** for sites, spawns and quests. Make them island-relative before growing land.

**Checks that exist:** 813+ unit tests, snags, unstuck, ways, a teleporting playthrough, boss rubric, storyrun (never reached the ending), hud-check (three layouts, rest and fight), draw budget, media QA.
**Missing:** every main marker reachable; givers talkable in storm and fight; lair distances; Old Hunger win rate; hits taken during shots; camera-in-solid frames; whole-coast boat freeing; narrow mouse; input-to-hit latency; perf free of wall-clock time.

## 4. Cutscenes

| Piece          | Can do now              | Missing               |
|----------------|-------------------------|-----------------------|
| Sail-in        | One 8 s shot, portrait  | Shots, faces, key skip|
| `ui/intro.ts`  | framing, Skip, caption  |                       |
| Ending         | 20 s spiral, 4 lines,   | Skip, characters,     |
| `ui/ending.ts` | end card                | portrait, pause       |
| Boss entrance  | Card; frame swings to   | Real shot, pose, skip |
| `game.ts:159`  | the boss, 25% wider     |                       |
| Boss defeat    | 0.26 s stop, slow-mo,   | Shot, last pose       |
| `moments.ts`   | toast                   |                       |
| Set pieces     | Flood sweep, whirlpool, | Skip; finale is unsafe|
| `setpieces.ts` | finale hold             |                       |
| Dialogue       | Portrait-aware shot     | Hero (hidden), reverse|
| `hud.ts:466`   | round obstacles         | angles, gestures      |
| Faces          | idle, talk, smile,      | sad, angry, afraid;   |
| `humanoid.ts`  | surprise, blink (`:72`) | lip timing            |
| Pausing        | Panels, notes, talk     | Cinematics            |
| Trailer camera | Moves, glides, capture  | Dev only, not in game |
| `tools/media`  | at a fixed rate         |                       |

`cam.shot` blends in over 0.8 s and out over 0.6 s (`camera.ts:433-442`), with no hard cut. I found no timeline, letterbox or subtitle track. Reusable: `player.setScripted` (safe hero), `combat.peace`, the sail-in's idempotent finish, and the trailer's move helpers.

**Build one director (L):** shot list with cuts, actor marks, poses, faces, subtitles, letterbox, portrait framing per shot, world and tide hold, hold-to-skip, and one guaranteed clean-up.

**Ten beats, with triggers that exist:**

| Quest | Beat                       | Trigger                  |
|-------|----------------------------|--------------------------|
| mq01  | Washed ashore, meets Nana  | end of sail-in           |
| mq02  | Sandpiper launched         | flag `boat_ready`        |
| mq04  | Sea drains, Rustjaw wakes  | `tide:low`, `boss:intro` |
| mq05  | The beam points            | `lighthouse:lit`         |
| mq06  | Skimmer goes free          | `skimmer:freed`          |
| mq07  | First sight of the Deep    | `deep:arrived`           |
| mq08  | Third lantern, sea lifts   | flag `beacons_lit`       |
| mq10  | Maw at the whirlpool floor | `maelstrom:descended`    |
| mq12  | The drowned court          | `trench:entered`         |
| mq13  | Crown set, wall breaks     | `crown:set`, `ending`    |

## 5. First-person, swimming, combat

**First-person** exists only as gun aim: right mouse or F toggles it (`actions.ts:434`).
- 0.26 s blend; FOV 68 wide, 84 portrait. Mouse 0.0023 rad per count, times 0.8 in aim, no smoothing. Touch has a speed curve (`input.ts:147`).
- Assist snaps shots within about 1.6° (mouse) or 4.4° (touch). Touch and pad also get a pull inside 10° (`actions.ts:449-461`).

What makes it poor:
- Shots before 60% raised are dropped, not queued (`:327`), so about 0.16 s of clicks vanish.
- The view swings on entry: the third-person frame is tilted separately from the pitch used in first person, and the shoulder offset is not corrected.
- Recoil never returns; it only adds pitch (`camera.ts:285-286`), about 3° per flintlock shot.
- The pull ignores walls (`bestTarget`, `combat/index.ts:901`) and works while the thumb moves away.
- The gun has no hands; there is no zoom, FOV or invert setting.
- On touch, the swim layout has no gun button and the aim layout no dive button (`layout.ts:70-71`).

**Swimming** (`player.ts:886-1030`) has two states, surface and under. Speeds 4.2/6 and 5/7.5 m/s; acceleration 16 and drag 9 m/s² (land: 60 and 50). Reversing takes about 0.6 s and stopping about 0.55 s. Jump rises or hops out (12.5 m/s, about 2.8 m high). Breath refills in 1.6 s; the Breather removes the limit.

Weak points:
- **The tip and help say C dives, but C is dash. Z dives** (`input.ts:9-10`, `game.ts:287`, `tips.ts:49`).
- Forward follows camera pitch, and auto-follow eases that pitch to -0.16 (`camera.ts:294`), so resting hands sink at about 0.8 m/s.
- Near the surface it snaps to floating, so skimming just under is hard.
- No banking, lens or boom change of its own, and no climb-out move.

**Combat pace.** Rolls cancel any swing. Inputs queue for 0.32 s.

| Move         | Wind-up | Active | Recover | Next hit from |
|--------------|--------:|-------:|--------:|--------------:|
| Sword 1, 2   |    0.08 |   0.10 |    0.30 |        0.27 s |
| Sword 3      |    0.14 |   0.12 |    0.42 |        0.39 s |
| Anchor sweep |    0.24 |   0.14 |    0.44 |        0.51 s |
| Trident 1, 2 |    0.07 |   0.09 |    0.22 |        0.23 s |

Roll: 5.5 m, 0.42 s, safe for 0.30 s, cooldown 0.70 s, but queued only 0.15 s. The sword is already quick on paper. The lag comes from elsewhere:
- feet locked 0.26 s per light swing;
- walking away allowed only after about 0.35 s;
- an attack pressed early in a roll expires before the roll ends;
- with no stick input, swings face the body, not the camera (`actions.ts:199`);
- target snap ignores walls;
- T and middle mouse are bound to "lock", which nothing uses;
- invisible hit-stop, and one attacker at a time.

## 6. Quest flow

34 steps: 12 go-to or wait, 8 kill, 7 use, 5 talk, 2 collect. Flat stretches: mq02 (gather), mq03 (sail, talk, kill five), mq06 (reach, cut four), mq08 (light three; no required fight).

| Quest | High point from existing pieces                 |
|-------|-------------------------------------------------|
| mq01  | Ambush at the stair, before the turn-in         |
| mq02  | The gull defends her nest; launch scene         |
| mq03  | `pirate_raid` attacks Fitch's door              |
| mq04  | Already strong: flood escape                    |
| mq05  | Beam reveal, then `ghost_tide` on the beach     |
| mq06  | Each net cut wakes eels; ride out on Skimmer    |
| mq07  | Fall through the sea's floor                    |
| mq08  | Each lantern draws a wave and relights a region |
| mq09  | Broadsides first, then boarding                 |
| mq10  | Already strong: whirlpool ride                  |
| mq11  | Vent climb, then the caldera erupts             |
| mq12  | Pressure dive with lamps going out              |
| mq13  | The wall breaks; allies hold the rim            |

## 7. Voice

| Group                         | Lines | Words |
|-------------------------------|------:|------:|
| Main quests                   |    76 | 1,195 |
| Side quests (21)              |   131 | 1,844 |
| NPC idle, night and shop      |    62 | 1,040 |
| Sailor barks                  |   170 | 2,116 |
| Chat replies, jokes (approx.) |    52 |   361 |

About 6,560 words: roughly 44 minutes at 150 words a minute, 8 for the main story. Counted by script; intro, ending and signs excluded. Quest lines are bare strings with no ids, some chat has slots such as `{foe}`, and I found no audio-file loading: all sound is synthesised. Needed: line ids, a streamed voice bus with music ducking, and subtitles. New cutscene and quest lines come on top, so record after the rewrite.

## 8. Bigger islands

Play is limited to ±250 m (`HALF`, `layout.ts:5`); terrain is baked to ±280 at 2 m, 281 points a side. `mapLogic.ts:6` holds its own copy of 250. Changing `r` alone is not enough: each island is a hand-written function with fixed offsets (`terrain.ts:77` onward).

| Island     |  r | Dry land | Sea gap | Room to grow              |
|------------|---:|---------:|--------:|---------------------------|
| Driftwood  | 38 | 3,160 m² |   chain | North and north-east      |
| Lighthouse | 26 | 1,740 m² |    32 m | West and north            |
| Shoals     | 30 |    20 m² |    32 m | Best new land, mid-map    |
| Hermit's   | 15 |   470 m² |   105 m | Inward; 27 m to edge      |
| Stormwatch | 13 |   300 m² |    91 m | Inward; 25 m to edge      |
| Port       | 48 | 5,110 m² |    33 m | Already over the edge     |
| Mossback   | 54 | 7,100 m² |    21 m | Already over the edge     |
| Emberpeak  | 80 |15,220 m² |    38 m | Already over the edge     |

Dry land is measured above 1 m; gaps are between nominal circles. Kraken's Teeth and Skull Cove are hemmed in by the Maelstrom's 74 m dish.

**Moves with it:** pads, trails, sites, scatter, stops, lairs, quest points, sea lanes, happenings, map fog, the island's root and the Deep below it, and the world stamp (one respawn per player). Budget: the old baseline (490d223) had the Deep already over its draw ceiling (throne 316 of 300 on phone, 452 of 400 on desktop), while surface views had room.

**Recommendation:** grow Driftwood, Lighthouse and the Shoals inside today's grid (L together). Enlarging the zone itself is XL.

## 9. Order I would work in

1. Small fixes: 3, 6, 7, 8, the C/Z dive text, camera-facing swings, queued shots, returning recoil, visible hit-stop.
2. Harness truth, then late-boss tuning.
3. Walk mesh and island-relative coordinates, then island growth.
4. Cutscene director, then quest high points, then voice.

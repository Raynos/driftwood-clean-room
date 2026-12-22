# Driftwood Isle V3: the master plan

> Written by Claude (Opus 5.6), 2026-12-22, at `b91469c`, for Jake.
> Status: **closed on 2026-12-22**, by the finish line Jake agreed. How it
> ended is in section 11. What is left is in `docs/V3.1.md`.
> The research behind it is in `docs/v3/research/` (12 reports: this room, the
> 8 other clean rooms, the shard showcase and the scoring).

## 1. The short version

V2 scored **6.68 of 10** from outside reviewers. Polish was lowest, at 5.67.
V3 aims for 9 in every category, polish first.

1. **Keep** the engine, sky, map, boat, buildings and story world.
2. **Make it solid.** Fix everything the review found, then movement, camera,
   combat, first person and swimming.
3. **Remake** the hero, townsfolk, enemies, bosses, all animation, cliffs,
   close-up water, the Dry Deep and the finale.
4. **Add** cutscenes, English voices, quests with a high point each, and
   bigger islands.
5. **Build the whole zone at once** (Jake's call), with a story we are free to
   change. Jake sees new work as it lands, and building carries on meanwhile.

### How likely is a 9?

No clean room has ever got a 9 on any row: 0 of 1,026 merged scores. Taking
the best score any other room got on every row gives only 7.62. So 9 is the
target, and two other marks tell us how we are doing:

| Mark         | Meaning                                                |
|--------------|--------------------------------------------------------|
| No row < 8   | V3 is not finished below this. It would beat every room|
| Jake says 9  | The test for the finished zone, played on an iPhone    |
| Review 9     | The target. Needs the scale tested first (Phase 0)     |

## 2. What Jake asked for, and where it is

| Ask                                | Section | Built in phase       |
|------------------------------------|---------|----------------------|
| 9 of 10 everywhere, polish first   | 4, 7    | all                  |
| Really nice anime graphics         | 5.1     | 2                    |
| Snappier, more exciting combat     | 5.3     | 1, then 2            |
| Better first-person camera         | 5.4     | 1                    |
| Better swimming and diving         | 5.5     | 1 control, 2 motion  |
| Much better animation              | 5.2     | 2                    |
| Quests with punch, story free      | 5.6     | 0 story, 2 build     |
| Cutscenes                          | 5.7     | 2                    |
| Voice acting, all in English       | 5.8     | 2                    |
| Some islands bigger                | 5.9     | 1 shape, 2 finish    |
| Orchestral music                   | 5.11    | 2                    |
| Easy, normal and hard              | 5.3     | 1                    |

## 3. What the other rooms taught us

| Lesson                               | Evidence                          |
|--------------------------------------|-----------------------------------|
| Fix the review's list first          | Mossgate shipped the same hole    |
|                                      | twice; polish fell 6.67 to 6.00   |
| Breadth does not raise polish        | Pine Hollow: 485 commits, polish  |
|                                      | +0.17. Nalati: 1,228, overall +0.1|
| Endless look loops stall             | Cratefall: 38 critic rounds,      |
|                                      | overall 7.14 to 7.02              |
| New bodies need new motion           | Nalati's hero model rose 5 to 7;  |
|                                      | its motion fell a point           |
| Shaders cannot fix shapes            | Brasscap: 129+ look commits,      |
|                                      | +0.06 on the overall score        |
| Bots that know the game miss traps   | Sky Reach, Signal Dunes, Brasscap |
| Jake must look early                 | Nine Dragon's city was rejected   |
|                                      | four times, after 80-556 commits  |
| Review before the budget is gone     | Sky Reach's fix list is unbuilt   |

## 4. What polish means here

Polish is a check on each thing as it is built, not a last step. **A thing is
not done until its checks pass, and "fixed, not judged" counts as open.** Each
check runs in the real game, on phone portrait, phone landscape and desktop.

| Area       | Pass mark                                                   |
|------------|-------------------------------------------------------------|
| Camera     | 0 frames inside anything solid in 15 minutes of play        |
| Fights     | hero and attacker both visible in 95% of fight frames       |
| Fairness   | 1 attacker at levels 1-3, then 2; no hit without a warning  |
| Hits       | a frame-by-frame clip shows freeze, recoil and reaction     |
| Movement   | no stop over 0.5 s on or beside a route; feet slide < 5 cm  |
| Quests     | every marker reachable, every giver talkable in any weather |
| Bosses     | a fair player wins within 3 tries, in 2 to 4 minutes        |
| Boat       | never stuck over 2 s, on any coast, at low tide             |
| Screen     | 7 thumb buttons at most; nothing overlaps or is cut off     |
| Every view | 10 random spots a place, 4 headings each: nothing bare      |
| Close-ups  | hands, faces, held weapons and bosses hold up at 1 m        |
| Finish     | fresh save to ending card, real input, no forged state      |

Two habits go with it. We judge **random 10-second clips**, not hero shots.
And a fresh agent plays blind each day, seeing only the screen and using only
normal controls.

## 5. The work

### 5.1 Anime graphics

**The look: rich anime on bold, simple shapes** (Jake: "1+2"). Big clean forms
and strong silhouettes, as in Wind Waker. The richness goes where the eye
rests: faces, hair, cloth, leaves, water, light and sky. If detail makes a
shape harder to read, the detail goes.

**Phone and laptop both matter:** 60 fps on an iPhone, and more detail, plants
and shadows on a laptop. Every look change is judged on both.

Stay on `WebGLRenderer`; WebGPU means rewriting our custom materials and would
not fix polish.

In order of visible gain for the cost:

1. **Clean violet shadows, no crushed black.** The grade clips dark values
   and shadow edges are stippled. Add leaf-shaped dapple. Nearly free.
2. **A new hero** (5.2).
3. **Leafy trees and matching ground.** Leaf masses in place of green lumps;
   painted sand, turf and path edges in place of one colour per triangle.
4. **Painted foam and calmer water near the lens.** Replace shader cost,
   don't add to it: the phone sea is already over its 3.5 ms target.
5. **Sculpted cliffs and real horizon islands.** No room has solved cliffs,
   so this starts with a test on one cliff at Port Barnacle.
6. **The Dry Deep.** Baked light and a colour of its own for each place. A
   player should name the place from a still with no label.
7. **Set pieces.** Trench, Sunken Palace, Coral Gardens, Maelstrom, storm.
8. **Drawn effects.** Small hand-drawn hit, splash and dust shapes in place
   of white triangles. Hits stop turning enemies into white cut-outs.
9. **A colour script.** One palette per place and time of day.

**Look rule:** each change is scored blind, before against after, and gets
three tries. After that it is dropped or goes to Jake. The worst surfaces go
first, ranked by how much of the screen they fill.

### 5.2 Characters and animation

Every character today is built and posed by formulas in code, with no
animation clips. The audit caps that method at 6 or 7.

- **The hero:** a teenage boy, the same castaway but taller, with teen anime
  proportions. The spiky hair, red neckerchief and sailor clothes stay. Reach,
  hitboxes, camera height, boat seat and doorways are all re-checked for the
  new height.
- **Everyone:** sculpted, painted anime models on a proper skeleton,
  made in Blender. Big drawn eyes, shaped hair, cloth that moves, real hands.
  Never semi-real: Nalati tried that and it came out uncanny.
- **The test:** one hero, about 25 clips including swimming, on a real
  iPhone, in a blind pair with today's hero. If it does not clearly win, we
  stop and improve the current one instead.
- **Clips:** hand-keyed in Blender first. The local UniMate motion model can
  supply rough drafts; its quality is unproven.
- **Set for the hero:** idle, start, run, stop, turn, jump, land, roll, climb,
  each weapon's chain, two hurt poses, death, swim set (5.5), talk, faces.
- **Enemies:** one silhouette and job per family. Each gets a wind-up you can
  read with floor markers off, a flinch that follows the blow, a visibly
  damaged state and its own death. No human enemy shares the hero's body.
- **Bosses:** all eight remade. Old Hunger and the Pearl Warden first.
- **Townsfolk:** own face, outline and work idle; Nana, Pip and Fitch each
  react in their own way when you hand in a quest.
- **Skimmer** is the one trial of the sculpted-animal method.

### 5.3 Combat

On paper our sword is already fast: a light hit lands in 0.08 s, against 0.15 s
in Cratefall. The lag comes from what surrounds it.

**Snappier**
- Freeze both bodies on a hit, 60 ms light and 120 ms heavy.
- Swings go where the camera faces when the stick is idle.
- Free the feet sooner than today's 0.26 s, and carry the hero into the hit.
- An attack pressed during a roll waits for the roll to end.
- Target snap stops working through walls.

**More exciting**
- A counter after a perfect dodge.
- A strike when you swap weapons.
- Stagger fills, the enemy breaks, and you land a finisher.
- Bigger body poses in every swing, and effects no larger than the swing.
- All six weapons stay, none are added. Each gets its own animations, rhythm,
  combo and finisher.

**Easy, normal and hard**
- Switch at any time. Normal is tuned first: a fair player beats each boss
  within 3 tries. Easy and hard change damage, wind-up time and heals, not
  just enemy health.

**Fairer**
- Old Pincer moves 40 m from any early objective and is marked elite.
- The stair ambush drops from three crabs to two.
- Nothing can hit the hero during a camera shot or from out of reach.
- Bosses over-commit once per phase, for 2.5 s, and hits there deal 1.3x.
- The test bot is too kind: it dashes further than a player under water and
  skips the heal wait. Fix the bot, add Old Hunger, and only then tune.

### 5.4 First-person aim

- Shots pressed while raising the weapon fire when it is up, not lost.
- The point under the crosshair stays put as the view changes.
- Recoil settles back, and can be pulled down.
- Weapon weight: it lags in turns, dips on landing and kicks on firing.
- Real hands and finished weapons in place of plain boxes.
- Zoom when aiming, with look speed scaled to match.
- Aim help checks walls and lets go when the thumb pulls away.
- Settings for aim speed, aim help, field of view, invert and gyro.

Jake picks the feel from three versions side by side on the iPhone.

### 5.5 Swimming and diving

- **Fix a plain bug:** the tip says C dives, but C rolls and Z dives.
- Turning round takes about 0.6 s. Aim for 0.3 s, with a glide on release.
- Resting your thumbs no longer makes you sink.
- Easy skimming just under the surface, without snapping up.
- The gun button works while swimming, and dive works while aiming.
- About 12 clips: dive in, crawl, breaststroke, kick, dash, bank, tread,
  surface, climb out and three attacks. Hair and cloth drag, bubble trails.
- **Sea currents** that carry you, adapted from Sky Reach's wind rivers. They
  also mark the way down into the Trench.

### 5.6 Quests with punch

**The story is free to change:** quests, characters and the ending. Jake
approves the new story before its script is written. The held-up sea, the tide
and the Sandpiper stay, because reviewers call them the best things here. The
hero now talks, so the story also gives him a name and a past.

- **Tone:** a big adventure with heart. Pirates, storms and a falling sea,
  funny people, and a few moments that hurt.
- **The hero** is cheeky and brave: he jokes under pressure, jumps in first
  and cares a lot underneath.
- **Length:** about 13 main quests over levels 1 to 20, as now. Weak side
  quests are cut or rewritten.
- **How Jake picks:** three one-page stories to choose from, then the full one.

Of today's 34 main-quest steps, 12 are go somewhere or wait. In the new story
every main quest has one high point. These are the starting ideas, mostly from
pieces that already exist:

| Quest | High point                                               |
|-------|----------------------------------------------------------|
| mq01  | The sand bursts open at the stair before you hand in     |
| mq02  | The gull fights for her nest, then the launch            |
| mq03  | Pirates attack Fitch's door as you arrive                |
| mq04  | The flood escape (already strong)                        |
| mq05  | The beam sweeps the sea, then the ghost tide lands       |
| mq06  | Each net you cut wakes eels; you ride out on Skimmer     |
| mq07  | You fall through the floor of the sea                    |
| mq08  | Each lantern draws a wave, then relights a region        |
| mq09  | Broadsides first, then boarding                          |
| mq10  | The whirlpool ride (already strong)                      |
| mq11  | The vent climb, then the caldera erupts                  |
| mq12  | A pressure dive as the lamps go out                      |
| mq13  | The wall of water breaks and your allies hold the rim    |

**The tide is the star.** It should change the world visibly and often, open
and close ways, and never strand you.

**The Trench gets a told way in:** Brakka sends you up, a buoy and a marker
sit on the surface, and a current leads down past something every 30 m.

### 5.7 Cutscenes

Jake confirmed the Nine Dragon rule for V3: cutscenes are only for action,
big reveals and showing the world. Talk stays as text you tap through, with a
voice.

These follow today's story and change with the new one.

| #  | Scene                                      | Quest | Length |
|----|--------------------------------------------|-------|-------:|
| 1  | The storm and the wash ashore              | mq01  |   12 s |
| 2  | The Sandpiper launches                     | mq02  |    8 s |
| 3  | The sea drains and Rustjaw wakes           | mq04  |   12 s |
| 4  | The lamp lights and the beam points        | mq05  |    8 s |
| 5  | Skimmer swims free                         | mq06  |    9 s |
| 6  | First sight of the Dry Deep                | mq07  |   15 s |
| 7  | The third lantern lifts the sea            | mq08  |   10 s |
| 8  | Boarding the pirate ship                   | mq09  |   10 s |
| 9  | The whirlpool floor and Admiral Maw        | mq10  |   15 s |
| 10 | The drowned court                          | mq12  |   12 s |
| 11 | The Crown is set and Old Hunger comes      | mq13  |   25 s |
| 12 | The ending, with the people you helped     | mq13  |   30 s |

That is under 3 minutes in all. Cindermaw gets a short entrance of its own.

- All run in the game, with your own gear on the hero.
- Hold to skip, subtitles always, and a separate framing for phone portrait.
- The world and tide wait. Control returns on the first attack.
- A scene never replays after a death.
- **Built on:** Nine Dragon's scene system (timeline, shot framing, skip),
  replacing the eight files here that each move the camera on their own.
- **Kill test:** each scene is first made in rough grey. If it isn't exciting
  after one repair, it is cut.

### 5.8 English voices

- **Tool:** Fish Audio Drama 3 in `~/projects/localai/bin/speech`. VoxCPM2
  designs each voice from a description; Drama 3 acts every line with it.
- **The hero is fully voiced,** in every quest and cutscene, plus shouts,
  effort and hurt sounds in fights.
- **Also voiced:** all quests, townsfolk, sailors' barks and boss taunts.
- **Text only:** the MMO chat box, because its lines get names filled in.
- **Size:** today's script is about 6,560 words, or 44 minutes, and the hero
  says none of it. The new script will be longer. Barks get two takes.
- **Cast:** 22 townsfolk, the hero and the bosses. Jake picks from samples.
- **Order:** Jake approves the story, a quest's script locks, then we record.
- **In the game:** voices stream as you get near; music dips under speech;
  mouths follow the words; subtitles have a size setting.
- **Check:** every clip is transcribed to catch wrong words, set to one
  loudness, and heard by a person in the game.

### 5.9 Bigger islands

| Island       | Change                                              |
|--------------|-----------------------------------------------------|
| Driftwood    | Grow north and north-east; camp gets room           |
| Lighthouse   | Grow west and north; a beach for the ghost tide     |
| The Shoals   | New land in the middle of the map, bared by the tide|
| Stiltwick    | More stilt houses and walkways, not more land       |
| Mossback     | Same outline; carve a real jungle inside            |
| Port Barnacle| Same outline; a back street and a small harbour     |

Small landmark islands stay small; they would only get emptier.

**The map stays 500 m.** Mossback, Port and Emberpeak already touch its edge.
A bigger map means about twice the terrain and moves the Deep below, for rows
that already score 7. I recommend leaving that out of V3.

Shapes are settled in grey in Phase 1, before anything is made pretty. Every
new piece of land must pass the "every view" check or it does not ship.

### 5.10 Under the hood

These are why polish has been slow. They are rebuilt in Phase 1:

- **One walk map** made from the real colliders. Today the ground is described
  three ways that disagree, which causes snags and dead routes.
- **One camera director** that owns every scripted shot.
- **Positions relative to each island,** so an island can grow or move.
- **Kind saves.** When the world changes, put the player on the nearest safe
  ground, not back at the quest's respawn point.
- **Checks that don't depend on how busy the Mac is.**

### 5.11 Orchestral music

- Sea-adventure tracks for the regions, bosses and cutscenes, made with
  MiniMax Music 3 on this Mac. Jake picks the main theme first.
- One theme runs through the game and returns at the big moments.
- Tracks load by region, so the first load stays small. Music dips under
  speech and changes with the fight and the tide.

## 6. The phases

Each phase has a gate. A failed gate is the next job, not a note.

### Phase 0: story, hero, look

- Three one-page stories. Jake picks one and approves the full version.
- Pictures of the taller hero and three key places in the new look.
- Voice samples for the hero and Nana, and a main theme, to pick from.
- The counters in section 4, with V2's numbers recorded.
- Jake plays V2 on an iPhone for 10 minutes with frame times recorded. Phone
  screen and frame rate have never been scored for any room.
- The two reviewers score a known 9 (Wind Waker), to test the scale.

**Gate:** Jake has approved the story. Other picks don't stop the work.

### Phase 1: solid

- The 11 fix-firsts from `docs/BORROW-R2.md`, except where the new story
  removes the quest step involved.
- Combat, first-person and swimming controls (5.3 to 5.5), and difficulty.
- The foundations in 5.10, and a camera that eases in before scenery.
- Islands in their new shapes, in rough grey (5.9).
- The new quests playable from start to finish with rough art and text.

**Gate:** two unaided runs, phone and desktop, from a fresh save to the
ending card. All movement, camera and fairness checks pass.

### Phase 2: remake the whole zone

Every place moves forward together, in four lanes:

| Lane       | Work                                                      |
|------------|-----------------------------------------------------------|
| World      | Light, plants, ground, cliffs, water, the Deep, set pieces|
| Characters | Hero, townsfolk, enemies, bosses, all animation           |
| Play       | Quests, bosses, fights, events, camera, phone and HUD     |
| Story      | Script, cutscenes, voices, music                          |

- **Methods are proven once before they are repeated:** one hero before the
  cast, one cliff before the coast, one voiced quest before the rest, one boss
  before the other seven.
- **Worst first.** Each lane works from a ranked list for the whole zone.
- **Jake sees work as it lands,** starting with the hero in the game. Building
  carries on, and anything Jake turns down is redone.
- **An outside review halfway through,** while there is room to act on it.

**Gate:** every place, person and quest passes its section 4 checks.

### Phase 3: freeze and polish

No new content. Walk every place on every screen size with a defect list until
the list is empty. Jake plays the zone and listens to the whole mix.

**Gate:** two clean runs with zero open defects, on a real iPhone.

### Phase 4: judge and ship

A full blind review with the same 56 rows, a fix round for anything under 8,
then new pictures and the 30-second trailer.

## 7. The 56 rows

What a 9 asks for in each row. Full detail is in `docs/v3/research/rubric.md`.
"Now" is review R2.

| Row | Now | What a 9 needs                                  | Phase |
|-----|----:|-------------------------------------------------|-------|
| G1  |   8 | The Deep as finished as the surface             | 2     |
| G2  |   6 | No bare slab over 2 m in any played view        | 2     |
| G3  |   7 | Props grounded; night and Deep keep their form  | 2     |
| G4  |   6 | Camera never in solids; roads frame landmarks   | 1, 2  |
| G5  |   7 | Each Deep place named from an unlabelled still  | 2     |
| G6  |   8 | Drawn effects; Trench and palace get their own  | 2     |
| W1  |   7 | Boat reached with no death or detour            | 1     |
| W2  |   7 | No empty walk over 50 m in the Deep             | 2     |
| W3  |   7 | All 13 main quests have a high point            | 1, 2  |
| W4  |   7 | Mixed packs in each band; elites off the path   | 1, 2  |
| W5  |   6 | No accidental boss; eight real set pieces       | 1, 2  |
| W6  |   7 | Five fight activities, each with its own rule   | 2     |
| W7  |   8 | Every toy works first time                      | 1     |
| W8  |   7 | Secrets hinted; a new player finds three        | 2     |
| W9  |   6 | Something new every 20-40 s                     | 2     |
| W10 |   5 | No snag, dead walk or unreachable marker        | 1     |
| W11 |   8 | Events seen from afar, winnable and losable     | 2     |
| W12 |   8 | The Deep lands early and is the best half       | 2     |
| M1  |   8 | Sailors react to you and act without you        | 2     |
| M2  |   6 | Kills drive levels; level colours are clear     | 1     |
| M3  |   8 | Every giver reached; gear compared at camp      | 1     |
| M4  |   8 | Every menu works on all three screens           | 1     |
| M5  |   7 | Late gold has a use; upgrades are real choices  | 2     |
| M6  |   6 | One early death at most; a payoff by 15 min     | 1, 2  |
| M7  |   5 | Two attackers at most; every hit warned         | 1     |
| M8  |   7 | No groundings; docks and shores just work       | 1     |
| M9  |   8 | First person with real hands and weapons        | 1, 2  |
| M10 |   7 | Voices, music by place; Jake approves the mix   | 2, 3  |
| M11 |   8 | The tide changes routes, never strands you      | 1, 2  |
| M12 |   6 | Both reviewers finish it and want more          | 4     |
| A1  |   7 | New hero; gear changes the outfit; real hands   | 2     |
| A2  |   6 | Clear starts, stops, turns; planted feet        | 2     |
| A3  |   6 | Visible freeze, reactions and deaths            | 1, 2  |
| A4  |   7 | No human enemy shares the hero's body           | 2     |
| A5  |   6 | Attacks read with floor markers off             | 2     |
| A6  |   7 | Everyone recognisable without a name plate      | 2     |
| A7  |   6 | Idle, talk, routine and reaction for each       | 2     |
| A8  |   7 | Skimmer's wings beat; riders sit properly       | 2     |
| U1  |   8 | Title lettering clear of the clouds             | 3     |
| U2  |   8 | The loading tip can be read every time          | 3     |
| U3  |   6 | One quest chip, one toast, health in fights     | 1     |
| U4  |   ? | Played on an iPhone, both ways up: no overlaps  | 0, 3  |
| U5  |   7 | Target frame, folded chat, no dead buttons      | 1     |
| U6  |   7 | Shows height; markers never overlap             | 1     |
| U7  |   7 | True routes on the map (rubric caps this at 8)  | 1     |
| U8  |   7 | Nothing cut off at any width; stats explained   | 1     |
| U9  |   6 | The tracker always names the live step          | 1     |
| U10 |   7 | Chat folds; items preview; quick buying         | 2     |
| U11 |   7 | Each hint once, and always correct              | 1     |
| P1  |   7 | Keep, palace and first-person view finished     | 2     |
| P2  |   6 | No half-done corner anywhere                    | 2, 3  |
| P3  |   6 | Every named place holds up all the way round    | 2, 3  |
| P4  |   5 | Nothing jitters, floats, clips or grounds       | 1, 3  |
| P5  |   6 | Two full runs with no soft lock or fall         | 1, 3  |
| P6  |   ? | Steady on a real iPhone; 60 fps is the bar      | 0, 3  |
| P7  |   4 | Fresh save to ending card, death and restart    | 1     |

## 8. How the work is run

- **Lanes own files.** At most four at a time. Movement, collision and camera
  are one lane from day one, and it can block a release.
- **Models.** Opus 5.6 for everything, graphics included. Jake rates it above
  Fable 5.2, so there are no Fable lanes. Codex has two jobs only: painting
  target pictures and giving the second outside review.
- **Git.** Commit to `main` and push as we go (Jake). Every commit must build
  and pass its tests, so `main` always runs.
- **Nobody passes their own work.** A fresh reviewer checks every gate.
- **Reviewing stays under a tenth of the effort.**
- **Phone budget.** The only real iPhone reading in the saga is 58-60 fps at
  184 draws and 671k triangles. V2 peaks at 249 and 707k, so Phase 0 measures
  before anything is added.
- **Browsers** stay headless and silent.
- **Cost.** I won't guess the total. The first finished hero, cliff, boss and
  voiced quest show the real cost of each, and the rest is priced from those.

## 9. The biggest risks

| Risk                                | What we do about it               |
|-------------------------------------|-----------------------------------|
| The new hero isn't better           | Blind test first; stop if it loses|
| Reviewers never give a 9            | Test the scale; Jake's call counts|
| Too much phone load                 | Real phone test at each gate      |
| Whole zone at once hides a mistake  | Prove each method once; show Jake |
|                                     | early; outside review halfway     |
| Scope swallows polish               | Checks per place; hard freeze     |
| Cliffs stay unsolved                | One cliff tested before the rest  |
| Voices sound flat                   | Samples first, then one quest     |
| Driftwood moves to Rust later       | Story, voices, models and map kept|
|                                     | separate from three.js code       |

## 10. What Jake decided (22 December 2026)

| Question          | Answer                                              |
|-------------------|-----------------------------------------------------|
| Engine            | three.js                                            |
| Build order       | Whole zone at once, no slice gate                   |
| Map               | Stays 500 m                                         |
| While waiting     | Keep building                                       |
| Look              | Rich anime and simple, bold shapes together         |
| Hero              | Same castaway, taller: a teenage boy, fully voiced  |
| Hero design       | B, the sailor: windswept hair, never upright spikes |
| Personality       | Cheeky and brave                                    |
| Story tone        | Big adventure with heart                            |
| Story length      | About 13 main quests, levels 1 to 20                |
| Cutscenes         | Action and reveals only; talk is voiced text        |
| Weapons           | Keep all six, go deeper, add none                   |
| Main device       | Phone and laptop both                               |
| Music             | Orchestral, made on this Mac                        |
| Story             | Change it freely; Jake approves the new story       |
| Difficulty        | Easy, normal and hard                               |
| Models            | Opus 5.6 builds; Codex paints targets and reviews   |
| Git               | Straight to `main`, pushed                          |
| The story         | 1, The Light Left On; full story approved 22 Dec 2026|
| Voice cast        | Kit: soft Australian. Nana: Pacific. All approved   |
| Main theme        | Tidecaller                                          |
| Voices            | Fish Audio Drama 3                                  |

Also confirmed by Jake:

- **Finish line, 22 December, about 12:45 (Jake agreed):** the worst faults
  fixed, the story playable to its end, the full tests passing. Rows still
  under 8 are listed for V3.1. This replaces "no row below 8" for V3.
- Jake plays it on his iPhone once V3 is finished, not before.
- Wind Waker tests the reviewers' scale, and the zone map row's cap of 8 is
  lifted.
- V2 saves start again from the beginning, because the story changes.
- The game starts fast; voices, music and far places load as you play.

**Jake said go on 22 December 2026.**

## 11. How it ended (22 December 2026)

Closed by the clock, as Jake agreed. The game shipped is `27afe6dc`.

| Finish line               | Result                                      |
|---------------------------|---------------------------------------------|
| Worst faults fixed        | Yes, but for the camera in three boss       |
|                           | fights and the whistle in Port's harbour    |
| Story playable to its end | Yes, on builds from the same day. See below |
| Full tests passing        | 1,751 passed, 3 skipped, none failed        |

**Whole-game runs by the test player, fresh save, real input:**

- Reached the end card: desktop on `4c6564e6`, `c9a7cdb9` and one more; phone,
  by touch, on `de717d92`.
- **None reached it on `27afe6dc` itself.** Two phone runs were tried. One
  stopped in quest 2 (the test player's own mistake), one in quest 10 (the
  whistle, a real fault).

| Group     | V2 review | Halfway | Final |
|-----------|----------:|--------:|------:|
| Graphics  |      7.00 |     6.5 |   8.1 |
| Zone      |      6.92 |     6.5 |   8.1 |
| Game      |      7.00 |     6.5 |   7.9 |
| Animation |      6.50 |     7.0 |   8.1 |
| UI        |      7.00 |     6.8 |   8.2 |
| Polish    |      5.67 |     5.0 |   7.3 |

The aim was 9 in every row. It was not met: 13 rows are under 8 and five were
not judged. The scores are for `4556e469`, three small fixes before the end.
Nobody has played V3 on a real iPhone.

What is left, worst first, is in `docs/V3.1.md`.

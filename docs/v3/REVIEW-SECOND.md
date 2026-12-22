# Second outside review of V3

**Final scores: `4556e469`**, 2026-12-22. Step two was done on `3c095d85` and
step one on `19af77cf`; both are kept below. The reviewer built nothing here.
The next paragraph was written at step two.

The game is now close to what it wants to be. From the storm to the lighthouse
it hardly puts a foot wrong, and on a phone it is better still. The Deep is a
real second world, all six bosses are different fights, and the end has a
shape: the drowned court, the sister on the throne, the thing underneath,
supper. The two worst faults of this morning, a bowl you could not leave and a
climax that died in four seconds, are gone. Nothing I met on this build stops
the story. What keeps it from a nine is mostly one thing: **the camera**. In
the biggest fights it shows you rock, sail or the back of a chair when you most
need to see the boss. After that come small breaks in the best moments: a bowl
of supper nobody picks up, a white screen as the cabin floods.

## Final scores

On the frozen `4556e469`, looked at 11:54 to 12:15 the same day. This part
replaces the scores further down; the rest is kept as it was written. A row
moved only for something seen to change.

| Group     | Halfway | Step two | Final |
|-----------|---------|----------|-------|
| Graphics  | 6.5     | 8.0      | 8.1   |
| Zone      | 6.5     | 8.0      | 8.1   |
| Game      | 6.5     | 7.8      | 7.9   |
| Animation | 7.0     | 7.9      | 8.1   |
| UI        | 6.8     | 8.1      | 8.2   |
| Polish    | 5.0     | 7.4      | 7.3   |

U10 is counted for the first time, so the UI average has one more row in it.

**Rows looked at again**

| Row | Name | Was | Now | What was seen |
|---|---|---|---|---|
| G4 | Composition | 7 | 7.5 | Hunger, reunion, supper framed well; fights not |
| W10 | Built well | 7 | 7 | Two spots clear now; the bot wedged in another |
| W11 | Happenings | 7 | 8 | The raid chip came where I was, and went |
| M5 | Loot and economy | 7.5 | 8 | A stocked shop, prices, a goal on the HUD |
| M9 | Camera controls | 6.5 | 6.5 | Hunger, Rustjaw better; three bosses not |
| A2 | Moves | 7.5 | 8 | Kit acts now: reaches, leans, hugs |
| A7 | People at rest | 7.5 | 8 | Marin holds the bowl and smiles at it |
| U3 | HUD | 7.5 | 8 | Speech low on the phone, chips gone |
| U10 | Items and shop | ? | 8 | Bought with a click: old, new, price, purse |
| U11 | Hints | 7.5 | 7.5 | Drowning: told to hit hard and to eat |
| P2 | No half-done corner | 7.5 | 7.5 | Supper, end card good; the flood is not |
| P3 | Holds up all round | 7 | 7 | Keep ledge clear; Trench wall still blank |
| P4 | Nothing clips | 7 | 7 | Boss bodies and rock still cross the lens |
| P5 | No soft locks | 7.5 | 7 | Down: three of six whole-game bot runs stuck |
| P7 | Fresh save to end | 7.5 | 7.5 | Three bot runs reached the end, three not |

**Rows not looked at again, old score kept**

- Graphics: G1 8, G2 7.5, G3 8.5, G5 9, G6 8.
- Zone: W1 8.5, W2 8.5, W3 8, W4 7.5, W5 8.5, W6 7.5, W7 ?, W8 ?, W9 8, W12 9.
- Game: M1 8, M2 7.5, M3 8, M4 8, M6 8, M7 8, M8 8, M10 ?, M11 8.5, M12 8.
- Animation: A1 8, A3 8, A4 8, A5 8, A6 8.5, A8 8.
- UI: U1 9, U2 ?, U4 8, U5 8, U6 8.5, U7 8, U8 8.5, U9 8.
- Polish: P1 8, P6 ?.

**Still under 8:** G2 7.5, G4 7.5, W4 7.5, W6 7.5, W10 7, M2 7.5, M9 6.5, U11
7.5, P2 7.5, P3 7, P4 7, P5 7, P7 7.5. Of these G2, W4, W6 and M2 were not
looked at again.

**Still not judged:** W7, W8, M10, U2, P6.

### Step two's list, on the frozen build

| #  | Entry                      | Now                               |
|----|----------------------------|-----------------------------------|
| 1  | Hunger behind the throne   | Fixed: all of him, then the fight |
| 2  | Camera in fights           | Still there, see below            |
| 3  | Phone: white flood         | Half: water now, Kit still unseen |
| 4  | Claw over the phone        | Fixed; Warden's bands not         |
| 5  | Nobody touches supper      | Fixed: held, no marks, a hug      |
| 6  | "Dive here"                | Fixed: "Swim over and climb..."   |
| 7  | Stiff reunion              | Fixed: Kit takes Marin's hand     |
| 8  | "Not going round"          | Fixed: the beam stands still      |
| 9  | Noise over play            | Mostly; riser hint not checked    |
| 10 | "Zone" on the end card     | Fixed                             |

Frames: `42-hunger-first-look`, `41-supper-held`.

### What is left, worst first

**1. The camera still loses Kit in three boss fights.** Frames every 3 or 4 s,
a script's hands: Scuttle 4 of 22, Cindermaw 2 of 9, the Pearl Warden 3 of 31
showed no Kit, or a piece of him, because the boss, a plank or rock stood at
the lens. Rustjaw on the phone was 1 of about 33 and is now good: the hull
opens. The same is owed to the other three.
*Frames:* `36-cindermaw-lost`, `37-scuttle-lost`, `38-warden-lost`.

**2. Three places held the story bot for minutes.** Not my runs: read in the
session's own ledgers.
- `phonefinal6` (`3e558eb2`, phone, seed 6): 284 s in the water under Port
  Barnacle's jetty at (-9, -183), until the tide went out. The bot gave up in
  quest 9. `handover/road.md` lists this place under "Open".
- `final1` (`4556e469`, desktop, seed 4): the bot gave up in quest 8 after
  about two minutes in rock near Glasswater Falls, (-140, -222, 9), told only
  "Walk to Kelpwood Lantern". Carried on from an earlier save, it finished.
- `phonefinal7` (`3e558eb2`, phone, seed 7): 480 s in a slot in the rocks by
  the Marigold, (-189.7, 50), in quest 4. Mostly the bot's fault: it was off to
  buy coconuts and pushed at the rock, with the chest 20 m behind it. My own
  phone run went through this quest without trouble.

A person may get out sooner, and Settings has "Unstuck".

**3. The Pearl Warden goes back to full health without a word.** Some 70 s in,
at about three quarters, the fight drifted off and began again from the top.
`BossBase.keep` wipes a boss at once when the hero is 10 m outside the arena
(34 m from its middle, for her). In open water nothing shows that edge.

**4. Phone, the flood:** the white is gone, but Kit swims under foam and water
and can hardly be made out in most frames of the escape (staged).
*Frame:* `40-flood-now`.

**5. Under the camp dock again.** The bot drowned there on the phone, as in
step two, with "Swim to Castaway Camp 46 m". The hints it got while its breath
ran out were "Hold the big button on the last blow" and "Tap the food". None
said to come up for air.

**6. A post stands across Kit's face** in the first two talks with Nana on the
phone. *Frame:* `39-post-in-talk`.

**7. Small:** the first subtitle is still printed on the fading "Wash ashore"
button. Beside the dock at (-55, 117) the way to the boat, a few metres off,
points back to the beach, 34 m.

### Would it stop me shipping?

Nothing I played stops the story. But no row was to ship under 8, and by that
rule it is not ready. The three whole-game runs that finished were on
`4c6564e6`, `de717d92` and `c9a7cdb9`; **none was on the frozen commit**, and
the newest finished phone run is older than it. The one fresh run on
`4556e469` stuck, and so did both phone runs on `3e558eb2` (item 2). Code has
also landed since the freeze: `c9a7cdb9` in the Gull's fight and `8accc634` in
the phone's whistle. I did not review those. Before shipping: free the jetty, and see one phone run reach the end card on
the very commit that ships.

## Scores of step two, on `3c095d85`

The scale is halfway's, set on The Wind Waker HD: 9 as good all through, 8 as
good in its best places, 7 a good indie game, 6 works but you notice. `?` is
not judged and not counted. Numbers in brackets point to the list below.
Not blind: halfway's group averages and row numbers were on my screen shortly
before I wrote these down. I scored from my own frames, but cannot rule out
that they pulled me.

| Group     | Now | Halfway | Judged |
|-----------|-----|---------|--------|
| Graphics  | 8.0 | 6.5     | 6 of 6 |
| Zone      | 8.0 | 6.5     | 10 of 12 |
| Game      | 7.8 | 6.5     | 11 of 12 |
| Animation | 7.9 | 7.0     | 8 of 8 |
| UI        | 8.1 | 6.8     | 9 of 11 |
| Polish    | 7.4 | 5.0     | 6 of 7 |

**Graphics**

| Row | Name | Now | Evidence |
|---|---|---|---|
| G1 | Look and feel | 8 | Camp, sea, Deep and supper hold one look |
| G2 | Detail of the zone | 7.5 | Rich close up; blank cliff on the Rock (11) |
| G3 | Light and image | 8.5 | Night lamp scene, supper firelight, Deep glow |
| G4 | Composition | 7 | Scenes framed well; play camera loses it (1, 2) |
| G5 | Biomes distinct | 9 | Falls, dunes, kelp, forge told apart at a glance |
| G6 | Effects | 8 | Storm, tide, lava, hits read; blank foam (3) |

**Zone**

| Row | Name | Now | Evidence |
|---|---|---|---|
| W1 | First five minutes | 8.5 | Storm, wake, fight; boat at 2:09 (phone) |
| W2 | Zone depth | 8.5 | Isles, sea, Deep and Trench all played in |
| W3 | Zone quests | 8 | Each main quest seen does something new |
| W4 | Zone enemies | 7.5 | Raiders and crabs good; low confidence |
| W5 | Special bosses | 8.5 | Six, all different; Cindermaw is one now |
| W6 | Combat activities | 7.5 | Ghost tide is good; saw few: low conf. |
| W7 | Other activities | ? | Not judged: none played on purpose |
| W8 | Exploring pays | ? | Not judged: I followed the story |
| W9 | Density and flow | 8 | Something new every half minute to quest 6 |
| W10 | Built well | 7 | Throne bowl mended; camera still in rock (2) |
| W11 | Happenings | 7 | Many chips for far things, for minutes (9) |
| W12 | Pillars, signature | 9 | Falling through the sea floor; Old Hunger |

**Game**

| Row | Name | Now | Evidence |
|---|---|---|---|
| M1 | Feels alive | 8 | Sailors talk, fish, fight; some lines repeat |
| M2 | Levels and bands | 7.5 | Smooth, but level 9 in 8:19 is very quick |
| M3 | A hub | 8 | The camp, by day and at supper; low confidence |
| M4 | Quests, chat, shops | 8 | Short, funny, clear talk; no shop seen used |
| M5 | Loot and economy | 7.5 | Gear grows with the quests; shop unseen: low |
| M6 | Core loop | 8 | Talk, go, fight, reward, with hardly a gap |
| M7 | Combat is fun | 8 | Rustjaw and Old Hunger: warned, readable, big |
| M8 | Movement, mounts | 8 | Boat, zipline, Skimmer; Z dives her now |
| M9 | Camera controls | 6.5 | Worst thing left in fights (1, 2, 4) |
| M10 | Audio (wired only) | ? | Not heard. 505 of 505 lines have a file |
| M11 | Tide changes routes | 8.5 | Quest 4 is the tide; now it waits for you |
| M12 | Leaves you wanting | 8 | The ending earns it |

**Animation**

| Row | Name | Now | Evidence |
|---|---|---|---|
| A1 | Hero | 8 | Good face, hair, gear on the back |
| A2 | Moves | 7.5 | Runs, falls well; Kit stiff in scenes (7) |
| A3 | Hits and deaths | 8 | Flash, freeze, numbers, thrown bodies |
| A4 | Human enemies | 8 | Raiders, Maw, Scuttle: own bodies |
| A5 | Attacks read | 8 | Clear warnings; screen-wide under water (4) |
| A6 | Recognisable | 8.5 | Nana, Fitch, Lumen, Brakka, Marin at a glance |
| A7 | People at rest | 7.5 | They cook, sit, talk; nobody eats at supper (5) |
| A8 | Mounts | 8 | Wings beat, rider lies low at speed |

**UI**

| Row | Name | Now | Evidence |
|---|---|---|---|
| U1 | Title | 9 | Lovely both ways up, clear of the clouds |
| U2 | Loading | ? | Not judged: my clock is stepped |
| U3 | HUD | 7.5 | Clean; arc over boss name, speech mid-screen (9) |
| U4 | Phone overlap | 8 | 390x844, 844x390 in Chrome, not a real iPhone |
| U5 | Target frame, chat | 8 | Clear, folded, small |
| U6 | Minimap | 8.5 | Tide clock and place name in one glance |
| U7 | Map | 8 | Rumoured names, route drawn, layers in tabs |
| U8 | Panels | 8.5 | Bag, journal, map fit both ways up |
| U9 | Tracker | 8 | True nearly always now; one "Dive here" (6) |
| U10 | Items and shop | ? | Not judged: my tool opened an empty shop |
| U11 | Hints | 7.5 | Good words; the riser hint repeats |

**Polish**

| Row | Name | Now | Evidence |
|---|---|---|---|
| P1 | Finished | 8 | Every scene seen ends as it should |
| P2 | No half-done corner | 7.5 | Flooding cabin on the phone (3) |
| P3 | Holds up all round | 7 | Trench wall, Keep ledge, Rock cliffs |
| P4 | Nothing clips | 7 | Dither, camera in bodies, blank fills |
| P5 | No soft locks | 7.5 | None met on the new build; 30 s out of the bowl |
| P6 | Frame rate | ? | Not judged: busy Mac, stepped clock |
| P7 | Fresh save to end | 7.5 | Each part works; not one unbroken run by me |

**Not judged:** W7 and W8 (I followed the story), M10 (I cannot hear), U2 (my
clock is stepped), U10 (no shop seen in use), P6 (speed). **Low confidence:**
W4, W6, M3, M5, P7, and G2 and P3, because the walk round every place at arm's
length was dropped.

**Sound, measured only:** 505 script lines and 505 voice files, 42 minutes, 0.5
to 13 s long, one spare file (`voice/` holds 506 entries). 13 music tracks,
10.6 minutes, 31 to 64 s each, so a long stay in one place hears a one minute
loop many times. Whether they sound good, and fit, needs ears.

## What is wrong now, worst first

Frames are in `art/second/`. All on `3c095d85`, but for 7, 8 and the riser hint
in 9: those were seen on `19af77cf` and not looked at again.

**1. Old Hunger rises behind the throne's back.** The reunion ends with Kit on
the dais facing the chair, and the boss comes up straight behind it. The
chair's spikes cover most of his head, and at times the red arc covers his
name. The last boss's first look is horns over a chair until you walk round.
*See:* quest 13, set the crown, then touch nothing. *Fix:* end the scene to one
side, or have the camera frame the head. *Frame:* `20-hunger-behind-throne`.

**2. The camera still goes into rock and bodies in fights.** Against the Pearl
Warden near the Trench wall, about 4 of 34 frames were wall and yellow warning
with no hero in them. On the Gull masts, sails and shrouds still cross many
frames, though I stayed aboard for all 90 s. *See:* fight the Warden at
(165, -238, 165) and back into the wall. (A script held the camera; a
person would turn it free sooner.) *Frames:* `24-warden-blind`,
`29-scuttle-new`.

**3. Phone: the cabin floods and the screen goes half white, half black.** On
"Run for the Stepping Sands!" there are moments when you cannot see Kit, the
door or the way. It is quest 4's best moment.
*See:* 390x844, leave the cabin after Rustjaw. *Frame:* `25-phone-flood`.

**4. Things close to the lens fill the phone.** A crab's claw takes half the
screen in Rustjaw's fight for a moment, and the Warden's warnings are larger
than the view, so you see a colour and not a shape.
*Frames:* `26-phone-claw`, `24-warden-blind`.

**5. Nobody touches the supper.** The whole story asks for this bowl. It sits
on the sand by Marin's boot. Marin says "What is it?", Nana says "Coconut",
Marin says "It's perfect", and nobody has picked it up. Let Marin hold it. The
first shot also still has a "!" and a "?" over the guests, and Kit half through
the log. *See:* beat Old Hunger.
*Frames:* `22-supper-bowl`, `23-supper-marks`.

**6. "Dive here" for the Sandpiper is still there in the water.** On land the
tracker is right now. Swim up to the dock and it says "Dive here", 7 m down.
*See:* quest 3 step 1, swim beside the dock.
*Frame:* `31-dive-here-new`.

**7. The reunion is stiff.** Kit stands with arms at the sides on "You said
supper!" and does not move on "Budge up". Marin's hands hold the crown up, well
done; Kit needs one gesture.

**8. "It's not going round", while it is going round.** In the lamp scene of
quest 5 the beam still sweeps as Kit says it.

**9. Noise over play.** Happening chips for far places stay for minutes
(Feeding Frenzy, 0 of 6, on the phone: `27-phone-fight`). Kit's speech sits
mid-screen on the phone, on top of the thing you are walking to. The riser hint
repeats in the Deep. The first subtitle is printed on the "Wash ashore" button
while it fades.

**10. The end card says "zone".** "Level 20 echoes of every boss now walk the
zone": the only game-maker's word I read in the ending.

**11. Blank cliff faces on Lighthouse Rock** at phone distance: a pale slab
fills the view, with a strip of green grass stuck across it. Seen near the
foot of the Strand stair, where the script walked.

## This morning's ten, on the new build

| #  | Entry                        | Now                         |
|----|------------------------------|-----------------------------|
| 1  | Throne bowl holds you        | Fixed: out in 30 s          |
| 2  | Quest 7: how to go down      | Fixed: words and Z both     |
| 3  | Cindermaw not a boss         | Fixed: bar, flames, 52 s    |
| 4  | Rustjaw at high tide         | Fixed: "Wait for it"        |
| 5  | Camera behind rock           | Still there, elsewhere (2)  |
| 6  | "Dive here" at the dock      | Partly: only when swimming  |
| 7  | Scuttle's deck camera        | Better, not cured (2)       |
| 8  | Kit flat on Skimmer          | My mistake: see below       |
| 9  | Sailor inside Kit            | Not checked: hand missed it |
| 10 | Way into the wreck           | Fixed: bell to boss in 22 s |

On 8: lying low is the pose for speed, and with the camera behind it looks
right (`33-lying-low`). In one other frame the body lay at an angle to the ray.
On 3: the 52 s is with god mode on. On 4: tide held high by my tool.
On 5: one old spot was clear; at the Keep ledge Kit was half sunk in rock, but
a scene was playing over my staging there. On 9: I landed in the water beside
the dock.

## What each row under 8 needs to reach 8

- **G4, M9, W10, P3, P4 (camera):** items 1 to 4. One rule would do most of
  it: in a fight the lens never enters rock, and both boss and hero stay in
  view. This moves five rows.
- **G2:** a break or a plant on the big pale faces of Lighthouse Rock.
- **P2:** the flooding cabin (3).
- **W4, W6:** a proper look first. I saw too little to say what is missing.
- **W11, U3, U11:** a chip only for a happening you can reach; each hint once.
- **M2:** nothing broken; levels 2 to 9 in eight minutes leave each worth
  little. **M5:** something to want in the shop before quest 6.
- **A2:** gestures for Kit in the scenes (7).
- **A7:** the supper (5).
- **P5, P7:** one person, one fresh save, one sitting, title to end card.

## Five strengths not to break

1. **The first two minutes on a phone**: storm, wave, beach, crab, boat.
   `34-phone-opening`.
2. **Falling through the floor of the sea** into another sky. `30-ride-down`.
3. **The people**: Nana, Fitch, Brakka, Lumen, Marin. Faces, hands and jokes.
4. **The bosses' shapes**: the crab in the bell, the captain at the wheel, the
   whale of a thing with a lamp in its head. `21-hunger-close`.
5. **The places of the Deep**, each its own colour, and supper by firelight.

## Would I skip the scenes?

No. The story scenes of quests 2, 4 to 9 and 13, and the ending, were watched
all through (all but the ending on `19af77cf`); Maw's entrance and part of the
Pearl Warden's too. They are short and clear, and holding a button skips them.
The best are the storm, the lamp, Marin found, the crown and the supper.

## How it was played

- **Honest run**, 1280x800, fresh save, no teleports: from the title through
  main quests 1 to 8 and the start of 9, 35 minutes of game time to the third
  lantern, level 13, three deaths. Key and click events were real browser
  input. The mouse look was sent as synthetic `mousemove`, because the browser
  tool cannot send relative moves under pointer lock. The clock was stepped at
  60 Hz, so nothing here says anything about frame rate.
- **The hands are a script** that follows the tracker's route. A person looks
  round more. Where that may be the cause, the entry says "my hands?".
- **Staged after that, same commit**: the cutscenes of quests 2, 4, 5, 6, 7,
  8, 9 and 13, and fights with Scuttle, Maw and Cindermaw through the media
  adapter.
- Before scoring, a badly masked file showed the reviewer some of halfway's
  row numbers, its list of the first 20 minutes and the opening words of its
  defects 1 to 6. The list below is from the reviewer's own frames.
- **Step two, on `3c095d85`**: staged fights with the Pearl Warden (not to the
  end: about 40 % left after 150 s), Old Hunger to his death, Scuttle and
  Cindermaw, all with god mode on, so nothing is said about how hard they are.
  The ending ran on from Old Hunger to "Keep exploring" and back into play.
- **Phone, 390x844, a fresh save and real touch events**, hands by the repo's
  story bot: title to the end of quest 5 in 8:19 of game time, Rustjaw beaten
  on the first try in 99 s, one death (drowned under the camp dock, the bot's
  own doing). At 844x390: camp, sailing, bag, journal and map as stills.
  Settings were seen in portrait only. The Dry Deep on the phone: only its
  arrival scene.
- **Dropped when the clock was moved:** every place at arm's length, places by
  night, six side quests, every line of text, halfway's 25 defects.

## Step one: the list on `19af77cf`, as written then

Frames are in `docs/v3/art/second/`.

**1. The Throne of Tides holds you in a bowl.** Fall through the open sea near
(17, -85) and you land inside a ring of wall about 4 to 5 m high. The marker
points straight through the wall. On the fall the tracker gives no route line
at all; after the third lantern it says "Walk to Forge Riser" and its own path
goes east at (46, -212, 10) to (54, -208, 7). Trying to run and jump out every
3 degrees, only 3 of 120 tries got out (39, 105 and 144 degrees). The honest
run lost about 7 minutes here, and about 6 more after quest 8. A person would
find the gap sooner than my hands, but nothing on screen shows it.
*See:* `__dw.tp(46.3, 9.6, -212)` with quest 9 at its first step.
*Frame:* `01-throne-wall.jpg`.

**2. Quest 7 does not say how to go down.** "Ride Skimmer down through the
floor of the sea", but the marker sits under the camp island, the tracker has
no route line, and **Z (dive) does nothing while riding on desktop**: held for
8 s at (-35.6, 128.9) the height did not change. The ride bar shows no dive
key. `src/game/game.ts:425` maps `dive` only in swim mode. What works is to
look down over open sea and hold forward. About 6 minutes lost (my hands? in
part: they pushed at the island under the marker).
*Frame:* `02-no-way-down.jpg`.

**3. Cindermaw is not a boss.** The "Tyrant of the Caldera" is quest 11's
climax after the climb of the whole mountain. The game spawns it as an elite
(`spawner.ts`, `LAIRS`) with 1,746 health; Admiral Maw one quest earlier has
30,888. At level 15, with no god mode, it died 3.9 s after the first hit. No
entrance, no boss bar, no phases.
*See:* quest 11 step 2, stand at (213, 18) on the caldera.
*Frame:* `03-cindermaw.jpg`.

**4. Rustjaw at high tide is a dead end with no words.** If the tide is in,
he sleeps under water and cannot be hurt. The tracker says only "Bosun
Rustjaw". "Open Chest" stays on offer and answers "Bosun Rustjaw is still
guarding the hold." Nothing says to ring a tide bell again; the clock said low
tide in 5:16.
*See:* quest 4 at "Beat Bosun Rustjaw", then high tide, at the wreck
(-194, 51). *Frame:* `04-rustjaw-high-tide.jpg`.

**5. The camera loses the hero behind rock.** In the fight at Glasswater
Falls, about (-145, -208, -11), rock fills the whole frame. On the ledge under
the Keep at (109, -199.9, -98.2) the hero is behind a slab and stays there. At
the Kelpwood lantern a dark rock takes half the frame. It happens in fights,
where you need to see most. (My hands never turn the camera to get free.)
*Frames:* `06-rock-fills-fight.jpg`, `07-hero-behind-rock.jpg`,
`13-lantern-rock.jpg`.

**6. Quest 3: "Board the Sandpiper at the camp dock" is tracked as "Dive
here".** The marker is at (-49, -9, 121), under the dock, so the first time
you get a boat the game tells you to jump in the sea. The repo's own story bot
drowned twice there in this rig. *Frame:* `05-dive-here-sailor.jpg`.

**7. On the Gull the camera ends up inside the fight.** The hero is cropped at
the edge of the frame, and the mast and sails cover the warned ground.
Scuttle's fight also ends when you go over the side: the ship sails on and the
tracker points at whatever island she is passing ("Swim to Turtle Rock",
"Sail to Skull Cove", "Sail to Emberpeak" within two minutes).
*See:* quest 9 step 2, on deck. *Frame:* `08-scuttle-crop.jpg`.

**8. Kit lies flat across Skimmer's back.** Whistle for Skimmer while swimming
in the Trench at the Sunken Palace and Kit keeps the swim pose, face down
across the ray, with the water scooter still firing behind.
*See:* swim at about (150, -225, 150), press X (staged; not yet repeated).
*Frames:* `09-prone-on-skimmer.jpg`, `14-skimmer-palace.jpg`.

**9. A sailor stands inside Kit on the camp dock** while you wait to board,
and another one later. *Frame:* `05-dive-here-sailor.jpg`.

**10. Low tide is easy to miss at the wreck, and the way in is not shown.**
"Swim to the chest" while the marker is 28 m off through a ring of rock at
(-190, 43), at low tide, on sand. About a minute lost (my hands? in part). The
Marigold can flood with you in it: the first death of the run.

**11. The first ten seconds shout.** Level 2 a second after waking, four
headlines in ten seconds, and the first marker floats over the water while
Nana stands in plain sight on the left with a "?".
*Frame:* `12-first-marker.jpg`.

**12. A hard-edged blue wall at the Keep gate.** Leaving the court, half the
frame is a flat blue sheet with a straight edge.
*Frames:* `10-blue-wall-keep.jpg`, `11-tracker-keep-gate.jpg`. The same kind
of flat box stands round a faller over the Stormglass Quarry.

**13. Cutscenes: a frame blocked, and a still Kit.** In "Another Sky" (quest
7) a dark trunk covers the right third for the last five seconds (staged at
(-74, 86); it may differ from where a player lands). In the reunion (quest 13)
Kit stands with arms at the sides on "You said supper!" and does not move on
"Budge up". Kit says the lamp is "not going round" while it is going round.

**14. The HUD talks over itself.** The threat arc is drawn over the quest
chip; "To get back up, find a bubble riser" repeats again and again in the
Deep; happening chips for things far away stay up for minutes.

**15. Dither dots.** Kit shows through Rustjaw's bell, and rails and posts
break into dots in the lamp scene, on the emotional close shot.

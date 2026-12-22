# Second outside review of V3

**Commit reviewed: `19af77cf`** (2026-12-22 09:47), 91 commits after the
halfway review's `a4a1c14`. The reviewer built nothing here.

**This is step one: a rough ranked list of what has been seen so far.** The
scores for the 56 rows, the check of the 25 halfway defects, the phone, the
ending and the last two bosses come in step two. They are not in here yet.

## How it was played

- **Honest run**, 1280x800, fresh save, no teleports: from the title through
  main quests 1 to 8 and the start of 9, 35 minutes of game time to the third
  lantern, level 13, three deaths. Key and click events were real browser
  input. The mouse look was sent as synthetic `mousemove`, because the browser
  tool cannot send relative moves under pointer lock. The clock was stepped at
  60 Hz, so nothing here says anything about frame rate.
- **The hands are a script** that follows the tracker's route. A person looks
  round more. Where that may be the cause, the entry says "my hands?".
- **Staged after that**: the cutscenes of quests 2, 4, 5, 6, 7, 8, 9 and 13,
  and fights with Scuttle, Maw and Cindermaw through the media adapter.
- Before scoring, a badly masked file showed the reviewer some of halfway's
  row numbers, its list of the first 20 minutes and the opening words of its
  defects 1 to 6. The list below is from the reviewer's own frames.

## Ranked: worst first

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

**14. The HUD talks over itself.** The threat arc is drawn over the quest chip; "To get back up, find a bubble riser" repeats again and
again in the Deep; happening chips for things far away stay up for minutes.

**15. Dither dots.** Kit shows through Rustjaw's bell, and rails and posts
break into dots in the lamp scene, on the emotional close shot.

## Keep, do not break

The title and the storm; the camp and its light; falling through the floor of
the sea; four regions of the Deep that look nothing like each other; Rustjaw's
fight, which reads clearly; Maw's entrance and court; Marin under the crown.

## Not seen yet

The phone, the Pearl Warden and Old Hunger in play, the supper ending and end
card, the climb of Emberpeak from the shore, the shop, bag, map and settings,
places by night. Sound cannot be judged by ear and real-device speed cannot be
judged at all from here.

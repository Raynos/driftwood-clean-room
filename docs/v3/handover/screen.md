# Handover: the `screen` lane

## Done

Last commits: 6334ca6, 4b61a5d, 55c8943, f53785f, bb856d2. Measured just before
a rebase: f53785f as 676be07, 55c8943 as 32c84f3.

| Item               | What                                             |
|--------------------|--------------------------------------------------|
| Measuring tool     | `tools/polish/`, its README, V2's numbers        |
| Fix-first 2        | The Throne takes the crown from every side       |
| Fix-first 3        | Every giver can be talked to in any state        |
| Fix-first 4        | Chip, marker and map name the same live thing    |
| Fix-first 11       | A mouse in a small window has its own frames     |

### The quest layer
- `QuestView.now` is the live objective. `marker.area` with `marker.at` is a
  hunt's ground; `marker.foe` is the wanted foe once one is within 45 m.
- Of several things to fetch, the nearest is marked, and it does not flit.
- A goal on the sea bed is marked on the sea above it for anyone not under
  water (`fromAbove`, `src/ui/mapLogic.ts`), the Trench too, with a red buoy
  riding over it (`src/game/life/buoy.ts`). Under sail the arrow follows the sea lane.
- `tests/quest-markers.test.ts` checks every step of every quest and every
  thing that can be used. `tests/folk-reach.test.ts` checks every person in 13
  states of weather, hour and fight. Both failed before the fixes.

### The screen
- Four forms (`src/ui/layout.ts`): portrait, landscape, desktop, and `compact`
  for a mouse in a window under 1000 x 620. CSS: `.touch`/`.desk` say what the
  hand holds, `.slim`/`.wide` how much room there is.
- Chat is folded. A new line shows for 7 s on a desk; phones get the badge.
- Both maps: the hunt's ring, a mark for above or below, a line every 8 m.
- Difficulty is in the menu, kept on the device, and may change in a fight
  (`src/ui/ports.ts`).
- Settings (`src/ui/settings.ts`): sound, voices on their own slider, look
  speed, shake, text size, subtitles (off, or three sizes), detail, hand, and
  all of the aim lane's rows. The effects slider no longer mutes voices.
- The desktop bar has no dead slots: at the tiller only what works is shown.
- The bag's numbers open a page that says what each stat does.
- The ending card has "Start a new game", which asks once more.
- No panel opens while a scene has the hero (`director.holds`).
- A speaker's head stays in the frame whatever the ground (`headroomLook`).

### The tracker's arrow (`src/world/ways.ts`, `ground`'s file: small edits)
- On a trail or a stair it stands 5 m ahead along the path. It used to point
  at the far end, across the bends, and pulled the hero off the path; the line
  then said "Walk to the foot" again. Fitch took for ever; now 4 s.
- At a zipline, lift, riser or vent it stands where that is boarded. In a vent
  it points up; `onLeg` used to call a rising hero fallen. On a dive it points
  down, not at a place under an island.
- With Skimmer and no bell, the way to the Dry Deep is a dive through open
  water. Before, the arrow pointed under the hero's feet.
- A thing is named by what it is, never by its prompt's verb ("Swim to Pick").

### Small edits in other lanes' files
`ways.ts` and its test (ground), `camera.ts` (`shakeK`), `actors.ts`
(`headOf`), `audio/speech.ts` and `audio/engine.ts` (volumes), `subtitle.css`,
`aimFeel.ts` (one line of text), `main.ts`, the throne's radius, three
collectibles' spots, `tools/slot.sh`, `tools/media/adapter.js`,
`tools/bots/story.js`.

## What other lanes must know
- **All:** run `node tools/polish/run.mjs --parts <yours>` before you call
  something done. It queues itself; do not wrap it in `slot.sh`.
- **ground:** `tools/slot.sh node tools/polish/trace.mjs <quest> <step>` shows
  why a route is lost. `game.cam.shakeK` (0 to 1) scales every shake, so new ones must go
  through `cam.shake()`. The routes still lost are under Open.
- **combat:** V2's bosses, against a bot that dodges six times in ten: Rustjaw
  35 s, Scuttle 40 s, Maw 48 s, Cindermaw 6 s (no `boss:start` is sent for
  him, he is an elite), Pearl Warden and Old Hunger not beaten. A freeze must
  stop both drawn bodies: V2's stopped only the simulation.
- **story:** find quest steps by objective, never by number, in tools too.
  Subtitle size is `--sub`; `.nosubs` hides them. `Speech.volume` is a setter
  that also reaches the line being said, and `engine.voiceBus` no longer
  follows the effects slider.
- **land:** `shell_04`, `vista_teeth` and `vista_stormwatch` moved a few metres
  onto ground a hero can stand on.
- `tools/slot.sh` runs a nested call straight on (`DRIFTWOOD_SLOT`).

## Open

Measured at bb856d2 (22 Dec), except the lines marked with the commit they
were measured at. All seven screen checks, the boat, people, errors, the lens
in solids and unwarned hits are clear. These are not:

| Check                         | V2      | Now     | Whose           |
|-------------------------------|---------|---------|-----------------|
| Markers not reached, of steps | 22/65   | 13/61   | ground, screen  |
| Stops on the way there        | 116     | 24      | ground          |
| Stops in bot play             | 9       | 6       | ground, land    |
| Surface inside the near plane | 128     | 18      | ground          |
| Hero and attacker in sight    | 66.1%   | 66.5%   | ground, combat  |
| Shove of the foe (f53785f)    | 1 cm    | 1 cm    | combat, hero    |
| Shove of the hero (f53785f)   | 0 cm    | 0 cm    | combat, hero    |
| Story bosses won (55c8943)    | 4 of 6  | 1 of 5  | combat, screen  |

Bot runs vary: over the last four, 12 to 15 markers, 19 to 25 stops, 3 to 18
near-plane frames and 66 to 76% in sight. A small change is not a trend.

- **Bosses.** Rustjaw was not met in 900 s, so he is not measured. The bot
  starts at the lair, dies there while "resting", and does not get back
  aground at the wreck in time. That is the bot's trip, not known to be a
  fault in the game. Old Hunger's run threw in the bot (mended after it).
  Cindermaw falls in 6 s, as in V2.
- **Near plane:** all 18 frames are on the Gull's deck (mq09).
- **Markers not reached:**
  - The game's, by where they stop (not traced): mq04 step 6 (stuck leaving the wreck at -161, -2.6, 60),
    mq13 step 1 (the walk to Lanternroot, stuck near -48, -175, 82), sq_skull 1
    (in the water under the cove at 80, -4, -63), sq_quarry 1 (no way from
    Lanternroot to the quarry is known), sq_tide_race 2 (stands on a deck 6 m
    over the oyster), sq_lastlight 1 (under the bell, 5 m short).
  - The follower's, probably: mq07 step 1 and mq13 step 3 (it circles on
    Skimmer and runs out of time while diving), mq10 steps 1 and 2 (the
    whirl's ride), mq11 step 4 (hops in the caldera).
  - Not known which: mq04 steps 1 and 2.
- V2's route numbers were taken before the follower measured progress along a
  winding path, so V2 looks somewhat worse there than it was. Its one "no
  marker" was the tool's own staging fault, since mended.
- Standing fire is counted apart from unwarned hits since f53785f. V2 was
  measured without that, and had none anyway.
- `finish` (a fresh save to the ending card) has never been run.
- iPhone safe areas are not measured: a headless window has no notch.

## Traps
- CSS fades run on real time and the polish clock does not: the screen checks
  finish every fade first.
- `MEDIA_ADAPTER.story` cannot go back. Stage the earliest step first.
- A unit test on a made-up marker passed while the real Trench marker, 244 m
  down, had no buoy. Test with the engine's own markers.
- A new line in the chip pushes the notices down (`--chip-h`). Check `rest` in
  the screen part after changing either.

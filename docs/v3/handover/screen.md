# Handover: the `screen` lane

## Done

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
  water (`fromAbove`, `src/ui/mapLogic.ts`), the Trench too, with a red buoy riding over it
  (`src/game/life/buoy.ts`). Under sail the arrow follows the sea lane.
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
- A speaker's head stays in the frame whatever the ground (`headroomLook`).

### The tracker's arrow (`src/world/ways.ts`, `ground`'s file: small edits)
- On a trail or a stair it stands 5 m ahead along the path. It used to point
  at the far end, across the bends, and pulled the hero off the path; the line
  then said "Walk to the foot" again. Fitch took for ever; now 4 s.
- At a zipline, lift, riser or vent it stands where that is boarded.
- With Skimmer and no bell, the way to the Dry Deep is a dive through open
  water. Before, the arrow pointed under the hero's feet.
- A thing is named by what it is, never by its prompt's verb ("Swim to Pick").

## What other lanes must know
- **All:** run `node tools/polish/run.mjs --parts <yours>` before you call
  something done. It queues itself; do not wrap it in `slot.sh`.
- **ground:** `node tools/polish/trace.mjs <quest> <step>` shows why a route is
  lost. `game.cam.shakeK` (0 to 1) scales every shake, so new ones must go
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

@@OPEN@@

## Traps
- CSS fades run on real time and the polish clock does not: the screen checks
  finish every fade first.
- `MEDIA_ADAPTER.story` cannot go back. Stage the earliest step first.
- A unit test on a made-up marker passed while the real Trench marker, 244 m
  down, had no buoy. Test with the engine's own markers.
- A new line in the chip pushes the notices down (`--chip-h`). Check `rest` in
  the screen part after changing either.

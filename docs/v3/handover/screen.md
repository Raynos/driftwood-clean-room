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
  water (`fromAbove`, `src/ui/mapLogic.ts`), with a red buoy riding over it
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
- Settings (`src/ui/settings.ts`): sound, voices on their own slider, look
  speed, shake, text size, subtitles (off, or three sizes), detail, hand, and
  all of the aim lane's rows. The effects slider no longer mutes voices.
- The desktop bar has no dead slots: at the tiller only what works is shown.
- The bag's numbers open a page that says what each stat does.
- The ending card has "Start a new game", which asks once more.
- A speaker's head stays in the frame whatever the ground (`headroomLook`).

## What other lanes must know
- **All:** run `node tools/polish/run.mjs --parts <yours>` before you call
  something done. It queues itself; do not wrap it in `slot.sh`.
- **combat:** the difficulty menu is drawn and waits for a port. Set
  `panels.difficulty = { choices, get, set }` (`DifficultyPort`) where
  `aimPort` is set in `src/ui/panels.ts`. Until then the section is hidden.
- **ground:** `game.cam.shakeK` (0 to 1) scales every shake. New shakes must go
  through `cam.shake()`. Turn over the dive leg by ending a route at the
  surface point: the marker handed to `ways.update` is already up there.
- **story:** find quest steps by objective, never by number, in tools too.
  Subtitle size is `--sub`; `.nosubs` hides them.
- **land:** `shell_04`, `vista_teeth` and `vista_stormwatch` moved a few metres
  onto ground a hero can stand on. Three collectibles is all that moved.
- **story:** `Speech.volume` is now a setter that also reaches the line being
  said, and `engine.voiceBus` no longer follows the effects slider.
- `tools/slot.sh` runs a nested call straight on (`DRIFTWOOD_SLOT`).

## Traps
- CSS fades run on real time and the polish clock does not: the screen checks
  finish every fade first.
- `MEDIA_ADAPTER.story` cannot go back. Stage the earliest step first.

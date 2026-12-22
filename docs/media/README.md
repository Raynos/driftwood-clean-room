# Driftwood Isle media library

Pictures and short videos of the game as it is, organised so an agent
arriving cold can see what the game is, how it looks and plays, and why
it is built that way, before reading any code.

## The game in one paragraph

Driftwood Isle is a single-player game that plays like one zone of an
MMO: a sunny archipelago in a cube about 500 m on a side, under a huge
ringed planet. Kit, a boy in a very small boat, shouts at a storm and
washes up on Driftwood Isle with a driftwood sword; his sister Marin
sailed this way a year ago and never came home for supper. The twist is
that the sea is held up: under a ceiling of water 80 m down lies the Dry
Deep, a dry, glowing world as big as the one above, with island roots
hanging through the water overhead. The zone has three layers (the
islands; the sea with its reefs and the Trench; the Dry Deep), a
planet-driven tide that bares and floods the reefs, a 15-minute day with
a short blue night, and storm fronts. Kit sails his own boat (the
Sandpiper, which becomes a diving bell), swims and dives, rides Skimmer
the manta, takes ziplines, root lifts, risers and vents, and fights with
a sword, an anchor, a trident, a harpoon, a two-barrelled flintlock and
a blunderbuss, on land and under water. Levels 1 to 20 come through
thirteen main quests, told in voiced lines and short cutscenes, and side
quests, bounties and happenings, with three mini dungeons (the Marigold,
the Maelstrom, the Sunken Palace) and Old Hunger at the end. It is phone
first (portrait and landscape touch HUDs) with a desktop HUD, third
person with first person for ranged weapons, built in TypeScript with
three.js and Rapier, no server. The brief is `README.md`, the zone spec
`ZONE-DESCRIPTION.md`, the story `docs/v3/story/STORY.md` and the design
`docs/DESIGN.md`.

## How it is organised

Each folder has a README that shows its pictures inline. Every caption
says what is in the frame, where it is in the game (a place,
coordinates, or how to reach it) and why it is like that, pointing at
the doc or code that holds the reason. Where something is weak, the
caption says so and starts "Weak:".

| Section                         | What is in it                         |
|---------------------------------|---------------------------------------|
| [zone/](zone/README.md)         | Every place, above and below the sea  |
| [golden/](golden/README.md)     | Fixed golden frames, HUD off          |
| [hud/](hud/README.md)           | The HUD in three layouts; every panel |
| [combat/](combat/README.md)     | Weapons, enemies, elites, bosses      |
| [features/](features/README.md) | One showcase per system               |
| [clips/](clips/README.md)       | Gameplay videos, 10 s or less         |
| [trailer/](trailer/README.md)   | The 30 s and 45 s trailers            |

In all: 194 stills (zone 66, golden 20, HUD 25, combat 39, features
44), each shot in portrait, landscape and desktop (582 takes), 24
clips with their posters, the 30 s trailer in three files (the master, a
web copy and a silent loop) and the 45 s one; about 172 MB.

**Spoilers.** Three stills in features/ (they open with "Spoiler")
and the clip `story-somebody` show who is on the Throne of Tides, and
how the story ends. The 45 s trailer shows who is on the
Throne, too.

**Reading a caption.** It describes the widest frame, the desktop one.
Portrait and landscape show the same moment through their own lens, so
something at the edge may be out of the picture there.

## What is not here yet

- Whale Song, one of the happenings: three lenses on its place in the
  sea showed no whale. The event moves a point through the water
  (`quests.whale()`) that no renderer draws.
- Stills staged on the Stepping Sands: most weapon and roster stills
  are on that flat bar of sand at low water, not where each enemy
  lives, because it is the one wide, flat, open arena; the captions
  say where each band lives in play.
- A few stills are weak and say so ("Weak:" opens the caption): the
  frame is true, but its subject is small, dark or partly hidden.
- The play-test bots (`tools/bots`, `tools/playbot.js`) run on
  wall-clock timers and would race in stepped clips, so nothing here
  uses them.
- Sound in the clips: clips are silent by spec, the talking ones too;
  their subtitles carry the words. The trailer has the game's own
  voices, theme and effects.

## Below the floor

None. Every section is at or above its floor.

## Hooks added

None. Everything is driven from the page through the game's own
handle (`window.__dw`) and a flag that already existed: `?nt` skips
the title card and intro. What the game has no switch for
is done page-side in `tools/media/adapter.js`, and none changes play:

- The story keeps quiet: stepping the quests by script would start every
  cutscene, boss entrance and spoken line on the way, over the shot. The
  adapter wraps `director.play` and the `said:` flags so they stay off
  unless an item asks (`scenes: true`, `cues: true`, or `A.scene()`,
  which runs one of the game's cutscenes to a chosen second).
- Render tier: the pages all look like a phone to the game, so the
  adapter names the tier, `?tier=phone` for portrait and landscape and
  `?tier=desktop` for desktop and the trailer.
- The map (`A.charted`): the hero is teleported from quest to quest, so
  the map would know only where he stood; the adapter lifts the fog
  along the way a player would have come and marks those places found.
- Storm: the adapter calls the game's own storm-front starter
  (`setPieces.startFront`) to put a front over the shot and holds it;
  natural fronts are pushed out of the way.
- Quality: the game picks one tier for phone and desktop alike, and
  its settings panel's graphics detail is already at full, so the
  adapter sets that setting from the page; no `?q` flag is needed.
- God mode: the adapter keeps the hero's health at or above 85% each
  frame and wraps damage mitigation; the hero cannot die (except the
  death-screen still, which kills him on purpose).
- The fixed clock drives the sim: the game runs a fixed-step
  accumulator off the frame time, so the adapter snaps that
  accumulator each frame to exactly one 1/60 s step; with the page's
  fixed 60 Hz clock, every stepped frame advances the sim by exactly
  one step and clips are smooth. The HUD's toast and banner timers
  (`setTimeout`) are moved onto the same clock.
- Clean world (`A.clean(true)`, used by the trailer's `t30-` shots): the
  world-space HUD drawn into the canvas is hidden. The adapter wraps `actors.update` to hide the foe health bars and the
  NPC quest markers after each update, hides the combat marks, and
  drops ground telegraphs (`vfx.telegraph`, which also draws cannon and
  lightning warnings). `A.clean(false)` puts them back. Play is
  unchanged: only what is drawn.
- Zipline grip (in clean mode): the game hangs the hero's feet 1.9 m
  under a zipline cable, which leaves the raised hands a head short of
  it, with the sword in hand through the hair. The adapter wraps the
  hero view's `update` and, while riding, lifts the drawn body until
  the hands meet the cable and hides the sword. The sim is untouched.
- Two more switches for the `t30-` shots, both drawing only:
  `A.noCables()` folds the zipline cables and root-lift lines away (the
  zipline shot keeps them), and `A.sheathe()` draws the hero with no
  blade in hand. In clean mode a warm-air vent no longer spins the
  drawn body.
- `A.pose(from, to, face)` draws one of the hero's moves with another's
  pose (the vent's riding pose hides his face behind his arms).
- The trailer's card (`trailer.cards.logo30`): the game's logo over
  Halo Atoll and Emberpeak at golden hour, the tag line and
  the three verbs on dark plates so they read over sand and leaves.

## How it was shot

Everything was shot from a production build of the game, served locally,
on 2026-12-22:

| What                                  | Commit         |
|---------------------------------------|----------------|
| Desktop stills (`-d`) and scene clips | `a7e9b133`     |
| Portrait and landscape stills         | `a7e9b133`     |
| Phone clips                           | `a7e9b133`     |
| The trailer                           | `a7e9b133`     |

- **Stills** are shot three times, once per layout, each with that
  layout's own HUD: 402x874 portrait and 874x402 landscape (both
  rendered at device ratio 2 and scaled down), and 1440x900 desktop,
  JPEG quality 80. Golden frames keep the HUD off in all three. A
  lens that frames badly in one layout gets a per-view override in
  `tools/media/shots.js` (`p`, `l` and `d` keys); the caption's
  "where" says when a take differs. Each section README shows a
  still's three takes in one row; click a take for its full size.
- **Clips** are frame-stepped: the page runs on a fixed 60 Hz clock
  (`tools/media/init.js`), the shooter freezes the game every two
  simulation frames, takes a screenshot and thaws it, and ffmpeg
  assembles the frames at 30 fps (libx264, CRF 38, `+faststart`, no
  audio). CSS animations are paused with the game between frames,
  the game's fixed-step sim takes one step per frame, and the HUD's
  timers run on the same clock.
- **The trailer** is recorded the same way at 1920x1080 with the HUD
  off and cut to the game's own theme, with its recorded voice lines,
  then mastered over a layer of booms, risers and hits (`tools/media/trailer/design-30.json`).
- Every shot starts from a fresh save with `?media&nt` (the title card
  with `?media` alone), full graphics detail, a seeded RNG, natural
  spawns and natural storm fronts off, and the tide held high unless
  the shot says otherwise. Most stage the scene directly: the main
  quest is stepped to the right quest through the game's own quest
  engine, the hero is given that stage's gear and teleported, the hour
  and weather are set, enemies are spawned, the hero cannot die and
  the camera is held. Some use the game's own set pieces instead (the
  Grinning Gull and its crew, the diving bell, the Maelstrom, the
  finale). That is staging, not play: the frames show what a player
  would see at that moment, but the moment was set up by script.

## Re-shooting it

The scripts are in `tools/media/` (its `README.md` lists each file).

```sh
# 1. build a committed HEAD in a scratch copy, outside the repo
mkdir -p "$TMPDIR/media-build"
git archive HEAD | tar -x -C "$TMPDIR/media-build"
ln -s "$PWD/node_modules" "$TMPDIR/media-build/node_modules"
(cd "$TMPDIR/media-build" && npx vite build)
node tools/media/serve.mjs --dir "$TMPDIR/media-build/dist" \
  --out "$TMPDIR/media-frames" --port 5211 &

# 2. shoot (one agent-browser session, closed at the end)
node tools/media/shoot.mjs list            # every id
node tools/media/shoot.mjs zone/ hud/bag   # sections and/or ids
node tools/media/shoot.mjs --view d zone/  # one view of a section
node tools/media/shoot.mjs all             # everything

# 3. captions: edit shots.js / clips.js after looking, then
node tools/media/readme.mjs

# 4. the trailer, all of it: records its 13 shots and the card, then the
#    score, the cut, the sound design, the review, the web copy and loop
AUDIO_PORT=5232 node tools/media/shoot.mjs --url http://127.0.0.1:5211 \
  --workers 2 trailer
#    again from the same frames, after a change to the edit or the sound
node tools/media/trailer/make.mjs --from "$TMPDIR/media-frames"

# 5. check, then clean up
node tools/media/check.mjs
kill %1; rm -rf "$TMPDIR/media-build" "$TMPDIR/media-frames"
```

A run of 70 takes with two workers is fine: each worker's browser is
closed and opened again every 40. Shoot one view of a section at a time
(`--view d zone/`), so a bad lens is found before it is shot three times.

The trailer's files change only when its review passes; its strips are
in `tmp/trailer-make/review`. Add `--out tmp/try` to step 4 to try it
away from this folder. `render.mjs` starts its own Vite server on
`AUDIO_PORT` with a cache of its own (`node_modules/.vite-media-audio`);
delete that folder after.

Judge every picture before committing it: reject a black or loading
frame, a clipped hero, debug overlays, or a frame that does not show
what its caption says.

Sizes: this folder is in git, so keep stills at phone resolution (JPEG
q80), clips under about 3 MB each, and the whole folder under 150 MB.
The trailer runs at about 10 Mbps so water, foam and particles never
block. `tools/media/floors.json` (`trailers.files`) caps the master at
45 MB, the web copy at 24 MB and the loop at 8 MB.

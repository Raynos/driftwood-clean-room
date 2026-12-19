# Driftwood Isle media library

Pictures and short videos of the game as it is, organised so an agent
arriving cold can see what the game is, how it looks and plays, and why
it is built that way, before reading any code.

## The game in one paragraph

Driftwood Isle is a single-player game that plays like one zone of an
MMO: a sunny archipelago in a cube about 500 m on a side, under a huge
ringed planet. The hero washes up on Driftwood Isle with a driftwood
sword. The twist is that the sea is held up: under a ceiling of water
80 m down lies the Dry Deep, a dry, glowing world as big as the one
above, with island roots hanging through the water overhead. The zone
has three layers (the islands; the sea with its reefs, kelp and the
Trench; the Dry Deep), a planet-driven tide that bares and floods the
reefs, a 15-minute day with a short blue night, and storm fronts. The
hero sails her own boat (the Sandpiper, which becomes a diving bell),
swims and dives, rides Skimmer the manta, takes ziplines, root lifts,
risers and vents, and fights with a sword, an anchor, a trident, a
harpoon, a two-barrelled flintlock and a blunderbuss, on land and
under water. Levels 1 to 20 come through thirteen main quests (The
Tide Crown) and side quests, bounties and happenings, with three mini
dungeons (the Marigold, the Maelstrom, the Sunken Palace) and Old
Hunger at the end. It is phone first (portrait and landscape touch
HUDs) with a desktop HUD, third person with first person for ranged
weapons, built in TypeScript with three.js and Rapier, no server. The
brief is `README.md`, the zone spec `ZONE-DESCRIPTION.md` and the
design `docs/DESIGN.md`.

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
| [trailer/](trailer/README.md)   | The 30 s trailer, with sound          |

In all: 155 stills (zone 56, golden 20, HUD 25, combat 32, features
22), each shot in portrait, landscape and desktop (465 takes), 19
clips with their posters, and one trailer in three files (the master, a
web copy and a silent loop); about 154 MB.

## What is not here yet

- The Emberpeak caldera: every lens on it (the game's camera, a lens
  from above, one from the rim) showed the cone as a red rock wall or
  the inside of the crater with nothing to read, so zone/ has the
  volcano from the sea and the landing instead. A lens tuned to the
  summit shrine would fill the gap.
- Some stills tried and dropped, each because the frame did not show
  what the caption would claim: the dodge roll (the hero stood beside
  the deckhand, no roll), the Ghost Tide (a bush filled the lens, no
  ghosts), the lighthouse beam from the sea (murky water, no beam),
  low-tide treasure (no dig spot showed), a pirate raid (no raiders
  arrived in time), the Driftwood Root Lift (the hero a speck in the
  root column) and Whale Song (no whale in frame). A riser clip was
  dropped too: the hero never reached the column in the stepped run;
  features/ has the riser as a still.
- Several bosses and elites read small or hidden in their stills
  (Greatmaw, Cindermaw, the Mother of Lures, Bosun Rustjaw, the Hollow
  Stalker); their
  captions start "Weak:". Lenses framed on each lair
  would do better than the game's follow camera.
- Stills staged on the Stepping Sands: most weapon and roster stills
  are on that flat bar of sand at low water, not where each enemy
  lives, because it is the one wide, flat, open arena; the captions
  say where each band lives in play.
- The play-test bots (`tools/bots`, `tools/playbot.js`) run on
  wall-clock timers and would race in stepped clips, so nothing here
  uses them.
- Sound in the clips: clips are silent by spec. The trailer carries the
  game's own score and effects, rendered offline.

## Below the floor

None. Every section is at or above its floor.

## Hooks added

None. Everything is driven from the page through the game's own
handle (`window.__dw`) and a flag that already existed: `?nt` skips
the title card and intro. The three things the game had no switch for
are done page-side in `tools/media/adapter.js`, and none changes play:

- Storm: the adapter calls the game's own storm-front starter
  (`setPieces.startFront`) to put a front over the shot and holds it;
  natural fronts are pushed out of the way.
- Quality: the game picks one tier for phone and desktop alike, and
  its settings panel's graphics detail is already at full, so the
  adapter sets that setting from the page; no `?q` flag is needed.
- God mode: the adapter keeps the hero's health at or above 85% each
  frame and wraps damage mitigation; the hero cannot die (except the
  death-screen still, which kills her on purpose).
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

The stills and clips were all shot from the production build of commit
`1151cc4`, the V2 remaster, served locally, on 2026-12-08. The trailer
was shot the same way from commit `3e8cef4` on 2026-12-18.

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
  assembles the frames at 30 fps (libx264, CRF 32, `+faststart`, no
  audio). CSS animations are paused with the game between frames,
  the game's fixed-step sim takes one step per frame, and the HUD's
  timers run on the same clock.
- **The trailer** is recorded the same way at 1920x1080 with the HUD
  off, cut on a 120 bpm grid, scored offline from the game's own audio
  code (`tools/media/trailer/audio.ts`), and mastered over a layer of
  booms, risers and hits (`tools/media/trailer/design-30.json`).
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

# 4. the trailer, all of it: records its 16 shots and the card, then the
#    score, the cut, the sound design, the review, the web copy and loop
AUDIO_PORT=5232 node tools/media/shoot.mjs --url http://127.0.0.1:5211 \
  --workers 2 trailer
#    again from the same frames, after a change to the edit or the sound
node tools/media/trailer/make.mjs --from "$TMPDIR/media-frames"

# 5. check, then clean up
node tools/media/check.mjs
kill %1; rm -rf "$TMPDIR/media-build" "$TMPDIR/media-frames"
```

Shoot at most about 40 takes in one run (about 13 stills in three
views): past that the browser has stalled on this machine; split a
long section into several runs.

The trailer's files change only when its review passes; its strips are
in `tmp/trailer-make/review`. Add `--out tmp/try` to step 4 to try it
away from this folder. `render.mjs` starts its own Vite server on
`AUDIO_PORT` with a cache of its own (`node_modules/.vite-media-audio`);
delete that folder after.

Judge every picture before committing it: reject a black or loading
frame, a clipped hero, debug overlays, or a frame that does not show
what its caption says.

Sizes: this folder is in git, so keep stills at phone resolution (JPEG
q80), clips under about 3 MB each, and the whole folder under 160 MB.
The trailer runs at about 10 Mbps so water, foam and particles never
block. `tools/media/floors.json` (`trailers.files`) caps the master at
45 MB, the web copy at 24 MB and the loop at 8 MB.

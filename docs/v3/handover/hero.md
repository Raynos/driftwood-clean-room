# Handover: the hero lane

Kit, the V3 hero, is the default (Jake's pick; the coordinator's go on
12-22). `?hero=old` brings V2's back, and so does a failed download.
Method and costs: `docs/v3/CHARACTER-METHOD.md`. Frames and strips:
`docs/v3/art/hero/v3/` (`lab-` from `?charlab=hero`, `game-` from the real
game). A fresh reviewer has still to judge him.

## Done

- `7e25ded`: the whole path with a plain figure (`?hero=v3&body=plain`).
- `05b3262`: the boy of sheet B, sculpted, painted, with a drawn face.
- `86492f0`: swim clips on `player.swim.motion`, the manta seat, his palette.
- `253ea50`: second pass against the sheet: head sunk, shoulders sloped, hair
  from 15 big wedges, larger eyes, scarf knotted on the shoulder. Measured at
  equal height the sheet's boy is 5.8 heads tall and his face was already as
  wide as ours, so the head grew 6%, not 10 to 12.
- Default since the budget held (`tools/look/budget.mjs`, old hero to new):
  phone camp 217 draws both, 641k to 653k triangles; worst phone view 250 and
  715k; worst desktop view 313 and 1.47M. His update costs 0.15 ms, V2's 0.05.
- 72 clips, 13 expressions, 10 mouth shapes, six weapons held and stowed, feet
  planted on slopes, hair, scarf, rope, pouch and pack on springs.

## For other lanes

- **aim:** his colours are in `src/render/chars/palette.ts` (`HERO_PALETTE`):
  skin `efa772`, sleeve `e7d0a9` with `c2a078` folds and `d08f2a` thread, wrist
  band `e6b03a` with `8e5714` engraving. The build writes that file from the
  paint, so import it, do not copy it. The sleeve is a short rolled one: a
  first-person forearm is bare skin with the gold band at the wrist.
  The clips read stroke, effort, bank, pitch, dash, haul, sinceIn, sinceUp,
  sinceDive and inBy. `skim`, `current` and `carried` have no clip of their own.
- **combat:** a clip's `wind` and `hit` marks are stretched to your phases, so
  timings can change freely. Names map in `ATTACKS` in `animator.ts`.
- **story:** speech drives the mouth (`src/render/chars/lips.ts`). It reads
  loudness from `engine.voiceBus` with one analyser and picks shapes from the
  words; a line with no recording is mouthed at reading pace. It sets
  `game.hero.say` and `game.actors.speaking`; you need call nothing.
- **My edits in shared files:** `src/main.ts` (`?charlab`, `attachLips`),
  `src/game/game.ts` (loads the kit, builds `HeroV3`, passes `swim`),
  `src/render/hero.ts` (two optional members), `src/audio/speech.ts`
  (`secs(id)`), `src/render/actors.ts` (`speaking`),
  `src/render/models/humanoid.ts` (`mouth`).

## Open

- The scarf tail can still dip into the shirt when he swims with arms ahead.
- The hands do not meet the exact ledge height in a haul (`haulHeight` unread).
- The `climb` clip is made but the game has no climbing state to play it.
- The atlas is WebP, not KTX2: over the 1 MB aim in GPU memory.
- A fresh reviewer has still to judge him.

## Traps

- `game-player` "per-step cost" is a wall-clock test: it fails on a busy Mac.
- The haul scene starts the game's own ledge move directly; swimming at that
  dock by key did not start it from where the scene stands.

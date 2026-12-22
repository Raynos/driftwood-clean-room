# Handover: the hero lane

The V3 hero is in the game behind `?hero=v3`. Without it nothing here is
fetched. Method and costs: `docs/v3/CHARACTER-METHOD.md`. Frames and strips:
`docs/v3/art/hero/v3/` (`lab-` from `?charlab=hero`, `game-` from the real
game; swim and weapons on the phone tier too). Nobody has judged him blind yet.

## Done

- `7e25ded`: the whole path with a plain figure (`?hero=v3&body=plain`).
- `05b3262`: the boy of sheet B, sculpted, painted, with a drawn face.
- This commit: swim clips on `player.swim.motion`, the manta seat, his palette.
- 72 clips, 13 expressions, 10 mouth shapes, six weapons held and stowed, feet
  planted on slopes, hair, scarf, rope, pouch and pack on springs.

## For other lanes

- **aim:** his colours are in `src/render/chars/palette.ts` (`HERO_PALETTE`):
  skin `f4b688`, sleeve `ecd9b7` with `c2a078` folds and `d08f2a` thread, wrist
  band `e6b03a` with `8e5714` engraving. The build writes that file from the
  paint, so import it, do not copy it. The sleeve is a short rolled one: a
  first-person forearm is bare skin with the gold band at the wrist.
  The clips read stroke, effort, bank, pitch, dash, haul, sinceIn, sinceUp,
  sinceDive and inBy. `skim`, `current` and `carried` have no clip of their own.
- **combat:** a clip's `wind` and `hit` marks are stretched to your phases, so
  timings can change freely. Names map in `ATTACKS` in `animator.ts`.
- **story:** `game.hero.say('AA')` shows a mouth shape on `HeroV3`; nothing
  calls it yet.
- **My edits in shared files:** `src/main.ts` (`?charlab`), `src/game/game.ts`
  (loads the kit, builds `HeroV3`, passes `swim`), `src/render/hero.ts` (one
  optional field).

## Open

- Hair: the sheet sweeps clearly to his left with a parted fringe. His is
  shaggy all round, and heavy in profile. Three tries spent; needs fresh eyes.
- The scarf tail can still show through the shirt under a raised left arm.
- The hands do not meet the exact ledge height in a haul (`haulHeight` unread).
- The `climb` clip is made but the game has no climbing state to play it.
- The atlas is WebP, not KTX2: over the 1 MB aim in GPU memory.
- Speech does not drive the mouth yet. No blind comparison has been run.

## Traps

- `game-player` "per-step cost" is a wall-clock test: it fails on a busy Mac.
- The haul scene starts the game's own ledge move directly; swimming at that
  dock by key did not start it from where the scene stands.

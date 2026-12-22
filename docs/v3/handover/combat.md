# Handover: the `combat` lane

## Done

| Commit    | What                                                      |
|-----------|-----------------------------------------------------------|
| `adf0001` | The honest bot (`src/sim/combat/fairbot.ts`)              |
| `47e98c9` | Freeze on both bodies, camera-facing swings, counters,    |
|           | swap strikes, breaks, finishers, difficulty, fair hits    |
| `6e3a64d` | A flaw in the bot fixed, bosses retuned, real-input bot   |
| `5a75f00` | The guns' rhythms and finishers, elite nameplates,        |
|           | trails and moth dust that warn                            |
| `e962420` | Nobody is thrown off the Gull; she slows for corners      |
| `a4a1c14` | Her captain's marks, shots and fires sail with her; Maw,  |
|           | Scuttle, the Warden and hard retuned                      |

Win rates in the message of `47e98c9` are void: the bot had a flaw.

## How the bosses stand on normal

Real inputs, 10 runs each at skill 0.6, three coconuts a try. No hit landed
during a camera shot in any of them. Scuttle was run 20 times, on his ship.

| Boss            | First try | Within 3 | Winning try, s |
|-----------------|-----------|----------|----------------|
| Rustjaw         | 8         | 10       | 127-148        |
| Captain Scuttle | 7 of 20   | 20 of 20 | 139-156        |
| Admiral Maw     | 9         | 10       | 123-156        |
| Pearl Warden    | 9         | 10       | 118-268        |
| Old Hunger      | 3         | 10       | 40-158         |

Old Hunger keeps the phase reached, so a winning try can be short; a whole
fight takes 149 to 191 s.

Hard, headless, 20 runs each, won within 3 tries. The Warden is barely harder
than on normal; turn her up if hard should bite everywhere.

| Boss            | Skill 0.6 | Skill 0.8 |
|-----------------|-----------|-----------|
| Rustjaw         | 9         | 19        |
| Captain Scuttle | 9         | 20        |
| Admiral Maw     | 14        | 20        |
| Pearl Warden    | 20        | 20        |
| Old Hunger      | 18        | 19        |

Easy: 20 of 20 on the first try for each at skill 0.6 and 0.3 (Scuttle, on his
ship: 12 of 12 at 0.3).

## Not done
- `*.counter`, `*.swap` and `*.finisher` have no clips of their own (`hero`).
- The break meter is not on the HUD (`screen`).
- The hero still went over the Gull's side once in 20 real-input runs (never in
  84 headless ones). Cause not found: the seed did not repeat it. A knock cannot
  do it, their own jump can. `real-boss.js` now prints what came just before
  (`how`).
- Cinder crabs and gull corsairs on slopes are left out of the balance test: the
  headless bot and the foe stand off there. Not looked at with real inputs.

## How to measure

- `npx tsx tools/bots/duel.ts pearlWarden --n 40 --skill 0.6`: headless, the
  game's own body, sword and foes. Also `camps`, `camps:sandCrab`,
  `--elite swift`, `--difficulty hard`, `--trace`.
- `DW_PORT=... tools/slot.sh tools/bots/real-boss.sh pearlWarden 10 0.6`: the
  live game through its real buttons, with eyes of its own.
- **The headless bot is the stronger player**: it knows when each blow lands.
  Trust it for comparing two versions, the real-input one for whether a boss is
  fair.
- `tools/bots/frames.js`: a fight as a sheet of single frames.

- Captain Scuttle is fought on his real ship by both bots. A test on the beach
  told us nothing about him.

## What other lanes must know

### `ground`
- I edited your `player.ts`: `ride` is the speed of the deck the hero left, kept
  until they land. In the air `vel` is their own speed, as it is on deck. Before,
  a jump took the ship's speed twice and air drag then ate it.
- While the Gull sails, `Physics.sync` steps every collider on the island each
  tick (`dirty` is set by her moving). It was 31 of the 40 s of three headless
  fights. Worth a look for frame time.
- A lap of the Gull's route takes 89 s now, was 72 s (`gullSpeedAt`).


### `hero`: timings
- `src/data/moves.ts` is the one table: wind-up, active, recovery, when the
  feet are free, when the next press or the stick cuts in. Its header says what
  a clip must do. `src/data/gunplay.ts` has the guns' numbers.
- The blow lands, and both bodies freeze (60 ms light, 120 ms heavy), at
  `CONTACT[anim]` of the way through phase 1, not at its end.
- Moves with an id of their own but no clip of their own: `*.counter`,
  `*.swap`, `*.finisher`. They borrow the string's poses.

### `screen`
- Difficulty: `game.combat.setDifficulty('easy' | 'normal' | 'hard')`, names
  and blurbs in `src/data/difficulty.ts`. Your menu already calls it. It may
  change in mid-fight.
- Not on the HUD yet: the break meter, `enemy.vars.brk` (0..1),
  `vars.broken` (1..0, time left to finish it), `vars.open` (a boss has
  over-committed). The hero's rhythm: `actions.fighter.rhythm` (0..3),
  `counterT`, `swapCd`.
- I added to your `hud.ts` and `hud.css`: the `now` and `hot` ammo pips and the
  Elite tag.

### `aim`
- `aim.gun` (`src/game/combat/gunplay.ts`) holds the clip, the reload and what
  each shot is worth. `clip` and `reloadT` on `Aim` are now read-only. The
  blunderbuss pattern is wider (0.05 to 0.2, was 0.15).

### `story`, `land`
- No plank within 40 m of Old Pincer: `tests/combat-rules.test.ts` checks.
- `combat.scene = true` stops every foe and all harm; `game.ts` sets it while a
  camera shot plays.

## Traps
- Aboard the Gull a point kept in world space is left behind at 6 m/s. Use
  `combat.carryMarks` or keep the `pos` object of the `enemy:telegraph` event,
  which moves with her.
- A test hero or bot that gains levels between runs makes a boss look easy.
- Never key a bot's "did it notice?" on a time that drifts: each change is
  another chance to notice.

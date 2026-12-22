# Driftwood Isle: where it stands and what is next

## Where it stands (22 December 2026)

V3 is closed. The game is `27afe6dc`; later commits are documents only.

- The story plays from the storm to the supper: 13 main quests, 505 recorded
  lines, 13 music tracks, every cutscene.
- Outside scores: Graphics 8.1, Zone 8.1, Game 7.9, Animation 8.1, UI 8.2,
  Polish 7.3. The aim was 9 in every row, so V3.1 has plenty to do.
- 1,751 tests pass, 3 are skipped.
- The test player has reached the end card on that day's builds, on desktop and
  by touch, but never on `27afe6dc` itself.
- Nobody has played it on a real iPhone.

## What to do next, in this order

1. **Jake's iPhone notes.** They go above everything. The five minute test is
   `docs/v3/IPHONE-TEST.md`.
2. **The whistle in Port Barnacle's harbour.** The boat never comes within
   reach on the harbour floor. Cause and fix are in `docs/V3.1.md`.
3. **The camera in three boss fights** (Scuttle, Cindermaw, the Pearl Warden):
   the lowest row, at 6.5. Copy what Rustjaw's fight does.
4. **One whole phone run to the end card** on the very build that ships.
5. **The rest of `docs/V3.1.md`,** worst first.

## How to run it

```sh
npx vite build
npx vite preview --host <tailscale address> --port 5480 --strictPort
```

Add `?fp=a`, `?fp=b` or `?fp=c` for the three first-person feels. Jake has not
picked one yet.

```sh
npx tsc --noEmit
tools/slot.sh npx vitest run --maxWorkers=5 --hookTimeout=120000
tools/slot.sh node tools/bots/road.mjs --name r1 --form portrait --seed 1
```

The last one plays the whole game from a fresh save with real input. It leaves
a log, a ledger, a save after each quest and pictures in `tmp/road/<name>/`.

## Worth knowing

- **When the test player stalls, read its trace before touching the game.** On
  the last day three stalls were real faults (the Gull's rail, the phone's
  whistle in a fight, the harbour whistle). The rest were its own bad
  wayfinding.
- **A stall needs the same seed to prove a fix:** `--seed` with
  `--save tmp/road/<run>/after-<quest>.json --until <the quest after>`.
- **Two runs at once need two worktrees.** They share a build folder, and one
  breaks the other.
- **`tools/bots/trapsweep.ts --box x0,z0,x1,z1`** tells a real trap from a slow
  spot in under a minute.
- **Freeze, then stop.** Each late fix cost another round of test runs.
- Heavy jobs go through `tools/slot.sh`, six at a time.

## Where things are

| What                              | Where                             |
|-----------------------------------|-----------------------------------|
| Everything left to do             | `docs/V3.1.md`                    |
| The plan, Jake's decisions, ending| `docs/V3-MASTER-PLAN.md`          |
| Final scores                      | `docs/v3/REVIEW-SECOND.md`        |
| Codex's review                    | `docs/v3/REVIEW-CODEX.md`         |
| Notes from each part of the build | `docs/v3/handover/`               |
| Story and script                  | `docs/v3/story/`, `src/story/`    |
| Voices and music, how to remake   | `tools/voice/`, `tools/music/`    |
| The trailer                       | `docs/media/trailer/`             |
| V2's notes                        | `docs/handover/NEXT-V2.md`        |

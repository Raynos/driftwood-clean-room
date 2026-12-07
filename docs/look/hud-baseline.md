# HUD check: the baseline

> Run by lane H (Claude Opus 5.5), 2026-12-07, at `f9fa6ba` (the HUD as
> at round 1) with `tools/hud-check.mjs`. Lane U's work list; not fixed
> here.

The check reads `#ui`'s DOM in three layouts, at rest (12 s after
arriving at the camp fire, notices gone) and in a fight (two sand crabs
biting on the drained Stepping Sands). It fails on overlaps, more than
7 thumb buttons, a box in the clear middle (30-70% across, 22-75% down,
the interaction prompt excepted) and touch targets under 44 CSS px.

## Failures today

| Layout          | State | Failure                                   |
|-----------------|-------|-------------------------------------------|
| 402x874 touch   | both  | small: menu buttons B, J, Esc are 30 px   |
| 402x874 touch   | fight | middle: the notice lane (tip toast), y 28% |
| 874x402 touch   | both  | small: menu buttons B, J, Esc are 32 px   |
| 874x402 touch   | fight | middle: the notice lane reaches y 22%     |
| 1440x900        | both  | middle: "Click to play" chip at 50%, 62%  |

Seen in earlier runs of the same states (timing-dependent, so not in
every run; they are real):

| Layout          | Failure                                            |
|-----------------|----------------------------------------------------|
| all three       | middle: the Discovered / Level Up / Quest banner,  |
|                 | full width, 84 px tall at 33-37% down, over play   |
| 874x402, desk   | overlap: the notice lane's box over the minimap    |
|                 | (its container is full width; pills may not touch)|

Passing today: no overlaps between resting boxes, 5 thumb buttons on
touch at rest and in a fight (attack, jump, skill, dodge, potion; 6
with "down" in water), every thumb button 44 px or more.

## Run it

Serve the game (`npx vite --port 5391`), then
`node tools/hud-check.mjs --url http://localhost:5391/ --out <dir>`;
it exits 1 on any failure and saves a shot per layout and state.

# Handover: feel (how a blow looks and lands)

Rules, timings and boss fairness are in `combat.md`. This is what the eye and
the ear get. Numbers at the end.

## Where things are

| File                           | What                                       |
|--------------------------------|--------------------------------------------|
| `src/render/fx/recoil.ts`      | the shove of a struck body; boss shudder   |
| `src/render/fx/deaths.ts`      | how each kind of foe goes; dropped weapons |
| `src/render/actors.ts`         | applies both; bars; the "finish it" mark   |
| `src/game/combat/moments.ts`   | counter, swap, break, finisher: light      |
| `src/audio/sfx.ts`             | their sounds, and nine deaths' sounds      |
| `src/render/chars/animator.ts` | `atkId` picks a move's own clip            |
| `tools/bots/fights.mjs`        | any fight as a sheet of single frames      |

## Weight

- Only the **drawn** body moves. The simulation, the reach of the next blow
  and the bots know nothing of it. The hero's too; the camera stays put.
- A blow snaps the body back during the freeze, slides it on after, and brings
  it home. Size comes from the move's `knock` and the foe's `massOf`. Before
  it moves, `roomIn` looks for walls and drops along the way and cuts it.
- A boss does not move: `Shudder` rocks the struck part.

## Kills

- `deathFor` picks by the foe's `look`, then its archetype. A new common foe
  gets a sensible death from its archetype; give it a row by `look` for more.
  Bosses are left alone (`deathFor` is for common foes).
- The last foe of a fight holds a beat longer and goes at 0.45 speed.

## The big moves

- Nine hero clips: `sword|anchor|trident` + `_counter|_swap|_finisher`, in
  `tools/blender/chars/clips_hero.py`. Build:
  `python3 tools/blender/chars/hero_build.py <out> --clips`. Never merge
  `hero.clips.glb`: rebuild it.
- The three guns finish in first person, so they have effects and no clip.
- **Trap:** the pose does not follow the wind-up one to one: `CONTACT` in
  `src/data/moves.ts` says how far through its strike the clip is when the
  blow lands. A slam was at 0.85, with a long clip still overhead; it is 0.97.
- `PT.ring` faces the lens: its size is its height on screen. Keep it under
  1.7 m, or it is larger than the swing.
- Pellets that land in one frame are one flash and one number.

## Break meter

A thin strip under the foe's bar (under the name on a boss frame). When it is
full, a mark stands over the foe, its ring running out with the time left
(1.3 beats a second). Attack and fire buttons turn gold in reach of it, cyan
while a counter is waiting.

## The Warden on hard

`Warden.fierce`: she turns and charges back through, and from the second phase
her tail is followed by the pearl. Normal's lists are untouched.

## The moving Gull

`World.step()` walks every collider of the island in JavaScript to list new
and removed ones; that was 95% of its cost. When only platforms moved,
`Physics.sync` runs the same pipeline step without the walk. Adding or
removing a collider still takes the whole step.
`tests/physics-moving.test.ts` holds both to the same answers.

## Tools

- `tools/slot.sh node tools/bots/fights.mjs crab finish --from 60 --every 3`;
  names are at the top of the file; sheets go to `tmp/feel/fights/`.
- `tools/polish` hits: "shove" is now measured on the drawn body, with the
  simulated part beside it; strips are consecutive frames.

## Numbers

| What                                   | Before     | After     |
|----------------------------------------|------------|-----------|
| Shove of a struck foe                  | 1 cm       | 27 cm     |
| Shove of the struck hero               | 0 cm       | 35 cm     |
| Screen faults (all kinds)              | 0          | 0         |
| A tick of the moving Gull (median)     | 0.86 ms    | 0.044 ms  |
| Warden on hard, won within 3 (0.6)     | 19 of 20   | 14 of 20  |
| Finisher's loudness (0.1 s rms)        | 0.40 *     | 0.25      |

\* The first draft of the new sound. A spoken line is 0.24 in the middle of 40
measured, 0.15 to 0.36. Blows also drop to half while anybody speaks.

Bosses on normal, headless, 20 runs each at 0.6: all five within three tries
every time. Real inputs, 4 runs each: Scuttle (on the sailing Gull, nobody
overboard), the Warden and Rustjaw all within three. Maw and Old Hunger were
not rerun with real inputs. All of it was before the V3 boss bodies came in;
those change no rules.

## Not done, not known

- Nobody has heard the sounds: levels, attack and brightness are measured.
- On the V3 pirates and creatures the reel of a broken foe is turned down to
  0.4, as they have a stagger of their own (`actors.ts`, "broken").
- A V3 creature's own death clip plays while it is thrown. It suits the sand
  crab; look at each new one with `fights.mjs`.

Pictures: `docs/v3/art/feel/`. `pair-*` is before on the left, after on the
right; the "before" strips were taken with the old tool, which skipped frames.

Last looks (12-22, on the merged tree):

- A person thrown on his back (`way: 'man'`) lies along the slope between his
  feet and his head (`actors.ts`, `LIES`): the deckhand had hung 14 cm above it.
- The boss's break mark is seen on all four screens, 0 faults
  (`boss-break-four-screens.jpg`). A boss's shudder is tested in numbers only
  (`tests/recoil.test.ts`): no clear picture of it was got, as Rustjaw fills
  the lens in his wreck.
- On the V3 pirates the hit flash turns the whole body white for the freeze.
  It may be too strong; it is the hero lane's `flash`.
- `fights.mjs` and `tools/polish` build in the same folder: one at a time.
  `real-boss.sh` wants vite on `--host 127.0.0.1`, and no edits while it runs.

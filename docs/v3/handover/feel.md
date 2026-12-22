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

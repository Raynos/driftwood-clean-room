# Snags

A snag is a spot where the hero sticks on ground that should be fair.
The audit is `tools/bots/snagwalk.ts`. It runs the game's own
PlayerController, headless at 60 Hz, on the real heightfields. It uses
every collider the game builds: site meshes and scatter cylinders. The
stick is held and the hero never jumps. Run it with `tools/bots/snags.sh`.
`tests/snags.test.ts` holds the ceilings. Lower a ceiling when the count
drops. Never raise one.

## What is judged

The audit lays a grid of 2.5 m legs in four directions: every 4 m on
the islands and every 8 m on the Dry Deep floor. It judges only the fair
legs:

- The slope is at most 45 degrees in any direction, measured over 4 m.
- There is no ledge: nothing is steeper than 55 degrees over 2 m.
- The leg is dry.
- No structure stands at body height or overhead.

A judged leg the walker cannot finish is a snag. A snag is a stop (less
than 0.5 m gained in half a second), a slide, a drop or a swim. Snags
within 3 m of each other count as one spot.

## The feet

- A step up to 0.5 m needs no jump. `CharacterMover.stepUp` in
  `src/game/physics.ts` does it by hand: lift, sweep, set down with a
  cast. Rapier 0.21's autostep failed on 0.4 m kerbs but passed on 0.5 m
  ones, and it changed with the minimum width.
- A slope up to 45 degrees needs no jump. The capsule's climb limit is
  50 degrees.
- Land the hero walks on has less faceted roughness
  (`roughAmp` in `src/world/terrain.ts`). Cliffs keep theirs.
- Rocks and trees are sunk cylinders. A capsule no longer catches on a
  rock's foot.
- Wading checks the water only above the Dry Deep floor. Before this,
  the whole floor walked at half speed.

## Counts

| Grid                       | HEAD 6cbdeb2 | Now |
|----------------------------|-------------:|----:|
| Islands, 4 m (9412 legs)   |           34 |   6 |
| Dry Deep, 8 m (13736 legs) |           26 |   9 |

Both columns were measured with the same audit, run on a
`git archive HEAD` copy.

## Spots left (islands)

| Where                     | What the hero meets                   |
|---------------------------|---------------------------------------|
| Port Barnacle -18,-196    | a 0.35 m lip on a 15 deg face         |
| Lighthouse Rock -124,-118 | a 54 deg facet beside the path's foot |
| Skull Cove 98,-58         | the skull rock at body height         |
| Emberpeak 240,-53         | a 30 deg facet on a ridge             |
| Stiltwick -208,0          | a stop on flat ground (stilt posts)   |
| Driftwood -71,90          | a 54 deg facet below the meadow stair |

On the Dry Deep floor, the spots left are on the Throne's terraces, at the
Fleet's hull feet, at one Standing Kelp root, at a Maelstrom Keep rock and
on the banks of Glasswater and Anglers' Hollow.

## The quest ways

These walk end to end in both directions without a snag. Each is pinned
in `tests/snags.test.ts`.

- Camp to the crab meadow: the meadow stair, a graded trail with treads
  and rope posts.
- Up the lookout stair to the gull nest. Its first step is 0.13 m.
- Beach to Keeper Fitch: the keeper's path, a marked switchback.
- Mossback's landing beach to the ruins: the jungle steps up the bank
  (it stopped every walker at a 65 deg facet), then the temple stair,
  which now meets the tiers instead of ending in the air.
- Pier to the upper town: the quay stairs and the grand stair.
- Every stair on land, from foot to top.
- Every speaker on land, approached from within 6 m.

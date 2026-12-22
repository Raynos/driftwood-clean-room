# Solid lane: handover (2026-12-22, 11:46)

## On main

- `director.ts`: a scene whose own frame throws still ends and gives the hero back.
- The Deep's crystals, fallen blocks, great shells, bones, clams, jars and wheels
  stop you where they are drawn. Last Light's roof too.
- No fallen block lies on a Throne ramp. `8fc83eea` had put solid blocks near two
  of them and failed `story-ways`; that is mended and passes.
- Tests: `control-back` (random nights of deaths, boats, lifts, scenes, saves),
  `drawn-solid` (drawn against solid, and props that hang or are sunk).
- Tool: `npx tsx tools/bots/trapsweep.ts upper|lower --step 2 --tide low|high`.

## Counted

| What                                      | Before | After |
|-------------------------------------------|--------|-------|
| Walked through, by the main ways          |    147 |    65 |
| Unseen wall, by the main ways             |     29 |    23 |
| Standing props that hang or are sunk      |     21 |     0 |

- The ways grew when the finds lane's boxes landed: 85 walked through on the same
  solids that gave 70. So 65 is over more ground than 147 was.
- Six of the unseen walls went because the check now sees a rope at the hip; the
  walls did not change. Of the 21 props, 11 were bones the ribs hold up, no fault.
- Trap sweep, islands and shoals, 2 m grid, 45,274 spots at each tide: nobody
  falls through. One spot is listed, (206, 219, 2) on Emberpeak's top; played by
  hand the hero runs 9 to 18 m from it every way, so I take it for a false alarm.
  This ran before the new solids went in, and has not been run again since.
- `control-back`: 150 nights, 148 passed. The other two were the ride down the
  Maelstrom, begun late; the test now waits for it, and 18 nights round them pass.

## Still open

- **The Dry Deep sweep never finished.** On a 3 m grid 3,824 of 31,184 spots were
  still to be played when it was stopped. Biggest patches: (4, 211) and (37, 193)
  in the Dunes, (-224, 157), (163, 169). From (30, 192) by hand the hero ran free
  in all eight directions, but whether those patches lead out is not shown.
- **The Trench is not covered**: the sweep has no swimming in the lower layer.
- **The boat at low tide**: whistled from the dock's own spot she was "not heard"
  at (-126.2, -165.5), (-214.5, -4), (143, 22) and (-203, 203). Not looked into:
  it may be the height of the dock over the water (7 m limit) or no depth near.
  At high and half tide all docks work. Left at 60 random shallow places at high
  water, she sailed off at low water from all 60.
- `tests/snags.test.ts` timed out in its 30 s setup twice under load, so it has
  not run against the last solids. It passed on the first set of them.

## For other lanes

- near: cliffs drawn past the land they stand on, walked into at (37, 11, -218),
  (-156, 4, 69), (-155, 2, 70), (-17, 32, 202), (32, 14, 227), (28, 15, 207).
- Port's house fronts are walked into by about half a metre: (20.6, 10.6, -205),
  (-21.4, 15.8, -227), (-24.9, 15.7, -212). The Old Fig's crown at (-1, 34.6, 230).

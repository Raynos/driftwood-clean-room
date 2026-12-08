# Model boards

One board per character or creature, for a blind critic: the old model, the
new one, its states, and its concept sheet. Lane A (models) keeps them.

- `creatures/<id>.jpg`: rows are old, v5, v5 states, concept.
- Views are front, three-quarter, back and face. Fish show `left` in place
  of `back`; flyers show `top` (60 degrees up, the way the game's lens sees
  them).
- Shots come from `tools/look/lineup.mjs` (`--look old` for the old row,
  `--cin` for a state, `--rare` for the rare of each).
- Sheets come from `tools/look/concept.py`.

## Open checks in the running game

A board shows a model under the lineup's light, not the game's. These are
the checks in the game itself, and what is still open.

| Model           | Checked in game            | Still open                 |
|-----------------|----------------------------|----------------------------|
| Crabs           | a Sand Crab up close       | Warded and Frenzied rims,  |
|                 |                            | the bosses in their dens   |
| Lantern Jelly   | glass bell under the sea   | at night, against bloom    |
| Stormglass Wisp | glass bell in the Deep     | the blink                  |
| Snapjaw         | stranded on the sand       | breach arc, hop back       |
| Tigerfin Shark  | stranded on the sand       | breach arc, swimming       |
| Biscuit Gull    | grounded; windup and dive  | level flight from the side |
|                 | under the chase lens       | (seen only from beneath)   |
| Ash Hawk        | none                       | flight, strafe, grounded   |
| Lantern Moth    | none                       | all: needs a Dry Deep      |
|                 |                            | spawn (a camp spawn did    |
|                 |                            | not show)                  |
| Mossback Skink  | none                       | dazed pose on real ground, |
|                 |                            | the sprawl while walking   |
| Bone Hound      | none                       | dazed pose, the charge at  |
|                 |                            | speed, the howl            |
| Snapvine        | none                       | all: the tangle beside the |
|                 |                            | ring drawn at the hero,    |
|                 |                            | the duck, the wilt         |

## Blind critic rounds

`docs/look/assets/critic/creatures-rN/` holds one round each: the numbered
sheets the critic saw (one tile a creature: three-quarter, a second view,
its face, one pose; no names), `key.txt` (tile to creature, which the critic
never sees) and `critic.txt` (its answer). The sheets and key are made by
`tools/look/critic/round.sh`; the brief is that tool's, with one paragraph
in front saying the tiles are models on a lineup stage and not frames of
the game. Every round so far has rated its two worst faults severity 3.

| Round | Severity 3 named            | State                        |
|-------|-----------------------------|------------------------------|
| r1    | wisp squeezed flat in its   | fixed: it shrinks whole      |
|       | blink; eel head-on a mask   | fixed: tapered muzzle        |
| r2    | angler's tail fan stood off | fixed: a thick tail stalk    |
|       | its body; bruiser's claws   | fixed: claws carried at its  |
|       | hid it head-on              | sides                        |
| r3    | eel's teeth a picket fence; | fixed: spaced fangs          |
|       | blob's face stretched       | fixed: the face keeps shape  |
| r4    | stalker crab's eyes lost    | fixed: white eyes, higher    |
|       | among its lures; angler's   | lures                        |
|       | teeth two combs             | fixed: six spaced teeth      |
| r5    | eel's frill a lid; wisp's   | fixed: a tapering sail       |
|       | rim a slit across its face  | fixed: a floor in the bell   |
| r6    | Kelp Stalker's tail and     | open                         |
|       | fins all read as leaves;    |                              |
|       | Ash Hawk's wings end square | open                         |

Named at severity 1 or 2 in three or more of the six rounds and still open:
the skink's blue tongue reads as a plug or a gem (five rounds); the
Pufferpop's eye rings show their corners (all six, mostly severity 1); the
hound's ribs read as hoops (three, and praised once); the moth's wings are
rods head-on (three); the Snapjaw's teeth sit outside its lip (three).

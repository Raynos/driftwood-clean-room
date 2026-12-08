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

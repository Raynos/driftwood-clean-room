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
| Ash Hawk        | hover, strafe windup,      | level flight at its own    |
|                 | strafe, grounded, dead on  | height (9 to 14 m; held at |
|                 | Emberpeak                  | 7 m for the shot)          |
| Lantern Moth    | hover, swoop windup, swoop | grounded from a distance   |
|                 | in the Shell Dunes;        | (the lens stood over it);  |
|                 | grounded in part           | dead (it was out of frame) |
| Mossback Skink  | idle, pounce windup,       | the sprawl while walking,  |
|                 | pounce, dazed, dead on     | the tail swipe             |
|                 | Mossback                   |                            |
| Bone Hound      | idle, charge windup,       | the howl, a pack of three  |
|                 | charge, dazed, dead in the |                            |
|                 | Bonefields                 |                            |
| Snapvine        | idle, spit windup, spit,   | the tangle beside the ring |
|                 | ducked, wilted on Mossback | drawn at the hero          |

### The five in their own zones

`docs/look/assets/v5/creatures/ingame/<id>.jpg` holds one sheet each: idle,
windup and strike on top, stunned and dead beneath. Each is the running game
(desktop tier, 10:30 in the morning) under its own chase lens, swung half a
radian off the line to the foe so the hero does not stand in front of it.
The foe is spawned 6 to 8 m from the hero at its zone's level; the hero
takes no damage. What the frames show, with no verdict on the models:

| Model          | Zone and spot          | Size beside the hero; what shows  |
|----------------|------------------------|-----------------------------------|
| Mossback Skink | Mossback shore, (1,    | back at his knee, as long as he   |
|                | 168), level 8          | is tall; the pounce is 1.5 m up   |
|                |                        | with the mouth open; dead, it     |
|                |                        | lies belly up                     |
| Snapvine       | Mossback shore, (1,    | head level with his; ducked, it   |
|                | 168), level 8          | is knee high among its leaves;    |
|                |                        | wilted, the head lies on the      |
|                |                        | ground                            |
| Bone Hound     | Bonefields, (75, 60),  | back at his hip; dark body, pale  |
|                | level 14               | ribs and skull on pale sand;      |
|                |                        | dazed, legs splayed under stars   |
| Lantern Moth   | Shell Dunes, (-48,     | hovers 3 to 4 m up; small at 6 m; |
|                | 141), level 11         | its lantern is the brightest      |
|                |                        | thing in frame in the windup      |
| Ash Hawk       | Emberpeak slope, (160, | a dark body that is hard to see   |
|                | -40), level 14         | on Emberpeak's dark rock and      |
|                |                        | trees: the ember wing edge and    |
|                |                        | the strafe glow are what show     |

A foe's death puffs it away within a second: the dead frames are taken
0.45 s after the kill. A wall daze reaches a model as a stagger that lasts
(no `sp`): beasts now show their dazed pose for it.

## The bosses on the creature builders

The Greatmaw (`mossKing`), the Gale-Rider, the Pearl Warden and Old Hunger
(`oldHunger`) are built on the Snapvine, hawk and fish builders, 1.75 times
over for the first two, on their old joints. Their boards add states:
chomp, lash, thorns and dead; dive, grounded and cast; bite and dead. The
four concept sheets are not yet in git: the boards' bottom rows are from the
sheets in the working tree.

| Boss        | Score (before, now) | Still short of the sheet          |
|-------------|---------------------|-----------------------------------|
| Greatmaw    | 3.5, 5.8; trunk:    | its trunk is longer and thicker,  |
|             | 5.0, 5.4            | the hibiscus at its middle; the   |
|             |                     | sheet's lobed, fleshy lips        |
| Gale-Rider  | 1.6, 3.9; perched:  | it perches out of a fight now,    |
|             | 3.0, 4.1            | wings folded down its flanks;     |
|             |                     | the sheet's feather rows          |
| Pearl       | 1.4, 3.2; dressed:  | it swims upright now, its body    |
| Warden      | 2.1, 2.5; upright:  | curled under a level head; the    |
|             | 2.3, 2.8            | sheet's plated thighs and feet    |
| Old Hunger  | 2.1, 4.6; maw:      | its maw gapes under an arched lip |
|             | 4.1, 4.4            | now; a heavier head, broad jowls  |

Score pairs and `score.md`: `docs/look/assets/boards/bosses-score/` (the
Warden's second round in `warden-score/`, the upright Warden and the
perched Gale-Rider in `stance-score/`; the Greatmaw's trunk and Old
Hunger's maw in `trunk-maw-brow-score/`).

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
| r6    | Kelp Stalker's tail and     | kept: a kelp mimic (lead)    |
|       | fins all read as leaves;    |                              |
|       | Ash Hawk's wings end square | mended: a tapered hand, its  |
|       |                             | primaries stepped            |

Named at severity 1 or 2 in three or more of the six rounds, and mended
since: the skink's blue tongue read as a plug or a gem (five rounds; it is
a flat tongue now, pink at the root and blue at the tip); the Pufferpop's
eye rings showed their corners (all six; its eyes are round now, a tall
amber iris in a white under a lid line); the Snapjaw's teeth sat outside
its lip (three; fat cream teeth stand in dark gums behind a thick yellow
lip). The skink's moss is a mantle down its back and flanks now. Still
open: the hound's ribs read as hoops (three, and praised once); the moth's
wings are rods head-on (three).

The four mends were scored together on one board against the four sheets:
4.8 before, 5.2 now (`docs/look/assets/boards/held-score/`). The critic's
gap: the hawk's swept brow feathers and wingtips broken into points. Both
are built now: a hard brow ridge over each round eye, sloping down to the
beak, three swept feathers flaring back from it and two under the eye;
the last four primaries split apart. Scored 4.55 before, 4.95 now
(`trunk-maw-brow-score/`); its gap: longer, tapered flight feathers.

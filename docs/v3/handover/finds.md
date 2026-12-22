# Handover: the `finds` lane

Happenings, finds, caches, bounties and the toys that carry you.

"Played" is `tools/bots/activities.mjs`, desktop, real key and mouse events on
a staged save (the bot is put near the thing, then walks, fights, sails or
rides by itself). "Test" is headless. "Reasoned" is reading code only.

    tools/slot.sh node tools/bots/activities.mjs --port 5494 --a ghosts,vents

Never run two at once: they share one built tree.

## Happenings

| Event         | Where                  | Result                        |
|---------------|------------------------|-------------------------------|
| Ghost Tide    | Strand, Stiltwick,     | played, won                   |
|               | Port, Ember, Mossback  |                               |
|               | Last Light             | lost: ghosts on the roof;     |
|               |                        | fixed, played again, won      |
|               | Wrecker's Teeth        | moved to the Shoals islet,    |
|               |                        | played, won                   |
| Pirate Raid   | all four sites         | played, won                   |
| Frenzy        | Dunes, Ember, Camp     | played; Camp's win line not   |
|               |                        | seen                          |
|               | Stormglass Quarry      | lost three times: wisps blink |
|               |                        | up the pit's walls. Now moths |
|               |                        | on the flat beside it: won    |
| Low-tide Dig  | Sands                  | played, won                   |
|               | the wreck              | Rustjaw broke it up; moved to |
|               |                        | the Shoals, played, won       |
| Fish race     | west, north            | played, won (south: `sides`)  |
| Whale Song    | the Deep               | played, won                   |
| Storm Front   | open sea               | played, won                   |
| Gale-Rider    | open sea, her quest    | storm came in 15 s, mark on   |
|               |                        | her, sailed under her; the    |
|               |                        | fight itself not played       |
| Race the Tide | Stiltwick              | played, won, 60 s to spare    |
| Bounty board  | Castaway Camp          | claimed: purse 33 to 57       |

- Each wave stands on open ground, apart, never on a roof or in a solid.
- On foot, nothing starts more than 90 m off (150 m by boat or in the Deep).
  One nobody came to ends without a word, and the next comes in a minute.
- Arriving at a fight always leaves 80 s for it.
- A storm comes up on a bearing with 150 m of open water. Hers had stood
  behind Mossback, and the bot's boat ran aground.
- The Gale-Rider's mark is on her storm, and quest storms stop once she is
  beaten.
- Race the Tide: oysters show at low tide only, and pay at the end.

## Toys

| Toy              | Result                                            |
|------------------|---------------------------------------------------|
| Ziplines         | five ridden; Twin Palms' not by this lane         |
| Root lifts       | three ridden, down and up                         |
| Emberpeak vents  | ridden from the landing to the caldera            |
| Glasswater Riser | ridden                                            |
| Palace Riser     | was blocked by the crowns; fixed, ridden          |
| Throne Riser     | its foot was under a terrace; moved, ridden       |
| Other risers     | test: every column is open                        |
| Palace current   | ridden from the sea to the Palace floor           |
| Skimmer          | came at the first whistle, ridden, stepped off    |
| Boat launch      | played from the camp dock                         |
| Diving bell      | down, out, in, up, down; left another way (the    |
|                  | bot was set ashore), whistled: boat 6 m off       |
| Harpoon haul     | camp cliff: aimed at +7.8 m, stood at +8 m        |

- **Harpoon haul:** one that ended under a lip hung there, then fell the whole
  way back. It now goes on over the lip and lands standing. Of 190 hauls at the
  highest wall in sight, 81 end on top; it was 29. The others hit a slope with
  no lip near. None sticks. (Test.)

## Finds

**Every plain chest was invisible** from `52bc66b4` (this morning's homes kit)
until this lane's `fix(finds): every plain treasure chest is drawn again`: old
boxes, dig spots and the whale's cache too. `tests/finds-drawn.test.ts` keeps
it. A prop must use `kitGeometry(name)`, never `Site.piece`.

Twenty new boxes, `OFF_ROAD` in `content/interactables.ts`: ten on isles and
ledges, ten in the Deep, the Keep and the Palace. Emberpeak's high ledge holds
the Ember Coal Charm. Shells pay 10 to 35 by how deep they lie. The bot walked
to 19 and opened them; at the Palace the Pearl Warden kept it busy. `--a look`
takes a picture of each.

Boxes, caches, bottles, shells and views by nearest place (S: the surface,
D: the Dry Deep):

| Place                  | S  | D  | Place             | S  | D  |
|------------------------|----|----|-------------------|----|----|
| atoll                  | 5  | 1  | lighthouse        | 3  | 1  |
| bonefields             | 2  | 2  | maelstrom         | 0  | 3  |
| camp                   | 1  | 1  | mossback          | 8  | 3  |
| cutthroat              | 4  | 1  | palace            | 0  | 2  |
| driftwood              | 4  | 0  | port              | 3  | 1  |
| dunes                  | 1  | 0  | quarry            | 0  | 1  |
| ember                  | 5  | 2  | sands             | 3  | 1  |
| falls                  | 0  | 1  | shoals            | 7  | 1  |
| fleet                  | 0  | 2  | skull             | 6  | 0  |
| forge                  | 2  | 1  | stiltreef         | 2  | 2  |
| hermit                 | 3  | 0  | stiltwick         | 3  | 0  |
| hollow                 | 0  | 3  | stormwatch        | 3  | 1  |
| kelpshelf              | 0  | 1  | teeth             | 4  | 0  |
| kelpwood               | 2  | 1  | turtle            | 2  | 1  |
| lanternroot            | 2  | 0  | twinpalms         | 2  | 1  |
| lastlight              | 1  | 1  | wreck             | 4  | 1  |

- Every find has a ring of light, stars and a chime; a box spills coins
  (`src/game/finds.ts`), and a line says what was inside.
- `cache_falls` sat on the lip of a riser that carried you off. Moved, played.

## Edits in other lanes' files

- **deep, mend-world:** `render/deep/descent.ts` leaves a gap in the crowns for
  the Palace Riser, and one light moved.
- **ground, near:** `player.ts` (`grappleTo`, `lipOver`), one word in `aim.ts`.
- **smooth, deep:** `2fb0b076` undid `588c1d42` and `81e8c952` by mistake;
  `5651a27c` put them back.

## Open

- **fight:** a storm wisp that keeps blinking is hard to end with a blade: the
  bot chased one for a minute, twice.
- Not played: the Gale-Rider's fight, an ambush (`mend-play` did), a rare foe's
  hunt (`quests` tests), phone touch for any of this.
- No box on Last Light or Stormwatch: no flat, reachable
  spot found.
- **near:** at Emberpeak's third ledge the lens can sit inside the lava, for a
  second or so (`box@ember_high`).
- **screen:** while a lost tide race waits, the clock says "The sea is going
  out" (`ui/quiet.ts`).
- Vista Mossback needs two hauls. It did before.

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
|               | Stormglass Quarry      | lost: the bot was put in the  |
|               |                        | sea above it; spots tested    |
| Low-tide Dig  | Sands                  | played, won                   |
|               | the wreck              | Rustjaw broke it up; moved to |
|               |                        | the Shoals, played, won       |
| Fish race     | west, north            | played, won (south: `sides`)  |
| Whale Song    | the Deep               | played, won                   |
| Storm Front   | open sea               | played, won                   |

- Each wave stands on open ground, apart, never on a roof or in a solid.
- On foot, nothing starts more than 90 m off (150 m by boat or in the Deep).
  One nobody came to ends without a word, and the next comes in a minute.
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
| Diving bell      | PENDING                                           |
| Harpoon haul     | PENDING                                           |

- **Harpoon haul:** one that ended under a lip hung there, then fell the whole
  way back. It now goes on over the lip and lands standing. Of 190 hauls at the
  highest wall in sight, 81 end on top; it was 29. The others hit a slope with
  no lip near. None sticks. (Test.)

## Finds

Twenty new boxes, `OFF_ROAD` in `content/interactables.ts`: twelve on isles and
ledges, eight and the rest in the Deep, the Keep and the Palace. Emberpeak's
high ledge holds the Ember Coal Charm. Shells pay 10 to 35 by how deep they lie.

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

PENDING

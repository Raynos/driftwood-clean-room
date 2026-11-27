# Driftwood Isle — design brief

Working brief for everyone building the game. The product brief is `README.md`
and `ZONE-DESCRIPTION.md` (read both). This file records the decisions made on
top of them. Code is the source of truth where the two disagree.

## The world in one paragraph

Sunny Wind-Waker-style archipelago under a huge ringed planet. You wash up on
Driftwood Isle with a driftwood sword. The twist: **the sea is held up.** An
old artifact, the Tide Crown, holds the whole sea (and the islands floating in
it) eighty metres above the true sea floor. Under that ceiling of water lies
the **Dry Deep**: a dry, glowing world as big as the one above, with island
roots hanging through the water overhead and whales swimming across the sky.
The crown was broken into three shards and the sea is starting to sag. Collect
the shards, crown the tide, and beat the thing the crown kept asleep.

## Space

- Zone cube `[-250, 250]^3`. x = east, z = south (north is -z), y = up.
  Mean sea level y = 0. Terrain is baked a little past the cube as scenery.
- Three vertical layers (`Layer` in `src/world/layout.ts`):
  - **surface**: islands, y > 0, up to Emberpeak's 245 m summit.
  - **sea**: the water, from the tide line down to `CEIL = -80`. Shelves,
    reefs, the Coral Gardens, Kelpwood Shelf, and the Trench (the one place
    the water goes all the way down, to y = -246, inside a rock massif).
  - **deep**: the Dry Deep, air, from -80 down to about -245.
- Two heightfields (`src/world/terrain.ts`): `upper` (islands + shelves; rock
  exists where h > CEIL; roots hang below) and `lower` (the Dry Deep floor).
  `terrain.groundAt(x, z, y)` picks the right one for a height.
- Water volume (`src/world/sea.ts`): `sea.inWater`, `surfaceAt`, `floorAt`.
  Holes: the Maelstrom (always) and the Throne column (finale only).
- Tide (`src/world/env.ts`): 7-minute cycle, high +1.0, low -3.5. Drains
  slowly, pours back in 15 seconds. Tide bells call low tide on demand.
- Day: 15 minutes, 78% daylight. Night is short, blue and a little spooky.
- All places, level bands and build pads: `src/world/layout.ts`.
  `shots/map-upper.png` / `map-lower.png` (run `npx tsx tools/mapdump.ts`)
  are top-down maps.

Ways between the layers: swim/ride down through the water ceiling and fall
(a breather bubble makes it a slow glide); bubble **risers** shoot you back
up; **root lifts** under the big islands; the Maelstrom; the boat's diving
bell.

## The player

- Third person. Melee is always third person; drawing a ranged weapon goes
  first person. Phone-first controls.
- Movement modes: ground, air, swim (surface + diving), sail (own boat),
  ride (Skimmer the manta, underwater, fast), grapple (harpoon pull), zip.
- Breath: short dives until the Brass Breather (main quest step 4).
- Melee weapons: Driftwood Sword (grows at levels 5/10/15/20; from tier 1 its
  heavy swing throws a **breaking wave** down the line), Bosun's Anchor
  (slow, slams), Stormglass Trident (hits build charge; the charged thrust
  arcs lightning through every foe, and through *everything nearby* in water).
- Ranged weapons: Harpoon Gun (reels light foes in, pulls you to heavy foes
  and to cliffs/masts; works under water), Twin-Barrel Flintlock (air barrel
  = hitscan; water barrel = slow spinning bolt that pierces, used
  automatically when the shot is under water), Barnacle Blunderbuss (cone).
- Two charm slots. Consumables on a quick slot. Currency: sand dollars.
- Levels 1–20. XP from kills and quests. Death: respawn at the last safe
  place, lose nothing but a little pride.

## Enemies

`src/data/roster.ts` is the roster: 29 enemy types in six level bands (1–3,
4–6, 7–9, 10–12, 13–15, 16–18), each with a rare variant, plus named elites
and five bosses. Level 20 is endgame: the final boss and the Gale-Rider.
Band = place: an enemy's level comes from the place it spawns in.

## Main quest: The Tide Crown

| # | id | Name | Gist |
|---|----|------|------|
| 1 | mq01_ashore | Washed Ashore | Meet Nana Koa at Castaway Camp; beat 4 Sand Scuttlers. |
| 2 | mq02_boat | A Boat of Your Own | 3 Driftwood Planks + 1 Sailcloth; Nana rigs the Sandpiper. Reward: `boat`. |
| 3 | mq03_lighthouse | The Dark Lamp | Sail to Lighthouse Rock; help Keeper Fitch clear it. Reward: `harpoon`, `tideBell`. |
| 4 | mq04_wreck | Low Tide at the Marigold | Ring a tide bell, walk into the wreck dry, beat Bosun Rustjaw, loot `lens`, `breather`, `shardWreck`; the sea pours back in — get out. |
| 5 | mq05_lamp | Light the Lamp | Return the lens. The beam sweeps the night sea and points at the Crown Stones. Fitch tells the crown's story. |
| 6 | mq06_skimmer | The Ray in the Net | Coral Gardens, under water: cut 4 ghost-net anchors to free Skimmer. Reward: `mantaWhistle`. |
| 7 | mq07_below | The Floor of the Sea | Ride down through the water ceiling; fall into the Dry Deep; find Elder Lumen in Lanternroot. |
| 8 | mq08_beacons | Three Lanterns | Light the beacons at Glasswater Falls, the Standing Kelp and the Shell Dunes. Reward: `trident`. |
| 9 | mq09_gull | The Grinning Gull | Board the roaming pirate ship; beat Captain Scuttle. Reward: `maelstromChart`, `flintlock`. |
| 10 | mq10_maelstrom | Into the Maelstrom | Sail into the whirlpool, ride the spiral down, storm Maelstrom Keep, beat Dread Admiral Maw. Reward: `shardStorm`. |
| 11 | mq11_ember | The Mountain's Heart | Climb Emberpeak, beat Cindermaw, take the `emberHeart` to Smith Brakka at Emberroot Forge. Reward: `pressureLamp`. |
| 12 | mq12_palace | The Drowned Court | Dive the Trench, swim the Sunken Palace, beat the Pearl Warden. Reward: `shardPearl`. |
| 13 | mq13_crown | Crown the Tide | Set the shards in the Throne of Tides. Old Hunger, the Tide-Eater, wakes. Beat it. |

World milestones arrive on the bus as `trigger` events. Ids used by the main
quest: `boat:launched`, `tide:low`, `wreck:entered`, `wreck:escaped`,
`lighthouse:lit`, `skimmer:freed`, `deep:arrived`, `ship:boarded`,
`maelstrom:descended`, `summit:reached`, `trench:entered`, `crown:set`,
`ending`.

Key NPCs: Nana Koa (Castaway Camp keeper), Pip (camp kid, bounty board),
Keeper Fitch (Lighthouse Rock), Harbourmaster Odessa and Tully the
boatwright (Port Barnacle), Granny Wren (Stiltwick), Gus the hermit (and his
crab Gerald), Elder Lumen and Mote the trader (Lanternroot, Glimmerfolk:
small lantern-headed people), Smith Brakka (Emberroot Forge).

## Code map and ownership

```
src/world/   pure math: layout, terrain, sea, env, world facade   (lead)
src/data/    rosters: enemies, items                               (lead)
src/sim/api.ts  the contract every system codes against            (lead)
src/sim/combat/    enemies, AI, attacks, projectiles, spawns       (sim agent)
src/sim/progress/  sheet, xp, inventory, gear, shops, loot, save   (sim agent)
src/sim/quests/    quests, npcs, dialog, interactables, bounties   (sim agent)
src/audio/   procedural WebAudio sfx, ambience, music              (audio agent)
src/render/  three.js: terrain, water, sky, creatures, vfx         (lead)
src/game/    player, camera, vehicles, glue                        (lead)
src/ui/      HUD and menus                                         (lead)
tests/       vitest, headless
```

Rules:

- `src/sim`, `src/world`, `src/data` are headless: no DOM, no WebGL, no
  `window`. three.js math (`Vector3`) is fine. They must run under vitest in
  node. `src/audio` uses WebAudio only and must construct lazily.
- Systems talk through `src/sim/api.ts` interfaces and the event bus. Do not
  import another system's internals; if the contract is missing something,
  add an optional member in your own module and say so in your report rather
  than editing `api.ts`.
- Only edit files in the directories you own. Never edit `README.md`,
  `ZONE-DESCRIPTION.md`, `package.json`, or another owner's files.
- Performance: the game targets 60 fps on a phone. No per-frame allocation in
  hot loops (reuse vectors), no O(n²) over all enemies each frame.
- Git: this is a shared checkout with several agents. `git add` only your
  new files, commit with `git commit -m "..." -- <your files>`. Never
  `git add -A`/`.`/`-u`, never `git commit -a`, never stash/checkout/restore.
  If the index is locked, wait a second and retry. Commit messages: short
  lowercase imperative with a scope prefix, e.g. `combat: add puffer burst`.
  End each message with the trailer `Assisted-by: Claude:<your model id>`.

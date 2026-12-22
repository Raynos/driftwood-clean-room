# Saves

How Driftwood Isle saves, and the rule that keeps a save from standing the hero inside rock.

## What happened (2026-12-08)

After the showcase moved Driftwood from V1 (7b39715) to V2 (1151cc4), Jake's iPhone Safari loaded
its old save and the hero could not walk; a Private tab walked. The save (`driftwood-save-v1`) held
the hero's raw x/y/z. V2's remaster grew rocks, slabs and site meshes where V1 had open ground, and
the loader teleported the capsule there unchecked; a character controller cannot slide out of a
solid. Measured headlessly: of 1,962 open dry-land spots on a 3 m grid in V1's world, 434 (22%) are
not open ground in V2's (6 fully buried, 15 with no ground under them, 413 blocked at the feet or
the chest). A synthetic save at (-88.1, 9.8, 100.2) walked 15.8 m in V1 and 0.08 m in V2. V1 and V2
also shared the key and `v: 1` while items were renamed (`bigSail`, `boatLantern` gone). A second,
separate cause on the same phone was the touch stick ignoring negative pointer ids (3d7757c).

## What is saved

`driftwood-save-v3` (systems.ts `SAVE_KEY`), JSON:

| field | what |
|---|---|
| `v` | schema, `SAVE_VERSION` (3) |
| `world` | the world stamp the positions belong to |
| `progress`, `quests` | sheet, bag, gear; quest states, flags, respawn id |
| `player` | feet x/y/z and yaw: open ground only |
| `isle` | the island under the feet, and its move (`world/moves.ts`) |
| `env` | clock, day and tide phase |
| `boat` | the Sandpiper's x/z/yaw (`mounted` is not restored) |

Beside it: `driftwood-fog-v3` (the charted map), `driftwood-front-v3` (time played),
and preferences that are not progress: `driftwood-settings-v1`, `driftwood-tips-v1`,
`driftwood-skip-best`.

## The rules

1. **Change the world, the stamp changes by itself.** `src/game/world-stamp.ts` hashes every static
   Rapier collider (shape, size, pose, mesh and heightfield data), leaving out sensors, moving
   bodies and the controllers' own colliders (`notWorld`, group `G_CHAR`). `Systems` takes it once,
   when constructed: after `Game.create` has placed every solid, before the save is applied. Nobody
   bumps it by hand. A save whose `world` differs loads its progress, and the hero wakes on foot on the
   **nearest safe floor** to the saved spot (`src/game/safe-floor.ts`): open ground within 60 m, dry at
   the highest tide, that leads somewhere (a walk over 90 open cells of 1 m, so never a ledge, a post or
   a pit). If the island itself was moved, the spot moves with it (`isle`). A toast says the islands have
   changed. With no such floor, or no `world` at all, it is the quest's respawn
   (`quests.respawnPoint()`). The boat keeps her spot if she still floats there, else goes home.
2. **Change the save's shape, bump `SAVE_VERSION`** and either migrate the old blob in `load()` or
   let it drop. A save of an older version is removed whole, never half-loaded. A save of a NEWER
   version is left alone: not loaded, not removed, never written over, and Continue does not offer it
   (several builds share one origin; an older build cached in a tab must not eat a newer save).
3. **A spot is loaded only if it is open ground**, even under the same stamp
   (`PlayerController.findOpenGround`, `isOpenAt`): walkable ground under the feet and round them,
   room for the body at the feet and the chest, the feet ball (0.2 m, 0.25 m over the feet) clear, the
   feet no more than 0.3 m under the land, not inside a closed mesh (`unstuck.ts insideMesh`: Rapier
   sees only a trimesh's skin, so a point inside one is tested by ray-crossing parity), dry. Otherwise
   the nearest open ground within 20 m that the hero can reach from the spot (no wall, gate or shell
   between, `reach`), otherwise the respawn. `save()` writes the same test: the spot itself (never
   one the hero is going nowhere on: `suspect`), else the last safe spot, else the respawn.
4. **Every teleport goes through open ground.** `teleport`, `respawn`, `dismount` and the end of a
   scripted move (`setScripted(false)`) call `settle()`: a spot in a solid (buried, the feet in one,
   under the land) is moved to the nearest open ground the hero can reach. Never place the hero by
   setting `pos`; `placeUnchecked` is for tests that need a hero inside a solid.
5. **The site solids are convex hulls.** Each `Site.solid` box and `solidCyl` column is its own
   convex hull (`Site.solids`, `game/solids.ts placeSolids`), solid all through; only the open sheets
   (roofs, treads) stay one trimesh. A closed volume merged into a trimesh is hollow to Rapier: the
   V2 world had 5,201 "open" spots inside site solids that way. Add a closed mesh only as a hull.
6. **Old saves are forgotten, and the player is told.** `LEGACY_KEYS` (every v1 and v2 key) are removed
   on boot. When a save was among them the title says "The isle has been rebuilt" where the save card
   would stand. When the key itself changes again, add the old one there.
7. **Every designed spot is open ground at the exact height the hero is put there**:
   `tests/saves.test.ts` checks each `SAFE_SPOTS` respawn and every lift's ends at their own y (not
   the ground within a few metres), and `tests/unstuck.test.ts` drives every lift, zipline and the
   boat's disembark and checks where the hero ends. A remaster that drops a rock on a camp, or raises
   the land over a spot, fails there. Add every new respawn, checkpoint, travel or exit spot to them.
8. **Tests build the browser's world**: `tests/world-solids.ts browserSolids` marks the shipped kit's
   pieces loaded (the sites lay some colliders only with the kit) and places every solid through
   `placeSolids`, Game.create's own order. Build a test world any other way and it is not the game's.

## Never stuck: UNSTICK (player.ts)

| state | answer |
|---|---|
| NaN position | back to the last safe spot |
| past the world's edge | clamped inside |
| fallen under the ground | back on the floor |
| inside an island's rock | popped out on top |
| wedged in the air | nearest open ground, after 0.5 s |
| crease too narrow to turn | nearest open ground, after 2 s |
| buried: in a solid, a mesh, 0.3 m under land | open ground, 0.5 s, any input |
| feet in a solid, chest clear (a stair) | open ground, 0.5 s still |
| no progress: a trap (below) | open ground, 1.5 s pushed |
| drowning | breath runs out, death, respawn |

**No progress** (`unstuck.ts NoProgressWatch`) looks at no geometry: a body pushed (or jumping) that
stays within 0.2 m of where it began for 1.5 s. A wall stops a body too, so that alone moves nobody.
A trap is told from a wall by what a wall allows: a push is dead when 0.25 s of it moves the body
under 5 cm, a jump is dead when the body rises under 5 cm. Dead pushes 135 degrees or more apart (one
way, then back) or a dead jump mean a trap; so do the feet in a solid, or solid all round (boxed). A
player pushing into a wall, a fence or a corner for any time has dead pushes within 90 degrees and is
never moved; the way back or along walks out of the 0.2 m.

Set free means: the nearest open ground the hero can reach (lines at the knees and the chest to it,
leaving out only the solids the hero stands in, so it never crosses a wall or a closed gate; a spot
within 0.9 m is always reachable), else the last safe spot, else the quest's respawn. The last safe
spot is open ground the hero stood on and then walked 0.5 m off (a trap no test sees is never left,
so it is never kept), cleared by every teleport; never (0, 0, 0). A spot the hero is going nowhere
on is neither kept nor saved. These run on foot, in the air and swimming. The player's own way out is
**Unstuck** in the menu: off the boat if aboard, then the nearest open ground it can reach; pressed
again within 20 s (or with none in reach), back to camp (the quest's respawn).

## Testing a save by hand

The bot fixtures in `tools/bots/saves/` are v3 blobs without a stamp: their progress loads and
the hero starts at the quest's respawn. The headless world in tests marks the kit loaded
(`tests/world-solids.ts`), so its solids are the browser's; the stamp is still compared only within
one build. Known: a kit set that fails to download lays fewer colliders (the Throne's tiers), so its
stamp differs and the hero may wake a step from the saved spot, with the toast. Never stuck.

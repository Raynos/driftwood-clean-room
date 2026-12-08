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

`driftwood-save-v2` (systems.ts `SAVE_KEY`), JSON:

| field | what |
|---|---|
| `v` | schema, `SAVE_VERSION` (2) |
| `world` | the world stamp the positions belong to |
| `progress`, `quests` | sheet, bag, gear; quest states, flags, respawn id |
| `player` | feet x/y/z and yaw: open ground only |
| `env` | clock, day and tide phase |
| `boat` | the Sandpiper's x/z/yaw (`mounted` is not restored) |

Beside it: `driftwood-fog-v2` (the charted map), `driftwood-front-v2` (time played),
and preferences that are not progress: `driftwood-settings-v1`, `driftwood-tips-v1`,
`driftwood-skip-best`.

## The rules

1. **Change the world, the stamp changes by itself.** `src/game/world-stamp.ts` hashes every static
   Rapier collider (shape, size, pose, mesh and heightfield data), leaving out sensors, moving
   bodies and the controllers' own colliders (`notWorld`, group `G_CHAR`). `Systems` takes it once,
   when constructed: after `Game.create` has placed every solid, before the save is applied. Nobody
   bumps it by hand. A save whose `world` differs (or is missing) loads its progress, but the hero
   starts at the quest's respawn (`quests.respawnPoint()`), on foot, and the boat stays at its home.
2. **Change the save's shape, bump `SAVE_VERSION`** and either migrate the old blob in `load()` or
   let it drop. A save of any other version is removed whole, never half-loaded.
3. **A spot is loaded only if it is open ground**, even under the same stamp
   (`PlayerController.findOpenGround`): walkable ground under the feet and round them, room for the
   body at the feet and the chest, dry. Otherwise the nearest open ground within 20 m, otherwise
   the respawn. `save()` writes the same test: the spot itself, else the last safe spot, else the
   respawn.
4. **Old saves are forgotten.** `LEGACY_KEYS` (`driftwood-save-v1`, `driftwood-fog-v1`,
   `driftwood-front-v1`) are removed every boot, so the saves from before the stamp are gone for
   every player. When the key itself changes again, add the old one there.
5. **Every designed respawn must be open ground**: `tests/saves.test.ts` checks each `SAFE_SPOTS`
   entry and the Throne rim. A remaster that drops a rock on a camp fails there.

## Never stuck: UNSTICK (player.ts)

| state | answer |
|---|---|
| NaN position | back to the last safe spot |
| past the world's edge | clamped inside |
| fallen under the ground | back on the floor |
| inside an island's rock | popped out on top |
| wedged in the air | nearest open ground, after 0.5 s |
| crease too narrow to turn | nearest open ground, after 2 s |
| buried in a solid | nearest open ground, 0.5 s, any input |
| boxed in, every way | nearest open ground, 1.5 s pushed |
| drowning | breath runs out, death, respawn |

Buried and boxed run on foot, in the air and swimming. The last safe spot is never taken while
buried, on a platform, in a crease or in water. The player's own way out is **Unstuck** in the menu:
off the boat if aboard, then the nearest open ground; pressed again within 20 s (or with none in
reach), back to camp (the quest's respawn).

## Testing a save by hand

The bot fixtures in `tools/bots/saves/` are v2 blobs without a stamp: their progress loads and
the hero starts at the quest's respawn. The headless world in tests lacks the kit pieces `loadKit()`
adds to two sites in the browser, so the stamp in a test differs from the game's. That is expected:
the stamp is compared only within one build.

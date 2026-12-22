# Lane `deep`: the Dry Deep and the last act's places

Worktree `agent-ac4130ec062e5fdaa`, dev port 5461. Newest first in each list.

## The Throne of Tides: the state API

`game.throne` (`src/render/deep/throneRing.ts`) is the ring of water round the
Throne and whoever is inside it.

```ts
game.throne.set('open', 2.5); // hold a state, reached over 2.5 s; 0 cuts to it
game.throne.release();        // hand it back to the save, over 1.5 s
game.throne.state;            // the state now
game.throne.isHeld;           // a cutscene holds it
game.throne.marinAt;          // Vector3: her figure's root in the world (feet)
game.throne.marin.setPose(p, secs); // 'crown' | 'bowed' | 'hold' | 'none'
game.throne.crowns;           // { old, mended } meshes, already in her hands
```

| State    | What is seen                          | Stops a body |
| -------- | ------------------------------------- | ------------ |
| `dark`   | a standing column of murk             | yes          |
| `lit`    | sunrise in the water, her outline     | yes          |
| `open`   | its foot lifts 12 m; walk in anywhere | no           |
| `broken` | ring falls, crown gone, she sits bowed| no           |
| `held`   | she stands, crown in hands, a beam    | no           |
| `quiet`  | flowers on the seat, crown over it    | no           |

With nothing held, the save picks the state (`throneStateFor`):

| Save                                  | State    |
| ------------------------------------- | -------- |
| fewer than three `beacon_*` flags     | `dark`   |
| all three, or `beacons_lit`           | `lit`    |
| mq13 on step 1 or 2                   | `open`   |
| mq13 step 3, Old Hunger's phase 0, 1  | `broken` |
| mq13 step 3, phase 2                  | `held`   |
| mq13 finished, or `ending_seen`       | `quiet`  |

A scene must `release()` when it ends, or be stopped: a held state stays held.

Where things are, for lenses (the floor is y -212, the seat faces +z, south):
the ring is 10.5 m in radius; her eyes when seated are near (0, -209.4, -2.7);
she stands at (0, -211.1, -1.2); the bowls are an arc at 12.1 m from (4.9, 11)
to (10.7, 5.6). `World.raycast` passes through the ring, so the director's
`clear` test sees her from outside; bodies and the player's own boom do not
(collision group `G_WATER`, `physics.ts`).

**To swap her for a real character** (lane `hero`): write a function returning
a `Sitter` (`src/render/deep/marin.ts`: root, seatY, setPose, crownAt,
setPlain, update) and name it in place of `makeMarin()`.

`src/render/deep/tideCrown.ts`: `makeCrown('old' | 'mended')` and
`makeCrownPiece('wreck' | 'storm' | 'pearl')`, about 0.62 m and 0.34 m.

The finale's own 46 m hole (`Sea.throneMode`) is separate and unchanged.

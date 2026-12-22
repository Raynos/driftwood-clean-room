# Handover: the `smooth` lane

Frame cost, hitches, memory, loading, a phone's interruptions, and errors.
Everything here is measured in ways a busy Mac cannot change: counts, bytes, and
the time of a thread's own work. **Nothing here is a real iPhone.** The list for
one is at the end.

## The tools (`tools/smooth/`)

| Command       | What it answers                                         |
|---------------|---------------------------------------------------------|
| `cost.mjs`    | draws and triangles at 25 places and nine scenes        |
| `cut.mjs`     | is what we leave out really unseen? pixel by pixel      |
| `hitch.mjs`   | every task over 25 ms, and every shader made in play    |
| `tour.mjs`    | what is held after a tour of the zone, lap after lap    |
| `garbage.mjs` | bytes thrown away a frame, and by whom                  |
| `boot.mjs`    | what the start costs the processor, and whose work      |
| `load.mjs`    | bytes and times on a 4 Mbit/s line; `--fail`: each file |
| `phone.mjs`   | tab hidden, phone turned, picture lost, notch, thumbs   |
| `monkey.mjs`  | plays at random and stops at any error or stuck state   |

All queue for a slot by themselves. `DW_NAMES=1` keeps function names.
The caps on a phone are 300 draws and 1.00M triangles; on a laptop 600 and
2.65M. `cost.mjs` fails when a place is over.

## What it costs to draw

Phone, before (`ce099902`) and now, with the new land and bodies in. All inside.

| Place or scene                       | Draws | now  | Tris  |  now  |
|--------------------------------------|------:|-----:|------:|------:|
| The title screen                     |   229 |  218 |  686k |  689k |
| Castaway Camp                        |   283 |  261 |  874k |  783k |
| Castaway Camp, 22:00                 |   290 |  277 |  877k |  779k |
| Nest Head, over the isle             |   274 |  272 |  846k |  754k |
| Stepping Sands, four crabs           |   290 |  242 |  845k |  687k |
| Lighthouse Rock, the brow            |   254 |  251 |  600k |  652k |
| Stiltwick, the middle deck           |   224 |  220 |  597k |  698k |
| Bosun Rustjaw in the wreck           |   223 |  230 |  575k |  668k |
| A storm at sea, at the helm          |   258 |  247 |  691k |  601k |
| Gullwing Shoals                      |   237 |  225 |  582k |  550k |
| The Coral Gardens, under water       |   232 |  208 |  726k |  652k |
| Port Barnacle, the quay              |   174 |  169 |  673k |  505k |
| Port Barnacle, the upper town        |   236 |  238 |  692k |  724k |
| Port Barnacle from the sea           |   188 |  182 |  432k |  471k |
| Mossback, the jungle ruins           |   291 |  285 |  910k |  715k |
| Lanternroot, the plaza               |   105 |   92 |  457k |  450k |
| The Shell Dunes                      |   171 |  165 |  912k |  862k |
| The Drowned Fleet                    |   152 |  145 |  932k |  830k |
| The Gull's deck, Captain Scuttle     |   221 |  206 |  777k |  675k |
| The Maelstrom, riding down           |   360 |  214 | 1.58M |  976k |
| Admiral Maw in his keep              |   292 |  187 | 1.27M |  791k |
| Cindermaw in the caldera             |   159 |  132 |  520k |  446k |
| The lip of the Trench, looking down  |   349 |  179 | 1.74M |  711k |
| The Pearl Warden                     |   185 |   98 | 1.02M |  452k |
| The Throne of Tides                  |   135 |  126 |  725k |  690k |
| Old Hunger                           |   211 |  160 |  965k |  779k |
| scene: launch                        |   269 |  264 |  776k |  653k |
| scene: sea_leaves                    |   197 |  191 |  519k |  543k |
| scene: the_beam                      |   230 |  230 |  578k |  602k |
| scene: freed                         |   270 |  188 | 1.09M |  653k |
| scene: another_sky                   |   159 |  182 |  909k |  884k |
| scene: somebody                      |   160 |  118 |  746k |  602k |
| scene: broadside                     |   169 |  187 |  454k |  436k |
| scene: the_crown                     |   232 |  171 | 1.02M |  704k |
| scene: supper                        |   285 |  264 |  959k |  860k |

The tightest is the Maelstrom, 976k of 1.00M triangles.

A laptop, at the same places: at worst 351 draws and 1.83M triangles, at the
camp at night.

**Pairs** (`docs/v3/art/smooth/`, eight ways round and a walk): the camp and
Mossback do not differ by a pixel. At the Trench and the Maelstrom faint shadow
and haze differ, nothing one would see.

## How the cuts work

- **`src/render/unseen.ts`**: once a frame the land's horizon round the lens is
  read off the terrain's own grid. A site, a chunk of land or a plant wholly
  behind it is not drawn. The other side of the sea's ceiling is drawn only
  where a hole shows it: the Maelstrom, the Throne's opening, the Trench (whose
  rock lets nothing but its own shaft be seen). It is wrong one way only: a
  hidden thing may still be drawn.
- On a phone a plant of the Deep under five points across is left out.
- `gfx.unseen.on = false` draws everything, for a pair.
- **A new big mesh** in `terrain.upper`, `lower` or `roots` is covered when it
  is there before `Gfx` is built. One that moves must not be.

## Hitches

`hitch.mjs` at all 25 places and nine scenes, after the first minute. A task's
time is its own work on the thread, not the clock's.

| After the first minute  | First run |   Now |
|-------------------------|----------:|------:|
| Shaders made in play    | about 115 |     0 |
| Longest task            |    153 ms | 30 ms |
| Tasks over 25 ms        |      many |     3 |

**The three left** (of 64,089): 26 ms at the Throne, where 90% is one picture of
768 by 768 going up to the graphics side, which this Mac does in software; 30 ms
as the first scene starts and 26 ms at the supper, spread over many small
things. So "none over 25 ms" is not quite reached.

Garbage a frame: storm 3,210 KB to 509, port 2,999 to 488, Lanternroot 1,105 to
585, the camp 874 (it was 860).

- Shaders: `render/specimens.ts` draws one of everything that is seen later (a
  warning on the ground, a bolt, a current, a column) behind the title. **A new
  material for something that comes and goes needs a line there**, or its shader
  is made at first sight and again each time the last one goes.
  `tests/smooth-programs.test.ts` holds that all creatures share one program.
- Bodies: `render/ready.ts` sculpts everybody one by one behind the title.
- Routes: `world/ways.ts` and `walkmap.ts` work a part a frame. The answer may
  be "ask again".
- The camera's search for a clear view tries four places a frame, not 65.

## Memory

Phone tier, held after going round the whole zone, lap after lap. A lap more
does not add to it.

| Held (MB)              | Before | Now |
|------------------------|-------:|----:|
| At the start           |    552 | 417 |
| After the first lap    |    801 | 635 |
| After the second       |    803 | 619 |
| After the third        |    799 | 620 |

Now: heap 95, arrays 293, sound 9, pictures 85, geometry 138. The cap of
`tour.mjs` is 700. What Safari itself keeps (decoded pictures, the picture's own
buffers twice over) is not in this count.

- `render/weld.ts`: the land and its sites came as loose triangles. On a phone
  each corner is now said once. Not one pixel differs at eight places.
- The kit's pieces and the sites' colliders are let go once all is built.
- `render/worn.ts`: on a phone the picture of a body nobody has seen for 90 s is
  let go on the graphics side, and sent up again when next drawn.
- Voices: 10 decoded and 160 as files are kept. Music: the playing track.

## Loading

A line of 4 Mbit/s and 150 ms. The Mac was busy (load 45 to 130) and was not
equally so both times: trust the bytes more than the seconds.

| Load                     |  Before |    Now |
|--------------------------|--------:|-------:|
| First visit, to title    |  24.9 s | 18.2 s |
| First visit, bytes       |   10 MB | 7.5 MB |
| First visit, to play     |  25.6 s | 19.1 s |
| Second visit, to title   |  17.1 s | 12.9 s |

(The seconds are of the best run. The last, on a Mac at a load of 100, took
20.5, 20.2 and 13.1 s with less to fetch.)

A tip is up the whole of a second load. 7.5 MB alone take 15.6 s on that line.
The start's own work on the processor went from 11.8 s to 7.9 s.

- Of the 64 files, any picture, model, voice or track can fail and the game is
  played. The scripts, the style and the physics cannot: when one is lost the
  page begins again by itself twice, then at a tap (`load.mjs --fail --once`).
- The physics is a file of its own (`vite.config.ts`), compiled as it comes. It
  was text inside the script. The page asks for both at once.
- The build packs every model with gzip under its own name, and
  `render/fetchPacked.ts` opens it. A dropped line is tried three times.
- The kits a phone loads have their normals in 8 bits
  (`tools/blender/build.sh`): 0.6 MB less, and nothing to see
  (`art/smooth/kit-*-pair.jpg`).
- The cliffs' drawings are made on another thread (`cliffWorker.ts`).
- The clouds' atlas is a lossless WebP: the same bytes once open.

## A phone's own troubles

`src/game/phone.ts` and `src/audio/index.ts`.

| What happens         | What the game does                              |
|----------------------|-------------------------------------------------|
| Tab hidden, locked   | saves, lets go of the thumbs, sound sleeps      |
| Back after 2 s       | the menu is up; a scene just goes on            |
| A call               | the sound's clock is found frozen and woken     |
| A scene, no thumbs   | the screen is kept lit (not in a menu)          |
| Turned over          | thumbs let go, page put back, picture refitted  |
| Picture taken away   | "One moment…", world stands; built again        |
| It never comes back  | after 6 s the page starts again from the save   |
| 30 frames a second   | the same distances walked, jumped and sailed    |

## Four faults of the Codex review

All held by `tests/codex-review.test.ts`.

- 9: a mouse button is let go with the pointer, and when another is still down.
- 12: the chat dock gives the mouse back when closed or when Enter leaves it.
- 15: hold to skip counts any finger id; iOS hands out negative ones.
- 4: `ending_pending` is saved with the last quest and cleared by the end card.
  A save that still has it plays the ending as play is entered. Seen in the
  browser: saved, loaded, played, put away, loaded again, not played twice.

## What only a real iPhone shows

Eleven steps, five minutes: [`../IPHONE-TEST.md`](../IPHONE-TEST.md).

## What is left

- **No real iPhone has run this.** Frame times, heat, Safari's own memory and
  its sound after a call are not proven. Nor are frame times on any machine: the
  Mac was never quiet enough to take them.
- The Maelstrom has 24k triangles to spare. Look there before adding anything.
- The first download is 7.5 MB. The next thing to take out of it is the kits of
  the new land, the port and the Deep (2.3 MB), which are built before play
  though they are far away. It needs the sites to be built late, a part a frame.
- An hour's play was not run in one go: three laps of the zone were, and half
  hours at random with three seeds.

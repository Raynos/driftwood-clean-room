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
| The title screen                     |   229 |  216 |  686k |  683k |
| Castaway Camp                        |   283 |  260 |  874k |  777k |
| Castaway Camp, 22:00                 |   290 |  274 |  877k |  779k |
| Nest Head, over the isle             |   274 |  268 |  846k |  735k |
| Stepping Sands, four crabs           |   290 |  243 |  845k |  668k |
| Lighthouse Rock, the brow            |   254 |  251 |  600k |  633k |
| Stiltwick, the middle deck           |   224 |  220 |  597k |  674k |
| Bosun Rustjaw in the wreck           |   223 |  209 |  575k |  570k |
| A storm at sea, at the helm          |   258 |  252 |  691k |  613k |
| Gullwing Shoals                      |   237 |  226 |  582k |  544k |
| The Coral Gardens, under water       |   232 |  207 |  726k |  646k |
| Port Barnacle, the quay              |   174 |  169 |  673k |  505k |
| Port Barnacle, the upper town        |   236 |  237 |  692k |  719k |
| Port Barnacle from the sea           |   188 |  183 |  432k |  480k |
| Mossback, the jungle ruins           |   291 |  284 |  910k |  709k |
| Lanternroot, the plaza               |   105 |   92 |  457k |  451k |
| The Shell Dunes                      |   171 |  166 |  912k |  868k |
| The Drowned Fleet                    |   152 |  145 |  932k |  836k |
| The Gull's deck, Captain Scuttle     |   221 |  204 |  777k |  618k |
| The Maelstrom, riding down           |   360 |  212 | 1.58M |  960k |
| Admiral Maw in his keep              |   292 |  186 | 1.27M |  790k |
| Cindermaw in the caldera             |   159 |  133 |  520k |  447k |
| The lip of the Trench, looking down  |   349 |  179 | 1.74M |  712k |
| The Pearl Warden                     |   185 |   97 | 1.02M |  453k |
| The Throne of Tides                  |   135 |  126 |  725k |  693k |
| Old Hunger                           |   211 |  160 |  965k |  782k |
| scene: launch                        |   269 |  263 |  776k |  652k |
| scene: sea_leaves                    |   197 |  190 |  519k |  510k |
| scene: the_beam                      |   230 |  230 |  578k |  583k |
| scene: freed                         |   270 |  189 | 1.09M |  648k |
| scene: another_sky                   |   159 |  183 |  909k |  886k |
| scene: somebody                      |   160 |  136 |  746k |  616k |
| scene: broadside                     |   169 |  184 |  454k |  435k |
| scene: the_crown                     |   232 |  172 | 1.02M |  719k |
| scene: supper                        |   285 |  263 |  959k |  881k |

The tightest is the Maelstrom, 960k of 1.00M triangles.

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
- **A new big mesh** in `terrain.upper`, `lower` or `roots` is covered when it is
  there before `Gfx` is built. One that moves must not be.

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
as the first scene starts and 26 ms at the supper, spread over many small things.
So "none over 25 ms" is not quite reached.

Garbage a frame: storm 3,210 KB to 509, port 2,999 to 488, Lanternroot 1,105 to
585, the camp 874 (it was 860).

- Shaders: `render/specimens.ts` draws one of everything that is seen later (a
  warning on the ground, a bolt, a current, a column) behind the title. **A new
  material for something that comes and goes needs a line there**, or its shader
  is made at first sight and again each time the last one goes.
  `tests/smooth-programs.test.ts` holds that all creatures share one program.
- Bodies: `render/ready.ts` sculpts everybody one by one behind the title.
- Routes: `world/ways.ts` and `walkmap.ts` work a part a frame. The answer may be
  "ask again".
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
| First visit, bytes       |   10 MB | 7.8 MB |
| First visit, to play     |  25.6 s | 19.1 s |
| Second visit, to title   |  17.1 s | 12.9 s |

A tip is up the whole of a second load. 7.8 MB alone take 16.3 s on that line.
The start's own work on the processor went from 11.8 s to 7.9 s.

- Of the 64 files, any picture, model, voice or track can fail and the game is
  played. The scripts, the style and the physics cannot: when one is lost the page
  begins again by itself twice, then at a tap (`load.mjs --fail --once`).
- The physics is a file of its own (`vite.config.ts`), compiled as it comes. It
  was text inside the script. The page asks for both at once.
- The build packs every model with gzip under its own name, and
  `render/fetchPacked.ts` opens it. A dropped line is tried three times.
- The kits a phone loads have their normals in 8 bits (`tools/blender/build.sh`):
  0.6 MB less, measured on the files after the table above was taken.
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

## What only a real iPhone shows

Eleven steps, five minutes: [`../IPHONE-TEST.md`](../IPHONE-TEST.md).

## What is left

- **No real iPhone has run this.** Frame times, heat, Safari's own memory and its
  sound after a call are not proven. Nor are frame times on any machine: the Mac
  was never quiet enough to take them.
- The Maelstrom has 40k triangles to spare. Look there before adding anything.
- The first download is 7.8 MB. The next thing to take out of it is the kits of
  the new land, the port and the Deep (2.9 MB), which are built before play
  though they are far away. It needs the sites to be built late, a part a frame.
- An hour's play was not run in one go: three laps of the zone were, and half
  hours at random with three seeds.

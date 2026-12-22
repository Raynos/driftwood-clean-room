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
| `leak.mjs`    | one kind of thing done over and over: what stays held   |
| `garbage.mjs` | bytes thrown away a frame, and by whom                  |
| `boot.mjs`    | what the start costs the processor, and whose work      |
| `load.mjs`    | bytes and times on a 4 Mbit/s line; `--fail`: each file |
| `phone.mjs`   | tab hidden, phone turned, picture lost, notch, thumbs   |
| `again.mjs`   | every way the page starts itself again; never a ring    |
| `monkey.mjs`  | plays at random and stops at any error or stuck state   |

All queue for a slot by themselves. `DW_NAMES=1` keeps function names.
The caps on a phone are 300 draws and 1.00M triangles; on a laptop 600 and
2.65M. `cost.mjs` fails when a place is over.

## What it costs to draw

Phone, before (`ce099902`) and now, with the new land and bodies in. All inside.

| Place or scene                       | Draws | now  | Tris  |  now  |
|--------------------------------------|------:|-----:|------:|------:|
| The title screen                     |   229 |  218 |  686k |  689k |
| Castaway Camp                        |   283 |  260 |  874k |  783k |
| Castaway Camp, 22:00                 |   290 |  277 |  877k |  779k |
| Nest Head, over the isle             |   274 |  272 |  846k |  754k |
| Stepping Sands, four crabs           |   290 |  236 |  845k |  683k |
| Lighthouse Rock, the brow            |   254 |  250 |  600k |  652k |
| Stiltwick, the middle deck           |   224 |  223 |  597k |  698k |
| Bosun Rustjaw in the wreck           |   223 |  180 |  575k |  559k |
| A storm at sea, at the helm          |   258 |  252 |  691k |  613k |
| Gullwing Shoals                      |   237 |  224 |  582k |  549k |
| The Coral Gardens, under water       |   232 |  208 |  726k |  652k |
| Port Barnacle, the quay              |   174 |  180 |  673k |  682k |
| Port Barnacle, the upper town        |   236 |  239 |  692k |  724k |
| Port Barnacle from the sea           |   188 |  183 |  432k |  498k |
| Mossback, the jungle ruins           |   291 |  284 |  910k |  722k |
| Lanternroot, the plaza               |   105 |  103 |  457k |  430k |
| The Shell Dunes                      |   171 |  191 |  912k |  830k |
| The Drowned Fleet                    |   152 |  165 |  932k |  803k |
| The Gull's deck, Captain Scuttle     |   221 |  210 |  777k |  691k |
| The Maelstrom, riding down           |   360 |  247 | 1.58M |  956k |
| Admiral Maw in his keep              |   292 |  211 | 1.27M |  817k |
| Cindermaw in the caldera             |   159 |  133 |  520k |  447k |
| The lip of the Trench, looking down  |   349 |  181 | 1.74M |  678k |
| The Pearl Warden                     |   185 |  103 | 1.02M |  406k |
| The Throne of Tides                  |   135 |  141 |  725k |  659k |
| Old Hunger                           |   211 |  183 |  965k |  753k |
| scene: launch                        |   269 |  264 |  776k |  653k |
| scene: sea_leaves                    |   197 |  195 |  519k |  588k |
| scene: the_beam                      |   230 |  230 |  578k |  602k |
| scene: freed                         |   270 |  195 | 1.09M |  624k |
| scene: another_sky                   |   159 |  207 |  909k |  849k |
| scene: somebody                      |   160 |  136 |  746k |  577k |
| scene: broadside                     |   169 |  179 |  454k |  441k |
| scene: the_crown                     |   232 |  184 | 1.02M |  678k |
| scene: supper                        |   285 |  262 |  959k |  860k |

The tightest is the Maelstrom, 956k of 1.00M triangles.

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

### A phone's triangles, 22 December

Safari was reloading the page on phones. In the Simulator the graphics side held
some 1090 MB while drawing and 584 with the frames stopped. A test page showed
about 490 bytes a triangle a frame, and 180 MB that is the Simulator's own.
Pixels, bloom and the shadow pass made little difference. So these cut triangles,
on a phone only:

- `farLand.ts`: past 75 m a chunk of land is drawn from fewer of its own
  corners, no more than 0.4 m out; a village past 130 m from its plain shapes.
  Made behind the loading screen in a worker that is then ended (its unpacker
  keeps 40 MB otherwise). It takes about a second.
- `scatter.ts`: broad plants thin out sooner, and corals seen from above the sea
  are a third as many. The sea's rings, wind streaks and the Deep's ceiling are
  coarser.

| Place or scene                       | Tris before |  now  |
|--------------------------------------|------------:|------:|
| Castaway Camp                        |        785k |  683k |
| Nest Head, over the isle             |        754k |  630k |
| Port Barnacle, the quay              |        691k |  484k |
| Mossback, the jungle ruins           |        731k |  627k |
| The Coral Gardens, under water       |        651k |  575k |
| The lip of the Trench, looking down  |        674k |  586k |
| Gullwing Shoals                      |        547k |  462k |
| The Maelstrom, riding down           |        389k |  316k |
| Lanternroot, the plaza               |        443k |  410k |

What this saves in memory on a real iPhone has not been measured.

**No packed pictures on a phone.** People's pictures as KTX2 (0.4 MB each, not
3) crashed Safari's graphics process in the Simulator, in WebKit's
`UploadTextureContents`. The painted tiles went the same way through it, so a
phone now unpacks them to plain RGBA (6 MB, not 1). The tiles were never seen to
crash.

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
- `render/lostContext.ts`: three.js kept all its old parts each time a phone
  took the picture away and gave it back. Now 14 times over leave 4 MB in all.
- `leak.mjs`: sixty places, thirty talks or eighteen fights and nine deaths
  leave from 0 to about 3 MB more; six scenes 5 MB the first time they are met.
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
| It never comes back  | after 6 s the page starts again, once; then asks |
| 30 frames a second   | the same distances walked, jumped and sailed    |

## The page that kept loading itself (2026-12-22)

A phone closes a page that holds too much; Safari loads it again in the same
process, unchanged, and it dies at the same place. What was done in the page:

- `src/render/slim.ts`: on a phone each part of the still land is welded, and
  its directions put in 8 bits and its paint in 16, as soon as it is made. The
  loose corners of the land, the sites and the cliffs are never all held.
- The land's colliders keep their order. The biggest first would take 14 MB less
  of the physics' 70, but the feet then stop on a walk at Stiltwick.
- The cliffs' plans, the kit and the page's copies of the solids go before the
  shaders are made. The built script is all plain letters, one byte each.
- `src/front/again.ts`: a page closed under the player, or a picture taken away
  in front of them, is noted for a day. Each makes the picture lighter: 2, then
  1.5, then 1.15 points a point. A page starts itself again once in ten minutes
  at most, then asks for a tap. One that goes gives its graphics back first.

| Phone, MB                 | Before | Now     |
|---------------------------|-------:|--------:|
| At the start, all counted |    420 |     370 |
| After a lap of the zone   |    646 |     588 |

`tools/smooth/again.mjs` plays every way the page starts itself again.
**No iPhone has run this**, nor is Safari's own closing of a page played.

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
- The Maelstrom has 44k triangles to spare. Look there before adding anything.
- The first download is 7.5 MB. The next thing to take out of it is the kits of
  the new land, the port and the Deep (2.3 MB), which are built before play
  though they are far away. It needs the sites to be built late, a part a frame.
- **What was measured when, on the last day:** the table of places on the main
  of the freeze; the first load on `94996289`, some 11:20; memory after three
  laps on `701a4764`, about 10:10. Lanes that landed after those are not in
  them.
- `phone.mjs` failed once of its last three runs: "sail is the same at 30 frames
  a second" gave 65 m against 40.5. Every run before gave 40.6 for both. Not
  looked into: run it again before trusting either.
- An hour's play was not run in one go: three laps of the zone were, and half
  hours at random with three seeds.

## The iPhone that refreshed (12-22)

Jake's iPhone 13 refreshed the page over and over. A real iPhone has not
been measured; this is the iOS Simulator, which has no memory limit.

- **The refresh, made on purpose.** Closing the page's process is what a
  phone short of memory does: Safari loads the page anew by itself. The
  old build came back the same and could die again at the same place.
- **Three graphics losses within seconds** end in Safari's own "A problem
  repeatedly occurred", on the old build and the new. No page can stop it.
- **Memory follows triangles.** So the lighter picture (`game/phone.ts`
  `lighten`) drops the sun's shadows, starts the plain land sooner and
  draws fewer plants, as well as fewer points. One step for each trouble
  of the last day, two at most.
- **An iPhone as small as a 13 starts one step lighter** (`smallPhone`).

One round, at camp, MB (the Simulator itself holds about 535 of graphics):

| Build                 | Page at load | Page | Graphics | Tris |
|-----------------------|-------------:|-----:|---------:|-----:|
| Before                |          718 |  421 |     1030 | 731k |
| Now                   |          633 |  368 |      981 | 683k |
| Now, one step lighter |            - |  354 |      845 | 452k |

Left for a later pass:

- **Fewer triangles still.** By estimate: the Stiltwick near villages
  30-40k, the Lanternroot sites 30-50k, camp grass, spears and leaves
  30-40k, the Trench and quay corals 20-40k, the large ground mesh 20k.
- **`phone.mjs`, the sail at 30 frames a second** fails now and then, on
  the build before this one too: the boat catches on the shallows near
  (-40, -30) at some tides. It passes alone.

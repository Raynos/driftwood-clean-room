# Driftwood Isle: the remaster plan (V2)

> Written by: Claude (Opus 5.5, lead of the V2 build), 2026-12-07.
> Jake, 2026-12-07: "plan auto approved, for auto building", and "be
> gentle with fable to make our weekly usage last". The method is
> `docs/HOW-TO-GRAPHICS-BIBLE.md` (§ numbers below) and this room's
> `docs/REMASTER.md`; the look is declared atop `docs/LOOK.md`.

## Where it stands (updated by the lead each round)

As of 2026-12-07, 23:20. Detail in the Log at the end.

| Phase                   | State        | Owner  | Next                    |
|-------------------------|--------------|--------|-------------------------|
| 0 Harness, baseline     | done         | H      | storyrun (moved to P)   |
| 1 Front door, fix-first | done         | U F C  | -                       |
| 2 A world that lives    | done         | L      | -                       |
| 3 HUD and menus         | done         | U2     | polish from playtest 2  |
| 4 Look (world)          | areas 1-4    | V      | 5-9; critic r2: 2 sev 3 |
| 4b Asset remaster       | people v2    | A      | faces, hands; creatures |
| 4c Detail, resolution   | started      | A K T  | bake, kit, tiles        |
| 5 Bodies and motion     | started      | C, A   | landing, lean, rides    |
| 5b Combat and fun       | round 2      | F2     | foe tricks, movesets    |
| 6 Camera                | done, 1 open | C      | cliff square on         |
| 7 Proof                 | started      | P, lead| storyrun; playtest 2    |
| Perf (Dry Deep)         | done         | Codex  | re-check after look     |
| Music by place (M10)    | done         | P      | -                       |

Proof still owed: an unforged run to the ending card on phone and
desktop, blind critic passes (two rounds, no severity 3), playtest 2
(phone and desktop), the item check, the media re-shoot, and a blind
56-row pre-review.

## The bar

Driftwood scored 5.80 at round 1 (G 6.67, W 6.25, M 5.42, A 6.25,
U 4.90, P 5.33). The best sibling scores in each group today:

| Group | Driftwood | Best sibling             | V2 bar |
|-------|----------:|--------------------------|-------:|
| G     |      6.67 | 7.17 mossgate, showcase  |   8.0  |
| W     |      6.25 | 7.58 showcase R2         |   8.0  |
| M     |      5.42 | 7.50 showcase R2         |   8.0  |
| A     |      6.25 | 6.88 mossgate, showcase  |   7.5  |
| U     |      4.90 | 7.40 showcase R2         |   8.0  |
| P     |      5.33 | 6.67 mossgate            |   7.5  |

Mossgate is preparing review 3 with ~900 look commits since R2, so
expect its G near 8. **Bar: every group above every sibling, overall
7.8 or more, no criterion under 6.** Scores move only when a
non-builder re-checks (mossgate's internal critic ran 0.7 high).

## What the research found (2026-12-07)

Eight read-only research lanes read the eight sibling rooms, this
room's code, review, media and the bible. Their findings, short:

- **No `src` change since round 1.** All ten BORROW-R1 fix-first items
  are still open: shop unreachable (`hud.ts:226` reads `shopId` from the
  wrong view, `engine.ts:723`), no loading screen, only the menu
  pauses, settlements not safe (`ai.ts:144`, storm strikes
  `setpieces.ts:1365`), lookout first step ~0.9 m (`sitesSurface.ts:42`),
  right-click is a heavy attack (`input.ts:88`), no chat at all.
- **Render:** `WebGLRenderer`, no tone mapping, no tiers (phone and
  desktop share DPR 2, 2048 shadow, 4x MSAA), 22 hand-written programs
  plus `toonMaterial`'s `onBeforeCompile`, bloom knee 0.82 / 0.55
  (breaks law 9), 5 `dFdx` sites. Sites already collect `LightPoint`s
  that nothing reads: the lamp bake's data is there.
- **Worst visual faults** (own read of 30 stills, severity per §11.5):
  - 3: blocky checker waterfalls (Dry Deep, palace, Glasswater);
  - 3: cliffs read as blockout; Skull Cove a grey cone;
  - 3: the Dry Deep is one blue, flat, hard fog horizon;
  - 3: bloom whites out the ceiling, hit flashes, Old Hunger;
  - 3: bosses small, hidden or flat (Old Hunger, Maw, Greatmaw);
  - 3: stair-stepped root and sea-floor silhouettes;
  - 2: grey night, lamps light nothing, snow-like stars, no moon;
  - 2: sea facets and square glints at sunset, stamped foam;
  - 2: box rain; foreground poles and trunks in the lens;
  - 2: black shadow sides; flat underwater; primitive buildings;
  - 2: the ringed planet absent from play frames.
- **How mossgate climbed 5.76 to 7.07 in two days:** file-owning lanes,
  an outside item checker, the loading screen from first paint (U2
  0 to 8), adventurers plus folk rounds plus zone chat (M1 4 to 7),
  chat and phone shop (U10 4 to 7), a resting HUD with one notice lane
  (U3), a style spike, baked lamp pools, a painted minimap and a zone
  map with an index. **Its waste:** an 816-commit day of acceptance
  protocol (655 ledger rows, all "diagnostic"), micro-diff look rounds,
  a painter who judged its own paint.
- **Showcase (7.14 at R2, 7.02 at R3):** loading toy, title save card,
  ~12 simulated adventurers, an event director for chat, supply-drop
  happenings with beam and countdown, slot-table HUD layouts with a
  clear middle, live hero portrait. **It fell** when first-person
  exposed a crude bow, purses flooded the economy, NPCs stood still,
  dialogue took 8 taps, and 38 critic rounds went to faces with zero
  motion commits.
- **Brasscap (6.17 to 6.82):** pure `*-logic.ts` modules with tests
  (front door state machine, chat, attack slots, town life, quiet
  HUD, messages, camera, fight camera) that port almost verbatim.

## What the rubric pays for

The rubric is `~/projects/games/wildshard/shard-showcase/docs/
plans-jake/CLEANROOM-SAGA/support/zone-review/` (`RUBRIC.md`,
`REVIEWER-BRIEF.md`, `WHAT-GOOD-LOOKS-LIKE.md`). 7-8 is "solid, AA or
indie, polished, no junk"; 9-10 "its own style fully realised, like
Wind Waker. Do not inflate." Reviewers: an Opus lane and a Codex lane
(Codex runs ~0.8 high; aim at the Opus column), 402x874 touch, then
874x402, then 1440x900; the first 15 minutes by hand with a W9 log
(a notice every 20-40 s, an interaction every 1-2 min, a set piece
every 5-15 min); motion judged from frame strips. Rows that reliably
cost points, all owned by a phase below:

- No loading screen (U2 0); no chat (U10 2-4, drags M1, M4).
- Right-click aim held, not toggled (M9).
- Permanent HP, level, coins; stacked toasts (U3).
- Unsafe hub, menus that do not pause (W1, P5).
- More than two attackers, no off-screen warning (M7).
- The lens inside geometry (G4, P3, P4).
- Any box stand-in caps P1 near 5; **the worst model on screen sets
  A** (pine-hollow's A4 stayed 4 after four beasts were rebuilt).
- An NPC not reachable on foot; a transition only a bot can do (W10,
  P7). **P7 needs a fresh save to the ending card with no forged
  state**, plus death and restart.
- Bosses that only drain health; gear not shown on the hero (A1); no
  con colours (M2); music by state, not by place (M10).
- Desktop without target frame, chat, party frame, buff row (U5 ~5).
- Commit subjects that tell a blind reviewer what was fixed: write
  subjects as what the game does, not "fix review gap X".

## Departures from the bible (logged here, per §11.8)

1. **Lead and staffing.** §11.3 makes Fable the lead and graphics
   Fable-only. Jake asked to spare Fable, so: the lead is Opus 5.5 and
   builds no look itself beyond mechanical, value-given entries (bloom
   numbers from §10.5, AA from §10.1, tiers from §1.2); **one** Fable
   look lane at a time, short tight briefs, for changes judged by eye
   (light, atmosphere, night, Dry Deep, clouds, materials); geometry
   faults with a numeric test go to Opus as "geometry only, not the
   shader" (§5.2); Codex (`gpt-6.2-astra` under `hc`) does targets,
   gap lists, references, blind play and every critic round.
2. **Renderer.** Stay on `WebGLRenderer` (§1.8, §1.8b, §11.4: over ~15
   hand-written shaders and no phone reading skips the spike). New
   shading goes in as GLSL spliced into `toon.ts`'s chunks, empty when
   `?look=old`, so the old path compiles byte for byte.
3. **Scope.** BORROW-R1's "Not this round" (NPC routines, zone map,
   cliff detail, contracts, arena) is in scope: each stands between a
   row and 8 (A7, U7, P1/G2, W6).

## Lanes and file ownership

Since Jake's "everything" (2026-12-07): up to four Opus lanes, two
Fable lanes (V the world, A the asset remaster; Fable is spent where
it buys the result), and the Codex worker for targets, critics,
blind play and perf batches.
Shared checkout on `main`; `git commit -- <paths>` only; `npx tsc
--noEmit` and `npx vitest run` before each commit; push each commit;
commit subjects name the lane and, for look work, the entry
(`look(§2.8): …` or `look(no entry): …`).

| Lane | Model  | Owns                                            |
|------|--------|-------------------------------------------------|
| H    | Opus   | tools/, tiers, `?look=`, stats, checks, warm-up |
| U    | Opus   | src/ui, index.html boot, main.ts, hud.css       |
| F    | Opus   | sim/combat, sim/quests, systems.ts, input.ts    |
| L    | Opus   | new src/game/life, chat content, economy data   |
| C    | Opus   | camera.ts, physics.ts, traversal, site geometry |
| V    | Fable  | src/render (toon, sky, water, post, lamps, fx)  |
| F2   | Opus   | combat feel, kit, foes, bosses, loot (Phase 5b) |
| A    | Fable  | src/render/models, rig.ts, lineup, assets       |
| X    | Codex  | targets, references, critic, blind play, batches|

H runs first and short, then its slot goes to L. U, F and C run
together; L replaces whichever finishes first. V starts once LOOK.md
holds the declaration and the five reference numbers.

## Phases

Each phase ends with the item checked by real input in a `git archive`
copy at 402x874 `?touch&tier=phone` and 1440x900, with a shot.

### Phase 0: harness and baseline (H, A) - first two hours

- `?tier=phone|desktop` read before the world is built (§1.2, law 10):
  phone DPR 2 cap, shadow 1024 every 2nd frame, MSAA 0 + FXAA; desktop
  as today. `?res=1` pins scale. `__dw.stats()` reports draws and
  triangles per pass; `tools/look/budget.mjs` logs the worst views.
- `?look=old` keeps today's render path byte for byte (§1.8b).
- Shader warm-up (§1.5): `compileAsync` behind the loading screen.
- Port `brasscap/tools/look/target.py` (swap in the §11.9 prompt with
  anchors) and `showcase/tools/critic/{round.sh,prompt.txt}`; a
  `tools/look/board.mjs` from mossgate's for before / now / target.
- `tools/hud-check.mjs` from mossgate's `hud.check()` and showcase's
  `hud-matrix`: overlaps, more than 7 thumb buttons, a box in the
  clear middle (30-70% x, 22-75% y), three layouts.
- `tools/storyrun.sh`: fresh save to the ending card by real input.
- Baseline: the golden frames at HEAD (`docs/media/golden/`, three
  views) are the `now` plates. Codex paints one target per golden
  frame (d view) and returns five real-reference numbers.

### Phase 1: the front door and the fix-first list (U, F, C)

U (front door, U1/U2/P5):
- Inline `#boot` loading screen in `index.html` from first paint: key
  art baked from the live game (`tools/bake-loading.sh`), logo, a
  lore line, a rotating tip (tap to advance), named real stages with a
  bar, and a small sea toy (skip stones; best score kept). Boot split
  into async stages so the bar moves (`gfx.ts:49-57`).
- Front-door state machine (brasscap `front-logic.ts`): loading,
  title, continue or new, skippable sail-in, play, Save and Quit.
- Title save card (level, quest in hand, time played).

F (fix-first 1, 3, 4, 9):
- The shop opens from "wares"; buy and sell work; sell from the bag.
- Every panel and talk pauses the world; death closes talk.
- Settlements safe: chasers quit at the edge, no strikes in town.
- Right-click toggles aim on desktop; heavy moves to another key.

C (fix-first 5, 6, 7, 8 and BORROW 3):
- A walkable camp-to-meadow way; lookout first step at most 0.4 m;
  steps 0.5 m and slopes to 45 degrees need no jump.
- A marked switchback to Keeper Fitch; fix his borrowed reminder line.
- Marigold escape and pirate boarding by ordinary inputs; teach the bot.
- Buoys mark the camp channel; a grounded boat frees itself in 2 s.
- A snag walker over the whole walkable grid, not just roads
  (mossgate `snagwalk.ts`), ceiling that only goes down.
- **Route legs** (sky-reach `src/world/ways.ts`): a headless graph of
  every dock, stair, zipline, lift, riser and vent; the tracker names
  each leg ("Sail to Lighthouse Rock", "Climb the lookout stairs")
  and reroutes after a fall (W10, U9, W1).
- Every speaker reachable on foot or by boat, proven by a bot.

### Phase 2: a world that lives (L, F) - M1, M3, M4, M5, M7, A7, W11

- **Chat (U10, M4):** dock with icon, unread badge, log, six quick
  replies answered in 1-3.5 s; an event director (showcase
  `chat/director.ts`) reacting to real events (tide, storms, bosses,
  the player's level-ups and deaths); no line repeats in 10 minutes.
- **Sailors (M1):** 6-8 named simulated adventurers with class, level
  and boat. Off screen a point on a timed route; near, a capped number
  of rigs that sail, fish, fight by the shore, sit at the camp fire,
  shop, and turn up at happenings. Driftwood's own twist: their
  boats' sails on the horizon.
- **Folk rounds (A7):** every named NPC keeps a 2-4 stop work round
  tied to props (kettle, stall, dock, lighthouse lamp); lanterns lit
  at dusk; shelter in storms; flinch and flee from a fight.
- **Fair fights (M7):** brasscap `slots-logic.ts`: at most two
  attackers (one at levels 1-3), adds and elites included, the rest
  circle at 6-10 m; a rouse cap and 25 m leash; mossgate's edge arc
  0.65 s before any off-screen hit; con colours.
- **Happenings that call (W11):** every happening has a signal seen
  from 150 m (a light pillar or flare), a countdown, a won/lost line,
  a fail branch and a save flag quests can count. Ghost Tide becomes a
  2-minute, two-wave rescue.
- **Fit out the Sandpiper (M5, M6):** one of two first fittings before
  the first sail, then 10-12 buys (three sail tiers +15%, lantern,
  keel, diving bell, tempers) at about 1.3x a run's earnings; items
  show their change; gear shows on the hero and the boat. Prices
  tested in days of play (brasscap `late-tier.ts`), no purse over half
  a band's gear piece.

### Phase 3: the HUD and every menu (U) - U3-U11

- Quiet HUD as pure rules with tests (§10.14; mossgate `quiet.ts`,
  `notice-logic.ts`, `tips.ts`, `hudhold.ts`): at rest minimap, one
  quest chip, waypoint, thumbs; HP only in fights; one notice lane,
  2.5 s an item, repeats folded; tips once; banners small on repeat.
- Slot tables per form and stance (showcase `layout.ts`), left-handed
  mirror, at most 7 fight buttons that never move, 44 pt targets.
- Desktop: target frame, docked chat, buffs, XP bar, action bar
  always shown, Esc does one thing.
- Character and bag: live 3D hero portrait (showcase `portrait.ts`),
  side-by-side compare, deltas, equip in one tap.
- Map: legend, pins, pan and pinch, level bands, undiscovered names
  as rumours (W8), fast-travel posts with refusal reasons.
- Minimap: NPC and vendor icons, rim ticks, a readable tide gauge.
- Dialogue: Accept within 3 taps; authored talk camera.
- One licensed rounded type family (§11.7), one accent colour.
- `hud-check` clean in all three layouts before each U commit.

### Phase 4: the look (V, Fable) - G1-G6, P1-P3

The look changed on 2026-12-07 to **anime cel under wild skies**
(`docs/LOOK.md`). Done already and kept: §10.5 tight bloom on marked
emitters, FXAA on the phone, a blue night toe (`c0f355e`); §2.8 lamp
pools baked from every `LightPoint` (`7ad97f8`); §2.4 contact discs
(`6cbdeb2`); `?look=old` compiles the old path byte for byte.

In order, each area read whole, receipt line first, both tiers shot:

1. **Cel core.** Smooth normals in place of facets (the `Builder` in
   `src/render/geo.ts` emits non-indexed faceted triangles: weld and
   compute normals with a crease angle, keep chiselled rock), the
   toon ramp as a hard step with a soft edge, a gradient inside each
   colour, sky-tinted shade, coloured rim (§10.13 paint model, §2.10
   wrap). Every material at once, judged on the five frames of
   board 2 first.
2. **Sky and air (§3.1-3.4).** Watercolour gradient dome, luminous
   cumulus built as lobes with crisp edges, swirl clouds and wind
   streak ribbons, one haze function fading far isles to blue.
3. **Water (§6.6 trap, change only what it reads):** glitter and
   sparkle, graphic foam shapes from a cause, shaft cards below; fix
   the square sunset glints (critic r1, F2).
4. **Vegetation (§6.3-6.5):** clumped bushes, flowering tufts with
   bright tips, leafy palm crowns, wind sway by height squared.
5. **Night (§3.7, §2.6c):** a moon that lights, small stars behind
   clouds, characters lifted, lamp pools warm on cool sand.
6. **Waterfalls and risers:** banded cel streaks with cause and decay,
   no lattice (severity 3 today).
7. **The Dry Deep (§2.6, §2.6b):** violet fill from below, warm
   counter-light at every lantern, layered teal-to-violet distance,
   the ceiling a bright rippled underside with shafts (critic r1, F4).
8. **Form (§5.13, §5.2):** stair-stepped root teeth (critic r1, F5),
   sea stacks, Skull Cove reads as a skull, Emberpeak's summit.
9. **Storms (§3.6):** depth bands; rain as soft streak cards.

### Phase 4b: the asset remaster (A, Fable; Opus for builds)

Jake: "remaster all the NPC models and a lot of assets, to pop more
with more detail". The worst model on screen sets A4 and A6, so the
whole roster goes through, in this order: the hero; the 22 NPCs
(Nana Koa first); the 7 creature archetypes and their 29 kinds; the
5 bosses and 5 elites; the boats; then the props and buildings seen
in the golden frames (stalls, huts, docks, barrels, lanterns, the
lighthouse, Port Barnacle's houses, the mushroom houses).

1. **Lineup.** A `?lineup=<set>` mode stands each model on a neutral
   turntable; `tools/look/lineup.mjs` shoots front, three-quarter and
   back views headless into `docs/look/assets/now/`.
2. **Concept sheet.** Codex paints each model in the declared look
   from its lineup (front, three-quarter, back, face close-up),
   keeping its role, colours and silhouette idea:
   `docs/look/assets/concept/<name>.jpg`.
3. **Build.** Each model rebuilt in code against its sheet with the
   `img2threejs` skill (quality gates) and rigged with
   `img2-character` (the twelve-check rig gate), on the existing
   bone layout so animation, gameplay and the media kit keep working.
   Faces as painted canvas textures (eyes, brows, mouth shapes)
   driven by expression state; hair as sculpted shells with a shine
   band term in the toon shader.
4. **Budget.** Per character ≤ 6k triangles and ≤ 3 draws on the
   phone, LOD past 25 m; a lineup board per family before it ships.
### Phase 4c: detail and resolution (A, K, T) - G2, A1, A4, A6

Jake, after the first progress board: "whats missing is detailed, and
high resolution models", "everything looks like blocky procedueral
dev server placheolder slop art", "the agent just cut insane
corners", "there's blender & there's procedural art", "there's an
insane amount of detail you can make with 800kb procedural art zero
glbs". The brief's "low poly" was read as "few polygons"; it means a
stylised look with real form and authored detail.

What the siblings show (survey 2026-12-07): showcase is the one room
whose models score near 8 (A4 8, A1 7); its detail comes from real
form (lofted bodies, knuckled hands, layered clothes, bevelled
planks) plus a bake of occlusion and edge-closeness that a small
painter turns into edge highlights, crease shade, grain and wear
(`art/lib/{kit,bake,paint,export,static}.py`). Every room still
building from merged primitives scored 4-6 on models ("toy-like block
bodies", "the hands are blocks"). Photo-textured faces cost showcase
a point. Generated humanoids have no rig path on this Mac.

Decisions, by kind:

| Kind                  | How                                         |
|-----------------------|---------------------------------------------|
| Hero and NPCs         | code (lane A): real form, load-time bake    |
| Creatures and bosses  | code (lane A): lofts, SDF parts, same bake  |
| Buildings, props      | Blender bpy kit (lane K), baked, merged     |
| Rocks and cliffs      | Blender bpy rocklib (lane K), baked AO      |
| Surfaces              | painted tiles in a texture array (lane T)   |

- **Load-time bake (code).** Every code-built mesh gets per-vertex
  occlusion (hemisphere rays against itself at build), a convexity
  term for painted edge highlights and a concavity term for crease
  shade, written into vertex colour; cel bands stay flat.
- **Form budgets.** Characters 10-14k triangles desktop, 5-6k phone
  LOD; hands with grouped fingers and a thumb; heads with sockets,
  nose bridge, lips and jaw under the painted anime eyes; garments
  with thickness and turned hems. Props: every edge bevelled, planks
  as planks, thatch as layered bundles, rope as rope.
- **Blender kit (lane K).** Scripts are the source, GLBs are built
  output (`tools/blender/`, run headless with `--python-exit-code
  1`, then meshopt); occlusion and edge baked into vertex colour; no
  UVs; merged into site chunks so draws do not grow. Colliders stay
  lane C's site geometry; K replaces only the visual mesh.
- **Painted tiles (lane T).** Seamless 512 tiles painted by the Codex
  image tool in the declared look (planks, thatch, shingles, paving,
  sand, rock, bark, rope, sailcloth, grass), packed as a texture
  array, sampled triplanar and tinted by vertex colour in a named
  chunk of `toon.ts`.

### Phase 5: bodies and motion (F, C, V small) - A1-A8, G6

- Planted feet (§8.2), hit-stop and hot rim (§8.3, §9.1), landing
  spring, idle breath, lean, gaze in talk (§8.1).
- Small foes flinch; hit reactions are motion, not a flash.
- NPCs off the hero's body: at least four builds and faces (A6).
- **The whole roster, not a few:** every creature family, NPC and
  first-person hand gets the same pass before review; the worst model
  on screen sets A4 and A6.
- Clip events for attacks (nine-dragon `src/actors/clips.ts`: hit,
  hitEnd, free, step) and spring cloth for sashes and sails (A2, A3).
- Music by place (M10): each region its own theme and ambience bed.
- Hero hands and boots; gear changes the silhouette (A1).
- Ride poses for boat, manta, zipline (A8); a bigger wake.
- Bosses as shapes readable at 30 m (§7.12), directed entrances on
  rails with letterbox (§9.7); effects never bury a tell (§9.3).
- First-person weapons get a lit layer and hands (§9.5c); never a
  crude bow (showcase's R3 drop).

### Phase 5b: combat and fun (F2, Opus; Codex playtests) - M2-M8, P1-P6

Jake: "Combat, gameplay, look and feel, HUD, mmo vibes, graphics, fun
factor etc". The rubric's mechanics rows pay for a fight that reads,
answers and varies, and for a rhythm (W9) that never goes quiet.

- **Feel.** Hit-stop 50-90 ms scaled by damage, camera kick, hot rim
  and flinch on the struck, numbers that pop and arc, a crit that
  sounds and looks different, enemy wind-ups with a readable tell
  (ground decal or glow) 400-700 ms before every heavy hit.
- **Kit.** The hero's abilities each with a role (opener, gap closer,
  area, defensive, finisher), a dodge with i-frames and a perfect-
  dodge slow-mo, a combo string on the basic attack, cooldown and
  resource UI that U2 shows; weapon swaps change the moveset.
- **Foes.** Every archetype gets one mechanic beyond chase-and-hit
  (crabs guard and flip, blobs split, flyers dive, jellies pulse,
  plants root, beasts charge); elites carry an affix; packs pull with
  roles; no more than two attackers at once with off-screen arrows.
- **Bosses.** Phases with a new move and an arena change at each,
  a mechanic to answer (adds, safe zones, a weak point), an entrance
  and a defeat beat; never a health drain.
- **Loot and growth.** Drops that show on the hero, rarity colours,
  a level-up moment, a reason to return to the shop.
- **Rhythm.** A W9 log from a blind Codex run every phase: a notice
  every 20-40 s, an interaction every 1-2 min, a set piece every 5-15
  min; every gap over two minutes gets something placed in it.

### Phase 6: the camera (C) - G4, M9, P4

- Screen-door cut for timbers and trunks between lens and hero
  (§9.4); one list for pass-through and masked.
- Travel framing as numbers (§9.5b), fight framing keeps hero, foe
  and warning, talk camera per speaker.
- The Rustjaw arena: a wider floor (geometry only) plus the cut.
- Composed first frame at every arrival (§9.5).

### Phase 7: proof (A, all)

- Target loop (§11.9) on the golden frames: three rounds a frame,
  then a board. Targets steer form, density, dressing, never light.
- Critic (§11.5): fresh Codex each round, blind, unlabelled, random
  order. Pass: two rounds running with no severity 3 and at most two
  severity 2. Cap eight rounds an area.
- Item check by an outside lane, fresh saves, both layouts; written
  to `docs/ROUND-1.md` (done, partial, skipped; commit; shot).
- Two full runs to the ending card, phone and desktop, by real input.
- Media re-shoot (`tools/media/shoot.mjs`), README captions updated,
  "Weak:" captions resolved or kept honest.
- A blind 56-row pre-review by a fresh Codex lane that has never seen
  this plan; every row under 7 goes back on the list.

## Budget (§1.2)

Phone tier: at most 300 draws and 1.0M triangles in the worst view,
no frame over 50 ms in the first 30 s, 60 fps owed on the iPhone 17
Pro (Jake's reading). Desktop: 400 draws, 1.65M triangles. Every look
commit logs draws and triangles per pass, both tiers.

## Hand-over (§11.1)

At the first of: bar met, a quarter of the usage left, or the night's
end: slice built, critic passed or capped, board published, all
committed and pushed, `NEXT.md` lists what is owed (phone reading,
Jake's sign-off, open fault ids) and "Bible: what was wrong or
missing".

## Log

- 2026-12-07 18:15: plan written from eight research lanes; auto
  approved by Jake; build starts with phase 0 and phase 1.
- 18:30: lanes H, U, F started; Codex gathering real references.
  Rubric findings folded in (route legs, whole roster, music by
  place, unforged P7 run).
- 18:45: lane H done (tiers, per-pass stats, warm-up, budget and HUD
  baselines, target, critic and board tools, 20 targets). Board 0
  (baseline beside target): https://claude.ai/artifact/DUqwotDtmCA9ZcpLN74Wiu
  Lanes C (traversal, camera) and V (Fable, the look) started. Owed
  from H's list: `tools/storyrun.sh` (goes to the proof phase);
  `?look=old` is V's first commit.
- 19:00: Jake: the targets are not the AAA PS5 he wants; keep the
  Wind Waker energy and the world building. Five art directions
  painted over four golden frames (Tidecel, anime open world, toybox
  diorama, painted adventure, faceted luxe); board:
  https://claude.ai/artifact/D4GbHxWWN7SvUnVHdQ5BFr . Lead's pick: A
  Tidecel with B's foliage, cumulus and shafts. Lane V held to the
  style-agnostic areas (image, lamp pools, contact) until Jake picks.
- 19:05: lane U done (loading screen with a stone-skipping toy, front
  door, title save card, quiet HUD, minimap badges and tide gauge).
  Lane F done: the shop, pause in every panel and talk, safe
  settlements, right-click aim, attack slots with rouse cap and
  leash, the edge arc, con colours; Maw 54 s and Rustjaw 59 s at bot
  skill 0.6, no deaths. Lanes L (life) and U2 (HUD and menus) started.
- 19:20: Jake chose the look: a combination of Anime Cel and Wild
  Cel, "all approved"; the lead set Anime Cel as the base with Wild
  Cel's skies, clouds, wind streaks and haze (best odds in three.js
  on a phone). Jake: "just get the best fucking results you can with
  opus & fable", the whole plan unlocked, "remake the entire clean
  room 500x500 MMO zone to score higher then all the other cleanrooms
  on all dimensions". Staffing now: two Fable look lanes (V world, A
  assets) as §11.3 allows, Opus for engine, gameplay and model builds.
  LOOK.md re-declared; 21 targets repainting in the new look.

- 20:05: Jake: "Combat, gameplay, look and feel, HUD, mmo vibes,
  graphics, fun factor etc". Combat and fun had no lane: Phase 5b
  added, lane F2 (Opus) started on it, and a blind Codex playtest
  (first 15 minutes, phone, W9 log, combat notes) feeds it. Dry Deep
  perf batch merged (phone 219, desktop 334 draws; frames unchanged).
- 20:40: Lane L done (4aafe24, 554a228, f876cd3): a zone chat of
  160+ lines reacting to events, eight named sailors on timed routes,
  folk rounds with lamplighters at dusk, happenings that call with a
  pillar of light and a countdown, boat fittings priced in minutes of
  play (quest purses capped). Its four HUD leftovers went to U2. Its
  slot goes to lane P: `tools/storyrun.sh` (unforged run to the
  ending card, phone and desktop) and music by place (M10), verified
  offline only. Browsers are now silent as well as headless
  (d487c4c, a watchdog); the 21 targets are in the new look (35ca770).
- 21:00: Blind phone playtest 1 (docs/playtest/p1/): would keep
  playing; W9 gap max 1:13; combat impact 8, readability 4, answers 7,
  variety 6, kit 6, elites 8, death 8. Ten worst routed: camera and
  talk sightlines to C, foes hidden in grass, off-screen hits, lunge
  into surf, finisher discoverability and four quest bugs to F2, map
  boat symbol to U2, grass near foes to V. Lane C done (333f482 ..
  f5ba0c4: meadow stair, keeper's path, hand-made step-up, wreck and
  boat fixes, snags 34->7 and 26->9, route graph and tracker, camera
  by numbers and screen-door cut); resumed for the playtest's camera
  items. Tracker wiring to U2.
- 21:40: Lane F2's first round (a952c6f, 33bc6f7, 51775d6, f015b25):
  hit-stop by damage, perfect dodge into a sure crit, a counter after
  a roll, elite affixes, crabs flip and jellies split, boss entrances
  and arenas that change by phase, a heavy that cracks Rustjaw's tuck,
  rarity colours with a beam; playtest p1 combat and quest items
  fixed. Maw 58 s, Pearl Warden 49 s, no deaths. Lane C's playtest
  round (dae82f0, b02846e): screen-door cone, the talk camera finds a
  clear view of the speaker, Mossback's jungle steps (snags 6 + 9).
  Lead's read of the proof shots: a tent edge still in Pip's talk
  frame, the Mossback fight camera against a trunk, danger decals
  that bury the hero: back to C and F2 with a combat-perf test at
  0.261 ms against 0.25 at HEAD. F2's UI asks to U2, creature states
  to A. Lane P landed music by place (9617bdf).
- 22:30: Lane U2 done (3fb634a, 099b440, 1e93d27, d490bce, db73fed,
  0d233b0): bag with a live hero and compare, map with tabs, fog,
  legend and a boat, route tracker wired, journal says where, combat
  UI (Perfect!, affix tags, boss card, sized numbers, rarity), crew
  frame from sailors, queued titles. Lane V areas 1-4 (b4a9940,
  9e8341a, 6302ad9, 8a04c10); critic r2: two severity 3 (waterspout
  chevrons, maelstrom panels), V resumed for 5-9. Lane A session 1
  (ffce45d, b59932e, 4c3a0ae): hero, Nana and 20 NPC looks in anime
  cel, five builds, painted faces, ink line, inside budget; rig gate
  7/12, foot slide fails. Lead's read against the concept sheets: a
  hard terminator across faces, stub hands, small mouths, flat
  costumes: A resumed for a face-shading path, hands, expressions,
  costume textures, silhouettes and stride before creatures. Lane C
  resumed for a cliff-occlusion metric (camera within 2.5 m <= 20%).
- 23:10: Lane C (f959fd9): near-wall metric and audit (2.5 m share
  p90 0.051 idle, max 0.197; wall faces within 8 m p90 0.311 ->
  0.223), the camera swings off walls toward open sky; touch fights
  frame the feet at 0.32 with hero, foe and warning clear of the
  thumbs. Open: a hero facing a cliff square on (0.52 -> 0.44), and
  actors near the lens (a sailor under the camera) not yet cut. Lane
  F2 (56d7f0c): declutter (thin con-colour rings, red only in the
  wind-up, faint decals), brawl 0.169 ms/step, Rustjaw beaten by the
  bot with 0 deaths (tight), journal steps say where; resumed for foe
  tricks, weapon movesets, kit roles and a second early set piece.

- 23:50: Jake on the progress board: models are blocky placeholders
  without detail or resolution. Survey of the siblings and the local
  tools (Blender 5.2, Hunyuan3D 2.1, TRELLIS.2, rig bakes): Phase 4c
  added. People and creatures stay code with real form and a
  load-time bake (lane A); a Blender kit for buildings, props and
  rocks (new lane K, Opus); painted tile textures (new lane T, Opus).
- 8 Dec, 02:20: round 2 in. A v5 people (83ff95e): 4.3-head
  build, locked hair, packs and sashes at concept scale, bake
  louder; crabs next. K camp kit (2355f5a): 17 Blender pieces, no
  new draws; thatch, arches, phone hut next, then Port Barnacle.
  T tiles (e0251e0): 17 painted tiles in a KTX2 array, no new
  draws. V form (c1b453f) and turf (931181f). C motion (372d409).
  F2 bosses and balance tests (e4b7370). Lead: Bonefields lens
  out of the bowl wall (95731a9). Critic r3 (cff2eeb): 1 sev 3;
  r4 (eb689fc): 2 sev 3 (Deep lamp pools, ceiling scale), so
  not passed. Playtest 2, desktop (18ca57d): keeps playing for one
  boat trip, longest gap 1:30, combat 7/5/6/6/6/5/8; grass hides
  attackers, packs kill unseen, camera loses the stairs, five
  locked slots. Routed: C (camera, occluders, HUD, with U2 gone),
  F2 (incoming-hit tells, elite signatures, timing), V (tufts).
  Progress board 2: https://claude.ai/artifact/UMbNq3gHmX4radVPGiabtp
  Open for later: the four-crab errand bores; quest variety.
- 8 Dec, 04:15: big swings, all graphics lanes on Fable, judged
  now-beside-target (Jake: "tiny baby steps", then "do the
  biggest wins"). Gap lists r1 (6089802) set the order. In:
  G plants and baked ground shade (13a2672, 8cfa82d, 65ed226);
  W sea, three rounds (07a96da, 47c12d3, 935d3f3); S painted
  cumulus (611fdd1, 261k to 11k triangles); V roots, caustic
  net, braided falls (2a4158e); I ink veil under the sea
  (3e0e17e); KF Port, Lanternroot, Stiltwick, the Sandpiper hull,
  shadow proxies (8cd1db2, f85f1c4, 87482f9, d038cf1, 1adbdc3);
  K2 Throne, Bonefields, pavilions, rock library, proxies, far
  LOD (12566b7, f18142a, f52e8bc; then stopped, out of context);
  A fish and flyers (767c452, 9bfca1d, 37fff06); C story-run
  blockers (9b897eb, 389d6be, cdebc6c); P story run reaches mq11
  on desktop. Desktop Deep triangles 1.75M to 1.35M (the overrun
  came from the kit sets, measured at four commits).
  Gap lists r2 (f4a61ee): mean 4.18 to 4.90 of 10 against the
  targets; 18 of 20 frames up, Port and Lanternroot +2.0; Coral
  Gardens and Shell Dunes went back. Largest gap left: the sea's
  swell and breaking crests (653 points): new lane W2. New lane
  K3: island cliffs, then the Deep's ravines.
  Progress board 3: https://claude.ai/artifact/DohLtkoNcqYsKJQ5Bj2qna
- 8 Dec, midday: gap lists r3 (a51c08a), mean 4.90 to 5.10 of 10.
  Up: Shell Dunes +0.8, Crown Stones and Emberpeak +0.6.
  Back: Maelstrom, sunset sea, storm front, Deep ceiling.
  The gain per round is too small for the work, so two changes:
  (1) tools/look/score.sh (a7d4876): a blind before-and-after
  score against the targets; a lane commits only when its
  frames gain 0.3 or more (grader noise is about 0.3).
  (2) The sea's swell may live in the game's own sea height,
  so the swells can be 1.5-2.5 m and the boats ride them
  (W2, with C).
  New lanes: K4 (Deep ravines, after K3 ran out of context)
  and T3 (sand skin, paving). The sky lane is back for billows
  with rounded bases.
  Fixed on the way:
  - black specks (a NaN in the cel shader under MSAA, bfca113);
  - far sites draw their phone LOD (b7cbf36, whole-zone 1.29M
    to 0.9M);
  - a camera rest yaw that depended on frame rate (feddd11);
  - Deep snags 11 to 7 (aaf07e4, 3f02bfe).
- 9 Dec, wrap-up: the Fable limit (8 Dec), then the weekly
  limit, stopped every lane. They were resumed on the new account
  for a 60-75 minute wrap-up: finish only the item in progress,
  commit it if it passes the gate, write a handover, stop.
  Gap lists round 4 (b124215): mean 5.10 to 5.40, no frame back;
  the Bonefields +1.3, the camp +0.5. Board 4 is
  docs/look/boards/progress-4. Camera fixes for Jake's top
  complaint: affe18b and 5e3a8e1. What's owed is in docs/NEXT.md,
  and the lanes' handovers are in docs/handover/.

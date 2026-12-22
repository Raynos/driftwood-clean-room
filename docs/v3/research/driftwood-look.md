# How Driftwood looks and moves today (HEAD b91469c)

**Verdict: keep the renderer, sky, world layout and Blender prop kit. Remake every character, boss and animation as authored assets. Rework grade, shadows, near sea, rock and Deep light.** The room's last full round gained only +0.3.

Paths are under `/Users/raynos/projects/game-demos/driftwood-clean-room/`; frames are under its `docs/media/`. Causes come from reading code; "(inferred)" means unproven.

**Scores**
- Blind outside review R2 (commit dca81c8): 6.68 overall, graphics 7.00, animation 6.50.
- The room's own scoring against painted targets (round 4, d36eeb3): mean 5.4. Best: Lanternroot 6.3. Worst: storm 4.4, Maelstrom 4.6.

## 1. The 15 worst faults, by screen and playtime

1. **Hero is a stiff doll, on screen all game.** Cone hair, mitten hands, hardly any cloth motion. `hud/exploring-p.jpg`, `hud/talking-d.jpg`. Cause: `models/humanoid.ts`, `body.ts`.
2. **Sea near the lens is flat blue polygons with white paper blobs.** `golden/sunset-sea-d.jpg`, `features/swimming-p.jpg`. Straight seams show in `golden/stepping-sands-low-d.jpg`. Cause: hard-threshold foam on a coarse ring mesh, `seaSurface.ts` (inferred).
3. **Shore foam is dotted like newsprint**, in the first phone frame. `zone/castaway-camp-p.jpg`. Cause: thin thresholds on a 256² noise texture, `seaSurface.ts` lace (inferred).
4. **Shade crushes to black.** `features/marigold-flooded-d.jpg`, `zone/mossback-ruins-d.jpg`. Cause: `post.ts` applies contrast around 0.5 in linear light, so values under about 54/255 clip; ground shade darkens further.
5. **The Dry Deep is one blue.** Paths and drops can't be read. `golden/shell-dunes-d.jpg`, `zone/emberroot-forge-d.jpg`. Cause: water tint over everything, no bounced light, caustic net on every surface.
6. **Rock is crumpled facets, stacked plates or extruded columns.** `golden/port-barnacle-d.jpg`, `golden/emberpeak-d.jpg`, `zone/skull-cove-d.jpg`. Cause: 2 m height grid (`world/layout.ts`) plus a few repeated pieces.
7. **Ground is empty or smeary.** Phone fights are about 60% bare sand; grass patches have polygon edges. `combat/beach-band-p.jpg`, `zone/stiltwick-boardwalk-d.jpg`. Cause: one biome colour per triangle, 256 px tiles on phone.
8. **Shadows have stippled edges and stop at 46 m.** `hud/talking-d.jpg`. Cause: one 92 m map (`gfx.ts`); three's noisy filter is then hardened by `toon.ts`.
9. **Stray ink.** Contours cross dunes; far ropes break into dashes. `combat/sword-combo-d.jpg`, `golden/driftwood-isle-d.jpg`. Cause: `ink.ts` uses depth only.
10. **Human foes and townsfolk share one mannequin.** Torn hems, crumpled hair; Admiral Maw is a hero-sized doll in a hat. `combat/admiral-maw-d.jpg`.
11. **Bosses don't awe.** Old Hunger is faceted, with floating brows and unreadable eyes; the Pearl Warden is small and washed out. `combat/old-hunger-d.jpg`, `combat/pearl-warden-d.jpg`.
12. **Hits white out.** The flash makes foes cut-outs, and flat discs hide contact. `combat/anchor-slam-d.jpg`.
13. **The lens is blocked** by leaf slabs, rails and screen-door tents. `combat/greatmaw-d.jpg`, `combat/captain-scuttle-d.jpg`. Anglers' Hollow is half empty navy: `zone/anglers-hollow-d.jpg`.
14. **Set-pieces fail.** The Maelstrom is a glass cone hung over a flat sea; spouts are ribbon tubes under fair-weather cloud. `golden/the-maelstrom-d.jpg`, `golden/storm-front-d.jpg`.
15. **Placeholder forms.** Oval corals (`golden/coral-gardens-d.jpg`), box palace (`zone/sunken-palace-d.jpg`), horizon isles that are seven-sided cones (`sky.ts:402`), and a gun with no hands (`hud/aiming-the-flintlock-d.jpg`).

## 2. Models and animation

All characters are built in TypeScript at load: lofted forms, vertex colour, painted face and costume atlases, ray-cast vertex AO, inverted-hull outline. There is no character GLB, and no `AnimationClip` or `AnimationMixer` anywhere in `src`.

| Model         | Desktop tris | Phone tris | Bones |
|---------------|--------------|------------|-------|
| Hero          | 13.2k (v4)   | 5.95k (v5) | 19    |
| NPCs          | 8.2–12.2k v4 | 3.8–5.9k   | 19–24 |
| Crabs         | 8.6–9.2k     | 4.2–4.6k   | 24    |
| Beasts        | 7.8–9.4k     | 5.1–5.8k   | 11    |
| Fish          | 5.0–6.8k     | 2.6–3.6k   | 7–11  |
| Rustjaw       | 15.5k        | not found  | 24    |
| Cindermaw     | 9.3k         | not found  | 24    |
| Hollow Mother | 10.3k        | not found  | 24    |
| Old Hunger*   | 10.0k        | 5.5k       | n/f   |
| Greatmaw*     | 9.2k         | 5.9k       | n/f   |

\* From `docs/handover/A3.md`; the rest from stats files. n/f = not found.

- **Locomotion** (creatures too) is one sine formula per state. There are no start, stop or turn animations.
- **Attacks:** each of 12 is two poses blended.
- **Hurt** is one pose; **death** tips the body over in 0.55 s.
- **Feet** are planted only when running on level ground. No fingers or jaw.

**Ceiling:** triangles aren't the limit. Sculpting, UV painting, deforming joints and authored timing are. I'd cap this method at 6–7 for animation. The room scored its bosses 2.8–5.4 against their concepts.

**Motion evidence is thin.** Strips in `docs/look/motion` cover landing, zipline, gaze, boat heel, one folk check and wake. I found none for run, idle, turns, swimming, NPC routines or boss attacks.

## 3. Where code has hit its ceiling

Costs are my estimates, not measurements. The room's budget file gives phone peaks of 249 of 300 draws and 707k of 1.0M triangles. I found no real iPhone frame time; measure first.

| Breakthrough            | Fixes      | Phone cost             |
|-------------------------|------------|------------------------|
| Sculpted, rigged GLB    | 1, 10, 11  | 6–12k tris, about 1 MB |
| characters, UV-painted  |            | texture each; same     |
|                         |            | draws                  |
| Skeletal clips, blend   | 1, 10, 11  | 0.1–0.3 MB a set;      |
| tree, slope foot IK     |            | small CPU              |
| Baked Deep light        | 5          | 1–3 MB, one extra      |
|                         |            | texture read           |
| Authored cliffs and     | 6, 14, 15  | 1–2 MB; draws need     |
| set-pieces              |            | batching               |
| Painted ground blend,   | 2, 3, 7    | 1–2 MB; sea shader     |
| foam flipbook           |            | already at its limit   |
| Grade, shadow filter    | 4, 8       | about free             |
| Object-ID ink           | 9          | some bandwidth         |
| Second shadow cascade   | 8 (range)  | +60–90 draws: too      |
|                         |            | dear; bake far shade   |

The Blender kit ships props without UVs, so painted characters need a new path.

## 4. Truly good: keep

- Painted cumulus, ringed planet, dusk and night palettes: `features/day-dusk-d.jpg`, `zone/night-camp-d.jpg`.
- Island layout and silhouettes: `golden/driftwood-isle-d.jpg`.
- The boat against the horizon: `features/the-sandpiper-d.jpg`.
- Port and Lanternroot buildings, warm lamps on blue: `golden/lanternroot-d.jpg`.
- Shallow turquoise water from above: `golden/halo-atoll-d.jpg`.
- Crab silhouettes, ground telegraphs, Nana Koa's painted face.
- Batching, phone tiers, budget checks, blind scoring.

## 5. Evolve or rebuild

**Evolve the renderer; rebuild the cast.**

- **Keep:** WebGLRenderer, toon material, sky, haze, layout, kit pipeline, boat, tiers.
- **Rework:** grade, ink, shadows, near sea and foam, ground, cliffs, Deep light, hit effects, camera blocking.
- **Remake:** hero, NPCs, human foes, all eight bosses, all character animation, Coral Gardens, Trench, Sunken Palace, Maelstrom, storm, far isles, first-person weapons. Keep `motion.ts` (lean, landing spring, gaze) as a layer over clips.

**Order:** fix grade and shadows; prove one authored hero with about 25 clips, swimming included, on a real iPhone; prove one boss; then commit the cast. If the hero doesn't clearly beat today's in a blind pair, stop.

# Added scope

## 6. What separates this from a top anime game

Ranked by visual impact. Benchmark: the painted target `docs/look/targets/talking-d.jpg` against `hud/talking-d.jpg`; I viewed no other game's frames. "Phone" is my judgement.

1. **Shadow shapes and colour.** The target has crisp leaf-dapple in one warm violet. Ours are dotted, smudged or black. Phone: yes.
2. **Character drawing.** Hair is a ball of cones; hands and cloth are crude. Phone: yes.
3. **Posing and timing.** One windup pose, one strike; no smears, holds or follow-through. Phone: yes.
4. **Foliage clumps.** Trees are hard green lumps; grass is loose blades on blurry turf (`zone/lighthouse-top-d.jpg`). Needs leaf-card masses. Phone: yes, if overdraw is capped.
5. **Water.** From above it is close; at eye level it's paper cutouts. Phone: replace cost, don't add.
6. **Colour scripting.** Every noon place has the same saturated blue, green and red. Per-place palettes are free.
7. **Effects shapes.** Hits are white triangles and plain arcs (`combat/breaking-wave-d.jpg`). Small drawn flipbooks fit.
8. **Line work.** Even black outlines. Needs tinted, tapering lines, none on terrain. Phone: yes.
9. **Face, eyes, hair shine.** Already built: flat face light, layered eyes, a shine ring (`charMaterial.ts`). The camera rarely shows them.
10. **Skies.** Already near the top. Fix the cones and the storm blob.

### Swimming and diving

- The stroke is one sine breaststroke for surface and depth (`humanoid.ts:241`), plus one treading loop. I found no entry, turn, surfacing or climb-out pose.
- Underwater fight frames show the hero upright: `combat/underwater-trident-p.jpg`.
- The background can break into pale empty void with scratchy kelp lines: `combat/underwater-harpoon-d.jpg`.
- At the surface only hair and bedroll show: `features/swimming-d.jpg`.

V3 needs about 12 clips (dive in, crawl, breaststroke, kick, dash, bank, tread, surface, climb out, three attacks), hair and cloth drag, bubble trails and proper depth haze.

## 7. Five changes that read as "several notches up"

| Change                       | Size   | Main risk              |
|------------------------------|--------|------------------------|
| 1. New hero: model, hair,    | Large  | Rig quality; gear and  |
| cloth, clips including swim  |        | hitbox timing          |
| 2. Clean violet shadows, leaf| Small  | Flat look if shade is  |
| dapple, no black             |        | lifted too far         |
| 3. Leafy trees, bushes and   | Medium | Phone overdraw         |
| ground that match            |        |                        |
| 4. Painted foam and calmer   | Medium | Sea shader already at  |
| near sea                     |        | its phone limit        |
| 5. Sculpted cliffs and real  | Medium | Collision and climbing |
| horizon isles                |        | routes must be redone  |

Do 2 first: it's cheapest and improves every frame.

## 8. Which islands to grow

Radii are from `src/world/layout.ts`. At the 6.5 m/s run, Driftwood is about 12 s across.

**Grow, best first**
1. **Mossback (54 m).** Cliffs eat the interior; the "jungle" is one stair and a ledge. `zone/mossback-isle-d.jpg`
2. **Port Barnacle (48 m).** Best assets, squeezed onto three small terraces. Add streets and a back harbour. `zone/port-upper-town-d.jpg`
3. **Driftwood (38 m).** First island, already dense; camp, meadow and lookout overlap. `zone/driftwood-isle-from-the-lookout-d.jpg`
4. **Skull Cove (20 m).** One rock hides the skull and crowds the camp. `zone/skull-cove-d.jpg`
5. **Stiltwick (20 m).** Add stilt houses, not land. `zone/stiltwick-d.jpg`

**Would only get emptier:** Stepping Sands, Wrecker's Teeth, Halo Atoll, Twin Palms, Turtle Rock, Last Light, Stormwatch, Hermit's Islet. They work as landmarks. Emberpeak (80 m) needs better rock, not width.

**Catch:** play stops at ±250 m, and Port and Mossback already reach that edge. Growing them means a bigger map or moved islands, which also affects the Deep below. A ±400 m terrain has about twice today's points.

## Not checked

The live game, videos, sound and any phone. Some boss boards predate later changes. I ignored `hud/*-desktop`, `-portrait` and `-landscape` shots (old V1 look).

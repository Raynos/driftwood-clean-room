You are an art director comparing a game's real frames with painted target frames. Each target is a paint-over of the game's own camera, so it shares the lens and layout.

Three images per frame. For each NAME (20 frames: bonefields, castaway-camp, castaway-camp-night, coral-gardens, crown-stones, driftwood-isle, dry-deep-ceiling, emberpeak, glasswater-falls, halo-atoll, lanternroot, lighthouse-rock, port-barnacle, shell-dunes, stepping-sands-low, storm-front, sunset-sea, the-maelstrom, the-whole-zone, throne-of-tides):
- NOW:    /private/tmp/claude-501/s/041042624194/scratchpad/gap4/now/NAME-d.jpg
- BEFORE: /Users/raynos/projects/game-demos/driftwood-clean-room/docs/look/gaps/r3/now/NAME-d.jpg (the same camera, from round 3, about a day earlier)
- TARGET: /Users/raynos/projects/game-demos/driftwood-clean-room/docs/look/targets/NAME-d.jpg
Open all three images of every frame and look at them carefully.

For each frame write:
1. The gap list: up to five things to BUILD that would close the most visible
   difference between NOW and TARGET, biggest first.
   - Size each gap by the share of the screen it covers (e.g. "x 0-100%, y 55-100%, about 40% of the frame").
   - Each gap names something to build: form, material, surface detail, density, dressing, composition of objects, models.
   - Never a light number, colour average, exposure, fog or grade change, and never a camera move. The target steers form, material, density and dressing only.
2. One line, "Better:", naming what improved most from BEFORE to NOW, or
   "nothing visible".
3. One line, "Matches:", saying what already matches the target.

Tag each gap with one owner:
- W: the sea surface, waves, foam, shallows, sea caustics, Maelstrom, storm sea
- S: sky and clouds
- V: falls, caustics on land and in the Dry Deep, light shafts, lamps and light pools, effects, the Deep ceiling, haze
- G: grass, flowers, bushes, ferns, trees, palms, coral and plant density; baked ground shade and contact darkening
- K4: rock faces, cliffs, ravines and spires anywhere (islands and Dry Deep), shore boulders
- KF: also the Dry Deep set pieces (Throne, pavilions, Bonefields skeleton, forge, shells)
- KF: buildings and props on the islands (camp, Port Barnacle, lighthouse, mushroom houses, wrecks, docks, boats)
- T: ground and building surface textures (sand, paving, path, planks, thatch, tiles), detail at distance
- I: outlines and ink, final image (sharpness, bloom)
- A: characters, creatures, bosses

Write /private/tmp/claude-501/s/041042624194/scratchpad/gap4/gaps.md: one
section per frame (## NAME), its numbered gaps as "[OWNER] what to build, where,
size", then "Better: ..." and "Matches: ...".
End with "## By owner": for each owner, its gaps across all frames, merged where the same thing recurs, ranked by total screen share.
Be concrete and visual, and do not be generous: this feeds a progress report to
the owner, who wants the truth. Under 3,000 words.

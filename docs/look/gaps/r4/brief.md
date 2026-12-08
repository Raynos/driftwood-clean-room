You are an art director comparing a game's real frames with painted target frames. Each target is a paint-over of the game's own camera, so it shares the lens and layout.

Three images per frame. For each NAME (20 frames: bonefields, castaway-camp, castaway-camp-night, coral-gardens, crown-stones, driftwood-isle, dry-deep-ceiling, emberpeak, glasswater-falls, halo-atoll, lanternroot, lighthouse-rock, port-barnacle, shell-dunes, stepping-sands-low, storm-front, sunset-sea, the-maelstrom, the-whole-zone, throne-of-tides):
- NOW:    /private/tmp/claude-501/s/041042624194/scratchpad/gap4/now/NAME-d.jpg
- BEFORE: /Users/raynos/projects/game-demos/driftwood-clean-room/docs/look/gaps/r3/now/NAME-d.jpg (the same camera, from round 3, about a day earlier)
- TARGET: /Users/raynos/projects/game-demos/driftwood-clean-room/docs/look/targets/NAME-d.jpg
Open all three images of every frame and look at them carefully.

For each frame write:
1. Scores: how close BEFORE and NOW each come to TARGET, on a 0-10 scale (10 = could pass for the target; 5 = same scene, clearly a cheaper game). Score form, material, density and dressing only. Judge BEFORE and NOW side by side, so the two scores are honest relative to each other.
2. The gap list: up to five things to BUILD that would close the most visible difference between NOW and TARGET, biggest first.
   - Size each gap by the share of the screen it covers (e.g. "x 0-100%, y 55-100%, about 40% of the frame").
   - Each gap names something to build: form, material, surface detail, density, dressing, composition of objects, models.
   - Never a light number, colour average, exposure, fog or grade change, and never a camera move. The target steers form, material, density and dressing only.
3. One line, "Better:", naming what improved most from BEFORE to NOW, or "nothing visible".
4. One line, "Matches:", saying what already matches the target.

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

Write /private/tmp/claude-501/s/041042624194/scratchpad/gap4/gaps.md: one section per frame (## NAME, then "Score: before X, now Y"), its numbered gaps as "[OWNER] what to build, where, size", then "Better: ..." and "Matches: ...".
Then "## Scores": a table of frame | before | now | change, and the mean of each column.
End with "## By owner": for each owner, its gaps across all frames, merged where the same thing recurs, ranked by total screen share.
Be concrete and visual, and do not be generous: the scores feed a progress report to the owner, who wants the truth. Under 3,000 words.

Calibration: a previous grader scored the BEFORE frames as follows. Use the same scale; disagree only where your eyes clearly say otherwise, and say so.
bonefields 4.0; castaway-camp 5.6; castaway-camp-night 5.7; coral-gardens 4.7; crown-stones 5.5; driftwood-isle 5.4; dry-deep-ceiling 4.7; emberpeak 5.0; glasswater-falls 4.7; halo-atoll 5.5; lanternroot 6.0; lighthouse-rock 5.6; port-barnacle 5.9; shell-dunes 4.8; stepping-sands-low 5.3; storm-front 4.1; sunset-sea 4.7; the-maelstrom 4.3; the-whole-zone 5.1; throne-of-tides 5.3;

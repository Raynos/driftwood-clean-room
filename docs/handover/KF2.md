# Lane KF2 (Claude Opus 5.5): Blender kit, buildings, props, set pieces

## Commits (all pushed; boards and score files in docs/look/kit/r3/)
- 9bd1cf8 Lanternroot cottages show their gills under lobed, leaning caps,
  with plaster walls between dark posts. lanternroot +0.3 or more.
- b2873d0 The front cottages turn their doors to the lens; thin cap lip;
  bigger flowers. Passed the gate.
- c7ad8a9 The Bonefields leviathan lies down the bowl, its ribs narrowing
  to the skull, which faces the lens. 4.1 to 5.2, 4.2 to 5.4.
- 53cdef4 Port: a red handcart under a tarp, roof courses, ridge caps,
  corner lamps. Camp: navy hemmed tents, sagging cloth, a built-up fire.
  Port +.1/+.1, camp +.2/+.1 (small-item gate).
- 8c9e087 The Shell Dunes' clam is turned to a diagonal, the pearl sits in
  its bowl, and every valve has a nacre lip. 5.1 to 5.3, 5.0 to 5.2.
- dbe7e1a The Throne's pillars are slate with two thin carved strands and
  scrolls; claws seat the crowns; the throne's blades stand apart.
  5.1 to 5.3, 5.3 to 5.5.
- 9603b18 The Bonefields skull is cut in flat planes, bleached, with both
  horns whole and dark nose and sockets. 5.0 to 5.2, 5.0 to 5.1.
- Also graded: lane C's 9d67c36 (the slanted meadow stair) at
  castaway-camp, 4.8 to 5.3 and 4.9 to 5.4.

## Parked
- None. Rejected tries are noted in the score files: the clam square to
  the lens, and the skull with no glow.
- The private copy is /private/tmp/claude-501/s/041042624194/scratchpad/kf2,
  with scratch in kf2w. pcommit.sh there commits through a private index.

## Next 3 items, biggest first (gap list docs/look/gaps/r3/gaps.md)
1. Bonefields skull, part two: it stands behind a ceiling fall, which
   washes it out. Ask lane V whether the fall can move or thin there.
   - Then: a blunter, shorter snout and deeper sockets, as both graders
     asked. The code eyes in sitesDeep.ts bonefields() are tied to the kit
     scale (0.9, 1.3, 0.92) in deep.py skull().
2. Lighthouse gallery, ladder and keeper's cottage (~3%): sitesSurface.ts
   lighthouse() at line 93; kit port.py lighthouse_lantern() at 1243.
   Needs trim, openings and roof courses.
3. Dinghy at sunset-sea (~4%): gunwales, stern boards, tiller, rigging.
   - Then the pier head (~2%, thicker dock head, paired posts), the
     falls-pavilion (~2%, deep.py pavilion() at 644: scalloped tiles,
     collared posts) and the wreck (~2%, sitesSurface.ts wreck() at 73).
- Camp: the rope-railed stair is in (lane C). K5's grass-capped shelves on
  the bluff are now the camp frame's main gap.

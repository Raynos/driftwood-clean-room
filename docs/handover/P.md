# Lane P handover (story run + music by place), 8 Dec

Commits this session (tools, docs and audio: no score gate applies; each is a defect fix or a tool):
- 9617bdf Music by place: 11 regions, each with its own theme, bed and motif; fights re-voice it
- 7fbd628 tools/storyrun.sh: plays a fresh save from the title by touch, keys and clicks only
- 8d8498b/854187c/def2020 Boards the Gull by input; one death + "Get back up"; shore-only whistle
- 14e7cf8/12bf77f/0f3c034/03801ea Gorge-aware footpaths, riser/dive routing, sail-lane turns, Z dive
- 4c8ecec --lab NAME --save FILE trials from a given save (never used for the proof run)
- 834e83c Swim-dash dodge (the Warden trial); d2ba67f, 03821fb shots, findings, patient retries
- ac6558f/484e094/9e0eee5/634480e/2facc2d Gorge hop, Deep-lift-first, bank walk, no new game on resume,
  hollow escape, stop resting under damage, route graph built with lane C's Deep obstacles
- 6ddf111 Vent re-entry when pushed out of a column: desktop then beat Cindermaw (mq11 done)
- d36eeb3 Run logs (docs/look/storyrun/<layout>/run.txt) and frames; findings 18-19

Where the proof runs stand (HEAD 6ddf111, run's own saves, real input only):
- desktop: mq01-mq11 done (Scuttle first try, Maw second, Cindermaw), 9 deaths. In mq12 "Enter the
  Trench": no way from the Deep floor (165,-222,76) to the Trench (160,165). STORYRUN finding 19 (C).
- phone: mq01-mq07 done, in mq08 (0/3 lanterns): walks out of the Shell Dunes pit on 13c4599, then the
  route leads it back in (docs/look/storyrun/phone/34-pit-again.jpg).
- trials: mq11 passes; Pearl Warden 0/8 at L18; Old Hunger 0/3 at L20 (F2 balance, findings 11-12).
- Neither run has reached the ending card.

Parked:
- Both runs: resume with `tools/storyrun.sh --layout desktop|phone --cap 900 --resume`. Saves and tallies
  are in scratchpad/storyrun/<layout>/{save,carry}.json. --cap counts from the run's start (22:09, 7 Dec).

Next 3, biggest first:
1. F2: Pearl Warden and Old Hunger beat a 0.6 player (src/sim/combat; trials: tools/storyrun.sh --lab mq12|mq13
   --save scratchpad/storyrun/saves/mq12.json|mq13.json). Without that, no run reaches the ending card.
2. A Deep-floor way to the Trench / Palace / Throne spots (src/world/ways.ts buildWays, the Deep
   walk-joins; lane C's handover C.md lists the gap). Blocks desktop at mq12.
3. Phone mq08 lanterns on HEAD: walk the Deep floor with C's obstacle-aware ways (src/world/ways.ts
   buildWays obstacles; bot passes them at tools/bots/story.js ~line 197). Known gap from C: a straight-line
   walker stops at 25.8,-212,128.4 in the dunes canyon; the bot's no-headway fallback (followLeg) handles it.

Rules learned: inspect a live run only with the run's own AGENT_BROWSER_ARGS (scratchpad/storyrun/insp.sh),
or its browser relaunches blank; never edit tools/storyrun.sh while a driver runs (bash reads it as it goes).

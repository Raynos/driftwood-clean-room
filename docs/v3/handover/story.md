# Handover: story, voices, cutscenes and score

The coordinator's own lane. The story is `docs/v3/story/STORY.md`; Jake
approved it in full on 2026-12-22.

## How a line gets into the game

1. Write it in `src/story/script/{main,side,folk,letters}.txt`:
   `who [how it is said]: the words`, under `== block.id`.
2. `npx tsx tools/story/compile.ts` writes `src/story/lines.gen.ts`. A line's
   id (`mq01.talk.1`) is also the name of its recording.
3. Conversations read their block in `src/sim/quests/content/`. A line in the
   middle of play has a cue in `src/story/cues.ts`: once a save, never lost
   to a menu or a scene.
4. `python3 tools/voice/record.py --takes 2` records what is missing (Drama 3,
   voices in `tools/voice/cast/`). It stops after 30 minutes, so run it again.
5. `tools/voice/pick.py` hears every take, ships the best to `public/voice`
   and lists the poor ones. Record those again with `--seed 3 --only <ids>`.

Changing a line's words needs a new recording. Changing its order in a block
changes its id, so add at the end where you can.

## Cutscenes

- Scenes are data on the ground lane's director: `src/game/shots/story.ts`,
  the storm in `scenes.ts`, the supper in `supper.ts`, Old Hunger in
  `hunger.ts`. A cue with `scene: true` plays the scene named after its block.
- What must happen goes in `events`: they happen once, watched or skipped.
- Each line has room for its recording; `tests/story-scenes.test.ts` checks.
- `az` is the way the lens looks from the origin's forward: 0 from behind,
  180 from in front.
- The hero's weapons are stowed in any scene that does not yield.

## Score

- `src/audio/score.ts` plays one recorded loop per part of the game. The
  code-made music plays until a track has loaded, and where there is none.
- `trackFor` picks the track. `game.musicOverride` still wins: 'title' is
  Tidecaller, 'victory' is Marin's theme.
- `tools/music/jobs.json` has the briefs, `gen_minimax.py` makes takes, and
  `loop.py` cuts the better one into a seamless loop in `public/music`.

## Traps

- Voices and music share one model lock on this Mac, and the memory gate may
  refuse a run. A refusal looks like a job that did nothing: read its log.
- Automated browsers are silent (`navigator.webdriver`): `?sound` undoes it.
- `public/voice/voices.json` lists what is recorded. A line that is not there
  is shown and not heard.

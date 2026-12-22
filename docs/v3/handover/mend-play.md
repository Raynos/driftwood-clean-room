# Handover: the `mend-play` lane

What stops, traps or confuses a player, from `docs/v3/REVIEW-HALFWAY.md`.
Frames: `docs/v3/art/mend-play/`.

## Done

| No. | What was wrong, and what is true now             | Test                |
|-----|--------------------------------------------------|---------------------|
| 1   | The Throne's water lets anyone inside back out   | `throne-wall`       |
|     | until it opens, however they got in              |                     |
| 2   | Ride Skimmer nose down and she goes through; the | `game-traversal`,   |
|     | first sight plays from open floor (10 spots)     | `first-sight`       |
| 3   | The sea draws back off the wreck, and stays off, | `wreck-tide`        |
|     | for steps 1 to 4; a hint at his shut shell       |                     |
| 4   | The end card frees the mouse, holds the world,   | frame               |
|     | and Enter, Space or E plays on                   |                     |
| 5   | Cindermaw is a boss: card, two phases, a ram to  | `combat-boss-       |
|     | side-step, a clear caldera floor                 | rubric`             |
| 7   | Two seconds' warning at sea, a dive breaks the   | `game-setpieces`    |
|     | bolt, and lightning never takes the last 15%     |                     |
| 10  | Any bell counted; now only the Sands' bell does  | `wreck-tide`        |
| 14  | Vents hold you to the middle till a glide from   | `game-traversal`    |
|     | them reaches the next ledge                      |                     |
| 15  | The ambush springs on every way home             | `ambush-routes`     |
| 21  | The drowned walk on the water at any tide        | `ghost-tide`        |
| 23  | A talk gives the view back; the map opens 280 m  | `pointer-lend`,     |
|     | wide                                             | `hud-map`           |
| 24  | People are solid; Unstuck ends beside them       | `folk-solid`        |
| 25  | The waterspout speaks once a minute, and only to | `game-setpieces`    |
|     | sailors; no tracker over the last words; no      | for the storm       |
|     | quest mark within 2.6 m of the lens              |                     |
| U9  | `src/ui/wayWords.ts`: lines for where you stand; | `way-words`         |
|     | every main step's marker has a name              |                     |
| M2  | Waking gives no xp; the fourth crab gives level  | `first-levels`      |
|     | 2; 6 comes with Fitch's thanks, for Rustjaw      |                     |
| --  | The death card names the place you wake at       | `way-words`         |

## Cindermaw, measured

`npx tsx tools/bots/duel.ts emberTyrant --n 24 --skill 0.6`, at `dmgMul` 1.15:
24 of 24 first tries, 76 s (68 to 85). At skill 0.4, 7 of 12 first tries and
12 of 12 within three. Six runs with real inputs at 1.15: 4 first tries, 5
within three, 6 in all, 74 to 84 s. `dmgMul` is now 1.05; the rubric test
passes there, the real-input runs were not repeated.

## Rustjaw and the levels

Skill 0.6, 24 fights: 22 first tries at level 6, 8 at level 5. So The Dark
Lamp pays 320 xp, and a player who fights only what the road asks meets him
at 6. Lower that and he turns unfair.

## Quests 1 to 5 by real keys and mouse

`tools/storyrun.sh --layout desktop --lab fresh3`, a fresh save, no teleports:
all five done in 10 min 41 s of play. The ambush sprang on the way home, only
the Sands' bell was marked, the tide was out for all of Rustjaw (won at the
first try, 152 s), the ghosts fell in 20 s at high tide. One death: the bot
drowns itself once in mq02 on purpose.

Where it needed help: two runs before this one were stopped by the bot, not
the game (it ran at a raider up a cliff for three minutes, and stood under the
gull's nest for a minute after a fight pulled it off the stair). The bot now
turns away from both. In the good run it still made no headway for a moment at
three places and went round by its footpath: the swim to the wreck, the lamp
at (-126, -136), and the foot of the Strand stair.

Its levels: 2 in the first fight, 5 leaving Driftwood, 7 at Rustjaw, 9 after
the ghosts. It fights all it meets, so it runs a level or two ahead.

## Traps

- `WreckTide.step()` runs before `env.step`. It holds the low tide only within
  175 m of the wreck and only for mq04 steps 1 to 4.
- `Updraft.hold` is the height below which a column centres you. Risers have
  none.
- `releasePointer` in `src/game/input.ts` lends the mouse to a menu and
  `takePointer` takes it back. Use that pair, not `document.exitPointerLock`.
- `hud.theEnd` hushes the tracker from the last words until Play on.
- `style: 'drift'` (the Lost Sailor) stands on the water, up to 5 m deep.
- The story bot drowns itself once in mq02 on purpose. That is not a trap.

## Small edits in other lanes' files

- lead: `src/game/shots/story.ts`, mq07's scene asks `firstSight.ts` for its
  spot.
- ground: `player.ts` (`edge`, `Updraft.hold`, `vent`), `traversal.ts` (vents;
  a wider hold at the sea's floor).
- land: `layout.ts` and `terrain.ts` (the caldera's floor and lip),
  `sitesSurface.ts` (the shrine's horns stand further out).
- combat: `move.ts`, `bosses.ts`, `defs.ts`, `lairs.ts`, `spawner.ts`.
- `tools/bots/story.js`: it leaves foes it cannot reach, and rides Skimmer.
- foes: `tyrant_clips.py` has two more clips, for Cindermaw's ram and for the
  mountain's answer; `public/foes/tyrant.clips.glb` is rebuilt with them. Seen
  as strips, not yet judged in play.
- feel: `tests/combat-followups.test.ts` waits out the six seconds' peace of
  `e567890a`, which had left main red.

## For the lead

- `main.txt` line 27: Nana says "wave your stick at them" to a hero who holds a
  steel sword. The words are recorded, so they were left alone.

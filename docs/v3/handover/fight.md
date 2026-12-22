# Handover: the `fight` lane, 22 December

## What changed

| Commit     | What                                                     |
|------------|----------------------------------------------------------|
| `d8c0376d` | The Mother of Lures is a boss fight; named elites last   |
| `bbe7a067` | Lightning stands back in a fight; the crab's claw is     |
|            | held up in sight; three quick wind-ups are longer        |
| `33f6a653` | Old Hunger is seen the moment he rises                   |

### Old Hunger's first look (second review, fault 1)

He rose straight behind the chair, and play began with the lens on the chair.
A phone's whole width was chair, so moving him alone could not mend it.

- He rises beside the chair, clear of it in his entrance's lens.
- As the entrance ends he swims round the wall to a gap between two pillars,
  east of the Throne, with an arm on either side of him.
- The player's lens is turned to face him (`src/game/combat/moments.ts`). A
  retry with no entrance swings to him, as for any boss.
- Only his drawn face moved. His arms, blows, timings and health did not.
- Frames, the first of play with nothing touched:
  `docs/v3/art/fight/hunger-seen-desktop.jpg` and `hunger-seen-portrait.jpg`.
- Test: `tests/hunger-seen.test.ts`.

### Echoes and named elites

"Before" and "after" are the headless bot, skill 0.6, 10 runs, all won first
try. It plays better than a person.

| Fight             | Before | After |
|-------------------|--------|-------|
| Mother of Lures   | 7 s    | 86 s  |
| Mother's echo     | 7 s    | 60 s  |
| Greatmaw          | 11 s   | 37 s  |
| Old Pincer        | 8 s    | 19 s  |

The Mother's echo was timed just before a last change to her bite.

Real inputs in a browser, skill 0.6, level 20 for the echoes:

| Fight           | Runs | First try | Within 3 | Winning try, s |
|-----------------|------|-----------|----------|----------------|
| Scuttle's echo  | 6    | 6         | 6        | 101-105        |
| Mother's echo   | 5    | 5         | 5        | 65-89          |
| Rustjaw's echo  | 4    | 3         | 4        | 81-98          |
| Maw's echo      | 6    | 4         | 6        | 91-107         |
| Warden's echo   | 4    | 4         | 4        | 99-129         |
| Cindermaw       | 5    | 5         | 5        | 74-86          |

- Nothing in Scuttle's fight was changed. The story bot's seven losses to him
  were never reproduced, so their cause is not known.
- The Warden's echo ran past 120 s in two of four.
- Maw's echo was run eight times, and two are left out: the first run on a
  fresh page drops the bot 77 m under his deck, where it never meets him. That
  is `tools/bots/real-boss.js`, not the game. Read `endLeft 100` with no falls
  as "no fight".
- The runs with real inputs were made before the wind-up changes, bar the last
  three of Maw's echo.

### Two attackers, never a third

- The rule already held for foes. It has a test now: all 29 kinds, six at once
  with two elites, and the bosses with neighbours (Old Hunger is not in it).
- Lightning broke it. In a fight no bolt is aimed at the hero and none falls
  within 12 m. With the change taken out, the new test counts 11 in 80 s.
- This is a small edit in `src/game/setpieces.ts`, outside this lane's files.

### Wind-ups read from the body

| Attack          | Before | After  | In the body                      |
|-----------------|--------|--------|----------------------------------|
| Crab pinch      | 0.50 s | 0.62 s | Claw held high and open; it was  |
|                 |        |        | drawn back behind the shell      |
| Cutthroat slash | 0.50 s | 0.62 s | Longer only                      |
| Corsair slash   | 0.55 s | 0.62 s | Longer only                      |

Twelve wind-ups of seven foes met early were looked at. Clear already: the
bruiser's slam and pinch, the corsair's overhead, the cutthroat's flurry, the
deckhand's combo, the crawler's pinch, the lost sailor's lantern.

### Fights on the road (headless bot)

- Rustjaw, skill 0.6: 8 of 10 first try, 10 of 10 within three. One run fell
  twice. Skill 0.4: 8 of 8 first try. The winning try takes about 130 s.
- Crab, deckhand, bruiser, cutthroat, crawler and lost sailor camps, two
  levels each, skill 0.6 and 0.4: every one won 10 of 10.
- The nest, ghosts, eels and beacon fights at skill 0.6: no falls in 90. At
  0.4, one fall in 72. Four beacon fights stalled with no winner.
- Nothing here killed a fair player more than once as a rule, so nothing here
  was changed.

## Still open

- The cutthroat's blade is behind the hero until it falls. It needs a new pose
  in his clip, not more time. The deckhand's lunge and the corsair's shoulder
  are low crouches, small from far off.
- The wind-up sheets still show some floor paint (`tools/bots/fights.mjs tell`).
- An arm slamming across the hero can fill the lens for a moment (one of six
  phone frames). It is not new.
- The stalled beacon fights were not looked into.
- The Mother's entrance and boss bar were not looked at by eye.

## For other lanes

- **Acting.** `src/game/shots/hunger.ts` needs no change. It still aims at
  (0, -50) and he now rises to the right of that (bearing 2.86, radius 46), so
  aiming there would centre him. Its `snapBehind(Math.PI)` is overridden.
- **Anyone staging the finale.** Set the `scene_*` flags of earlier quests, or
  `another_sky` plays and carries the hero to (20, 24).

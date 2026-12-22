# Handover: the `screen2` lane

The quest line, hints, headlines and phones, 2026-12-22 morning. Commits: `git log --grep='fix(ui)' --since=2026-12-22`.

## Changed

### The quest line (U9, U3)
- Every step of the 13 main quests now says what to do as an instruction. The
  texts are in `src/sim/quests/content/main.ts` and `side.ts`. No recorded line
  was touched.
- A step with one goal is one line, then the way line with its metres. The
  metres are the same number as over the marker, and are left out where the
  line is about here and now ("Hold Z to dive").
- "Board the Sandpiper" points at the boat where she floats, not at the sea bed
  or an empty dock. From the water: "Swim over and climb aboard".
  The Gale-Rider quest points at the rider, or at the storm that brings it.
- A goal in plain sight is pointed at itself, not at a turn of the path. A
  marker behind the camera sits at the side of the screen, not on the hero.
- The Marigold: "Ring a tide bell to send the sea out", "He wakes at low tide",
  and "In through the gap in her side" near the wreck.
- `plainWay` (`src/ui/wayWords.ts`) says why you walk somewhere: "To the Forge
  Riser: its bubbles lift you up", "Take the boat to Bosun Rustjaw".
- The log prints each step once, with the tracker's own way line.

### Hints (U11)
- One tip per control, once, when it first helps, with the key or the touch
  button (`src/ui/tips.ts`). None shows in a fight, a talk or a scene. A fight
  tip waits for a foe within 18 m on the same level.
- A tip counts as read only after 2.5 s on screen.

### Headlines
- `src/ui/notice-logic.ts`: headlines that come together share one card. One
  that has waited 3 s goes to the loot column as a line instead.
- Waking at camp no longer says "Discovered".
- A happening's chip goes after 8 s unless you are within 90 m (180 m once it
  has begun). One on the sea overhead never shows in the Dry Deep.
- On a phone held upright a spoken line sits in the lower third, left of the
  thumb buttons. It waits until the title has faded.
- The threat arc keeps off the quest chip, minimap, boss and target frames.

### Economy (M5) and levels (M2)
- A charm you already own pays 35% of its price, the same as selling it
  (`giftDollars`, `src/sim/progress/tables.ts`). It paid the full shop price.
- Levels were left alone: the first already comes from the first fight
  (`tests/first-levels.test.ts`).

### Phones (U4)
- "Dismount" is a prompt astride Skimmer. A gun drawn while sailing or riding
  has its fire buttons. The desk's Boost says Shift.
- At 568x320 the boss bar stops short of the menu, the health bar short of the
  potion, and small print stops shrinking at 10 px. `tests/hud-layout.test.ts`
  checks the boss and target frames at six landscape sizes.
- Closing the chat with Enter or Esc gives the mouse back to the camera.

## Open

- **Gamepad hints:** a pad gets the keyboard's names in the tips.
- **The polish tool's `boss` stage shows no boss.** `PK.calm()` turns natural
  foes off, so Rustjaw never comes and the boss frame is not checked. Set
  `g.combat.naturalSpawns = true` after it (`tools/polish/page/screen.js`).
  With that done he came, and the bar was clear of the menu.
- **At 568x320** the lowest-left thumb button reaches a few pixels into the
  clear middle, and two-line speech comes within a few pixels of it.
- A level gained in a fight shows as a line at the side after 3 s, not as a
  card, if the fight goes on. The burst round the hero is at once.
- The Gale-Rider's mark and the give-back of the mouse after chat are typed
  and reasoned, not played.


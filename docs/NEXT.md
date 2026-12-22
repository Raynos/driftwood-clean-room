# Driftwood Isle: where it stands and what is next

## V3: closed on 22 December 2026

- **Play it:** build with `npx vite build`, or see `docs/v3/IPHONE-TEST.md` for
  the phone.
- **What is left:** `docs/V3.1.md`, worst first. Start there.
- **Scores:** `docs/v3/REVIEW-SECOND.md` (final part) and
  `docs/v3/REVIEW-CODEX.md`.
- **The plan and Jake's decisions:** `docs/V3-MASTER-PLAN.md`.
- **Each lane's notes:** `docs/v3/handover/`, one file a lane.
- **The whole game played by a test player, fresh save to end card:**
  `node tools/bots/road.mjs --name run1 --seed 1` (`--form portrait` plays it
  by touch). Run it after any change to a quest, a boss or the ground.
  Two runs at once need two worktrees: they share a build folder.
- **Heavy jobs** go through `tools/slot.sh`, so lanes don't starve each other.

Everything below this line is V2's, kept for its history.

## V2 remaster: where it stands (9 December 2026, b124215 and later)

- Gap lists round 4 (`docs/look/gaps/r4/`) score the 20 golden frames
  against their painted targets: a mean of **5.40 of 10**. It was 4.18 at
  round 2 and 5.10 at round 3, and no frame went back in round 4.
  - Progress board 4 is in `docs/look/boards/progress-4/`.
  - The final budget, inside every cap, is `docs/look/gaps/r4/budget.md`.
    - Phone: at most 249 draws and 707k triangles.
    - Desktop: at most 311 draws and 1.44M triangles.
- 751 tests pass. The snag audit gives islands 4 of 6 and Dry Deep 7 of 9.
- The camera was Jake's top complaint, and it was fixed in affe18b and
  5e3a8e1:
  - no fight framing of a foe you walk away from, or one more than 4 m
    above or below you;
  - 2.5 s of grace after a look drag;
  - smooth in the air.
- Each lane's handover note is in `docs/handover/`, with its parked work
  and its next three items. Parked code that exists as files is in
  `docs/handover/parked/`.

### After the wrap-up (8 December, afternoon)

- Media: both trailers (c5893be) and the whole library (6a8d5f0) were
  re-shot from 1151cc4.
- Touch: the stick walks on iPhone Safari (3d7757c).
- Saves (537366f, 2c5f8c5):
  - An old V1 save stood the hero in V2's new rock. Saves now carry a
    world stamp, and the V1 keys are dropped.
  - The menu's Unstuck always frees the hero.
  - See `docs/SAVES.md`. **Any world change moves the stamp, so players
    restart at the quest's respawn.**

### Housekeeping at hand-off

- The 105 creature and boss board shots under `docs/look/assets/` were
  rendered at 01:50 on 8 Dec, after the boss rebuilds, and are committed.
  Bosses changed again after that (258a718, f7e78f5), so re-shoot the
  boards before judging the creatures from them.
- Critic round 8's frames are kept in `docs/look/v/r8/`.
- `tmp/` is git-ignored. `tmp/stuck-rca/` holds the saves session's
  working files.

### Picking this up again

- Start with `docs/NEXT.md` (this file), then `docs/REMASTER-PLAN.md`'s
  last log entry, then the handover note for the area you take.
- Run every lane on Opus 5.6, graphics included. Jake, 22 Dec: it replaces
  Fable 5.2 everywhere.
- No lanes or subagents are running. Every lane's work is committed or
  parked under `docs/handover/parked/`.

### Owed, biggest first

1. **The story can't be finished yet** (`docs/STORYRUN.md`,
   `docs/handover/P.md`, `docs/handover/C.md`).
   - There is no route from the Dry Deep floor into the Trench (main quest
     12, finding 19).
   - The Pearl Warden (0 of 8 at L18) and Old Hunger (0 of 3 at L20) beat
     the bot every time. They need a balance pass.
   - On phone the route leads back into the Shell Dunes pit (quest 8).
2. **Sea, 621 gap points.**
   - Open-water swell faces with torn crests seen from a height.
   - Shoals and lagoon depth.
   - The Maelstrom's banked arms.
   - The storm breaker behind the beacon.
   - The phone sea shader is 3.66 ms over shoals, against a 3.5 ms target.
3. **Rock, 255.**
   - The Deep's ravines and the Shell Dunes banks.
   - Undercut ceiling ribs.
   - Coastal shelves.
4. **Textures, 191.**
   - Lanternroot's flags and Port's paving and stair treads.
   - Sand wet margins.
5. **World look, 174.**
   - The Deep ceiling's pillowed cells.
   - Separated falls with impact spray.
   - Caustic bands.
6. **Sky (119), kit (100) and plants (99).** See their handovers.
7. **Creatures.**
   - Check all eight bosses in their arenas under the game lens.
   - The Pearl Warden's plated thighs.
8. **Engine.** Batch the island casters (about 100 draws), and a far LOD
   for sprawling sites.
9. **Bugs.**
   - A white slash across the sand at Stepping Sands shows in some shoots
     only.
   - A straight-line walker stops at 25.8,-212,128.4 in the Shell Dunes
     canyon.

### How the work was run, and what to keep

- Every look change is blind-scored before and after against its target
  (`tools/look/score.sh`), with two runs. It goes in at +0.3, or under the
  small-item rule when every run is up and nothing is worse. Grader noise
  is about ±0.3.
- Lanes commit through a private git index, then reset the shared index
  for their paths. Without that reset, the next plain commit reverts their
  work.
- Running eight look lanes at once used a whole weekly budget in about a
  day (Fable, in V2). Three or four at a time last the week.

### Bible: what was wrong or missing

- §11.9's loop (fix one critic fault at a time) gave rounds of about +0.2.
  A per-change blind before/after score against the target, with two runs,
  was what separated real gains from noise. The bible has no such gate.
- §11.9 bars fog, light and grade changes, but critic round 8 asked for
  "distance shifts value and hue" in the Dry Deep, which is a fog change.
  Critics should get the same ban in their brief.
- The bible says nothing about shared-checkout lanes that commit through a
  private index (see above).

## V1 (2026-11-30)

Written 2026-11-30 at the end of the V1 build. `README.md` is the brief,
`docs/DESIGN.md` records the design decisions, this file is the to-do list.

## Where V1 stands

- The whole main quest is playable from a fresh save to the ending. A scripted
  player (`tools/playbot.js`) runs it start to finish with no console errors.
- 292 unit tests pass (`npm test`).
- Every boss except Captain Scuttle has been beaten by a bot that plays fair
  (walks, swings, rolls clear of about 60% of warned hits, drinks coconuts).
- **Not yet done by anyone: a full playthrough by a person on a real iPhone.**
  The brief's "done when" is exactly that, so V1 is a release candidate, not a
  finished game, until it happens.

## 1. Play it on the iPhone (a person, first)

`npm run dev`, open the Network address it prints on the phone, start from a
fresh save, play to the final boss. Things only thumbs and ears can judge:

- First-person thumb aiming with a ranged weapon. Does it feel as good as a
  mouse?
- Roll and jump timing against warned hits, now that a roll cancels a swing.
- Is the 4 s wait between heals fair or stingy?
- Admiral Maw and Old Hunger: fair with thumbs, or only fair for a bot?
- Sound. Every automated look ran muted, so the mix has never been heard.
- Frame rate and heat over a long session, and iOS Safari's bars and safe
  areas in both portrait and landscape.

Write down where it fell short; that list replaces section 2's order.

## 2. Known problems, most visible first

1. **Rustjaw arena camera.** Inside the Marigold wreck the chase camera gets
   squeezed against the timbers and the boss fills the portrait screen. The
   boom's "tilt up over the hero" escape in `src/game/camera.ts` does not
   trigger there. Probably wants a wider arena floor or see-through timbers.
2. **Captain Scuttle is untested.** The bot cannot board the pirate ship, so
   his health (x1.4) is a guess. Fight him by hand, or teach the bot to board.
3. **Level-20 boss echoes** (the endgame rematches) were never looked at
   closely for looks or balance.
4. **Pearl Warden and Admiral Maw (sword)** were measured with an 8 s heal
   wait. It is now 4 s, so they are a little easier than the numbers below.
   Re-run both.
5. **Landscape phone HUD and desktop HUD** were not looked at again after the
   last round of combat changes (potion cooldown ring, tips). Re-check both.
6. Feet may sink into the stair treads on Gull Rock. Seen once, not confirmed.
7. A "NaN geometry" console error appeared once and never again. The last
   full scripted run had none.

## 3. Balance as measured (bot, 60% dodge, no charms or skills)

| Boss                         | Result                         |
|------------------------------|--------------------------------|
| Rustjaw, level 5, sword      | won, 69 s, 0 deaths            |
| Admiral Maw, sword           | won, 58 s, 0 deaths (8 s heal) |
| Admiral Maw, anchor          | won, 52 s, 0 deaths, close     |
| Pearl Warden, sword          | won, 81 s, 0 deaths (8 s heal) |
| Old Hunger, 15 coconuts      | won, 119 to 126 s, 0 deaths    |

A hero who never dodges loses to Maw with 6 coconuts, and beats Old Hunger
with 15 coconuts and one death. Target: bosses last 1 to 2 minutes, dodging
matters, nobody is walled.

## 4. How to test

- **Port.** The dev server owns port 5391 (`vite.config.ts`) and refuses to
  start if it is taken, because many agents run servers on this machine. Use
  `DW_PORT=<n> npm run dev` for a second checkout. It listens on `localhost`.
- **Looking.** `tools/bots/open.sh` opens the game at iPhone 17 Pro size
  (402 x 874) in one reusable `agent-browser` session. Close the browser when
  done: `agent-browser close`.
- **Console handle.** `window.__dw` has `game`, `tp(x, z)`, `day(p)`,
  `tide(p)` and more; see `src/main.ts`.
- **Bots** (`tools/bots/`):
  - `trial.sh <fresh | saves/x.raw> <skill> <weapon | -> <until-quest>`:
    plays the quests with `tools/playbot.js` and fights each boss fairly with
    `boss-fair.js`.
  - `final-fair.sh <skill> <coconuts> [weapon]`: Old Hunger from a level-19
    save. Re-run on 2026-11-30 after the move into the repo: won in 119 s.
  - `walker.js`: an early-game player that never teleports; paste it in.
  - `saves/`: level 13 (before Admiral Maw), level 16 (before the Pearl
    Warden), level 19 (before Old Hunger). The level-5 save before Rustjaw
    was lost; make a new one by running `trial.sh fresh` up to `mq04_wreck` and
    copying `localStorage['driftwood-save-v1']`.
  - `trial.sh` was moved from a scratch folder and only syntax-checked since.

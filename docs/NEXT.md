# Driftwood Isle: where V1 stands and what is next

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

# Handover: the `sides` lane

Side quests, activities, the shop, the map and the small UI.
Played with real key and mouse events by two bots:

- `tools/slot.sh node tools/bots/sides.mjs [--q sq_skull] [--form portrait]`
- `tools/slot.sh node tools/bots/activities.mjs [--a race,storm]`

Staged: the main quests before it paid out, the hero at the quest's level about
25 m from the giver (an activity: at its start). The rest is played. Logs and
frames go to `tmp/sides/` and `tmp/acts/`.

## Side quests

D: played to the end on a desktop, P: on an upright phone, part: see below.

- **Seconds, Anyone?**: the echoes of the Mother of Lures and Rustjaw fell. The
  bot (level 20, weapons never upgraded) lost to Scuttle's echo seven times, so
  Maw, the Warden and the turn-in were not played. An earlier run of mine met
  the plain Rustjaw: the staged save had not beaten the bosses, so no echo woke.

| Quest               | Played | The moment            | Pays                |
|---------------------|--------|-----------------------|---------------------|
| Terror of the Tidepool | D P | Old Pincer in the palms | 40, gold charm   |
| Wish You Were Here  | D P    | Kit at the north gate | 60, Gullfeather     |
| Gerald Is Missing   | D P    | Gerald walks home     | 60, turtle charm    |
| Race the Tide       | D P    | The bell, the sea out | 50, kelp charm, food |
| Ghost Light         | D      | Dark falls as you sit | 70, Captain's Locket |
| Emerald Fever       | D      | A green one slips out | 160, Sharktooth     |
| The Vine That Walks | D      | Greatmaw; your name on the chart | 150, Moon |
| X Marks the Spot    | D P    | The vault grinds open | 300, and the vault  |
| Afraid of the Dark  | D      | The golem hums back   | 200, Bow Lantern    |
| Lightning in a Bottle | D    | The quarry's scaffold | 380, storm charm    |
| The Last Bell       | D      | The bell, then lights | 400, 3 Ginger Fizz  |
| Mother of Lures     | D      | Lumen's lost three    | 400, Abyss Lure     |
| The Storm That Hunts | D     | The rider in the storm | 400, 5 pearls      |
| Seconds, Anyone?    | part   | Five old foes again   | 400, 10 pearls      |

What changed in each:

- **Wish You Were Here**: two views moved; a view marks finds on the map.
- **Emerald Fever**: the green one comes after four brown ones.
- **Ghost Light, The Last Bell**: "Dark in 4:20" on the tracker; standing by the
  spot brings the dark. The Last Bell asked for five anglers where two lived and
  none came back while you stood there: it asks for three, and three are there.
- **Any hunt for two or more**: stand 6 s on its ground with none left and they
  come back (`refill` in `engine.ts`, `restock` in `spawner.ts`).
- **Lightning in a Bottle**: "Climb up to Stormglass" under the scaffold; the
  second crystal lay up on the works, it is on the quarry floor now.
- **The Storm That Hunts**: the storm comes about 15 s after the last one, not
  after minutes; the mark is called Gale-Rider.
- **Seconds, Anyone?**: Scuttle's echo was marked in the middle of the sea. It
  haunts Skull Cove, and the mark is there now.
- **Vistas, Race the Tide, Greatmaw, Dim**: a reward added to a thin purse.
- **All**: tracker lines are things to do; the last banner says what was paid.

## Activities

| Activity        | Played | Pays                    | Changed              |
|-----------------|--------|-------------------------|----------------------|
| Flying-Fish Race | D P   | dollars, 2 pearls       | pearls; ring count   |
| Storm Front     | D      | dollars, stormglass     | on the water only    |
| Low-Tide Treasure | D P  | 26 a hole, 85 at the end | count of holes      |
| Raid            | D      | dollars, Ginger Fizz    | "Raid!!" typo; count |
| Feeding Frenzy  | D P    | dollars, 2 coconuts     | count of foes        |
| Ghost Tide      | D      | dollars, ghost rope     | count of foes        |
| Whale Song      | D      | dollars (135 paid)      | says where to look   |
| Bounties        | D P    | paid at the camp's board | says where to go    |
| Tide bell       | D      | low water               | says why it is mute  |
| Zipline         | D P    | the ride                | arrows on the map    |
| Views           | D P    | finds put on the map    | new                  |
| Chests, caches, bottles, shells | D | dollars, pearls | reach is tested |
| Vents, risers   | D      | the way up              | "Swim up" at the top |

The countdown chip over the notices carries the count ("3 of 8 rings"), and the
banner at the end says what was paid. The chip was in the game all along; the
bots' own `hideClutter` had been deleting it, so older bot frames lack it.
A win is told before a place's name.
Not in the game: fishing. Not played: the bell lift, the root lifts.

## What was wrong, worst first

1. **Wish You Were Here could not be finished.** Two of the three views had
   snapped onto a railing and onto the lighthouse roof. Moved.
   `tests/finds-reach.test.ts` now checks every find in the world as built.
2. **Emerald Fever was a 1-in-16 grind** (930 s and still no skink). The green
   one now shows itself after four brown ones.
3. **Ghost Light and The Last Bell left you standing till dark.** The tracker
   counts down to it, and standing at the spot brings it on.
4. **A quest just taken was not the one tracked.** It is now.
5. **Gifts you already owned paid nothing.** They pay their price in dollars.
6. **Locked things said nothing.** Bells, levers and the lamp had a line for
   "not yet" that no player could see. They can be tried now, and say it.
7. **Things on a deck overhead**: the tracker went silent under them. It says
   "Climb up to ..." now.
8. **Happenings nobody went to** ended with a loss, a sound and a banner. They
   end without a word.
9. **The way out of Maelstrom Keep went back to its bottom.** The tracker says
   "Ride the Keep Riser up"; who drifted off its middle came out 30 m from the
   whirl's axis and, owning the chart, was taken down again, for ever. The whirl
   now lets go of whoever comes up from below until they are clear of it.
10. **After a fall off a cliff the tracker could name a place 78 m overhead**
   for as long as you stood there. It works the way out again.

## Economy

| Where from        | Sand dollars |
|-------------------|-------------:|
| Main story        | about 3,660  |
| Side quests       | about 3,070  |
| Bounties, at camp | about 5,470  |
| Caches            | about 1,700  |
| Shells            |          400 |
| All there is to buy | about 9,500 |

No price, gear or potion number changed, so the boss bots were not rerun.
What changed is that the money has somewhere to go: a wish by the purse
("155 / 210 Trimmed Sail"), a card in the shop with what you have beside what
you would get, "Save up for this", and no rows that do nothing for you.

W8, worked out in the simulation and not walked: a route past 17 isles by
somebody who knows where things lie pays 81 times in 27 minutes, never more than
75 s apart. There was enough to find; finding it was the gap. A view taken in
now marks what lies within 95 m of it on the map.

## Map, minimap, small UI

- `src/ui/chart.ts` draws the chart from the height contours, so it is sharp at
  every zoom. Fog is blank paper.
- The minimap's tide pill has an arrow and the minutes till the sea moves.
- No "tap" on a keyboard. Welcomes and hellos are dropped once you have left.
- Phone banners start under the quest chip. Locked slots are hidden on a desk,
  and the boat button shows a ray while riding one.

## The reviewer's places

- **#8, the wedge under Stiltwick**: gone. Walking W into the pocket ends at
  (-238.7, -2.9, 11.6); S, A and D each lead straight out.
- **#19, a buried lens**: gone at Skull Cove and Lighthouse Rock (8 of 8 views
  each) and at the mast at low tide. At high tide one of eight views from the
  mast still brings the lens within 1.2 m of the hero for a moment. It is never
  inside a solid. Left as it is.

## Traps

- **An authored spot snaps to the topmost floor in the built game**, roofs and
  rails included. The bare simulation world has none, so its tests pass. Use
  `browserSolids` as `tests/finds-reach.test.ts` does.
- Staged saves (`A.story`) used to mark bells as used up; no bell could be rung
  in one. Fixed in `tools/media/adapter.js`.
- `treeFor('work')` wipes its folder: two bots at once in one worktree break
  each other.

## Edits in other lanes' files

`env.ts` (dusk), `ways.ts` (the climb label), `systems.ts` (locked prompts),
`life/director.ts`, `audio/bindings.ts`, `combat/spawner.ts` and
`combat/index.ts` (one pinned angler, `restock`), `setpieceFx.ts` (waterspout),
`setpieces.ts` (the whirl lets go), `tests/combat-followups.test.ts` (the 6 s of
peace after a boss, from `e567890a`, had broken it on main),
`notice-logic.ts`, `chat.ts`, `life.ts`, `tools/bots/story.js`,
`tools/media/adapter.js`.

## Open

- A charm given by a quest and owned already pays its full shop price: the bot
  had a Storm Charm from a wisp, and Lightning in a Bottle paid 1,330.
- Mossback Spire's view takes two harpoon hauls. Reasoned from the height map,
  not climbed.
- The Mother of Lures fell in about ten seconds to a level 20 bot, and Scuttle's
  echo beat the same bot seven times. The echoes want a look by whoever tunes
  bosses, with the gear a player has by then.
- The boat in the bot's hands cuts corners near the Maelstrom; the tracker's own
  lane keeps 72 m off.
- Three or four headlines in a row (place, title, level) still queue for ten
  seconds or more after a busy fight.

# The HUD

The HUD in its contexts and every panel, in portrait, landscape and desktop.

Re-shoot: `node tools/media/shoot.mjs hud/` (see `../README.md`). Captions live in `tools/media/shots.js`; regenerate this file with `node tools/media/readme.mjs`.

## Contents

- [Exploring: the base HUD](#exploring-the-base-hud)
- [Exploring the Dry Deep](#exploring-the-dry-deep)
- [At the helm of the Sandpiper](#at-the-helm-of-the-sandpiper)
- [Holding your breath under water](#holding-your-breath-under-water)
- [Riding Skimmer the manta](#riding-skimmer-the-manta)
- [Aiming the harpoon in first person](#aiming-the-harpoon-in-first-person)
- [The flintlock with its two barrels](#the-flintlock-with-its-two-barrels)
- [Fighting: the target frame](#fighting-the-target-frame)
- [A named elite: Old Pincer](#a-named-elite-old-pincer)
- [A boss fight: the boss bar](#a-boss-fight-the-boss-bar)
- [Talking to Nana Koa](#talking-to-nana-koa)
- [An interaction prompt](#an-interaction-prompt)
- [The bag](#the-bag)
- [The quest journal](#the-quest-journal)
- [The map: the surface](#the-map-the-surface)
- [The map: the Dry Deep](#the-map-the-dry-deep)
- [The menu and settings](#the-menu-and-settings)
- [A shop: the Port Barnacle boatwright](#a-shop-the-port-barnacle-boatwright)
- [The bounty board](#the-bounty-board)
- [Washed Up: the death screen](#washed-up-the-death-screen)
- [Level up](#level-up)
- [Discovering a place](#discovering-a-place)
- [A quest complete](#a-quest-complete)
- [A message in a bottle](#a-message-in-a-bottle)
- [The title card](#the-title-card)

## Exploring: the base HUD

![Exploring: the base HUD, portrait 402x874](exploring-p.jpg) ![Exploring: the base HUD, landscape 874x402](exploring-l.jpg)

![Exploring: the base HUD, desktop 1440x900](exploring-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The base HUD while exploring: level badge, health bar and sand dollars top left, the tracked quest under them, the round minimap with the place name and three menu buttons top right; on the phone layouts, the attack, jump, dodge, skill and quick-slot buttons sit bottom right. On desktop the buttons shrink to a key-hint row under the health bar.
- **Where:** Castaway Camp (-62, 112); main quest The Dark Lamp.
- **Why:** Phone first: everything the thumb needs is in the bottom-right arc, everything you read is at the top (docs/DESIGN.md, The player; the layout per device in src/ui/hud.ts).

## Exploring the Dry Deep

![Exploring the Dry Deep, portrait 402x874](exploring-the-dry-deep-p.jpg) ![Exploring the Dry Deep, landscape 874x402](exploring-the-dry-deep-l.jpg)

![Exploring the Dry Deep, desktop 1440x900](exploring-the-dry-deep-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The same HUD in the Dry Deep: the minimap turns dark for the lower layer, the depth arrow under the marker reads 140 m, and the skill button shows the breaking wave.
- **Where:** Lanternroot (-76, 108), y -168; main quest Three Lanterns.
- **Why:** The map and markers follow the layer you are on (the lower-layer minimap in src/ui/hud.ts; layers in src/world/layout.ts).

## At the helm of the Sandpiper

![At the helm of the Sandpiper, portrait 402x874](sailing-p.jpg) ![At the helm of the Sandpiper, landscape 874x402](sailing-l.jpg)

![At the helm of the Sandpiper, desktop 1440x900](sailing-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The HUD at the helm: the 'Disembark' prompt, the sail button in place of the attack button, and the lantern and quick slot; the boat's wake and the Crown Stones ahead.
- **Where:** Open sea near (-40, 30), heading north; main quest Light the Lamp.
- **Why:** Sailing is its own movement mode with its own buttons (src/game/boat.ts; the sail layout in src/ui/hud.ts).

## Holding your breath under water

![Holding your breath under water, portrait 402x874](holding-breath-p.jpg) ![Holding your breath under water, landscape 874x402](holding-breath-l.jpg)

![Holding your breath under water, desktop 1440x900](holding-breath-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The breath bar: a pale blue bar under the health bar drains while the hero is under water without the Brass Breather, here at about a third.
- **Where:** Under water off Driftwood Isle (-30, -8, 62).
- **Why:** Breath limits early dives until the Brass Breather (docs/DESIGN.md, The player; breath in src/game/systems.ts).

## Riding Skimmer the manta

![Riding Skimmer the manta, portrait 402x874](riding-skimmer-p.jpg) ![Riding Skimmer the manta, landscape 874x402](riding-skimmer-l.jpg)

![Riding Skimmer the manta, desktop 1440x900](riding-skimmer-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Riding Skimmer the manta through the Coral Gardens: the hero on the ray's back, the HUD's ride buttons (dismount, boost) in place of combat.
- **Where:** The Coral Gardens (122, -10, 76); main quest The Floor of the Sea.
- **Why:** Skimmer is the fast way through the water and the ride down to the Dry Deep (callManta in src/game/traversal.ts).

## Aiming the harpoon in first person

![Aiming the harpoon in first person, portrait 402x874](aiming-the-harpoon-p.jpg) ![Aiming the harpoon in first person, landscape 874x402](aiming-the-harpoon-l.jpg)

![Aiming the harpoon in first person, desktop 1440x900](aiming-the-harpoon-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Aiming the Harpoon Gun: the view goes first person, the harpoon in the right hand, a crosshair, and the fire and holster buttons replace the melee set.
- **Where:** Castaway Camp jetty (-62, 112), looking south-east.
- **Why:** 'Drawing a ranged weapon goes first person' (docs/DESIGN.md, The player; setAim in src/game/actions.ts).

## The flintlock with its two barrels

![The flintlock with its two barrels](aiming-the-flintlock.jpg)

- **What:** The Twin-Barrel Flintlock aimed in first person, the crosshair, the two-pip ammo readout, and the barrel button (a cloud for the air barrel) above the fire button.
- **Where:** Port Barnacle quay (4, -184); main quest Into the Maelstrom.
- **Why:** Air barrel is hitscan, water barrel a slow piercing bolt; the barrel swaps by hand or by going under water (docs/DESIGN.md; the barrel in src/game/actions.ts).

## Fighting: the target frame

![Fighting: the target frame, portrait 402x874](target-frame-p.jpg) ![Fighting: the target frame, landscape 874x402](target-frame-l.jpg)

![Fighting: the target frame, desktop 1440x900](target-frame-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Fighting a Bilge Deckhand: his health bar and level over his head, the hero wading in from the sandbar.
- **Where:** Gullwing Shoals (-68, -52), a deckhand spawned in front of the hero.
- **Why:** The focused enemy gets a health bar of its own (the target frame in src/ui/hud.ts).

## A named elite: Old Pincer

![A named elite: Old Pincer](elite-target.jpg)

- **What:** Old Pincer, a named elite crab, with his name over his health bar, a damage number popping as he hits the hero.
- **Where:** Driftwood's west beach (-90, 128), his tidepool lair.
- **Why:** Named elites sit in fixed lairs and drop a first-kill reward (LAIRS in src/sim/combat/spawner.ts; loot in src/sim/progress/loot.ts).

## A boss fight: the boss bar

![A boss fight: the boss bar, portrait 402x874](boss-bar-p.jpg) ![A boss fight: the boss bar, landscape 874x402](boss-bar-l.jpg)

![A boss fight: the boss bar, desktop 1440x900](boss-bar-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Weak: the boss bar for Bosun Rustjaw ('Level 6 · Boss') across the top of the screen on the Marigold's hold floor; Rustjaw himself is hidden in the sand of the hold and out of sight.
- **Where:** The Marigold (-172, 40) at low tide; main quest Low Tide at the Marigold, 'Beat Bosun Rustjaw'.
- **Why:** A boss takes over the top of the screen and hides the waymarker (the boss bar in src/ui/hud.ts; Rustjaw in src/sim/combat/bosses.ts).

## Talking to Nana Koa

![Talking to Nana Koa, portrait 402x874](talking-p.jpg) ![Talking to Nana Koa, landscape 874x402](talking-l.jpg)

![Talking to Nana Koa, desktop 1440x900](talking-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Talking to Nana Koa: the camera closes on her, her name and role in a gold tag, her line in a panel at the bottom with a Next button.
- **Where:** Castaway Camp (-70, 103); main quest Washed Ashore.
- **Why:** Dialogue is short and funny and takes the lower third so the speaker stays in view (src/sim/quests/content/npcs.ts; the dialog in src/ui/hud.ts).

## An interaction prompt

![An interaction prompt](prompt.jpg)

- **What:** An interaction prompt: the hero at Castaway Camp's bounty board, the 'Bounties - Bounty Board' button beside him, a quest-giver's marker at the left.
- **Where:** Castaway Camp bounty board (-67, 104).
- **Why:** Anything you can use shows one prompt button near the thumb (the prompt in src/ui/hud.ts).

## The bag

![The bag, portrait 402x874](bag-p.jpg) ![The bag, landscape 874x402](bag-l.jpg)

![The bag, desktop 1440x900](bag-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The bag: the melee, ranged and two charm slots at the top, everything you carry below, and the selected item's card (Driftwood Sword, form 4) with what it does.
- **Where:** Opened from the bag button; main quest Into the Maelstrom.
- **Why:** Two charm slots, one melee, one ranged (docs/DESIGN.md, The player; the bag in src/ui/panels.ts).

## The quest journal

![The quest journal, portrait 402x874](journal-p.jpg) ![The quest journal, landscape 874x402](journal-l.jpg)

![The quest journal, desktop 1440x900](journal-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The quest journal: the tracked quest with its level, the finished list ticked off, and the quest's story text with its current step.
- **Where:** Opened from the journal button; main quest Into the Maelstrom.
- **Why:** Quests, bounties and finds in one place, with the story kept short (the journal in src/ui/panels.ts).

## The map: the surface

![The map: the surface, portrait 402x874](map-surface-p.jpg) ![The map: the surface, landscape 874x402](map-surface-l.jpg)

![The map: the surface, desktop 1440x900](map-surface-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The map's surface tab: every island in the cube from above, the hero's arrow on Driftwood Isle, the quest marker, 'Day - tide high' at the bottom.
- **Where:** Opened from the minimap; on the surface.
- **Why:** The map shows the layer you are on and says the time and the tide, which open paths (the map in src/ui/panels.ts).

## The map: the Dry Deep

![The map: the Dry Deep, portrait 402x874](map-dry-deep-p.jpg) ![The map: the Dry Deep, landscape 874x402](map-dry-deep-l.jpg)

![The map: the Dry Deep, desktop 1440x900](map-dry-deep-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The map's Dry Deep tab: the lower layer's floor in blue relief, the Throne's ring and the Trench, the hero at Lanternroot, 'your quest is above the sea'.
- **Where:** Opened at Lanternroot (y -168).
- **Why:** The map opens on the layer you stand on, with the other a tab away (mapLower in src/ui/panels.ts).

## The menu and settings

![The menu and settings, portrait 402x874](settings-p.jpg) ![The menu and settings, landscape 874x402](settings-l.jpg)

![The menu and settings, desktop 1440x900](settings-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The menu: master volume, music, sound effects, look sensitivity and graphics detail as pip bars, Save, Unstick me, New game, and the how-to-play list for this layout (touch or keys).
- **Where:** Opened from the gear button.
- **Why:** Small, plain settings; the controls help changes with the device (the menu in src/ui/panels.ts).

## A shop: the Port Barnacle boatwright

![A shop: the Port Barnacle boatwright, portrait 402x874](shop-p.jpg) ![A shop: the Port Barnacle boatwright, landscape 874x402](shop-l.jpg)

![A shop: the Port Barnacle boatwright, desktop 1440x900](shop-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Port Barnacle boatwright's shop: Broad Sail, Bow Lantern and Diving Bell with their prices, the diving bell greyed until you can afford it.
- **Where:** Port Barnacle quay, the boat shop; main quest Into the Maelstrom.
- **Why:** Boat fittings are what you buy with sand dollars (shop 'port_boat' in src/sim/quests/content/npcs.ts).

## The bounty board

![The bounty board, portrait 402x874](bounty-board-p.jpg) ![The bounty board, landscape 874x402](bounty-board-l.jpg)

![The bounty board, desktop 1440x900](bounty-board-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The bounty board: one row per creature, a skull and reward to claim for each one beaten, '???' for the ones you have not met, '6 of 39 creatures bested'.
- **Where:** Castaway Camp's board.
- **Why:** A collection to chase across the whole roster, with titles to earn (src/sim/quests/content/bounties.ts).

## Washed Up: the death screen

![Washed Up: the death screen, portrait 402x874](washed-up-p.jpg) ![Washed Up: the death screen, landscape 874x402](washed-up-l.jpg)

![Washed Up: the death screen, desktop 1440x900](washed-up-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Washed Up: the death screen over a dimmed view of the hero on the ground, 'The tide carries you back to camp' and a Get back up button.
- **Where:** Castaway Camp, the hero killed by script.
- **Why:** 'Death: respawn at the last safe place, lose nothing but a little pride' (docs/DESIGN.md, The player; the screen in src/ui/hud.ts).

## Level up

![Level up, portrait 402x874](level-up-p.jpg) ![Level up, landscape 874x402](level-up-l.jpg)

(portrait 402x874; landscape 874x402)

- **What:** Level up: the 'Level 5' banner with 'Stronger, tougher, saltier', the XP gain popping on the left, and a toast that the sword has grown into the Barnacled Blade.
- **Where:** The south beach of Driftwood Isle.
- **Why:** The Driftwood Sword grows at levels 5, 10, 15 and 20 (docs/DESIGN.md, The player; banners in src/ui/hud.ts).

## Discovering a place

![Discovering a place](discovered.jpg)

- **What:** Discovering a place: the 'Discovered Lanternroot' banner with its one-line description, the XP for finding it, and a toast that the Driftwood Root Lift stirs.
- **Where:** Lanternroot (-74, 110), y -168.
- **Why:** Every named place pays out once and tells you something about itself (PLACES in src/world/layout.ts).

## A quest complete

![A quest complete, portrait 402x874](quest-complete-p.jpg) ![A quest complete, landscape 874x402](quest-complete-l.jpg)

(portrait 402x874; landscape 874x402)

- **What:** Quest complete: 'Light the Lamp' banner, the XP and sand dollar rewards, and the toasts telling what changed: the lighthouse beam points at the Crown Stones.
- **Where:** The top of Lighthouse Rock (-116, -128); main quest Light the Lamp.
- **Why:** Every main quest ends by changing the world, and the HUD says how (mq05_lamp in src/sim/quests/content/main.ts).

## A message in a bottle

![A message in a bottle](bottle-note.jpg)

- **What:** A message in a bottle: a parchment note over the dimmed game, 'tap to close'.
- **Where:** Stiltwick landing (-214, -10), one of the bottle collectibles.
- **Why:** Bottles are a collectible with a joke or a hint each (src/sim/quests/content/collectibles.ts; showNote in src/ui/panels.ts).

## The title card

![The title card, portrait 402x874](title-card-p.jpg) ![The title card, landscape 874x402](title-card-l.jpg)

![The title card, desktop 1440x900](title-card-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The title card: 'Driftwood Isle' in big type over the island, 'The sea is held up. Go and see what is under it.', a Wash ashore button and 'Best with sound on'.
- **Where:** The game's first screen (no ?nt).
- **Why:** The pitch in one line, then straight into the game (src/ui/title.ts).

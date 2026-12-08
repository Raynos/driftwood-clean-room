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

<a href="exploring-p.jpg"><img src="exploring-p.jpg" height="180" alt="Exploring: the base HUD, portrait 402x874"></a> <a href="exploring-l.jpg"><img src="exploring-l.jpg" height="180" alt="Exploring: the base HUD, landscape 874x402"></a> <a href="exploring-d.jpg"><img src="exploring-d.jpg" height="180" alt="Exploring: the base HUD, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The base HUD while exploring: level badge, health bar and sand dollars top left, the tracked quest under them, the round minimap with the place name and three menu buttons top right; on the phone layouts, the attack, jump, dodge, skill and quick-slot buttons sit bottom right. On desktop the buttons shrink to a key-hint row under the health bar.
- **Where:** Castaway Camp (-62, 112); main quest The Dark Lamp.
- **Why:** Phone first: everything the thumb needs is in the bottom-right arc, everything you read is at the top (docs/DESIGN.md, The player; the layout per device in src/ui/hud.ts).

## Exploring the Dry Deep

<a href="exploring-the-dry-deep-p.jpg"><img src="exploring-the-dry-deep-p.jpg" height="180" alt="Exploring the Dry Deep, portrait 402x874"></a> <a href="exploring-the-dry-deep-l.jpg"><img src="exploring-the-dry-deep-l.jpg" height="180" alt="Exploring the Dry Deep, landscape 874x402"></a> <a href="exploring-the-dry-deep-d.jpg"><img src="exploring-the-dry-deep-d.jpg" height="180" alt="Exploring the Dry Deep, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The same HUD in the Dry Deep: the minimap turns dark for the lower layer, the depth arrow under the marker reads 140 m, and the skill button shows the breaking wave.
- **Where:** Lanternroot (-76, 108), y -168; main quest Three Lanterns.
- **Why:** The map and markers follow the layer you are on (the lower-layer minimap in src/ui/hud.ts; layers in src/world/layout.ts).

## At the helm of the Sandpiper

<a href="sailing-p.jpg"><img src="sailing-p.jpg" height="180" alt="At the helm of the Sandpiper, portrait 402x874"></a> <a href="sailing-l.jpg"><img src="sailing-l.jpg" height="180" alt="At the helm of the Sandpiper, landscape 874x402"></a> <a href="sailing-d.jpg"><img src="sailing-d.jpg" height="180" alt="At the helm of the Sandpiper, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The HUD at the helm: the 'Disembark' prompt, the sail button in place of the attack button, and the lantern and quick slot; the boat's wake and the Crown Stones ahead.
- **Where:** Open sea near (-40, 30), heading north; main quest Light the Lamp.
- **Why:** Sailing is its own movement mode with its own buttons (src/game/boat.ts; the sail layout in src/ui/hud.ts).

## Holding your breath under water

<a href="holding-breath-p.jpg"><img src="holding-breath-p.jpg" height="180" alt="Holding your breath under water, portrait 402x874"></a> <a href="holding-breath-l.jpg"><img src="holding-breath-l.jpg" height="180" alt="Holding your breath under water, landscape 874x402"></a> <a href="holding-breath-d.jpg"><img src="holding-breath-d.jpg" height="180" alt="Holding your breath under water, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The breath bar: a pale blue bar under the health bar drains while the hero is under water without the Brass Breather, here at about a third.
- **Where:** Under water off Driftwood Isle (-30, -8, 62).
- **Why:** Breath limits early dives until the Brass Breather (docs/DESIGN.md, The player; breath in src/game/systems.ts).

## Riding Skimmer the manta

<a href="riding-skimmer-p.jpg"><img src="riding-skimmer-p.jpg" height="180" alt="Riding Skimmer the manta, portrait 402x874"></a> <a href="riding-skimmer-l.jpg"><img src="riding-skimmer-l.jpg" height="180" alt="Riding Skimmer the manta, landscape 874x402"></a> <a href="riding-skimmer-d.jpg"><img src="riding-skimmer-d.jpg" height="180" alt="Riding Skimmer the manta, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Riding Skimmer the manta through the Coral Gardens: the hero on the ray's back, the HUD's ride buttons (dismount, boost) in place of combat.
- **Where:** The Coral Gardens (122, -10, 76); main quest The Floor of the Sea.
- **Why:** Skimmer is the fast way through the water and the ride down to the Dry Deep (callManta in src/game/traversal.ts).

## Aiming the harpoon in first person

<a href="aiming-the-harpoon-p.jpg"><img src="aiming-the-harpoon-p.jpg" height="180" alt="Aiming the harpoon in first person, portrait 402x874"></a> <a href="aiming-the-harpoon-l.jpg"><img src="aiming-the-harpoon-l.jpg" height="180" alt="Aiming the harpoon in first person, landscape 874x402"></a> <a href="aiming-the-harpoon-d.jpg"><img src="aiming-the-harpoon-d.jpg" height="180" alt="Aiming the harpoon in first person, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Aiming the Harpoon Gun: the view goes first person, the harpoon in the right hand, a crosshair, and the fire and holster buttons replace the melee set.
- **Where:** Castaway Camp jetty (-62, 112), looking south-east.
- **Why:** 'Drawing a ranged weapon goes first person' (docs/DESIGN.md, The player; setAim in src/game/actions.ts).

## The flintlock with its two barrels

<a href="aiming-the-flintlock-p.jpg"><img src="aiming-the-flintlock-p.jpg" height="180" alt="The flintlock with its two barrels, portrait 402x874"></a> <a href="aiming-the-flintlock-l.jpg"><img src="aiming-the-flintlock-l.jpg" height="180" alt="The flintlock with its two barrels, landscape 874x402"></a> <a href="aiming-the-flintlock-d.jpg"><img src="aiming-the-flintlock-d.jpg" height="180" alt="The flintlock with its two barrels, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Twin-Barrel Flintlock aimed in first person, the crosshair, the two-pip ammo readout, and the barrel button (a cloud for the air barrel) above the fire button.
- **Where:** Port Barnacle quay (4, -184); main quest Into the Maelstrom.
- **Why:** Air barrel is hitscan, water barrel a slow piercing bolt; the barrel swaps by hand or by going under water (docs/DESIGN.md; the barrel in src/game/actions.ts).

## Fighting: the target frame

<a href="target-frame-p.jpg"><img src="target-frame-p.jpg" height="180" alt="Fighting: the target frame, portrait 402x874"></a> <a href="target-frame-l.jpg"><img src="target-frame-l.jpg" height="180" alt="Fighting: the target frame, landscape 874x402"></a> <a href="target-frame-d.jpg"><img src="target-frame-d.jpg" height="180" alt="Fighting: the target frame, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Fighting a Bilge Deckhand: his health bar and level over his head, the hero wading in from the sandbar.
- **Where:** Gullwing Shoals (-68, -52), a deckhand spawned in front of the hero.
- **Why:** The focused enemy gets a health bar of its own (the target frame in src/ui/hud.ts).

## A named elite: Old Pincer

<a href="elite-target-p.jpg"><img src="elite-target-p.jpg" height="180" alt="A named elite: Old Pincer, portrait 402x874"></a> <a href="elite-target-l.jpg"><img src="elite-target-l.jpg" height="180" alt="A named elite: Old Pincer, landscape 874x402"></a> <a href="elite-target-d.jpg"><img src="elite-target-d.jpg" height="180" alt="A named elite: Old Pincer, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Old Pincer, a named elite crab, with his name over his health bar, a damage number popping as he hits the hero.
- **Where:** Driftwood's west beach (-90, 128), his tidepool lair.
- **Why:** Named elites sit in fixed lairs and drop a first-kill reward (LAIRS in src/sim/combat/spawner.ts; loot in src/sim/progress/loot.ts).

## A boss fight: the boss bar

<a href="boss-bar-p.jpg"><img src="boss-bar-p.jpg" height="180" alt="A boss fight: the boss bar, portrait 402x874"></a> <a href="boss-bar-l.jpg"><img src="boss-bar-l.jpg" height="180" alt="A boss fight: the boss bar, landscape 874x402"></a> <a href="boss-bar-d.jpg"><img src="boss-bar-d.jpg" height="180" alt="A boss fight: the boss bar, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The boss bar for Bosun Rustjaw ('Level 6 · Boss') across the top of the screen; Rustjaw, a blue-and-orange crab, waits under the Marigold's ribs ahead of the hero.
- **Where:** The Marigold (-172, 40) at low tide; main quest Low Tide at the Marigold, 'Beat Bosun Rustjaw'.
- **Why:** A boss takes over the top of the screen and hides the waymarker (the boss bar in src/ui/hud.ts; Rustjaw in src/sim/combat/bosses.ts).

## Talking to Nana Koa

<a href="talking-p.jpg"><img src="talking-p.jpg" height="180" alt="Talking to Nana Koa, portrait 402x874"></a> <a href="talking-l.jpg"><img src="talking-l.jpg" height="180" alt="Talking to Nana Koa, landscape 874x402"></a> <a href="talking-d.jpg"><img src="talking-d.jpg" height="180" alt="Talking to Nana Koa, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Talking to Nana Koa: the camera closes on her, her name and role in a gold tag, her line in a panel at the bottom with a Next button.
- **Where:** Castaway Camp (-70, 103); main quest Washed Ashore.
- **Why:** Dialogue is short and funny and takes the lower third so the speaker stays in view (src/sim/quests/content/npcs.ts; the dialog in src/ui/hud.ts).

## An interaction prompt

<a href="prompt-p.jpg"><img src="prompt-p.jpg" height="180" alt="An interaction prompt, portrait 402x874"></a> <a href="prompt-l.jpg"><img src="prompt-l.jpg" height="180" alt="An interaction prompt, landscape 874x402"></a> <a href="prompt-d.jpg"><img src="prompt-d.jpg" height="180" alt="An interaction prompt, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** An interaction prompt: the hero at Castaway Camp's bounty board, the 'Bounties - Bounty Board' button beside him, a quest-giver's marker at the left.
- **Where:** Castaway Camp bounty board (-67, 104).
- **Why:** Anything you can use shows one prompt button near the thumb (the prompt in src/ui/hud.ts).

## The bag

<a href="bag-p.jpg"><img src="bag-p.jpg" height="180" alt="The bag, portrait 402x874"></a> <a href="bag-l.jpg"><img src="bag-l.jpg" height="180" alt="The bag, landscape 874x402"></a> <a href="bag-d.jpg"><img src="bag-d.jpg" height="180" alt="The bag, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The bag: the melee, ranged and two charm slots at the top, everything you carry below, and the selected item's card (Driftwood Sword, form 4) with what it does.
- **Where:** Opened from the bag button; main quest Into the Maelstrom.
- **Why:** Two charm slots, one melee, one ranged (docs/DESIGN.md, The player; the bag in src/ui/panels.ts).

## The quest journal

<a href="journal-p.jpg"><img src="journal-p.jpg" height="180" alt="The quest journal, portrait 402x874"></a> <a href="journal-l.jpg"><img src="journal-l.jpg" height="180" alt="The quest journal, landscape 874x402"></a> <a href="journal-d.jpg"><img src="journal-d.jpg" height="180" alt="The quest journal, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The quest journal: the tracked quest with its level, the finished list ticked off, and the quest's story text with its current step.
- **Where:** Opened from the journal button; main quest Into the Maelstrom.
- **Why:** Quests, bounties and finds in one place, with the story kept short (the journal in src/ui/panels.ts).

## The map: the surface

<a href="map-surface-p.jpg"><img src="map-surface-p.jpg" height="180" alt="The map: the surface, portrait 402x874"></a> <a href="map-surface-l.jpg"><img src="map-surface-l.jpg" height="180" alt="The map: the surface, landscape 874x402"></a> <a href="map-surface-d.jpg"><img src="map-surface-d.jpg" height="180" alt="The map: the surface, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The map's surface tab: every island in the cube from above, the hero's arrow on Driftwood Isle, the quest marker, 'Day - tide high' at the bottom.
- **Where:** Opened from the minimap; on the surface.
- **Why:** The map shows the layer you are on and says the time and the tide, which open paths (the map in src/ui/panels.ts).

## The map: the Dry Deep

<a href="map-dry-deep-p.jpg"><img src="map-dry-deep-p.jpg" height="180" alt="The map: the Dry Deep, portrait 402x874"></a> <a href="map-dry-deep-l.jpg"><img src="map-dry-deep-l.jpg" height="180" alt="The map: the Dry Deep, landscape 874x402"></a> <a href="map-dry-deep-d.jpg"><img src="map-dry-deep-d.jpg" height="180" alt="The map: the Dry Deep, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The map's Dry Deep tab: the lower layer's floor in blue relief, the Throne's ring and the Trench, the hero at Lanternroot, 'your quest is above the sea'.
- **Where:** Opened at Lanternroot (y -168).
- **Why:** The map opens on the layer you stand on, with the other a tab away (mapLower in src/ui/panels.ts).

## The menu and settings

<a href="settings-p.jpg"><img src="settings-p.jpg" height="180" alt="The menu and settings, portrait 402x874"></a> <a href="settings-l.jpg"><img src="settings-l.jpg" height="180" alt="The menu and settings, landscape 874x402"></a> <a href="settings-d.jpg"><img src="settings-d.jpg" height="180" alt="The menu and settings, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The menu: master volume, music, sound effects, look sensitivity and graphics detail as pip bars, Save, Unstick me, New game, and the how-to-play list for this layout (touch or keys).
- **Where:** Opened from the gear button.
- **Why:** Small, plain settings; the controls help changes with the device (the menu in src/ui/panels.ts).

## A shop: the Port Barnacle boatwright

<a href="shop-p.jpg"><img src="shop-p.jpg" height="180" alt="A shop: the Port Barnacle boatwright, portrait 402x874"></a> <a href="shop-l.jpg"><img src="shop-l.jpg" height="180" alt="A shop: the Port Barnacle boatwright, landscape 874x402"></a> <a href="shop-d.jpg"><img src="shop-d.jpg" height="180" alt="A shop: the Port Barnacle boatwright, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Port Barnacle boatwright's shop: Broad Sail, Bow Lantern and Diving Bell with their prices, the diving bell greyed until you can afford it.
- **Where:** Port Barnacle quay, the boat shop; main quest Into the Maelstrom.
- **Why:** Boat fittings are what you buy with sand dollars (shop 'port_boat' in src/sim/quests/content/npcs.ts).

## The bounty board

<a href="bounty-board-p.jpg"><img src="bounty-board-p.jpg" height="180" alt="The bounty board, portrait 402x874"></a> <a href="bounty-board-l.jpg"><img src="bounty-board-l.jpg" height="180" alt="The bounty board, landscape 874x402"></a> <a href="bounty-board-d.jpg"><img src="bounty-board-d.jpg" height="180" alt="The bounty board, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The bounty board: one row per creature, a skull and reward to claim for each one beaten, '???' for the ones you have not met, '6 of 39 creatures bested'.
- **Where:** Castaway Camp's board.
- **Why:** A collection to chase across the whole roster, with titles to earn (src/sim/quests/content/bounties.ts).

## Washed Up: the death screen

<a href="washed-up-p.jpg"><img src="washed-up-p.jpg" height="180" alt="Washed Up: the death screen, portrait 402x874"></a> <a href="washed-up-l.jpg"><img src="washed-up-l.jpg" height="180" alt="Washed Up: the death screen, landscape 874x402"></a> <a href="washed-up-d.jpg"><img src="washed-up-d.jpg" height="180" alt="Washed Up: the death screen, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Washed Up: the death screen over a dimmed view of the hero on the ground, 'The tide carries you back to camp' and a Get back up button.
- **Where:** Castaway Camp, the hero killed by script.
- **Why:** 'Death: respawn at the last safe place, lose nothing but a little pride' (docs/DESIGN.md, The player; the screen in src/ui/hud.ts).

## Level up

<a href="level-up-p.jpg"><img src="level-up-p.jpg" height="180" alt="Level up, portrait 402x874"></a> <a href="level-up-l.jpg"><img src="level-up-l.jpg" height="180" alt="Level up, landscape 874x402"></a> <a href="level-up-d.jpg"><img src="level-up-d.jpg" height="180" alt="Level up, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Level up: the 'Level 5' banner with 'Stronger, tougher, saltier', the XP gain popping on the left, and a toast that the sword has grown into the Barnacled Blade.
- **Where:** The south beach of Driftwood Isle.
- **Why:** The Driftwood Sword grows at levels 5, 10, 15 and 20 (docs/DESIGN.md, The player; banners in src/ui/hud.ts).

## Discovering a place

<a href="discovered-p.jpg"><img src="discovered-p.jpg" height="180" alt="Discovering a place, portrait 402x874"></a> <a href="discovered-l.jpg"><img src="discovered-l.jpg" height="180" alt="Discovering a place, landscape 874x402"></a> <a href="discovered-d.jpg"><img src="discovered-d.jpg" height="180" alt="Discovering a place, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Discovering a place: the 'Discovered Lanternroot' banner with its one-line description, the XP for finding it, and a toast that the Driftwood Root Lift stirs.
- **Where:** Lanternroot (-74, 110), y -168.
- **Why:** Every named place pays out once and tells you something about itself (PLACES in src/world/layout.ts).

## A quest complete

<a href="quest-complete-p.jpg"><img src="quest-complete-p.jpg" height="180" alt="A quest complete, portrait 402x874"></a> <a href="quest-complete-l.jpg"><img src="quest-complete-l.jpg" height="180" alt="A quest complete, landscape 874x402"></a> <a href="quest-complete-d.jpg"><img src="quest-complete-d.jpg" height="180" alt="A quest complete, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Quest complete: 'Light the Lamp' banner, the XP and sand dollar rewards, and the toasts telling what changed: the lighthouse beam points at the Crown Stones.
- **Where:** The top of Lighthouse Rock (-116, -128); main quest Light the Lamp.
- **Why:** Every main quest ends by changing the world, and the HUD says how (mq05_lamp in src/sim/quests/content/main.ts).

## A message in a bottle

<a href="bottle-note-p.jpg"><img src="bottle-note-p.jpg" height="180" alt="A message in a bottle, portrait 402x874"></a> <a href="bottle-note-l.jpg"><img src="bottle-note-l.jpg" height="180" alt="A message in a bottle, landscape 874x402"></a> <a href="bottle-note-d.jpg"><img src="bottle-note-d.jpg" height="180" alt="A message in a bottle, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** A message in a bottle: a parchment note over the dimmed game, 'tap to close'.
- **Where:** Staged on the Stiltwick landing (-218, -6), near one of the bottle collectibles.
- **Why:** Bottles are a collectible with a joke or a hint each (src/sim/quests/content/collectibles.ts; showNote in src/ui/panels.ts).

## The title card

<a href="title-card-p.jpg"><img src="title-card-p.jpg" height="180" alt="The title card, portrait 402x874"></a> <a href="title-card-l.jpg"><img src="title-card-l.jpg" height="180" alt="The title card, landscape 874x402"></a> <a href="title-card-d.jpg"><img src="title-card-d.jpg" height="180" alt="The title card, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The title card: 'Driftwood Isle' in big type over the island, 'The sea is held up. Go and see what is under it.', a Wash ashore button and 'Best with sound on'.
- **Where:** The game's first screen (no ?nt).
- **Why:** The pitch in one line, then straight into the game (src/ui/title.ts).

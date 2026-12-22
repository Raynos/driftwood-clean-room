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

- **What:** The base HUD while exploring: level, health bar and sand dollars with the next purchase at the top left; the minimap with the tide's clock and the tracked quest with its way there. On the phone layouts the attack, jump, dodge and skill buttons sit under the right thumb and the bag, journal, menu and chat buttons run down the edge; on desktop the abilities are one row of keys at the bottom.
- **Where:** Castaway Camp (-62, 112); main quest The Dark Lamp.
- **Why:** Phone first: everything the thumb needs is in the bottom-right arc, everything you read is at the top (docs/DESIGN.md, The player; the layout per device in src/ui/hud.ts).

## Exploring the Dry Deep

<a href="exploring-the-dry-deep-p.jpg"><img src="exploring-the-dry-deep-p.jpg" height="180" alt="Exploring the Dry Deep, portrait 402x874"></a> <a href="exploring-the-dry-deep-l.jpg"><img src="exploring-the-dry-deep-l.jpg" height="180" alt="Exploring the Dry Deep, landscape 874x402"></a> <a href="exploring-the-dry-deep-d.jpg"><img src="exploring-the-dry-deep-d.jpg" height="180" alt="Exploring the Dry Deep, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The same HUD in Lanternroot: the minimap turns dark for the lower layer, the quest is Three Lanterns, and the skill button now shows the breaking wave.
- **Where:** Lanternroot (-76, 108), y -168; main quest Three Lanterns.
- **Why:** The map and markers follow the layer you are on (src/ui/hud.ts; the layers in src/world/layout.ts).

## At the helm of the Sandpiper

<a href="sailing-p.jpg"><img src="sailing-p.jpg" height="180" alt="At the helm of the Sandpiper, portrait 402x874"></a> <a href="sailing-l.jpg"><img src="sailing-l.jpg" height="180" alt="At the helm of the Sandpiper, landscape 874x402"></a> <a href="sailing-d.jpg"><img src="sailing-d.jpg" height="180" alt="At the helm of the Sandpiper, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The HUD at the helm: the 'Disembark' prompt, the sail in place of the sword, the harpoon beside it; the Crown Stones, the Grinning Gull and the lighthouse ahead.
- **Where:** Open sea near (-40, 30), heading north; main quest Light the Lamp.
- **Why:** Sailing is its own movement mode with its own buttons (src/game/boat.ts; the sail layout in src/ui/hud.ts).

## Holding your breath under water

<a href="holding-breath-p.jpg"><img src="holding-breath-p.jpg" height="180" alt="Holding your breath under water, portrait 402x874"></a> <a href="holding-breath-l.jpg"><img src="holding-breath-l.jpg" height="180" alt="Holding your breath under water, landscape 874x402"></a> <a href="holding-breath-d.jpg"><img src="holding-breath-d.jpg" height="180" alt="Holding your breath under water, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The breath bar: a thin bar under the health bar, about a third left, and an icon beside it, while Kit swims over the Coral Gardens without the Brass Breather.
- **Where:** The Coral Gardens (119, -10, 79); main quest The Dark Lamp, before the breather.
- **Why:** Breath limits early dives until the Brass Breather (docs/DESIGN.md, The player; breath in src/game/systems.ts).

## Riding Skimmer the manta

<a href="riding-skimmer-p.jpg"><img src="riding-skimmer-p.jpg" height="180" alt="Riding Skimmer the manta, portrait 402x874"></a> <a href="riding-skimmer-l.jpg"><img src="riding-skimmer-l.jpg" height="180" alt="Riding Skimmer the manta, landscape 874x402"></a> <a href="riding-skimmer-d.jpg"><img src="riding-skimmer-d.jpg" height="180" alt="Riding Skimmer the manta, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Riding Skimmer the manta over the Coral Gardens: Kit on the ray's back, a 'Dismount' prompt, and the ride's own buttons in place of the sword.
- **Where:** The Coral Gardens (122, -10, 76); main quest The Floor of the Sea.
- **Why:** Skimmer is the fast way through the water and the ride down to the Dry Deep (callManta in src/game/traversal.ts).

## Aiming the harpoon in first person

<a href="aiming-the-harpoon-p.jpg"><img src="aiming-the-harpoon-p.jpg" height="180" alt="Aiming the harpoon in first person, portrait 402x874"></a> <a href="aiming-the-harpoon-l.jpg"><img src="aiming-the-harpoon-l.jpg" height="180" alt="Aiming the harpoon in first person, landscape 874x402"></a> <a href="aiming-the-harpoon-d.jpg"><img src="aiming-the-harpoon-d.jpg" height="180" alt="Aiming the harpoon in first person, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Aiming the Harpoon Gun on the beach: the view goes first person, the gun in both hands, a crosshair, and fire, holster and skill buttons in place of the melee set; the Sandpiper at the jetty and Mossback across the sound.
- **Where:** Castaway Camp jetty (-62, 112), looking south-east.
- **Why:** 'Drawing a ranged weapon goes first person' (docs/DESIGN.md, The player; setAim in src/game/actions.ts).

## The flintlock with its two barrels

<a href="aiming-the-flintlock-p.jpg"><img src="aiming-the-flintlock-p.jpg" height="180" alt="The flintlock with its two barrels, portrait 402x874"></a> <a href="aiming-the-flintlock-l.jpg"><img src="aiming-the-flintlock-l.jpg" height="180" alt="The flintlock with its two barrels, landscape 874x402"></a> <a href="aiming-the-flintlock-d.jpg"><img src="aiming-the-flintlock-d.jpg" height="180" alt="The flintlock with its two barrels, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Twin-Barrel Flintlock aimed in first person at the foot of the grand stair: the crosshair, the two pips of the barrels under it, and the barrel button showing a cloud for the air barrel.
- **Where:** Port Barnacle quay (2, -190); main quest Into the Maelstrom.
- **Why:** Air barrel is hitscan, water barrel a slow piercing bolt; the barrel swaps by hand or by going under water (docs/DESIGN.md; the barrel in src/game/actions.ts).

## Fighting: the target frame

<a href="target-frame-p.jpg"><img src="target-frame-p.jpg" height="180" alt="Fighting: the target frame, portrait 402x874"></a> <a href="target-frame-l.jpg"><img src="target-frame-l.jpg" height="180" alt="Fighting: the target frame, landscape 874x402"></a> <a href="target-frame-d.jpg"><img src="target-frame-d.jpg" height="180" alt="Fighting: the target frame, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Meeting a Bilge Deckhand among the ship's ribs on the Strand: his bar over his head and his marks on the HUD, before the first blow.
- **Where:** The Strand (-156, -100), a deckhand spawned in front of Kit.
- **Why:** The focused enemy gets a health bar of its own (the target frame in src/ui/hud.ts).

## A named elite: Old Pincer

<a href="elite-target-p.jpg"><img src="elite-target-p.jpg" height="180" alt="A named elite: Old Pincer, portrait 402x874"></a> <a href="elite-target-l.jpg"><img src="elite-target-l.jpg" height="180" alt="A named elite: Old Pincer, landscape 874x402"></a> <a href="elite-target-d.jpg"><img src="elite-target-d.jpg" height="180" alt="A named elite: Old Pincer, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Old Pincer, a named elite: his name, level and 'Elite' tag in the target frame at the top, a gold bar over the crowned crab, Kit between his claws.
- **Where:** Driftwood's west beach (-90, 128), his tidepool lair.
- **Why:** Named elites sit in fixed lairs and drop a first-kill reward (LAIRS in src/sim/combat/spawner.ts; loot in src/sim/progress/loot.ts).

## A boss fight: the boss bar

<a href="boss-bar-p.jpg"><img src="boss-bar-p.jpg" height="180" alt="A boss fight: the boss bar, portrait 402x874"></a> <a href="boss-bar-l.jpg"><img src="boss-bar-l.jpg" height="180" alt="A boss fight: the boss bar, landscape 874x402"></a> <a href="boss-bar-d.jpg"><img src="boss-bar-d.jpg" height="180" alt="A boss fight: the boss bar, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The boss bar for Bosun Rustjaw across the top of the screen; Rustjaw, in his striped bandanna, one blue claw raised, comes out from under the Marigold's ribs, and the orange lane on the sand shows where he will charge.
- **Where:** The Marigold (-172, 40) at low tide; main quest Low Tide at the Marigold.
- **Why:** A boss takes over the top of the screen and hides the waymarker (the boss bar in src/ui/hud.ts; Rustjaw in src/sim/combat/bosses.ts).

## Talking to Nana Koa

<a href="talking-p.jpg"><img src="talking-p.jpg" height="180" alt="Talking to Nana Koa, portrait 402x874"></a> <a href="talking-l.jpg"><img src="talking-l.jpg" height="180" alt="Talking to Nana Koa, landscape 874x402"></a> <a href="talking-d.jpg"><img src="talking-d.jpg" height="180" alt="Talking to Nana Koa, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Talking to Nana Koa: the camera closes on Nana, the name and 'Camp Keeper' in a gold tag, 'Oh good, you're alive! I was about to name you.' in the panel, and a Next button. The line is spoken too.
- **Where:** Castaway Camp (-70, 103); main quest Washed Ashore.
- **Why:** Dialogue is short and funny, voiced, and takes the lower part of the screen so the speaker stays in view (src/story/script/main.txt is its script; the dialog in src/ui/hud.ts).

## An interaction prompt

<a href="prompt-p.jpg"><img src="prompt-p.jpg" height="180" alt="An interaction prompt, portrait 402x874"></a> <a href="prompt-l.jpg"><img src="prompt-l.jpg" height="180" alt="An interaction prompt, landscape 874x402"></a> <a href="prompt-d.jpg"><img src="prompt-d.jpg" height="180" alt="An interaction prompt, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** An interaction prompt: Kit at Castaway Camp's bounty board with the 'Bounties' button beside him, Pip with a quest marker behind the crates, an anchor and the jetty.
- **Where:** Castaway Camp bounty board (-67, 104).
- **Why:** Anything you can use shows one prompt button near the thumb (the prompt in src/ui/hud.ts).

## The bag

<a href="bag-p.jpg"><img src="bag-p.jpg" height="180" alt="The bag, portrait 402x874"></a> <a href="bag-l.jpg"><img src="bag-l.jpg" height="180" alt="The bag, landscape 874x402"></a> <a href="bag-d.jpg"><img src="bag-d.jpg" height="180" alt="The bag, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The bag: Kit himself with the melee, ranged and two charm slots round him, everything he carries in a grid, and the card of the item picked (Driftwood Sword, form 4: Breaking Wave).
- **Where:** Opened from the bag button; main quest Into the Maelstrom.
- **Why:** Two charm slots, one melee, one ranged (docs/DESIGN.md, The player; the bag in src/ui/panels.ts).

## The quest journal

<a href="journal-p.jpg"><img src="journal-p.jpg" height="180" alt="The quest journal, portrait 402x874"></a> <a href="journal-l.jpg"><img src="journal-l.jpg" height="180" alt="The quest journal, landscape 874x402"></a> <a href="journal-d.jpg"><img src="journal-d.jpg" height="180" alt="The quest journal, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The quest journal: Into the Maelstrom on top with its level, the nine finished quests ticked off under it, and the picked quest's story, step and way there.
- **Where:** Opened from the journal button; main quest Into the Maelstrom.
- **Why:** Quests, bounties and finds in one place, with the story kept short (the journal in src/ui/panels.ts).

## The map: the surface

<a href="map-surface-p.jpg"><img src="map-surface-p.jpg" height="180" alt="The map: the surface, portrait 402x874"></a> <a href="map-surface-l.jpg"><img src="map-surface-l.jpg" height="180" alt="The map: the surface, landscape 874x402"></a> <a href="map-surface-d.jpg"><img src="map-surface-d.jpg" height="180" alt="The map: the surface, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The map's surface tab: the islands Kit has been to drawn in on blue sea, the rest still blank parchment with their names as rumours, his boat, tide bells, ziplines, and a dashed line to the tracked quest; the legend with '46% of the isles explored'.
- **Where:** Opened at Castaway Camp; the places a player would have visited by this quest were marked by script.
- **Why:** The map is drawn as you explore it, and shows the layer you are on (src/ui/mapLogic.ts and src/ui/panels.ts).

## The map: the Dry Deep

<a href="map-dry-deep-p.jpg"><img src="map-dry-deep-p.jpg" height="180" alt="The map: the Dry Deep, portrait 402x874"></a> <a href="map-dry-deep-l.jpg"><img src="map-dry-deep-l.jpg" height="180" alt="The map: the Dry Deep, landscape 874x402"></a> <a href="map-dry-deep-d.jpg"><img src="map-dry-deep-d.jpg" height="180" alt="The map: the Dry Deep, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The map's Dry Deep tab: the lower layer in violet, drawn where Kit has walked, Lanternroot as a safe haven with its people and houses, the places not yet seen as rumours.
- **Where:** Opened at Lanternroot (y -168); the way there marked by script.
- **Why:** The map opens on the layer you stand on, with the others a tab away (src/ui/panels.ts).

## The menu and settings

<a href="settings-p.jpg"><img src="settings-p.jpg" height="180" alt="The menu and settings, portrait 402x874"></a> <a href="settings-l.jpg"><img src="settings-l.jpg" height="180" alt="The menu and settings, landscape 874x402"></a> <a href="settings-d.jpg"><img src="settings-d.jpg" height="180" alt="The menu and settings, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The menu: how hard the fights are, the volumes for music, effects and voices, look speed, camera shake and the aim's feel, with Save now, Unstuck and Save and quit on top.
- **Where:** Opened from the gear button.
- **Why:** Every setting in one list that fits a thumb (src/ui/settings.ts).

## A shop: the Port Barnacle boatwright

<a href="shop-p.jpg"><img src="shop-p.jpg" height="180" alt="A shop: the Port Barnacle boatwright, portrait 402x874"></a> <a href="shop-l.jpg"><img src="shop-l.jpg" height="180" alt="A shop: the Port Barnacle boatwright, landscape 874x402"></a> <a href="shop-d.jpg"><img src="shop-d.jpg" height="180" alt="A shop: the Port Barnacle boatwright, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The boatwright's shop at Port Barnacle: nine fittings from a Trimmed Sail to a Broad Sail with their prices, what each needs first, and the picked one beside what is fitted now (top speed 13.0 to 14.9 m/s).
- **Where:** Port Barnacle quay, the boat shop; main quest Into the Maelstrom.
- **Why:** Boat fittings are what you buy with sand dollars ('port_boat' in src/sim/quests/content/npcs.ts).

## The bounty board

<a href="bounty-board-p.jpg"><img src="bounty-board-p.jpg" height="180" alt="The bounty board, portrait 402x874"></a> <a href="bounty-board-l.jpg"><img src="bounty-board-l.jpg" height="180" alt="The bounty board, landscape 874x402"></a> <a href="bounty-board-d.jpg"><img src="bounty-board-d.jpg" height="180" alt="The bounty board, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The bounty board: a joke of a title and a reward to claim for each creature beaten, '???' for the ones still ahead, '6 of 39 creatures bested'.
- **Where:** Castaway Camp's board.
- **Why:** A collection to chase across the whole roster, with titles to earn (src/sim/quests/content/bounties.ts).

## Washed Up: the death screen

<a href="washed-up-p.jpg"><img src="washed-up-p.jpg" height="180" alt="Washed Up: the death screen, portrait 402x874"></a> <a href="washed-up-l.jpg"><img src="washed-up-l.jpg" height="180" alt="Washed Up: the death screen, landscape 874x402"></a> <a href="washed-up-d.jpg"><img src="washed-up-d.jpg" height="180" alt="Washed Up: the death screen, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Washed Up: the screen dims over Kit lying on the camp's beach; 'The tide carries you back to camp' and a Get back up button.
- **Where:** Castaway Camp, the hero killed by script.
- **Why:** 'Death: respawn at the last safe place, lose nothing but a little pride' (docs/DESIGN.md, The player; the screen in src/ui/hud.ts).

## Level up

<a href="level-up-p.jpg"><img src="level-up-p.jpg" height="180" alt="Level up, portrait 402x874"></a> <a href="level-up-l.jpg"><img src="level-up-l.jpg" height="180" alt="Level up, landscape 874x402"></a> <a href="level-up-d.jpg"><img src="level-up-d.jpg" height="180" alt="Level up, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Level up: 'Level 5, stronger, tougher, saltier' over the sound, the XP popping at the left, Kit in the shallows and Mossback Isle ahead.
- **Where:** The south beach of Driftwood Isle (-70, 128).
- **Why:** The Driftwood Sword grows as you level (docs/DESIGN.md, The player; src/ui/hud.ts).

## Discovering a place

<a href="discovered-p.jpg"><img src="discovered-p.jpg" height="180" alt="Discovering a place, portrait 402x874"></a> <a href="discovered-l.jpg"><img src="discovered-l.jpg" height="180" alt="Discovering a place, landscape 874x402"></a> <a href="discovered-d.jpg"><img src="discovered-d.jpg" height="180" alt="Discovering a place, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Finding a place: Kit walks into Lanternroot for the first time, XP at the left, the banner with its name, and the news that the Driftwood Root Lift stirs and can carry him up to camp.
- **Where:** Lanternroot (-74, 110), y -168.
- **Why:** Every named place pays out once and tells you something about itself (PLACES in src/world/layout.ts).

## A quest complete

<a href="quest-complete-p.jpg"><img src="quest-complete-p.jpg" height="180" alt="A quest complete, portrait 402x874"></a> <a href="quest-complete-l.jpg"><img src="quest-complete-l.jpg" height="180" alt="A quest complete, landscape 874x402"></a> <a href="quest-complete-d.jpg"><img src="quest-complete-d.jpg" height="180" alt="A quest complete, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Quest complete: the 'Light the Lamp' banner over the lighthouse's foot, the XP and sand dollars it paid at the left, and Keeper Fitch with the next quest's marker.
- **Where:** The top of Lighthouse Rock (-119, -134); main quest Light the Lamp.
- **Why:** Every main quest ends by changing the world, and the HUD says how (mq05_lamp in src/sim/quests/content/main.ts).

## A message in a bottle

<a href="bottle-note-p.jpg"><img src="bottle-note-p.jpg" height="180" alt="A message in a bottle, portrait 402x874"></a> <a href="bottle-note-l.jpg"><img src="bottle-note-l.jpg" height="180" alt="A message in a bottle, landscape 874x402"></a> <a href="bottle-note-d.jpg"><img src="bottle-note-d.jpg" height="180" alt="A message in a bottle, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** A letter in a bottle, on parchment over the dimmed game, one of Marin's: 'I like lighthouses. "Careful." That's all they say. All night long. To strangers.'
- **Where:** Staged on the Stiltwick landing (-218, -6).
- **Why:** Kit's sister left twenty-four letters in bottles across the zone, and each is read aloud in the game (src/story/script/letters.txt; showNote in src/ui/panels.ts).

## The title card

<a href="title-card-p.jpg"><img src="title-card-p.jpg" height="180" alt="The title card, portrait 402x874"></a> <a href="title-card-l.jpg"><img src="title-card-l.jpg" height="180" alt="The title card, landscape 874x402"></a> <a href="title-card-d.jpg"><img src="title-card-d.jpg" height="180" alt="The title card, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The title card: 'Driftwood Isle' over the camp and its island, 'The sea is held up. Go and see what is under it.', a Wash ashore button ('Three days out from anywhere') and 'Best with sound on'.
- **Where:** The game's first screen (no ?nt).
- **Why:** The pitch in one line, then straight into the game (src/ui/title.ts).

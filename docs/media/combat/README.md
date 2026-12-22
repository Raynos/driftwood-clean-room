# Combat

Weapons, skills, enemies, elites and bosses, and the bosses' own entrances, staged with the hero kept alive and the camera held.

Re-shoot: `node tools/media/shoot.mjs combat/` (see `../README.md`). Captions live in `tools/media/shots.js`; regenerate this file with `node tools/media/readme.mjs`.

## Contents

- [The Driftwood Sword: the three-hit combo](#the-driftwood-sword-the-three-hit-combo)
- [The whirl: the sword's first skill](#the-whirl-the-swords-first-skill)
- [The breaking wave](#the-breaking-wave)
- [Bosun's Anchor: the drop](#bosuns-anchor-the-drop)
- [Stormglass Trident: chain lightning](#stormglass-trident-chain-lightning)
- [The Harpoon Gun: hauled in to a heavy foe](#the-harpoon-gun-hauled-in-to-a-heavy-foe)
- [The flintlock's air barrel](#the-flintlocks-air-barrel)
- [The Barnacle Blunderbuss](#the-barnacle-blunderbuss)
- [Reading a telegraph](#reading-a-telegraph)
- [The trident under water](#the-trident-under-water)
- [The harpoon under water](#the-harpoon-under-water)
- [The flintlock's water barrel](#the-flintlocks-water-barrel)
- [Levels 1-3: the beach](#levels-1-3-the-beach)
- [Levels 4-6: the wreck and the lighthouse](#levels-4-6-the-wreck-and-the-lighthouse)
- [Levels 7-9: Mossback and Cutthroat Point](#levels-7-9-mossback-and-cutthroat-point)
- [Under water: the reef](#under-water-the-reef)
- [Levels 10-12: the Dry Deep](#levels-10-12-the-dry-deep)
- [Levels 13-15: Emberpeak](#levels-13-15-emberpeak)
- [Levels 13-15: the keep and the Bonefields](#levels-13-15-the-keep-and-the-bonefields)
- [Levels 16-18: the deepest places](#levels-16-18-the-deepest-places)
- [A rare: the Golden Scuttler](#a-rare-the-golden-scuttler)
- [An elite Barnacle Bruiser](#an-elite-barnacle-bruiser)
- [Old Pincer, Terror of the Tidepool](#old-pincer-terror-of-the-tidepool)
- [Bosun Rustjaw in the Marigold's hold](#bosun-rustjaw-in-the-marigolds-hold)
- [Greatmaw in the Mossback ruins](#greatmaw-in-the-mossback-ruins)
- [Captain Scuttle](#captain-scuttle)
- [Cindermaw in the caldera](#cindermaw-in-the-caldera)
- [Dread Admiral Maw](#dread-admiral-maw)
- [The Pearl Warden](#the-pearl-warden)
- [The Mother of Lures](#the-mother-of-lures)
- [The Gale-Rider](#the-gale-rider)
- [Old Hunger, the Tide-Eater](#old-hunger-the-tide-eater)
- [Bosun Rustjaw wakes](#bosun-rustjaw-wakes)
- [Dread Admiral Maw is waiting](#dread-admiral-maw-is-waiting)
- [Cindermaw rises](#cindermaw-rises)
- [The drowned court](#the-drowned-court)
- [The Pearl Warden turns round](#the-pearl-warden-turns-round)
- [Old Hunger beached at the Throne](#old-hunger-beached-at-the-throne)
- [The dodge roll](#the-dodge-roll)

## The Driftwood Sword: the three-hit combo

<a href="sword-combo-p.jpg"><img src="sword-combo-p.jpg" height="180" alt="The Driftwood Sword: the three-hit combo, portrait 402x874"></a> <a href="sword-combo-l.jpg"><img src="sword-combo-l.jpg" height="180" alt="The Driftwood Sword: the three-hit combo, landscape 874x402"></a> <a href="sword-combo-d.jpg"><img src="sword-combo-d.jpg" height="180" alt="The Driftwood Sword: the three-hit combo, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The third hit of the Driftwood Sword's combo on a Sand Scuttler: Kit in the swing, numbers over two crabs, the target frame on top and the red ring of a crab's own attack on the sand.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** Three light hits chain if you tap in rhythm; each hit snaps to the nearest foe and lunges to it (COMBO and begin() in src/game/actions.ts).

## The whirl: the sword's first skill

<a href="sword-whirl-p.jpg"><img src="sword-whirl-p.jpg" height="180" alt="The whirl: the sword's first skill, portrait 402x874"></a> <a href="sword-whirl-l.jpg"><img src="sword-whirl-l.jpg" height="180" alt="The whirl: the sword's first skill, landscape 874x402"></a> <a href="sword-whirl-d.jpg"><img src="sword-whirl-d.jpg" height="180" alt="The whirl: the sword's first skill, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Whirl, the sword's first skill: Kit spins and throws two crabs and a gull back at once, a number over each, the red lane of a crab's charge under him.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script; level 4.
- **Why:** At low levels the sword's skill is a spin that hits all round (skillId and SKILLS in src/game/actions.ts).

## The breaking wave

<a href="breaking-wave-p.jpg"><img src="breaking-wave-p.jpg" height="180" alt="The breaking wave, portrait 402x874"></a> <a href="breaking-wave-l.jpg"><img src="breaking-wave-l.jpg" height="180" alt="The breaking wave, landscape 874x402"></a> <a href="breaking-wave-d.jpg"><img src="breaking-wave-d.jpg" height="180" alt="The breaking wave, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Breaking Wave: a row of white water crests runs out from Kit's sword over the sand toward a Barnacle Bruiser and his mates.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script; level 10, sword tier 2.
- **Why:** From tier 1 the sword's heavy swing 'throws a breaking wave down the line' (docs/DESIGN.md, The player; skillStrike in src/game/combat/fighter.ts).

## Bosun's Anchor: the drop

<a href="anchor-slam-p.jpg"><img src="anchor-slam-p.jpg" height="180" alt="Bosun's Anchor: the drop, portrait 402x874"></a> <a href="anchor-slam-l.jpg"><img src="anchor-slam-l.jpg" height="180" alt="Bosun's Anchor: the drop, landscape 874x402"></a> <a href="anchor-slam-d.jpg"><img src="anchor-slam-d.jpg" height="180" alt="Bosun's Anchor: the drop, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Bosun's Anchor coming down: a white burst and big numbers over the Barnacle Bruiser and the deckhand, their own red strike zones crossing on the sand.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script; the anchor equipped.
- **Why:** The anchor is 'slow, slams': its skill is a leap and a ground slam (docs/DESIGN.md; the drop in src/game/actions.ts).

## Stormglass Trident: chain lightning

<a href="trident-chain-p.jpg"><img src="trident-chain-p.jpg" height="180" alt="Stormglass Trident: chain lightning, portrait 402x874"></a> <a href="trident-chain-l.jpg"><img src="trident-chain-l.jpg" height="180" alt="Stormglass Trident: chain lightning, landscape 874x402"></a> <a href="trident-chain-d.jpg"><img src="trident-chain-d.jpg" height="180" alt="Stormglass Trident: chain lightning, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Stormglass Trident's Stormcall: Kit with the trident up, lightning jumping down a line of pirates, a crit of 553 among the numbers.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script; five charges stored by script.
- **Why:** Hits build charge; the charged thrust 'arcs lightning through every foe' (docs/DESIGN.md, The player; skillStrike in src/game/combat/fighter.ts).

## The Harpoon Gun: hauled in to a heavy foe

<a href="harpoon-shot-p.jpg"><img src="harpoon-shot-p.jpg" height="180" alt="The Harpoon Gun: hauled in to a heavy foe, portrait 402x874"></a> <a href="harpoon-shot-l.jpg"><img src="harpoon-shot-l.jpg" height="180" alt="The Harpoon Gun: hauled in to a heavy foe, landscape 874x402"></a> <a href="harpoon-shot-d.jpg"><img src="harpoon-shot-d.jpg" height="180" alt="The Harpoon Gun: hauled in to a heavy foe, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Hauled in by the Harpoon Gun: too heavy to reel, the Barnacle Bruiser has pulled Kit right up to its blue shell, the gun in his hands and Wrecker's Teeth behind.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** The harpoon reels light foes in and pulls you to heavy ones (docs/DESIGN.md, The player).

## The flintlock's air barrel

<a href="flintlock-air-p.jpg"><img src="flintlock-air-p.jpg" height="180" alt="The flintlock's air barrel, portrait 402x874"></a> <a href="flintlock-air-l.jpg"><img src="flintlock-air-l.jpg" height="180" alt="The flintlock's air barrel, landscape 874x402"></a> <a href="flintlock-air-d.jpg"><img src="flintlock-air-d.jpg" height="180" alt="The flintlock's air barrel, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The flintlock's air barrel firing: smoke at the muzzle, 157 on a Powder Monkey across the sand, whose red line of fire runs back at the lens.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** The air barrel is hitscan (docs/DESIGN.md, The player; fire() in src/game/actions.ts).

## The Barnacle Blunderbuss

<a href="blunderbuss-p.jpg"><img src="blunderbuss-p.jpg" height="180" alt="The Barnacle Blunderbuss, portrait 402x874"></a> <a href="blunderbuss-l.jpg"><img src="blunderbuss-l.jpg" height="180" alt="The Barnacle Blunderbuss, landscape 874x402"></a> <a href="blunderbuss-d.jpg"><img src="blunderbuss-d.jpg" height="180" alt="The Barnacle Blunderbuss, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Barnacle Blunderbuss going off at two Cutthroats: a brass bell of a muzzle, a puff of white and numbers all over them.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** A cone at short range, and some foes block (src/data/items.ts; guard in src/sim/combat/defs.ts).

## Reading a telegraph

<a href="telegraph-p.jpg"><img src="telegraph-p.jpg" height="180" alt="Reading a telegraph, portrait 402x874"></a> <a href="telegraph-l.jpg"><img src="telegraph-l.jpg" height="180" alt="Reading a telegraph, landscape 874x402"></a> <a href="telegraph-d.jpg"><img src="telegraph-d.jpg" height="180" alt="Reading a telegraph, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Reading a telegraph: a Bilge Deckhand steps into his swing and the red patch on the sand shows where it will land.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** Every enemy attack is telegraphed on the ground so you can read it and dodge (the telegraphs in src/render/vfx.ts).

## The trident under water

<a href="underwater-trident-p.jpg"><img src="underwater-trident-p.jpg" height="180" alt="The trident under water, portrait 402x874"></a> <a href="underwater-trident-l.jpg"><img src="underwater-trident-l.jpg" height="180" alt="The trident under water, landscape 874x402"></a> <a href="underwater-trident-d.jpg"><img src="underwater-trident-d.jpg" height="180" alt="The trident under water, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The trident's Stormcall under water: one bolt through a Reef Eel, a jelly and the Tigerfin Shark, a number on each, the red lane of an eel's lunge on the sand.
- **Where:** The Coral Gardens (119, -10, 79), the foes spawned by script.
- **Why:** In water the trident's lightning arcs through everything nearby (docs/DESIGN.md, The player).

## The harpoon under water

<a href="underwater-harpoon-p.jpg"><img src="underwater-harpoon-p.jpg" height="180" alt="The harpoon under water, portrait 402x874"></a> <a href="underwater-harpoon-l.jpg"><img src="underwater-harpoon-l.jpg" height="180" alt="The harpoon under water, landscape 874x402"></a> <a href="underwater-harpoon-d.jpg"><img src="underwater-harpoon-d.jpg" height="180" alt="The harpoon under water, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The harpoon under water: just hit, a Tigerfin Shark fills the view nose first, the rope running from the gun to it.
- **Where:** The Coral Gardens (119, -10, 79).
- **Why:** The harpoon 'works under water' (docs/DESIGN.md, The player).

## The flintlock's water barrel

<a href="flintlock-water-p.jpg"><img src="flintlock-water-p.jpg" height="180" alt="The flintlock's water barrel, portrait 402x874"></a> <a href="flintlock-water-l.jpg"><img src="flintlock-water-l.jpg" height="180" alt="The flintlock's water barrel, landscape 874x402"></a> <a href="flintlock-water-d.jpg"><img src="flintlock-water-d.jpg" height="180" alt="The flintlock's water barrel, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The flintlock under water: the water barrel's slow bolt on its way to a Reef Eel coiled above, the red marks of the eel's strike beside it, the barrel button showing waves.
- **Where:** The Coral Gardens (119, -10, 79).
- **Why:** Under water the flintlock swaps to its water barrel by itself: a slow spinning bolt that pierces (docs/DESIGN.md; the barrel in src/game/actions.ts).

## Levels 1-3: the beach

<a href="beach-band-p.jpg"><img src="beach-band-p.jpg" height="180" alt="Levels 1-3: the beach, portrait 402x874"></a> <a href="beach-band-l.jpg"><img src="beach-band-l.jpg" height="180" alt="Levels 1-3: the beach, landscape 874x402"></a> <a href="beach-band-d.jpg"><img src="beach-band-d.jpg" height="180" alt="Levels 1-3: the beach, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Levels 1-3: a Sand Scuttler, a Puddle Jelly with a cross face, and a Biscuit Gull coming in over the wreck, all facing Kit.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** Each band has its own part of the world; this one lives on Driftwood and the sands (src/data/roster.ts; ZONE-DESCRIPTION.md, Enemies).

## Levels 4-6: the wreck and the lighthouse

<a href="wreck-band-p.jpg"><img src="wreck-band-p.jpg" height="180" alt="Levels 4-6: the wreck and the lighthouse, portrait 402x874"></a> <a href="wreck-band-l.jpg"><img src="wreck-band-l.jpg" height="180" alt="Levels 4-6: the wreck and the lighthouse, landscape 874x402"></a> <a href="wreck-band-d.jpg"><img src="wreck-band-d.jpg" height="180" alt="Levels 4-6: the wreck and the lighthouse, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Levels 4-6: a Barnacle Bruiser, a Bilge Deckhand and the green ghost of a Lost Sailor.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** The wreck and lighthouse band (src/data/roster.ts).

## Levels 7-9: Mossback and Cutthroat Point

<a href="mossback-band-p.jpg"><img src="mossback-band-p.jpg" height="180" alt="Levels 7-9: Mossback and Cutthroat Point, portrait 402x874"></a> <a href="mossback-band-l.jpg"><img src="mossback-band-l.jpg" height="180" alt="Levels 7-9: Mossback and Cutthroat Point, landscape 874x402"></a> <a href="mossback-band-d.jpg"><img src="mossback-band-d.jpg" height="180" alt="Levels 7-9: Mossback and Cutthroat Point, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Levels 7-9: a Mossback Skink low on the sand, a Cutthroat with his blade out and a potted-looking Snapvine.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script; in play they live on Mossback and Cutthroat Point.
- **Why:** The jungle and pirate band (src/data/roster.ts).

## Under water: the reef

<a href="reef-band-p.jpg"><img src="reef-band-p.jpg" height="180" alt="Under water: the reef, portrait 402x874"></a> <a href="reef-band-l.jpg"><img src="reef-band-l.jpg" height="180" alt="Under water: the reef, landscape 874x402"></a> <a href="reef-band-d.jpg"><img src="reef-band-d.jpg" height="180" alt="Under water: the reef, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Under water: a Lantern Jelly, a Tigerfin Shark nose on and a Reef Eel among the coral, in front of Kit.
- **Where:** The Coral Gardens (119, -10, 79).
- **Why:** The sea has its own bands, 'on land, at sea and under the water' (ZONE-DESCRIPTION.md, Enemies; habitat in src/data/roster.ts).

## Levels 10-12: the Dry Deep

<a href="dry-deep-band-p.jpg"><img src="dry-deep-band-p.jpg" height="180" alt="Levels 10-12: the Dry Deep, portrait 402x874"></a> <a href="dry-deep-band-l.jpg"><img src="dry-deep-band-l.jpg" height="180" alt="Levels 10-12: the Dry Deep, landscape 874x402"></a> <a href="dry-deep-band-d.jpg"><img src="dry-deep-band-d.jpg" height="180" alt="Levels 10-12: the Dry Deep, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Levels 10-12 in the Dry Deep: a Glowback Crawler, a Lantern Moth and a red Coral Golem under the pavilion of the Shell Dunes.
- **Where:** The Shell Dunes (-15, 160), y -188.
- **Why:** The world below has its own creatures (habitat 'deep' and 'deepair' in src/data/roster.ts).

## Levels 13-15: Emberpeak

<a href="ember-band-p.jpg"><img src="ember-band-p.jpg" height="180" alt="Levels 13-15: Emberpeak, portrait 402x874"></a> <a href="ember-band-l.jpg"><img src="ember-band-l.jpg" height="180" alt="Levels 13-15: Emberpeak, landscape 874x402"></a> <a href="ember-band-d.jpg"><img src="ember-band-d.jpg" height="180" alt="Levels 13-15: Emberpeak, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Levels 13-15 on Emberpeak: a Cinder Crab, black and cracked with fire, and an Ash Hawk over the camp, in front of the foot of the lava seam.
- **Where:** Emberpeak landing (150, 22).
- **Why:** The volcano band (src/data/roster.ts).

## Levels 13-15: the keep and the Bonefields

<a href="keep-band-p.jpg"><img src="keep-band-p.jpg" height="180" alt="Levels 13-15: the keep and the Bonefields, portrait 402x874"></a> <a href="keep-band-l.jpg"><img src="keep-band-l.jpg" height="180" alt="Levels 13-15: the keep and the Bonefields, landscape 874x402"></a> <a href="keep-band-d.jpg"><img src="keep-band-d.jpg" height="180" alt="Levels 13-15: the keep and the Bonefields, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Levels 13-15 in the Bonefields: a Maelstrom Marine with his spear and a Bone Hound under the leviathan's ribs.
- **Where:** The Bonefields (75, 50), y -214.
- **Why:** The deep band under the Maelstrom (src/data/roster.ts).

## Levels 16-18: the deepest places

<a href="hollow-band-p.jpg"><img src="hollow-band-p.jpg" height="180" alt="Levels 16-18: the deepest places, portrait 402x874"></a> <a href="hollow-band-l.jpg"><img src="hollow-band-l.jpg" height="180" alt="Levels 16-18: the deepest places, landscape 874x402"></a> <a href="hollow-band-d.jpg"><img src="hollow-band-d.jpg" height="180" alt="Levels 16-18: the deepest places, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Weak: levels 16-18 in Stormglass Quarry: a Stormglass Wisp, small on the terrace ahead of Kit; the Hollow Stalker beside him cannot be made out.
- **Where:** Stormglass Quarry (180, -186), in the Dry Deep.
- **Why:** The deepest band (src/data/roster.ts).

## A rare: the Golden Scuttler

<a href="rare-p.jpg"><img src="rare-p.jpg" height="180" alt="A rare: the Golden Scuttler, portrait 402x874"></a> <a href="rare-l.jpg"><img src="rare-l.jpg" height="180" alt="A rare: the Golden Scuttler, landscape 874x402"></a> <a href="rare-d.jpg"><img src="rare-d.jpg" height="180" alt="A rare: the Golden Scuttler, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** A rare: the Golden Scuttler, a beach crab in gold, scuttling round Kit.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** Every enemy type has a rare variant (rareName in src/data/roster.ts; ZONE-DESCRIPTION.md, Enemies).

## An elite Barnacle Bruiser

<a href="elite-p.jpg"><img src="elite-p.jpg" height="180" alt="An elite Barnacle Bruiser, portrait 402x874"></a> <a href="elite-l.jpg"><img src="elite-l.jpg" height="180" alt="An elite Barnacle Bruiser, landscape 874x402"></a> <a href="elite-d.jpg"><img src="elite-d.jpg" height="180" alt="An elite Barnacle Bruiser, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** An elite Barnacle Bruiser: bigger than Kit, one claw up, a gold bar, and in the target frame the tag of what makes it an elite ('Armoured', 'Molten'), drawn by lot in each take.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** Elites are scattered around (ZONE-DESCRIPTION.md, Enemies; the elite spawn option in src/sim/combat/index.ts).

## Old Pincer, Terror of the Tidepool

<a href="old-pincer-p.jpg"><img src="old-pincer-p.jpg" height="180" alt="Old Pincer, Terror of the Tidepool, portrait 402x874"></a> <a href="old-pincer-l.jpg"><img src="old-pincer-l.jpg" height="180" alt="Old Pincer, Terror of the Tidepool, landscape 874x402"></a> <a href="old-pincer-d.jpg"><img src="old-pincer-d.jpg" height="180" alt="Old Pincer, Terror of the Tidepool, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Old Pincer, the crowned red king crab, taking a sword hit on his great claw ('Blocked'), and hitting back.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script; in play he holds a tidepool on Driftwood's west beach.
- **Why:** The first named elite, level 3 (LAIRS in src/sim/combat/spawner.ts).

## Bosun Rustjaw in the Marigold's hold

<a href="rustjaw-p.jpg"><img src="rustjaw-p.jpg" height="180" alt="Bosun Rustjaw in the Marigold's hold, portrait 402x874"></a> <a href="rustjaw-l.jpg"><img src="rustjaw-l.jpg" height="180" alt="Bosun Rustjaw in the Marigold's hold, landscape 874x402"></a> <a href="rustjaw-d.jpg"><img src="rustjaw-d.jpg" height="180" alt="Bosun Rustjaw in the Marigold's hold, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Bosun Rustjaw under the Marigold: a red crab in a striped bandanna and a jaw of iron, one huge blue claw up, the boss bar across the top, a ring on the sand under him.
- **Where:** The Marigold's hold (-172, 43) at low tide; main quest Low Tide at the Marigold.
- **Why:** He fights only while the hold is dry and hides in his shell when the sea comes back (Rustjaw.gate in src/sim/combat/bosses.ts).

## Greatmaw in the Mossback ruins

<a href="greatmaw-p.jpg"><img src="greatmaw-p.jpg" height="180" alt="Greatmaw in the Mossback ruins, portrait 402x874"></a> <a href="greatmaw-l.jpg"><img src="greatmaw-l.jpg" height="180" alt="Greatmaw in the Mossback ruins, landscape 874x402"></a> <a href="greatmaw-d.jpg"><img src="greatmaw-d.jpg" height="180" alt="Greatmaw in the Mossback ruins, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Greatmaw in the Mossback ruins: a snapping flower as tall as the columns, mouth open, glowing buds over it, red rings on the grass round Kit's feet, Emberpeak across the water.
- **Where:** Mossback ruins (-4, 199), y 16, the foe spawned by script beside its own stair.
- **Why:** The Vine That Walks, a level 9 named elite (src/data/roster.ts).

## Captain Scuttle

<a href="captain-scuttle-p.jpg"><img src="captain-scuttle-p.jpg" height="180" alt="Captain Scuttle, portrait 402x874"></a> <a href="captain-scuttle-l.jpg"><img src="captain-scuttle-l.jpg" height="180" alt="Captain Scuttle, landscape 874x402"></a> <a href="captain-scuttle-d.jpg"><img src="captain-scuttle-d.jpg" height="180" alt="Captain Scuttle, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Captain Scuttle in the corsairs' camp at Skull Cove: the pirate captain, a red lobster of a man in hat and coat, facing Kit between the tents, the boss bar on top.
- **Where:** Skull Cove (95, -60), staged by script; main quest The Grinning Gull.
- **Why:** The pirate captain is the main quest's mid boss; after it his echo haunts Skull Cove (LAIRS in src/sim/combat/spawner.ts).

## Cindermaw in the caldera

<a href="cindermaw-p.jpg"><img src="cindermaw-p.jpg" height="180" alt="Cindermaw in the caldera, portrait 402x874"></a> <a href="cindermaw-l.jpg"><img src="cindermaw-l.jpg" height="180" alt="Cindermaw in the caldera, landscape 874x402"></a> <a href="cindermaw-d.jpg"><img src="cindermaw-d.jpg" height="180" alt="Cindermaw in the caldera, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Cindermaw in the caldera: a black crab with fire in its cracks, both burning claws up and a wide grin, Kit on the dark sand before it and red basalt walls round them.
- **Where:** Emberpeak's caldera (207, 11), y 219; main quest The Mountain's Heart.
- **Why:** Tyrant of the Caldera, now a boss with a fight of its own (src/data/roster.ts; LAIRS in src/sim/combat/spawner.ts).

## Dread Admiral Maw

<a href="admiral-maw-p.jpg"><img src="admiral-maw-p.jpg" height="180" alt="Dread Admiral Maw, portrait 402x874"></a> <a href="admiral-maw-l.jpg"><img src="admiral-maw-l.jpg" height="180" alt="Dread Admiral Maw, landscape 874x402"></a> <a href="admiral-maw-d.jpg"><img src="admiral-maw-d.jpg" height="180" alt="Dread Admiral Maw, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Dread Admiral Maw in the keep's courtyard: the ghost admiral across the inlaid skull from Kit, gull banners, bunting, the spinning sea overhead.
- **Where:** Maelstrom Keep (140, -152), y -120; main quest Into the Maelstrom.
- **Why:** The boss at the bottom of the whirlpool (Admiral in src/sim/combat/bosses.ts).

## The Pearl Warden

<a href="pearl-warden-p.jpg"><img src="pearl-warden-p.jpg" height="180" alt="The Pearl Warden, portrait 402x874"></a> <a href="pearl-warden-l.jpg"><img src="pearl-warden-l.jpg" height="180" alt="The Pearl Warden, landscape 874x402"></a> <a href="pearl-warden-d.jpg"><img src="pearl-warden-d.jpg" height="180" alt="The Pearl Warden, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Pearl Warden in the drowned court: an armoured eel with a violet crest and a gold crown, pearls circling, drowned kings on their thrones either side.
- **Where:** The Sunken Palace (165, 155), under water; main quest The Drowned Court.
- **Why:** Fought entirely under water by the glow of the things that live there (Warden in src/sim/combat/bosses.ts).

## The Mother of Lures

<a href="mother-of-lures-p.jpg"><img src="mother-of-lures-p.jpg" height="180" alt="The Mother of Lures, portrait 402x874"></a> <a href="mother-of-lures-l.jpg"><img src="mother-of-lures-l.jpg" height="180" alt="The Mother of Lures, landscape 874x402"></a> <a href="mother-of-lures-d.jpg"><img src="mother-of-lures-d.jpg" height="180" alt="The Mother of Lures, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Mother of Lures in Anglers' Hollow: a violet crab as big as a boat with a row of glowing lures for a crown, looking over the rocks at Kit.
- **Where:** Anglers' Hollow (-195, 185), y -231.
- **Why:** Queen of the Hollow, a level 18 named elite (src/data/roster.ts).

## The Gale-Rider

<a href="gale-rider-p.jpg"><img src="gale-rider-p.jpg" height="180" alt="The Gale-Rider, portrait 402x874"></a> <a href="gale-rider-l.jpg"><img src="gale-rider-l.jpg" height="180" alt="The Gale-Rider, landscape 874x402"></a> <a href="gale-rider-d.jpg"><img src="gale-rider-d.jpg" height="180" alt="The Gale-Rider, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Gale-Rider: a storm bird with blue-white wings, lightning along them, red rings on the sand where its bolts will fall.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script; in play it hunts the storms around Stormwatch.
- **Why:** Level 20 endgame: 'the final boss and the Gale-Rider' (docs/DESIGN.md, Enemies).

## Old Hunger, the Tide-Eater

<a href="old-hunger-p.jpg"><img src="old-hunger-p.jpg" height="180" alt="Old Hunger, the Tide-Eater, portrait 402x874"></a> <a href="old-hunger-l.jpg"><img src="old-hunger-l.jpg" height="180" alt="Old Hunger, the Tide-Eater, landscape 874x402"></a> <a href="old-hunger-d.jpg"><img src="old-hunger-d.jpg" height="180" alt="Old Hunger, the Tide-Eater, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Old Hunger comes to the Throne: a blue angler of a whale with a mouthful of tusks and a lantern on its brow, swimming in the falling sea behind the pillars, Kit small in front.
- **Where:** The Throne of Tides (0, 30), y -212; main quest The Light Left On.
- **Why:** The final boss at the end of the main quest, at level 20 (startFinale in src/sim/combat/index.ts; the finale in src/game/setpieces.ts).

## Bosun Rustjaw wakes

<a href="entrance-rustjaw-p.jpg"><img src="entrance-rustjaw-p.jpg" height="180" alt="Bosun Rustjaw wakes, portrait 402x874"></a> <a href="entrance-rustjaw-l.jpg"><img src="entrance-rustjaw-l.jpg" height="180" alt="Bosun Rustjaw wakes, landscape 874x402"></a> <a href="entrance-rustjaw-d.jpg"><img src="entrance-rustjaw-d.jpg" height="180" alt="Bosun Rustjaw wakes, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Bosun Rustjaw's entrance, eye to eye: two sad eyes under a green bandanna, a jaw of iron spikes, 'Nobody... goes in... the lady's cabin.'
- **Where:** The Marigold's hold (-172, 52) at low tide: the boss's own entrance, as it plays when Kit walks in.
- **Why:** Each boss is met in a short scene, and Rustjaw is guarding someone's cabin, not a treasure (src/game/shots/story.ts).

## Dread Admiral Maw is waiting

<a href="entrance-admiral-p.jpg"><img src="entrance-admiral-p.jpg" height="180" alt="Dread Admiral Maw is waiting, portrait 402x874"></a> <a href="entrance-admiral-l.jpg"><img src="entrance-admiral-l.jpg" height="180" alt="Dread Admiral Maw is waiting, landscape 874x402"></a> <a href="entrance-admiral-d.jpg"><img src="entrance-admiral-d.jpg" height="180" alt="Dread Admiral Maw is waiting, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Dread Admiral Maw's entrance: a drowned admiral, white-bearded, a pistol and a glowing blade in hand, 'One tired girl, between me and a kingdom. She can't have long.'
- **Where:** Maelstrom Keep (140, -145), y -120: the boss's own entrance.
- **Why:** The villain says what is at stake before he draws (src/game/shots/story.ts).

## Cindermaw rises

<a href="entrance-cindermaw-p.jpg"><img src="entrance-cindermaw-p.jpg" height="180" alt="Cindermaw rises, portrait 402x874"></a> <a href="entrance-cindermaw-l.jpg"><img src="entrance-cindermaw-l.jpg" height="180" alt="Cindermaw rises, landscape 874x402"></a> <a href="entrance-cindermaw-d.jpg"><img src="entrance-cindermaw-d.jpg" height="180" alt="Cindermaw rises, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Cindermaw's entrance: burning claws raised either side of a grin full of fire, the name and 'Tyrant of the Caldera' under it.
- **Where:** Emberpeak's caldera (213, 5), y 219: the boss's own entrance.
- **Why:** A first meeting gets the lens and the name card (bossEntrance in src/game/shots/scenes.ts).

## The drowned court

<a href="entrance-drowned-court-p.jpg"><img src="entrance-drowned-court-p.jpg" height="180" alt="The drowned court, portrait 402x874"></a> <a href="entrance-drowned-court-l.jpg"><img src="entrance-drowned-court-l.jpg" height="180" alt="The drowned court, landscape 874x402"></a> <a href="entrance-drowned-court-d.jpg"><img src="entrance-drowned-court-d.jpg" height="180" alt="The drowned court, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The drowned court as Kit first sees it: a crowned stone king asleep on a throne of coral, pale columns, 'They're all sitting down.'
- **Where:** The Sunken Palace (165, 165), under water: the first moments of the Pearl Warden's entrance.
- **Why:** The room tells its story before its guard moves (src/game/shots/story.ts).

## The Pearl Warden turns round

<a href="entrance-pearl-warden-p.jpg"><img src="entrance-pearl-warden-p.jpg" height="180" alt="The Pearl Warden turns round, portrait 402x874"></a> <a href="entrance-pearl-warden-l.jpg"><img src="entrance-pearl-warden-l.jpg" height="180" alt="The Pearl Warden turns round, landscape 874x402"></a> <a href="entrance-pearl-warden-d.jpg"><img src="entrance-pearl-warden-d.jpg" height="180" alt="The Pearl Warden turns round, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Pearl Warden turns round: gold crown, violet crest, silver plate, 'SHE. WILL. NOT. SIT. ALONE.'
- **Where:** The Sunken Palace (165, 165), under water: the boss's own entrance.
- **Why:** The third shard's guard is protecting Marin, in its way (src/game/shots/story.ts).

## Old Hunger beached at the Throne

<a href="old-hunger-beached-p.jpg"><img src="old-hunger-beached-p.jpg" height="180" alt="Old Hunger beached at the Throne, portrait 402x874"></a> <a href="old-hunger-beached-l.jpg"><img src="old-hunger-beached-l.jpg" height="180" alt="Old Hunger beached at the Throne, landscape 874x402"></a> <a href="old-hunger-beached-d.jpg"><img src="old-hunger-beached-d.jpg" height="180" alt="Old Hunger beached at the Throne, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Old Hunger's last phase: the sea has gone from under him and he lies on the arena's floor, a wreck still stuck on his back, jaws open over Kit, half his bar left.
- **Where:** The Throne of Tides (10, -6), y -212, the last phase started by script; main quest The Light Left On.
- **Why:** The fight ends on the ground, face to face (Old Hunger in src/sim/combat/bosses.ts).

## The dodge roll

<a href="dodge-roll-p.jpg"><img src="dodge-roll-p.jpg" height="180" alt="The dodge roll, portrait 402x874"></a> <a href="dodge-roll-l.jpg"><img src="dodge-roll-l.jpg" height="180" alt="The dodge roll, landscape 874x402"></a> <a href="dodge-roll-d.jpg"><img src="dodge-roll-d.jpg" height="180" alt="The dodge roll, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The dodge roll: Kit head over heels on the sand, a Bilge Deckhand's cutlass passing over him, dust where he left the ground.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** A roll cannot be hit for its first 0.3 seconds (dodgeIframes in src/game/player.ts).

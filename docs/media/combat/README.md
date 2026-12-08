# Combat

Weapons, skills, enemies, elites and bosses, staged with the hero kept alive and the camera held.

Re-shoot: `node tools/media/shoot.mjs combat/` (see `../README.md`). Captions live in `tools/media/shots.js`; regenerate this file with `node tools/media/readme.mjs`.

## Contents

- [The Driftwood Sword: the three-hit combo](#the-driftwood-sword-the-three-hit-combo)
- [The whirl: the sword's first skill](#the-whirl-the-swords-first-skill)
- [The breaking wave](#the-breaking-wave)
- [Bosun's Anchor: the drop](#bosuns-anchor-the-drop)
- [Stormglass Trident: chain lightning](#stormglass-trident-chain-lightning)
- [The Harpoon Gun reels a gull in](#the-harpoon-gun-reels-a-gull-in)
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
- [An elite with a crown of spikes](#an-elite-with-a-crown-of-spikes)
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

## The Driftwood Sword: the three-hit combo

<a href="sword-combo-p.jpg"><img src="sword-combo-p.jpg" height="180" alt="The Driftwood Sword: the three-hit combo, portrait 402x874"></a> <a href="sword-combo-l.jpg"><img src="sword-combo-l.jpg" height="180" alt="The Driftwood Sword: the three-hit combo, landscape 874x402"></a> <a href="sword-combo-d.jpg"><img src="sword-combo-d.jpg" height="180" alt="The Driftwood Sword: the three-hit combo, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The third hit of the Driftwood Sword's combo landing on two Sand Scuttlers and a Puddle Jelly: a white slash arc, damage numbers, and the red ring of a crab's attack on the sand.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** Three light hits chain if you tap in rhythm; each hit snaps to the nearest foe and lunges to it (COMBO and begin() in src/game/actions.ts).

## The whirl: the sword's first skill

<a href="sword-whirl-p.jpg"><img src="sword-whirl-p.jpg" height="180" alt="The whirl: the sword's first skill, portrait 402x874"></a> <a href="sword-whirl-l.jpg"><img src="sword-whirl-l.jpg" height="180" alt="The whirl: the sword's first skill, landscape 874x402"></a> <a href="sword-whirl-d.jpg"><img src="sword-whirl-d.jpg" height="180" alt="The whirl: the sword's first skill, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Whirl, the sword's first skill: the hero spins with a full white ring around him, catching crabs on both sides.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script; level 4.
- **Why:** At low levels the sword's skill is a spin that hits all round (skillId and SKILLS in src/game/actions.ts).

## The breaking wave

<a href="breaking-wave-p.jpg"><img src="breaking-wave-p.jpg" height="180" alt="The breaking wave, portrait 402x874"></a> <a href="breaking-wave-l.jpg"><img src="breaking-wave-l.jpg" height="180" alt="The breaking wave, landscape 874x402"></a> <a href="breaking-wave-d.jpg"><img src="breaking-wave-d.jpg" height="180" alt="The breaking wave, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Breaking Wave: the heavy sweep throws a wave of white water down the line toward a Barnacle Bruiser.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script; level 10, sword tier 2.
- **Why:** 'From tier 1 its heavy swing throws a breaking wave down the line' (docs/DESIGN.md, The player; skillStrike in src/game/actions.ts).

## Bosun's Anchor: the drop

<a href="anchor-slam-p.jpg"><img src="anchor-slam-p.jpg" height="180" alt="Bosun's Anchor: the drop, portrait 402x874"></a> <a href="anchor-slam-l.jpg"><img src="anchor-slam-l.jpg" height="180" alt="Bosun's Anchor: the drop, landscape 874x402"></a> <a href="anchor-slam-d.jpg"><img src="anchor-slam-d.jpg" height="180" alt="Bosun's Anchor: the drop, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Bosun's Anchor coming down: the Anchor Drop lands in a white shockwave, a 365 critical among the numbers.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script; the anchor equipped.
- **Why:** The anchor is 'slow, slams': its skill is a leap and a ground slam (docs/DESIGN.md; the drop in src/game/actions.ts).

## Stormglass Trident: chain lightning

<a href="trident-chain-p.jpg"><img src="trident-chain-p.jpg" height="180" alt="Stormglass Trident: chain lightning, portrait 402x874"></a> <a href="trident-chain-l.jpg"><img src="trident-chain-l.jpg" height="180" alt="Stormglass Trident: chain lightning, landscape 874x402"></a> <a href="trident-chain-d.jpg"><img src="trident-chain-d.jpg" height="180" alt="Stormglass Trident: chain lightning, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Stormglass Trident's Stormcall: lightning arcs from the trident's tip through a line of pirates, 345 on each.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script; five charges stored by script.
- **Why:** Hits build charge; the charged thrust arcs lightning through every foe (docs/DESIGN.md, The player; skillStrike in src/game/actions.ts).

## The Harpoon Gun reels a gull in

<a href="harpoon-shot-p.jpg"><img src="harpoon-shot-p.jpg" height="180" alt="The Harpoon Gun reels a gull in, portrait 402x874"></a> <a href="harpoon-shot-l.jpg"><img src="harpoon-shot-l.jpg" height="180" alt="The Harpoon Gun reels a gull in, landscape 874x402"></a> <a href="harpoon-shot-d.jpg"><img src="harpoon-shot-d.jpg" height="180" alt="The Harpoon Gun reels a gull in, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Aiming the Harpoon Gun at a Barnacle Bruiser: first person, the crosshair on the crab, the harpoon held at the right.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** The harpoon reels light foes in and pulls you to heavy ones (docs/DESIGN.md, The player).

## The flintlock's air barrel

<a href="flintlock-air-p.jpg"><img src="flintlock-air-p.jpg" height="180" alt="The flintlock's air barrel, portrait 402x874"></a> <a href="flintlock-air-l.jpg"><img src="flintlock-air-l.jpg" height="180" alt="The flintlock's air barrel, landscape 874x402"></a> <a href="flintlock-air-d.jpg"><img src="flintlock-air-d.jpg" height="180" alt="The flintlock's air barrel, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The flintlock's air barrel firing: a muzzle flash and a 157 hit on a Powder Monkey across the sand.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** The air barrel is hitscan (docs/DESIGN.md, The player; fire() in src/game/actions.ts).

## The Barnacle Blunderbuss

<a href="blunderbuss-p.jpg"><img src="blunderbuss-p.jpg" height="180" alt="The Barnacle Blunderbuss, portrait 402x874"></a> <a href="blunderbuss-l.jpg"><img src="blunderbuss-l.jpg" height="180" alt="The Barnacle Blunderbuss, landscape 874x402"></a> <a href="blunderbuss-d.jpg"><img src="blunderbuss-d.jpg" height="180" alt="The Barnacle Blunderbuss, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Barnacle Blunderbuss going off at two Cutthroats: a cone of shells, a white blast, 'Blocked' as one parries.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** A cone at short range, and some foes block (src/data/items.ts; guard in src/sim/combat/defs.ts).

## Reading a telegraph

<a href="telegraph-p.jpg"><img src="telegraph-p.jpg" height="180" alt="Reading a telegraph, portrait 402x874"></a> <a href="telegraph-l.jpg"><img src="telegraph-l.jpg" height="180" alt="Reading a telegraph, landscape 874x402"></a> <a href="telegraph-d.jpg"><img src="telegraph-d.jpg" height="180" alt="Reading a telegraph, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** A Bilge Deckhand winding up: the red strip on the sand shows where his swing will land, and a -15 shows the last one did.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** Every enemy attack is telegraphed on the ground so you can read it and dodge (the telegraphs in src/render/vfx.ts).

## The trident under water

<a href="underwater-trident-p.jpg"><img src="underwater-trident-p.jpg" height="180" alt="The trident under water, portrait 402x874"></a> <a href="underwater-trident-l.jpg"><img src="underwater-trident-l.jpg" height="180" alt="The trident under water, landscape 874x402"></a> <a href="underwater-trident-d.jpg"><img src="underwater-trident-d.jpg" height="180" alt="The trident under water, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The trident's Stormcall under water: lightning from the tip, 299 and 311 on a Reef Eel and a Tigerfin, a red strip from an eel's lunge.
- **Where:** The Coral Gardens (119, -10, 79), the foes spawned by script.
- **Why:** In water the trident's lightning arcs 'through everything nearby' (docs/DESIGN.md, The player).

## The harpoon under water

<a href="underwater-harpoon-p.jpg"><img src="underwater-harpoon-p.jpg" height="180" alt="The harpoon under water, portrait 402x874"></a> <a href="underwater-harpoon-l.jpg"><img src="underwater-harpoon-l.jpg" height="180" alt="The harpoon under water, landscape 874x402"></a> <a href="underwater-harpoon-d.jpg"><img src="underwater-harpoon-d.jpg" height="180" alt="The harpoon under water, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The harpoon aimed under water at a Tigerfin Shark: the shark overhead with its health bar and the red warning of its strike reaching down, the crosshair below it, kelp and a reef wall ahead.
- **Where:** The Coral Gardens (119, -10, 79).
- **Why:** The harpoon 'works under water' (docs/DESIGN.md, The player).

## The flintlock's water barrel

<a href="flintlock-water-p.jpg"><img src="flintlock-water-p.jpg" height="180" alt="The flintlock's water barrel, portrait 402x874"></a> <a href="flintlock-water-l.jpg"><img src="flintlock-water-l.jpg" height="180" alt="The flintlock's water barrel, landscape 874x402"></a> <a href="flintlock-water-d.jpg"><img src="flintlock-water-d.jpg" height="180" alt="The flintlock's water barrel, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The flintlock under water: the barrel button switched to the water barrel (a waves icon), a Reef Eel above the crosshair with its health bar and the red warning of its strike.
- **Where:** The Coral Gardens (119, -10, 79).
- **Why:** Under water the flintlock swaps to its water barrel by itself: a slow spinning bolt that pierces (docs/DESIGN.md; the barrel in src/game/actions.ts).

## Levels 1-3: the beach

<a href="beach-band-p.jpg"><img src="beach-band-p.jpg" height="180" alt="Levels 1-3: the beach, portrait 402x874"></a> <a href="beach-band-l.jpg"><img src="beach-band-l.jpg" height="180" alt="Levels 1-3: the beach, landscape 874x402"></a> <a href="beach-band-d.jpg"><img src="beach-band-d.jpg" height="180" alt="Levels 1-3: the beach, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Levels 1-3: a Sand Scuttler and a Puddle Jelly on the sand, a Biscuit Gull flying in over the wreck.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** Each band has its own part of the world; this one lives on Driftwood and the sands (src/data/roster.ts; ZONE-DESCRIPTION.md, Enemies).

## Levels 4-6: the wreck and the lighthouse

<a href="wreck-band-p.jpg"><img src="wreck-band-p.jpg" height="180" alt="Levels 4-6: the wreck and the lighthouse, portrait 402x874"></a> <a href="wreck-band-l.jpg"><img src="wreck-band-l.jpg" height="180" alt="Levels 4-6: the wreck and the lighthouse, landscape 874x402"></a> <a href="wreck-band-d.jpg"><img src="wreck-band-d.jpg" height="180" alt="Levels 4-6: the wreck and the lighthouse, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Levels 4-6: a Barnacle Bruiser, a Bilge Deckhand and a Lost Sailor's ghost at the right edge.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** The wreck and lighthouse band (src/data/roster.ts).

## Levels 7-9: Mossback and Cutthroat Point

<a href="mossback-band-p.jpg"><img src="mossback-band-p.jpg" height="180" alt="Levels 7-9: Mossback and Cutthroat Point, portrait 402x874"></a> <a href="mossback-band-l.jpg"><img src="mossback-band-l.jpg" height="180" alt="Levels 7-9: Mossback and Cutthroat Point, landscape 874x402"></a> <a href="mossback-band-d.jpg"><img src="mossback-band-d.jpg" height="180" alt="Levels 7-9: Mossback and Cutthroat Point, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Levels 7-9: a Mossback Skink, a Snapvine and a Cutthroat, the red ring of the skink's leap.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script; in play they live on Mossback and Cutthroat Point.
- **Why:** The jungle and pirate band (src/data/roster.ts).

## Under water: the reef

<a href="reef-band-p.jpg"><img src="reef-band-p.jpg" height="180" alt="Under water: the reef, portrait 402x874"></a> <a href="reef-band-l.jpg"><img src="reef-band-l.jpg" height="180" alt="Under water: the reef, landscape 874x402"></a> <a href="reef-band-d.jpg"><img src="reef-band-d.jpg" height="180" alt="Under water: the reef, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Under water: Lantern Jelly, Reef Eel and Tigerfin around the hero in the Coral Gardens, an eel's strike telegraphed in red.
- **Where:** The Coral Gardens (119, -10, 79).
- **Why:** The sea has its own bands, 'on land, at sea and under the water' (ZONE-DESCRIPTION.md, Enemies; habitat in src/data/roster.ts).

## Levels 10-12: the Dry Deep

<a href="dry-deep-band-p.jpg"><img src="dry-deep-band-p.jpg" height="180" alt="Levels 10-12: the Dry Deep, portrait 402x874"></a> <a href="dry-deep-band-l.jpg"><img src="dry-deep-band-l.jpg" height="180" alt="Levels 10-12: the Dry Deep, landscape 874x402"></a> <a href="dry-deep-band-d.jpg"><img src="dry-deep-band-d.jpg" height="180" alt="Levels 10-12: the Dry Deep, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Levels 10-12 in the Dry Deep: a Glowback Crawler, a Coral Golem and a Lantern Moth among the Shell Dunes' pillars.
- **Where:** The Shell Dunes (-15, 160), y -188.
- **Why:** The world below has its own creatures (habitat 'deep' and 'deepair' in src/data/roster.ts).

## Levels 13-15: Emberpeak

<a href="ember-band-p.jpg"><img src="ember-band-p.jpg" height="180" alt="Levels 13-15: Emberpeak, portrait 402x874"></a> <a href="ember-band-l.jpg"><img src="ember-band-l.jpg" height="180" alt="Levels 13-15: Emberpeak, landscape 874x402"></a> <a href="ember-band-d.jpg"><img src="ember-band-d.jpg" height="180" alt="Levels 13-15: Emberpeak, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Levels 13-15 on Emberpeak: a Cinder Crab's fire ring on the ground around the hero, an Ash Hawk overhead.
- **Where:** Emberpeak landing (150, 22).
- **Why:** The volcano band (src/data/roster.ts).

## Levels 13-15: the keep and the Bonefields

<a href="keep-band-p.jpg"><img src="keep-band-p.jpg" height="180" alt="Levels 13-15: the keep and the Bonefields, portrait 402x874"></a> <a href="keep-band-l.jpg"><img src="keep-band-l.jpg" height="180" alt="Levels 13-15: the keep and the Bonefields, landscape 874x402"></a> <a href="keep-band-d.jpg"><img src="keep-band-d.jpg" height="180" alt="Levels 13-15: the keep and the Bonefields, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Weak: levels 13-15 in the Bonefields under the leviathan's ribs: a Maelstrom Marine beside the hero; the Bone Hound stands behind her, only its bar showing.
- **Where:** The Bonefields (75, 50), y -214.
- **Why:** The deep band under the Maelstrom (src/data/roster.ts).

## Levels 16-18: the deepest places

<a href="hollow-band-p.jpg"><img src="hollow-band-p.jpg" height="180" alt="Levels 16-18: the deepest places, portrait 402x874"></a> <a href="hollow-band-l.jpg"><img src="hollow-band-l.jpg" height="180" alt="Levels 16-18: the deepest places, landscape 874x402"></a> <a href="hollow-band-d.jpg"><img src="hollow-band-d.jpg" height="180" alt="Levels 16-18: the deepest places, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Weak: levels 16-18: a Stormglass Wisp with its health bar over the quarry's glowing crystal terraces, the hero below it; the Hollow Stalker staged beside her does not show in the frame.
- **Where:** Stormglass Quarry (180, -186), in the Dry Deep.
- **Why:** The deepest band (src/data/roster.ts).

## A rare: the Golden Scuttler

<a href="rare-p.jpg"><img src="rare-p.jpg" height="180" alt="A rare: the Golden Scuttler, portrait 402x874"></a> <a href="rare-l.jpg"><img src="rare-l.jpg" height="180" alt="A rare: the Golden Scuttler, landscape 874x402"></a> <a href="rare-d.jpg"><img src="rare-d.jpg" height="180" alt="A rare: the Golden Scuttler, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** A rare: the Golden Scuttler, the beach crab in gold with a gold health bar.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** Every enemy type has a rare variant (rareName in src/data/roster.ts; ZONE-DESCRIPTION.md, Enemies).

## An elite with a crown of spikes

<a href="elite-p.jpg"><img src="elite-p.jpg" height="180" alt="An elite with a crown of spikes, portrait 402x874"></a> <a href="elite-l.jpg"><img src="elite-l.jpg" height="180" alt="An elite with a crown of spikes, landscape 874x402"></a> <a href="elite-d.jpg"><img src="elite-d.jpg" height="180" alt="An elite with a crown of spikes, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** An elite Barnacle Bruiser: bigger, spiked, with a gold-trimmed bar.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** Elites are scattered around (ZONE-DESCRIPTION.md, Enemies; the elite spawn option in src/sim/combat/index.ts).

## Old Pincer, Terror of the Tidepool

<a href="old-pincer-p.jpg"><img src="old-pincer-p.jpg" height="180" alt="Old Pincer, Terror of the Tidepool, portrait 402x874"></a> <a href="old-pincer-l.jpg"><img src="old-pincer-l.jpg" height="180" alt="Old Pincer, Terror of the Tidepool, landscape 874x402"></a> <a href="old-pincer-d.jpg"><img src="old-pincer-d.jpg" height="180" alt="Old Pincer, Terror of the Tidepool, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Old Pincer, the red king crab, blocking a sword hit ('Blocked'), his name and level over his bar.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script; in play he holds a tidepool on Driftwood's west beach.
- **Why:** The first named elite, level 3 (LAIRS in src/sim/combat/spawner.ts).

## Bosun Rustjaw in the Marigold's hold

<a href="rustjaw-p.jpg"><img src="rustjaw-p.jpg" height="180" alt="Bosun Rustjaw in the Marigold's hold, portrait 402x874"></a> <a href="rustjaw-l.jpg"><img src="rustjaw-l.jpg" height="180" alt="Bosun Rustjaw in the Marigold's hold, landscape 874x402"></a> <a href="rustjaw-d.jpg"><img src="rustjaw-d.jpg" height="180" alt="Bosun Rustjaw in the Marigold's hold, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Weak: Bosun Rustjaw, the boss crab, under the Marigold's ribs with the boss bar across the top; he is small in the frame.
- **Where:** The Marigold's hold (-172, 43) at low tide; main quest Low Tide at the Marigold.
- **Why:** He fights only while the hold is dry and hides in his shell when the sea comes back (Rustjaw.gate in src/sim/combat/bosses.ts).

## Greatmaw in the Mossback ruins

<a href="greatmaw-p.jpg"><img src="greatmaw-p.jpg" height="180" alt="Greatmaw in the Mossback ruins, portrait 402x874"></a> <a href="greatmaw-l.jpg"><img src="greatmaw-l.jpg" height="180" alt="Greatmaw in the Mossback ruins, landscape 874x402"></a> <a href="greatmaw-d.jpg"><img src="greatmaw-d.jpg" height="180" alt="Greatmaw in the Mossback ruins, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Weak: Greatmaw at the top of the Mossback ruins' stair, only his health bar showing over the arch.
- **Where:** Mossback ruins (4, 196).
- **Why:** The Vine That Walks, a level 9 named elite (src/data/roster.ts).

## Captain Scuttle

<a href="captain-scuttle-p.jpg"><img src="captain-scuttle-p.jpg" height="180" alt="Captain Scuttle, portrait 402x874"></a> <a href="captain-scuttle-l.jpg"><img src="captain-scuttle-l.jpg" height="180" alt="Captain Scuttle, landscape 874x402"></a> <a href="captain-scuttle-d.jpg"><img src="captain-scuttle-d.jpg" height="180" alt="Captain Scuttle, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Captain Scuttle at Skull Cove's camp: the boss bar across the top, the red-capped pirate captain at the hero's shoulder, a -63 on him.
- **Where:** Skull Cove (95, -60), staged by script; main quest The Grinning Gull.
- **Why:** The pirate captain is the main quest's mid boss; after it his echo haunts Skull Cove (LAIRS in src/sim/combat/spawner.ts).

## Cindermaw in the caldera

<a href="cindermaw-p.jpg"><img src="cindermaw-p.jpg" height="180" alt="Cindermaw in the caldera, portrait 402x874"></a> <a href="cindermaw-l.jpg"><img src="cindermaw-l.jpg" height="180" alt="Cindermaw in the caldera, landscape 874x402"></a> <a href="cindermaw-d.jpg"><img src="cindermaw-d.jpg" height="180" alt="Cindermaw in the caldera, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Weak: Cindermaw's fire ring around the hero on the Emberpeak landing; the lava crab is small at the right, under his bar.
- **Where:** Emberpeak landing (150, 22); in play he holds the caldera.
- **Why:** Tyrant of the Caldera, a level 15 named elite (src/data/roster.ts).

## Dread Admiral Maw

<a href="admiral-maw-p.jpg"><img src="admiral-maw-p.jpg" height="180" alt="Dread Admiral Maw, portrait 402x874"></a> <a href="admiral-maw-l.jpg"><img src="admiral-maw-l.jpg" height="180" alt="Dread Admiral Maw, landscape 874x402"></a> <a href="admiral-maw-d.jpg"><img src="admiral-maw-d.jpg" height="180" alt="Dread Admiral Maw, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Dread Admiral Maw on the keep's mesa: the boss bar, a -88 on the hero, the Admiral at the right with his cutlass, storm water whirling above.
- **Where:** Maelstrom Keep (140, -152), y -120; main quest Into the Maelstrom.
- **Why:** The boss at the bottom of the whirlpool (Admiral in src/sim/combat/bosses.ts).

## The Pearl Warden

<a href="pearl-warden-p.jpg"><img src="pearl-warden-p.jpg" height="180" alt="The Pearl Warden, portrait 402x874"></a> <a href="pearl-warden-l.jpg"><img src="pearl-warden-l.jpg" height="180" alt="The Pearl Warden, landscape 874x402"></a> <a href="pearl-warden-d.jpg"><img src="pearl-warden-d.jpg" height="180" alt="The Pearl Warden, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Pearl Warden in the Sunken Palace: the boss bar, glowing pearls orbiting the hero, a -71 hit.
- **Where:** The Sunken Palace (165, 155), under water; main quest The Drowned Court.
- **Why:** Fought entirely under water by the glow of the things that live there (Warden in src/sim/combat/bosses.ts).

## The Mother of Lures

<a href="mother-of-lures-p.jpg"><img src="mother-of-lures-p.jpg" height="180" alt="The Mother of Lures, portrait 402x874"></a> <a href="mother-of-lures-l.jpg"><img src="mother-of-lures-l.jpg" height="180" alt="The Mother of Lures, landscape 874x402"></a> <a href="mother-of-lures-d.jpg"><img src="mother-of-lures-d.jpg" height="180" alt="The Mother of Lures, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Weak: the Mother of Lures among her lure stalks in Anglers' Hollow, only her health bar and a purple glow at the right.
- **Where:** Anglers' Hollow (-195, 185), y -231.
- **Why:** Queen of the Hollow, a level 18 named elite (src/data/roster.ts).

## The Gale-Rider

<a href="gale-rider-p.jpg"><img src="gale-rider-p.jpg" height="180" alt="The Gale-Rider, portrait 402x874"></a> <a href="gale-rider-l.jpg"><img src="gale-rider-l.jpg" height="180" alt="The Gale-Rider, landscape 874x402"></a> <a href="gale-rider-d.jpg"><img src="gale-rider-d.jpg" height="180" alt="The Gale-Rider, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Gale-Rider in the sky, a storm-bird with a long health bar, a -151 on the hero from its dive.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script; in play it hunts the storms around Stormwatch.
- **Why:** Level 20 endgame: 'the final boss and the Gale-Rider' (docs/DESIGN.md, Enemies).

## Old Hunger, the Tide-Eater

<a href="old-hunger-p.jpg"><img src="old-hunger-p.jpg" height="180" alt="Old Hunger, the Tide-Eater, portrait 402x874"></a> <a href="old-hunger-l.jpg"><img src="old-hunger-l.jpg" height="180" alt="Old Hunger, the Tide-Eater, landscape 874x402"></a> <a href="old-hunger-d.jpg"><img src="old-hunger-d.jpg" height="180" alt="Old Hunger, the Tide-Eater, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Old Hunger, the Tide-Eater, rising over the Throne of Tides: the boss bar, the tentacled head lit blue, the sea pouring down around it.
- **Where:** The Throne of Tides (0, 30), y -212; main quest Crown the Tide, after the shards are set.
- **Why:** The final boss at the end of the main quest, at level 20 (startFinale in src/sim/combat/index.ts; the finale in src/game/setpieces.ts).

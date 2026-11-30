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

![The Driftwood Sword: the three-hit combo](sword-combo.jpg)

- **What:** The third hit of the Driftwood Sword's combo landing on two Sand Scuttlers and a Puddle Jelly: a white slash arc, damage numbers, and the red ring of a crab's attack on the sand.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** Three light hits chain if you tap in rhythm; each hit snaps to the nearest foe and lunges to it (COMBO and begin() in src/game/actions.ts).

## The whirl: the sword's first skill

![The whirl: the sword's first skill](sword-whirl.jpg)

- **What:** The Whirl, the sword's first skill: the hero spins with a full white ring around him, catching crabs on both sides.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script; level 4.
- **Why:** At low levels the sword's skill is a spin that hits all round (skillId and SKILLS in src/game/actions.ts).

## The breaking wave

![The breaking wave](breaking-wave.jpg)

- **What:** The Breaking Wave: the heavy sweep throws a wave of white water down the line toward a Barnacle Bruiser.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script; level 10, sword tier 2.
- **Why:** 'From tier 1 its heavy swing throws a breaking wave down the line' (docs/DESIGN.md, The player; skillStrike in src/game/actions.ts).

## Bosun's Anchor: the drop

![Bosun's Anchor: the drop](anchor-slam.jpg)

- **What:** Bosun's Anchor coming down: the Anchor Drop lands in a white shockwave, a 365 critical among the numbers.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script; the anchor equipped.
- **Why:** The anchor is 'slow, slams': its skill is a leap and a ground slam (docs/DESIGN.md; the drop in src/game/actions.ts).

## Stormglass Trident: chain lightning

![Stormglass Trident: chain lightning](trident-chain.jpg)

- **What:** The Stormglass Trident's Stormcall: lightning arcs from the trident's tip through a line of pirates, 345 on each.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script; five charges stored by script.
- **Why:** Hits build charge; the charged thrust arcs lightning through every foe (docs/DESIGN.md, The player; skillStrike in src/game/actions.ts).

## The Harpoon Gun reels a gull in

![The Harpoon Gun reels a gull in](harpoon-shot.jpg)

- **What:** Aiming the Harpoon Gun at a Barnacle Bruiser: first person, the crosshair on the crab, the harpoon held at the right.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** The harpoon reels light foes in and pulls you to heavy ones (docs/DESIGN.md, The player).

## The flintlock's air barrel

![The flintlock's air barrel](flintlock-air.jpg)

- **What:** The flintlock's air barrel firing: a muzzle flash and a 157 hit on a Powder Monkey across the sand.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** The air barrel is hitscan (docs/DESIGN.md, The player; fire() in src/game/actions.ts).

## The Barnacle Blunderbuss

![The Barnacle Blunderbuss](blunderbuss.jpg)

- **What:** The Barnacle Blunderbuss going off at two Cutthroats: a cone of shells, a white blast, 'Blocked' as one parries.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** A cone at short range, and some foes block (src/data/items.ts; guard in src/sim/combat/defs.ts).

## Reading a telegraph

![Reading a telegraph](telegraph.jpg)

- **What:** A Bilge Deckhand winding up: the red strip on the sand shows where his swing will land, and a -15 shows the last one did.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** Every enemy attack is telegraphed on the ground so you can read it and dodge (the telegraphs in src/render/vfx.ts).

## The trident under water

![The trident under water](underwater-trident.jpg)

- **What:** The trident's Stormcall under water: lightning from the tip, 299 and 311 on a Reef Eel and a Tigerfin, a red strip from an eel's lunge.
- **Where:** The Coral Gardens (119, -10, 79), the foes spawned by script.
- **Why:** In water the trident's lightning arcs 'through everything nearby' (docs/DESIGN.md, The player).

## The harpoon under water

![The harpoon under water](underwater-harpoon.jpg)

- **What:** The harpoon aimed under water at a Tigerfin Shark: the shark coming in with its jaws open, the crosshair below it.
- **Where:** The Coral Gardens (119, -10, 79).
- **Why:** The harpoon 'works under water' (docs/DESIGN.md, The player).

## The flintlock's water barrel

![The flintlock's water barrel](flintlock-water.jpg)

- **What:** The flintlock under water: the barrel button switched to the water barrel (a waves icon), the Reef Eel swimming off at the top left.
- **Where:** The Coral Gardens (119, -10, 79).
- **Why:** Under water the flintlock swaps to its water barrel by itself: a slow spinning bolt that pierces (docs/DESIGN.md; the barrel in src/game/actions.ts).

## Levels 1-3: the beach

![Levels 1-3: the beach](beach-band.jpg)

- **What:** Levels 1-3: a Sand Scuttler and a Puddle Jelly on the sand, a Biscuit Gull flying in over the wreck.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** Each band has its own part of the world; this one lives on Driftwood and the sands (src/data/roster.ts; ZONE-DESCRIPTION.md, Enemies).

## Levels 4-6: the wreck and the lighthouse

![Levels 4-6: the wreck and the lighthouse](wreck-band.jpg)

- **What:** Levels 4-6: a Barnacle Bruiser, a Bilge Deckhand and a Lost Sailor's ghost at the right edge.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** The wreck and lighthouse band (src/data/roster.ts).

## Levels 7-9: Mossback and Cutthroat Point

![Levels 7-9: Mossback and Cutthroat Point](mossback-band.jpg)

- **What:** Levels 7-9: a Mossback Skink, a Snapvine and a Cutthroat, the red ring of the skink's leap.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script; in play they live on Mossback and Cutthroat Point.
- **Why:** The jungle and pirate band (src/data/roster.ts).

## Under water: the reef

![Under water: the reef](reef-band.jpg)

- **What:** Under water: Lantern Jelly, Reef Eel and Tigerfin around the hero in the Coral Gardens, an eel's strike telegraphed in red.
- **Where:** The Coral Gardens (119, -10, 79).
- **Why:** The sea has its own bands, 'on land, at sea and under the water' (ZONE-DESCRIPTION.md, Enemies; habitat in src/data/roster.ts).

## Levels 10-12: the Dry Deep

![Levels 10-12: the Dry Deep](dry-deep-band.jpg)

- **What:** Levels 10-12 in the Dry Deep: a Glowback Crawler, a Coral Golem and a Lantern Moth among the Shell Dunes' pillars.
- **Where:** The Shell Dunes (-15, 160), y -188.
- **Why:** The world below has its own creatures (habitat 'deep' and 'deepair' in src/data/roster.ts).

## Levels 13-15: Emberpeak

![Levels 13-15: Emberpeak](ember-band.jpg)

- **What:** Levels 13-15 on Emberpeak: a Cinder Crab's fire ring on the ground around the hero, an Ash Hawk overhead.
- **Where:** Emberpeak landing (150, 22).
- **Why:** The volcano band (src/data/roster.ts).

## Levels 13-15: the keep and the Bonefields

![Levels 13-15: the keep and the Bonefields](keep-band.jpg)

- **What:** Weak: levels 13-15 in the Bonefields: a Maelstrom Marine stands behind the hero and a Bone Hound's bar shows at the right edge; neither reads well.
- **Where:** The Bonefields (75, 50), y -214.
- **Why:** The deep band under the Maelstrom (src/data/roster.ts).

## Levels 16-18: the deepest places

![Levels 16-18: the deepest places](hollow-band.jpg)

- **What:** Levels 16-18: a Hollow Stalker, a spider-crab with glowing eyes, strikes down a red strip, a Stormglass Wisp beside the hero.
- **Where:** Stormglass Quarry (180, -176), y -226.
- **Why:** The deepest band (src/data/roster.ts).

## A rare: the Golden Scuttler

![A rare: the Golden Scuttler](rare.jpg)

- **What:** A rare: the Golden Scuttler, the beach crab in gold with a gold health bar.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** Every enemy type has a rare variant (rareName in src/data/roster.ts; ZONE-DESCRIPTION.md, Enemies).

## An elite with a crown of spikes

![An elite with a crown of spikes](elite.jpg)

- **What:** An elite Barnacle Bruiser: bigger, spiked, with a gold-trimmed bar.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script.
- **Why:** Elites are scattered around (ZONE-DESCRIPTION.md, Enemies; the elite spawn option in src/sim/combat/index.ts).

## Old Pincer, Terror of the Tidepool

![Old Pincer, Terror of the Tidepool](old-pincer.jpg)

- **What:** Old Pincer, the red king crab, blocking a sword hit ('Blocked'), his name and level over his bar.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script; in play he holds a tidepool on Driftwood's west beach.
- **Why:** The first named elite, level 3 (LAIRS in src/sim/combat/spawner.ts).

## Bosun Rustjaw in the Marigold's hold

![Bosun Rustjaw in the Marigold's hold](rustjaw.jpg)

- **What:** Weak: Bosun Rustjaw, the boss crab, under the Marigold's ribs with the boss bar across the top; he is small in the frame.
- **Where:** The Marigold's hold (-172, 43) at low tide; main quest Low Tide at the Marigold.
- **Why:** He fights only while the hold is dry and hides in his shell when the sea comes back (Rustjaw.gate in src/sim/combat/bosses.ts).

## Greatmaw in the Mossback ruins

![Greatmaw in the Mossback ruins](greatmaw.jpg)

- **What:** Weak: Greatmaw at the top of the Mossback ruins' stair, only his health bar showing over the arch.
- **Where:** Mossback ruins (4, 196).
- **Why:** The Vine That Walks, a level 9 named elite (src/data/roster.ts).

## Captain Scuttle

![Captain Scuttle](captain-scuttle.jpg)

- **What:** Weak: Captain Scuttle's boss bar and a -63 hit at Skull Cove's camp; Scuttle himself is behind the hero.
- **Where:** Skull Cove (95, -60), staged by script; main quest The Grinning Gull.
- **Why:** The pirate captain is the main quest's mid boss; after it his echo haunts Skull Cove (LAIRS in src/sim/combat/spawner.ts).

## Cindermaw in the caldera

![Cindermaw in the caldera](cindermaw.jpg)

- **What:** Weak: Cindermaw's fire ring around the hero on the Emberpeak landing; the lava crab is small at the right, under his bar.
- **Where:** Emberpeak landing (150, 22); in play he holds the caldera.
- **Why:** Tyrant of the Caldera, a level 15 named elite (src/data/roster.ts).

## Dread Admiral Maw

![Dread Admiral Maw](admiral-maw.jpg)

- **What:** Dread Admiral Maw on the keep's mesa: the boss bar, a -88 on the hero, the Admiral at the right with his cutlass, storm water whirling above.
- **Where:** Maelstrom Keep (140, -152), y -120; main quest Into the Maelstrom.
- **Why:** The boss at the bottom of the whirlpool (Admiral in src/sim/combat/bosses.ts).

## The Pearl Warden

![The Pearl Warden](pearl-warden.jpg)

- **What:** The Pearl Warden in the Sunken Palace: the boss bar, glowing pearls orbiting the hero, a -71 hit.
- **Where:** The Sunken Palace (165, 155), under water; main quest The Drowned Court.
- **Why:** Fought entirely under water by the glow of the things that live there (Warden in src/sim/combat/bosses.ts).

## The Mother of Lures

![The Mother of Lures](mother-of-lures.jpg)

- **What:** Weak: the Mother of Lures among her lure stalks in Anglers' Hollow, only her health bar and a purple glow at the right.
- **Where:** Anglers' Hollow (-195, 185), y -231.
- **Why:** Queen of the Hollow, a level 18 named elite (src/data/roster.ts).

## The Gale-Rider

![The Gale-Rider](gale-rider.jpg)

- **What:** The Gale-Rider in the sky, a storm-bird with a long health bar, a -151 on the hero from its dive.
- **Where:** The Stepping Sands at low water (-124, 78), the foes spawned by script; in play it hunts the storms around Stormwatch.
- **Why:** Level 20 endgame: 'the final boss and the Gale-Rider' (docs/DESIGN.md, Enemies).

## Old Hunger, the Tide-Eater

![Old Hunger, the Tide-Eater](old-hunger.jpg)

- **What:** Old Hunger, the Tide-Eater, rising over the Throne of Tides: the boss bar, the tentacled head lit blue, the sea pouring down around it.
- **Where:** The Throne of Tides (0, 30), y -212; main quest Crown the Tide, after the shards are set.
- **Why:** The final boss at the end of the main quest, at level 20 (startFinale in src/sim/combat/index.ts; the finale in src/game/setpieces.ts).

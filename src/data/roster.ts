// Enemy roster: identity and look. Owned by the art/world side.
// Stats, attacks and AI tuning live in src/sim/combat (keyed by these ids).

import type { PlaceId } from '../world/layout';

export type Archetype =
  | 'crab'      // sideways scuttlers, crawlers, beetles
  | 'blob'      // hopping jellies
  | 'flyer'     // gulls, hawks, moths
  | 'fish'      // snappers, sharks, eels, anglers, puffers
  | 'jelly'     // drifting jellyfish
  | 'humanoid'  // pirates, marines, golems, sentinels, ghosts
  | 'plant'     // rooted spitters
  | 'beast';    // four-legged runners: skinks, hounds

/** Where it lives and moves. 'deep' = walks the dry sea floor under the water ceiling. */
export type Habitat = 'land' | 'water' | 'air' | 'deep' | 'deepair';

export interface RosterEntry {
  id: string;
  name: string;
  /** name of the rare variant (about 1 in 16 spawns): recoloured, glowing, tougher, drops a charm */
  rareName: string;
  archetype: Archetype;
  /** look key the renderer switches on */
  look: string;
  habitat: Habitat;
  band: [number, number];
  places: PlaceId[];
  /** body radius and height in metres at scale 1 */
  radius: number;
  height: number;
  /** can the harpoon reel it to you (true) or does it reel you to it (false) */
  light: boolean;
  /** only out at night */
  nocturnal?: boolean;
  /** one-line behaviour brief for the AI author */
  behaviour: string;
}

export const ROSTER = [
  // ---- band 1-3: Driftwood Isle
  { id: 'sandCrab', name: 'Sand Scuttler', rareName: 'Golden Scuttler', archetype: 'crab', look: 'sand', habitat: 'land', band: [1, 3], places: ['driftwood', 'sands', 'twinpalms'], radius: 0.55, height: 0.6, light: true, behaviour: 'Sidesteps around you, then a quick double pinch. Skittish at low health.' },
  { id: 'puddleJelly', name: 'Puddle Jelly', rareName: 'Rainbow Jelly', archetype: 'blob', look: 'puddle', habitat: 'land', band: [1, 3], places: ['driftwood', 'twinpalms'], radius: 0.6, height: 0.8, light: true, behaviour: 'Hops toward you; telegraphed belly-flop slam with a small splash radius.' },
  { id: 'biscuitGull', name: 'Biscuit Gull', rareName: 'Admiral Gull', archetype: 'flyer', look: 'gull', habitat: 'air', band: [2, 3], places: ['driftwood', 'sands'], radius: 0.5, height: 0.6, light: true, behaviour: 'Circles overhead, then a dive-bomb peck. Vulnerable on the ground for a moment after a miss.' },
  // ---- band 4-6: the wreck, lighthouse, shoals, Stiltwick shallows
  { id: 'barnacleBruiser', name: 'Barnacle Bruiser', rareName: 'Pearlback Bruiser', archetype: 'crab', look: 'barnacle', habitat: 'land', band: [4, 6], places: ['wreck', 'lighthouse', 'shoals', 'stiltreef', 'hermit'], radius: 0.9, height: 1.0, light: false, behaviour: 'Armoured: guards with its claws (reduced damage from the front), heavy overhead slam.' },
  { id: 'snapjaw', name: 'Snapjaw', rareName: 'Gilded Snapjaw', archetype: 'fish', look: 'snapper', habitat: 'water', band: [4, 6], places: ['wreck', 'shoals', 'stiltreef', 'sands'], radius: 0.45, height: 0.5, light: true, behaviour: 'Small pack fish in the shallows. Darting bites, flees and regroups.' },
  { id: 'bilgeDeckhand', name: 'Bilge Deckhand', rareName: 'Bilge Bosun', archetype: 'humanoid', look: 'deckhand', habitat: 'land', band: [4, 6], places: ['wreck', 'lighthouse'], radius: 0.45, height: 1.7, light: false, behaviour: 'Pirate with a cutlass: two-slash combo, backs off, taunts.' },
  { id: 'pufferpop', name: 'Pufferpop', rareName: 'Royal Pufferpop', archetype: 'fish', look: 'puffer', habitat: 'water', band: [5, 6], places: ['wreck', 'stiltreef', 'shoals'], radius: 0.5, height: 0.6, light: true, behaviour: 'Swims close, inflates (long telegraph), bursts a ring of spines, deflates and drifts.' },
  { id: 'lostSailor', name: 'Lost Sailor', rareName: 'Lost Captain', archetype: 'humanoid', look: 'ghost', habitat: 'land', band: [4, 6], places: ['wreck', 'driftwood', 'lighthouse', 'sands'], radius: 0.45, height: 1.7, light: false, nocturnal: true, behaviour: 'Night ghost. Drifts slowly, fades and blinks short distances, cold lantern swing. Vanishes at dawn.' },
  // ---- band 7-9: Mossback, the Coral Gardens, Cutthroat Point
  { id: 'mossSkink', name: 'Mossback Skink', rareName: 'Emerald Skink', archetype: 'beast', look: 'skink', habitat: 'land', band: [7, 9], places: ['mossback'], radius: 0.7, height: 0.8, light: false, behaviour: 'Fast lizard: circles, pounce leap, tail whip if you are behind it.' },
  { id: 'snapvine', name: 'Snapvine', rareName: 'Bloomvine', archetype: 'plant', look: 'vine', habitat: 'land', band: [7, 9], places: ['mossback'], radius: 0.6, height: 1.8, light: false, behaviour: 'Rooted. Lobs seed-spit arcs at range, bites when close. Ducks into its bulb between volleys.' },
  { id: 'lanternJelly', name: 'Lantern Jelly', rareName: 'Moon Jelly', archetype: 'jelly', look: 'lantern', habitat: 'water', band: [7, 9], places: ['coral', 'atoll'], radius: 0.6, height: 1.2, light: true, behaviour: 'Drifts toward you; pulses a shock aura on a rhythm. Safe to hit between pulses.' },
  { id: 'reefEel', name: 'Reef Eel', rareName: 'Ribbon Eel', archetype: 'fish', look: 'eel', habitat: 'water', band: [7, 9], places: ['coral'], radius: 0.4, height: 0.5, light: false, behaviour: 'Lurks near coral, long telegraphed lunge-bite, retreats.' },
  { id: 'cutthroat', name: 'Cutthroat', rareName: 'Cutthroat Duellist', archetype: 'humanoid', look: 'cutthroat', habitat: 'land', band: [7, 9], places: ['cutthroat', 'turtle', 'mossback'], radius: 0.45, height: 1.7, light: false, behaviour: 'Twin cutlasses: three-hit flurry, sidestep dodge after being hit twice.' },
  { id: 'powderMonkey', name: 'Powder Monkey', rareName: 'Powder Baron', archetype: 'humanoid', look: 'gunner', habitat: 'land', band: [7, 9], places: ['cutthroat', 'turtle'], radius: 0.45, height: 1.6, light: false, behaviour: 'Keeps distance, aims (laser-line telegraph), fires a pistol shot; throws a fused bomb if you close in.' },
  // ---- band 10-12: Skull Cove, the pirate ship, the open sea, the west Dry Deep
  { id: 'tigerfin', name: 'Tigerfin Shark', rareName: 'Ghostfin', archetype: 'fish', look: 'shark', habitat: 'water', band: [10, 12], places: ['crown', 'skull', 'stormwatch'], radius: 1.0, height: 1.0, light: false, behaviour: 'Circles at distance, fin showing; fast charge-bite through you, long turn.' },
  { id: 'gullCorsair', name: 'Gull Corsair', rareName: 'Corsair Quartermaster', archetype: 'humanoid', look: 'corsair', habitat: 'land', band: [10, 12], places: ['skull', 'stormwatch'], radius: 0.5, height: 1.8, light: false, behaviour: 'Heavy sabre: guard-break overhead, shoulder charge. Also the crew of the pirate ship.' },
  { id: 'glowCrawler', name: 'Glowback Crawler', rareName: 'Starback Crawler', archetype: 'crab', look: 'glowback', habitat: 'deep', band: [10, 12], places: ['dunes', 'falls', 'kelpwood', 'fleet'], radius: 0.8, height: 0.8, light: false, behaviour: 'Beetle-crab of the Dry Deep: burrows (untargetable), erupts under you, spits glow-acid.' },
  { id: 'lanternMoth', name: 'Lantern Moth', rareName: 'Aurora Moth', archetype: 'flyer', look: 'moth', habitat: 'deepair', band: [10, 12], places: ['kelpwood', 'falls', 'dunes'], radius: 0.55, height: 0.6, light: true, behaviour: 'Flutters erratically, sheds slow glowing dust motes that hurt on touch, swoops.' },
  { id: 'coralGolem', name: 'Coral Golem', rareName: 'Pearl Golem', archetype: 'humanoid', look: 'golem', habitat: 'deep', band: [11, 12], places: ['fleet', 'dunes', 'falls'], radius: 0.9, height: 2.4, light: false, behaviour: 'Slow and huge: ground slam shockwave ring (jump it), long arm sweep.' },
  // ---- band 13-15: Emberpeak, Maelstrom Keep, the east Dry Deep, Kelpwood Shelf
  { id: 'cinderCrab', name: 'Cinder Crab', rareName: 'Obsidian Crab', archetype: 'crab', look: 'cinder', habitat: 'land', band: [13, 15], places: ['ember', 'forge'], radius: 0.8, height: 0.8, light: false, behaviour: 'Leaves burning patches where it scuttles, lobs a magma glob.' },
  { id: 'ashHawk', name: 'Ash Hawk', rareName: 'Phoenix Hawk', archetype: 'flyer', look: 'hawk', habitat: 'air', band: [13, 15], places: ['ember', 'maelstrom'], radius: 0.6, height: 0.7, light: true, behaviour: 'Fast strafing dives in a line, drops embers along its path.' },
  { id: 'keepMarine', name: 'Maelstrom Marine', rareName: 'Maelstrom Lieutenant', archetype: 'humanoid', look: 'marine', habitat: 'deep', band: [13, 15], places: ['keep'], radius: 0.5, height: 1.8, light: false, behaviour: 'Trident soldier: thrust (line), shield bash, forms up with others.' },
  { id: 'boneHound', name: 'Bone Hound', rareName: 'Marrow Hound', archetype: 'beast', look: 'hound', habitat: 'deep', band: [13, 15], places: ['bonefields', 'forge'], radius: 0.7, height: 0.9, light: false, behaviour: 'Pack hunter: flanks, lunging bite, howl that speeds the pack.' },
  { id: 'kelpStalker', name: 'Kelp Stalker', rareName: 'Kelp Matriarch', archetype: 'fish', look: 'stalker', habitat: 'water', band: [13, 15], places: ['kelpshelf'], radius: 0.7, height: 0.8, light: false, behaviour: 'Ambusher: hangs still like kelp, lashes out when you pass, coils and squeezes.' },
  // ---- band 16-18: the Trench, the Sunken Palace, Anglers' Hollow, the Quarry, far corners
  { id: 'trenchAngler', name: 'Trench Angler', rareName: 'Abyss Angler', archetype: 'fish', look: 'angler', habitat: 'water', band: [16, 18], places: ['trench', 'palace', 'teeth', 'lastlight'], radius: 0.9, height: 1.0, light: false, behaviour: 'Hides in the dark behind its lure; the lure pulls you in, then a huge bite.' },
  { id: 'drownedSentinel', name: 'Drowned Sentinel', rareName: 'Drowned Champion', archetype: 'humanoid', look: 'sentinel', habitat: 'water', band: [16, 18], places: ['palace'], radius: 0.55, height: 2.0, light: false, behaviour: 'Swimming armoured guard: spear thrust, spinning sweep, hurls a glowing spear.' },
  { id: 'abyssJelly', name: 'Abyss Jelly', rareName: 'Crown Jelly', archetype: 'jelly', look: 'abyss', habitat: 'water', band: [16, 18], places: ['trench', 'palace'], radius: 1.0, height: 2.0, light: false, behaviour: 'Large jelly: trailing tentacles shock, releases homing sparks.' },
  { id: 'hollowStalker', name: 'Hollow Stalker', rareName: 'Hollow Queen', archetype: 'crab', look: 'stalker', habitat: 'deep', band: [16, 18], places: ['hollow', 'quarry'], radius: 1.1, height: 1.3, light: false, behaviour: 'Long-legged spider-crab with an angler lure: web-spit root, leaping stab.' },
  { id: 'stormWisp', name: 'Stormglass Wisp', rareName: 'Thunderheart', archetype: 'jelly', look: 'wisp', habitat: 'deepair', band: [16, 18], places: ['quarry', 'hollow'], radius: 0.6, height: 0.8, light: true, behaviour: 'Floating crystal spark: chain-lightning bolt between wisps, blinks.' },
] as const satisfies readonly RosterEntry[];

export type EnemyId = (typeof ROSTER)[number]['id'] | BossId;

/** Bosses and named elites. Views and scripts are bespoke. */
export const BOSSES = [
  { id: 'oldPincer', name: 'Old Pincer', title: 'Terror of the Tidepool', level: 3, place: 'driftwood', archetype: 'crab', look: 'kingcrab', habitat: 'land', radius: 1.3, height: 1.3, kind: 'elite' },
  { id: 'rustjaw', name: 'Bosun Rustjaw', title: 'Keeper of the Marigold', level: 6, place: 'wreck', archetype: 'crab', look: 'rustjaw', habitat: 'land', radius: 2.2, height: 2.6, kind: 'boss' },
  { id: 'mossKing', name: 'Greatmaw', title: 'The Vine That Walks', level: 9, place: 'mossback', archetype: 'plant', look: 'greatmaw', habitat: 'land', radius: 1.6, height: 3.2, kind: 'elite' },
  { id: 'captainScuttle', name: 'Captain Scuttle', title: 'Scourge of the Grinning Gull', level: 12, place: 'crown', archetype: 'humanoid', look: 'captain', habitat: 'land', radius: 0.6, height: 2.1, kind: 'boss' },
  { id: 'emberTyrant', name: 'Cindermaw', title: 'Tyrant of the Caldera', level: 15, place: 'ember', archetype: 'crab', look: 'cindermaw', habitat: 'land', radius: 1.8, height: 1.8, kind: 'elite' },
  { id: 'admiralMaw', name: 'Dread Admiral Maw', title: 'Lord of the Maelstrom', level: 15, place: 'keep', archetype: 'humanoid', look: 'admiral', habitat: 'deep', radius: 0.9, height: 2.8, kind: 'boss' },
  { id: 'pearlWarden', name: 'The Pearl Warden', title: 'Last Guard of the Drowned Kings', level: 18, place: 'palace', archetype: 'fish', look: 'warden', habitat: 'water', radius: 2.4, height: 2.4, kind: 'boss' },
  { id: 'hollowMother', name: 'Mother of Lures', title: 'Queen of the Hollow', level: 18, place: 'hollow', archetype: 'crab', look: 'mother', habitat: 'deep', radius: 2.0, height: 2.4, kind: 'elite' },
  { id: 'galeRider', name: 'Gale-Rider', title: 'The Storm That Hunts', level: 20, place: 'stormwatch', archetype: 'flyer', look: 'galerider', habitat: 'air', radius: 1.6, height: 1.6, kind: 'elite' },
  { id: 'oldHunger', name: 'Old Hunger', title: 'The Tide-Eater', level: 20, place: 'throne', archetype: 'fish', look: 'tideeater', habitat: 'deep', radius: 5, height: 9, kind: 'boss' },
] as const;

export type BossId = (typeof BOSSES)[number]['id'];
export type BossEntry = (typeof BOSSES)[number];

export const rosterById = (id: string): RosterEntry | undefined => (ROSTER as readonly RosterEntry[]).find((r) => r.id === id);
export const bossById = (id: string): BossEntry | undefined => BOSSES.find((b) => b.id === id);

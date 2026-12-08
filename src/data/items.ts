// Item roster: identity only. Effects, prices and numbers live in src/sim/progress.

export type ItemKind = 'weapon' | 'key' | 'charm' | 'consumable' | 'material' | 'boat';

export interface ItemEntry {
  id: string;
  name: string;
  kind: ItemKind;
  /** icon key the HUD switches on */
  icon: string;
  desc: string;
}

export const ITEMS = [
  // ---- weapons (melee)
  { id: 'driftSword', name: 'Driftwood Sword', kind: 'weapon', icon: 'sword', desc: 'It washed up with you. It grows as you do.' },
  { id: 'anchor', name: "Bosun's Anchor", kind: 'weapon', icon: 'anchor', desc: 'Slow, heavy, final. Slams shake the ground.' },
  { id: 'trident', name: 'Stormglass Trident', kind: 'weapon', icon: 'trident', desc: 'Charges with every hit. Let it out in one thrust: lightning arcs through every foe in the water.' },
  // ---- weapons (ranged)
  { id: 'harpoon', name: 'Harpoon Gun', kind: 'weapon', icon: 'harpoon', desc: 'A long rope. Reels small things to you, and you to big things.' },
  { id: 'flintlock', name: 'Twin-Barrel Flintlock', kind: 'weapon', icon: 'flintlock', desc: 'One barrel for the air, one that fires a spinning bolt straight through the water.' },
  { id: 'blunderbuss', name: 'Barnacle Blunderbuss', kind: 'weapon', icon: 'blunderbuss', desc: 'A fistful of shells at short range. Loud.' },
  // ---- key items and unlocks
  { id: 'boat', name: 'The Sandpiper', kind: 'key', icon: 'boat', desc: 'Your own small sailboat. Whistle and she comes.' },
  { id: 'breather', name: 'Brass Breather', kind: 'key', icon: 'breather', desc: 'Breathe under water for as long as you like.' },
  { id: 'mantaWhistle', name: 'Skimmer', kind: 'key', icon: 'manta', desc: 'A manta ray who owes you one. Whistle under water and ride.' },
  { id: 'tideBell', name: 'Tide Bell Clapper', kind: 'key', icon: 'bell', desc: 'Ring any tide bell and the planet swings low.' },
  { id: 'lens', name: 'Stormglass Lens', kind: 'key', icon: 'lens', desc: 'The heart of the lighthouse lamp.' },
  { id: 'maelstromChart', name: 'Maelstrom Chart', kind: 'key', icon: 'chart', desc: "Captain Scuttle's way down the whirlpool." },
  { id: 'shardWreck', name: 'Crown Shard: Ebb', kind: 'key', icon: 'shard1', desc: 'One third of the Tide Crown. It pulls toward the sea.' },
  { id: 'shardStorm', name: 'Crown Shard: Storm', kind: 'key', icon: 'shard2', desc: 'One third of the Tide Crown. It hums before rain.' },
  { id: 'shardPearl', name: 'Crown Shard: Pearl', kind: 'key', icon: 'shard3', desc: 'One third of the Tide Crown. It glows in the dark.' },
  { id: 'emberHeart', name: 'Ember Heart', kind: 'key', icon: 'ember', desc: 'A coal from the caldera that never goes out.' },
  { id: 'pressureLamp', name: 'Pressure Lamp', kind: 'key', icon: 'lamp', desc: 'Forged at Emberroot. Lets you dive the Trench without being crushed.' },
  // ---- boat fittings (what they do and cost: src/data/fittings.ts)
  { id: 'tillerWrap', name: 'Rope-Wrapped Tiller', kind: 'boat', icon: 'fit_tiller', desc: 'Nana wraps the tiller in old net. Your hand stops slipping; the Sandpiper turns sharper.' },
  { id: 'gullPennant', name: 'Gull Pennant', kind: 'boat', icon: 'fit_pennant', desc: 'A gull feather on a red streamer. Sailors swear it helps her catch the wind.' },
  { id: 'sailTrim', name: 'Trimmed Sail', kind: 'boat', icon: 'fit_sail1', desc: 'Tully recuts your sail and fits a proper sheet. The first tier of sail.' },
  { id: 'sailReef', name: 'Reefing Sail', kind: 'boat', icon: 'fit_sail2', desc: 'More cloth, with reef points so it does not tear in a gust. The second tier of sail.' },
  { id: 'bigSail', name: 'Broad Sail', kind: 'boat', icon: 'fit_sail3', desc: 'More cloth, more wind. The Sandpiper flies. The third tier of sail.' },
  { id: 'boatLantern', name: 'Bow Lantern', kind: 'boat', icon: 'fit_lantern', desc: 'Lights the night sea. Ghosts keep their distance.' },
  { id: 'keelIron', name: 'Iron Keel', kind: 'boat', icon: 'fit_keel', desc: 'An iron shoe on the keel. She holds her line in a turn instead of skidding.' },
  { id: 'keelLead', name: 'Lead Ballast Keel', kind: 'boat', icon: 'fit_ballast', desc: 'A deep keel with lead in its belly. She bites the water and comes about quickly.' },
  { id: 'hullTar', name: 'Tarred Hull', kind: 'boat', icon: 'fit_tar', desc: 'Pine tar in every seam. She leaps forward when the sail fills.' },
  { id: 'hullCopper', name: 'Copper Sheathing', kind: 'boat', icon: 'fit_copper', desc: 'Copper below the waterline. No weed, no barnacles, more speed on a boost.' },
  { id: 'hullStorm', name: 'Stormglass Temper', kind: 'boat', icon: 'fit_storm', desc: 'Brakka fires stormglass into the planks. Quick off the mark and fast on a boost.' },
  { id: 'divingBell', name: 'Diving Bell', kind: 'boat', icon: 'divingbell', desc: 'Drop from your boat straight down to the Dry Deep, and ride it back up.' },
  // ---- charms (two slots)
  { id: 'charmGull', name: 'Gullfeather Charm', kind: 'charm', icon: 'feather', desc: 'Light on your feet.' },
  { id: 'charmPearl', name: 'Pearl of Plenty', kind: 'charm', icon: 'pearl', desc: 'Sand dollars find you.' },
  { id: 'charmShark', name: 'Sharktooth Charm', kind: 'charm', icon: 'tooth', desc: 'Strike where it hurts.' },
  { id: 'charmTurtle', name: 'Turtleshell Charm', kind: 'charm', icon: 'shell', desc: 'Hits land softer.' },
  { id: 'charmEmber', name: 'Ember Coal Charm', kind: 'charm', icon: 'coal', desc: 'Your blows leave things burning.' },
  { id: 'charmStorm', name: 'Stormglass Bead', kind: 'charm', icon: 'bead', desc: 'Lightning likes you.' },
  { id: 'charmKelp', name: 'Kelp Knot', kind: 'charm', icon: 'knot', desc: 'Swim like you were born to it.' },
  { id: 'charmMoon', name: 'Moon Jelly Drop', kind: 'charm', icon: 'drop', desc: 'Wounds close on their own.' },
  { id: 'charmGold', name: 'Golden Pincer', kind: 'charm', icon: 'pincer', desc: 'Heavier hits.' },
  { id: 'charmGhost', name: "Lost Captain's Locket", kind: 'charm', icon: 'locket', desc: 'Now and then, a blow passes through you.' },
  { id: 'charmLure', name: 'Abyss Lure', kind: 'charm', icon: 'lure', desc: 'Rare things come looking.' },
  { id: 'charmCrown', name: 'Tide-Eater Scale', kind: 'charm', icon: 'scale', desc: 'A piece of Old Hunger. Everything, a little better.' },
  // ---- consumables
  { id: 'coconut', name: 'Coconut Water', kind: 'consumable', icon: 'coconut', desc: 'Restores a good chunk of health.' },
  { id: 'grilledFish', name: 'Grilled Snapper', kind: 'consumable', icon: 'fish', desc: 'Slowly restores health for a while.' },
  { id: 'gingerFizz', name: 'Ginger Fizz', kind: 'consumable', icon: 'fizz', desc: 'Hit harder for a minute.' },
  { id: 'bubbleweed', name: 'Bubbleweed', kind: 'consumable', icon: 'bubble', desc: 'Refills your breath.' },
  // ---- materials
  { id: 'driftwood', name: 'Driftwood Plank', kind: 'material', icon: 'plank', desc: 'Sea-smoothed timber.' },
  { id: 'sailcloth', name: 'Sailcloth', kind: 'material', icon: 'cloth', desc: 'Salvaged canvas.' },
  { id: 'crabShell', name: 'Crab Shell', kind: 'material', icon: 'crabshell', desc: 'Tough and a bit smelly.' },
  { id: 'pearl', name: 'Sea Pearl', kind: 'material', icon: 'pearl', desc: 'Worth a tidy sum in Port Barnacle.' },
  { id: 'coral', name: 'Coral Sprig', kind: 'material', icon: 'coral', desc: 'Living coral for a living blade.' },
  { id: 'stormglass', name: 'Stormglass', kind: 'material', icon: 'glass', desc: 'Lightning that hit the sand and stayed.' },
  { id: 'obsidian', name: 'Obsidian', kind: 'material', icon: 'obsidian', desc: 'Black glass from the mountain.' },
  { id: 'glowcap', name: 'Glowcap', kind: 'material', icon: 'glowcap', desc: 'A Dry Deep mushroom that lights its own way.' },
  { id: 'ghostRope', name: 'Ghost Rope', kind: 'material', icon: 'rope', desc: 'Cold to the touch. Never frays.' },
] as const satisfies readonly ItemEntry[];

export type ItemId = (typeof ITEMS)[number]['id'];
export const itemById = (id: string): ItemEntry | undefined => (ITEMS as readonly ItemEntry[]).find((i) => i.id === id);

export const MELEE_WEAPONS = ['driftSword', 'anchor', 'trident'] as const;
export const RANGED_WEAPONS = ['harpoon', 'flintlock', 'blunderbuss'] as const;
export type MeleeId = (typeof MELEE_WEAPONS)[number];
export type RangedId = (typeof RANGED_WEAPONS)[number];
export type WeaponId = MeleeId | RangedId;

/** The driftwood sword grows with the player's level. */
export const SWORD_TIERS = [
  { level: 1, name: 'Driftwood Sword', look: 0 },
  { level: 5, name: 'Barnacled Blade', look: 1 },
  { level: 10, name: 'Coral-Edged Blade', look: 2 },
  { level: 15, name: 'Tideforged Blade', look: 3 },
  { level: 20, name: 'Breaker, the Living Blade', look: 4 },
] as const;

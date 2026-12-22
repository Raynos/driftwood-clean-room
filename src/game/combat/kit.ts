// The kit: every ability the hero has, its one job in a fight, where the HUD shows it is ready, and the line
// that teaches it in play the first time it matters (playtest p1: kit 6/10, the held heavy found only in
// Settings). Pure data: moments.ts fires the tips (once per save, as quest flags), panels can list the roles.

import type { MeleeId, RangedId } from '../../data/items';

export type Role = 'string' | 'finisher' | 'defensive' | 'gap closer' | 'area' | 'opener';

export interface KitEntry {
  id: string;
  name: string;
  role: Role;
  /** what readiness the HUD already shows */
  shows: string;
  /** the tip that teaches it, the first time it is the answer */
  tip: string;
}

export const KIT: Record<string, KitEntry> = {
  light: { id: 'light', name: 'Attack', role: 'string', shows: 'Attack button', tip: '' },
  heavy: { id: 'heavy', name: 'Heavy', role: 'finisher', shows: 'Heavy button', tip: 'Heavy (or hold Attack): a finisher that breaks guards and wards, flips crabs and knocks divers out of the sky' },
  roll: { id: 'roll', name: 'Roll', role: 'defensive', shows: 'Roll button', tip: 'Roll through a blow as it lands for a perfect dodge: time slows and your next strike is a sure critical' },
  rollStrike: { id: 'rollStrike', name: 'Roll strike', role: 'gap closer', shows: 'the end of a roll', tip: 'Tap Attack as a roll ends: a lunging counter that closes the gap and hits like a finisher' },
  whirl: { id: 'whirl', name: 'Whirl', role: 'area', shows: 'Skill button cooldown', tip: 'Skill ready: Whirl spins the blade through everything around you. Save it for a crowd' },
  wave: { id: 'wave', name: 'Breaking Wave', role: 'area', shows: 'Skill button cooldown', tip: 'Skill ready: Breaking Wave rolls a wall of water through every foe in a line' },
  drop: { id: 'drop', name: 'Anchor Drop', role: 'gap closer', shows: 'Skill button cooldown', tip: 'Skill ready: Anchor Drop leaps you onto a foe and slams the ground around it' },
  storm: { id: 'storm', name: 'Stormcall', role: 'finisher', shows: 'Skill button pips (charge)', tip: 'Every trident hit fills a pip. Skill spends them all: lightning that jumps from foe to foe' },
  harpoon: { id: 'harpoon', name: 'Harpoon Gun', role: 'opener', shows: 'Aim button', tip: 'Open from range: aim the Harpoon to reel a small foe in, or pull yourself to a big one. Fire again as you meet: a stab' },
  flintlock: { id: 'flintlock', name: 'Twin-Barrel Flintlock', role: 'opener', shows: 'Aim button and barrel pips', tip: 'Open from range: two shots from the Flintlock. Fire once more as it clicks and it loads at once, with two hot shots' },
  blunderbuss: { id: 'blunderbuss', name: 'Barnacle Blunderbuss', role: 'area', shows: 'Aim button', tip: 'The Blunderbuss throws a cone of shells. The more foes one blast catches, the sooner it is loaded again' },
};

/** What each melee weapon changes, said once when it is first worn: a swap should feel different in three swings. */
export const WEAPON_FEEL: Record<MeleeId, string> = {
  driftSword: 'Driftwood Sword: three quick slashes, a spinning heavy, and a skill for crowds',
  anchor: "Bosun's Anchor: two slow, crushing swings that shake the ground; the heavy launches, the skill drops you on a foe",
  trident: 'Stormglass Trident: fast long thrusts; the heavy lunges through a whole line; hits charge the Stormcall skill',
};

export const RANGED_KIT: Record<RangedId, string> = { harpoon: 'harpoon', flintlock: 'flintlock', blunderbuss: 'blunderbuss' };

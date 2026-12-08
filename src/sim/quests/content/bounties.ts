// Pip's bounty board: one notice per enemy type and per elite/boss. The first kill earns
// the joke title; the sand dollars are paid at the board.

import { BOSSES, ROSTER, type EnemyId } from '../../../data/roster';
import type { BountyDef } from '../types';
import { purseCap } from '../../progress/economy';

export const BOUNTY_TITLES: Record<EnemyId, string> = {
  // band 1-3
  sandCrab: "Crab Rangoon'd",
  puddleJelly: 'Puddle Jumper',
  biscuitGull: 'Gull-ty as Charged',
  // band 4-6
  barnacleBruiser: 'Hull of a Fight',
  snapjaw: 'Snap Decision',
  bilgeDeckhand: 'Swabbed the Deck',
  pufferpop: 'Pop Star',
  lostSailor: 'Ghosted',
  // band 7-9
  mossSkink: 'Skink or Swim',
  snapvine: 'Weed Whacker',
  lanternJelly: 'Lights Out',
  reefEel: 'Eel-iminated',
  cutthroat: 'Cut to the Chase',
  powderMonkey: 'Monkey Business',
  // band 10-12
  tigerfin: 'Jawbreaker',
  gullCorsair: 'Plunder Achiever',
  glowCrawler: 'Glow Down',
  lanternMoth: 'Moth to a Flame',
  coralGolem: 'Reef Madness',
  // band 13-15
  cinderCrab: 'Crab Cakes, Well Done',
  ashHawk: 'Ashes to Ashes',
  keepMarine: 'Semper Fished',
  boneHound: 'Bad Dog. No Biscuit.',
  kelpStalker: 'Kelp Wanted',
  // band 16-18
  trenchAngler: 'Off the Hook',
  drownedSentinel: 'Changing of the Guard',
  abyssJelly: 'Stared Back at the Abyss',
  hollowStalker: 'Leg Day',
  stormWisp: 'Bottled Lightning',
  // elites and bosses
  oldPincer: "Pinch Me, I'm Dreaming",
  rustjaw: 'Rust in Peace',
  mossKing: 'Mawed the Lawn',
  captainScuttle: 'Scuttled',
  emberTyrant: 'Heartburn',
  admiralMaw: 'Outranked',
  pearlWarden: 'Pearl Clutcher',
  hollowMother: 'Mother of All Wins',
  galeRider: 'Calm After the Storm',
  oldHunger: 'Hunger Strike',
};

/** never more than half a gear piece of the band (src/sim/progress/economy.ts purseCap) */
function reward(level: number, kind: 'normal' | 'elite' | 'boss'): number {
  const base = 10 + 7 * level;
  return Math.min(purseCap(level), Math.round(base * (kind === 'boss' ? 5 : kind === 'elite' ? 3 : 1)));
}

export const BOUNTIES: BountyDef[] = [
  ...ROSTER.map((r) => ({ enemyId: r.id as EnemyId, title: BOUNTY_TITLES[r.id], reward: reward(Math.round((r.band[0] + r.band[1]) / 2), 'normal') })),
  ...BOSSES.map((b) => ({ enemyId: b.id as EnemyId, title: BOUNTY_TITLES[b.id], reward: reward(b.level, b.kind === 'boss' ? 'boss' : 'elite') })),
];

// Where each boss is fought, for the bot and the tests: the lair, its water, and where the hero comes in.
// (The spawner's own lair list is spawner.ts LAIRS; Captain Scuttle has none, he is fought on his ship.)

import type { EnemyId } from '../../data/roster';
import type { Terrain } from '../../world/terrain';
import { pin } from '../../world/layout';
import type { Lair } from './fairbot';

export interface BossLair extends Lair { id: EnemyId; level: number }

export function bossLairs(T: Terrain): BossLair[] {
  const ember = pin([213, 5]);
  const hall = T.lowerAt(165, 165) + 6;
  return [
    { id: 'rustjaw', level: 6, x: -172, y: -2.6, z: 52, lowTide: true },
    { id: 'captainScuttle', level: 12, x: -70, y: 2.4, z: 103, ship: true },
    { id: 'emberTyrant', level: 15, x: ember[0], y: T.upperAt(ember[0], ember[1]), z: ember[1] },
    // (his own fight without the ship: the level sand by the camp, as measured until 12-22)
    // { id: 'captainScuttle', level: 12, x: -70, y: 2.4, z: 103, opts: { tag: 'ship', aggro: true } },
    { id: 'admiralMaw', level: 15, x: 140, y: -120, z: -145 },
    { id: 'pearlWarden', level: 18, x: 165, y: hall, z: 165, swim: true },
    { id: 'oldHunger', level: 20, x: 0, y: -212, z: 0, from: [0, -212, 14] },
  ];
}

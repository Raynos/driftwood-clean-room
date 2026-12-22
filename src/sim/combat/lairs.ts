// Where each boss is fought, for the bot and the tests: the lair, its water, and where the hero comes in.
// (The spawner's own lair list is spawner.ts LAIRS; Captain Scuttle has none, he is fought on his ship.)

import type { EnemyId } from '../../data/roster';
import type { Terrain } from '../../world/terrain';
import { pin } from '../../world/layout';
import type { World } from '../api';
import { generateSlots } from './spawner';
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

/** The five echoes of "Seconds, Anyone?" where the spawner puts them, with whoever else lives within reach of the fight. */
export function echoLairs(w: World): BossLair[] {
  const all = generateSlots(w);
  return all.filter((s) => s.kind !== 'normal' && ['rustjaw', 'captainScuttle', 'admiralMaw', 'pearlWarden', 'hollowMother'].includes(s.defId)).map((s) => ({
    id: s.defId, level: 20, x: s.x, y: s.y, z: s.z, swim: s.habitat === 'water', lowTide: s.defId === 'rustjaw', opts: { tag: `echo:${s.defId}` },
    near: all.filter((q) => q.kind === 'normal' && !q.nocturnal && Math.hypot(q.x - s.x, q.z - s.z) < 30 && Math.abs(q.y - s.y) < 15).map((q) => ({ id: q.defId, x: q.x, y: q.y, z: q.z, level: q.band[1] })),
  }));
}

/** The four named foes of the side quests, at the level of their quests (the Gale-Rider flies: no bot can reach it). */
export function namedLairs(w: World): BossLair[] {
  return generateSlots(w).filter((s) => ['oldPincer', 'mossKing', 'hollowMother'].includes(s.defId)).map((s) => ({ id: s.defId, level: s.band[1], x: s.x, y: s.y, z: s.z }));
}

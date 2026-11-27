// Look tables for every humanoid: the hero, NPCs, pirates, drowned sailors and deep folk.

import type { HumanLook } from './humanoid';

export interface HumanDef { look: HumanLook; weapon?: string; offhand?: string; scale?: number; tint?: [number, number] }

const GL = 0x7fd8e8; // Glimmerfolk skin: sea-glass blue

export const HERO_LOOK: HumanLook = { scarf: 0xe8483a, pack: true };

export const HUMAN_LOOKS: Record<string, HumanDef> = {
  // ---- enemies
  deckhand: { look: { skin: 0xd9a878, hair: 0x2a2a34, shirt: 0xe8e8f0, pants: 0x3a4a7a, boots: 0x3a2a24, trim: 0xc23a3a, hat: 'bandana', hatColor: 0xc23a3a, hairStyle: 'bald', seed: 2 }, weapon: 'cutlass' },
  ghost: { look: { skin: 0x9fe8e0, hair: 0xdffff8, shirt: 0x6fc8c8, pants: 0x4a9aa8, boots: 0x3a7a8a, trim: 0xbffff0, hairStyle: 'long', glowEyes: 0x9ffff0, coat: 0x5ab0b8, seed: 3 }, weapon: 'cutlass', tint: [0x2fb8b0, 0.35] },
  cutthroat: { look: { skin: 0xc8946a, hair: 0x1a1a22, shirt: 0x2a2a34, pants: 0x4a2a2a, boots: 0x1a1a1a, trim: 0xd9a03a, eyepatch: true, coat: 0xa8322e, hat: 'tricorn', hatColor: 0x2a2a34, beard: 0x1a1a22, bulk: 1.12, seed: 4 }, weapon: 'cutlass' },
  gunner: { look: { skin: 0xe8b88a, hair: 0xd9783a, shirt: 0xd9c9a0, pants: 0x6a4a34, boots: 0x3a2a24, trim: 0x2a2a34, hat: 'straw', hatColor: 0xd9c070, hairStyle: 'tuft', seed: 5 }, weapon: 'pistol', scale: 0.86 },
  corsair: { look: { skin: 0xd9a878, hair: 0xffffff, shirt: 0xf0f0f8, pants: 0x4a5a8a, boots: 0xffb23a, trim: 0xffb23a, hat: 'captain', hatColor: 0x3a4a8a, coat: 0xe8e8f4, hairStyle: 'mohawk', bulk: 1.1, seed: 6 }, weapon: 'spear', scale: 1.06 },
  golem: { look: { skin: 0xff8a7a, hair: 0xff6a8a, shirt: 0xd9586a, pants: 0xb8485a, boots: 0x8a3a4a, trim: 0xffd84a, hairStyle: 'mohawk', glowEyes: 0xffe07a, bulk: 1.55, hat: 'none', seed: 7 }, scale: 1.42 },
  marine: { look: { skin: 0x8ab8c8, hair: 0x2a3a5a, shirt: 0x3a5a8a, pants: 0x2a3a5a, boots: 0x1a2438, trim: 0x9fe8ff, hat: 'helmet', hatColor: 0x5a7ab0, hairStyle: 'bald', glowEyes: 0x9fe8ff, bulk: 1.15, seed: 8 }, weapon: 'spear', scale: 1.06 },
  sentinel: { look: { skin: 0x6a9a9a, hair: 0x3a5a5a, shirt: 0x4a6a7a, pants: 0x34505a, boots: 0x243a44, trim: 0xd9c070, hat: 'helmet', hatColor: 0x7a8a6a, hairStyle: 'bald', glowEyes: 0xffe07a, coat: 0x3a5a5a, bulk: 1.25, seed: 9 }, weapon: 'trident', scale: 1.18 },
  captain: { look: { skin: 0xd9946a, hair: 0xc23a2a, shirt: 0xf0e8d0, pants: 0x2a2a34, boots: 0x1a1a1a, trim: 0xffd24a, hat: 'captain', hatColor: 0x8a1a2a, coat: 0x8a1a2a, beard: 0xc23a2a, eyepatch: true, bulk: 1.25, seed: 10 }, weapon: 'cutlass', offhand: 'pistol', scale: 1.24 },
  admiral: { look: { skin: 0x5a8a9a, hair: 0x1a2a3a, shirt: 0x24344a, pants: 0x1a2434, boots: 0x101824, trim: 0x9fe8ff, hat: 'captain', hatColor: 0x16243a, coat: 0x1e3050, beard: 0xdffff8, glowEyes: 0x7ff0ff, bulk: 1.4, seed: 11 }, weapon: 'anchor', scale: 1.65, tint: [0x1a4a6a, 0.3] },
  // ---- named NPCs
  nana: { look: { skin: 0xc88a5a, hair: 0xf0f0f0, shirt: 0xff9a5a, pants: 0x8a5a3a, boots: 0x6a4a34, trim: 0xffe07a, hairStyle: 'bun', hat: 'straw', hatColor: 0xe8d088, skirt: 0xe8785a, bulk: 1.12, seed: 20 }, scale: 0.92 },
  pip: { look: { skin: 0xf2c49a, hair: 0xffb23a, shirt: 0x5fc8e8, pants: 0xd9a03a, boots: 0x8a5a36, trim: 0xffffff, hairStyle: 'tuft', scarf: 0xffe07a, seed: 21 }, scale: 0.7 },
  fitch: { look: { skin: 0xe8b890, hair: 0xd8d8e0, shirt: 0x3a5a8a, pants: 0x2a3a4a, boots: 0x2a2a2a, trim: 0xffd24a, beard: 0xe8e8f0, hat: 'bandana', hatColor: 0x24344a, coat: 0x34507a, bulk: 1.1, seed: 22 } },
  odessa: { look: { skin: 0x8a5a3a, hair: 0x1a1a22, shirt: 0xf0e8d0, pants: 0x4a2a4a, boots: 0x2a1a1a, trim: 0xffd24a, hat: 'tricorn', hatColor: 0x3a6a8a, coat: 0x2f6a8a, hairStyle: 'long', seed: 23 }, weapon: 'cutlass', scale: 1.05 },
  tully: { look: { skin: 0xd9a070, hair: 0x6a3a2a, shirt: 0xe8d8b0, pants: 0x6a5a4a, boots: 0x3a2a24, trim: 0x8a5a36, hat: 'bandana', hatColor: 0x3a8a6a, beard: 0x6a3a2a, bulk: 1.3, seed: 24 }, scale: 1.08 },
  wren: { look: { skin: 0xe8c0a0, hair: 0xc8c8d8, shirt: 0x9a7ac8, pants: 0x5a4a7a, boots: 0x4a3a44, trim: 0xffe07a, hairStyle: 'long', skirt: 0x7a5ab0, scarf: 0xffe0f0, seed: 25 }, scale: 0.9 },
  gus: { look: { skin: 0xd9a878, hair: 0xb8b8b8, shirt: 0xb8a070, pants: 0x7a6a4a, boots: 0xd9a878, trim: 0x6a8a3a, hairStyle: 'bald', beard: 0xd0d0d0, hat: 'straw', hatColor: 0xb8a058, seed: 26 } },
  lumen: { look: { skin: GL, hair: 0xffffff, shirt: 0x3a3a7a, pants: 0x2a2a5a, boots: 0x1a1a3a, trim: 0xffd88a, hat: 'hood', hatColor: 0x34347a, beard: 0xffffff, glowEyes: 0xffe8a0, coat: 0x2a2a6a, seed: 27 }, weapon: 'staff', tint: [0x2a4a8a, 0.25] },
  mote: { look: { skin: GL, hair: 0xbffff0, shirt: 0xffb86a, pants: 0x3a3a7a, boots: 0x2a2a5a, trim: 0xffffff, hairStyle: 'tuft', glowEyes: 0xffe8a0, seed: 28 }, scale: 0.68, tint: [0x2a4a8a, 0.25] },
  brakka: { look: { skin: 0xd98a6a, hair: 0x2a1a1a, shirt: 0x4a3a34, pants: 0x3a2a2a, boots: 0x1a1a1a, trim: 0xff7a2a, hairStyle: 'bald', beard: 0xff8a3a, skirt: 0x5a4034, bulk: 1.45, seed: 29 }, scale: 1.15 },
  glimmer_a: { look: { skin: GL, hair: 0xdffff8, shirt: 0x5a4a9a, pants: 0x3a3a7a, boots: 0x2a2a5a, trim: 0x9fffe0, hairStyle: 'bun', glowEyes: 0x9fffe0, skirt: 0x4a3a8a, seed: 30 }, tint: [0x2a4a8a, 0.25] },
  glimmer_b: { look: { skin: GL, hair: 0x9fe8ff, shirt: 0x3a6a8a, pants: 0x2a3a6a, boots: 0x1a2a4a, trim: 0xffd88a, hairStyle: 'mohawk', glowEyes: 0xffd88a, bulk: 1.15, seed: 31 }, tint: [0x2a4a8a, 0.25] },
  glimmer_c: { look: { skin: GL, hair: 0xff9ad8, shirt: 0x7a4a9a, pants: 0x4a3a7a, boots: 0x2a2a5a, trim: 0xff9ad8, hairStyle: 'long', glowEyes: 0xff9ad8, hat: 'hood', hatColor: 0x5a3a8a, seed: 32 }, scale: 0.94, tint: [0x2a4a8a, 0.25] },
  pirate_a: { look: { skin: 0xe8b88a, hair: 0x6a3a2a, shirt: 0xe8e8f0, pants: 0x8a3a3a, boots: 0x2a1a1a, trim: 0xffd24a, hat: 'bandana', hatColor: 0x3a6a8a, beard: 0x6a3a2a, seed: 33 } },
  pirate_b: { look: { skin: 0x9a6a4a, hair: 0x1a1a22, shirt: 0x3a8a6a, pants: 0x3a3a4a, boots: 0x2a1a1a, trim: 0xe8e8f0, hat: 'tricorn', hatColor: 0x2a2a34, hairStyle: 'long', seed: 34 } },
  pirate_c: { look: { skin: 0xd9a070, hair: 0xd9783a, shirt: 0xffd88a, pants: 0x4a5a8a, boots: 0x3a2a24, trim: 0xc23a3a, hairStyle: 'mohawk', eyepatch: true, bulk: 1.15, seed: 35 } },
  villager_a: { look: { skin: 0xe8b88a, hair: 0x3a2a22, shirt: 0xff8a7a, pants: 0x5a6a8a, boots: 0x6a4a34, trim: 0xffffff, hairStyle: 'bun', skirt: 0xe86a6a, seed: 36 }, scale: 0.95 },
  villager_b: { look: { skin: 0x8a5a3a, hair: 0x1a1a22, shirt: 0xffe07a, pants: 0x3a7a6a, boots: 0x4a3a2a, trim: 0xff8a5a, hairStyle: 'tousled', hat: 'straw', hatColor: 0xe8d088, pack: true, seed: 37 } },
  villager_c: { look: { skin: 0xf2c49a, hair: 0xb8b8c0, shirt: 0x6a9ac8, pants: 0x4a4a5a, boots: 0x2a2a2a, trim: 0xd9a03a, hairStyle: 'bald', beard: 0xb8b8c0, bulk: 1.2, seed: 38 } },
  villager_d: { look: { skin: 0xd9a878, hair: 0xc23a2a, shirt: 0x8ad88a, pants: 0x6a5a3a, boots: 0x5a3a2a, trim: 0xffffff, hairStyle: 'long', scarf: 0x5fc8e8, seed: 39 }, scale: 0.97 },
};

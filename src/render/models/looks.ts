// Look tables for every humanoid: the hero, NPCs, pirates, drowned sailors and deep folk.

import type { HumanLook } from './humanoid';

export interface HumanDef { look: HumanLook; weapon?: string; offhand?: string; scale?: number; tint?: [number, number] }

const GL = 0x7fd8e8; // Glimmerfolk skin: sea-glass blue

export const HERO_LOOK: HumanLook = {
  scarf: 0xe8483a, pack: true, build: 'teen', hairStyle: 'spiky', hair: 0x8a4a26, skin: 0xefb688, pouch: true, bracelets: 0xe0a83a, belt: 0xd9a03a, buckle: 0xf0c860,
  face: { eye: 'round', iris: 0x7a4420, brow: 'thick', browCol: 0x5a2e18, blush: 0.75, eyeScale: 1.1 }, gaze: false, mood: 'warm', emblem: 'filigree', band: 'zigzag', shirt: 0xf6ead2,
};

export const HUMAN_LOOKS: Record<string, HumanDef> = {
  // ---- enemies
  deckhand: { look: { skin: 0xd9a878, hair: 0x2a2a34, shirt: 0xe8e8f0, pants: 0x3a4a7a, boots: 0x3a2a24, trim: 0xc23a3a, hat: 'bandana', hatColor: 0xc23a3a, hairStyle: 'bald', seed: 2, mood: 'hostile' }, weapon: 'cutlass' },
  ghost: { look: { skin: 0x9fe8e0, hair: 0xdffff8, shirt: 0x6fc8c8, pants: 0x4a9aa8, boots: 0x3a7a8a, trim: 0xbffff0, hairStyle: 'long', glowEyes: 0x9ffff0, coat: 0x5ab0b8, seed: 3, mood: 'hostile' }, weapon: 'cutlass', tint: [0x2fb8b0, 0.35] },
  cutthroat: { look: { skin: 0xc8946a, hair: 0x1a1a22, shirt: 0x2a2a34, pants: 0x4a2a2a, boots: 0x1a1a1a, trim: 0xd9a03a, eyepatch: true, coat: 0xa8322e, hat: 'tricorn', hatColor: 0x2a2a34, beard: 0x1a1a22, bulk: 1.12, seed: 4, mood: 'hostile' }, weapon: 'cutlass' },
  gunner: { look: { skin: 0xe8b88a, hair: 0xd9783a, shirt: 0xd9c9a0, pants: 0x6a4a34, boots: 0x3a2a24, trim: 0x2a2a34, hat: 'straw', hatColor: 0xd9c070, hairStyle: 'tuft', seed: 5, mood: 'hostile' }, weapon: 'pistol', scale: 0.86 },
  corsair: { look: { skin: 0xd9a878, hair: 0xffffff, shirt: 0xf0f0f8, pants: 0x4a5a8a, boots: 0xffb23a, trim: 0xffb23a, hat: 'captain', hatColor: 0x3a4a8a, coat: 0xe8e8f4, hairStyle: 'mohawk', bulk: 1.1, seed: 6, mood: 'hostile' }, weapon: 'spear', scale: 1.06 },
  golem: { look: { skin: 0xff8a7a, hair: 0xff6a8a, shirt: 0xd9586a, pants: 0xb8485a, boots: 0x8a3a4a, trim: 0xffd84a, hairStyle: 'mohawk', glowEyes: 0xffe07a, bulk: 1.55, hat: 'none', seed: 7, mood: 'hostile' }, scale: 1.42 },
  marine: { look: { skin: 0x8ab8c8, hair: 0x2a3a5a, shirt: 0x3a5a8a, pants: 0x2a3a5a, boots: 0x1a2438, trim: 0x9fe8ff, hat: 'helmet', hatColor: 0x5a7ab0, hairStyle: 'bald', glowEyes: 0x9fe8ff, bulk: 1.15, seed: 8, mood: 'hostile' }, weapon: 'spear', scale: 1.06 },
  sentinel: { look: { skin: 0x6a9a9a, hair: 0x3a5a5a, shirt: 0x4a6a7a, pants: 0x34505a, boots: 0x243a44, trim: 0xd9c070, hat: 'helmet', hatColor: 0x7a8a6a, hairStyle: 'bald', glowEyes: 0xffe07a, coat: 0x3a5a5a, bulk: 1.25, seed: 9, mood: 'hostile' }, weapon: 'trident', scale: 1.18 },
  captain: { look: { skin: 0xd9946a, hair: 0xc23a2a, shirt: 0xf0e8d0, pants: 0x2a2a34, boots: 0x1a1a1a, trim: 0xffd24a, hat: 'captain', hatColor: 0x8a1a2a, coat: 0x8a1a2a, beard: 0xc23a2a, eyepatch: true, bulk: 1.25, seed: 10, mood: 'hostile' }, weapon: 'cutlass', offhand: 'pistol', scale: 1.24 },
  admiral: { look: { skin: 0x5a8a9a, hair: 0x1a2a3a, shirt: 0x24344a, pants: 0x1a2434, boots: 0x101824, trim: 0x9fe8ff, hat: 'captain', hatColor: 0x16243a, coat: 0x1e3050, beard: 0xdffff8, glowEyes: 0x7ff0ff, bulk: 1.4, seed: 11, mood: 'hostile' }, weapon: 'anchor', scale: 1.65, tint: [0x1a4a6a, 0.3] },
  // ---- named NPCs
  // Kit's sister, on the Throne (render/deep/marin.ts) and at the camp after it
  marin: {
    look: {
      skin: 0xefb688, hair: 0x8a4a26, shirt: 0x1f7a80, pants: 0x34406e, boots: 0x6a3f2a, scarf: 0xe8483a, belt: 0xa8622e, buckle: 0xf0c860,
      build: 'slim', hairStyle: 'long', hat: 'none', legs: 'trousers', sleeves: 'rolled', top: 'shirt', seed: 13, mood: 'warm', gaze: false,
      face: { eye: 'round', iris: 0x7a4420, browCol: 0x5a2e18, blush: 0.5 },
    },
    scale: 1.12,
  },
  nana: {
    look: {
      skin: 0xc07f4e, hair: 0xd0cac8, shirt: 0xf07a2a, pants: 0x8a5a3a, boots: 0x7a4a2c, trim: 0xffd24a, hairStyle: 'bun', hat: 'straw', hatColor: 0xecc878, skirt: 0x8a2850, seed: 20,
      build: 'elder', belly: 0.2, top: 'blouse', sleeves: 'puff', sash: 0xf5bd32, pouch: true, bracelets: 0xf0b83a, earrings: 0xf0b83a, skirtLen: 0.1, skirtFlare: 1.72, bunY: -0.12, hairline: 0.3, print: 'hibiscus', band: 'blossom',
      face: { eye: 'soft', iris: 0x9a561c, lash: 0.7, brow: 'soft', browCol: 0xd8d4dc, age: 2, blush: 0.85, eyeScale: 0.96 }, mood: 'warm',
    },
    scale: 0.92,
  },
  pip: { look: { skin: 0xf2c49a, hair: 0xffb23a, shirt: 0x5fc8e8, pants: 0xd9a03a, boots: 0x8a5a36, trim: 0xffffff, hairStyle: 'tuft', scarf: 0xffe07a, seed: 21, build: 'child', legs: 'shorts', belt: 0x8a5a36, pouch: true, face: { eye: 'round', iris: 0x3a7a5a, freckles: true, brow: 'soft', blush: 0.9 }, mood: 'warm' }, scale: 0.7 },
  fitch: { look: { skin: 0xe8b890, hair: 0xd8d8e0, shirt: 0x3a5a8a, pants: 0x2a3a4a, boots: 0x2a2a2a, trim: 0xffd24a, beard: 0xe8e8f0, hat: 'bandana', hatColor: 0x24344a, coat: 0x34507a, bulk: 1.1, seed: 22, build: 'broad', legs: 'trousers', sleeves: 'long', beardLen: 0.55, buckle: 0xffd24a, face: { eye: 'droop', iris: 0x4a6a8a, brow: 'bushy', browCol: 0xc8c8d0, age: 2, blush: 0.3 } } },
  odessa: { look: { skin: 0x8a5a3a, hair: 0x1a1a22, shirt: 0xf0e8d0, pants: 0x4a2a4a, boots: 0x2a1a1a, trim: 0xffd24a, hat: 'tricorn', hatColor: 0x3a6a8a, coat: 0x2f6a8a, hairStyle: 'long', seed: 23, build: 'slim', legs: 'trousers', earrings: 0xffd24a, hairLen: 0.2, sash: 0xd9a03a, face: { eye: 'sharp', iris: 0x8a5a1e, lash: 0.85, brow: 'arched', blush: 0.35 }, mood: 'stern' }, weapon: 'cutlass', scale: 1.05 },
  tully: { look: { skin: 0xd9a070, hair: 0x6a3a2a, shirt: 0xe8d8b0, pants: 0x6a5a4a, boots: 0x3a2a24, trim: 0x8a5a36, hat: 'bandana', hatColor: 0x3a8a6a, beard: 0x6a3a2a, bulk: 1.3, seed: 24, build: 'broad', sleeves: 'rolled', legs: 'trousers', belt: 0x6a4028, buckle: 0xd9a03a, pouch: true, bracelets: 0x6a4028, beardLen: 0.4, face: { eye: 'soft', iris: 0x5a7a3a, brow: 'thick', blush: 0.55, eyeScale: 0.9 }, mood: 'warm' }, scale: 1.08 },
  wren: { look: { skin: 0xe8c0a0, hair: 0xc8c8d8, shirt: 0x9a7ac8, pants: 0x5a4a7a, boots: 0x4a3a44, trim: 0xffe07a, hairStyle: 'long', skirt: 0x7a5ab0, scarf: 0xffe0f0, seed: 25, build: 'elder', top: 'blouse', sleeves: 'long', skirtLen: 0.2, skirtFlare: 1.5, hairLen: 0.3, earrings: 0xffe07a, face: { eye: 'droop', iris: 0x7a6aa8, lash: 0.5, brow: 'thin', browCol: 0xb8b8c8, age: 2, blush: 0.6 }, mood: 'warm' }, scale: 0.9 },
  gus: { look: { skin: 0xd9a878, hair: 0xb8b8b8, shirt: 0xb8a070, pants: 0x7a6a4a, boots: 0xd9a878, trim: 0x6a8a3a, hairStyle: 'bald', beard: 0xd0d0d0, hat: 'straw', hatColor: 0xb8a058, seed: 26, build: 'teen', bulk: 0.94, barefoot: true, legs: 'shorts', sleeves: 'short', beardLen: 0.95, hatShape: 'flat', hatBand: 0x6a8a3a, belt: 0x6a8a3a, face: { eye: 'round', iris: 0x5a8a4a, brow: 'bushy', browCol: 0xc8c8c8, age: 2, blush: 0.5 } } },
  lumen: { look: { skin: GL, hair: 0xffffff, shirt: 0x3a3a7a, pants: 0x2a2a5a, boots: 0x1a1a3a, trim: 0xffd88a, hat: 'hood', hatColor: 0x34347a, beard: 0xffffff, glowEyes: 0xffe8a0, coat: 0x2a2a6a, seed: 27, build: 'slim', robe: 0x2a2a6a, beardLen: 1.0, face: { eye: 'droop', brow: 'bushy', browCol: 0xffffff, age: 1, marks: 0xffe8a0, blush: 0.2 } }, weapon: 'staff', tint: [0x2a4a8a, 0.25] },
  mote: { look: { skin: GL, hair: 0xbffff0, shirt: 0xffb86a, pants: 0x3a3a7a, boots: 0x2a2a5a, trim: 0xffffff, hairStyle: 'tuft', glowEyes: 0xffe8a0, seed: 28, build: 'child', legs: 'shorts', pack: true, belt: 0xffffff, face: { eye: 'round', marks: 0xffe8a0, blush: 0.4 }, mood: 'warm' }, scale: 0.68, tint: [0x2a4a8a, 0.25] },
  brakka: { look: { skin: 0xd98a6a, hair: 0x2a1a1a, shirt: 0x4a3a34, pants: 0x3a2a2a, boots: 0x1a1a1a, trim: 0xff7a2a, hairStyle: 'bald', beard: 0xff8a3a, skirt: 0x5a4034, bulk: 1.45, seed: 29, build: 'broad', sleeves: 'none', apron: 0x3a2c28, skirtLen: -0.04, skirtFlare: 1.25, bracelets: 0x2a2224, belt: 0xff7a2a, beardLen: 0.9, face: { eye: 'narrow', iris: 0x8a4a1e, brow: 'stern', browCol: 0xd9682a, blush: 0.5 } }, scale: 1.15 },
  glimmer_a: { look: { skin: GL, hair: 0xdffff8, shirt: 0x5a4a9a, pants: 0x3a3a7a, boots: 0x2a2a5a, trim: 0x9fffe0, hairStyle: 'bun', glowEyes: 0x9fffe0, skirt: 0x4a3a8a, seed: 30, build: 'slim', top: 'blouse', sleeves: 'puff', bunY: 0.8, sash: 0x9fffe0, skirtLen: 0.08, face: { eye: 'soft', lash: 0.8, brow: 'arched', marks: 0x9fffe0, blush: 0.3 }, mood: 'warm' }, tint: [0x2a4a8a, 0.25] },
  glimmer_b: { look: { skin: GL, hair: 0x9fe8ff, shirt: 0x3a6a8a, pants: 0x2a3a6a, boots: 0x1a2a4a, trim: 0xffd88a, hairStyle: 'mohawk', glowEyes: 0xffd88a, bulk: 1.15, seed: 31, build: 'broad', legs: 'trousers', sleeves: 'rolled', belt: 0xffd88a, pouch: true, pouchCol: 0x3a5a8a, face: { eye: 'narrow', brow: 'thick', marks: 0xffd88a, blush: 0.25 } }, tint: [0x2a4a8a, 0.25] },
  glimmer_c: { look: { skin: GL, hair: 0xff9ad8, shirt: 0x7a4a9a, pants: 0x4a3a7a, boots: 0x2a2a5a, trim: 0xff9ad8, hairStyle: 'long', glowEyes: 0xff9ad8, hat: 'hood', hatColor: 0x5a3a8a, seed: 32, build: 'child', top: 'tunic', sleeves: 'long', legs: 'trousers', hairLen: 0.1, face: { eye: 'round', lash: 0.5, brow: 'thin', marks: 0xff9ad8, blush: 0.5 } }, scale: 0.94, tint: [0x2a4a8a, 0.25] },
  pirate_a: { look: { skin: 0xe8b88a, hair: 0x6a3a2a, shirt: 0xe8e8f0, pants: 0x8a3a3a, boots: 0x2a1a1a, trim: 0xffd24a, hat: 'bandana', hatColor: 0x3a6a8a, beard: 0x6a3a2a, seed: 33, build: 'broad', belly: 0.22, sleeves: 'rolled', legs: 'trousers', buckle: 0xffd24a, belt: 0x4a2a1a, apron: 0xf0ece0, beardLen: 0.35, face: { eye: 'round', iris: 0x4a6a8a, brow: 'thick', blush: 0.8 }, mood: 'warm' } },
  pirate_b: { look: { skin: 0x9a6a4a, hair: 0x1a1a22, shirt: 0x3a8a6a, pants: 0x3a3a4a, boots: 0x2a1a1a, trim: 0xe8e8f0, hat: 'tricorn', hatColor: 0x2a2a34, hairStyle: 'long', seed: 34, build: 'slim', sleeves: 'long', legs: 'trousers', earrings: 0xffd24a, hairLen: 0.22, belt: 0x2a2a34, face: { eye: 'droop', iris: 0x6a4a2a, lash: 0.4, brow: 'thin', browCol: 0x6a6a72, age: 2, blush: 0.3 } } },
  pirate_c: { look: { skin: 0xd9a070, hair: 0xd9783a, shirt: 0xffd88a, pants: 0x4a5a8a, boots: 0x3a2a24, trim: 0xc23a3a, hairStyle: 'mohawk', eyepatch: true, bulk: 1.15, seed: 35, build: 'teen', sleeves: 'rolled', legs: 'trousers', sash: 0xc23a3a, earrings: 0xffd24a, hairSpike: 1.25, bracelets: 0xffd24a, face: { eye: 'sharp', iris: 0x3a7a5a, lash: 0.6, brow: 'arched', scar: true, blush: 0.4 } } },
  villager_a: { look: { skin: 0xe8b88a, hair: 0x3a2a22, shirt: 0xff8a7a, pants: 0x5a6a8a, boots: 0x6a4a34, trim: 0xffffff, hairStyle: 'bun', skirt: 0xe86a6a, seed: 36, build: 'teen', top: 'blouse', sleeves: 'puff', apron: 0xf6f2e8, legs: 'trousers', skirtLen: 0.02, bunY: 0.75, earrings: 0xffffff, face: { eye: 'soft', iris: 0x6a4a2a, lash: 0.75, brow: 'arched', blush: 0.8 }, mood: 'warm' }, scale: 0.95 },
  villager_b: { look: { skin: 0x8a5a3a, hair: 0x1a1a22, shirt: 0xffe07a, pants: 0x3a7a6a, boots: 0x4a3a2a, trim: 0xff8a5a, hairStyle: 'tousled', hat: 'straw', hatColor: 0xe8d088, pack: true, seed: 37, build: 'slim', legs: 'trousers', hatShape: 'flat', hatBand: 0xff8a5a, belt: 0x4a3a2a, face: { eye: 'round', iris: 0x8a5a1e, brow: 'soft', blush: 0.4 }, mood: 'warm' } },
  villager_c: { look: { skin: 0xf2c49a, hair: 0xb8b8c0, shirt: 0x6a9ac8, pants: 0x4a4a5a, boots: 0x2a2a2a, trim: 0xd9a03a, hairStyle: 'bald', beard: 0xb8b8c0, bulk: 1.2, seed: 38, build: 'broad', sleeves: 'rolled', legs: 'trousers', belt: 0xb8862a, beardLen: 0.2, face: { eye: 'narrow', iris: 0x4a6a8a, brow: 'thick', browCol: 0x8a8a92, age: 1, blush: 0.4 } } },
  villager_d: { look: { skin: 0xd9a878, hair: 0xc23a2a, shirt: 0x8ad88a, pants: 0x6a5a3a, boots: 0x5a3a2a, trim: 0xffffff, hairStyle: 'long', scarf: 0x5fc8e8, seed: 39, build: 'slim', legs: 'trousers', pouch: true, hairLen: 0.24, belt: 0x5a3a2a, face: { eye: 'sharp', iris: 0x3a8a5a, lash: 0.75, brow: 'arched', freckles: true, blush: 0.6 }, mood: 'warm' }, scale: 0.97 },
  // Hollis the net-mender and Teo the young diver, who shared Marisol's and Quill's looks
  villager_e: { look: { skin: 0xc98e62, hair: 0xd8d2c8, shirt: 0x5a9aa8, pants: 0x4a5a6a, boots: 0x5a4030, trim: 0xf0e2b0, hairStyle: 'bun', skirt: 0x3a6a82, seed: 41, build: 'elder', belly: 0.12, top: 'blouse', sleeves: 'rolled', apron: 0xe8dcc0, legs: 'trousers', skirtLen: 0.08, skirtFlare: 1.6, bunY: 0.3, hat: 'bandana', hatColor: 0xe8a23a, band: 'waves', print: 'stripes', face: { eye: 'droop', iris: 0x4a6a7a, brow: 'soft', browCol: 0xb8b0a8, age: 2, blush: 0.5 }, mood: 'warm' }, scale: 0.93 },
  villager_f: { look: { skin: 0xb87a4e, hair: 0x2a1e1a, shirt: 0xf2e6c8, pants: 0x2a8a9a, boots: 0x5a3a2a, trim: 0xff8a3a, hairStyle: 'tuft', seed: 42, build: 'child', top: 'shirt', sleeves: 'none', legs: 'shorts', barefoot: true, bracelets: 0xff8a3a, sash: 0xff8a3a, emblem: 'star', hairband: 0x5fc8e8, face: { eye: 'round', iris: 0x5a3a1e, brow: 'thick', blush: 0.8, freckles: true }, mood: 'warm' }, scale: 0.8 },
};

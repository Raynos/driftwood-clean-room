// Scatter: fills the three worlds with instanced flora and props by rule.
// Deterministic. Chunks the instances so far-off detail can be culled.

import * as THREE from 'three';
import { CEIL, HALF, ISLE_LIST, PADS, PLACES, TRENCH, trailClear } from '../world/layout';
import { fbm, hash2, rng, smoothstep } from '../world/noise';
import type { Terrain } from '../world/terrain';
import * as F from './models/flora';
import * as VG from './veg';
import { LOOK_NEW } from './look';
import { toonMaterial } from './toon';
import type { LightPoint } from './models/kit';
import { tagPlantTiles } from './tiles';

type LayerKey = 'upper' | 'lower' | 'root';
type MatKey = 'solid' | 'sway' | 'swayGrass' | 'swaySea' | 'leaf' | 'leafLow' | 'blade';

interface TypeDef {
  geos: THREE.BufferGeometry[];
  mat: MatKey;
  cast: boolean;
  /** draw distance in metres */
  cull: number;
  /** trunk collider radius/height at scale 1 */
  collide?: [number, number];
}

interface Rule {
  type: string;
  layer: LayerKey;
  /** instances per 100 m^2 before rejection */
  density: number;
  /** restrict to isles (upper) */
  isles?: string[];
  /** restrict / weight by place (lower): [placeId, extraRadius] */
  place?: string;
  /** exclude these places (lower 'everywhere' rules) */
  notPlace?: string[];
  h: [number, number];
  slope?: number;
  scale: [number, number];
  /** multiply y scale (tall kelp) */
  yScale?: [number, number];
  colors?: number[];
  /** clustering: only where fbm(x/freq) > thresh */
  cluster?: [number, number, number]; // freq, thresh, seed
  /** sink into the ground */
  sink?: number;
  /** in the trench massif only (lower) / never */
  trench?: boolean;
  /** cel look, §6.2: thick and bare patches a few strides across: [patch size in metres, seed] */
  patch?: [number, number];
}

/** The cel look gathers plants into drifts (§6.1 trap: clump, do not thin a jittered grid): a rule's `v2` fields replace its own. */
const v2 = <T extends object>(o: T): T | Record<string, never> => (LOOK_NEW ? o : {});

const idx = (id: string) => ISLE_LIST.findIndex((i) => i.id === id);

const GREEN = [0xb8f090, 0x9fe878, 0xc8f5a0, 0xe0f8a0];
const JUNGLE = [0xbfe8b0, 0x9fd8a0, 0xd0f0b0];
const FLOWERS = [0xffffff, 0xffe45c, 0xff9ac4, 0x8fd8ff, 0xffb05c];
const CORAL = [0xff7fa0, 0xff9a4a, 0xb080ff, 0xffd84a, 0x4fe0c8, 0xff6a6a, 0xf0f0ff];
const ROCK = [0xb8a898, 0x9a8c84, 0xc8b8a0];
const ROCK_SEA = [0x6f8a9a, 0x5f7a8a, 0x8fa0a8];
const GLOW = [0x5ff0ff, 0xff7ae0, 0xffc24a, 0x9aff6a, 0x9f8aff];

const SMALL = ['stormwatch', 'teeth', 'lastlight', 'hermit', 'turtle', 'twinpalms', 'shoals', 'skull', 'stiltwick'];
const SHELVES = ISLE_LIST.map((i) => i.id).filter((i) => i !== 'atoll');

const RULES: Rule[] = [
  // ================= Driftwood Isle =================
  { type: 'palm', layer: 'upper', isles: ['driftwood'], density: 4.2, h: [1.6, 11], slope: 0.45, scale: [0.8, 1.3], cluster: [14, -0.3, 1] },
  { type: 'tree0', layer: 'upper', isles: ['driftwood'], density: 1.3, h: [6, 40], slope: 0.5, scale: [0.8, 1.4] },
  { type: 'bush', layer: 'upper', isles: ['driftwood'], density: 3.0, h: [3, 40], slope: 0.6, scale: [0.7, 1.5], ...v2({ density: 5.5, cluster: [9, 0.02, 41] as [number, number, number] }) },
  { type: 'bushFlower', layer: 'upper', isles: ['driftwood'], density: 0.6, h: [3, 40], slope: 0.6, scale: [0.7, 1.2], colors: FLOWERS, ...v2({ density: 3.4, scale: [0.8, 1.5] as [number, number], cluster: [9, 0.12, 41] as [number, number, number] }) },
  { type: 'grass', layer: 'upper', isles: ['driftwood'], density: 120, h: [2.9, 60], slope: 0.75, scale: [1.1, 2.3], colors: GREEN, ...v2({ patch: [6.5, 3] as [number, number] }) },
  { type: 'grass', layer: 'upper', isles: ['driftwood', 'atoll', 'twinpalms', 'hermit', 'lastlight'], density: 9, h: [1.9, 3.2], slope: 0.4, scale: [0.9, 1.6], colors: [0xf0e8a0, 0xd8d890], cluster: [9, 0.0, 2] },
  { type: 'flower', layer: 'upper', isles: ['driftwood'], density: 14, h: [3, 40], slope: 0.6, scale: [0.8, 1.4], colors: FLOWERS, cluster: [11, 0.12, 3], ...v2({ density: 34, cluster: [8, 0.1, 3] as [number, number, number] }) },
  { type: 'fern', layer: 'upper', isles: ['driftwood'], density: 2.2, h: [3, 40], slope: 0.7, scale: [0.8, 1.4] },
  { type: 'rock', layer: 'upper', isles: ['driftwood'], density: 1.6, h: [0.5, 40], slope: 0.7, scale: [0.35, 1.7], colors: ROCK, sink: 0.25 },
  { type: 'log', layer: 'upper', isles: ['driftwood', 'sands', 'twinpalms', 'hermit', 'atoll'], density: 0.55, h: [1.2, 2.6], slope: 0.3, scale: [0.8, 1.3] },
  { type: 'shell', layer: 'upper', isles: ['driftwood', 'sands', 'atoll', 'twinpalms', 'hermit', 'mossback', 'lastlight', 'port'], density: 2.4, h: [0.3, 2.5], slope: 0.3, scale: [0.7, 1.6], colors: [0xffffff, 0xffd8c8, 0xffe8a8, 0xd8e8ff] },
  { type: 'starfish', layer: 'upper', isles: ['driftwood', 'sands', 'atoll', 'twinpalms', 'shoals', 'hermit'], density: 1.0, h: [-2.5, 1.6], slope: 0.3, scale: [0.8, 1.5], colors: [0xff8a3a, 0xff5a5a, 0xc070ff, 0xffc83a] },
  // ================= small isles =================
  { type: 'palm', layer: 'upper', isles: ['twinpalms', 'hermit', 'lastlight', 'shoals', 'turtle'], density: 0.9, h: [1.5, 9], slope: 0.4, scale: [0.8, 1.2] },
  { type: 'rock', layer: 'upper', isles: SMALL, density: 1.6, h: [0.2, 60], scale: [0.4, 1.8], colors: [0x8a8698, 0x767288, 0xa09aa8], sink: 0.25 },
  { type: 'grass', layer: 'upper', isles: SMALL, density: 30, h: [2.8, 60], slope: 0.7, scale: [0.8, 1.4], colors: GREEN, ...v2({ patch: [5, 4] as [number, number] }) },
  { type: 'bush', layer: 'upper', isles: SMALL, density: 0.9, h: [3, 60], slope: 0.6, scale: [0.6, 1.2] },
  { type: 'deadTree', layer: 'upper', isles: ['skull', 'teeth', 'stormwatch'], density: 0.6, h: [3, 60], slope: 0.6, scale: [0.7, 1.2] },
  { type: 'flower', layer: 'upper', isles: ['hermit', 'turtle', 'stiltwick'], density: 5, h: [3, 40], slope: 0.6, scale: [0.8, 1.3], colors: FLOWERS, cluster: [9, 0.1, 4] },
  // ================= Lighthouse Rock: a wildflower meadow on chalk =================
  { type: 'grass', layer: 'upper', isles: ['lighthouse'], density: 90, h: [2.8, 60], slope: 0.75, scale: [0.8, 1.5], colors: [0xffffff, 0xf0ffc0, 0xfff0a0], ...v2({ patch: [6, 5] as [number, number] }) },
  { type: 'flower', layer: 'upper', isles: ['lighthouse'], density: 34, h: [3, 60], slope: 0.7, scale: [0.9, 1.6], colors: FLOWERS, ...v2({ density: 52 }) },
  { type: 'tree2', layer: 'upper', isles: ['lighthouse'], density: 0.35, h: [5, 30], slope: 0.5, scale: [0.8, 1.2] },
  { type: 'rock', layer: 'upper', isles: ['lighthouse'], density: 1.0, h: [0.3, 60], scale: [0.4, 1.6], colors: [0xf0ece0, 0xdcd6c8], sink: 0.25 },
  { type: 'bushFlower', layer: 'upper', isles: ['lighthouse'], density: 0.9, h: [3, 40], slope: 0.6, scale: [0.7, 1.2], colors: FLOWERS, ...v2({ density: 2.6, cluster: [8, 0.1, 42] as [number, number, number] }) },
  // ================= Port Barnacle =================
  { type: 'palm', layer: 'upper', isles: ['port'], density: 0.7, h: [1.8, 8], slope: 0.3, scale: [0.9, 1.3], cluster: [14, 0.05, 5] },
  { type: 'tree2', layer: 'upper', isles: ['port'], density: 0.6, h: [10, 40], slope: 0.5, scale: [0.9, 1.4] },
  { type: 'bush', layer: 'upper', isles: ['port'], density: 1.0, h: [3, 40], slope: 0.6, scale: [0.7, 1.3] },
  { type: 'grass', layer: 'upper', isles: ['port'], density: 34, h: [11, 60], slope: 0.7, scale: [0.8, 1.4], colors: GREEN, ...v2({ patch: [6, 6] as [number, number] }) },
  { type: 'rock', layer: 'upper', isles: ['port'], density: 0.6, h: [0.3, 60], scale: [0.4, 1.5], colors: [0xc8a888, 0xb09880], sink: 0.25 },
  // ================= Mossback: the jungle =================
  { type: 'palm', layer: 'upper', isles: ['mossback'], density: 1.5, h: [1.7, 6], slope: 0.4, scale: [0.9, 1.35] },
  { type: 'tree1', layer: 'upper', isles: ['mossback'], density: 1.7, h: [5, 90], slope: 0.7, scale: [0.7, 1.4] },
  { type: 'tree0', layer: 'upper', isles: ['mossback'], density: 0.8, h: [4, 90], slope: 0.6, scale: [0.9, 1.5], colors: JUNGLE },
  { type: 'banana', layer: 'upper', isles: ['mossback'], density: 2.2, h: [3.2, 60], slope: 0.6, scale: [0.7, 1.3] },
  { type: 'fernBig', layer: 'upper', isles: ['mossback'], density: 5.5, h: [3.2, 90], slope: 0.8, scale: [0.7, 1.4] },
  { type: 'fern', layer: 'upper', isles: ['mossback'], density: 6, h: [3.2, 90], slope: 0.8, scale: [0.8, 1.5] },
  { type: 'bush', layer: 'upper', isles: ['mossback'], density: 2.6, h: [3.2, 90], slope: 0.7, scale: [0.8, 1.6], colors: JUNGLE },
  { type: 'flower', layer: 'upper', isles: ['mossback'], density: 8, h: [3.2, 60], slope: 0.6, scale: [1.0, 1.8], colors: [0xff4a5a, 0xff8a3a, 0xffffff, 0xffd84a], cluster: [10, 0.05, 6] },
  { type: 'grass', layer: 'upper', isles: ['mossback'], density: 45, h: [3, 90], slope: 0.75, scale: [0.9, 1.7], colors: JUNGLE, ...v2({ patch: [6.5, 7] as [number, number] }) },
  { type: 'rock', layer: 'upper', isles: ['mossback'], density: 1.1, h: [0.3, 90], scale: [0.5, 2.2], colors: [0x7f9a70, 0x8a8a7a, 0x6a8a68], sink: 0.25 },
  // ================= Emberpeak =================
  { type: 'palm', layer: 'upper', isles: ['ember'], density: 1.1, h: [1.7, 9], slope: 0.4, scale: [0.9, 1.3] },
  { type: 'tree1', layer: 'upper', isles: ['ember'], density: 1.0, h: [6, 40], slope: 0.7, scale: [0.7, 1.3] },
  { type: 'banana', layer: 'upper', isles: ['ember'], density: 1.0, h: [4, 36], slope: 0.6, scale: [0.7, 1.2] },
  { type: 'fernBig', layer: 'upper', isles: ['ember'], density: 3, h: [4, 42], slope: 0.8, scale: [0.7, 1.3] },
  { type: 'grass', layer: 'upper', isles: ['ember'], density: 30, h: [3.5, 46], slope: 0.75, scale: [0.9, 1.5], colors: JUNGLE, ...v2({ patch: [6, 8] as [number, number] }) },
  { type: 'deadTree', layer: 'upper', isles: ['ember'], density: 0.8, h: [42, 135], slope: 0.9, scale: [0.7, 1.3] },
  { type: 'rock', layer: 'upper', isles: ['ember'], density: 1.6, h: [0.3, 240], scale: [0.5, 2.4], colors: [0x4a3c40, 0x3a3036, 0x6a4a40], sink: 0.25 },
  { type: 'crystal', layer: 'upper', isles: ['ember'], density: 0.5, h: [120, 240], scale: [0.6, 1.6], colors: [0xff7a2a, 0xffa23a] },
  // ================= Halo Atoll =================
  { type: 'palm', layer: 'upper', isles: ['atoll'], density: 2.6, h: [1.5, 6], slope: 0.4, scale: [0.85, 1.3] },
  { type: 'bush', layer: 'upper', isles: ['atoll'], density: 1.0, h: [1.9, 6], slope: 0.4, scale: [0.6, 1.0] },
  // ================= the wreck reef =================
  { type: 'rock', layer: 'upper', isles: ['wreck'], density: 1.6, h: [-3.2, 9], scale: [0.4, 1.8], colors: [0x6c6878, 0x5a5668, 0x807a88], sink: 0.25 },
  { type: 'seagrass', layer: 'upper', isles: ['wreck', 'sands', 'shoals'], density: 5, h: [-3.2, -1.5], slope: 0.4, scale: [0.5, 0.9], cluster: [8, -0.1, 7] },
  // ================= the sea: shelves everywhere =================
  { type: 'seagrass', layer: 'upper', isles: SHELVES, density: 7, h: [-20, -4], slope: 0.5, scale: [0.8, 1.6], cluster: [13, 0.02, 8] },
  { type: 'rock', layer: 'upper', isles: SHELVES, density: 0.7, h: [-70, -4], scale: [0.5, 2.6], colors: ROCK_SEA, sink: 0.25 },
  { type: 'coralBranch', layer: 'upper', isles: SHELVES, density: 0.5, h: [-24, -5], slope: 0.6, scale: [0.8, 1.8], colors: CORAL, cluster: [12, 0.1, 9] },
  { type: 'coralBrain', layer: 'upper', isles: SHELVES, density: 0.4, h: [-24, -5], slope: 0.6, scale: [0.7, 1.6], colors: CORAL, cluster: [12, 0.1, 9] },
  { type: 'kelp', layer: 'upper', isles: SHELVES, density: 0.9, h: [-55, -11], slope: 0.7, scale: [1.5, 2.5], yScale: [4, 8], cluster: [15, 0.05, 10] },
  { type: 'clam', layer: 'upper', isles: SHELVES, density: 0.2, h: [-30, -5], slope: 0.4, scale: [0.8, 1.6] },
  { type: 'starfish', layer: 'upper', isles: SHELVES, density: 0.5, h: [-22, -3.5], slope: 0.4, scale: [1, 2], colors: [0xff8a3a, 0xff5a5a, 0xc070ff, 0xffc83a] },
  // ================= the Coral Gardens (Halo Atoll's shelf and lagoon) =================
  { type: 'coralBranch', layer: 'upper', isles: ['atoll'], density: 7, h: [-27, -3.6], slope: 0.7, scale: [0.8, 2.4], colors: CORAL },
  { type: 'coralBrain', layer: 'upper', isles: ['atoll'], density: 3.2, h: [-27, -3.6], slope: 0.7, scale: [0.7, 2.2], colors: CORAL },
  { type: 'coralFan', layer: 'upper', isles: ['atoll'], density: 3.2, h: [-27, -5], slope: 0.8, scale: [0.8, 2.2], colors: CORAL },
  { type: 'coralTube', layer: 'upper', isles: ['atoll'], density: 3, h: [-27, -3.6], slope: 0.7, scale: [0.8, 2.0], colors: CORAL },
  { type: 'coralTable', layer: 'upper', isles: ['atoll'], density: 1.6, h: [-27, -6], slope: 0.5, scale: [1, 2.6], colors: CORAL },
  { type: 'anemone', layer: 'upper', isles: ['atoll'], density: 4, h: [-27, -3.6], slope: 0.6, scale: [0.7, 1.6], colors: CORAL },
  { type: 'seagrass', layer: 'upper', isles: ['atoll'], density: 6, h: [-27, -3.6], slope: 0.5, scale: [0.7, 1.4] },
  { type: 'clam', layer: 'upper', isles: ['atoll'], density: 0.5, h: [-27, -4], slope: 0.4, scale: [0.8, 1.8] },
  { type: 'kelp', layer: 'upper', isles: ['atoll'], density: 0.6, h: [-27, -14], slope: 0.7, scale: [1.5, 2.2], yScale: [4, 7] },
  // ================= Kelpwood Shelf (the trench massif top, in the sea) =================
  { type: 'kelp', layer: 'lower', trench: true, density: 7.5, h: [-64, -40], slope: 0.6, scale: [2.2, 3.4], yScale: [7, 11] },
  { type: 'seagrass', layer: 'lower', trench: true, density: 7, h: [-64, -40], slope: 0.5, scale: [1, 2] },
  { type: 'rock', layer: 'lower', trench: true, density: 1.2, h: [-200, -40], scale: [0.8, 3], colors: ROCK_SEA, sink: 0.25 },
  { type: 'coralBrain', layer: 'lower', trench: true, density: 0.6, h: [-64, -40], scale: [1, 2.4], colors: CORAL },
  { type: 'tubeWorm', layer: 'lower', trench: true, density: 3.2, h: [-250, -90], scale: [1.2, 3.2], colors: GLOW },
  { type: 'crystal', layer: 'lower', trench: true, density: 0.7, h: [-250, -120], scale: [0.8, 2.5], colors: [0x6fd0ff, 0xc0a0ff] },
  { type: 'anemone', layer: 'lower', trench: true, density: 1.8, h: [-250, -120], scale: [1.2, 2.6], colors: GLOW.map((c) => c) },
  // ================= the Dry Deep: everywhere =================
  { type: 'glowGrass', layer: 'lower', density: 20, h: [-250, CEIL - 6], slope: 0.6, scale: [0.9, 1.9], colors: GLOW, cluster: [19, -0.12, 20], notPlace: ['forge', 'dunes'] },
  { type: 'glowShroom', layer: 'lower', density: 1.3, h: [-250, CEIL - 6], slope: 0.6, scale: [0.8, 2.2], colors: GLOW, cluster: [17, 0.0, 21], notPlace: ['forge'], ...v2({ density: 3.0 }) },
  { type: 'stalagmite', layer: 'lower', density: 0.45, h: [-250, CEIL - 6], scale: [1.2, 5], colors: [0x5a5a9a, 0x6a62a8, 0x4a4a88], sink: 0.2, ...v2({ density: 0.8 }) },
  { type: 'rock', layer: 'lower', density: 0.7, h: [-250, CEIL - 6], scale: [0.5, 2.6], colors: [0x4a4a82, 0x5a5496, 0x3e3c70], sink: 0.25, ...v2({ density: 2.0 }) },
  { type: 'lanternFlower', layer: 'lower', density: 0.7, h: [-250, CEIL - 6], slope: 0.5, scale: [0.9, 1.8], colors: GLOW, notPlace: ['forge', 'hollow'], ...v2({ density: 1.5 }) },
  // the cel look (lane V, deep2): crystal clusters across the Deep's floor
  ...(LOOK_NEW ? [{ type: 'crystal', layer: 'lower' as LayerKey, density: 0.6, h: [-250, CEIL - 6] as [number, number], scale: [0.7, 2.2] as [number, number], colors: [0x6fd8ff, 0xa0f0ff, 0xc0a0ff], cluster: [14, 0.05, 23] as [number, number, number] }] : []),
  // ---- Lanternroot
  { type: 'lanternFlower', layer: 'lower', place: 'lanternroot', density: 5, h: [-250, CEIL - 6], slope: 0.6, scale: [1, 2.2], colors: [0xffc24a, 0xffe08a, 0xff9a5a] },
  { type: 'shroomTall', layer: 'lower', place: 'lanternroot', density: 0.7, h: [-250, CEIL - 6], slope: 0.6, scale: [2.5, 5], colors: [0xffc24a, 0x5ff0ff] },
  // ---- the Standing Kelp
  { type: 'kelpTree', layer: 'lower', place: 'kelpwood', density: 1.7, h: [-250, CEIL - 6], slope: 0.6, scale: [16, 30] },
  { type: 'fernBig', layer: 'lower', place: 'kelpwood', density: 4, h: [-250, CEIL - 6], slope: 0.7, scale: [0.9, 1.8], colors: [0x5fd0c0, 0x7fe0b0] },
  { type: 'glowShroom', layer: 'lower', place: 'kelpwood', density: 2.5, h: [-250, CEIL - 6], slope: 0.6, scale: [1, 2.5], colors: [0x9aff6a, 0x5ff0ff] },
  // ---- the Shell Dunes
  { type: 'clam', layer: 'lower', place: 'dunes', density: 0.35, h: [-250, CEIL - 6], slope: 0.5, scale: [3, 7] },
  { type: 'shell', layer: 'lower', place: 'dunes', density: 0.6, h: [-250, CEIL - 6], slope: 0.5, scale: [4, 16], colors: [0xffe8f0, 0xf0e0ff, 0xfff0d8] },
  // ---- Glasswater Falls
  { type: 'crystal', layer: 'lower', place: 'falls', density: 0.9, h: [-250, CEIL - 6], scale: [0.8, 2.6], colors: [0x6fd8ff, 0xa0f0ff], ...v2({ density: 2.2 }) },
  { type: 'lanternFlower', layer: 'lower', place: 'falls', density: 2.4, h: [-250, CEIL - 6], slope: 0.6, scale: [1, 2], colors: [0x5ff0ff, 0x8fd8ff] },
  // ---- the Bonefields
  { type: 'ribBone', layer: 'lower', place: 'bonefields', density: 0.9, h: [-250, CEIL - 6], slope: 0.5, scale: [3, 9], sink: 0.1 },
  // ---- Emberroot
  { type: 'rock', layer: 'lower', place: 'forge', density: 2, h: [-250, CEIL - 6], scale: [0.6, 3], colors: [0x2a2228, 0x3a2a2a], sink: 0.25 },
  { type: 'crystal', layer: 'lower', place: 'forge', density: 0.6, h: [-250, CEIL - 6], scale: [0.7, 2], colors: [0xff7a2a, 0xffb23a] },
  // ---- Anglers' Hollow
  { type: 'tubeWorm', layer: 'lower', place: 'hollow', density: 5, h: [-250, CEIL - 6], slope: 0.7, scale: [1, 3.4], colors: [0xc070ff, 0xff5ad0, 0x7a8aff] },
  { type: 'shroomTall', layer: 'lower', place: 'hollow', density: 1.4, h: [-250, CEIL - 6], slope: 0.6, scale: [2.5, 6.5], colors: [0xb060ff, 0xff60c0] },
  { type: 'stalagmite', layer: 'lower', place: 'hollow', density: 1.4, h: [-250, CEIL - 6], scale: [2, 7], colors: [0x3a2a6a, 0x4a3080], sink: 0.2 },
  // ---- Stormglass Quarry
  { type: 'crystal', layer: 'lower', place: 'quarry', density: 3.2, h: [-250, CEIL - 6], scale: [0.9, 5], colors: [0x9fe8ff, 0xffffff, 0xb0a0ff] },
  // ---- the Drowned Fleet
  { type: 'log', layer: 'lower', place: 'fleet', density: 1.6, h: [-250, CEIL - 6], slope: 0.5, scale: [1, 2.4], colors: [0x8a7a80, 0x6a6070] },
  // ================= island roots: hanging lights =================
  { type: 'hangVine', layer: 'root', density: 7, h: [-250, CEIL - 3], scale: [2, 7], colors: GLOW, cluster: [12, -0.1, 30] },
  { type: 'crystalDown', layer: 'root', density: 0.5, h: [-250, CEIL - 6], scale: [1, 4], colors: [0x5ff0ff, 0x9f8aff] },
];

/** The cel look's plants (veg.ts) in place of the faceted ones: same names, same footprints, same colliders. */
function celTypes(many: <T>(n: number, f: (i: number) => T) => T[]): Record<string, TypeDef> {
  return {
    palm: { geos: many(4, (i) => VG.palm(11 + i, 6.5 + i * 0.9, 0.5 + i * 0.35)), mat: 'leaf', cast: true, cull: 420, collide: [0.3, 6] },
    tree0: { geos: many(3, (i) => VG.tree(21 + i, 0)), mat: 'leaf', cast: true, cull: 420, collide: [0.35, 5] },
    tree1: { geos: many(3, (i) => VG.tree(31 + i, 1)), mat: 'leaf', cast: true, cull: 420, collide: [0.55, 8] },
    tree2: { geos: many(2, (i) => VG.tree(41 + i, 2)), mat: 'leaf', cast: true, cull: 420, collide: [0.3, 5] },
    banana: { geos: many(2, (i) => F.bananaPlant(61 + i)), mat: 'leaf', cast: true, cull: 200 },
    bush: { geos: many(2, (i) => VG.bush(71 + i)), mat: 'leafLow', cast: true, cull: 220 },
    // each variant flowers in its own colour, baked in: the rule's tint would dye the leaves
    bushFlower: { geos: many(3, (i) => VG.bush(81 + i, i)), mat: 'leafLow', cast: true, cull: 220 },
    fern: { geos: many(2, (i) => VG.fern(91 + i)), mat: 'blade', cast: false, cull: 110 },
    fernBig: { geos: many(2, (i) => VG.fern(95 + i, true)), mat: 'blade', cast: false, cull: 160 },
    // a low wide rosette, a tuft, a tall thin tuft
    grass: { geos: [VG.grassTuft(101, 10, 0.36, 0.7), VG.grassTuft(102, 9, 0.5, 0.42), VG.grassTuft(103, 8, 0.66, 0.3)], mat: 'blade', cast: false, cull: 75 },
    flower: { geos: many(2, (i) => VG.flower(111 + i)), mat: 'blade', cast: false, cull: 75 },
  };
}

function buildTypes(): Record<string, TypeDef> {
  const many = <T>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i));
  const down = (g: THREE.BufferGeometry) => { g.rotateX(Math.PI); return g; };
  const types: Record<string, TypeDef> = {
    palm: { geos: many(4, (i) => F.palm(11 + i, 6.5 + i * 0.9, 0.5 + i * 0.35)), mat: 'sway', cast: true, cull: 420, collide: [0.3, 6] },
    tree0: { geos: many(3, (i) => F.tree(21 + i, 0)), mat: 'sway', cast: true, cull: 420, collide: [0.35, 5] },
    tree1: { geos: many(3, (i) => F.tree(31 + i, 1)), mat: 'sway', cast: true, cull: 420, collide: [0.55, 8] },
    tree2: { geos: many(2, (i) => F.tree(41 + i, 2)), mat: 'sway', cast: true, cull: 420, collide: [0.3, 5] },
    deadTree: { geos: many(2, (i) => F.deadTree(51 + i)), mat: 'solid', cast: true, cull: 380, collide: [0.25, 4] },
    banana: { geos: many(2, (i) => F.bananaPlant(61 + i)), mat: 'sway', cast: true, cull: 200 },
    bush: { geos: many(2, (i) => F.bush(71 + i)), mat: 'sway', cast: true, cull: 220 },
    bushFlower: { geos: many(2, (i) => F.bush(81 + i, true)), mat: 'sway', cast: true, cull: 220 },
    fern: { geos: many(2, (i) => F.fern(91 + i)), mat: 'swayGrass', cast: false, cull: 110 },
    fernBig: { geos: many(2, (i) => F.fern(95 + i, true)), mat: 'swayGrass', cast: false, cull: 160 },
    grass: { geos: many(3, (i) => F.grassTuft(101 + i, 6 + i, 0.5 + i * 0.08)), mat: 'swayGrass', cast: false, cull: 75 },
    flower: { geos: many(2, (i) => F.flower(111 + i)), mat: 'swayGrass', cast: false, cull: 75 },
    rock: { geos: many(4, (i) => F.rock(121 + i, i * 0.2)), mat: 'solid', cast: true, cull: 380, collide: [0.85, 1.2] },
    log: { geos: many(2, (i) => F.driftLog(131 + i)), mat: 'solid', cast: true, cull: 160 },
    shell: { geos: many(2, (i) => F.shell(141 + i)), mat: 'solid', cast: false, cull: 60 },
    starfish: { geos: [F.starfish(151)], mat: 'solid', cast: false, cull: 60 },
    coralBranch: { geos: many(3, (i) => F.coralBranch(161 + i)), mat: 'solid', cast: false, cull: 110 },
    coralBrain: { geos: many(2, (i) => F.coralBrain(171 + i)), mat: 'solid', cast: false, cull: 110 },
    coralFan: { geos: many(2, (i) => F.coralFan(181 + i)), mat: 'swaySea', cast: false, cull: 110 },
    coralTube: { geos: many(2, (i) => F.coralTube(191 + i)), mat: 'solid', cast: false, cull: 110 },
    coralTable: { geos: many(2, (i) => F.coralTable(201 + i)), mat: 'solid', cast: false, cull: 110 },
    anemone: { geos: many(2, (i) => F.anemone(211 + i)), mat: 'swaySea', cast: false, cull: 90 },
    kelp: { geos: many(3, (i) => F.kelp(221 + i)), mat: 'swaySea', cast: false, cull: 130 },
    seagrass: { geos: many(2, (i) => F.seagrass(231 + i)), mat: 'swaySea', cast: false, cull: 70 },
    clam: { geos: [F.clam(241)], mat: 'solid', cast: false, cull: 120 },
    glowShroom: { geos: many(3, (i) => F.glowShroom(251 + i)), mat: 'solid', cast: false, cull: 170 },
    shroomTall: { geos: many(2, (i) => F.glowShroom(261 + i, true)), mat: 'solid', cast: true, cull: 320, collide: [0.12, 1] },
    crystal: { geos: many(3, (i) => F.crystal(271 + i)), mat: 'solid', cast: false, cull: 260 },
    crystalDown: { geos: many(2, (i) => down(F.crystal(281 + i))), mat: 'solid', cast: false, cull: 260 },
    lanternFlower: { geos: many(2, (i) => F.lanternFlower(291 + i)), mat: 'swayGrass', cast: false, cull: 170 },
    kelpTree: { geos: many(3, (i) => F.kelpTree(301 + i)), mat: 'sway', cast: true, cull: 400, collide: [0.03, 1] },
    stalagmite: { geos: many(3, (i) => F.stalagmite(311 + i)), mat: 'solid', cast: true, cull: 380, collide: [0.2, 1] },
    ribBone: { geos: many(2, (i) => F.ribBone(321 + i)), mat: 'solid', cast: true, cull: 380 },
    hangVine: { geos: many(3, (i) => F.hangVine(331 + i)), mat: 'swayGrass', cast: false, cull: 240 },
    tubeWorm: { geos: many(2, (i) => F.tubeWorm(341 + i)), mat: 'swaySea', cast: false, cull: 170 },
    glowGrass: { geos: many(3, (i) => F.glowGrass(351 + i)), mat: 'swayGrass', cast: false, cull: 85 },
  };
  return LOOK_NEW ? Object.assign(types, celTypes(many)) : types;
}

export interface ScatterCollider { x: number; y: number; z: number; r: number; h: number }

interface Batch { mesh: THREE.InstancedMesh | null; cx: number; cy: number; cz: number; cull: number; visible: boolean }

interface DeepChunk {
  batch: Batch;
  sphere: THREE.Sphere;
  instances: THREE.Sphere[];
  matrices: THREE.InstancedBufferAttribute;
  colors: THREE.InstancedBufferAttribute;
}

/** Positions used by the toon vertex shader, including wind and flattening near the lens. */
function scatterBounds(geometry: THREE.BufferGeometry, sway: number, wind = 0): THREE.Sphere {
  if (!sway && !wind) return geometry.boundingSphere!;
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!.clone();
  const height = Math.max(0, box.max.y);
  // the look's wind (look.ts windGlsl) goes with world height squared: allow an instance three times the model's size
  const reach = height * sway + height * height * wind * 3 * 1.2;
  box.expandByVector(new THREE.Vector3(reach, 0, wind ? reach : height * sway * 0.6));
  if (sway >= 0.1 || wind >= 0.1) {
    box.min.y = Math.min(box.min.y, 0);
    box.max.y = Math.max(box.max.y, 0);
  }
  return box.getBoundingSphere(new THREE.Sphere());
}

/** Non-casters of one variant share a draw. Retain the original chunk distance and
 * frustum gates, then compact surviving instances into the GPU buffers in source order. */
function batchDeepDetail(mesh: THREE.InstancedMesh, chunks: DeepChunk[]): void {
  const capacity = chunks.reduce((n, chunk) => n + chunk.instances.length, 0);
  // The first chunk owns the draw. All chunks keep their immutable source attributes.
  const matrices = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 16), 16);
  const colors = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
  mesh.instanceMatrix = matrices.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = colors.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.boundingBox = null;
  mesh.boundingSphere = new THREE.Sphere();
  for (const chunk of chunks) mesh.boundingSphere.union(chunk.sphere);

  const sourceAt = new Int32Array(capacity).fill(-1);
  mesh.intersectsFrustum = frustum => {
    let count = 0, base = 0, start = capacity, end = 0;
    for (const chunk of chunks) {
      const instances = chunk.instances;
      if (chunk.batch.visible && frustum.intersectsSphere(chunk.sphere)) {
        for (let i = 0; i < instances.length; i++) {
          if (!frustum.intersectsSphere(instances[i])) continue;
          if (sourceAt[count] !== base + i) {
            matrices.copyAt(count, chunk.matrices, i);
            colors.copyAt(count, chunk.colors, i);
            sourceAt[count] = base + i;
            start = Math.min(start, count);
            end = count + 1;
          }
          count++;
        }
      }
      base += instances.length;
    }
    if (end > start) {
      matrices.addUpdateRange(start * 16, (end - start) * 16);
      colors.addUpdateRange(start * 3, (end - start) * 3);
      matrices.needsUpdate = true;
      colors.needsUpdate = true;
    }
    mesh.count = count;
    return count > 0;
  };
}

/** §2.8: a plant of the Deep that glows is a lamp: [pool radius, height of the light over its foot] per unit of scale.
 *  The pools are small (a disc about 2 m across a mushroom) so the ground between them stays the sea's blue. */
const GLOW_POOL: Record<string, [number, number]> = {
  glowShroom: [2.7, 0.5], lanternFlower: [2.5, 0.8], crystal: [3.0, 0.6], shroomTall: [5.5, 0.75], tubeWorm: [2.0, 0.5],
};

export class Scatter {
  /** every glowing plant of the lower world, for the lamp map (gfx.ts bakes them with the sites' lamps) */
  readonly lights: LightPoint[] = [];
  readonly upper = new THREE.Group();
  readonly lower = new THREE.Group();
  readonly roots = new THREE.Group();
  readonly colliders: ScatterCollider[] = [];
  private batches: Batch[] = [];
  count = 0;

  constructor(T: Terrain, keepOut: { x: number; z: number; r: number; layer: 'upper' | 'lower' }[] = []) {
    const types = buildTypes();
    // trunks and boughs wear the painted bark tile (render/tiles.ts), read from their own colour
    for (const td of Object.values(types)) if (td.mat === 'leaf' || td.mat === 'sway' || td.mat === 'solid') td.geos.forEach(tagPlantTiles);
    const sway = { solid: 0, sway: 0.012, swayGrass: 0.16, swaySea: 0.11, leaf: 0, leafLow: 0, blade: 0 };
    // §6.4: each plant size its own amount, metres per metre of height squared: a palm's head moves a hand's width, a tuft's tip a finger's
    const wind = { solid: 0, sway: 0, swayGrass: 0, swaySea: 0, leaf: 0.002, leafLow: 0.03, blade: 0.16 };
    const mats: Record<MatKey, THREE.Material> = {
      solid: toonMaterial({ rim: 0.45, screenDoor: true, tiles: 'site' }), // trunks and rocks dissolve before the lens (render/screenDoor.ts)
      sway: toonMaterial({ rim: 0.5, sway: sway.sway, side: THREE.DoubleSide, screenDoor: true, tiles: 'site' }), // tree trunks and crowns too
      swayGrass: toonMaterial({ rim: 0.3, sway: sway.swayGrass, side: THREE.DoubleSide, screenDoor: true }), // grass and ground plants open toward the hero and the foes too (playtest 2, #1)
      swaySea: toonMaterial({ rim: 0.4, sway: sway.swaySea, side: THREE.DoubleSide }),
      // the cel look's plants (§6.4, §6.5): light wraps round leaves, the step breaks into dabs, wind by height squared
      leaf: toonMaterial({ rim: 0.3, wind: wind.leaf, leaf: true, wrap: -0.25, side: THREE.DoubleSide, screenDoor: true, tiles: 'site' }),
      leafLow: toonMaterial({ rim: 0.3, wind: wind.leafLow, duck: true, leaf: true, wrap: -0.25, side: THREE.DoubleSide, screenDoor: true }),
      blade: toonMaterial({ rim: 0.2, wind: wind.blade, tread: true, duck: true, leaf: true, wrap: -0.6, side: THREE.DoubleSide, screenDoor: true }),
    };
    const CH = 70; // chunk size (m)
    const nCh = Math.ceil((HALF * 2 + 40) / CH);
    const lists = new Map<string, { m: THREE.Matrix4[]; c: THREE.Color[]; type: string; variant: number; layer: LayerKey; cx: number; cz: number }>();
    const clear = [...PADS.map((p) => ({ x: p.x, z: p.z, r: p.r + 1.5, layer: p.layer })), ...trailClear(), ...keepOut];
    const places = PLACES as readonly { id: string; x: number; z: number; r: number; layer: string }[];
    const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3(), eul = new THREE.Euler();
    const col = new THREE.Color();

    RULES.forEach((rule, ri) => {
      const td = types[rule.type];
      if (!td) throw new Error(`scatter: unknown type ${rule.type}`);
      const isleSet = rule.isles ? new Set(rule.isles.map(idx)) : null;
      const place = rule.place ? places.find((p) => p.id === rule.place)! : null;
      const notPlaces = rule.notPlace ? rule.notPlace.map((id) => places.find((p) => p.id === id)!) : [];
      const grid = rule.layer === 'upper' ? T.upper : rule.layer === 'lower' ? T.lower : T.root;
      void grid;
      const big = !!td.collide;
      for (let cj = 0; cj < nCh; cj++) for (let ci = 0; ci < nCh; ci++) {
        const x0 = -HALF - 20 + ci * CH, z0 = -HALF - 20 + cj * CH;
        if (place && (x0 > place.x + place.r * 1.2 || x0 + CH < place.x - place.r * 1.2 || z0 > place.z + place.r * 1.2 || z0 + CH < place.z - place.r * 1.2)) continue;
        const r = rng(ri * 7919 + ci * 131 + cj * 17 + 5);
        const n = Math.round((rule.density * CH * CH) / 100);
        for (let k = 0; k < n; k++) {
          const x = x0 + r() * CH, z = z0 + r() * CH;
          const rs = r(), rr = r(), rc = r(), rv = r(), ry = r();
          if (Math.abs(x) > HALF + 14 || Math.abs(z) > HALF + 14) continue;
          let y: number;
          if (rule.layer === 'upper') {
            y = T.upperAt(x, z);
            if (y === -Infinity) continue;
            if (isleSet && !isleSet.has(T.isleAt(x, z))) continue;
          } else if (rule.layer === 'lower') {
            y = T.lowerAt(x, z);
            const ex = (x - TRENCH.x) / (TRENCH.rx + 8), ez = (z - TRENCH.z) / (TRENCH.rz + 8);
            const inMassif = ex * ex + ez * ez < 1;
            if (!!rule.trench !== inMassif) continue;
          } else {
            if (T.upperAt(x, z) === -Infinity) continue;
            y = T.rootAt(x, z);
          }
          if (y < rule.h[0] || y > rule.h[1]) continue;
          if (rule.slope !== undefined && rule.layer !== 'root') {
            const e = 1.2;
            const g = rule.layer === 'upper'
              ? Math.hypot(T.upperRawAt(x + e, z) - T.upperRawAt(x - e, z), T.upperRawAt(x, z + e) - T.upperRawAt(x, z - e)) / (2 * e)
              : Math.hypot(T.lowerAt(x + e, z) - T.lowerAt(x - e, z), T.lowerAt(x, z + e) - T.lowerAt(x, z - e)) / (2 * e);
            if (g > rule.slope) continue;
          }
          if (rule.cluster && fbm(x / rule.cluster[0], z / rule.cluster[0], 2, rule.cluster[2]) < rule.cluster[1]) continue;
          if (rule.patch && hash2(Math.floor(x * 9), Math.floor(z * 9), ri + 77) > 0.38 + 0.62 * smoothstep(-0.22, 0.25, fbm(x / rule.patch[0], z / rule.patch[0], 2, rule.patch[1]))) continue;
          if (place) {
            const w = 1 - smoothstep(place.r * 0.75, place.r * 1.12, Math.hypot(x - place.x, z - place.z));
            if (hash2(Math.floor(x * 7), Math.floor(z * 7), ri) > w) continue;
          }
          let skip = false;
          for (const np of notPlaces) if (Math.hypot(x - np.x, z - np.z) < np.r * 0.9) { skip = true; break; }
          if (skip) continue;
          if (rule.layer !== 'root') {
            const lay = rule.layer;
            for (const c of clear) if (c.layer === lay && Math.hypot(x - c.x, z - c.z) < c.r + (big ? 1.2 : 0)) { skip = true; break; }
            if (skip) continue;
          }
          const s = rule.scale[0] + (rule.scale[1] - rule.scale[0]) * rs * rs;
          const sy = rule.yScale ? rule.yScale[0] + (rule.yScale[1] - rule.yScale[0]) * ry : 1;
          const variant = Math.floor(rv * td.geos.length) % td.geos.length;
          pos.set(x, y - (rule.sink ?? 0.04) * s, z);
          eul.set(big || rule.layer === 'root' ? 0 : (r() - 0.5) * 0.16, rr * Math.PI * 2, big || rule.layer === 'root' ? 0 : (r() - 0.5) * 0.16);
          quat.setFromEuler(eul);
          // the look's grass is a low carpet: big tufts spread wider, not taller, so a crab is never lost in it
          scl.set(s, LOOK_NEW && rule.type === 'grass' ? Math.pow(s, 0.7) : s * sy, s);
          const key = `${rule.type}|${variant}|${rule.layer}|${ci}|${cj}`;
          let L = lists.get(key);
          if (!L) lists.set(key, (L = { m: [], c: [], type: rule.type, variant, layer: rule.layer, cx: x0 + CH / 2, cz: z0 + CH / 2 }));
          L.m.push(new THREE.Matrix4().compose(pos, quat, scl));
          if (rule.colors && !(LOOK_NEW && rule.type === 'bushFlower')) col.set(rule.colors[Math.floor(rc * rule.colors.length) % rule.colors.length]); else col.set(0xffffff);
          const j = 0.9 + 0.2 * r();
          L.c.push(new THREE.Color(col.r * j, col.g * j, col.b * j));
          const gp = LOOK_NEW && rule.layer === 'lower' ? GLOW_POOL[rule.type] : undefined;
          if (gp) this.lights.push({ x, y: y + Math.min(gp[1] * s, 4), z, color: col.getHex(), r: gp[0] * (0.75 + 0.25 * Math.min(s, 3)), flicker: false });
          if (td.collide && s * td.collide[0] > 0.18) this.colliders.push({ x, y, z, r: td.collide[0] * s, h: td.collide[1] * s * sy });
        }
      }
    });

    const cullDeep = typeof location === 'undefined' || new URLSearchParams(location.search).get('nocull') !== 'scatter';
    const localBounds = new Map<THREE.BufferGeometry, THREE.Sphere>();
    type DetailBatch = { mesh: THREE.InstancedMesh; chunks: DeepChunk[] };
    const detail = { lower: new Map<THREE.BufferGeometry, DetailBatch>(), root: new Map<THREE.BufferGeometry, DetailBatch>() };
    const matrix = new THREE.Matrix4();
    for (const L of lists.values()) {
      const td = types[L.type];
      const im = new THREE.InstancedMesh(td.geos[L.variant], mats[td.mat], L.m.length);
      let ymin = 1e9, ymax = -1e9;
      const p = new THREE.Vector3();
      for (let i = 0; i < L.m.length; i++) {
        im.setMatrixAt(i, L.m[i]);
        im.setColorAt(i, L.c[i]);
        p.setFromMatrixPosition(L.m[i]);
        ymin = Math.min(ymin, p.y); ymax = Math.max(ymax, p.y);
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = td.cast;
      im.receiveShadow = true;
      im.matrixAutoUpdate = false;
      im.computeBoundingSphere();
      im.computeBoundingBox();
      const group = L.layer === 'upper' ? this.upper : L.layer === 'lower' ? this.lower : this.roots;
      const batch: Batch = { mesh: im, cx: L.cx, cy: (ymin + ymax) / 2, cz: L.cz, cull: td.cull + 50, visible: true };
      this.batches.push(batch);
      this.count += L.m.length;
      if (cullDeep && L.layer !== 'upper') {
        let local = localBounds.get(im.geometry);
        if (!local) {
          local = scatterBounds(im.geometry, sway[td.mat], wind[td.mat]);
          localBounds.set(im.geometry, local);
        }
        const instances: THREE.Sphere[] = [];
        for (let i = 0; i < im.count; i++) {
          im.getMatrixAt(i, matrix);
          instances.push(local.clone().applyMatrix4(matrix));
        }
        if (td.cast) {
          // Each pass supplies its own frustum, so an off-camera caster can still cast.
          im.intersectsFrustum = frustum => {
            if (!frustum.intersectsObject(im)) return false;
            for (const sphere of instances) if (frustum.intersectsSphere(sphere)) return true;
            return false;
          };
          group.add(im);
        } else {
          const byGeometry = detail[L.layer];
          let draw = byGeometry.get(im.geometry);
          if (!draw) {
            draw = { mesh: im, chunks: [] };
            byGeometry.set(im.geometry, draw);
            group.add(im);
          }
          batch.mesh = null;
          draw.chunks.push({ batch, sphere: im.boundingSphere!, instances, matrices: im.instanceMatrix, colors: im.instanceColor! });
        }
      } else {
        group.add(im);
      }
    }
    for (const byGeometry of Object.values(detail)) {
      for (const draw of byGeometry.values()) batchDeepDetail(draw.mesh, draw.chunks);
    }
  }

  /** Distance-cull the detail batches. */
  update(cam: THREE.Vector3): void {
    for (const b of this.batches) {
      const dx = b.cx - cam.x, dy = b.cy - cam.y, dz = b.cz - cam.z;
      b.visible = dx * dx + dy * dy * 0.5 + dz * dz < b.cull * b.cull;
      if (b.mesh) b.mesh.visible = b.visible;
    }
  }
}

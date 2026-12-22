// Snapping authored (x, z) spots onto the terrain, and the rules that validate them.
// The engine snaps; tests call `spotProblem` for every authored spot.

import { Vector3 } from 'three';
import type { World } from '../api';
import { CEIL, HALF, MAELSTROM, PADS, pin, type Pad } from '../../world/layout';
import type { At, SpotKind } from './types';

/** hint heights for World.groundAt */
export const UPPER_HINT = 400;
export const DEEP_HINT = -100;

/** A table row written in chart coordinates, standing with its island (world/layout.ts `pin`). */
export const placed = <D extends { at: At }>(d: D): D => ({ ...d, at: pin(d.at) });

export function hintFor(kind: SpotKind): number {
  return kind === 'deep' ? DEEP_HINT : UPPER_HINT;
}

/** Ground height for a spot. Race rings ('sea' handled by callers) sit on the water. */
export function snapY(world: World, at: At): number {
  return world.groundAt(at[0], at[1], hintFor(at[2]));
}

export function snap(world: World, at: At, out = new Vector3()): Vector3 {
  return out.set(at[0], snapY(world, at), at[1]);
}

function layerHeight(world: World, kind: SpotKind, x: number, z: number): number {
  const T = world.terrain;
  return kind === 'deep' || kind === 'massif' ? T.lowerAt(x, z) : T.upperAt(x, z);
}

/** Gradient magnitude of the spot's own heightfield (rise over run). */
export function slopeOf(world: World, kind: SpotKind, x: number, z: number): number {
  const hx = layerHeight(world, kind, x + 1, z) - layerHeight(world, kind, x - 1, z);
  const hz = layerHeight(world, kind, x, z + 1) - layerHeight(world, kind, x, z - 1);
  return Math.hypot(hx, hz) / 2;
}

export const MAX_SLOPE = { land: 0.6, tidal: 0.6, shelf: 0.85, massif: 0.85, deep: 0.6 } as const;

/** Why an authored spot is bad, or null when it is fine. */
export function spotProblem(world: World, at: At): string | null {
  const [x, z, kind] = at;
  if (Math.abs(x) > HALF - 4 || Math.abs(z) > HALF - 4) return 'outside the cube';
  const T = world.terrain;
  const up = T.upperAt(x, z);
  const y = snapY(world, at);
  if (kind === 'land' || kind === 'tidal' || kind === 'shelf') {
    if (!(up > -Infinity)) return 'no rock here';
    if (Math.abs(y - up) > 0.01) return `snapped to ${y.toFixed(1)}, not the upper layer`;
    if (kind === 'land' && y < 1.5) return `land spot too low (${y.toFixed(1)})`;
    if (kind === 'tidal' && (y < -3.2 || y > -1)) return `tidal spot at ${y.toFixed(1)}, want -3.2..-1`;
    if (kind === 'shelf' && (y > -3 || y < -60)) return `shelf spot at ${y.toFixed(1)}, want -60..-3`;
  } else if (kind === 'massif') {
    if (up > -Infinity) return 'massif spot under an island';
    if (!world.sea.inWater(x, y + 0.5, z)) return 'massif spot not under water';
  } else {
    if (y > CEIL - 4) return `deep spot at ${y.toFixed(1)}, above the floor of the sea`;
    if (world.sea.inWater(x, y + 1, z)) return 'deep spot is under water';
    if (world.layerAt(x, y + 1, z) !== 'deep') return 'deep spot not on the deep layer';
  }
  const s = slopeOf(world, kind, x, z);
  if (s > MAX_SLOPE[kind]) return `too steep (${s.toFixed(2)})`;
  return null;
}

/** Open water a boat can sail through (race rings): no rock within 7 m above -3. */
export function waterProblem(world: World, x: number, z: number): string | null {
  if (Math.abs(x) > HALF - 10 || Math.abs(z) > HALF - 10) return 'outside the cube';
  if (Math.hypot(x - MAELSTROM.x, z - MAELSTROM.z) < MAELSTROM.rOuter + 12) return 'inside the Maelstrom';
  for (let a = 0; a < 9; a++) {
    const r = a === 8 ? 0 : 7;
    const u = world.terrain.upperAt(x + r * Math.cos(a), z + r * Math.sin(a));
    if (u > -3) return 'too shallow';
  }
  return null;
}

/** The pad a spot stands on or beside (within its blend ring plus a little), if any. */
export function padNear(at: At, margin = 4): Pad | null {
  const layer = at[2] === 'deep' ? 'lower' : 'upper';
  for (const p of PADS) {
    if (p.layer !== layer) continue;
    if (Math.hypot(at[0] - p.x, at[1] - p.z) <= p.r + p.blend + margin) return p;
  }
  return null;
}

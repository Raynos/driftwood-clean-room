// The nearest safe floor to a spot in a world that has changed (docs/SAVES.md): where a save from the world before
// a rebuild puts the hero, instead of all the way back at the quest's respawn.
//
// Safe means more than open ground: dry at the highest tide, and leading somewhere. A ledge, a roof or a pit the new
// land left behind is open ground too, so a spot counts only when a walk from it covers WALK open cells.
import { Vector3 } from 'three';
import type { GameWorld } from '../world/world';
import { CEIL, EXTENT, TIDE_HIGH } from '../world/layout';
import type { Physics } from './physics';
import type { PlayerController } from './player';

export const SAFE_FLOOR = {
  /** how far to look, and how far apart the rings are (m) */
  reach: 60, ring: 1.5,
  /** the walk that proves a floor: this many cells of this size, each no more than `step` above or below the last */
  walk: 90, cell: 1, step: 0.7,
  /** metres over high water */
  dry: 0.3,
  /** floors tried before giving up: a bound on the work, for a spot ringed by ledges */
  tries: 40,
} as const;

/** the floor at (x, z) nearest in height to `y`: the one at the feet, else what the land is now */
function floorNear(physics: Physics, world: GameWorld, x: number, y: number, z: number): number | null {
  const deep = y < CEIL, at = physics.groundAt(x, z, y + 1.5);
  if (at !== null && at > y - 4) return at;
  // the land rose over the spot, or fell away from under it
  const land = deep ? world.terrain.lowerAt(x, z) : world.terrain.upperAt(x, z);
  return Number.isFinite(land) && (land < CEIL) === deep ? physics.groundAt(x, z, land + 1) : null;
}

export function findSafeFloor(player: PlayerController, physics: Physics, world: GameWorld, x: number, y: number, z: number): Vector3 | null {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
  const S = SAFE_FLOOR, lim = EXTENT - 6, deep = y < CEIL;
  const good = (px: number, pz: number, g: number): boolean =>
    Math.abs(px) < lim && Math.abs(pz) < lim && (deep ? g < CEIL : g > TIDE_HIGH + S.dry) && player.isOpenAt(px, pz, g);
  // floors already walked and found too small: their cells are never walked again
  const spent = new Set<string>();
  const key = (px: number, pz: number, g: number) => `${Math.round(px / S.cell)},${Math.round(pz / S.cell)},${Math.round(g / 3)}`;
  const leads = (x0: number, z0: number, g0: number): boolean => {
    const queue: [number, number, number][] = [[x0, z0, g0]], seen = new Set([key(x0, z0, g0)]);
    for (let i = 0; i < queue.length; i++) {
      if (queue.length >= S.walk) return true;
      const [px, pz, g] = queue[i];
      for (const [dx, dz] of [[S.cell, 0], [-S.cell, 0], [0, S.cell], [0, -S.cell]]) {
        const nx = px + dx, nz = pz + dz, n = physics.groundAt(nx, nz, g + S.step);
        if (n === null || Math.abs(n - g) > S.step) continue;
        const k = key(nx, nz, n);
        if (seen.has(k) || !good(nx, nz, n)) continue;
        seen.add(k); queue.push([nx, nz, n]);
      }
    }
    for (const k of seen) spent.add(k);
    return false;
  };
  let tries = 0;
  for (let r = 0; r <= S.reach; r += S.ring) {
    const n = r === 0 ? 1 : Math.max(8, Math.round((2 * Math.PI * r) / S.ring));
    const ring: [number, number, number][] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI, px = x + r * Math.sin(a), pz = z + r * Math.cos(a);
      const g = floorNear(physics, world, px, y, pz);
      if (g !== null && !spent.has(key(px, pz, g)) && good(px, pz, g)) ring.push([px, pz, g]);
    }
    // on one ring, the floor nearest the old height first
    ring.sort((p, q) => Math.abs(p[2] - y) - Math.abs(q[2] - y));
    for (const [px, pz, g] of ring) {
      if (spent.has(key(px, pz, g))) continue;
      if (leads(px, pz, g)) return new Vector3(px, g + 0.05, pz);
      if (++tries >= S.tries) return null;
    }
  }
  return null;
}

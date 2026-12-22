// Where a villager's feet can go: the walk from one point to another, half a metre at a time, over the real
// ground and solids. Used by life.ts for the folk's rounds, their shelters and their steps back from a fight.
import type { GameWorld } from '../../world/world';
import type { WalkMap } from '../../world/walkmap';
import type { V2 } from './rounds';

/** the ground under a walker: looked for from the knee of someone standing at y, so an awning is not a step up */
export function groundBy(W: GameWorld, x: number, z: number, y: number): number {
  const g = W.groundAt(x, z, y + 0.7);
  return Number.isFinite(g) ? g : -Infinity;
}

/**
 * A way a villager cannot walk, from ground at about `y`: a drop, a step too high, water, or something solid
 * at chest height. A post beside a stall touches it, so the first half metre is not held against them.
 */
export function wayBlocked(W: GameWorld, a: V2, b: V2, near: number): boolean {
  let y = groundBy(W, a[0], a[1], near);
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(len / 0.5));
  for (let i = 1; i <= n; i++) {
    const x = a[0] + ((b[0] - a[0]) * i) / n, z = a[1] + ((b[1] - a[1]) * i) / n, gy = groundBy(W, x, z, y);
    if (!Number.isFinite(gy) || Math.abs(gy - y) > 0.42 || (gy > -50 && gy < W.sea.surfaceAt(x, z) - 0.3)) return true;
    if ((len * i) / n > 0.6 && W.solids?.overlapSphere?.(x, gy + 1.05, z, 0.22)) return true;
    y = gy;
  }
  return false;
}

/** The walk from a (on ground at about `y`) to b by the walk map, round what stands in the way: its turns, and b. Null: no such walk. */
export function wayRound(M: WalkMap, a: V2, b: V2, y: number): V2[] | null {
  const to = M.ground({ x: b[0], y, z: b[1] });
  const r = to && M.path({ x: a[0], y, z: a[1] }, { x: b[0], y: to.y, z: b[1] }, 120);
  // (to the very spot, though the map stops a stride short of a post beside a stall)
  return r && [...r.pts.slice(1, -1).map((p): V2 => [p.x, p.z]), b];
}

// The standing water round the Throne of Tides, as a body meets it: a wall from outside, and never a cage from
// inside. Whoever is in it before it opens (fell through the sea's floor over it, swam in from the top, loaded a save
// or pressed Unstuck there) is carried out through it by the water itself.
//
// Headless. render/deep/throneRing.ts draws the ring and says when it stands (`solid`); game.ts steps this before
// player.step, so the push is part of the body's own move.
import { CEIL } from '../world/layout';
import { RING_FLOOR as Y0, RING_R as R } from '../render/deep/throneState';
import { G_WATER, type ColliderHandle, type Physics } from './physics';
import type { PlayerController } from './player';

export const THRONE_WALL = {
  /** how fast the water carries a body out of it (m/s) */
  out: 9,
  /** clear of the wall by this much (m) before it closes behind them */
  clear: 1.1,
  /** the water over it turns a swimmer away from this high above the sea's floor (m) */
  above: 9,
  /** the ring of ground no way may lead over while it stands (m from its middle) */
  shut: [R - 0.7, R + 0.7],
} as const;

/** The ring's radius `m` metres over the floor: a pipe that opens into the sky like a trumpet (the shader's own shape). */
export const ringAt = (m: number): number => R * (1 + 0.9 * Math.min(1, Math.max(0, (m - 92) / 40)) ** 2.4);

/** Is a body at (x, y, z) in the ring, or in the water that feeds it? `more`: or this near it. */
export function inRing(x: number, y: number, z: number, more = 0): boolean {
  return y > Y0 - 3 && y < CEIL + THRONE_WALL.above && Math.hypot(x, z) < ringAt(y - Y0) + more;
}

export class ThroneWall {
  private walls: ColliderHandle[] = [];
  /** a body is being carried out just now */
  carrying = false;

  constructor(private readonly physics: Physics, private readonly player: PlayerController) {}

  /** the wall stops a body now */
  get up(): boolean { return this.walls.length > 0; }

  /** One fixed step, before the player's. `stands`: the ring is on the floor, all the way round. */
  step(stands: boolean): void {
    const P = this.player, p = P.pos, free = P.mode === 'ground' || P.mode === 'air' || P.mode === 'swim';
    // (a body leaning on the wall from outside stands 0.65 m off its middle: that is no reason to let it in)
    const inside = stands && inRing(p.x, p.y, p.z, this.up ? 0 : THRONE_WALL.clear);
    this.carrying = inside && free;
    // it never closes on somebody inside it, and lets them out if it already has
    if (stands && !inside) this.raise(); else this.drop();
    if (!this.carrying) return;
    const r = Math.hypot(p.x, p.z), s = r > 0.05 ? 1 / r : 0, x = s ? p.x * s : Math.sin(P.yaw), z = s ? p.z * s : Math.cos(P.yaw);
    // no slower out than the water runs, whatever the stick says
    const v = P.vel.x * x + P.vel.z * z;
    if (v < THRONE_WALL.out) P.push(x * (THRONE_WALL.out - v), 0, z * (THRONE_WALL.out - v));
  }

  private raise(): void {
    if (this.walls.length) return;
    const N = 24, hw = Math.tan(Math.PI / N) * (R + 0.3) + 0.05, h = (CEIL - Y0) / 2;
    for (let i = 0; i < N; i++) { const a = ((i + 0.5) / N) * Math.PI * 2; this.walls.push(this.physics.addBox(Math.sin(a) * R, Y0 + h, Math.cos(a) * R, hw, h + 1, 0.3, a, G_WATER)); }
  }

  private drop(): void {
    for (const h of this.walls) this.physics.remove(h);
    this.walls.length = 0;
  }
}

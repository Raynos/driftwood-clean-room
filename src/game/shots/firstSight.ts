// Where the first sight of the Dry Deep is taken from. The scene (story.ts, ANOTHER_SKY) looks ninety metres out over
// a wide floor. A player may come down anywhere: on a wide floor it plays where they landed; shut in by rock, hulls or
// the Throne's water it opens on the nearest place that has the view, under its first cut.
import { FIRST_SIGHT } from '../../sim/quests/content/world';
import { RING_R } from '../../render/deep/throneState';
import type { GameWorld } from '../../world/world';

export interface Sight { x: number; y: number; z: number; yaw: number; moved: boolean }

/** the lens's two ends, from the scene's origin: right, up, forward (ANOTHER_SKY's second shot) */
export const SIGHT_LENS = [[2.4, 2.4, -6], [5, 15, -17]] as const;
const FAR = 110, WIDE = 75, NEAR = 8, SHUT = 0.12;

/** How far the scene would see from here, in metres: [on average, at the nearest]. */
export function viewFrom(w: GameWorld, x: number, y: number, z: number, yaw: number): [number, number, number] {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  let sum = 0, n = 0, near = FAR, shut = 0, wide = 0;
  for (const [r, u, f] of SIGHT_LENS) {
    const lx = x - c * r + s * f, ly = y + u, lz = z + s * r + c * f;
    if (w.solids?.overlapSphere?.(lx, ly, lz, 0.5)) return [0, 0, 1];
    // (the frame's own sides too: a trunk there is not on the way to anything, and fills a third of it)
    for (let a = -0.8; a < 0.81; a += 0.1) for (const e of [0.05, 0.25]) { wide++; const c2 = Math.cos(e); if (w.raycast(lx, ly, lz, Math.sin(yaw + a) * c2, Math.sin(e), Math.cos(yaw + a) * c2, 30)) shut++; }
    for (let a = -0.6; a < 0.61; a += 0.2) for (const e of [0, 0.12, 0.3]) {
      const dx = Math.sin(yaw + a) * Math.cos(e), dz = Math.cos(yaw + a) * Math.cos(e);
      let d = w.raycast(lx, ly, lz, dx, Math.sin(e), dz, FAR)?.dist ?? FAR;
      // the Throne's column is far off or it is in the way: a wall this near is no sky
      const b = lx * dx + lz * dz, q = b * b - (dx * dx + dz * dz) * (lx * lx + lz * lz - RING_R * RING_R);
      if (q > 0 && b < 0) d = Math.min(d, Math.max(0, (-b - Math.sqrt(q)) / (dx * dx + dz * dz)));
      sum += d; n++; near = Math.min(near, d);
    }
  }
  return [sum / n, near, shut / wide];
}

export function firstSight(w: GameWorld, p: { x: number; y: number; z: number }, to: { x: number; z: number }): Sight {
  const yaw = Math.atan2(to.x - p.x, to.z - p.z), [wide, near, shut] = viewFrom(w, p.x, p.y, p.z, yaw);
  if (wide >= WIDE && near >= NEAR && shut <= SHUT) return { x: p.x, y: p.y, z: p.z, yaw, moved: false };
  const [x, z] = [...FIRST_SIGHT].sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z))[0];
  return { x, y: w.groundAt(x, z, w.terrain.lowerAt(x, z) + 3) + 0.05, z, yaw: Math.atan2(to.x - x, to.z - z), moved: true };
}

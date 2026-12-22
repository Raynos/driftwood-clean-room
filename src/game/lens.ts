// Is the lens in something solid? Asked of every frame the camera draws (CameraRig.solid), so the polish run
// (tools/polish/) and the tests can read one number: frames inside a solid, which should be none.
import type { SolidQuery } from '../world/world';
import type { Terrain } from '../world/terrain';

/** the ball that stands for the near plane (m): the camera's near is 0.3, and its corners reach a little past that */
export const LENS_NEAR = 0.3;
/** 0 clear, 1 the near plane cuts into something, 2 the lens itself is inside it */
export type LensIn = 0 | 1 | 2;

interface Land { upperAt(x: number, z: number): number; rootAt(x: number, z: number): number; lowerAt(x: number, z: number): number }

/**
 * Whether a lens at (x, y, z) is in the land, a built thing or a rock. Trunks and posts (physics THIN_R) are left
 * out: they are not drawn within 1.2 m of the lens (render/screenDoor.ts). LensCount.thin counts those.
 */
export function lensIn(world: { terrain: Terrain | Partial<Land>; solids?: SolidQuery | null }, x: number, y: number, z: number): LensIn {
  const T = world.terrain as Partial<Land>, S = world.solids;
  if (T.upperAt && T.rootAt && T.lowerAt) {
    const u = T.upperAt(x, z);
    if ((u > -Infinity && y < u && y > T.rootAt(x, z)) || y < T.lowerAt(x, z)) return 2;
  }
  if (!S?.overlapSphere) return 0;
  if (S.overlapSphere(x, y, z, 0.03, true) || S.insideMesh?.(x, y, z) != null) return 2;
  return S.overlapSphere(x, y, z, LENS_NEAR, true) ? 1 : 0;
}

/** The running count, one per rig: read it from the page as `__game.cam.solid`. */
export class LensCount {
  /** frames judged; those with the lens inside a solid; those with only the near plane cut */
  frames = 0; inside = 0; clipped = 0;
  /** frames the lens stood in a trunk or a post, which dissolves round it (not a fault, but worth watching) */
  thin = 0;
  /** seconds inside, and the longest single stay */
  secs = 0; longest = 0;
  /** this frame, and how long it has been so (s) */
  now: LensIn = 0; run = 0;
  /** where the lens last went in (newest last, at most 32) */
  readonly spots: { x: number; y: number; z: number; kind: 'inside' | 'clipped'; shot: string | null }[] = [];

  step(dt: number, k: LensIn, x: number, y: number, z: number, shot: string | null, thin = false): void {
    this.frames++;
    if (thin && !k) this.thin++;
    if (k && k !== this.now) { this.run = 0; this.spots.push({ x, y, z, kind: k === 2 ? 'inside' : 'clipped', shot }); if (this.spots.length > 32) this.spots.shift(); }
    if (k) { this.run += dt; this.longest = Math.max(this.longest, this.run); }
    if (k === 2) { this.inside++; this.secs += dt; } else if (k === 1) this.clipped++;
    this.now = k;
  }
  reset(): void { this.frames = this.thin = this.inside = this.clipped = this.secs = this.longest = this.run = 0; this.now = 0; this.spots.length = 0; }
}

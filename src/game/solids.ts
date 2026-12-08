// Every static solid of the world, placed in one order (docs/SAVES.md): Game.create calls this, and so do
// the tests, so the world a test walks is the one the browser builds.
import type { BuiltSite } from '../render/sites';
import type { ScatterCollider } from '../render/scatter';
import type { Physics } from './physics';

/** The sites' solids (each box and column a convex hull, the open sheets one trimesh) and the scatter's. */
export function placeSolids(physics: Physics, sites: readonly BuiltSite[], scatter: { colliders: readonly ScatterCollider[] }): void {
  for (const s of sites) {
    for (const h of s.solids.hulls) physics.addHull(h);
    if (s.solids.sheets) physics.addMesh(s.solids.sheets, null);
  }
  for (const c of scatter.colliders) physics.addScatter(c);
  physics.sync();
}

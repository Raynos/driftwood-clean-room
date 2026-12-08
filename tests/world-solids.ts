// The browser's solid world, headless (docs/SAVES.md): the kit's piece names marked loaded (some colliders
// are laid only with the kit), then the sites, the scatter and placeSolids, in Game.create's order.
import { initPhysics, Physics } from '../src/game/physics';
import { placeSolids } from '../src/game/solids';
import { kitSets, markKitLoaded } from '../src/render/kit/pieces';
import { buildSites, type BuiltSite } from '../src/render/sites';
import { Scatter } from '../src/render/scatter';
import type { Terrain } from '../src/world/terrain';

// (the project carries no node types: fs comes in through a typed dynamic import)
const fsName = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fsName)) as { readFileSync(p: string): Uint8Array };

/** the mesh names in a GLB (its JSON chunk), as kit/pieces.ts keys them */
function glbNames(file: string): string[] {
  const b = readFileSync(file), len = new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(12, true);
  const j = JSON.parse(new TextDecoder().decode(b.subarray(20, 20 + len))) as { nodes?: { name?: string; mesh?: number }[]; meshes?: { name?: string }[] };
  const out: string[] = [];
  for (const n of j.nodes ?? []) if (n.mesh !== undefined && n.name) out.push(n.name);
  return out;
}

let marked = false;
/** Mark every piece of the shipped kit loaded, as loadKit() leaves it in the browser. */
export function markShippedKit(): void {
  if (marked) return;
  marked = true;
  for (const set of kitSets()) markKitLoaded(glbNames(`public/models/kit/${set}.glb`));
}

/** Every static solid, built as Game.create builds it (with the kit). */
export async function browserSolids(T: Terrain): Promise<{ physics: Physics; sites: BuiltSite[]; scatter: Scatter }> {
  await initPhysics();
  markShippedKit();
  const sites = buildSites(T), scatter = new Scatter(T), physics = new Physics(T);
  placeSolids(physics, sites, scatter);
  return { physics, sites, scatter };
}

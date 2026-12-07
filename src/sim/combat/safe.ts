// Settlements are safe (review W1, M3, P5): wild foes never notice a hero inside a `safe` place,
// a chase ends at the settlement's edge, and no wild foe walks, swims or flies in. Bosses, set-piece
// crews and happening spawns (anything with a script or a tag) are the story's and keep their rules.
// Pure: positions in, answers out (tests/combat-safe.test.ts).

import { CEIL, PLACES, type PlaceDef } from '../../world/layout';

export interface Disc { id: string; x: number; z: number; r: number; deep: boolean }
export interface SafeZone extends Disc {
  /** smaller wild places overlapping this one (Cutthroat Point inside Port Barnacle's disc): not safe */
  holes: readonly Disc[];
}

const disc = (p: PlaceDef): Disc => ({ id: p.id, x: p.x, z: p.z, r: p.r, deep: p.layer === 'deep' });
const ALL = PLACES as readonly PlaceDef[];

/**
 * Every `safe` place as a disc on its layer (surface places above the water ceiling, deep ones below).
 * As with `world.placeAt`, the smaller place wins where two overlap, so a wild place cut into a town's
 * disc stays wild.
 */
export const SAFE_ZONES: readonly SafeZone[] = ALL.filter((p) => p.safe).map((p) => ({
  ...disc(p),
  holes: ALL.filter((q) => !q.safe && q.layer !== 'sea' && (q.layer === 'deep') === (p.layer === 'deep') && q.r < p.r && Math.hypot(q.x - p.x, q.z - p.z) < q.r + p.r).map(disc),
}));

/** a chaser gives up this far (m) outside a settlement's edge, so it never sets foot inside */
export const SAFE_EDGE = 1;
/** wild flyers and wanderers keep this far (m) outside a settlement's edge when idle */
export const SAFE_IDLE_EDGE = 6;

/** The safe zone holding (x, y, z), its edge pushed out by `pad` metres, or null. */
export function safeZoneAt(x: number, y: number, z: number, pad = 0, zones: readonly SafeZone[] = SAFE_ZONES): SafeZone | null {
  const deep = y < CEIL;
  for (const s of zones) {
    if (s.deep !== deep) continue;
    const dx = x - s.x, dz = z - s.z, r = s.r + pad;
    if (dx * dx + dz * dz > r * r) continue;
    let hole = false;
    for (const h of s.holes) if (h.r > pad && (x - h.x) ** 2 + (z - h.z) ** 2 <= (h.r - pad) ** 2) { hole = true; break; }
    if (!hole) return s;
  }
  return null;
}

/**
 * Move a point (in place) out of any safe zone to `pad` metres past its edge, along the line from
 * the zone's centre. Returns true when it moved.
 */
export function pushOutOfSafe(p: { x: number; y: number; z: number }, pad: number, zones: readonly SafeZone[] = SAFE_ZONES): boolean {
  const s = safeZoneAt(p.x, p.y, p.z, pad, zones);
  if (!s) return false;
  let dx = p.x - s.x, dz = p.z - s.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-3) { dx = 1; dz = 0; } else { dx /= d; dz /= d; }
  const r = s.r + pad + 0.01;
  p.x = s.x + dx * r; p.z = s.z + dz * r;
  return true;
}

/** Does this foe honour settlements? Wild (natural) foes do; bosses, scripted and tagged spawns don't. */
export function townBound(e: { boss: boolean; script: unknown; tag: string | null }): boolean {
  return !e.boss && !e.script && e.tag === null;
}

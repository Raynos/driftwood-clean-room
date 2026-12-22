// Safe places (respawn points) and discovery rewards.

import { onIsle, PLACES, type PlaceDef, type PlaceId } from '../../../world/layout';

/** Where you wake up after a defeat, per safe place: the pad centre, facing into town. */
export const SAFE_SPOTS: Partial<Record<PlaceId, { x: number; y: number; z: number; yaw: number }>> = {
  camp: onIsle('driftwood', { x: -70, y: 2.4, z: 103, yaw: Math.PI }),
  stiltwick: onIsle('stiltwick', { x: -224, y: 4, z: -4, yaw: Math.PI / 2 }),
  port: onIsle('port', { x: 0, y: 3.2, z: -196, yaw: Math.PI }),
  lanternroot: { x: -80, y: -168, z: 95, yaw: 0 },
};

export const DEFAULT_SAFE: PlaceId = 'camp';

/** Small xp for a first visit, growing with the place's band. */
export function discoverXp(p: PlaceDef): number {
  const lvl = p.band ? p.band[0] : 2;
  return 20 + 10 * lvl;
}

export const placeById = (id: string): PlaceDef | undefined => (PLACES as readonly PlaceDef[]).find((p) => p.id === id);

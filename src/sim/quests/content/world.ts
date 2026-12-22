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

/**
 * Fallen to one of the story's far-off bosses, the hero wakes a short way from the rematch and not at the last town:
 * only while that boss is the step in hand and only when they fell near it. All solid, level ground outside the boss's
 * reach (tests/retry-spots.test.ts).
 */
export const RETRY: readonly { quest: string; step: number; near: readonly PlaceId[]; at: { x: number; y: number; z: number; yaw: number } }[] = [
  // the courtyard the Maelstrom sets the boat down in
  { quest: 'mq10_maelstrom', step: 1, near: ['keep'], at: { x: 124.2, y: -119.9, z: -160.8, yaw: 0.785 } },
  // the last vent ledge, one lift under the caldera
  { quest: 'mq11_ember', step: 1, near: ['ember'], at: { x: 192, y: 190.1, z: 2, yaw: 1.4 } },
  // Last Light, the rock beside the Trench
  { quest: 'mq12_palace', step: 1, near: ['palace', 'trench'], at: { x: 222, y: 7.4, z: 222, yaw: -2.35 } },
];

/** where the story starts: waking there is no discovery (the first level comes from the first fight: review M2) */
const WOKEN: readonly PlaceId[] = ['camp', 'driftwood'];
/** Small xp for a first visit, growing with the place's band; less in the first hour, whose levels are for fights. */
export function discoverXp(p: PlaceDef): number {
  if (WOKEN.includes(p.id as PlaceId)) return 0;
  const lvl = p.band ? p.band[0] : 2;
  return lvl < 7 ? 5 + 6 * lvl : 20 + 10 * lvl;
}

export const placeById = (id: string): PlaceDef | undefined => (PLACES as readonly PlaceDef[]).find((p) => p.id === id);

/**
 * Where the Dry Deep is first seen from [x, z]: open floor under open sea, with a long view to Lanternroot past the
 * Throne's column (checked against the solids in tests/first-sight.test.ts). The first is under the water Skimmer
 * breaches in as she swims free, and is where "The Floor of the Sea" sends them down.
 */
export const FIRST_SIGHT: readonly (readonly [number, number])[] = [
  [64, -4], [20, 24], [100, 0], [-12, -76], [72, -116], [-40, -112], [-128, -36], [-156, 0], [-196, 112], [-156, 168],
];

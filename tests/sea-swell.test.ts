// The sea you see against the sea the game floats things on (render/seaSurface.ts against world/sea.ts).
import { describe, expect, it } from 'vitest';
import { BOAT_TUNING } from '../src/game/boat';
import { EXTENT } from '../src/world/layout';
import { SEA_CONTACT, SWELL_UP, bakeSeaContact } from '../src/render/seaSurface';

describe('the swell you see', () => {
  // (the long trains are the game's own now, tests/sea-ride.test.ts: only the two short ones are drawn alone)
  it("tops the game's surface by less than the Sandpiper's deck stands over her waterline, in any weather", () => {
    expect(SWELL_UP).toBeGreaterThan(0.15);
    expect(SWELL_UP).toBeLessThan(BOAT_TUNING.deck);
  });
});

describe('the map of what stands in the sea', () => {
  bakeSeaContact([], [{ x: 10, y: -8, z: 20, r: 1.5, h: 12 }, { x: -100, y: 0.4, z: -50, r: 1.5, h: 2 }]);
  const t = SEA_CONTACT.value, N = t.image.width, d = t.image.data as Uint8Array;
  const at = (x: number, z: number, ch: number) => d[(Math.floor(((z + EXTENT) / (EXTENT * 2)) * N) * N + Math.floor(((x + EXTENT) / (EXTENT * 2)) * N)) * 4 + ch];
  /** metres to the nearest solid at low (0), middle (1) or high (2) water */
  const metres = (x: number, z: number, band: number) => (at(x, z, band) / 255) * 12;

  it('is 0 at a pile that stands through the tide, and counts metres out from it', () => {
    for (const band of [0, 1, 2]) {
      expect(metres(10, 20, band)).toBe(0);
      expect(metres(16, 20, band)).toBeGreaterThan(3.2);
      expect(metres(16, 20, band)).toBeLessThan(5.4);
      expect(metres(60, 20, band)).toBe(12);
    }
  });
  it('gives a thing only the high water reaches no collar at low water', () => {
    expect(metres(-100, -50, 2)).toBe(0);
    expect(metres(-100, -50, 0)).toBe(12);
  });
  it('marks the lee down the swell from the pile over 0.5, the side the swell strikes under it, and neither far off', () => {
    expect(at(10 + 0.8 * 4, 20 + 0.6 * 4, 3)).toBeGreaterThan(160);
    expect(at(10 - 0.8 * 2, 20 - 0.6 * 2, 3)).toBeLessThan(100);
    for (const [x, z] of [[10 + 0.8 * 14, 20 + 0.6 * 14], [10 - 0.8 * 8, 20 - 0.6 * 8], [10 - 3.6, 20 + 4.8]]) {
      expect(at(x, z, 3)).toBeGreaterThan(125);
      expect(at(x, z, 3)).toBeLessThan(130);
    }
  });
});

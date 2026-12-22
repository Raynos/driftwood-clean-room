// Old Hunger is seen the moment he rises (second review, fault 1: he came up behind the chair's back).
import { describe, expect, it } from 'vitest';
import { HUNGER_AT } from '../src/render/bossFx';

type P = readonly [number, number];
const face = (a: number): P => [Math.sin(a) * HUNGER_AT.r, Math.cos(a) * HUNGER_AT.r];
/** half the width of his head with its horns, m; the chair's back (render/sitesDeep.ts), its half width at the spikes' tips */
const HALF = 8.5, CHAIR = { z: -4.7, half: 3.6 };
/** where the ray from `lens` to `to` crosses the plane of the chair's back, or null if it never does */
const crosses = (lens: P, to: P): number | null => {
  const u = (CHAIR.z - lens[1]) / (to[1] - lens[1]);
  return u > 0 && u < 1 ? lens[0] + (to[0] - lens[0]) * u : null;
};
/** both edges and the middle of him, as seen from `lens` */
const parts = (lens: P, at: P): P[] => {
  const dx = at[0] - lens[0], dz = at[1] - lens[1], L = Math.hypot(dx, dz);
  return [-1, 0, 1].map((s) => [at[0] - (dz / L) * HALF * s, at[1] + (dx / L) * HALF * s] as const);
};
const clear = (lens: P, at: P): boolean => parts(lens, at).every((q) => { const x = crosses(lens, q); return x === null || Math.abs(x) > CHAIR.half; });

describe('Old Hunger is seen as he rises', () => {
  it('straight behind the chair he was hidden (what the review saw)', () => {
    expect(clear([0.5, 8], [0, -46])).toBe(false);
  });
  it('his entrance sees all of him beside the chair (the lens of shots/hunger.ts, from either end of the dais)', () => {
    for (const z of [1.6, -1.8]) expect(clear([0.6 * 0.6 + 4, z * 0.6 + 26], face(HUNGER_AT.rise))).toBe(true);
  });
  it('play begins with all of him in front of the lens, wherever on the dais the scene left the hero', () => {
    const at = face(HUNGER_AT.stay);
    for (const [x, z] of [[0.7, -1.8], [0.5, 1.6], [0.5, 4.5]] as P[]) {
      const L = Math.hypot(at[0] - x, at[1] - z), lens: P = [x - ((at[0] - x) / L) * 7, z - ((at[1] - z) / L) * 7];
      expect(clear(lens, at), `from ${x}, ${z}`).toBe(true);
    }
  });
  it('he stays between two pillars, clear of the arms that are the target', () => {
    const off = (a: number): number => Math.abs(Math.atan2(Math.sin(a - HUNGER_AT.stay), Math.cos(a - HUNGER_AT.stay)));
    const half = Math.asin(HALF / HUNGER_AT.r);
    for (let i = 0; i < 9; i++) expect(off((i / 9) * Math.PI * 2)).toBeGreaterThan(half);
    for (const [x, z] of [[-30, -30], [30, -30], [40, 10], [-40, 10]]) expect(off(Math.atan2(x, z))).toBeGreaterThan(half);
  });
});

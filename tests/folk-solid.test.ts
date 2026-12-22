// People are solid (halfway review #24).
import { describe, expect, it } from 'vitest';
import { FOLK_R, wayOut } from '../src/game/folk';

const one = (x: number, z: number, more = {}) => [{ pos: { x, y: 0, z }, visible: true, ...more }];
const settle = (p: { x: number; y: number; z: number }, folk: ReturnType<typeof one>) => { for (let i = 0; i < 6; i++) { const w = wayOut(p, 0, folk); if (!w) return i; p.x += w.x; p.z += w.z; } return 6; };

describe('people are solid', () => {
  it('a hero walked into somebody, or set down on them, ends beside them at once', () => {
    for (const [x, z] of [[0.3, 0.1], [0, 0], [-0.7, 0.2]]) {
      const p = { x, y: 0, z };
      expect(settle(p, one(0, 0))).toBeLessThan(5);
      expect(Math.hypot(p.x, p.z)).toBeGreaterThan(FOLK_R - 0.01);
    }
  });
  it('walking at somebody a little off the middle slides round them', () => {
    const p = { x: 0.15, y: 0, z: -3 }, folk = one(0, 0);
    for (let i = 0; i < 240; i++) { p.z += 5 / 60; const w = wayOut(p, 0, folk); if (w) { p.x += w.x; p.z += w.z; } expect(Math.hypot(p.x, p.z)).toBeGreaterThan(0.6); }
    expect(p.z).toBeGreaterThan(5);
  });
  it('nobody hidden, on another floor or out of reach is in the way', () => {
    expect(wayOut({ x: 0, y: 0, z: 0 }, 0, one(0, 0, { visible: false }))).toBeNull();
    expect(wayOut({ x: 0, y: 3, z: 0 }, 0, one(0, 0))).toBeNull();
    expect(wayOut({ x: 1, y: 0, z: 0 }, 0, one(0, 0))).toBeNull();
  });
});

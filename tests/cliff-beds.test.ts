// Cliffs in beds of stone (src/render/cliffBeds.ts, V3 plan 5.1 item 5; Port Barnacle is the first to wear them):
// they stand only on steep land, clear of every way, close to the land a body meets, and are the same each time.
import { describe, expect, it } from 'vitest';
import { Terrain } from '../src/world/terrain';
import { TRAILS } from '../src/world/layout';
import { CLIFF_ISLES, cliffBedsOf } from '../src/render/cliffRocks';
import { contours } from '../src/render/cliffBeds';

const terrain = new Terrain();
const g = (x: number, z: number) => terrain.upperAt(x, z);
const isles = CLIFF_ISLES.filter((c) => c.beds);
const offTrail = (x: number, z: number): number => {
  let best = 1e9;
  for (const t of TRAILS) for (let i = 0; i < t.pts.length - 1; i++) {
    const [ax, az] = t.pts[i], [bx, bz] = t.pts[i + 1], l2 = (bx - ax) ** 2 + (bz - az) ** 2;
    const u = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2));
    best = Math.min(best, Math.hypot(x - ax - (bx - ax) * u, z - az - (bz - az) * u));
  }
  return best;
};

describe('cliffs in beds', () => {
  it('a contour round a hill is one closed chain at its height', () => {
    const w = 21, H = new Float32Array(w * w);
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) H[j * w + i] = 10 - Math.hypot(i - 10, j - 10);
    const c = contours(H, w, 4.5);
    expect(c.length).toBe(1);
    expect(c[0][0]).toEqual(c[0][c[0].length - 1]);
    for (const [x, z] of c[0]) expect(Math.abs(Math.hypot(x - 10, z - 10) - 5.5)).toBeLessThan(0.15);
  });
  it('Port wears them, inside the triangles its kit rock cost', () => {
    expect(isles.map((c) => c.id)).toContain('port');
    for (const isle of isles) {
      const m = cliffBedsOf(g, isle)!;
      expect(m.faces.length, isle.id).toBeGreaterThan(40);
      expect(m.pos.length / 9, isle.id).toBeLessThan(5000);
      expect(m.pos.every(Number.isFinite)).toBe(true);
      expect(m.nor.length).toBe(m.pos.length); expect(m.col.length).toBe(m.pos.length);
    }
  });
  it('a wall stands on steep land, off the trails, and not over a stride or two in front of the land', () => {
    for (const isle of isles) for (const f of cliffBedsOf(g, isle)!.faces) {
      const where = `${isle.id} ${f.x.toFixed(0)}, ${f.z.toFixed(0)}`;
      expect(offTrail(f.x, f.z), where).toBeGreaterThan(1.8);
      let near = 9;
      for (let t = 0; t < 9 && near === 9; t += 0.1) if (g(f.x - f.nx * t, f.z - f.nz * t) >= f.y0 - 0.05) near = t;
      expect(near, where + ': the foot off the land').toBeLessThan(2.4);
      let rise = 0;
      for (let t = 1; t <= 7; t++) rise = Math.max(rise, g(f.x - f.nx * t, f.z - f.nz * t) - g(f.x + f.nx, f.z + f.nz));
      expect(rise, where + ': land behind it').toBeGreaterThan(1.2);
    }
  });
  it('is the same each time', () => {
    const [a, b] = [0, 1].map(() => cliffBedsOf(g, isles[0])!);
    expect(a.pos).toEqual(b.pos);
  });
});

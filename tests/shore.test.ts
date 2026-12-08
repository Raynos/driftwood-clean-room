// Shore dressing (render/shore.ts): shells, starfish and pebbles lie on the real zone's sand above the tide
// line, footprints cross Castaway Camp, and the whole of it stays a small share of the triangle budget.
import { describe, expect, it } from 'vitest';
import { buildShoreGeometry, TRAILS } from '../src/render/shore';
import { getTerrain } from '../src/world/terrain';

const T = getTerrain();
const B = buildShoreGeometry(T);

describe('shore dressing', () => {
  it('strews the beaches and stays cheap', () => {
    expect(B.items).toBeGreaterThan(300);
    expect(B.tris).toBeLessThan(60000); // phone budget is 1.0M triangles a frame; this is all of the zone's
  });

  it('lays every solid thing on sand above the tide line, never in the air or the sea', () => {
    const p = B.solid.getAttribute('position');
    let worst = 0;
    for (let i = 0; i < p.count; i++) {
      const h = T.upperAt(p.getX(i), p.getZ(i));
      expect(Number.isFinite(p.getY(i))).toBe(true);
      expect(p.getY(i)).toBeGreaterThan(0.3);
      if (Number.isFinite(h)) worst = Math.max(worst, p.getY(i) - h);
    }
    expect(worst).toBeLessThan(0.6); // the tallest thing is a pebble's top
  });

  it('walks footprints along every camp trail, hugging the ground', () => {
    expect(B.prints).toBeGreaterThan(TRAILS.length * 8);
    const p = B.decal.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const h = T.upperAt(p.getX(i), p.getZ(i));
      if (Number.isFinite(h)) expect(Math.abs(p.getY(i) - h - 0.03)).toBeLessThan(0.02);
    }
  });

  it('is the same every time (its own seed)', () => {
    const again = buildShoreGeometry(T);
    expect(again.items).toBe(B.items);
    expect(again.solid.getAttribute('position').count).toBe(B.solid.getAttribute('position').count);
  });
});

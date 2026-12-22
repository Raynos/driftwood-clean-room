// A platform under way costs its own move and no more, and every query answers exactly as after a full World.step().
import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics, Physics, type Platform } from '../src/game/physics';
import { gullBoxes, gullDeckHulls, gullStairHulls } from '../src/game/setpieces';
import { getTerrain } from '../src/world/terrain';

beforeAll(async () => { await initPhysics(); });
const rig = (): { ph: Physics; ship: Platform } => {
  const ph = new Physics(getTerrain());
  for (let i = 0; i < 400; i++) ph.addBox(-60 + (i % 20) * 6, 3 + (i % 3), -60 + Math.floor(i / 20) * 6, 0.6, 1.5, 0.6, i);
  return { ph, ship: ph.addPlatform({ boxes: gullBoxes(), hulls: [...gullDeckHulls(), ...gullStairHulls()] }) };
};
const pose = (p: Platform, i: number) => p.setPose({ x: -30 + i * 0.4, y: 4 + Math.sin(i * 0.2) * 0.3, z: 2 + i * 0.1 }, { x: 0, y: Math.sin(i * 0.01), z: 0, w: Math.cos(i * 0.01) });

describe('a moving platform', () => {
  it('answers every query as a full step does', () => {
    const a = rig(), b = rig(), full = (b.ph as unknown as { world: { step(): void }; dirty: boolean });
    const ma = a.ph.createMover(0.35, 1.7), mb = b.ph.createMover(0.35, 1.7), fa = a.ship.pos.clone().set(-30, 9, 2), fb = fa.clone();
    const out = () => ({ dx: 0, dy: 0, dz: 0, grounded: false, nx: 0, ny: 1, nz: 0, ceiling: false, wall: false, crease: false, platform: null }) as Parameters<typeof ma.move>[4];
    const da = fa.clone(), db = fa.clone(); let onDeck = 0;
    for (let i = 0; i < 120; i++) {
      pose(a.ship, i); pose(b.ship, i); a.ph.update(1 / 60); full.dirty = true; b.ph.update(1 / 60);
      const x = a.ship.pos.x + Math.sin(i) * 6, z = a.ship.pos.z + Math.cos(i * 1.7) * 6;
      expect(a.ph.structureGround(x, z, 14, 20)).toBe(b.ph.structureGround(x, z, 14, 20));
      const ray = (ph: Physics) => { const h = ph.raycastEx(x - 12, 5, z, 1, 0, 0, 30); return h && [h.dist, h.x, h.y, h.z, h.nx, h.ny, h.nz, h.handle, !!h.platform]; };
      expect(ray(a.ph)).toEqual(ray(b.ph));
      expect(a.ph.overlapSphere(x, 5, z, 0.7)).toBe(b.ph.overlapSphere(x, 5, z, 0.7));
      fa.add(a.ship.carry(fa, da)); fb.add(b.ship.carry(fb, db)); // (as the player's step does: the deck takes them along)
      const ra = ma.move(fa, 0.05, -0.2, 0.03, out()), rb = mb.move(fb, 0.05, -0.2, 0.03, out());
      expect(fa.toArray()).toEqual(fb.toArray()); expect(ra.grounded).toBe(rb.grounded); if (ra.platform) onDeck++;
    }
    expect(onDeck).toBeGreaterThan(20);
    a.ph.dispose(); b.ph.dispose();
  });
  it('does not walk over the colliders that stand still', () => {
    const { ph, ship } = rig(); ph.sync();
    let full = 0; const w = ph.world as unknown as { step(): void }, step = w.step.bind(w); w.step = () => { full++; step(); };
    for (let i = 0; i < 60; i++) { pose(ship, i); ph.update(1 / 60); }
    expect(full).toBe(0); expect(ph.steps).toBeGreaterThanOrEqual(60);
    ph.addBox(0, 5, 0, 1, 1, 1); ph.sync(); expect(full).toBe(1); // (a new solid still takes the whole step)
    ph.dispose();
  });
});

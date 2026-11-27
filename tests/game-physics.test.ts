import { beforeAll, describe, expect, it } from 'vitest';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { initPhysics, newMoveResult, Physics } from '../src/game/physics';
import { getTerrain } from '../src/world/terrain';
import { CEIL } from '../src/world/layout';

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let P: Physics;
const T = getTerrain();

beforeAll(async () => {
  await initPhysics();
  P = new Physics(T);
});

describe('terrain colliders', () => {
  it('groundAt agrees with the heightfields at 200 random points', () => {
    const rand = mulberry32(7);
    let upperHits = 0;
    for (let i = 0; i < 200; i++) {
      const x = (rand() * 2 - 1) * 270, z = (rand() * 2 - 1) * 270;
      const u = T.upperAt(x, z), l = T.lowerAt(x, z);
      // skip the trench massif, where the Dry Deep floor rises into the upper layer
      if (u > -Infinity && l > T.rootAt(x, z) - 2) continue;
      // from high above: the upper surface where there is rock, else the floor
      const gTop = P.groundAt(x, z, 400)!;
      expect(gTop).not.toBeNull();
      if (u > -Infinity) { expect(Math.abs(gTop - u)).toBeLessThan(0.02); upperHits++; }
      else expect(Math.abs(gTop - l)).toBeLessThan(0.02);
      // from just above the floor: the floor
      expect(Math.abs(P.groundAt(x, z, l + 0.5)! - l)).toBeLessThan(0.02);
    }
    expect(upperHits).toBeGreaterThan(10);
  });

  it('raycasts hit the trimesh where the heightfield says', () => {
    const rand = mulberry32(11);
    let n = 0;
    for (let i = 0; i < 200; i++) {
      const x = (rand() * 2 - 1) * 270, z = (rand() * 2 - 1) * 270;
      const u = T.upperAt(x, z), l = T.lowerAt(x, z);
      if (u > -Infinity && l > T.rootAt(x, z) - 2) continue;
      const h = P.raycast(x, 300, z, 0, -1, 0, 1000)!;
      expect(h).not.toBeNull();
      const want = u > -Infinity ? u : l;
      expect(Math.abs(h.y - want)).toBeLessThan(0.02);
      expect(h.ny).toBeGreaterThan(0);
      // from under the floor of an island: an upward ray hits the root underside
      if (u > -Infinity) {
        const root = T.rootAt(x, z);
        if (root < CEIL - 0.5 && l < root - 2) {
          const up = P.raycast(x, l + 1, z, 0, 1, 0, 400)!;
          expect(up).not.toBeNull();
          expect(Math.abs(up.y - root)).toBeLessThan(0.02);
          expect(up.ny).toBeLessThan(0);
          n++;
        }
      }
    }
    expect(n).toBeGreaterThan(3);
  });

  it('slanted rays agree with the triangle-exact heightfield', () => {
    const rand = mulberry32(3);
    for (let i = 0; i < 100; i++) {
      const x = -80 + (rand() * 2 - 1) * 40, z = 95 + (rand() * 2 - 1) * 40;
      const dx = 0.3, dy = -0.9, dz = 0.2, l = Math.hypot(dx, dy, dz);
      const h = P.raycast(x, 60, z, dx / l, dy / l, dz / l, 400);
      if (!h) continue;
      expect(Math.abs(h.y - T.groundAt(h.x, h.z, h.y + 0.1))).toBeLessThan(0.03);
    }
  });
});

describe('structures and queries', () => {
  it('registers, disables and removes static colliders', () => {
    const x = -70, z = 103, g = T.upperAt(x, z);
    const box = P.addBox(x, g + 1, z, 1, 1, 1, 0.3);
    expect(P.groundAt(x, z, g + 2.5)).toBeCloseTo(g + 2, 3);
    expect(P.raycast(x, g + 10, z, 0, -1, 0, 20)!.y).toBeCloseTo(g + 2, 3);
    P.setEnabled(box, false);
    expect(P.groundAt(x, z, g + 2.5)).toBeCloseTo(g, 3);
    P.setEnabled(box, true);
    expect(P.groundAt(x, z, g + 2.5)).toBeCloseTo(g + 2, 3);
    // below the box top (inside it): only the terrain counts
    expect(P.groundAt(x, z, g - 0.2)).toBeCloseTo(g, 3);
    P.remove(box);
    expect(P.groundAt(x, z, g + 2.5)).toBeCloseTo(g, 3);

    const cyl = P.addCylinder(x, g, z, 0.5, 3);
    expect(P.groundAt(x, z, g + 3.5)).toBeCloseTo(g + 3, 3);
    P.remove(cyl);
    const ball = P.addBall(x, g + 5, z, 1);
    expect(P.overlapSphere(x, g + 5.5, z, 0.2)).toBe(true);
    expect(P.overlapSphere(x, g + 8, z, 0.2)).toBe(false);
    const sc = P.sphereCast(x, g + 10, z, 0, -1, 0, 0.5, 20)!;
    expect(sc.dist).toBeCloseTo(10 - 6 - 0.5, 2);
    P.remove(ball);

    // a ramp mesh with a matrix
    const pos = new Float32Array([-2, 0, -2, 2, 0, -2, 2, 0, 2, -2, 0, 2]);
    const idx = new Uint32Array([0, 2, 1, 0, 3, 2]);
    const m = new Matrix4().makeTranslation(x, g + 4, z);
    const mesh = P.addMesh(pos, idx, m);
    expect(P.groundAt(x + 1, z + 1, g + 4.5)).toBeCloseTo(g + 4, 3);
    P.remove(mesh);
  });

  it('carries points on a moving platform', () => {
    const plat = P.addPlatform({ boxes: [{ hx: 3, hy: 0.25, hz: 6 }] });
    const q = new Quaternion();
    plat.setPose(new Vector3(40, 5, 20), q);
    P.update(1 / 60);
    expect(P.groundAt(40, 20, 6)).toBeCloseTo(5.25, 3);
    plat.setPose(new Vector3(40.1, 5, 20), q.setFromAxisAngle(new Vector3(0, 1, 0), 0.01));
    P.update(1 / 60);
    const out = new Vector3();
    plat.carry(new Vector3(40, 5.25, 22), out);
    expect(out.x).toBeCloseTo(0.1 + 2 * Math.sin(0.01), 4);
    expect(plat.dYaw).toBeCloseTo(0.01, 5);
    plat.velocityAt(new Vector3(40.1, 5.25, 20), out);
    expect(out.x).toBeCloseTo(6, 3);
    expect(P.raycastEx(40.1, 10, 20, 0, -1, 0, 10)!.platform).toBe(plat);
    P.removePlatform(plat);
    expect(P.groundAt(40, 20, 6)).toBeLessThan(0);
  });

  it('idles without refresh steps when nothing moved', () => {
    P.update(1 / 60);
    const s = P.steps;
    for (let i = 0; i < 100; i++) { P.update(1 / 60); P.raycast(0, 50, 0, 0, -1, 0, 300); }
    expect(P.steps).toBe(s);
  });
});

describe('character mover', () => {
  it('a 40 m/s fall onto terrain does not tunnel', () => {
    const mv = P.createMover(0.4, 1.8);
    const r = newMoveResult();
    for (const [x, z] of [[-70, 103], [-96, 71], [212, 5], [40, 20], [0, -212]] as const) {
      const g = P.groundAt(x, z, 400)!;
      const feet = new Vector3(x, g + 30, z);
      for (let i = 0; i < 120; i++) mv.move(feet, 0.05, -40 / 60, 0, r);
      expect(feet.y).toBeGreaterThan(P.groundAt(feet.x, feet.z, feet.y + 0.5)! - 0.05);
    }
    // a 40 m/s fall from under the ceiling onto the Dry Deep floor
    const l = T.lowerAt(40, 20);
    const feet = new Vector3(40, CEIL - 2, 20);
    for (let i = 0; i < 400; i++) mv.move(feet, 0, -40 / 60, 0, r);
    expect(Math.abs(feet.y - l)).toBeLessThan(0.1);
    expect(r.grounded).toBe(true);
    mv.dispose();
  });
});

// What the land and the sea's ceiling hide is not drawn (src/render/unseen.ts), and nothing that can be seen is ever
// left out: on the real island, every box the horizon calls hidden is checked by rays to its corners and edges.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GameWorld } from '../src/world/world';
import { CEIL, MAELSTROM, TRENCH } from '../src/world/layout';
import { Horizon, throughHole, Unseen } from '../src/render/unseen';
import { rng } from '../src/world/noise';

const T = new GameWorld().terrain;
const land = { n: T.n, origin: T.origin, upper: T.upper, lower: T.lower };
const box = (x: number, y: number, z: number, rx: number, h: number, rz = rx) => ({ min: { x: x - rx, y, z: z - rz }, max: { x: x + rx, y: y + h, z: z + rz } });

/** does the land stand between two points? */
function blocked(at: (x: number, z: number) => number, a: THREE.Vector3, b: THREE.Vector3): boolean {
  const n = Math.ceil(a.distanceTo(b) / 0.5), p = new THREE.Vector3();
  for (let i = 1; i < n; i++) { p.lerpVectors(a, b, i / n); if (at(p.x, p.z) > p.y) return true; }
  return false;
}

describe('the horizon', () => {
  for (const [name, at, below] of [['on the surface', (x: number, z: number) => T.upperAt(x, z), false], ['in the Dry Deep', (x: number, z: number) => T.lowerAt(x, z), true]] as const) {
    it(`never hides what can be seen ${name}`, () => {
      const H = new Horizon(land), r = rng(below ? 7 : 11);
      let hidden = 0, asked = 0, wrong = 0;
      for (let k = 0; k < 100; k++) {
        const x = (r() - 0.5) * 480, z = (r() - 0.5) * 480, g = Math.max(at(x, z), below ? -300 : 0), cam = new THREE.Vector3(x, g + 1.5 + r() * 6, z);
        if (below && cam.y > CEIL - 3) continue;
        H.at(cam);
        for (let i = 0; i < 60; i++) {
          const bx = (r() - 0.5) * 500, bz = (r() - 0.5) * 500, rad = 1 + r() * 14, h = 1 + r() * 12, by = Math.max(at(bx, bz), below ? -300 : -40);
          asked++;
          if (!H.hides(bx, bz, rad, by + h)) continue;
          hidden++;
          let peeps = false;
          for (let q = 0; q < 12 && !peeps; q++) {
            const a = (q / 12) * Math.PI * 2, p = new THREE.Vector3(bx + Math.cos(a) * rad * (q % 2 ? 1 : 0.5), by + h, bz + Math.sin(a) * rad * (q % 2 ? 1 : 0.5));
            peeps = !blocked(at, cam, p);
          }
          if (peeps) wrong++;
        }
      }
      // (a corner may show through a notch narrower than two of its directions: under one in a thousand, and only at a rim)
      expect(wrong / hidden).toBeLessThan(0.001);
      expect(hidden / asked).toBeGreaterThan(0.02); // (and it is worth asking)
    });
  }

  it('hides nothing near the lens, and nothing from a lens inside the land', () => {
    const H = new Horizon(land), y = T.lowerAt(140, -145);
    H.at({ x: 140, y: y + 2, z: -145 });
    expect(H.hides(160, -145, 4, -400)).toBe(false);
    H.at({ x: 140, y: y - 5, z: -145 });
    expect(H.hides(0, 0, 5, -400)).toBe(false);
  });
});

describe('a hole in the ceiling', () => {
  const hole = { x: MAELSTROM.x, z: MAELSTROM.z, r: MAELSTROM.rWall };
  it('shows from the keep what stands straight over it, and not the far isles', () => {
    const cam = { x: 140, y: -118, z: -145 };
    expect(throughHole(cam, CEIL, hole, box(140, 0, -145, 5, 5))).toBe(true);
    expect(throughHole(cam, CEIL, hole, box(-220, 0, 0, 30, 20))).toBe(false);
  });
  it('agrees with rays through the ceiling, both ways', () => {
    const r = rng(5); let seen = 0, not = 0;
    for (let i = 0; i < 4000; i++) {
      const below = i % 2 === 0, cam = new THREE.Vector3(140 + (r() - 0.5) * 120, below ? CEIL - 5 - r() * 100 : 1 + r() * 20, -145 + (r() - 0.5) * 120);
      const b = box((r() - 0.5) * 500, below ? -30 + r() * 40 : -210 + r() * 60, (r() - 0.5) * 500, 2 + r() * 30, 2 + r() * 20);
      const p = new THREE.Vector3(b.min.x + r() * (b.max.x - b.min.x), b.min.y + r() * (b.max.y - b.min.y), b.min.z + r() * (b.max.z - b.min.z));
      const t = (CEIL - cam.y) / (p.y - cam.y), x = cam.x + (p.x - cam.x) * t, z = cam.z + (p.z - cam.z) * t;
      if (Math.hypot(x - hole.x, z - hole.z) < hole.r) { seen++; expect(throughHole(cam, CEIL, hole, b)).toBe(true); } else if (!throughHole(cam, CEIL, hole, b)) not++;
    }
    expect(seen).toBeGreaterThan(50); expect(not).toBeGreaterThan(500);
  });
});

describe('the Trench', () => {
  it('shows its own walls and floor, and nothing of the Deep round about', () => {
    const hole = { x: TRENCH.x, z: TRENCH.z, r: TRENCH.rx, shaft: TRENCH.rz }, cam = { x: 164, y: -24, z: 123 };
    expect(throughHole(cam, CEIL, hole, box(160, -230, 165, 10, 5))).toBe(true);
    expect(throughHole(cam, CEIL, hole, box(160, -60, 100, 10, 30))).toBe(true); // (the rim stands up through the ceiling)
    expect(throughHole(cam, CEIL, hole, box(160, -200, 280, 20, 5))).toBe(false);
    expect(throughHole(cam, CEIL, hole, box(40, -200, 165, 20, 5))).toBe(false);
  });
});

describe('the frame', () => {
  it('leaves out a plant of the Deep that is a few points on the glass', () => {
    const u = new Unseen(land), ball = (d: number, radius: number) => ({ center: { x: 140 + d, y: -118, z: -145 }, radius });
    u.frame({ x: 140, y: -118, z: -145 }, []); u.small = 0.004;
    expect(u.hidesBall('lower', ball(150, 0.5))).toBe(true); expect(u.hidesBall('lower', ball(100, 0.5))).toBe(false);
    u.on = false; expect(u.hidesBall('lower', ball(150, 0.5))).toBe(false);
  });
  it('leaves a hidden thing its shadow in its own world, and judges the Deep from above by the holes alone', () => {
    const u = new Unseen(land), cam = { x: 140, y: -118, z: -145 }, far = box(-220, 0, 0, 30, 20);
    u.frame(cam, [{ layer: 'upper', y: CEIL, holes: [{ x: 140, z: -145, r: 32 }] }]);
    expect(u.hides('upper', far)).toBe(true);
    // the isles overhead throw no shadow on the floor of the Deep; a far part of the Deep keeps its own
    u.inShadow = true; expect(u.hides('upper', far)).toBe(true); expect(u.hides('lower', box(-73, -200, 100, 60, 90))).toBe(false); u.inShadow = false;
    u.on = false; expect(u.hides('upper', far)).toBe(false); u.on = true;
    u.frame({ x: 160, y: -24, z: 134 }, []);
    expect(u.hides('lower', box(160, -240, 0, 20, 4))).toBe(false);
  });
});

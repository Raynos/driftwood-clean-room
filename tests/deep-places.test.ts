// The Dry Deep's own places (src/render/deep): what stands in them leaves room for what happens there.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Site } from '../src/render/models/kit';
import { drownedCourt } from '../src/render/deep/court';
import { CABIN, COAT_POCKET, marinsCabin } from '../src/render/deep/cabin';
import { CROWNS, KINGS, kingsStair, mawsCourtyard, trenchDescent } from '../src/render/deep/descent';
import { CURRENT_LINES } from '../src/world/currentLines';
import { DeepCover } from '../src/render/deep/cover';
import { FIND_AT, GREAT } from '../src/render/deep/spots';
import { getTerrain } from '../src/world/terrain';

const T = getTerrain();
const corners = (s: Site): [number, number, number][] => { const p = s.build().collision!.getAttribute('position'); return Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)]); };

describe('the Drowned Court', () => {
  const s = new Site('court', 1);
  drownedCourt(s, 165, 165, T.lowerAt(165, 165), (x, z) => Math.atan2(165 - x, 165 - z));
  it('leaves the Pearl Warden his floor, and the way in open', () => {
    for (const [x, , z] of corners(s)) {
      expect(Math.hypot(x - 165, z - 165)).toBeGreaterThan(11);
      // the way in is from the north-west: 9 m of it stays clear
      const along = -(x - 165 + (z - 165)) * Math.SQRT1_2, across = Math.abs(x - z) * Math.SQRT1_2;
      if (along > 0) expect(across).toBeGreaterThan(4.5);
    }
  });
  it('wears no painted boards on cloth or skin', () => { expect(s.bare.reduce((n, [a, b]) => n + b - a, 0)).toBeGreaterThan(30_000); });
});

describe("Marin's cabin", () => {
  it('stands clear of her sea chest, with the pocket on its open side', () => {
    const s = new Site('cabin', 1);
    marinsCabin(s);
    for (const [x, , z] of corners(s)) expect(Math.hypot(x + 170.5, z - 53.5)).toBeGreaterThan(3);
    expect(COAT_POCKET.z).toBeGreaterThan(0);
    // the open side looks at the chest
    expect(Math.sin(CABIN.yaw) * (-170.5 - CABIN.x) + Math.cos(CABIN.yaw) * (53.5 - CABIN.z)).toBeGreaterThan(5);
  });
});

/** nothing solid within reach of the currents that go down and up the Trench */
function clear(pts: [number, number, number][]): void {
  for (const id of ['trench_down', 'trench_up']) {
    const c = CURRENT_LINES.find((l) => l.id === id)!;
    let least = 1e9, where = '';
    for (let i = 0; i + 1 < c.points.length; i++) for (let k = 0; k <= 6; k++) {
      const q = c.points[i].map((v, j) => v + (c.points[i + 1][j] - v) * (k / 6));
      for (const p of pts) { const d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (d < least) { least = d; where = `${id}: ${p.map(Math.round).join(' ')}`; } }
    }
    expect(least, where).toBeGreaterThan(c.radius ?? 4);
  }
}

describe('the last road', () => {
  it('stands the kings and their crowns out of the way of both currents, one of them every 32 m', () => {
    const s = new Site('stair', 1);
    kingsStair(s);
    clear(corners(s));
    const ys = [...CROWNS.map(([y]) => y), ...KINGS.map(([, y]) => y + 8)].sort((a, b) => b - a);
    for (let i = 1; i < ys.length; i++) expect(ys[i - 1] - ys[i]).toBeLessThan(33);
    expect(s.b.pos.length / 9).toBeLessThan(24_000);
  });
  it('hangs the chain clear of the dive line, the riser and the shaft wall, with something every 30 m', () => {
    const s = trenchDescent(false), pts = corners(s);
    clear(pts);
    for (const [x, y, z] of pts) expect(y, `${x} ${z}`).toBeGreaterThan(T.lowerAt(x, z));
    const ys = s.lights.map((l) => l.y).sort((a, b) => b - a);
    for (let i = 1; i < ys.length; i++) expect(ys[i - 1] - ys[i]).toBeLessThan(33);
  });
  it("keeps Captain Maw's floor clear", () => {
    const s = new Site('yard', 1);
    mawsCourtyard(s, 140, -145, 0);
    for (const [x, , z] of corners(s)) expect(Math.hypot(x - 140, z + 145)).toBeGreaterThan(14);
  });
});

describe('what fills the Deep', () => {
  it('has something great in eight places and small finds between them, all on the ground', () => {
    expect(Object.keys(GREAT).length).toBe(8);
    for (const [x, z] of FIND_AT) { expect(T.lowerAt(x, z)).toBeLessThan(-150); }
  });
  it('grows cover round the lens within its budget, and none on the paved ring of the Throne', () => {
    const scene = new THREE.Scene(), c = new DeepCover(scene, T, () => true), meshes = c.group.children as THREE.InstancedMesh[];
    const at = (x: number, z: number): number => { const p = new THREE.Vector3(x, T.lowerAt(x, z) + 3, z); for (let i = 0; i < 20; i++) c.update(p); return meshes.reduce((n, m) => n + m.count, 0); };
    const kelp = at(-150, -150);
    expect(kelp).toBeGreaterThan(200);
    expect(meshes.reduce((n, m) => n + m.count * (m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3, 0)).toBeLessThan(60_000);
    expect(at(0, 0)).toBe(0);
  });
  it('hangs over nothing when the lens is above the sea', () => {
    const c = new DeepCover(new THREE.Scene(), T, () => true);
    c.update(new THREE.Vector3(0, 20, 0));
    expect(c.group.visible).toBe(false);
  });
});

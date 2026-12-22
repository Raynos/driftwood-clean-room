// The Dry Deep's own places (src/render/deep): what stands in them leaves room for what happens there.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Site } from '../src/render/models/kit';
import { drownedCourt } from '../src/render/deep/court';
import { CABIN, COAT_POCKET, marinsCabin } from '../src/render/deep/cabin';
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

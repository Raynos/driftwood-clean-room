// The warnings on the ground lie on the floor the fighters stand on (review #16: they climbed hulls and rails as blades),
// and their edge is the edge of the blow.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GroundMarks, MarkFloor, cellOf, edgeOf, reachOf } from '../src/render/fx/groundMarks';
import { shapeHits } from '../src/sim/combat/geom';
import type { TelegraphShape } from '../src/sim/api';

/** a world of boxes [x0, x1, z0, z1, top] on a floor, asked as Physics.groundAt is: the highest top at or below y + 1.5 */
const world = (floor: (x: number, z: number) => number, boxes: [number, number, number, number, number][] = []) => (x: number, z: number, y: number): number =>
  Math.max(floor(x, z), ...boxes.filter(([a, b, c, d, t]) => x >= a && x <= b && z >= c && z <= d && t <= y + 1.5).map((b) => b[4]));
const lay = (s: TelegraphShape, ground: (x: number, z: number, y: number) => number, y = 0) => {
  const c = cellOf(s), F = new MarkFloor(c, ground);
  return [...F.walk(0, y, 0, (x, z) => edgeOf(s, x, z) < c * 1.45).values()];
};

describe('a mark lies on the floor', () => {
  const circle = { kind: 'circle', r: 5 } as const;
  it('runs under a rail and a hull and never climbs them', () => {
    const ys = lay(circle, world(() => 0, [[2, 2.4, -9, 9, 1.0], [-5, -3, -9, 9, 6], [3, 4, -1, 1, 0.8]]));
    expect(Math.max(...ys)).toBe(0); expect(Math.min(...ys)).toBe(0);
  });
  it('goes up a slope and a stair a body can walk', () => {
    expect(Math.max(...lay(circle, world((x) => Math.max(0, x * 0.7))))).toBeGreaterThan(3);
    expect(Math.max(...lay(circle, world(() => 0, [1, 2, 3, 4].map((i) => [i, 9, -9, 9, i * 0.4]))))).toBeGreaterThan(1.5);
  });
  it('stops at a cliff up and is left bare past a drop', () => {
    expect(Math.max(...lay(circle, world((x) => (x > 2 ? 8 : 0))))).toBe(0);
    const ys = lay(circle, world((x) => (x > 2 ? -8 : 0)));
    expect(ys.some(Number.isNaN)).toBe(true); expect(ys.filter((y) => !Number.isNaN(y)).every((y) => y === 0)).toBe(true);
  });
  it('does not jump onto a deck overhead', () => {
    expect(Math.max(...lay(circle, world(() => 0, [[-9, 9, -9, 9, 2.4]])))).toBe(0);
  });
});

describe('a mark is where the blow lands', () => {
  const shapes: TelegraphShape[] = [{ kind: 'circle', r: 3 }, { kind: 'cone', r: 4, angle: 1.4 }, { kind: 'cone', r: 3, angle: 4 }, { kind: 'line', len: 7, width: 1.6 }];
  it('its edge is the edge the simulation strikes by, at any facing', () => {
    let n = 0;
    for (const s of shapes) for (const yaw of [0, 0.8, -2.3]) for (let i = 0; i < 400; i++) {
      const a = i * 2.399, r = 0.6 + (reachOf(s) * 1.3 * i) / 400, x = Math.sin(a) * r, z = Math.cos(a) * r, sn = Math.sin(yaw), cs = Math.cos(yaw);
      const d = edgeOf(s, cs * x - sn * z, sn * x + cs * z);
      if (Math.abs(d) < 0.02) continue;
      n++;
      expect(shapeHits(s, 0, 0, 0, yaw, 0, false, -1, 2, x, 0, z, 0.0001, 1.7), `${s.kind} ${yaw} ${x.toFixed(2)} ${z.toFixed(2)}`).toBe(d < 0);
    }
    expect(n).toBeGreaterThan(4000);
  });
});

describe('marks in the world', () => {
  const heights = (g: GroundMarks): number[] => { const m = g.group.children[0] as THREE.Mesh, p = m.geometry.getAttribute('position'), v = new THREE.Vector3(), out: number[] = []; for (const i of m.geometry.index!.array) out.push(v.fromBufferAttribute(p, i).applyMatrix4(m.matrix).y); return out; };
  it('rides a deck that sails, heels and turns', () => {
    const deck = new THREE.Matrix4(), at = (t: number) => deck.compose(new THREE.Vector3(t * 7, 3 + Math.sin(t), 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05 * Math.sin(t), t * 0.3, 0.06)), new THREE.Vector3(1, 1, 1));
    at(0);
    const plane = (x: number, z: number): number => { const n = new THREE.Vector3(0, 1, 0).transformDirection(deck), o = new THREE.Vector3().setFromMatrixPosition(deck); return o.y - (n.x * (x - o.x) + n.z * (z - o.z)) / n.y; };
    const g = new GroundMarks({ groundAt: plane, seaAt: () => 0, deckAt: () => deck });
    const foe = new THREE.Vector3(1, 0, 2).applyMatrix4(deck);
    g.add({ kind: 'circle', r: 3 }, foe, 0, 1, foe, 0xff0000, null);
    for (let i = 1; i <= 30; i++) {
      at(i / 30); foe.set(1, 0, 2).applyMatrix4(deck); g.update(1 / 60);
      const m = g.group.children[0] as THREE.Mesh, p = m.geometry.getAttribute('position'), v = new THREE.Vector3();
      for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).applyMatrix4(m.matrix); expect(Math.abs(v.y - plane(v.x, v.z))).toBeLessThan(0.1); }
    }
  });
  it('a mark on the sea whose rim hangs over the hole in it has only real places', () => {
    const g = new GroundMarks({ groundAt: () => -20, seaAt: (x) => (x > 1 ? -Infinity : 0), deckAt: () => null });
    g.add({ kind: 'circle', r: 3 }, { x: 0, y: 0, z: 0 }, 0, 1, null, 0xffffff, null);
    const geo = (g.group.children[0] as THREE.Mesh).geometry; geo.computeBoundingSphere();
    expect(Number.isFinite(geo.boundingSphere!.radius)).toBe(true);
    expect(geo.index!.count).toBeGreaterThan(0);
  });
  it('lies on the swell over deep water, and goes when the blow has landed', () => {
    const g = new GroundMarks({ groundAt: () => -20, seaAt: (x) => Math.sin(x) * 0.4, deckAt: () => null });
    g.add({ kind: 'circle', r: 3 }, { x: 0, y: 0, z: 0 }, 0, 0.9, null, 0xbfe0ff, null);
    const ys = heights(g);
    expect(ys.length).toBeGreaterThan(60); expect(Math.max(...ys)).toBeGreaterThan(0.4); expect(Math.min(...ys)).toBeLessThan(0);
    for (let i = 0; i < 64; i++) g.update(1 / 60);
    expect(g.count).toBe(0); expect(g.group.children.length).toBe(0);
  });
});

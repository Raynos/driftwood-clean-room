// The island cliffs (tools/blender/sets/cliffs.py, src/render/cliffRocks.ts; lane K3): every piece the plan
// asks for is built for both tiers with a far level, the plan lays rock only on faces a hero cannot walk and
// clear of every trail, and the count of pieces stays inside what the triangle budget was measured with.
import { describe, expect, it } from 'vitest';
import { Terrain } from '../src/world/terrain';
import { TRAILS } from '../src/world/layout';
import { cliffPlans, shoreRocks } from '../src/render/cliffRocks';
import * as THREE from 'three';

const fsName = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fsName)) as { readFileSync(p: string, enc?: 'utf8'): any };

function nodes(path: string): Map<string, number> {
  const buf: Uint8Array = readFileSync(path);
  const len = new DataView(buf.buffer, buf.byteOffset, buf.byteLength).getUint32(12, true);
  const doc = JSON.parse(new TextDecoder().decode(buf.subarray(20, 20 + len)));
  return new Map(doc.nodes.map((n: { name: string; extras?: { tris: number } }) => [n.name, n.extras?.tris ?? 0]));
}
const desk = nodes('public/models/kit/cliffs.glb'), phone = nodes('public/models/kit/cliffs.phone.glb');
const terrain = new Terrain();
const g = (x: number, z: number) => terrain.upperAt(x, z);
const plans = cliffPlans(terrain);

describe('the island cliffs', () => {
  it('every piece the plan lays is built for both tiers, and each run has a far level', () => {
    const asked = new Set<string>();
    for (const { places } of plans) for (const p of places) { asked.add(p.name); if (p.far) asked.add(p.far); else expect(p.name).toMatch(/^turf-lip/); }
    for (const r of shoreRocks(g, 'driftwood')) asked.add(r.name);
    expect(asked.size).toBeGreaterThan(8);
    for (const name of asked) { expect(desk.has(name), `${name} on a desktop`).toBe(true); expect(phone.has(name), `${name} on a phone`).toBe(true); }
  });
  it('triangles: a run under 420 on a desktop and 110 on a phone, its far level under 90', () => {
    for (const [name, d] of desk) {
      const p = phone.get(name)!;
      expect(p, name).toBeLessThanOrEqual(d);
      if (name.endsWith('_far')) expect(d, name).toBeLessThanOrEqual(90);
      else if (/^(cliff|pillars)-/.test(name)) { expect(d, name).toBeLessThanOrEqual(420); expect(p, `${name} on a phone`).toBeLessThanOrEqual(110); }
      else expect(d, name).toBeLessThanOrEqual(340);
    }
  });
  it('the whole plan stays inside the measured budget', () => {
    let near = 0, far = 0, n = 0;
    for (const { places } of plans) for (const p of places) { n++; near += desk.get(p.name)!; if (p.far) far += desk.get(p.far)!; }
    expect(n).toBeGreaterThan(100);
    expect(near).toBeLessThan(70_000);
    expect(far).toBeLessThan(14_000);
  });
  it('rock stands only on steep faces: the ground rises over 42 degrees across every run (the plan asks 50 of the face as a whole)', () => {
    const o = new THREE.Vector3(), f = new THREE.Vector3();
    for (const { id, places } of plans) for (const p of places) {
      if (!p.far) continue;
      o.set(0, 0, 0).applyMatrix4(p.m); f.set(0, 0, 1).applyMatrix4(p.m).sub(o).setY(0).normalize();
      // from the run's origin to 2.4 m behind it, along its own facing (its nose is 0.6 m in front of its origin)
      const rise = g(o.x - f.x * 2.4, o.z - f.z * 2.4) - g(o.x, o.z);
      expect(rise / 2.4, `${id} ${p.name} at ${o.x.toFixed(0)}, ${o.z.toFixed(0)}`).toBeGreaterThan(0.9);
    }
  });
  it('no rock or turf lip within 2.5 m of a trail', () => {
    for (const { id, places } of plans) for (const p of places) for (const t of TRAILS) for (let i = 0; i < t.pts.length - 1; i++) {
      const [ax, az] = t.pts[i], [bx, bz] = t.pts[i + 1], l2 = (bx - ax) ** 2 + (bz - az) ** 2;
      const u = Math.max(0, Math.min(1, ((p.x - ax) * (bx - ax) + (p.z - az) * (bz - az)) / l2));
      expect(Math.hypot(p.x - ax - (bx - ax) * u, p.z - az - (bz - az) * u), `${id} ${p.name} by ${t.id}`).toBeGreaterThan(2.5);
    }
  });
  it('the shore boulders stand on the land, each with a collider', () => {
    const rocks = shoreRocks(g, 'driftwood');
    expect(rocks.length).toBeGreaterThan(3);
    for (const r of rocks) { expect(Math.abs(r.y - g(r.x, r.z))).toBeLessThan(0.8); expect(r.r).toBeGreaterThan(0.5); expect(r.h).toBeGreaterThan(0.8); }
  });
});

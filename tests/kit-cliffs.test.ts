// The island cliffs (tools/blender/sets/cliffs.py, src/render/cliffRocks.ts; lane K3): every piece the plan
// asks for is built for both tiers with a far level, the plan lays rock only on faces a hero cannot walk and
// clear of every trail, the turf rim lies on the land and keeps off the trails too, and the count of pieces
// stays inside what the triangle budget was measured with.
import { describe, expect, it } from 'vitest';
import { Terrain } from '../src/world/terrain';
import { TRAILS } from '../src/world/layout';
import { cliffPlans, cliffTops, shoreRocks } from '../src/render/cliffRocks';
import { lipPlan, reefPlan, rimTops } from '../src/render/deepRocks';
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
/** how far a point is from the nearest trail */
function offTrail(x: number, z: number): number {
  let best = 1e9;
  for (const t of TRAILS) for (let i = 0; i < t.pts.length - 1; i++) {
    const [ax, az] = t.pts[i], [bx, bz] = t.pts[i + 1], l2 = (bx - ax) ** 2 + (bz - az) ** 2;
    const u = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2));
    best = Math.min(best, Math.hypot(x - ax - (bx - ax) * u, z - az - (bz - az) * u));
  }
  return best;
}

describe('the island cliffs', () => {
  it('every piece the plan lays is built for both tiers, and each run has a far level', () => {
    const asked = new Set<string>();
    for (const { places } of plans) for (const p of places) { asked.add(p.name); asked.add(p.far); }
    for (const isle of ['driftwood', 'port'] as const) for (const r of shoreRocks(g, isle)) asked.add(r.name);
    expect(asked.size).toBeGreaterThan(8);
    for (const name of asked) { expect(desk.has(name), name + ' on a desktop').toBe(true); expect(phone.has(name), name + ' on a phone').toBe(true); }
  });
  it('triangles: a run under 320 on a desktop and 120 on a phone, its far level under 100', () => {
    for (const [name, d] of desk) {
      const p = phone.get(name)!;
      expect(p, name).toBeLessThanOrEqual(d);
      if (name.endsWith('_far')) expect(d, name).toBeLessThanOrEqual(100);
      else if (/^(cliff|pillars)-/.test(name)) { expect(d, name).toBeLessThanOrEqual(320); expect(p, name + ' on a phone').toBeLessThanOrEqual(120); }
      else expect(d, name).toBeLessThanOrEqual(340);
    }
  });
  it('the whole plan stays inside the measured budget', () => {
    let near = 0, far = 0, n = 0, rim = 0;
    for (const { places, rim: r } of plans) { rim += r.pos.length / 9; for (const p of places) { n++; near += desk.get(p.name)!; far += desk.get(p.far)!; } }
    expect(n).toBeGreaterThan(100);
    expect(near).toBeLessThan(70_000);
    expect(far).toBeLessThan(18_000);
    expect(rim).toBeGreaterThan(1000);
    expect(rim).toBeLessThan(8000);
  });
  it('rock stands only on steep faces: the ground rises over 42 degrees behind every run (the plan asks 50 of the face as a whole)', () => {
    const o = new THREE.Vector3(), f = new THREE.Vector3();
    for (const { id, places } of plans) for (const p of places) {
      if (p.name.startsWith('slabs')) continue;
      o.set(0, 0, 0).applyMatrix4(p.m); f.set(0, 0, 1).transformDirection(p.m).setY(0).normalize();
      // the steepest stride or two of ground from just in front of the run's origin to a run's depth behind it,
      // along its own facing (a run three times the size reaches three times as far)
      const reach = 4 * new THREE.Vector3().setFromMatrixScale(p.m).z, where = id + ' ' + p.name + ' at ' + o.x.toFixed(0) + ', ' + o.z.toFixed(0);
      let steep = 0;
      for (let t = -2; t <= reach; t += 0.5) steep = Math.max(steep, (g(o.x - f.x * (t + 2.4), o.z - f.z * (t + 2.4)) - g(o.x - f.x * t, o.z - f.z * t)) / 2.4);
      if (id !== 'wreck') { expect(steep, where).toBeGreaterThan(0.9); continue; }
      // (a reef's tooth is a stride or two thick, too thin for that measure: a blade stands against a tooth
      // that rises two metres over the reef in front of it within three metres)
      let top = -1e9;
      for (let a = 0; a < 8; a++) for (const r of [0, 1, 2, 3]) top = Math.max(top, g(o.x + Math.cos(a * 0.785) * r, o.z + Math.sin(a * 0.785) * r));
      expect(top - g(o.x + f.x * 2.5, o.z + f.z * 2.5), where).toBeGreaterThan(2);
    }
  });
  it('a scarp a hero can climb carries only plates that lie on it: none stands a metre over the land', () => {
    const v = new THREE.Vector3();
    let n = 0;
    for (const { id, places } of plans) for (const p of places) {
      if (!p.name.startsWith('slabs')) continue;
      n++;
      // the plate's top is 0.55 over its own plane at most; its middle and its four quarters
      for (const [lx, lz] of [[0, 0], [-2, -1.5], [2, -1.5], [-2, 1.5], [2, 1.5]]) {
        v.set(lx, 0.55, lz).applyMatrix4(p.m);
        expect(v.y - g(v.x, v.z), id + ' ' + p.name + ' at ' + p.x.toFixed(0) + ', ' + p.z.toFixed(0)).toBeLessThan(1.8);
      }
    }
    expect(n).toBeGreaterThan(0); // (Port Barnacle's and Driftwood's plates went when their cliffs became beds, cliffBeds.ts)
  });
  it('no rock within 2.5 m of a trail, no turf rim within 2 m', () => {
    for (const { id, places } of plans) for (const p of places) expect(offTrail(p.x, p.z), id + ' ' + p.name).toBeGreaterThan(2.5);
    for (const { id, rim } of plans) for (let k = 0; k < rim.pos.length; k += 9) expect(offTrail(rim.pos[k], rim.pos[k + 2]), id + ' rim').toBeGreaterThan(2);
  });
  it('the turf rim lies on the land: no corner far under the ground or high over it', () => {
    for (const { id, rim } of plans) for (let k = 0; k < rim.pos.length; k += 3) {
      const over = rim.pos[k + 1] - g(rim.pos[k], rim.pos[k + 2]);
      expect(over, id + ' rim').toBeGreaterThan(-1.6);
      expect(over, id + ' rim').toBeLessThan(4);
    }
  });
  it('the shore boulders stand on the land, each with a collider', () => {
    const rocks = [...shoreRocks(g, 'driftwood'), ...shoreRocks(g, 'port')];
    expect(rocks.length).toBeGreaterThan(3);
    for (const r of rocks) { expect(Math.abs(r.y - g(r.x, r.z))).toBeLessThan(0.8); expect(r.r).toBeGreaterThan(0.3); expect(r.h).toBeGreaterThan(0.5); }
  });
  it("the Trench's lip under the Coral Gardens carries broken rock on its steep bank, with tops for the coral", () => {
    const lip = lipPlan(g), tops = rimTops(g), v = new THREE.Vector3();
    expect(lip.length).toBeGreaterThan(12);
    expect(lip.length).toBeLessThan(30);
    expect(reefPlan(g).length).toBeGreaterThan(lip.length);            // (the reef's shelves are drawn with it)
    for (const p of lip) {
      v.setFromMatrixPosition(p.m);
      const h = g(v.x, v.z), slope = Math.hypot(g(v.x + 1.5, v.z) - g(v.x - 1.5, v.z), g(v.x, v.z + 1.5) - g(v.x, v.z - 1.5)) / 3;
      expect(h, p.name).toBeLessThan(-11);                             // under water, below the gardens' sand
      expect(h, p.name).toBeGreaterThan(-25);                          // and not down in the Trench
      expect(slope, p.name).toBeGreaterThan(0.6);                      // only on the steep bank
      expect(v.y, p.name).toBeLessThan(h);                             // its foot is in the bed
      expect(Math.hypot(v.x - 112, v.z - 74), 'the clam').toBeGreaterThan(6);
      expect(Math.hypot(v.x - 122, v.z - 105), 'the net').toBeGreaterThan(8);
    }
    expect(tops.length).toBeGreaterThan(5);
    for (const t of tops) { const over = t.y - g(t.x, t.z); expect(over).toBeGreaterThan(0.2); expect(over).toBeLessThan(9); expect(t.r).toBeGreaterThan(0.7); }   // (a top on the lip stands out over the drop)
  });
  it("Emberpeak's fins leave its foot bare and list their level tops for the plants", () => {
    const ember = plans.find((p) => p.id === 'ember')!, v = new THREE.Vector3();
    let low = 1e9;
    for (const p of ember.places) if (p.name.startsWith('fins')) { v.setFromMatrixPosition(p.m); low = Math.min(low, v.y); }
    expect(low).toBeGreaterThan(5);                                    // (a piece's origin is at most a course's foot drop under the floor of 11 m)
    for (const t of cliffTops(g, 'ember')) { expect(t.y).toBeGreaterThan(g(t.x, t.z) + 0.3); expect(t.r).toBeGreaterThan(0.5); expect(t.r).toBeLessThanOrEqual(2.4); }
  });
});

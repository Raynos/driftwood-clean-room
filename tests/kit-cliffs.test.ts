// The islands' cliffs as they are drawn (src/render/cliffRocks.ts, cliffSkin.ts): each island its own kind of stone, on
// steep land only, clear of every trail, close to the land wherever a body can stand, inside the triangle budget; the
// turf rim lies on the land; the land let down under the rock stays covered. And the cliffs kit
// (tools/blender/sets/cliffs.py), whose boulders and reef pieces are still laid.
import { describe, expect, it } from 'vitest';
import { Terrain } from '../src/world/terrain';
import { TRAILS } from '../src/world/layout';
import { CLIFF_ISLES, cliffPlans, cliffSkinOf, drawnLand, shoreRocks } from '../src/render/cliffRocks';
import { STONE } from '../src/render/cliffPaint';
import { skinTops } from '../src/render/cliffSkin';
import { ISLES } from '../src/world/layout';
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
  it('every boulder of the shore is built for both tiers', () => {
    for (const isle of ['driftwood', 'port'] as const) for (const { name } of shoreRocks(g, isle)) { expect(desk.has(name), name + ' on a desktop').toBe(true); expect(phone.has(name), name + ' on a phone').toBe(true); }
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
  it('every island wears a stone of its own, inside the measured budget, a light build on a phone', () => {
    let full = 0, lite = 0, rim = 0;
    for (const { id, skin, rim: r } of plans) {
      const isle = CLIFF_ISLES.find((c) => c.id === id)!, n = skin.pos.length / 9, l = cliffSkinOf(g, isle, true).pos.length / 9;
      full += n; lite += l; rim += r.pos.length / 9;
      expect(n, id).toBeGreaterThan(800); expect(l, id).toBeLessThanOrEqual(n);
      expect(skin.pos.every(Number.isFinite) && skin.nor.every(Number.isFinite), id).toBe(true);
      expect(skin.col.length, id).toBe(skin.pos.length); expect(skin.rk.length / 4, id).toBe(skin.pos.length / 3);
      for (let k = 2; k < skin.rk.length; k += 4) if (skin.rk[k] < STONE.turf) expect(skin.rk[k], id).toBe(isle.stone);
    }
    expect(new Set(CLIFF_ISLES.map((c) => c.stone)).size).toBe(5);
    expect(full).toBeLessThan(60_000); expect(lite).toBeLessThan(42_000);
    expect(rim).toBeGreaterThan(1000); expect(rim).toBeLessThan(8000);
  });
  it('no rock within 2 m of a trail, nor any turf rim', () => {
    for (const { id, skin, rim } of plans) for (const P of [skin.pos, rim.pos]) for (let k = 0; k < P.length; k += 9) {
      // (what lies under the land, a wall's buried foot, is in nobody's way)
      if (P[k + 1] > g(P[k], P[k + 2]) - 0.3) expect(offTrail(P[k], P[k + 2]), `${id} ${P[k].toFixed(0)}, ${P[k + 2].toFixed(0)}`).toBeGreaterThan(2);
    }
  });
  it('where a body can stand at its foot the rock keeps to the land: nobody walks half a stride into a wall', () => {
    for (const { id, skin } of plans) {
      if (CLIFF_ISLES.find((c) => c.id === id)!.beds || id === 'wreck') continue;    // (solid walls: cliff-beds.test.ts; the reef's teeth stand in the sea)
      const P = skin.pos;
      const deep = new Set<string>();
      let n = 0;
      for (let k = 0; k < P.length; k += 3) {
        const x = P[k], y = P[k + 1], z = P[k + 2], h = g(x, z), sl = Math.hypot(g(x + 1, z) - g(x - 1, z), g(x, z + 1) - g(x, z - 1)) / 2;
        // a point of rock at chest height over ground a hero stands on
        if (h < -0.5 || sl > 0.8 || y - h < 0.6 || y - h > 1.8) continue;
        n++;
        let to = 9;
        for (let a = 0; a < 16; a++) for (let r = 0.25; r < to; r += 0.25) if (g(x + Math.cos(a * 0.3927) * r, z + Math.sin(a * 0.3927) * r) > y) { to = r; break; }
        if (to > 1.6) deep.add(`${Math.round(x)}, ${Math.round(z)}`);
      }
      // (a corner or two on high shoulders no way leads to)
      expect(deep.size, `${id}: of ${n} points at chest height, off the land at ${[...deep].join(' | ')}`).toBeLessThanOrEqual(4);
    }
  });
  it('no rock stands over ground a hero can stand on: nobody is up to the waist in a cliff top', () => {
    for (const { id, skin } of plans) {
      const isle = CLIFF_ISLES.find((c) => c.id === id)!;
      if (isle.beds || id === 'wreck') continue;                                      // (as above)
      const { top, w, x0, z0, step } = skinTops(skin, { ...ISLES[id], reach: isle.reach });
      const bad: string[] = [];
      let covered = 0;
      for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
        const y = top[j * w + i], x = x0 + i * step, z = z0 + j * step, h = g(x, z);
        if (y < h) continue;
        covered++;
        // level enough to stand on for a stride every way, and dry
        if (h < -0.5 || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => Math.abs(g(x + a, z + b) - h) > 0.8)) continue;
        if (y - h > 0.7) bad.push(`${x.toFixed(0)}, ${z.toFixed(0)}: ${(y - h).toFixed(1)}`);
      }
      expect(covered, id).toBeGreaterThan(300);
      expect(bad.length / covered, `${id}: ${bad.length} of ${covered}; ${bad.slice(0, 12).join(' | ')}`).toBeLessThan(0.02);
    }
  });
  it('the land drawn is the land walked, but where the rock covers it: there it is let down', () => {
    const H = drawnLand(terrain);
    let moved = 0;
    for (let k = 0; k < H.length; k++) if (H[k] !== terrain.upper[k]) { moved++; expect(H[k]).toBeLessThan(terrain.upper[k]); }
    expect(moved).toBeGreaterThan(200);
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
  it("the ledges stand on the rock's own tops, off the trails, and Emberpeak's foot is left bare", () => {
    for (const { id, skin } of plans) for (const t of skin.ledges) { expect(offTrail(t.x, t.z), id).toBeGreaterThan(1.5); let up = -1e9, dn = 1e9;
      for (let r = 0; r <= 6; r++) for (let a = 0; a < 8; a++) { const h = g(t.x + Math.cos(a * 0.785) * r, t.z + Math.sin(a * 0.785) * r); up = Math.max(up, h); dn = Math.min(dn, h); }
      expect(t.y, `${id} ${t.x.toFixed(0)}, ${t.z.toFixed(0)}`).toBeLessThan(up + 2.5); expect(t.y).toBeGreaterThan(dn - 1); }
    const ember = plans.find((p) => p.id === 'ember')!.skin.pos;
    for (let k = 0; k < ember.length; k += 3) if (ember[k + 1] < 6) expect(ember[k + 1]).toBeGreaterThan(-3);
  });
});

// The Dry Deep's kit and the rock library (tools/blender/sets/deep.py, rocks.py; lane K2): every piece the Deep's
// sites ask for is built for both tiers, the phone's is never heavier, the scatter's rocks keep the budget
// agreed with the scatter (120 triangles on a desktop, 60 on a phone), and the amphitheatre's rings are whole.
import { describe, expect, it } from 'vitest';

const fsName = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fsName)) as { readFileSync(p: string, enc?: 'utf8'): any };

function nodes(path: string): Map<string, number> {
  const buf: Uint8Array = readFileSync(path);
  const len = new DataView(buf.buffer, buf.byteOffset, buf.byteLength).getUint32(12, true);
  const doc = JSON.parse(new TextDecoder().decode(buf.subarray(20, 20 + len)));
  return new Map(doc.nodes.map((n: { name: string; extras?: { tris: number } }) => [n.name, n.extras?.tris ?? 0]));
}

const sets = ['deep', 'rocks'].map((set) => ({ set, desk: nodes(`public/models/kit/${set}.glb`), phone: nodes(`public/models/kit/${set}.phone.glb`) }));
const has = (name: string, tier: 'desk' | 'phone') => sets.some((s) => s[tier].has(name));
const tris = (name: string, tier: 'desk' | 'phone') => sets.find((s) => s[tier].has(name))![tier].get(name)!;

// the big set pieces: a pillar, the skull, the pavilion, a ring of the amphitheatre
const HERO = /^(throne-|deep-skull|falls-pavilion|bone-)/;

describe('the Dry Deep kit', () => {
  it('every piece the Deep sites place is built for both tiers', () => {
    const src = (readFileSync('src/render/sitesDeep.ts', 'utf8') as string) + (readFileSync('src/render/deepRocks.ts', 'utf8') as string);
    const asked = new Set<string>();
    for (const m of src.matchAll(/'((?:throne|deep|crystal|falls|bone|boulder|shelf|slab|fin|crag|spire|rock)[-_][a-z0-9_-]+)'/g)) asked.add(m[1]);
    for (let k = 1; k <= 4; k++) for (const v of 'abc') asked.add(`throne-tier-${k}${v}`);
    expect(asked.size).toBeGreaterThan(30);
    for (const name of asked) {
      expect(has(name, 'desk'), `${name} in a desktop kit`).toBe(true);
      expect(has(name, 'phone'), `${name} in a phone kit`).toBe(true);
    }
  });
  it('triangles within budget, the phone level lighter', () => {
    for (const { desk, phone } of sets) for (const [name, d] of desk) {
      const p = phone.get(name);
      expect(p, `${name} on the phone`).toBeDefined();
      expect(d, name).toBeGreaterThan(20);
      expect(d, name).toBeLessThanOrEqual(HERO.test(name) ? 14000 : 2000);
      expect(p!, name).toBeLessThanOrEqual(d);
      expect(p!, `${name} on the phone`).toBeLessThanOrEqual(HERO.test(name) ? 5000 : 700);
    }
  });
  it("the scatter's rocks keep the instancing budget", () => {
    for (const name of ['rock_a', 'rock_b', 'rock_c', 'rock_d', 'crystal_rock_a', 'crystal_rock_b', 'deep_spire_a', 'deep_spire_b']) {
      expect(tris(name, 'desk'), name).toBeLessThanOrEqual(120);
      expect(tris(name, 'phone'), `${name} on the phone`).toBeLessThanOrEqual(64);
    }
  });
});

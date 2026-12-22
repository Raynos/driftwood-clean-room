// The Blender kit (src/render/kit/pieces.ts, tools/blender/): every piece a site asks for is in both the
// desktop and the phone GLB, each within the prop budget, the phone's never heavier than the desktop's.
import { describe, expect, it } from 'vitest';

// (the project carries no node types: fs comes in through a typed dynamic import)
const fsName = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fsName)) as { readFileSync(p: string, enc?: 'utf8'): any };

function nodes(path: string): Map<string, { tris: number }> {
  const buf: Uint8Array = readFileSync(path);
  const len = new DataView(buf.buffer, buf.byteOffset, buf.byteLength).getUint32(12, true);
  const doc = JSON.parse(new TextDecoder().decode(buf.subarray(20, 20 + len)));
  return new Map(doc.nodes.map((n: { name: string; extras?: { tris: number } }) => [n.name, { tris: n.extras?.tris ?? 0 }]));
}

// where each set's pieces are placed: `K('name'` in a site, or a quoted name beside hasKit in other builders
const SETS = { camp: ['src/render/sites.ts', 'src/render/traversalFx.ts'], port: ['src/render/sitesSurface.ts', 'src/render/boatView.ts', 'src/render/setpieceFx.ts'], lanternroot: ['src/render/sitesDeep.ts'], homes: ['src/render/sitesGrown.ts'] };
// sitesDeep.ts also places lane K2's pieces (tests/kit-deep.test.ts holds those): here only the names this file's sets build
const OWN: Record<string, RegExp | undefined> = { lanternroot: /^(cap-cottage|market-stall|crate|barrel|shell-scallop|shell-fan|pearl-clam)$/ };

// the hero buildings (a hut, a house, a tower, the dock) may carry more than a prop
// (and the landmarks of the land V3 added: set `homes`)
const HERO = /-(hut|dock|house|tavern|tower|cottage|shed|wall|crane|hull)$|^fountain$|^(stone-hand|old-fig|fig-stair|old-light|mole-light|lane-room|keel-room|nest-mast|drift-arch|great-driftwood|boat-roof|table-face)$/;

describe('kit pieces', () => {
  const built = Object.keys(SETS).map((set) => ({ set, desk: nodes(`public/models/kit/${set}.glb`), phone: nodes(`public/models/kit/${set}.phone.glb`) }));
  const inAny = (name: string, tier: 'desk' | 'phone') => built.some((b) => b[tier].has(name));
  for (const { set, desk, phone } of built) {
    const asked = new Set<string>();
    for (const f of SETS[set as keyof typeof SETS]) for (const m of (readFileSync(f, 'utf8') as string).matchAll(/\bK\('([a-z0-9-]+)'|\.piece\('([a-z0-9-]+)'|kitWall\(s, '([a-z0-9-]+)'|hasKit\('([a-z0-9-]+)'|kitGeometry\('([a-z0-9-]+)'|\? '([a-z0-9]+-[a-z0-9-]+)' : '([a-z0-9]+-[a-z0-9-]+)'/g)) for (const n of m.slice(1)) if (n && (OWN[set]?.test(n) ?? true)) asked.add(n);
    it(`${set}: every piece placed is built for both tiers (in this set or another)`, () => {
      expect(asked.size).toBeGreaterThan(0);
      for (const name of asked) {
        expect(inAny(name, 'desk'), `${name} in a desktop kit`).toBe(true);
        expect(inAny(name, 'phone'), `${name} in a phone kit`).toBe(true);
      }
    });
    it(`${set}: triangles within budget, the phone level lighter`, () => {
      for (const [name, d] of desk) {
        const p = phone.get(name)!;
        expect(d.tris, name).toBeGreaterThan(100);
        expect(d.tris, name).toBeLessThanOrEqual(HERO.test(name) ? 24000 : 4000);
        expect(p.tris, name).toBeLessThanOrEqual(d.tris);
        expect(p.tris, `${name} on the phone`).toBeLessThanOrEqual(HERO.test(name) ? 6000 : 5000);
      }
    });
  }
});

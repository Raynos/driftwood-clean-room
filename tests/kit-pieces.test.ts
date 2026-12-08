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

const SETS = { camp: ['src/render/sites.ts'] };

describe('kit pieces', () => {
  for (const [set, files] of Object.entries(SETS)) {
    const desk = nodes(`public/models/kit/${set}.glb`), phone = nodes(`public/models/kit/${set}.phone.glb`);
    const asked = new Set<string>();
    for (const f of files) for (const m of (readFileSync(f, 'utf8') as string).matchAll(/\bK\('([a-z0-9-]+)'/g)) asked.add(m[1]);
    it(`${set}: every piece placed is built for both tiers`, () => {
      expect(asked.size).toBeGreaterThan(0);
      for (const name of asked) {
        expect(desk.has(name), `${name} in ${set}.glb`).toBe(true);
        expect(phone.has(name), `${name} in ${set}.phone.glb`).toBe(true);
      }
    });
    it(`${set}: triangles within budget, the phone level lighter`, () => {
      for (const [name, d] of desk) {
        const p = phone.get(name)!;
        expect(d.tris, name).toBeGreaterThan(100);
        expect(d.tris, name).toBeLessThanOrEqual(name.endsWith('-hut') || name.endsWith('-dock') ? 18000 : 4000);
        expect(p.tris, name).toBeLessThanOrEqual(d.tris);
      }
    });
  }
});

// Painted surface tiles (render/tiles.ts): a site triangle wears the tile its kit colour and facing say,
// and the layer table matches the order the array is baked in (tools/tex/prompts.py).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { PLAIN, siteTileOf, stairNoses, tagSiteTiles, TILE, TILE_COUNT } from '../src/render/tiles';

// (the project carries no node types: fs comes in through a typed dynamic import)
const fsName = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fsName)) as { readFileSync(p: string, enc: 'utf8'): string };

const lin = (hex: number): [number, number, number] => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const tile = (hex: number, ny: number, deep = false) => siteTileOf(...lin(hex), ny, deep) - 1;

describe('painted tiles', () => {
  it('asks for no packed format on a phone', () => {
    const c = (new KTX2Loader().detectSupport(PLAIN) as unknown as { workerConfig: Record<string, boolean> }).workerConfig;
    expect(Object.values(c).some(Boolean)).toBe(false);
  });
  it('lays the layers in the order the array is baked', () => {
    const py = readFileSync('tools/tex/prompts.py', 'utf8');
    const names = [...py.slice(py.indexOf('TEX = {')).matchAll(/^ {4}"(\w+)":/gm)].map((m) => m[1]);
    expect(names).toEqual(Object.keys(TILE));
    expect(names.length).toBe(TILE_COUNT);
  });

  it('reads the kit palettes as planks, thatch, shingles, stone and cloth', () => {
    expect(tile(0xc9a06a, 1)).toBe(TILE.planks); // WOOD.a deck
    expect(tile(0x7a5a3c, 0)).toBe(TILE.planks); // WOOD.dark post
    expect(tile(0xd9a84a, 0.6)).toBe(TILE.thatch); // a hut's straw roof
    expect(tile(0xe8483a, 0.6)).toBe(TILE.shingles); // a red town roof
    expect(tile(0xe8a84a, 0.6)).toBe(TILE.shingles); // the orange town roof is tile, not straw
    expect(tile(0xb8b0a8, 1)).toBe(TILE.paving); // STONE.a, a step's tread
    expect(tile(0xb8b0a8, 0)).toBe(TILE.rock); // STONE.a, a wall
    expect(tile(0x4a4a82, 1, true)).toBe(TILE.deepstone); // STONE.deep
    expect(tile(0xe8dcc0, 0.5)).toBe(TILE.sailcloth); // tent cloth
    expect(tile(0xff6a9a, 0.8, true)).toBe(TILE.mushcap); // a cap in the Dry Deep
  });

  it('leaves plaster, emitters and the near-black alone', () => {
    expect(tile(0xf7ecd6, 0)).toBe(-1); // whitewashed wall
    expect(siteTileOf(2, 1.5, 0.6, 0, false)).toBe(0); // a lamp's glow (vertex colour over 1)
    expect(tile(0x101010, 1)).toBe(-1);
    expect(tile(0xe8e0f4, 0, true)).toBe(-1); // a Glimmerfolk mushroom stem
    expect(tile(0xb8a8dc, 0, true)).toBe(-1); // its foot
    expect(tile(0xd8bfae, 0.3, true)).toBe(-1); // cream gills
  });

  it('turns a board running north, and keeps a kit piece\'s own tile', () => {
    // one deck board's top, 0.3 m across x and 3 m along z, then a kit triangle that asks for thatch
    const P = [0, 0, 0, 0, 0, 3, 0.3, 0, 3, 0, 0, 0, 0.3, 0, 3, 0.3, 0, 0, 5, 0, 5, 6, 1, 5, 5, 1, 6];
    const [r, g, b] = lin(0xc9a06a);
    const g0 = new THREE.BufferGeometry();
    g0.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g0.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: 9 }, () => [r, g, b]).flat(), 3));
    g0.setAttribute('aTile', new THREE.BufferAttribute(new Uint8Array([0, 0, 0, 0, 0, 0, 9, 9, 9]), 1));
    tagSiteTiles(g0, false, 6);
    const t = g0.getAttribute('aTile');
    expect([t.getX(0), t.getX(3), t.getX(6)]).toEqual([1 + TILE.planks + 128, 1 + TILE.planks + 128, 1 + TILE.thatch]);
  });
  it('reads the port\'s warm sandstone as stone, not boards', () => {
    expect(siteTileOf(...lin(0xd9b890), 0.0, false)).toBe(1 + TILE.rock);
    expect(siteTileOf(...lin(0xd9b890), 1.0, false)).toBe(1 + TILE.paving);
    for (const w of [0xc9a06a, 0xa87f52, 0xe0cfa8, 0xd9c9ae]) expect(siteTileOf(...lin(w), 0.0, false)).not.toBe(1 + TILE.rock);
  });
  it('lights a stair tread at its front edge and leaves a level deck alone', () => {
    // two treads 2 m wide and 0.3 m deep, the second one step up behind the first; then two deck boards side by side
    const strip = (z: number, y: number) => [0, y, z, 2, y, z + 0.3, 2, y, z, 0, y, z, 0, y, z + 0.3, 2, y, z + 0.3];
    const P = new THREE.Float32BufferAttribute([...strip(0, 0), ...strip(0.3, 0.3), ...strip(5, 0), ...strip(5.3, 0)], 3);
    const nose = stairNoses(P, new Uint8Array(P.count).fill(1 + TILE.paving), P.count);
    for (let i = 0; i < 12; i++) {
      const front = i < 6 ? 0 : 0.3; // each tread's front edge looks down the stair
      expect(nose[i], `vertex ${i}`).toBe(Math.abs(P.getZ(i) - front) < 1e-6 ? 255 : 64);
    }
    expect([...nose.slice(12)]).toEqual(new Array(12).fill(0));
  });
});

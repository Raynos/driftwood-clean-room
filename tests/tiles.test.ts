// Painted surface tiles (render/tiles.ts): a site triangle wears the tile its kit colour and facing say,
// and the layer table matches the order the array is baked in (tools/tex/prompts.py).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { siteTileOf, TILE, TILE_COUNT } from '../src/render/tiles';

// (the project carries no node types: fs comes in through a typed dynamic import)
const fsName = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ fsName)) as { readFileSync(p: string, enc: 'utf8'): string };

const lin = (hex: number): [number, number, number] => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const tile = (hex: number, ny: number, deep = false) => siteTileOf(...lin(hex), ny, deep) - 1;

describe('painted tiles', () => {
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
  });
});

// Paint for creatures' gear, laid over the vertex colour by `aTex` (the costume path in charMaterial):
// tiles of strokes on a clear ground, so one tile of grain serves every wood tone and one tile of rust
// every iron. Tile 0 wood grain and tile 2 rust repeat both ways; tile 1 (a run of pitting) repeats along x.

import * as THREE from 'three';
import { bleed } from './face';

export const PAINT = { wood: 0, pits: 1, rust: 2 } as const;

let blank: THREE.DataTexture | null = null;
const cache = new Map<number, THREE.Texture>();

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function creatureAtlas(size = 512): THREE.Texture {
  if (typeof document === 'undefined') return (blank ??= new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1));
  const hit = cache.get(size);
  if (hit) return hit;
  const T = size / 2, cv = document.createElement('canvas');
  cv.width = size; cv.height = size;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  // tile t sits at column t % 2 and at row floor(t / 2) counted from the bottom, drawn with y up in 0..1
  const tile = (t: number, draw: () => void): void => {
    const x = (t % 2) * T, y = (1 - Math.floor(t / 2)) * T;
    c.save(); c.beginPath(); c.rect(x, y, T, T); c.clip();
    c.translate(x, y + T); c.scale(T, -T);
    draw(); c.restore();
  };
  /** a soft blot at (x, y), drawn again one tile over wherever it crosses an edge */
  const blot = (x: number, y: number, r: number, rgb: string, a: number, sy = 1): void => {
    for (const ox of [-1, 0, 1]) for (const oy of [-1, 0, 1]) {
      const px = x + ox, py = y + oy;
      if (px + r < 0 || px - r > 1 || py + r * sy < 0 || py - r * sy > 1) continue;
      c.save(); c.translate(px, py); c.scale(1, sy);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(0.55, `rgba(${rgb},${a * 0.8})`); g.addColorStop(1, `rgba(${rgb},0)`);
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill(); c.restore();
    }
  };
  tile(PAINT.wood, () => {
    // grain: long streaks the whole run of the board, dark and pale, a few thick; two knots
    const R = rng(11);
    for (let i = 0; i < 54; i++) {
      const y = R(), h = 0.004 + R() * R() * 0.02, dark = R() < 0.68;
      c.fillStyle = dark ? `rgba(46,24,10,${0.14 + R() * 0.26})` : `rgba(255,228,176,${0.1 + R() * 0.16})`;
      c.fillRect(0, y, 1, h); if (y + h > 1) c.fillRect(0, y - 1, 1, h);
    }
    for (const [x, y] of [[0.3, 0.32], [0.74, 0.7]]) for (let k = 3; k > 0; k--) { c.strokeStyle = `rgba(40,20,8,${0.16 + k * 0.07})`; c.lineWidth = 0.008; c.beginPath(); c.ellipse(x, y, 0.03 * k, 0.012 * k, 0, 0, Math.PI * 2); c.stroke(); }
  });
  tile(PAINT.rust, () => {
    // rust: blooms of orange brown, runs of it downward, dark pits
    const R = rng(23);
    for (let i = 0; i < 22; i++) blot(R(), R(), 0.06 + R() * 0.12, i % 3 ? '156,74,30' : '112,48,22', 0.5 + R() * 0.35);
    for (let i = 0; i < 9; i++) blot(R(), R(), 0.025 + R() * 0.03, '206,112,44', 0.5, 2.6 + R() * 2);
    for (let i = 0; i < 46; i++) blot(R(), R(), 0.008 + R() * 0.012, '40,20,16', 0.6);
  });
  tile(PAINT.pits, () => {
    const R = rng(37);
    for (let i = 0; i < 30; i++) blot(R(), 0.2 + R() * 0.6, 0.012 + R() * 0.02, i % 2 ? '255,246,230' : '40,26,30', 0.45);
  });
  const img = c.getImageData(0, 0, size, size);
  bleed(img.data, size, size, 3);
  const W4 = size * 4, px = new Uint8Array(img.data.length);
  for (let y = 0; y < size; y++) px.set(img.data.subarray(y * W4, (y + 1) * W4), (size - 1 - y) * W4);
  const tex = new THREE.DataTexture(px, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4;
  tex.needsUpdate = true;
  cache.set(size, tex);
  return tex;
}

// Paints the cumulus atlas (tools/sky/cloudAtlas.ts) and writes the two files the game reads:
//   public/tex/cumulus.webp     1024 x 1024, R and G the surface's turn, B the distance to the outline
//   src/render/cloudCells.ts    each cloud's rectangle in it
// Run from the repo root after changing a shape:   npx tsx tools/sky/bake-clouds.ts
// Painted at twice the size and halved, so the fields are smooth; about ten seconds.

import { execFileSync } from 'node:child_process';
import { statSync, writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeCloudAtlas, halve } from './cloudAtlas';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const crcTable = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc(buf: Uint8Array): number { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type: string, body: Uint8Array): Buffer {
  const head = Buffer.alloc(8); head.writeUInt32BE(body.length, 0); head.write(type, 4, 'latin1');
  const tail = Buffer.alloc(4); tail.writeUInt32BE(crc(Buffer.concat([head.subarray(4), body])), 0);
  return Buffer.concat([head, body, tail]);
}
/** an 8-bit RGB PNG, each row filtered Up (the fields are smooth, so rows differ little) */
function png(rgb: Uint8Array, w: number, h: number): Buffer {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    const o = y * (w * 3 + 1);
    raw[o] = y ? 2 : 0;
    for (let i = 0; i < w * 3; i++) raw[o + 1 + i] = y ? (rgb[y * w * 3 + i] - rgb[(y - 1) * w * 3 + i]) & 255 : rgb[i];
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', new Uint8Array(0))]);
}

const t0 = Date.now();
const atlas = halve(makeCloudAtlas(2));
const out = resolve(ROOT, 'tmp/cumulus.png'), webp = resolve(ROOT, 'public/tex/cumulus.webp');
mkdirSync(dirname(out), { recursive: true });
const file = png(atlas.data, atlas.width, atlas.height);
writeFileSync(out, file);
execFileSync('cwebp', ['-quiet', '-lossless', '-exact', '-z', '9', out, '-o', webp]); // (to the bit, a third smaller)
const n = (v: number): string => String(Math.round(v * 1e5) / 1e5);
writeFileSync(resolve(ROOT, 'src/render/cloudCells.ts'), `// Written by tools/sky/bake-clouds.ts with public/tex/cumulus.webp: each cloud's rectangle in the atlas. Do not edit.

import type { CloudCell } from './cloudField';

export const CLOUD_CELLS: CloudCell[] = [
${atlas.cells.map((c) => `  { kind: '${c.kind}', u0: ${n(c.u0)}, v0: ${n(c.v0)}, u1: ${n(c.u1)}, v1: ${n(c.v1)}, aspect: ${n(c.aspect)} },`).join('\n')}
];
`);
console.log(`cumulus.webp ${atlas.width}x${atlas.height}, ${(statSync(webp).size / 1024).toFixed(0)} KB, ${atlas.cells.length} clouds, ${((Date.now() - t0) / 1000).toFixed(1)} s`);

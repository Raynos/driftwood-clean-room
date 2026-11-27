// Debug: dump top-down maps of the terrain to PNG. Usage: tsx tools/mapdump.ts <outdir>
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { Terrain } from '../src/world/terrain';
import { CEIL } from '../src/world/layout';

function crc32(buf: Uint8Array): number {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; }
  return (crc ^ 0xffffffff) >>> 0;
}
function png(w: number, h: number, rgb: Uint8Array): Buffer {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; Buffer.from(rgb.buffer, y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1); }
  const chunk = (type: string, data: Buffer) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const t0 = performance.now();
const T = new Terrain();
console.log('bake ms', (performance.now() - t0).toFixed(0));
const n = T.n, S = 2, W = n * S;
const up = new Uint8Array(W * W * 3), lo = new Uint8Array(W * W * 3);
let maxU = -1e9, minL = 1e9, maxL = -1e9, rock = 0, minRoot = 0;
for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
  const k = j * n + i, hu = T.upper[k], hl = T.lower[k];
  maxU = Math.max(maxU, hu); minL = Math.min(minL, hl); maxL = Math.max(maxL, hl); if (hu > CEIL) rock++; minRoot = Math.min(minRoot, T.root[k]);
  let r, g, b;
  if (hu <= CEIL) { r = 8; g = 30; b = 80; }
  else if (hu < -3.5) { const t = Math.min(1, (-hu - 3.5) / 30); r = 30 * (1 - t) + 10; g = 190 - 120 * t; b = 200 - 60 * t; }
  else if (hu < 1) { r = 150; g = 225; b = 215; }           // intertidal
  else if (hu < 3) { r = 240; g = 225; b = 170; }
  else { const t = Math.min(1, hu / 120); r = 70 + 150 * t; g = 170 - 60 * t; b = 60 + 40 * t; }
  // hillshade
  const sh = hu > CEIL && i > 0 && j > 0 ? Math.max(-0.4, Math.min(0.4, (hu - T.upper[k - n - 1]) * 0.12)) : 0;
  let lr, lg, lb; { const t = (hl + 250) / 200; lr = 30 + 200 * t; lg = 40 + 160 * t; lb = 90 + 100 * t; if (hl > CEIL) { lr = 255; lg = 120; lb = 60; } }
  const shl = i > 0 && j > 0 ? Math.max(-0.4, Math.min(0.4, (hl - T.lower[k - n - 1]) * 0.1)) : 0;
  const inCube = Math.abs(T.origin + i * 2) <= 250 && Math.abs(T.origin + j * 2) <= 250;
  const dim = inCube ? 1 : 0.6;
  for (let a = 0; a < S; a++) for (let c = 0; c < S; c++) {
    const o = ((j * S + a) * W + i * S + c) * 3;
    up[o] = Math.max(0, Math.min(255, r * (1 + sh) * dim)); up[o + 1] = Math.max(0, Math.min(255, g * (1 + sh) * dim)); up[o + 2] = Math.max(0, Math.min(255, b * (1 + sh) * dim));
    lo[o] = Math.max(0, Math.min(255, lr * (1 + shl) * dim)); lo[o + 1] = Math.max(0, Math.min(255, lg * (1 + shl) * dim)); lo[o + 2] = Math.max(0, Math.min(255, lb * (1 + shl) * dim));
  }
}
console.log({ maxU, minL, maxL, rockPct: (rock / (n * n) * 100).toFixed(1), minRoot });
const out = process.argv[2] ?? 'shots';
writeFileSync(`${out}/map-upper.png`, png(W, W, up));
writeFileSync(`${out}/map-lower.png`, png(W, W, lo));

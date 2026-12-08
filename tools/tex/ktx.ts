// Encode the painted tile array to GPU-compressed KTX2 (Basis Universal ETC1S, or UASTC; mipmapped, linear).
//
//   npx tsx tools/tex/ktx.ts          (bake.py all runs it)
//
// Reads shots/texpack/tiles-<S>.rgba (bake.py: every tile relative to its mean colour, 0.5 = no change,
// layers in prompts.py order) and writes public/tex/tiles-<S>.ktx2 for S = 512 (desktop) and 256 (phone).
// The page (src/render/tiles.ts) transcodes to the GPU's own block format (ASTC or ETC on a phone, BC on a
// desktop): a byte a texel or less instead of four. The Basis encoder (1.8 MB of wasm) is fetched once into node_modules/.cache/basis-encoder; the
// transcoder the page needs is three's own (examples/jsm/libs/basis), copied to public/tex/basis.
// Ported from showcase-zone-clean-room tools/tex/ktx.ts.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as zlib from 'node:zlib';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PACK = join(ROOT, 'shots', 'texpack');
const OUT = process.env.TEX_OUT || join(ROOT, 'public', 'tex');
const CACHE = join(ROOT, 'node_modules', '.cache', 'basis-encoder');
const SRC = 'https://cdn.jsdelivr.net/gh/BinomialLLC/basis_universal@v1_50_0_2/webgl/encoder/build/';
const SIZES = [512, 256];
/** ETC1S by default: 0.9 MB for the desktop array where UASTC was 3.3-3.6, and side by side in the game the
 *  painted tiles show no difference. TEX_MODE=uastc encodes UASTC instead; TEX_OUT writes to another folder. */
const ETC1S = process.env.TEX_MODE !== 'uastc';

async function encoder() {
  mkdirSync(CACHE, { recursive: true });
  for (const f of ['basis_encoder.js', 'basis_encoder.wasm']) {
    const p = join(CACHE, f);
    if (existsSync(p)) continue;
    const res = await fetch(SRC + f);
    if (!res.ok) throw new Error(`cannot fetch ${f}: ${res.status}`);
    writeFileSync(p, Buffer.from(await res.arrayBuffer()));
  }
  // the encoder is a CommonJS factory; this package is ESM, so load it under a .cjs name
  const cjs = join(CACHE, 'basis_encoder.cjs');
  if (!existsSync(cjs)) writeFileSync(cjs, readFileSync(join(CACHE, 'basis_encoder.js')));
  const factory = createRequire(import.meta.url)(cjs);
  const M = await factory({ wasmBinary: readFileSync(join(CACHE, 'basis_encoder.wasm')) });
  M.initializeBasis();
  return M;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function encode(M: any, data: Uint8Array, S: number, layers: number): Uint8Array {
  const enc = new M.BasisEncoder();
  const n = S * S * 4;
  for (let l = 0; l < layers; l++) enc.setSliceSourceImage(l, data.subarray(l * n, (l + 1) * n), S, S, false);
  enc.setTexType(M.basis_texture_type.cBASISTexType2DArray.value);
  enc.setMipWrapping(true);
  enc.setCreateKTX2File(true); enc.setKTX2UASTCSupercompression(true); enc.setKTX2SRGBTransferFunc(false);
  if (ETC1S) {
    // ETC1S: about a fifth of the bytes; the painted tiles are soft enough to take it
    enc.setUASTC(false); enc.setQualityLevel(255); enc.setCompressionLevel(4);
  } else {
    enc.setUASTC(true); enc.setPackUASTCFlags(2);
    // rate-distortion pass: the file zstd-compresses to about half for a loss the eye does not find
    enc.setRDOUASTC(true); enc.setRDOUASTCQualityScalar(Number(process.env.TEX_RDO ?? 3));
  }
  enc.setPerceptual(false); enc.setMipSRGB(false);
  enc.setMipGen(true);
  enc.setDebug(false);
  const buf = new Uint8Array(n * layers * 2 + (1 << 20));
  const len = enc.encode(buf);
  enc.delete();
  if (!len) throw new Error('basis encode failed');
  return buf.slice(0, len);
}

/** The encoder writes zstd mip frames at its fast default: repack the same blocks at level 19, losslessly
 *  (showcase tools/tex/pack-mips.mjs). KTX2 supercompressed levels are stored smallest first. */
function packMipFrames(encoded: Uint8Array): Uint8Array {
  const source = Buffer.from(encoded.buffer, encoded.byteOffset, encoded.byteLength);
  const count = source.readUInt32LE(40);
  if (source.readUInt32LE(44) !== 2) return encoded;
  const at = (level: number) => 80 + 24 * level;
  const first = Number(source.readBigUInt64LE(at(count - 1)));
  const header = Buffer.from(source.subarray(0, first));
  const sections: Buffer[] = [header];
  let cursor = header.length;
  for (let level = count - 1; level >= 0; level--) {
    const e = at(level);
    const offset = Number(source.readBigUInt64LE(e)), length = Number(source.readBigUInt64LE(e + 8));
    const original = source.subarray(offset, offset + length);
    const packed = zlib.zstdCompressSync(zlib.zstdDecompressSync(original), { params: { [zlib.constants.ZSTD_c_compressionLevel]: 19 } });
    const frame = packed.length < length ? packed : original;
    header.writeBigUInt64LE(BigInt(cursor), e);
    header.writeBigUInt64LE(BigInt(frame.length), e + 8);
    sections.push(frame);
    cursor += frame.length;
  }
  return Buffer.concat(sections);
}

async function main() {
  const M = await encoder();
  mkdirSync(join(OUT, 'basis'), { recursive: true });
  for (const f of ['basis_transcoder.js', 'basis_transcoder.wasm']) copyFileSync(join(ROOT, 'node_modules', 'three', 'examples', 'jsm', 'libs', 'basis', f), join(OUT, 'basis', f));
  for (const S of SIZES) {
    const data = new Uint8Array(readFileSync(join(PACK, `tiles-${S}.rgba`)));
    const layers = data.length / (S * S * 4);
    const out = packMipFrames(encode(M, data, S, layers));
    writeFileSync(join(OUT, `tiles-${S}.ktx2`), out);
    console.log(`tiles-${S}.ktx2  ${S}x${S}x${layers}  ${(out.length / 1048576).toFixed(2)} MB`);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });

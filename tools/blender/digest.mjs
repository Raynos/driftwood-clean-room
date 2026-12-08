#!/usr/bin/env node
// A geometry digest of kit GLBs as tools/blender/lib/glb.py writes them (before meshopt): per piece the
// vertex and triangle counts, the bounds to the millimetre and a hash of the positions to the millimetre.
// Colour and occlusion are left out (a Cycles bake may differ by a sample); the shape may not.
//
//   node tools/blender/digest.mjs <a.glb> [b.glb ...] --write <digest.json>
//   node tools/blender/digest.mjs <a.glb> [b.glb ...] --compare <digest.json>     exit 1 on any difference
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename, dirname } from 'node:path';

const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const files = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));

function digest(path) {
  const buf = readFileSync(path);
  const jlen = buf.readUInt32LE(12);
  const doc = JSON.parse(buf.subarray(20, 20 + jlen).toString('utf8'));
  const bin = buf.subarray(20 + jlen + 8);
  const out = {};
  for (const node of doc.nodes) {
    const prim = doc.meshes[node.mesh].primitives[0];
    const acc = doc.accessors[prim.attributes.POSITION], view = doc.bufferViews[acc.bufferView];
    const pos = new Float32Array(bin.buffer.slice(bin.byteOffset + view.byteOffset, bin.byteOffset + view.byteOffset + view.byteLength));
    const q = new Int32Array(pos.length);
    for (let i = 0; i < pos.length; i++) q[i] = Math.round(pos[i] * 1000);
    const ia = doc.accessors[prim.indices];
    out[node.name] = {
      verts: acc.count, tris: ia.count / 3,
      min: acc.min.map((v) => Math.round(v * 1000) / 1000), max: acc.max.map((v) => Math.round(v * 1000) / 1000),
      hash: createHash('sha1').update(Buffer.from(q.buffer)).digest('hex').slice(0, 16),
    };
  }
  return out;
}

const all = {};
for (const f of files) all[basename(f)] = digest(f);
if (flag('--write')) {
  mkdirSync(dirname(flag('--write')), { recursive: true });
  writeFileSync(flag('--write'), JSON.stringify(all, null, 1) + '\n');
  for (const [f, d] of Object.entries(all)) console.log(`${f}: ${Object.keys(d).length} pieces, ${Object.values(d).reduce((s, p) => s + p.tris, 0)} tris`);
} else if (flag('--compare')) {
  const want = JSON.parse(readFileSync(flag('--compare'), 'utf8'));
  let bad = 0;
  for (const f of new Set([...Object.keys(want), ...Object.keys(all)])) {
    for (const p of new Set([...Object.keys(want[f] ?? {}), ...Object.keys(all[f] ?? {})])) {
      const a = JSON.stringify(want[f]?.[p]), b = JSON.stringify(all[f]?.[p]);
      if (a !== b) { bad++; console.log(`  ${f} ${p}: committed ${a ?? 'none'}\n  ${' '.repeat(f.length)} ${p}: rebuilt   ${b ?? 'none'}`); }
    }
  }
  console.log(bad ? `digest: ${bad} pieces differ` : 'digest: same geometry');
  process.exit(bad ? 1 : 0);
} else {
  console.log(JSON.stringify(all, null, 1));
}

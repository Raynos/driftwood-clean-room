#!/usr/bin/env node
// What grows: one kind of thing done over and over, and what the page still holds after it (garbage collected first).
//   node tools/smooth/leak.mjs [--of gone,scene,fight] [--secs 60] [--snap]    --snap: which kinds of object there are more of
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { has, opt, PHONE, REPO, slot, withGame } from './lib.mjs';
slot();
await withGame(async ({ page, say }) => {
  const p = await page(PHONE, { query: 'sound' });
  await p.eval(readFileSync(join(REPO, 'tools/smooth/monkey.js'), 'utf8') + ';__dw.panels.settings.master=1;__dw.panels.applySettings();__dw.game.input.gesture();1');
  await p.send('HeapProfiler.enable');
  const held = async () => { for (let i = 0; i < 3; i++) await p.send('HeapProfiler.collectGarbage'); const h = await p.send('Runtime.getHeapUsage'); return [h.usedSize / 1048576, (h.backingStorageSize ?? 0) / 1048576]; };
  /** bytes and count by constructor */
  const snap = async () => {
    const parts = [], off = p.onEvent((m) => { if (m.method === 'HeapProfiler.addHeapSnapshotChunk') parts.push(m.params.chunk); });
    await p.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false }); await new Promise((r) => setTimeout(r, 1500)); off?.();
    const s = JSON.parse(parts.join('')), F = s.snapshot.meta.node_fields, T = s.snapshot.meta.node_types[0], n = F.length, by = new Map(), ti = F.indexOf('type'), ni = F.indexOf('name'), si = F.indexOf('self_size');
    for (let i = 0; i < s.nodes.length; i += n) { const t = T[s.nodes[i + ti]], k = t === 'object' || t === 'closure' ? t + ' ' + s.strings[s.nodes[i + ni]].slice(0, 60) : t, b = by.get(k) ?? [0, 0]; b[0]++; b[1] += s.nodes[i + si]; by.set(k, b); }
    return by;
  };
  await p.eval('PK.secs(20)', 300000);
  for (const what of opt('of', 'gone,scene,place,talk,fight,die,menu,warp,sail,dive,person,weather').split(',')) {
    const go = async (seed) => { await p.eval(`MK.start(${seed},${JSON.stringify([what])})`); for (let t = 0; t < +opt('secs', 60); t += 20) await p.eval('MK.play(20)', 420000); };
    await go(1); const a = await held(), A = has('snap') ? await snap() : null; await go(2); const b = await held();
    say(`${what.padEnd(8)} heap ${a[0].toFixed(1)} -> ${b[0].toFixed(1)} (${(b[0] - a[0]).toFixed(1)}), arrays ${a[1].toFixed(1)} -> ${b[1].toFixed(1)}; did ${JSON.stringify(await p.eval('MK.done'))}`);
    if (A) { const B = await snap(); for (const [k, v] of [...B].map(([k, v]) => [k, [v[0] - (A.get(k)?.[0] ?? 0), v[1] - (A.get(k)?.[1] ?? 0)]]).sort((x, y) => y[1][1] - x[1][1]).slice(0, 22)) console.log(`   ${String(v[0]).padStart(8)} more, ${(v[1] / 1024).toFixed(0).padStart(7)} KB  ${k}`); }
  }
  await p.close();
});

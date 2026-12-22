#!/usr/bin/env node
// Memory: a tour of the whole zone, twice or more, with everything the page holds counted after each lap (garbage
// collected first): the JS heap, array buffers, WASM, decoded audio, textures, geometry and targets on the GPU.
//   node tools/smooth/tour.mjs [--laps 3] [--views a,b] [--scenes all|none] [--quiet] [--tier desktop] [--snap]
// Fails when the last lap holds over 4 MB more than the lap before it, or the whole passes --cap (MB, 700).
import { DESK, has, k, mb, opt, out, PHONE, row, rule, withGame } from './lib.mjs';
await withGame(async ({ page, tree, say }) => {
  const p = await page(opt('tier') === 'desktop' ? DESK : PHONE, { query: 'sound' });
  await p.eval('(()=>{__dw.panels.settings.master=1;__dw.panels.applySettings();__dw.game.input.gesture();})()');
  const views = opt('views') === 'none' ? [] : opt('views', Object.keys(await p.eval('SM.VIEWS')).join(',')).split(',');
  const scenes = opt('scenes', 'all') === 'all' ? await p.eval('SM.SCENES') : opt('scenes') === 'none' ? [] : opt('scenes').split(',');
  await p.send('HeapProfiler.enable');
  const count = async (what) => {
    for (let i = 0; i < 3; i++) await p.send('HeapProfiler.collectGarbage');
    const h = await p.send('Runtime.getHeapUsage'), d = await p.send('Memory.getDOMCounters'), L = await p.eval('__ledger.held()'), g = await p.eval('SM.kept()');
    const r = { what, heap: h.usedSize, arrays: h.backingStorageSize ?? 0, wasm: L.wasm, audio: L.audio, clips: L.clips, tex: L.texBytes, buf: L.bufBytes, rb: L.rbBytes, programs: L.programs, nodes: d.nodes, listeners: d.jsEventListeners, ...g };
    r.gpu = r.tex + r.buf + r.rb; r.all = r.heap + r.arrays + r.audio + r.gpu; // (WASM's memory is among the arrays)
    return r;
  };
  const got = [await count('at the start')], laps = +opt('laps', 3);
  const W = [14, 5, 6, 5, 6, 5, 5, 6, 6, 6], head = ['After', 'Heap', 'Arrays', 'Audio', 'Textur', 'Geom', 'Targ', 'All MB', 'Nodes', 'Listen'];
  const line = (r) => row([r.what, mb(r.heap), mb(r.arrays), mb(r.audio), mb(r.tex), mb(r.buf), mb(r.rb), mb(r.all), r.nodes, r.listeners], W);
  say(line(got[0]));
  for (let lap = 1; lap <= laps; lap++) {
    for (const v of views) { await p.eval(`SM.view(${JSON.stringify(v)}).then(()=>1)`); if (has('each')) say(line(await count(v))); }
    for (const s of scenes) await p.eval(`SM.scene(${JSON.stringify(s)}).then(()=>1)`);
    await p.eval(`SM.view('camp').then(()=>1)`);
    got.push(await count(`lap ${lap}`)); say(line(got.at(-1)));
    if (has('snap') && lap >= laps - 1) say('three', JSON.stringify(await p.eval('({...__dw.gfx.renderer.info.memory})')));
  }
  console.log([row(head, W), rule(W), ...got.map(line)].join('\n'));
  const tex = await p.eval('SM.textures(24)'), geo = await p.eval('SM.meshes(24)');
  if (!has('quiet')) { for (const t of tex) console.log(`${t.mb.toFixed(1).padStart(7)} MB  ${String(t.n).padStart(3)} x  ${t.k}`); for (const t of geo) console.log(`${t.mb.toFixed(1).padStart(7)} MB  ${String(t.n).padStart(3)} x  ${t.k}`); }
  out(`tour-${tree.label}.json`, { got, tex, geo, errors: p.errors });
  if (p.errors.length) console.log('errors', [...new Set(p.errors)].slice(0, 8));
  const a = got.at(-2), b = got.at(-1), grew = (b.heap + b.arrays + b.gpu + b.audio - a.heap - a.arrays - a.gpu - a.audio) / 1048576, cap = +opt('cap', 700);
  console.log(`the last lap added ${grew.toFixed(1)} MB; ${mb(b.all)} MB held of ${cap}`);
  process.exitCode = grew > 4 || b.all / 1048576 > cap ? 1 : 0;
  void k; await p.close();
});

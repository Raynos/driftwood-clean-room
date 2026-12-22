#!/usr/bin/env node
// What the start costs the processor: thread time from the first byte to the title (a busy Mac does not count), the
// longest tasks in it (the loading screen's toy stands still in each), and whose work it is.
//   DW_NAMES=1 node tools/smooth/boot.mjs [--tier desktop]
import { DESK, opt, out, PHONE, slot, withGame } from './lib.mjs';
slot();
const F = opt('tier') === 'desktop' ? DESK : PHONE;
await withGame(async ({ page, tree, say }) => {
  const events = [];
  const before = async (P) => {
    P.onEvent((m) => { if (m.method === 'Tracing.dataCollected') events.push(...m.params.value); });
    await P.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['toplevel', 'devtools.timeline'] } });
    await P.send('Profiler.enable'); await P.send('Profiler.setSamplingInterval', { interval: 500 }); await P.send('Profiler.start');
  };
  const p = await page(F, { title: true, clock: false, kit: false, before });
  for (let i = 0; i < 600; i++) { await new Promise((r) => setTimeout(r, 250)); if (await p.eval(`window.__dw?.front?.state==='title'&&!document.getElementById('boot')`).catch(() => false)) break; }
  const { profile } = await p.send('Profiler.stop');
  const ended = new Promise((r) => { const off = p.onEvent((m) => { if (m.method === 'Tracing.tracingComplete') { off(); r(); } }); }); await p.send('Tracing.end'); await ended;
  const run = events.filter((e) => e.ph === 'X' && /RunTask/.test(e.name)), by = new Map(); for (const e of run) { const k = `${e.pid}:${e.tid}`; by.set(k, (by.get(k) ?? 0) + (e.tdur ?? 0)); }
  const main = events.find((e) => e.name === 'thread_name' && e.args?.name === 'CrRendererMain' && by.has(`${e.pid}:${e.tid}`)), key = main ? `${main.pid}:${main.tid}` : [...by].sort((a, b) => b[1] - a[1])[0][0];
  const mine = run.filter((e) => `${e.pid}:${e.tid}` === key), total = mine.reduce((s, e) => s + (e.tdur ?? 0), 0) / 1000, long = mine.map((e) => (e.tdur ?? 0) / 1000).sort((a, b) => b - a);
  const nodes = new Map(profile.nodes.map((n) => [n.id, n])); for (const n of profile.nodes) for (const c of n.children ?? []) nodes.get(c).up = n.id;
  const self = new Map(), incl = new Map(); let n = 0;
  for (const s of profile.samples) { let x = nodes.get(s); if (/^\(idle|^\(program/.test(x.callFrame.functionName)) continue; n++; const nm = (q) => `${q.callFrame.functionName || '(anonymous)'}:${q.callFrame.lineNumber + 1}`; self.set(nm(x), (self.get(nm(x)) ?? 0) + 1); const had = new Set(); while (x) { const k = nm(x); if (!had.has(k)) { had.add(k); incl.set(k, (incl.get(k) ?? 0) + 1); } x = nodes.get(x.up); } }
  const top = (m, k) => [...m].sort((a, b) => b[1] - a[1]).slice(0, k).map(([q, c]) => ({ what: q, pct: +((100 * c) / n).toFixed(1) }));
  console.log(`main thread to the title: ${total.toFixed(0)} ms of its own work; longest tasks ${long.slice(0, 8).map((v) => v.toFixed(0)).join(', ')} ms`);
  console.log('with what it calls:'); for (const r of top(incl, 45)) console.log(`  ${String(r.pct).padStart(5)}%  ${r.what}`);
  console.log('by itself:'); for (const r of top(self, 25)) console.log(`  ${String(r.pct).padStart(5)}%  ${r.what}`);
  out(`boot-${tree.label}.json`, { total, long: long.slice(0, 30), incl: top(incl, 80), self: top(self, 60) }); await p.close();
});

#!/usr/bin/env node
// Thirty minutes of play at random (tools/smooth/monkey.js): walking, fighting, talking, menus, scenes, jumps between
// regions, storms, death, the tab hidden, the phone turned over, the graphics context lost. Fails on any console error,
// a frame that threw, a place that is no number, stuck input, a world that stands still, or a file that did not come.
//   node tools/smooth/monkey.mjs [--mins 30] [--seed 1] [--only fight,die] [--tier desktop]
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DESK, opt, out, PHONE, REPO, SIDE, withGame } from './lib.mjs';
/** an error says where it came from (three.js logs, and does not throw) */
const WHENCE = `{const e=console.error;console.error=(m,...a)=>e((new Error().stack??'').split('\\n').slice(2,14).map((l)=>l.trim().split(' ')[1]).join(' < ')+' | '+m,...a);}`;
await withGame(async ({ page, tree, say }) => {
  const F = opt('tier') === 'desktop' ? DESK : PHONE, p = await page(F, { query: 'sound', early: WHENCE }), missing = new Set(), url = new Map();
  await p.send('Network.enable');
  p.onEvent((m) => {
    if (m.method === 'Network.requestWillBeSent') url.set(m.params.requestId, m.params.request.url);
    if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) missing.add(`${m.params.response.status} ${m.params.response.url}`);
    if (m.method === 'Network.loadingFailed' && !m.params.canceled) missing.add(`failed ${url.get(m.params.requestId)} ${m.params.errorText}`);
  });
  await p.eval(readFileSync(join(REPO, 'tools/smooth/monkey.js'), 'utf8') + ';1');
  const seed = +opt('seed', 1), mins = +opt('mins', 30), only = opt('only') ? JSON.stringify(opt('only').split(',')) : 'null', bad = [];
  await p.eval(`(()=>{__dw.panels.settings.master=1;__dw.panels.applySettings();__dw.game.input.gesture();MK.start(${seed},${only})})()`);
  // what the page holds, every ten minutes: an hour must not grow
  await p.send('HeapProfiler.enable'); const kept = [], MBs = (n) => +(n / 1048576).toFixed(1);
  const count = async (at) => {
    for (let i = 0; i < 3; i++) await p.send('HeapProfiler.collectGarbage');
    const h = await p.send('Runtime.getHeapUsage'), d = await p.send('Memory.getDOMCounters'), L = await p.eval('__ledger.held()');
    kept.push({ at, heap: MBs(h.usedSize), arrays: MBs(h.backingStorageSize ?? 0), audio: MBs(L.audio), gpu: MBs(L.texBytes + L.bufBytes + L.rbBytes), programs: L.programs, nodes: d.nodes, listeners: d.jsEventListeners }); say('holds', JSON.stringify(kept.at(-1)));
  };
  let turn = 0, side = false, err = 0, r = null, due = 5;
  for (let t = 0; t < mins * 60; t += 20) {
    try { r = await p.eval('MK.play(20)', 420000); } catch (e) { bad.push({ what: 'the page stopped answering: ' + String(e).slice(0, 200) }); say(bad.at(-1).what, r?.last); break; }
    for (const b of r.bad) { bad.push(b); say('BAD', b.what, '\n         at', b.at, b.pos?.join(','), b.mode, '| before:', b.before?.join(' > ')); }
    for (const e of p.errors.slice(err)) say('ERROR', e.slice(0, 1800), '| at', r.last); err = p.errors.length;
    if (r.turn !== turn) { turn = r.turn; side = !side; const w = side ? SIDE : F; await p.send('Emulation.setDeviceMetricsOverride', { width: w.w, height: w.h, deviceScaleFactor: w.dpr, mobile: false }); }
    if ((t / 20) % 6 === 5) say(`${((r.frame / 60) / 60).toFixed(1)} min played, ${bad.length} bad, ${p.errors.length} errors, ${missing.size} missing; ${r.last}`);
    if (r.frame / 3600 >= due) { await count(Math.round(r.frame / 3600)); due += 10; }
    if (r.frame > mins * 3600) break;
  }
  const errors = [...new Set(p.errors.map((e) => e))];
  out(`monkey-${tree.label}-${seed}.json`, { seed, mins, played: r?.frame / 3600, did: r?.done, kept, bad, errors, missing: [...missing] });
  console.log(`${(r?.frame / 3600).toFixed(1)} minutes at random (seed ${seed}): ${JSON.stringify(r?.done)}\nbad ${bad.length}, console errors ${errors.length}, missing files ${missing.size}`);
  for (const e of errors) console.log('  error', e.slice(0, 240)); for (const m of missing) console.log('  missing', m);
  process.exitCode = bad.length || errors.length || missing.size ? 1 : 0;
  await p.close();
});

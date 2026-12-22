#!/usr/bin/env node
// Loading: what is fetched and when, on a slow line and on a warm cache; and with any one file missing.
//   node tools/smooth/load.mjs                 cold at 4 Mbit/s and 150 ms, then warm, then what comes after
//   node tools/smooth/load.mjs --fail          every file the load fetches, taken away one at a time: play is still reached
//   node tools/smooth/load.mjs --fail --once   the scripts, the style and the physics, each lost the first time only (a dropped line)
//   ... [--mbit 4] [--ms 150] [--tier desktop]
// The bytes are what a host sends (code and text packed). Times are of this Mac, busy as it is, so the line's own share
// is printed beside them: bytes over the line's speed.
import { DESK, has, mb, opt, out, PHONE, row, rule, withGame } from './lib.mjs';
const F = opt('tier') === 'desktop' ? DESK : PHONE, MBIT = +opt('mbit', 4), MS = +opt('ms', 150);
const WATCH = `window.__t={};(()=>{const T=window.__t,at=(k)=>{T[k]??=performance.now();};new PerformanceObserver((l)=>{for(const e of l.getEntries())if(e.name==='first-contentful-paint')T.paint=e.startTime;}).observe({type:'paint',buffered:true});
  const f=()=>{const d=window.__dw;if(!document.getElementById('boot')&&d)at('lifted');if(d?.front?.state==='title')at('title');if(d?.front?.state==='play')at('play');if(d?.front?.state==='sailin')at('sailin');requestAnimationFrame(f);};requestAnimationFrame(f);
  const g=()=>{const p=document.querySelector('.b-lore p');if(p&&p.textContent&&p.textContent!==T.tip){T.tip=p.textContent;T.tipAt=performance.now();}if(document.querySelector('.boot.out'))at('out');setTimeout(g,50);};g();})();`;
await withGame(async ({ page, base, tree, say }) => {
  const short = (u) => u.replace(base, '').replace(/\?.*/, '').replace(/-[\w-]{8}(?=\.\w+$)/, '') || 'index.html';
  /** one load; `gone`: a file that does not come; `stay` seconds after the title */
  const load = async (what, { p: old, title = true, slow = false, gone = null, stay = 0, secs = 240 } = {}) => {
    const files = new Map(); let p = old, lost = 0; const t0 = Date.now();
    const hear = (P) => P.onEvent(async (m) => {
      const q = m.params;
      if (m.method === 'Network.requestWillBeSent') files.set(q.requestId, { url: q.request.url, at: (Date.now() - t0) / 1000, bytes: 0 });
      if (m.method === 'Network.dataReceived') { const f = files.get(q.requestId); if (f) f.bytes += q.encodedDataLength || 0; }
      if (m.method === 'Network.loadingFinished') { const f = files.get(q.requestId); if (f) { f.bytes = Math.max(f.bytes, q.encodedDataLength); f.end = (Date.now() - t0) / 1000; } }
      if (m.method === 'Network.requestServedFromCache') { const f = files.get(q.requestId); if (f) f.cached = true; }
      if (m.method === 'Fetch.requestPaused') { const no = gone && q.request.url.includes(gone) && !(has('once') && lost++); P.send(no ? 'Fetch.failRequest' : 'Fetch.continueRequest', no ? { requestId: q.requestId, errorReason: 'ConnectionReset' } : { requestId: q.requestId }).catch(() => {}); }
    });
    const before = async (P) => { hear(P); await P.send('Network.enable'); if (gone) await P.send('Fetch.enable', { patterns: [{ urlPattern: '*' }] }); if (slow) await P.send('Network.emulateNetworkConditions', { offline: false, latency: MS, downloadThroughput: (MBIT * 1e6) / 8, uploadThroughput: 1e5 }); };
    if (!p) p = await page(F, { title, clock: false, kit: false, early: WATCH, before }); else { hear(p); await p.send('Page.reload'); }
    let T = {}, done = false; const want = title ? 'title' : 'play';
    while ((Date.now() - t0) / 1000 < secs) { await new Promise((r) => setTimeout(r, 250)); try { T = await p.eval('({...window.__t})', 20000); } catch { /* navigating */ } if (T[want] && T.lifted) { done = true; break; } }
    const atEnd = [...files.values()], n = (l) => l.reduce((s, f) => s + (f.cached ? 0 : f.bytes), 0), r = { what, done, T, bytes: n(atEnd), files: atEnd.length, errors: [...p.errors] };
    r.boot = n(atEnd.filter((f) => f.end !== undefined && f.end * 1000 <= (T.paint ?? 0) + 60));
    r.list = atEnd.map((f) => ({ f: short(f.url), b: f.bytes, cached: !!f.cached })).sort((a, b) => b.b - a.b);
    if (stay) { const had = new Set(files.keys()); await new Promise((q) => setTimeout(q, stay * 1000)); const l = [...files].filter(([k]) => !had.has(k)).map(([, f]) => f); r.later = n([...files.values()]) - r.bytes; r.laterList = l.map((f) => ({ f: short(f.url), b: f.bytes })).sort((a, b) => b.b - a.b); }
    return { r, p };
  };
  if (!has('fail')) {
    const cold = await load(`cold, ${MBIT} Mbit/s`, { slow: true, stay: 45 }); say('cold', JSON.stringify(cold.r.T));
    const warm = await load('warm', { p: cold.p }); say('warm', JSON.stringify(warm.r.T)); await cold.p.close();
    const play = await load(`cold, straight to play`, { slow: true, title: false, stay: 30 }); await play.p.close();
    const W = [22, 9, 9, 9, 9, 9, 8], S = (ms) => (ms === undefined ? '' : (ms / 1000).toFixed(1) + ' s');
    console.log([row(['Load', 'Paint', 'Title', 'Play', 'MB', 'Line', 'After'], W), rule(W), ...[cold.r, warm.r, play.r].map((r) => row([r.what, S(r.T.paint), S(r.T.title), S(r.T.play), mb(r.bytes), r.what === 'warm' ? '' : S((r.bytes * 8) / MBIT / 1000), r.later ? mb(r.later) + ' MB' : ''], W))].join('\n'));
    console.log(`the last line on the warm load was up ${(((warm.r.T.out ?? warm.r.T.lifted) - warm.r.T.tipAt) / 1000).toFixed(1)} s: "${warm.r.T.tip}"`);
    for (const f of cold.r.list.slice(0, 30)) console.log(String(Math.round(f.b / 1024)).padStart(7) + ' KB  ' + f.f);
    console.log('after the title:'); for (const f of cold.r.laterList.slice(0, 24)) console.log(String(Math.round(f.b / 1024)).padStart(7) + ' KB  ' + f.f);
    for (const r of [cold.r, warm.r, play.r]) for (const e of r.errors) console.log('error', r.what, e);
    out(`load-${tree.label}.json`, [cold.r, warm.r, play.r]);
    process.exitCode = cold.r.done && warm.r.done && play.r.done ? 0 : 1;
  } else {
    const first = await load('all there', { title: false, stay: 12 }); await first.p.close();
    const names = [...new Set([...first.r.list, ...first.r.laterList].map((f) => f.f))].filter((f) => f !== 'index.html' && !f.startsWith('data:') && !f.startsWith('blob:') && (!has('once') || /\.(js|css|wasm)$/.test(f))), bad = [], got = [];
    say(`${names.length} files`);
    for (const f of names) {
      const code = /^assets\/.*\.(js|css)$/.test(f), key = f.replace(/\.\w+$/, '');
      const { r, p } = await load(f, { title: false, gone: key, stay: 3, secs: 60 });
      let said = null; if (!r.done) said = await p.eval(`document.querySelector('.b-now')?.textContent + ' ' + (document.getElementById('boot')?.className ?? '')`).catch(() => null);
      const thrown = r.errors.filter((e) => !/ERR_|Failed to (load|fetch)|did not load|not loaded/i.test(e));
      got.push({ f, code, played: r.done, said, thrown }); say(r.done ? 'plays' : 'STOPS', f, said ?? '', thrown.length ? 'threw ' + thrown[0].slice(0, 160) : '');
      if (!code && (!r.done || thrown.length)) bad.push(f);
      await p.close();
    }
    out(`load-fail-${tree.label}.json`, got);
    console.log(`${got.filter((g) => g.played).length} of ${got.length} files can fail and the game is played; those that stop it: ${got.filter((g) => !g.played).map((g) => g.f).join(', ')}`);
    process.exitCode = bad.length ? 1 : 0;
  }
}, { gzip: true });

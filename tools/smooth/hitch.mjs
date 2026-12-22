#!/usr/bin/env node
// Hitches: every task on the page's main thread, by the time of its own work (thread time, so a busy Mac does not count),
// while a tour meets everything for the first time. Each task over the mark is printed with what was running in it, and
// with what the GPU was asked to compile or take in that frame.
//   DW_NAMES=1 node tools/smooth/hitch.mjs [--views a,b] [--scenes ...] [--mark 25] [--sound]
import { has, opt, out, PHONE, slot, withGame } from './lib.mjs';
slot();
const MARK = +opt('mark', 25);
await withGame(async ({ page, tree, say }) => {
  const p = await page(PHONE, { query: has('sound') ? 'sound' : '' });
  const events = []; p.onEvent((m) => { if (m.method === 'Tracing.dataCollected') events.push(...m.params.value); });
  if (has('sound')) await p.eval(`__dw.game.input.gesture();__dw.panels.settings.master=1;__dw.panels.applySettings();1`);
  const views = opt('views') === 'none' ? [] : opt('views', Object.keys(await p.eval('SM.VIEWS')).join(',')).split(','), scenes = opt('scenes', 'all') === 'all' ? await p.eval('SM.SCENES') : opt('scenes') === 'none' ? [] : opt('scenes').split(',');
  // within a frame the harness's clock stands still, and work that stops by the clock (models/bake.ts) would never stop: here it runs on
  await p.eval(`(() => { const set = performance.now, real = window.__realNow; let last = -1, base = 0; performance.now = () => { const x = set.call(performance), r = real(); if (x !== last) { last = x; base = r; } return x + (r - base); }; })();1`);
  // the first minute of play is not counted: that is where the last of the warming may go
  await p.eval(`(async()=>{PK.draw(true);PK.calm();await PK.secs(${opt('first', 60)});__ledger.on=true;1})()`);
  const got = [];
  for (const [kind, list] of [['view', views], ['scene', scenes]]) for (const id of list) {
    events.length = 0;
    await p.send('Profiler.enable'); await p.send('Profiler.setSamplingInterval', { interval: 250 });
    const ended = new Promise((r) => { const off = p.onEvent((m) => { if (m.method === 'Tracing.tracingComplete') { off(); r(); } }); });
    await p.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['toplevel', 'devtools.timeline', 'blink.user_timing'] } });
    await p.send('Profiler.start');
    let err = null;
    await p.eval(`__ledger.events.length=0;performance.mark('dw0');(()=>{const M=__media;window.__fr=[];SM.offF?.();SM.offF=PK.each(()=>{performance.mark('f'+M.frame)});})()`);
    try { await p.eval(`SM.${kind}(${JSON.stringify(id)}).then(()=>1)`, 600000); } catch (e) { err = String(e).slice(0, 200); }
    const { profile } = await p.send('Profiler.stop');
    await p.send('Tracing.end'); await ended;
    const L = await p.eval('__ledger.events.splice(0)');
    const marks = events.filter((e) => /^f\d+$/.test(e.name)).map((e) => [e.ts, +e.name.slice(1)]).sort((a, b) => a[0] - b[0]);
    const home = events.find((e) => /^f\d+$/.test(e.name)); if (!home) { say(id, 'no marks', err); continue; }
    const every = events.filter((e) => e.pid === home.pid && e.tid === home.tid && e.ph === 'X' && /RunTask/.test(e.name));
    // (the task the trace begins in is the profiler's own first look at the page)
    const t00 = marks[0]?.[0] ?? 0, tasks = every.filter((e) => e.ts > t00), big = tasks.filter((e) => (e.tdur ?? e.dur) / 1000 >= MARK).sort((a, b) => b.tdur - a.tdur);
    // the profile's samples by time
    const nodes = new Map(profile.nodes.map((n) => [n.id, n])); for (const n of profile.nodes) for (const c of n.children ?? []) nodes.get(c).up = n.id;
    let t = profile.startTime; const samples = profile.samples.map((s, i) => [(t += profile.timeDeltas[i]), s]);
    const why = (a, b) => { const by = new Map(), self = new Map(); let n = 0;
      for (const [ts, s] of samples) { if (ts < a || ts > b) continue; n++; const seen = new Set(); let x = nodes.get(s); const f0 = x.callFrame; const sk = `${f0.functionName || '?'}`; self.set(sk, (self.get(sk) ?? 0) + 1); for (; x; x = nodes.get(x.up)) { const f = x.callFrame, key = f.functionName || `${f.url.split('/').pop()}:${f.lineNumber}`; if (!seen.has(key)) { seen.add(key); by.set(key, (by.get(key) ?? 0) + 1); } } }
      const top = (m, k) => [...m].sort((p, q) => q[1] - p[1]).slice(0, k).map(([q, c]) => `${q} ${Math.round((100 * c) / Math.max(1, n))}%`);
      return { incl: top(by, 26).filter((q) => !/^\((root|program|idle)/.test(q)), self: top(self, 6) }; };
    // (nor is the one in which the profiler walks the heap: it starts within the first second and runs none of the page's code; nor the one in which it packs up)
    const own = big.filter((e) => e.ts + e.dur > profile.endTime - 2000 || e.ts - profile.startTime < 1.5e6 && /^\(program\) (100|9\d)%/.test(why(e.ts, e.ts + e.dur).self[0] ?? '')), long = big.filter((e) => !own.includes(e));
    for (const e of own) tasks.splice(tasks.indexOf(e), 1);
    const all = tasks.map((e) => (e.tdur ?? e.dur) / 1000).sort((a, b) => a - b), q = (u) => all[Math.min(all.length - 1, Math.floor(u * all.length))];
    say(`${id.padEnd(12)} ${tasks.length} tasks, middle ${q(0.5).toFixed(1)} ms, 99% ${q(0.99).toFixed(1)}, most ${q(1).toFixed(0)}; over ${MARK}: ${long.length}; programs ${L.filter((e) => e.kind === 'program').length}${err ? '  BROKE ' + err : ''}`);
    const frameAt = (ts) => { let f = 0; for (const [m, n] of marks) if (m <= ts) f = n; else break; return f; };
    const rows = long.slice(0, 12).map((e) => { const f0 = frameAt(e.ts), f1 = frameAt(e.ts + e.dur), ev = L.filter((x) => x.f >= f0 && x.f <= f1 + 1); return { ms: +(e.tdur / 1000).toFixed(1), wall: +(e.dur / 1000).toFixed(1), frame: f1, ...why(e.ts, e.ts + e.dur), gpu: ev.map((x) => `${x.kind} ${x.what}`).slice(0, 8), gpuN: ev.length }; });
    for (const r of rows) say(`      ${r.ms} ms (${r.wall} by the clock) frame ${r.frame}\n            in: ${r.incl.slice(0, 16).join(', ')}\n            self: ${r.self.join(', ')}${r.gpuN ? `\n            gpu: ${r.gpuN}: ${r.gpu.slice(0, 5).join(' | ')}` : ''}`);
    got.push({ kind, id, tasks: tasks.length, median: q(0.5), p99: q(0.99), most: q(1), over: long.length, rows, programs: L.filter((e) => e.kind === 'program').map((e) => e.what), err });
  }
  if (p.errors.length) say('errors', [...new Set(p.errors)].slice(0, 10));
  out(`hitch-${tree.label}.json`, got);
  const over = got.reduce((s, r) => s + r.over, 0);
  console.log(`${got.reduce((s, r) => s + r.tasks, 0)} tasks, ${over} over ${MARK} ms; programs compiled in play: ${got.reduce((s, r) => s + r.programs.length, 0)}`);
  process.exitCode = over ? 1 : 0;
  await p.close();
});

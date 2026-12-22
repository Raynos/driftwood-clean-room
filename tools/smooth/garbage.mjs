#!/usr/bin/env node
// What the game throws away as it is played: bytes allocated a frame in busy places, and who allocates them (V8's
// sampling heap profiler, with what was collected counted in). Less garbage, fewer and shorter stops to collect it.
//   DW_NAMES=1 node tools/smooth/garbage.mjs [--views camp,crabs,storm] [--frames 600] [--tier desktop]
import { DESK, opt, out, PHONE, row, rule, slot, withGame } from './lib.mjs';
slot();
const F = opt('tier') === 'desktop' ? DESK : PHONE, N = +opt('frames', 600), views = opt('views', 'camp,crabs,rustjaw,storm,port-town,gull,lanternroot,hunger').split(',');
await withGame(async ({ page, say }) => {
  const p = await page(F, {}), rows = [];
  await p.send('HeapProfiler.enable');
  for (const v of views) {
    await p.eval(`PK.draw(true);SM.view('${v}').then(()=>SM.go('${v}')).then(()=>PK.secs(2))`);
    await p.send('HeapProfiler.collectGarbage');
    await p.send('HeapProfiler.startSampling', { samplingInterval: 8192, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    await p.eval(`PK.run(${N})`);
    const { profile } = await p.send('HeapProfiler.stopSampling'), by = new Map(); let all = 0;
    const walk = (n) => { const c = n.callFrame, k = `${c.functionName || '(anonymous)'} ${c.url.split('/').pop().replace(/-[\w-]{8}\./, '.')}:${c.lineNumber + 1}`; all += n.selfSize; by.set(k, (by.get(k) ?? 0) + n.selfSize); n.children.forEach(walk); };
    walk(profile.head);
    const top = [...by].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, b]) => [k, +(b / N / 1024).toFixed(2)]);
    rows.push({ v, kb: all / N / 1024, top }); say(v, (all / N / 1024).toFixed(1), 'KB a frame', top.map(([k, b]) => `${b} ${k}`).join(' | '));
  }
  const W = [14, 12, 14]; console.log([row(['Place', 'KB a frame', 'MB a minute'], W), rule(W), ...rows.map((r) => row([r.v, r.kb.toFixed(1), ((r.kb * 3600) / 1024).toFixed(0)], W))].join('\n'));
  out('garbage.json', rows); await p.close();
});

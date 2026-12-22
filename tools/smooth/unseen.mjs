#!/usr/bin/env node
// What is drawn and never seen: holds a frame of a place, takes each big thing out in turn, and compares the pixels.
//   node tools/smooth/unseen.mjs --views keep,maelstrom [--ways 4] [--min 3000]
import { k, opt, PHONE, withGame } from './lib.mjs';
await withGame(async ({ page, say }) => {
  const p = await page(PHONE), ways = +opt('ways', 4);
  for (const id of opt('views', 'keep').split(',')) {
    const r = await p.eval(`SM.view(${JSON.stringify(id)})`); say(id, 'at', r.at, 'all', r.m.all[0], k(r.m.all[1]));
    const seen = new Map();
    for (let i = 0; i < ways; i++) {
      await p.eval(`(async()=>{const G=__dw.game;G.cam.yaw=${(i * 2 * Math.PI) / ways};const o=PK.each(()=>{G.cam.yaw=${(i * 2 * Math.PI) / ways};});await PK.run(12);o();})()`);
      const u = await p.eval(`SM.unseen(${opt('min', 3000)})`);
      say(`  way ${i}: ${k(u.full)} drawn, noise ${u.noise.n}; for nothing ${k(u.out.filter((x) => x.n === 0).reduce((s, x) => s + x.t, 0))}`);
      for (const x of u.out) { const key = `${x.layer} ${x.name} ${x.at}`; const e = seen.get(key) ?? { t: 0, n: 0, most: 0, ways: 0 }; e.t = Math.max(e.t, x.t); e.n = Math.max(e.n, x.n); e.most = Math.max(e.most, x.most); e.ways++; seen.set(key, e); }
    }
    for (const [key, e] of [...seen].sort((a, b) => b[1].t - a[1].t)) console.log(`${k(e.t).padStart(6)}  ${String(e.n).padStart(7)} px  most ${String(e.most).padStart(3)}  ${e.ways} ways  ${key}`);
  }
  await p.close();
});

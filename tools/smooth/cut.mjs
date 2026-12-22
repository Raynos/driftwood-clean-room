#!/usr/bin/env node
// Is what render/unseen.ts leaves out really unseen? At each place, turning right round and walking, the same held frame
// drawn whole and drawn cut, compared pixel by pixel. Fails where any pixel differs by more than 2 of 255 in over `--px`.
//   node tools/smooth/cut.mjs [--views a,b] [--ways 6] [--px 60] [--walk 2] [--tier desktop] [--pairs dir]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { k, opt, out, DESK, PHONE, withGame } from './lib.mjs';

const ways = +opt('ways', 6), px = +opt('px', 60), walk = +opt('walk', 2), pairs = opt('pairs');
await withGame(async ({ page, say }) => {
  const p = await page(opt('tier') === 'desktop' ? DESK : PHONE);
  const views = opt('views', Object.keys(await p.eval('SM.VIEWS')).join(',')).split(','), all = [];
  let bad = 0;
  for (const id of views) {
    await p.eval('SM.view(' + JSON.stringify(id) + ').then(()=>1)');
    const rows = [];
    for (let w = 0; w < walk; w++) for (let i = 0; i < ways; i++) {
      const yaw = ((i + w / walk) * 2 * Math.PI) / ways;
      rows.push(await p.eval('SM.turnAndCut(' + [yaw, w > 0, !!pairs].join(',') + ')'));
    }
    const mean = (f) => rows.reduce((s, r) => s + f(r), 0) / rows.length, worst = rows.reduce((a, b) => (b.n > a.n ? b : a));
    const most = (key) => k(Math.max(...rows.map((r) => r[key][1])));
    say(id.padEnd(12), 'draws', mean((r) => r.was[0]).toFixed(0), '->', mean((r) => r.now[0]).toFixed(0), ' tris', k(mean((r) => r.was[1])), '->', k(mean((r) => r.now[1])),
      ' most', most('was'), '->', most('now'), ' worst pixels', worst.n, 'by', worst.most, 'at', String(worst.at), 'way', rows.indexOf(worst));
    if (pairs) {
      mkdirSync(pairs, { recursive: true });
      worst.pics.forEach((u, i) => writeFileSync(join(pairs, id + (i ? '-after.jpg' : '-before.jpg')), Buffer.from(u.split(',')[1], 'base64')));
      for (const r of rows) delete r.pics;
    }
    if (worst.n > px) bad++;
    all.push({ id, rows });
  }
  out('cut.json', all);
  console.log(bad ? bad + ' places differ' : 'no place differs');
  process.exitCode = bad ? 1 : 0;
  await p.close();
});

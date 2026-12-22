#!/usr/bin/env node
// What the busiest places and every story scene cost to draw, on the phone tier: the worst frame of eight ways round (or
// of a fight). Draws and triangles do not depend on how busy the Mac is.
//   node tools/smooth/cost.mjs [--tier phone|desktop] [--views camp,gull] [--scenes mq02.scene|none] [--ref <commit>] [--who] [--shots dir]
import { mkdirSync } from 'node:fs';
import { DESK, has, k, mb, opt, out, PHONE, row, rule, withGame } from './lib.mjs';

export const CAP = { phone: { d: 300, t: 1.0e6 }, desktop: { d: 600, t: 2.65e6 } };
const tier = opt('tier', 'phone'), C = CAP[tier], shots = opt('shots');
if (shots) mkdirSync(shots, { recursive: true });
await withGame(async ({ page, tree, say }) => {
  const p = await page(tier === 'phone' ? PHONE : DESK), rows = [];
  const all = await p.eval('SM.VIEWS'), views = opt('views') === 'none' ? [] : opt('views', Object.keys(all).join(',')).split(','), scenes = opt('scenes', 'all') === 'all' ? await p.eval('SM.SCENES') : opt('scenes') === 'none' ? [] : opt('scenes').split(',');
  for (const [kind, list] of [['view', views], ['scene', scenes]]) for (const id of list) {
    try {
      const r = await p.eval(`SM.${kind}(${JSON.stringify(id)})`, 400000); rows.push({ kind, ...r });
      say(`${id.padEnd(12)} main ${r.m.main[0]} / ${k(r.m.main[1])}  shadow ${r.m.shadow[0]} / ${k(r.m.shadow[1])}  all ${r.m.all[0]} / ${k(r.m.all[1])}${r.m.all[0] > C.d || r.m.all[1] > C.t ? '  OVER' : ''}${r.held ? `  gpu ${mb(r.held.texBytes + r.held.bufBytes + r.held.rbBytes)} MB  up ${r.subKB.toFixed(0)} KB/frame  at ${r.at}` : `  ${r.secs?.toFixed?.(1)} s ${r.ok}`}`);
      if (has('who')) for (const w of await p.eval('SM.who(26)')) say(`      ${String(w.d).padStart(4)} ${k(w.t).padStart(6)}  ${w.k}`);
      if (shots) await p.shot(`${shots}/${tier}-${id}.jpg`);
    } catch (e) { say(id, 'BROKE', String(e).slice(0, 300)); rows.push({ kind, id, what: id, broke: String(e).slice(0, 200) }); }
  }
  if (p.errors.length) say('errors', [...new Set(p.errors)].slice(0, 10));
  const w = [36, 6, 6, 6, 6], T = [row(['Place or scene', 'Draws', 'Tris', 'Shd d', 'Shd t'], w), rule(w), ...rows.filter((r) => r.m).map((r) => row([(r.kind === 'scene' ? 'scene: ' : '') + r.what, r.m.all[0], k(r.m.all[1]), r.m.shadow[0], k(r.m.shadow[1])], w))].join('\n');
  console.log(T);
  out(`cost-${tier}-${tree.label}.json`, rows);
  const over = rows.filter((r) => r.broke || r.m.all[0] > C.d || r.m.all[1] > C.t);
  if (over.length) { console.log(`\nover the caps (${C.d} draws, ${k(C.t)} triangles): ${over.map((r) => r.id).join(', ')}`); process.exitCode = 1; }
  await p.close();
});

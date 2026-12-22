#!/usr/bin/env node
// The polish run: docs/V3-MASTER-PLAN.md section 4, measured in the real game. See README.md beside this file.
//
//   node tools/polish/run.mjs                          every part on the working tree
//   node tools/polish/run.mjs --parts play,screen      some parts
//   node tools/polish/run.mjs --ref b91469c            a commit
// It queues for one of the shared slots (tools/slot.sh) by itself and gives it back at the end.
//   --pages N  game pages at once (default 3, about one core each)   --quick  shorter samples   --long  the hour-long parts too
//   --save FILE.json  keep the numbers (a .md is written beside it)   --base FILE.json  what to compare with
// Exit 0 when every measured check passes, 1 when one fails, 2 when a part could not run.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { openBrowser } from './lib/chrome.mjs';
import { markdown } from './lib/report.mjs';
import { REPO, TMP, treeFor } from './lib/tree.mjs';

const args = process.argv.slice(2), has = (n) => args.includes('--' + n);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const here = join(REPO, 'tools/polish');
const PARTS = [];
for (const f of readdirSync(join(here, 'parts')).filter((f) => f.endsWith('.mjs')).sort()) PARTS.push((await import(join(here, 'parts', f))).default);
if (has('list')) { for (const p of PARTS) console.log(p.id.padEnd(10), p.title + (p.long ? ' (--long)' : '')); process.exit(0); }
const want = opt('parts', '').split(',').filter(Boolean);
for (const w of want) if (!PARTS.some((p) => p.id === w)) { console.error(`no part "${w}"; parts: ${PARTS.map((p) => p.id).join(' ')}`); process.exit(2); }
const parts = PARTS.filter((p) => (want.length ? want.includes(p.id) : !p.long || has('long')));

// one run, one slot, however many parts: the build, the browser and its pages all live inside it
if (!process.env.DRIFTWOOD_SLOT) {
  const r = spawnSync(join(REPO, 'tools/slot.sh'), [process.execPath, ...process.argv.slice(1)], { stdio: 'inherit' });
  process.exit(r.status ?? 130);
}

const t0 = Date.now(), secs = () => ((Date.now() - t0) / 1000).toFixed(0) + ' s';
const say = (...a) => console.log(secs().padStart(6), ...a);
const tree = await treeFor(opt('ref', 'work'));
say(`built ${tree.label}`);
const port = await new Promise((r) => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const server = spawn(process.execPath, [join(REPO, 'tools/media/serve.mjs'), '--dir', tree.dist, '--port', String(port), '--out', join(TMP, 'frames')], { stdio: 'ignore' });
const out = resolve(opt('out', join(TMP, 'out', tree.label))); mkdirSync(out, { recursive: true });
for (let i = 0; i < 50; i++) { try { await fetch(`http://127.0.0.1:${port}/`); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }

const session = `dwpolish-${process.pid}`;
let browser = null, code = 0;
const stop = async () => { await browser?.close(); server.kill(); };
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await stop(); process.exit(130); });

// one browser, N pages: every part's jobs share the same seats, so parts overlap without swamping the Mac
const N = Number(opt('pages', '3'));
let seats = N; const queue = [];
const seat = () => new Promise((r) => { if (seats > 0) { seats--; r(); } else queue.push(r); });
const leave = () => { const n = queue.shift(); if (n) n(); else seats++; };

const results = [];
try {
  browser = await openBrowser(session, `http://127.0.0.1:${port}/`, tree.dir);
  results.push(...await Promise.all(parts.map(async (part) => {
    const failed = [], t = Date.now();
    const C = {
      tree, out, quick: has('quick'), long: has('long'), page: (form, o) => browser.page(form, o),
      /** run fn over jobs on the shared seats; a job that throws is tried once more, then left out and named */
      each: (jobs, fn, label = String) => Promise.all(jobs.map(async (j) => {
        await seat();
        try { for (let k = 0; ; k++) { try { return await fn(j); } catch (e) { if (k) { failed.push(`${label(j)}: ${String(e).slice(0, 200)}`); return null; } } } } finally { leave(); }
      })),
    };
    try {
      const r = await part.run(C);
      writeFileSync(join(out, `part-${part.id}.json`), JSON.stringify({ commit: tree.label, id: part.id, ...r }, null, 1)); // a run cut short keeps what it had
      say(`${part.id} done`);
      return { id: part.id, title: part.title, wall: Math.round((Date.now() - t) / 1000), failed, ...r };
    } catch (e) { say(`${part.id} BROKE: ${e.stack ?? e}`); return { id: part.id, title: part.title, wall: Math.round((Date.now() - t) / 1000), failed: [...failed, String(e)], rows: [], unmeasured: [`Everything in "${part.title}": the part itself broke.`] }; }
  })));
} finally { await stop(); }

const skipped = PARTS.filter((p) => !results.some((r) => r.id === p.id)).map((p) => ({ id: p.id, title: p.title, long: !!p.long }));
// a saved report keeps the parts this run did not do, if they are of the same commit
const saved = opt('save', null), before = saved && existsSync(saved) ? JSON.parse(readFileSync(saved, 'utf8')) : null;
if (before?.commit === tree.label) for (const p of before.parts) if (!results.some((r) => r.id === p.id)) results.push(p);
results.sort((a, b) => a.id.localeCompare(b.id));
const data = { commit: tree.label, date: new Date().toISOString().slice(0, 10), quick: has('quick'), wall: Math.round((Date.now() - t0) / 1000), parts: results, skipped };
const basePath = opt('base', join(here, 'baseline/v2-b91469c.json'));
const base = existsSync(basePath) ? JSON.parse(readFileSync(basePath, 'utf8')) : null;
const save = opt('save', join(out, 'report.json'));
writeFileSync(save, JSON.stringify(data, null, 1) + '\n');
const md = markdown(data, base && base.commit !== data.commit ? base : null);
writeFileSync(save.replace(/\.json$/, '') + '.md', md);
console.log('\n' + md);
say(`wrote ${save}; pictures in ${out}`);
if (results.some((r) => r.failed.length || !r.rows.length)) code = 2;
else if (results.some((r) => r.rows.some((x) => x.pass === false))) code = 1;
process.exit(code);

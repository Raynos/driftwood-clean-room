#!/usr/bin/env node
// The whole road: the story bot (story.js, real key, mouse and touch events) from a fresh save, or from a save a run of
// this tool left, to the supper and the end card. Nothing is staged: no teleport, no forced tide, no gifts, and the
// weather comes when it will. The game runs on its own 60 Hz clock as fast as the Mac allows.
//   tools/slot.sh node tools/bots/road.mjs [--name r1] [--form desktop|portrait|landscape] [--seed 1] [--skill 0.6]
//       [--save tmp/road/r1/after-mq05_lamp.json] [--until mq09_gull] [--max 150] [--stuck 420] [--port 5587] [--ref work]
// Leaves in tmp/road/<name>/: run.log (the bot and all the player is told, in one line of time), ledger.json, a save after
// each quest (after-<id>.json), last.json (the newest save) and a frame at every step.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openBrowser } from '../polish/lib/chrome.mjs';
import { REPO, treeFor } from '../polish/lib/tree.mjs';
import { WATCH } from './watch.mjs';

const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const name = opt('name', 'run'), form = opt('form', 'desktop'), max = +opt('max', 150), port = +opt('port', 5587), until = opt('until', ''), stuck = +opt('stuck', 420);
const save = opt('save', '') ? readFileSync(opt('save', ''), 'utf8') : null;
const out = join(REPO, 'tmp/road', name); mkdirSync(out, { recursive: true });
const tree = await treeFor(opt('ref', 'work'));
// (another lane's server on this port would be played instead of this tree, and nothing would say so)
if (await fetch(`http://127.0.0.1:${port}/`).then(() => true, () => false)) { console.error(`port ${port} is taken: --port`); process.exit(2); }
const srv = spawn(process.execPath, [join(REPO, 'tools/media/serve.mjs'), '--dir', tree.dist, '--port', String(port), '--out', join(REPO, 'tmp/lab/frames')], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1500));
const B = await openBrowser('dwroad-' + process.pid, `http://127.0.0.1:${port}/`, tree.dir);

/** in the page: minutes, falls, levels and the longest time with nothing going on, for every quest */
const LEDGER = `(()=>{const g=__dw.game,P=g.player,S=g.systems,M=__dw.defs.main,L=window.__LEDGER={q:{},bosses:[],falls:[],waits:[],trace:[]};
const lvl=()=>g.progress.sheet.level,now=()=>M.find((d)=>g.quests.questState(d.id).state!=='done')?.id;
let a=P.pos.clone(),t=g.time,sig='',ev=0,far='';
for(const e of ['enemy:hit','enemy:telegraph','player:xp','player:damaged','interact','quest:complete','quest:start','trigger'])g.bus.on(e,()=>{ev++;});
let hit='';g.bus.on('player:damaged',(e)=>{const f=g.combat.enemies.find((x)=>x.id===e.fromId);hit=f?f.defId+':'+(f.atk?f.atk.id:'')+' L'+f.level:'the place itself';});
g.bus.on('player:death',()=>{const q=L.q[now()];if(q)q.falls++;L.falls.push([Math.round(g.time),now(),g.quests.questState(now()).step,lvl(),S.place?S.place.id:'',[P.pos.x,P.pos.y,P.pos.z].map(Math.round),hit]);});
g.bus.on('boss:start',(e)=>L.bosses.push({id:e.defId,q:now(),lvl:lvl(),t0:g.time,food:g.progress.count('coconut')}));
g.bus.on('boss:end',(e)=>{const b=L.bosses.filter((x)=>x.id===e.defId).pop();if(b){b.won=e.won;b.secs=Math.round(g.time-b.t0);b.hp=Math.round(100*g.progress.sheet.hp/g.progress.sheet.maxHp);b.ate=b.food-g.progress.count('coconut');}});
let tr=0;PK.each(()=>{if(g.time<tr)return;tr=g.time+4;const S=window.__sr,W=__dw.hud.ways,l=W&&W.legs&&W.legs[0];if(S)L.trace.push([Math.round(g.time),[P.pos.x,P.pos.y,P.pos.z].map((v)=>+v.toFixed(1)),P.mode,S.leg,S.state,W&&W.label,l&&l.kind,W&&[W.aim.x,W.aim.y,W.aim.z].map(Math.round),W&&Math.round(W.left),Math.round(P.hp)]);});
const seal=()=>{const s=g.time-t,q=L.q[now()];if(q&&s>q.wait){q.wait=Math.round(s);q.waitAt=far;}if(s>12)L.waits.push([Math.round(s),now(),far,[P.pos.x,P.pos.y,P.pos.z].map(Math.round)]);};
PK.each(()=>{const id=now();if(!id)return;const q=L.q[id]??={t0:g.time,lvl:lvl(),falls:0,wait:0,waitAt:'',food:g.progress.count('coconut'),purse:g.progress.sheet.dollars};q.t1=g.time;q.lvl1=lvl();
const busy=!!g.quests.dialog||S.dead||__dw.hud.cine||g.director.holds||g.paused,s=[g.quests.questState(id).step,busy,ev].join();
if(s!==sig||busy||a.distanceTo(P.pos)>1.5){if(g.time-t>3)seal();sig=s;a.copy(P.pos);t=g.time;}far=window.__sr?window.__sr.state:'';});
return 1;})()`;

const log = [], say = (s) => { log.push(s); console.log(s); writeFileSync(join(out, 'run.log'), log.join('\n') + '\n'); };
let bad = 1;
try {
  const p = await B.page(form, { seed: +opt('seed', 1) * 7919, save });
  // (the kit holds the storms off for its own counts: a player gets them)
  await p.eval('__dw.game.setPieces.storm.nextFront=240+Math.random()*240;1');
  await p.eval(LEDGER); await p.eval(WATCH.replace('t0=g.time', 't0=0'));
  await p.bot({ stuck, skill: +opt('skill', 0.6), wantDeath: false });
  say(`road ${name}: ${tree.label}, ${form}, seed ${opt('seed', 1)}, skill ${opt('skill', 0.6)}, from ${opt('save', 'a fresh save')}`);
  let nb = 0, nl = 0, prev = '', k = 0, fell = 0; const saved = new Set(), w0 = Date.now();
  const shot = (what) => p.shot(join(out, `${String(++k).padStart(3, '0')}-${what}.jpg`));
  for (;;) {
    const r = await p.eval(`(async()=>{const q=__sr.step,n=__LEDGER.falls.length;await PK.until(()=>__sr.step!==q||__sr.ending||__sr.stuck||__sr.reloadReq||__LEDGER.falls.length>n,4);
      return {t:__dw.game.time,step:__sr.step,state:__sr.state,ending:__sr.ending,stuck:__sr.stuck,reload:__sr.reloadReq,falls:__LEDGER.falls.length,b:__sr.log.slice(${nb}),l:__L.slice(${nl}),save:localStorage.getItem('driftwood-save-v3'),led:__LEDGER};})()`);
    nb += r.b.length; nl += r.l.length;
    for (const l of r.b) say('BOT ' + l.replace(/ \| wall \d+s/, '').slice(0, 260));
    // (a page of talk is typed out: only the whole of it is written down)
    r.l.forEach((l, i) => { const m = / PAGE: (.*)/.exec(l), n = / PAGE: (.*)/.exec(r.l[i + 1] ?? ''); if (!(m && n && n[1].startsWith(m[1]))) say('    ' + l.slice(0, 260)); });
    writeFileSync(join(out, 'trace.txt'), r.led.trace.map((t) => JSON.stringify(t)).join('\n')); delete r.led.trace;
    writeFileSync(join(out, 'ledger.json'), JSON.stringify(r.led, null, 1));
    if (r.save) {
      writeFileSync(join(out, 'last.json'), r.save);
      const Q = JSON.parse(r.save).quests?.quests ?? {};
      for (const id in Q) if (id.startsWith('mq') && Q[id].s === 'done' && !saved.has(id)) { saved.add(id); writeFileSync(join(out, `after-${id}.json`), r.save); }
    }
    if (r.falls > fell) { fell = r.falls; await shot('fell'); }
    if (r.step !== prev) { prev = r.step; await shot(r.step.replace(/[^\w]+/g, '_').slice(0, 60)); }
    const over = r.ending ? 'the ending' : r.stuck ? 'STUCK ' + r.stuck : r.reload ? 'WEDGED ' + r.reload : until && r.step.startsWith(until) ? 'reached ' + until
      : r.t > max * 60 ? `time ran out at ${r.step} / ${r.state}` : p.errors.some((e) => /CRASHED/.test(e)) ? 'crashed' : '';
    if (!over) continue;
    say(`=== ${over} at ${Math.round(r.t)} s, ${Math.round((Date.now() - w0) / 1000)} s of wall clock`);
    if (r.ending) for (const at of [4, 20, 30, 30, 30, 30]) { await p.call('secs', at); await shot('end'); } else await shot('stop');
    for (const l of await p.eval(`__L.slice(${nl})`)) say('    ' + l.slice(0, 260));
    bad = r.stuck || r.reload ? 1 : 0;
    const L = await p.eval('__LEDGER'), plan = await p.eval('Object.fromEntries(__dw.defs.main.map((q)=>[q.id,q.level]))');
    writeFileSync(join(out, 'trace.txt'), L.trace.map((t) => JSON.stringify(t)).join('\n')); delete L.trace;
    writeFileSync(join(out, 'ledger.json'), JSON.stringify(L, null, 1));
    say('| Quest           | Min  | Falls | Wait s | Level in / plan |');
    say('|-----------------|-----:|------:|-------:|----------------:|');
    for (const [id, q] of Object.entries(L.q)) say(`| ${id.padEnd(15)} | ${((q.t1 - q.t0) / 60).toFixed(1).padStart(4)} | ${String(q.falls).padStart(5)} | ${String(q.wait).padStart(6)} | ${(q.lvl + ' / ' + plan[id]).padStart(15)} |  ${q.waitAt}`);
    for (const b of L.bosses) say(`boss ${b.id} L${b.lvl}: ${b.won ? 'won' : 'lost'} in ${b.secs} s, ${b.hp}% left, ate ${b.ate} of ${b.food}`);
    for (const f of L.falls) say('fell ' + JSON.stringify(f));
    for (const w of L.waits) say('wait ' + JSON.stringify(w));
    for (const e of p.errors.slice(0, 8)) say('ERROR ' + e);
    break;
  }
} catch (e) { say('BROKE ' + e.stack); } finally { await B.close(); srv.kill(); }
process.exit(bad);

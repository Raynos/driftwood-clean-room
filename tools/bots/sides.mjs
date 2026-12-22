#!/usr/bin/env node
// Every side quest played from its giver and back by real key, mouse and touch events: the story bot
// (tools/bots/story.js) sent to one quest at a time in the polish run's browser. Staged: the main quests before
// it paid out, the hero at the quest's level some 25 m from the giver. Everything after that is played.
//   tools/slot.sh node tools/bots/sides.mjs [--form desktop|portrait] [--q sq_pincer,sq_gerald] [--max 900] [--port 5467] [--shots 1]
// Prints what the tracker, the notices, the speech and the purse did, with the game's clock and the place.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openBrowser } from '../polish/lib/chrome.mjs';
import { REPO, treeFor } from '../polish/lib/tree.mjs';

const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
/** quest: [the main quest the hero is on, level, clock hour] */
const STAGE = {
  sq_pincer: ['mq02_boat', 3, 9], sq_vistas: ['mq06_skimmer', 6, 9], sq_gerald: ['mq03_lighthouse', 5, 9], sq_tide_race: ['mq04_wreck', 5, 9],
  sq_ghost: ['mq06_skimmer', 6, 16], sq_emerald: ['mq07_below', 8, 9], sq_greatmaw: ['mq08_beacons', 9, 9], sq_skull: ['mq09_gull', 11, 9],
  sq_dim: ['mq10_maelstrom', 13, 9], sq_quarry: ['mq12_palace', 17, 9], sq_lastlight: ['mq12_palace', 17, 14], sq_mother: ['mq13_crown', 18, 9],
  sq_galerider: ['end', 20, 9], sq_rematch: ['end', 20, 9],
};
const form = opt('form', 'desktop'), want = opt('q', Object.keys(STAGE).join(',')).split(','), max = +opt('max', 900), port = +opt('port', 5467), shots = opt('shots', '1') !== '0';
const out = join(REPO, 'tmp/sides', form); mkdirSync(out, { recursive: true });
const tree = await treeFor('work');
const srv = spawn(process.execPath, [join(REPO, 'tools/media/serve.mjs'), '--dir', tree.dist, '--port', String(port), '--out', join(REPO, 'tmp/lab/frames')], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1500));
const B = await openBrowser('dwsides-' + process.pid, `http://127.0.0.1:${port}/`, tree.dir);

/** in the page: write down every change of what the player is told and given */
const WATCH = `(()=>{const g=__dw.game,L=window.__L=[],t0=g.time,last={};
const at=()=>{const p=g.player.pos;return Math.round(g.time-t0)+'s ['+[p.x,p.y,p.z].map((v)=>Math.round(v)).join(',')+' '+g.player.mode+']';};
const put=(k,v)=>{if(v===last[k])return;last[k]=v;if(v)L.push(at()+' '+k+': '+v);};
const txt=(s)=>[...document.querySelectorAll(s)].filter((e)=>e.offsetParent!==null&&getComputedStyle(e).visibility!=='hidden'&&+getComputedStyle(e).opacity>0.05).map((e)=>e.innerText.replace(/\\s+/g,' ').trim()).filter(Boolean).join(' | ');
let n=0;PK.each(()=>{if(++n%12)return;
put('TRACKER',txt('.tr').replace(/\\d+ ?m\\b/g,'#m'));put('SAID',txt('.said.on'));put('PROMPT',(()=>{const p=PK.prompt();return p?p.kind+' '+p.id+' "'+(p.text??p.label??p.verb??'')+'"':'';})());
put('NOTE',txt('.toasts > *'));put('BANNER',txt('.banner'));put('PURSE',g.progress.sheet.dollars+'$ L'+g.progress.sheet.level);
put('PAGE',txt('.dlg .tx'));put('PANEL',__dw.panels.kind??'');});
g.bus.on('player:death',()=>L.push(at()+' DIED'));g.bus.on('quest:complete',(e)=>L.push(at()+' COMPLETE '+e.id));return 1;})()`;

const rows = [];
try {
  for (const id of want) {
    const [mq, lvl, hour] = STAGE[id], log = [], say = (s) => { log.push(s); };
    let p;
    try {
      p = await B.page(form);
      await p.eval(`(async()=>{const A=MEDIA_ADAPTER,g=__dw.game;
        ${mq === 'end' ? "A.story('mq13_crown',99);g.quests.setFlag('ending_seen');" : `A.story('${mq}',0);`}A.level(${lvl});
        for(const s of ['driftSword','anchor','trident'])if(g.progress.has(s))g.progress.equip('melee',s);
        g.progress.give('coconut',5,true);A.hour(${hour});A._hour=null;await PK.run(60);
        const def=g.quests.defMap.get('${id}'),n=g.quests.npcs.find((x)=>x.id===def.giver);let to=null;
        for(const r of [25,20,15,10,6])for(let k=0;k<12&&!to;k++){const x=n.pos.x+Math.sin(k*.52)*r,z=n.pos.z+Math.cos(k*.52)*r,q=g.player.findOpenGround(x,n.pos.y+.5,z);if(q&&Math.abs(q.y-n.pos.y)<4&&Math.hypot(q.x-x,q.z-z)<1.5&&(q.y>0.6||q.y<-80))to=q.clone();}
        to??=n.pos;A.place(to.x,to.z,Math.atan2(n.pos.x-to.x,n.pos.z-to.z),to.y);window.__sideQuest='${id}';await PK.run(60);return 1;})()`);
      await p.eval(WATCH);
      await p.bot({ stuck: 1e9 });
      if (shots) await p.eval('window.__srNoShots=false;1');
      let k = 0, prev = '';
      for (let t = 0; t < max; t += 3) {
        const r = await p.eval(`(async()=>{await PK.until(()=>__sr.shotReq||__sr.done,3);return {shot:__sr.shotReq,done:__sr.done,step:__sr.step,state:__sr.state,story:(PK.prompt()||{}).kind};})()`);
        if (r.shot) { await p.shot(join(out, `${id}-${++k}-${r.shot}.jpg`)); await p.eval('__sr.shotReq=null;1'); }
        else if (shots && r.step !== prev) { prev = r.step; await p.shot(join(out, `${id}-${++k}-${r.step.replace(/[^\w]+/g, '_').slice(0, 50)}.jpg`)); }
        if (r.done) break;
      }
      await p.call('secs', 5); if (shots) await p.shot(join(out, `${id}-${++k}-end.jpg`));
      const R = await p.eval(`({done:__sr.done,t:Math.round(__dw.game.time),deaths:__sr.deaths,L:__L,log:__sr.log,state:__sr.state,step:__sr.step,notes:__sr.notes})`);
      say(`=== ${id} (${form}) ${R.done ? 'DONE' : 'NOT DONE at ' + R.step + ' / ' + R.state}, ${R.deaths} deaths, errors ${p.errors.length}`);
      for (const l of R.L) say('  ' + l); say('  -- bot'); for (const l of R.log.slice(-60)) say('  ' + l.slice(0, 240)); for (const e of p.errors.slice(0, 5)) say('  ERROR ' + e);
      rows.push(log[0]);
    } catch (e) { say(`=== ${id} BROKE ${e.stack}`); rows.push(log.at(-1).slice(0, 300)); } finally { await p?.close(); }
    writeFileSync(join(out, id + '.log'), log.join('\n') + '\n'); console.log(rows.at(-1));
  }
} finally { await B.close(); srv.kill(); }

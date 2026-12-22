// Follow the tracker through one quest step and print what it said and where the hero was, to see why the routes
// part lost its way:  tools/slot.sh node tools/polish/trace.mjs mq03_lighthouse 3 [every N frames=30] [lines=60]
import { spawn } from 'node:child_process';
import { treeFor } from './lib/tree.mjs'; import { openBrowser } from './lib/chrome.mjs';
const tree = await treeFor('work'), port = 5466, [q, i, every = 30, max = 60] = process.argv.slice(2);
const srv = spawn(process.execPath, ['tools/media/serve.mjs', '--dir', tree.dist, '--port', String(port), '--out', 'tmp/lab/frames'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1500));
const B = await openBrowser('dwtrace-' + process.pid, `http://127.0.0.1:${port}/`, tree.dir);
try {
  const p = await B.page('landscape');
  await p.eval(`(()=>{const g=__dw.game;window.__T=[];let n=0;PK.each(()=>{if(++n%${every})return;const W=__dw.hud.ways,P=g.player,l=W?.legs?.[0];__T.push([P.pos.toArray().map((v)=>+v.toFixed(1)).join(','),P.mode,W?.label??'-',W?.aim?.toArray().map((v)=>+v.toFixed(1)).join(','),l?W.ways.onLeg(l,P.pos):'-',+Math.hypot(P.vel.x,P.vel.z).toFixed(1)].join(' | '))})})()`);
  await p.eval('__T.length=0;1');
  const r = await p.call('stepRoute', q, +i); console.log(JSON.stringify(r).slice(0, 300));
  console.log((await p.eval(`__T.slice(0,${max})`)).join('\n'));
  console.log(await p.eval(`JSON.stringify(__dw.hud.ways.legs?.map((l)=>[l.way.id,l.path.map((v)=>v.toArray().map(Math.round))]))`));
} catch (e) { console.log('BROKE', e.stack); } finally { await B.close(); srv.kill(); }

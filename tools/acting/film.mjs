#!/usr/bin/env node
// Every cutscene, filmed in the running game: a frame each half second or so, on a sheet, with the time and the shot on it.
//   tools/slot.sh node tools/acting/film.mjs [ids...] [--form desktop,portrait] [--every 1] [--from 0] [--to 99] [--url http://localhost:5495/] [--out dir]
// Needs a dev server (or any served build) at --url. The scenes and where each is staged are below.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { FORMS, openBrowser } from '../polish/lib/chrome.mjs';
import { REPO } from '../polish/lib/tree.mjs';

const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv.splice(i, 2)[1]; };
const forms = opt('form', 'desktop,portrait').split(','), every = +opt('every', 1), from = +opt('from', 0.3), to = +opt('to', 99), url = opt('url', 'http://localhost:5495/'), out = opt('out', join(REPO, 'tmp/acting')), js = opt('js', ''), big = +opt('scale', 1);
FORMS.desktop = { ...FORMS.desktop, w: 1200 * big, h: 750 * big }; // (the desktop tier, small enough to look at many)
mkdirSync(out, { recursive: true });
const STAGE = `(()=>{const g=__dw.game,A=MEDIA_ADAPTER,D=-84,st=(x,z,tx,tz,y=null,f=400)=>A.place(x,z,Math.atan2(tx-x,tz-z),y,f),T=(id,s)=>PK.story(id,typeof s==='string'?PK.bossStep(id,s):s),ev=(k,id)=>g.bus.emit(k,{id});
const boss=(k,x,z,o)=>{const e=A.spawn(k,x,z,o);return e;};
window.FILM={
 sail_in:async()=>{__dw.scene('intro');},
 launch:async()=>{await T('mq02_boat',9);A.clear();if(!g.systems.sailing)A.sail(-49,124,0.9);await PK.secs(1);__dw.scene('mq02.scene');},
 sea_leaves:async()=>{await T('mq04_wreck',0);A.tide(0.4);st(-122.5,84,-172,52);await PK.secs(1.5);__dw.scene('mq04.scene');},
 the_beam:async()=>{await T('mq05_lamp',1);st(-120.5,-135.5,-125,-142);await PK.secs(1.5);g.quests.setFlag('lighthouse_lit');__dw.scene('mq05.scene');},
 freed:async()=>{await T('mq06_skimmer',1);A.place(66,42,0,-8);await PK.secs(1.5);__dw.scene('mq06.scene');},
 another_sky:async()=>{await T('mq07_below',1);const p=window.AT??[-74,86];st(p[0],p[1],-78,92,null,D);await PK.secs(1.5);__dw.scene('mq07.scene');},
 somebody:async()=>{await T('mq08_beacons',1);st(-30,150,0,0,null,D);await PK.secs(1.5);g.quests.flagSet.delete('scene_somebody');__dw.scene('mq08.scene');},
 broadside:async()=>{await T('mq09_gull',0);const G=g.setPieces.gull;A.sail(G.pos.x+45,G.pos.z+20,0);await PK.secs(1);__dw.scene('mq09.scene');},
 the_crown:async()=>{await T('mq13_crown',1);g.quests.setFlag('lanterns_lit');st(0.5,6,0,0,null,D);await PK.secs(2);__dw.scene('mq13.scene');},
 supper:async()=>{await T('mq13_crown',1);st(-62,112,-70,101);await PK.secs(2);g.quests.setFlag('scene_the_crown');ev('trigger','ending');await PK.until(()=>g.director.scene==='supper',30);},
 boss_rustjaw:async()=>{await T('mq04_wreck','rustjaw');A.tide(0.5);await PK.secs(2);st(-165,58,-172,52,-2.5);await PK.until(()=>{PK.push(-172,52);return g.combat.activeBoss;},20);PK.let_go();},
 boss_captainScuttle:async()=>{await T('mq09_gull',1);A.level(12);const G=g.setPieces.gull,h=G.helm;A.place(h.x,h.z,G.yaw+Math.PI,h.y+0.2,h.y+3);await PK.until(()=>g.director.scene?.startsWith('boss_'),15);},
 boss_admiralMaw:async()=>{await T('mq10_maelstrom','admiralMaw');st(140,-152,140,-145,-120,-115);boss('admiralMaw',140,-139,{y:-120});await PK.until(()=>g.director.scene?.startsWith('boss_'),15);},
 boss_emberTyrant:async()=>{await T('mq11_ember',0);st(213,12,213,5);boss('emberTyrant',213,3);await PK.until(()=>g.director.scene?.startsWith('boss_'),15);},
 boss_pearlWarden:async()=>{await T('mq12_palace','pearlWarden');const y=A.ground(165,165,-100)+6;A.place(165,155,0,y);boss('pearlWarden',165,171,{y});await PK.until(()=>g.director.scene?.startsWith('boss_'),15);},
 hunger_dais:async()=>{await T('mq13_crown',3);A.place(0.5,1.6,Math.PI,null,D);g.combat.startFinale();await PK.until(()=>g.director.scene,15);},
 hunger_comes:async()=>{await T('mq13_crown',3);A.place(0,30,Math.PI,null,D);g.combat.startFinale();await PK.until(()=>g.director.scene,15);},
};return Object.keys(FILM);})()`;
// (the page loads by the real clock: under the kit's fast one 12 s of waiting for a file pass in two, and V2's figures come out)
const NOHMR = `setTimeout(()=>{if(window.__media)__media.fast=false},0);{const W=WebSocket;window.WebSocket=function(u,p){return String(p).startsWith('vite')?{addEventListener(){},send(){},close(){},readyState:0}:new W(u,p)};}`;
const B = await openBrowser('dwacting-' + process.pid, url, REPO);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await B.close(); process.exit(130); });
const film = async (form, id) => {
  const p = await B.page(form, { early: NOHMR });
  try {
    await p.eval('if(window.__media)__media.fast=true;1'); await p.eval(STAGE); await p.eval(`MEDIA_ADAPTER.god(true);g=__dw.game;1`).catch(() => {});
    if (js) await p.eval(js);
    // (everybody's files are here before the lens is on them)
    await p.eval(`FILM['${id}']().then(()=>1)`);
    const pics = []; let n = 0;
    for (;;) {
      const s = await p.eval(`(()=>{const d=__dw.game.director;return d.playing&&{t:d.time,L:d.playing.length,id:d.scene,shot:[...d.playing.shots].reverse().find(s=>s.t<=d.time)?.name,line:d.sub?.line??''}})()`);
      if (!s || s.t > to) break;
      if (s.t >= from) {
        const f = join(out, `${id}-${form}-${String(n++).padStart(2, '0')}.jpg`);
        const at = await p.eval(`(()=>{const c=__dw.gfx.camera.position;return [(__dw.game.hero.act?'':'(V2 KIT) ')+(PK.inside(c)??''),c.toArray().map(v=>+v.toFixed(1)).join(' ')]})()`);
        await p.shot(f, 84, 'still');
        execFileSync('magick', [f, '-gravity', 'northwest', '-fill', 'white', '-undercolor', '#000a', '-pointsize', '15', '-font', '/System/Library/Fonts/Supplemental/Arial.ttf', '-annotate', '+4+4', ` ${s.id} ${s.t.toFixed(1)}/${s.L} ${s.shot} ${s.line} ${at[0] ? (at[0].startsWith('(V2') ? '' : 'INSIDE ') + at[0] : ''}`, f]);
        pics.push(f);
      }
      await p.eval(`PK.secs(${s.t < from ? Math.max(0.05, Math.min(from - s.t, 1)) : every})`);
    }
    if (pics.length) { const file = join(out, `${id}-${form}.jpg`); execFileSync('magick', ['montage', ...pics, '-geometry', (form === 'desktop' ? '600x375' : '300x') + '+3+3', '-tile', form === 'desktop' ? '3x' : '6x', '-background', '#222', '-quality', '86', file]); console.log(file, pics.length); if (!process.env.KEEP) pics.forEach((f) => rmSync(f)); } else console.log(id, form, 'DID NOT PLAY');
    if (p.errors.length) console.log(id, form, 'errors', p.errors.slice(0, 3));
  } catch (e) { console.log(id, form, 'FAILED', String(e).slice(0, 300)); } finally { await p.close(); }
};
try {
  const all = readFileSync(new URL(import.meta.url), 'utf8').match(/^ (\w+):async/gm).map((m) => m.trim().split(':')[0]);
  const ids = argv.length ? argv : all;
  const jobs = ids.flatMap((id) => forms.map((f) => [f, id])), next = async () => { for (let j; (j = jobs.shift());) await film(...j); };
  await Promise.all(Array.from({ length: +(process.env.PAGES ?? 3) }, next));
} finally { await B.close(); }

#!/usr/bin/env node
// Conversations, filmed: each page of a talk with each of the people named, on a sheet, with who speaks, whose face the lens
// is on, whether the mouth moves, and how far Kit was moved by coming in and going out.
//   tools/slot.sh node tools/acting/talk.mjs [npc...] [--form desktop,portrait] [--pages 5]
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { FORMS, openBrowser } from '../polish/lib/chrome.mjs';
import { REPO } from '../polish/lib/tree.mjs';

const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv.splice(i, 2)[1]; };
const forms = opt('form', 'desktop,portrait').split(','), max = +opt('pages', 5), url = opt('url', 'http://localhost:5495/'), out = opt('out', join(REPO, 'tmp/acting'));
FORMS.desktop = { ...FORMS.desktop, w: 1200, h: 750 };
mkdirSync(out, { recursive: true });
// who, and the chapter they are met in
const WHO = { nana: ['mq05_lamp', 0], pip: ['mq02_boat', 0], fitch: ['mq05_lamp', 0], odessa: ['mq04_wreck', 0], tully: ['mq04_wreck', 0], barnaby: ['mq04_wreck', 0], margo: ['mq04_wreck', 0], wren: ['mq06_skimmer', 0], teo: ['mq06_skimmer', 0], hollis: ['mq06_skimmer', 0], lumen: ['mq08_beacons', 0], mote: ['mq08_beacons', 0], dim: ['mq08_beacons', 0], marin: ['mq13_crown', 9] };
const NOHMR = `{const W=WebSocket;window.WebSocket=function(u,p){return String(p).startsWith('vite')?{addEventListener(){},send(){},close(){},readyState:0}:new W(u,p)};}`;
const B = await openBrowser('dwtalk-' + process.pid, url, REPO);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await B.close(); process.exit(130); });
const film = async (form, id) => {
  const p = await B.page(form, { early: NOHMR }), pics = []; let n = 0;
  const snap = async (tag) => {
    const f = join(out, `talk-${id}-${form}-${n++}.jpg`);
    const m = await p.eval(`(()=>{const g=__dw.game,s=g.actors.speaking,v=g.quests.dialog;return (v?(v.who??v.npcId)+(v.voice?' '+v.voice:''):'-')+' | mouth '+(s?(s.id||'kit')+':'+s.shape:'shut')})()`);
    await p.shot(f, 84, 'still');
    execFileSync('magick', [f, '-gravity', 'northwest', '-fill', 'white', '-undercolor', '#000a', '-pointsize', '15', '-font', '/System/Library/Fonts/Supplemental/Arial.ttf', '-annotate', '+4+4', ` ${tag} ${m}`, f]); pics.push(f);
  };
  try {
    const [q, s] = WHO[id];
    await p.eval(`MEDIA_ADAPTER.god(true);PK.story('${q}',${s}).then(()=>1)`).catch(() => {});
    await p.eval(`(async()=>{const g=__dw.game,A=MEDIA_ADAPTER,n=g.quests.npcs.find(n=>n.id==='${id}');n.visible=true;const y=n.yaw??0,x=n.pos.x+Math.sin(y)*2.2,z=n.pos.z+Math.cos(y)*2.2;A.place(x,z,y+Math.PI,n.pos.y+0.3,n.pos.y+2);A.clear?.();await PK.secs(3);while(g.director.playing){g.director.stop('skipped');await PK.secs(0.4);}A.place(x,z,y+Math.PI+0.9,n.pos.y+0.3,n.pos.y+2);await PK.secs(0.8);while(g.director.playing){g.director.stop('skipped');await PK.secs(0.4);}A.place(x,z,y+Math.PI+0.9,n.pos.y+0.3,n.pos.y+2);await PK.secs(0.3);window.P0=g.player.pos.clone();return 1})()`);
    await snap('before');
    await p.eval(`(async()=>{__dw.game.quests.talk('${id}');await PK.secs(0.25);return 1})()`); await snap('in 0.25');
    let pages = 0;
    for (; pages < max; pages++) {
      await p.eval('PK.secs(0.9)'); await snap('page ' + (pages + 1));
      const more = await p.eval(`(()=>{const g=__dw.game,v=g.quests.dialog;if(!v||v.options.length!==1||v.options[0].text!=='Next')return false;g.quests.choose(0);return true})()`);
      if (!more) break;
    }
    await p.eval(`(async()=>{__dw.game.quests.endTalk();await PK.secs(0.15);return 1})()`); await snap('out 0.15');
    await p.eval('PK.secs(0.8)'); await snap('out 1');
    const moved = await p.eval(`+__dw.game.player.pos.distanceTo(P0).toFixed(3)`);
    const file = join(out, `talk-${id}-${form}.jpg`); execFileSync('magick', ['montage', ...pics, '-geometry', (form === 'desktop' ? '600x375' : '300x') + '+3+3', '-tile', form === 'desktop' ? '3x' : '6x', '-background', '#222', '-quality', '86', file]); pics.forEach((f) => rmSync(f));
    console.log(file, pics.length, 'moved', moved, p.errors.slice(0, 2));
  } catch (e) { console.log(id, form, 'FAILED', String(e).slice(0, 300)); } finally { await p.close(); }
};
try {
  const ids = argv.length ? argv : Object.keys(WHO), jobs = ids.flatMap((id) => forms.map((f) => [f, id])), next = async () => { for (let j; (j = jobs.shift());) await film(...j); };
  await Promise.all(Array.from({ length: +(process.env.PAGES ?? 3) }, next));
} finally { await B.close(); }

#!/usr/bin/env node
// Every activity that is not a quest, done once by real key, mouse and touch events: the story bot's hands
// (tools/bots/story.js) on an errand of its own. Staged: the story done so far, the hour, the tide, the hero some
// way off, and for a happening the start of it. Everything after that is played.
//   tools/slot.sh node tools/bots/activities.mjs [--form desktop|portrait] [--a race,storm] [--port 5467]
// Prints what the notices, the tracker, the prompts and the purse did, as sides.mjs does.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openBrowser } from '../polish/lib/chrome.mjs';
import { REPO, treeFor } from '../polish/lib/tree.mjs';
import { WATCH } from './watch.mjs';

const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };

/** use each of these in turn, then stand about long enough to see what it paid */
const use = (...ids) => `(b)=>{const M=window.__m??={i:0,t:0};const ids=${JSON.stringify(ids)};if(M.i>=ids.length){b.IN.release();return b.g.time-M.t>6;}
  const it=b.g.quests.interactables.find((x)=>x.id===ids[M.i]);if(!M.on){M.on=1;b.g.bus.on('interact',(e)=>{if(e.id===ids[M.i]){M.i++;M.t=b.g.time;}});}
  b.goUse([it.id]);}`;
/** go where the happening says it is and beat what it brought, till it is over */
const fight = `(b)=>{const h=b.g.quests.happening,M=window.__m??={t:0};if(!h){b.IN.release();M.t||=b.g.time;return b.g.time-M.t>7;}
  const f=b.g.combat.enemies.filter((e)=>b.alive(e)&&Math.hypot(e.pos.x-h.x,e.pos.z-h.z)<h.r+10).sort((x,y)=>b.d2(x.pos,b.P.pos)-b.d2(y.pos,b.P.pos))[0];
  if(f){if(!b.fightStep([f.defId]))b.goTo(f.pos,{r:2});}else b.goTo({x:h.x,y:b.P.pos.y,z:h.z},{r:4});}`;
/** sail for wherever the happening's own mark is */
const sail = `(b)=>{const h=b.g.quests.happening,M=window.__m??={t:0};if(!h){b.IN.release();M.t||=b.g.time;return b.g.time-M.t>7;}
  if(!b.S.sailing)return void b.boardBoat(null);b.steer(h.x,h.z,{r:0.5});}`;
const start = (id, site) => `g.quests.hap.start('${id}'${site ? `,'${site}'` : ''});`;

/** id: [main quest the hero is on, level, hour, tide phase or null, where the hero stands [x, z, y?] or 'sail', what is started, the errand] */
const ACTS = {
  chest: ['mq03_lighthouse', 4, 9, 0.05, [-66, 32], '', use('chest_nest')],
  finds: ['mq03_lighthouse', 4, 9, 0.05, [-100, 100], '', use('bottle_01', 'shell_01')],
  vista: ['mq05_lamp', 6, 9, 0.05, [-120, -118], '', use('vista_lighthouse')],
  bell: ['mq05_lamp', 6, 9, 0.05, [-112, 92], '', use('bell_sands')],
  zip: ['mq05_lamp', 6, 9, 0.05, [-84, 84], '', use('zip_palms')],
  cache: ['mq08_beacons', 11, 9, 0.05, [-146, -26, -200], '', use('cache_falls')],
  lift: ['mq08_beacons', 11, 9, 0.05, [-80, 95, -168], '', use('campfire_lanternroot')],
  board: ['mq03_lighthouse', 4, 9, 0.05, [-60, 116], "for(let i=0;i<8;i++)g.bus.emit('enemy:death',{id:900000+i,defId:'sandCrab',pos:g.player.pos.clone(),level:2,rare:false,elite:false,boss:false});", use('board_camp')],
  race: ['mq06_skimmer', 7, 9, 0.05, 'sail:-52,150', start('flying_fish_race', 'south'), sail],
  storm: ['mq06_skimmer', 7, 12, 0.05, 'sail:60,150', start('storm_front'), sail],
  dig: ['mq05_lamp', 6, 9, 0.5, [-118, 80], start('low_tide_dig', 'sands'), `(b)=>{const h=b.g.quests.happening,M=window.__m??={t:0};if(!h){M.t||=b.g.time;b.IN.release();return b.g.time-M.t>7;}b.goUse(['dig_sands_1','dig_sands_2','dig_sands_3','dig_sands_4']);}`],
  raid: ['mq03_lighthouse', 4, 9, 0.05, [-84, 118], start('pirate_raid', 'camp'), fight],
  frenzy: ['mq02_boat', 2, 9, 0.05, [-84, 118], start('feeding_frenzy', 'camp_gulls'), fight],
  ghosts: ['mq05_lamp', 6, 22, 0.05, [-100, 104], start('ghost_tide', 'driftwood_west'), fight],
  whale: ['mq08_beacons', 11, 9, 0.05, [-80, 95, -168], start('whale_song'), `(b)=>{const h=b.g.quests.happening,M=window.__m??={t:0};if(!h){M.t||=b.g.time;b.IN.release();return b.g.time-M.t>7;}
    const c=b.g.quests.interactables.find((x)=>x.id==='whale_cache');if(c&&c.visible&&!c.used)return void b.goUse(['whale_cache']);b.goTo({x:h.x,y:b.P.pos.y,z:h.z},{r:5});}`],
};
// the rest of the happenings' places, each at the level that meets it: --a ghosts@lastlight
const SITES = {
  ghosts: ['ghost_tide', 22, 0.05, { lighthouse_south: ['mq05_lamp', 6, -146, -106], shoals_islet: ['mq05_lamp', 6, -78, -44], stiltwick_beach: ['mq06_skimmer', 7, -222, -8], mossback_beach: ['mq07_below', 9, -14, 184], port_beach: ['mq07_below', 9, 16, -198], ember_beach: ['mq11_ember', 14, 156, 22], lastlight: ['mq12_palace', 17, 219, 215] }],
  raid: ['pirate_raid', 9, 0.05, { stiltwick: ['mq05_lamp', 6, -214, -10], port: ['mq07_below', 9, 12, -206], lanternroot: ['mq08_beacons', 13, -90, 85, -168] }],
  frenzy: ['feeding_frenzy', 9, 0.05, { dune_moths: ['mq08_beacons', 11, -25, 165, -168], ember_hawks: ['mq11_ember', 14, 158, 24], quarry_wisps: ['mq12_palace', 17, 190, -200, -190] }],
};
for (const [act, [id, hour, tide, at]] of Object.entries(SITES)) for (const [site, [mq, lvl, x, z, y]] of Object.entries(at)) ACTS[`${act}@${site}`] = [mq, lvl, hour, tide, y ? [x, z, y] : [x, z], start(id, site), fight];
ACTS['ghosts@high'] = ['mq05_lamp', 6, 22, 0.05, [-100, 104], start('ghost_tide', 'driftwood_west'), fight];
ACTS['dig@shoals'] = ['mq05_lamp', 6, 9, 0.5, [-73, -45], start('low_tide_dig', 'shoals'), ACTS.dig[6].replace(/dig_sands/g, 'dig_shoals')];
ACTS['race@west'] = ['mq06_skimmer', 7, 9, 0.05, 'sail:-104,56', start('flying_fish_race', 'west'), sail];
ACTS['race@north'] = ['mq07_below', 9, 9, 0.05, 'sail:-62,-138', start('flying_fish_race', 'north'), sail];
// every other line, lift and the vents: --a zip@ember
for (const [z, [x, y, lvl]] of Object.entries({ lookout: [-97, 84, 6], lighthouse: [-124, -132, 6], ember: [205, 6, 14], stormwatch: [-207, -209, 14], mossback: [6, 204, 9] }))
  ACTS[`zip@${z}`] = [lvl > 9 ? 'mq11_ember' : 'mq06_skimmer', lvl, 9, 0.05, [x, y], '', use(`zip_${z}`)];
for (const [l, [x, z]] of Object.entries({ driftwood: [-60, 98], ember: [148, 21], lighthouse: [-133, -114] })) ACTS[`lift@${l}`] = ['mq11_ember', 14, 9, 0.05, [x, z], `for(const f of ['lift_driftwood','lift_ember','lift_lighthouse'])g.quests.setFlag(f);`, use(`lift_${l}_top`, `lift_${l}_bottom`)];

const form = opt('form', 'desktop'), want = opt('a', Object.keys(ACTS).join(',')).split(','), port = +opt('port', 5467), max = +opt('max', 260);
const out = join(REPO, 'tmp/acts', form); mkdirSync(out, { recursive: true });
const tree = await treeFor('work');
const srv = spawn(process.execPath, [join(REPO, 'tools/media/serve.mjs'), '--dir', tree.dist, '--port', String(port), '--out', join(REPO, 'tmp/lab/frames')], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1500));
const B = await openBrowser('dwacts-' + process.pid, `http://127.0.0.1:${port}/`, tree.dir);
try {
  for (const id of want) {
    const [mq, lvl, hour, tide, from, begin, errand] = ACTS[id], log = [], say = (s) => log.push(s);
    let p;
    try {
      p = await B.page(form);
      const stand = typeof from === 'string' ? `A.sail(${from.slice(5)},0);` : `{const q=g.player.findOpenGround(${from[0]},${from[2] ?? `g.world.terrain.upperAt(${from[0]},${from[1]})`}+1,${from[1]});A.place(q?.x??${from[0]},q?.z??${from[1]},0,q?.y??null);}`;
      await p.eval(`(async()=>{const A=MEDIA_ADAPTER,g=__dw.game;A.story('${mq}',0);A.level(${lvl});for(const s of ['driftSword','anchor','trident'])if(g.progress.has(s))g.progress.equip('melee',s);
        g.progress.give('coconut',5,true);A.hour(${hour});A._hour=null;await PK.run(60);${stand}
        ${tide === null ? '' : `g.world.env.tidePhase=${tide};`}await PK.run(60);g.director?.stop?.('skip');return 1;})()`);
      await p.eval(WATCH);
      await p.eval(`(()=>{const g=__dw.game;${begin}window.__errand=${errand};return 1;})()`);
      await p.bot({ stuck: 1e9 });
      let k = 0, seen = 0;
      for (let t = 0; t < max; t += 2) {
        const r = await p.eval(`(async()=>{await PK.until(()=>__sr.shotReq||__sr.done,2);if(__sr.shotReq)__sr.shotReq=null;return {done:__sr.done,n:__L.filter((l)=>/ (NOTE|BANNER|SAID):/.test(l)).length};})()`);
        if (r.n > seen && k < 14) { seen = r.n; await p.shot(join(out, `${id}-${++k}.jpg`)); }
        if (r.done) break;
      }
      const R = await p.eval('({done:__sr.done,L:__L,log:__sr.log,state:__sr.state,notes:__sr.notes})');
      say(`=== ${id} (${form}) ${R.done ? 'DONE' : 'NOT DONE: ' + R.state}, errors ${p.errors.length}`);
      for (const l of R.L) say('  ' + l); say('  -- bot'); for (const l of R.log.slice(-25)) say('  ' + l.slice(0, 200)); for (const e of p.errors.slice(0, 5)) say('  ERROR ' + e);
    } catch (e) { say(`=== ${id} BROKE ${e.stack}`); } finally { await p?.close(); }
    writeFileSync(join(out, id + '.log'), log.join('\n') + '\n'); console.log(log[0].slice(0, 300));
  }
} finally { await B.close(); srv.kill(); }

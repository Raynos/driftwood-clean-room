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
  board: ['mq03_lighthouse', 4, 9, 0.05, [-60, 116], "for(let i=0;i<8;i++)g.bus.emit('enemy:death',{id:900000+i,defId:'sandCrab',pos:g.player.pos.clone(),level:2,rare:false,elite:false,boss:false});const ck=setInterval(()=>{const c=[...document.querySelectorAll('.rr .sbtn')].find((e)=>e.offsetParent);if(!c)return;clearInterval(ck);const r=c.getBoundingClientRect(),o={bubbles:true,cancelable:true,pointerId:1,pointerType:'mouse',clientX:r.x+r.width/2,clientY:r.y+r.height/2};__L.push('claim '+c.textContent+' purse '+g.progress.dollars);c.dispatchEvent(new PointerEvent('pointerdown',o));c.dispatchEvent(new PointerEvent('pointerup',o));c.dispatchEvent(new MouseEvent('click',o));setTimeout(()=>{__L.push('purse now '+g.progress.dollars);document.querySelector('.panel .x,.close')?.click();__dw.ui?.close?.();},900);},400);", use('board_camp')],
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
  frenzy: ['feeding_frenzy', 9, 0.05, { dune_moths: ['mq08_beacons', 11, -25, 165, -168], ember_hawks: ['mq11_ember', 14, 158, 24], quarry_wisps: ['mq12_palace', 17, 204, -120, -205] }],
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
// the toys that carry you, with the hands off: a riser, a current, the vents
const ride = (hold, done) => `(b)=>{const M=window.__m??={t:0},p=b.P.pos;b.IN.stick(0,0);b.IN.hold('dive',${hold});if((M.n=(M.n||0)+1)%30===0)b.say('at '+[p.x,p.y,p.z].map(Math.round)+' '+b.P.mode);if(${done})M.t||=b.g.time;return M.t&&b.g.time-M.t>3;}`;
ACTS['riser@palace'] = ['mq13_crown', 18, 9, 0.05, [152, 158, -243], '', ride('false', 'p.y>-9')];
ACTS['riser@throne'] = ['mq08_beacons', 11, 9, 0.05, [0, -74, -194], '', `(b)=>{const M=window.__m??={t:0};if(b.P.pos.y<-190)b.goTo({x:0,y:-197.6,z:-68},{r:0.3});else b.IN.release();if(b.P.pos.y>-79)M.t||=b.g.time;return M.t&&b.g.time-M.t>3;}`];
ACTS.current = ['mq13_crown', 18, 9, 0.05, [162.5, 165, -8], '', ride('p.y>-14', 'p.y<-205')];
ACTS.vents = ['mq11_ember', 14, 9, 0.05, [150, 25], '', `(b)=>{const M=window.__m??={t:0};if(b.P.pos.y>215&&b.P.grounded)M.t||=b.g.time;else if(!M.t)b.goTo({x:207,y:219,z:4},{r:3});if(M.t)b.IN.release();return M.t&&b.g.time-M.t>3;}`];
ACTS.current[5] = 'g.player.teleport(162.5,-8,165,0);';
// a harpoon haul with the bot's own mouse: draw, look at the highest wall in sight that way, fire, and stand up there
ACTS.haul = ['mq06_skimmer', 7, 9, 0.05, [-80, 66], "g.progress.give('harpoon',1,true);g.progress.equip('ranged','harpoon');", `(b)=>{const M=window.__m??={t:0,n:0},g=b.g,P=b.P;b.IN.stick(0,0);M.n++;
  if(M.shot){if(P.mode==='grapple')M.flew=1;if(M.flew&&P.mode==='ground'&&!M.t){M.t=g.time;b.say('landed +'+(P.pos.y-M.y).toFixed(1)+' for an aim of +'+(M.aim.y-M.y).toFixed(1));}return M.t&&g.time-M.t>3;}
  if(!M.aim){const x=P.pos.x,y=P.pos.y,z=P.pos.z;for(let e=0.2;e<1.3;e+=0.03){const h=g.world.solids.raycast(x,y+1.6,z,0,Math.sin(e),Math.cos(e),46);if(h&&h.dist>6)M.aim={x:h.x,y:h.y,z:h.z};}M.y=y;if(!M.aim){b.say('no wall');return true;}}
  if(!g.actions.aimMode){if(M.n%30===1)b.IN.key('KeyF');return;}
  const e=g.cam.eyePos,dx=M.aim.x-e.x,dy=M.aim.y-e.y,dz=M.aim.z-e.z,yaw=Math.atan2(dx,dz),pit=Math.atan2(dy,Math.hypot(dx,dz));let d=yaw-g.cam.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));const q=pit-g.cam.pitch;
  if(M.n%6)return;if(M.n%60===0)b.say('aim off by '+d.toFixed(2)+' '+q.toFixed(2)+' at '+Math.round(P.pos.x)+','+Math.round(P.pos.z));
  if(Math.abs(d)>0.03||Math.abs(q)>0.09){if(Math.abs(d)>0.03)b.IN.turn(d);b.IN.tilt(pit);}else{b.IN.tap('fire');M.shot=g.time;b.say('fired');}}`];
// Wren's race from the bell on: ring it, then the three oysters it bares
ACTS.tiderace = ['mq05_lamp', 6, 9, 0.05, [-222, -4], "g.quests.start(g.quests.defMap.get('sq_tide_race'));g.quests.track('sq_tide_race');", use('bell_stiltwick', 'oyster_1', 'oyster_2', 'oyster_3')];
// the Gale-Rider: her quest, whatever storm it brings by itself, and the mark on it sailed to
ACTS.rider = ['mq13_crown', 20, 12, 0.05, 'sail:60,150', "g.quests.start(g.quests.defMap.get('sq_galerider'));g.quests.track('sq_galerider');", `(b)=>{const M=window.__m??={t:0,k:0},g=b.g,S=g.quests.hap.storm(),e=g.combat.enemies.find((q)=>q.defId==='galeRider');
  if(e&&!b.alive(e)||g.quests.questState('sq_galerider').state==='ready'){b.IN.release();if(!M.t){M.t=g.time;b.say('the rider is down');}return g.time-M.t>6;}
  if(g.time-M.k>8){M.k=g.time;const m=g.quests.quests().find((q)=>q.id==='sq_galerider')?.marker;b.say('storm '+(S?Math.round(Math.hypot(S.x-b.P.pos.x,S.z-b.P.pos.z))+' m off':'none')+', mark '+(m?Math.round(Math.hypot(m.x-(S?.x??0),m.z-(S?.z??0)))+' m from it':'none')+', rider '+(e?Math.round(100*e.hp/e.maxHp)+'% '+Math.round(e.pos.distanceTo(b.P.pos))+' m':'none')+', '+b.P.mode);}
  if(e&&b.d2(e.pos,b.P.pos)<30&&b.fightStep(['galeRider']))return;
  if(!b.S.sailing)return void b.boardBoat(null);if(S)b.steer(S.x,S.z,{r:3});else b.IN.stick(0,0);}`];
// Skimmer: into the water, whistle, ride eighty metres, step off
ACTS.skimmer = ['mq08_beacons', 11, 9, 0.05, [-20, 40], 'g.player.teleport(-10,-0.5,45,0);', `(b)=>{const M=window.__m??={t:0,w:0},g=b.g,P=b.P;
  if(P.mode==='ride'){if(!M.from){M.from=P.pos.clone();b.say('riding');}const far=Math.hypot(P.pos.x-M.from.x,P.pos.z-M.from.z);if(far<80){b.steer(P.pos.x+10,P.pos.z+2,{r:1});return;}b.IN.stick(0,0);if(!M.off||g.time-M.off>2){M.off=g.time;b.say('off at '+far.toFixed(0)+' m');b.IN.tap('interact');}return;}
  b.IN.stick(0,0);if(M.off)return g.time-M.off>5;if(g.time-M.w>4){M.w=g.time;b.IN.tap('whistle');b.say('whistle, '+P.mode);}}`];
// the boat's launch, then the diving bell: down, out, a walk, back in, up; then down again, out by another way, and whistled from the shore
ACTS.launch = ['mq03_lighthouse', 4, 9, 0.05, [-60, 112], '', `(b)=>{const M=window.__m??={t:0};if(!b.S.sailing)return void b.boardBoat(null);M.from??=b.P.pos.clone();b.steer(b.P.pos.x+4,b.P.pos.z+20,{r:1});return Math.hypot(b.P.pos.x-M.from.x,b.P.pos.z-M.from.z)>50;}`];
ACTS.divebell = ['mq08_beacons', 11, 9, 0.05, 'sail:20,10', "g.progress.give('divingBell',1,true);", `(b)=>{const M=window.__m??={s:0,w:0},g=b.g,P=b.P,B=g.traversal.bell,go=(n)=>{M.s=n;M.w=g.time;b.say('step '+n+' '+B.phase+' '+P.mode+' y '+P.pos.y.toFixed(0));};
  const every=(k,f)=>{if(g.time-(M.k||0)>k){M.k=g.time;f();}};b.IN.stick(0,0);
  if(M.s===0){if(!b.S.sailing)return void b.boardBoat(null);if(B.phase==='idle')return void every(2,()=>b.IN.tap('dive'));if(B.phase==='parked')go(1);return;}
  if(M.s===1||M.s===4){if(P.mode==='ground')return void go(M.s+1);return void every(2,()=>b.IN.tap('interact'));}
  if(M.s===2){const q=g.systems.boat.pos;if(g.time-M.w<4){b.steer(q.x+14,q.z,{r:1});return;}if(P.mounted){go(3);return;}if(Math.hypot(q.x-P.pos.x,q.z-P.pos.z)>3)b.steer(q.x,q.z,{r:2});else every(1.5,()=>b.IN.tap('interact'));return;}
  if(M.s===3){if(!M.up){if(B.phase==='parked')every(2,()=>b.IN.tap('dive'));if(B.phase==='idle'&&P.pos.y>-5){M.up=1;M.w=g.time;b.say('up again');}return;}if(g.time-M.w<3)return;if(B.phase==='idle')return void every(2,()=>b.IN.tap('dive'));if(B.phase==='parked')go(4);return;}
  if(M.s===5){if(g.time-M.w<2)return;const q=g.player.findOpenGround(-46,4,79);g.player.teleport(q?q.x:-46,q?q.y:4,q?q.z:79,0);go(6);return;}
  if(M.s===6){if(g.time-M.w>14){b.say('boat at y '+g.systems.boat.pos.y.toFixed(1)+', '+Math.hypot(g.systems.boat.pos.x-P.pos.x,g.systems.boat.pos.z-P.pos.z).toFixed(0)+' m off, bell '+B.phase);return true;}every(5,()=>b.IN.tap('whistle'));}}`];
// the boxes off the beaten way, from a few steps off
for (const [c, [x, z, lvl, y]] of Object.entries({ lagoon: [-46, 79, 3], palms: [-6, 131, 3], hermit: [-206, 196, 6], turtle: [34, -130, 8], cutthroat: [34, -212, 8], atoll: [56, 100, 8], mossback_shore: [27, 236, 8], ember_ledge: [181, 22, 14], ember_high: [187, 12, 14], teeth: [214, -218, 17], kelp_edge: [-112, -128, 11, -218], kelp_far: [-176, -182, 11, -194], west_floor: [-204, 78, 11, -200], south_floor: [-106, 238, 11, -205], dune_end: [92, 240, 11, -186], north_floor: [8, -198, 11, -205], ash_road: [160, -16, 14, -205], ash_far: [214, -24, 14, -204], keep: [112, -158, 14, -121], palace: [172, 160, 17, -242] }))
  ACTS[`box@${c}`] = [lvl > 16 ? 'mq13_crown' : lvl > 12 ? 'mq11_ember' : lvl > 9 ? 'mq08_beacons' : lvl > 5 ? 'mq06_skimmer' : 'mq03_lighthouse', lvl, 9, 0.05, y ? [x, z, y] : [x, z], '', use(`chest_${c}`)];

const form = opt('form', 'desktop'), want = opt('a', Object.keys(ACTS).join(',')).split(','), port = +opt('port', 5467), max = +opt('max', 260);
const out = join(REPO, 'tmp/acts', form); mkdirSync(out, { recursive: true });
const tree = await treeFor('work');
const srv = spawn(process.execPath, [join(REPO, 'tools/media/serve.mjs'), '--dir', tree.dist, '--port', String(port), '--out', join(REPO, 'tmp/lab/frames')], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1500));
const B = await openBrowser('dwacts-' + process.pid, `http://127.0.0.1:${port}/`, tree.dir);
try {
  for (const id of want) {
    if (id === 'look') { // every new box from five metres off, as somebody walking up sees it
      const p = await B.page(form);
      await p.eval(`(async()=>{const A=MEDIA_ADAPTER;A.story('mq13_crown',0);A.level(18);A.hour(10);A._hour=null;await PK.run(60);return 1;})()`);
      for (const c of Object.keys(ACTS).filter((k) => k.startsWith('box@')).map((k) => k.slice(4))) {
        const r = await p.eval(`(async()=>{const A=MEDIA_ADAPTER,g=__dw.game,it=g.quests.interactables.find((x)=>x.id==='chest_${c}'),P=it.pos,S=g.world.solids;let best=null;
          for(let k=0;k<16;k++){const a=k*0.3927,x=P.x+Math.sin(a)*5,z=P.z+Math.cos(a)*5,y=g.world.groundAt(x,z,P.y+1);if(Math.abs(y-P.y)>2)continue;const h=S.raycast(P.x,P.y+1.5,P.z,Math.sin(a),0.25,Math.cos(a),11),far=h?h.dist:11;if(!best||far>best.far)best={x,y,z,a,far};}
          if(!best)return 'no footing';g.world.env.tidePhase=0.05;A.place(best.x,best.z,0,best.y);await PK.run(50);g.director?.stop?.('skip');g.cam.yaw=best.a+Math.PI;g.cam.pitch=-0.3;await PK.run(25);g.cam.yaw=best.a+Math.PI+0.45;await PK.run(4);const ob=g.actors?.items?.get?.(it.id)?.obj;let tris=0;ob?.traverse((q)=>{if(q.geometry)tris+=(q.geometry.index?.count??q.geometry.attributes.position?.count??0)/3;});
          const v=P.clone();v.y+=0.4;v.project(g.cam.camera);return [Math.round(P.x),P.y.toFixed(1),Math.round(P.z),'on screen',v.x.toFixed(2),v.y.toFixed(2),'open',best.far.toFixed(0),'drawn',ob?.visible,Math.round(tris)].join(' ');})()`);
        await p.shot(join(out, `look-${c}.jpg`)); console.log('look', c, r);
      }
      await p.close(); continue;
    }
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

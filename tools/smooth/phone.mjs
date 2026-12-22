#!/usr/bin/env node
// A phone's own troubles, as far as a headless browser can play them: the tab hidden and shown again (in play, in a
// scene), the phone turned in the middle of a fight and a scene, the picture taken away and given back, what lies
// under the notch and the home bar, thumbs that would zoom, scroll or select, and low power mode's 30 frames a second.
//   node tools/smooth/phone.mjs [--only hide,turn,lost,notch,thumbs,thirty] [--shots dir]
// What only a real iPhone shows is in docs/v3/handover/smooth.md.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { opt, out, PHONE, REPO, SIDE, slot, withGame } from './lib.mjs';
slot();
const only = opt('only', 'hide,turn,lost,notch,thumbs,thirty').split(','), dir = opt('shots', join(REPO, 'tmp/smooth/phone'));
mkdirSync(dir, { recursive: true });
/** the iPhone 17 Pro's, in points: upright, and on its side */
const NOTCH = { up: { top: 62, bottom: 34, left: 0, right: 0 }, side: { top: 0, bottom: 21, left: 62, right: 62 } };
await withGame(async ({ page, say }) => {
  const p = await page(PHONE, {}), bad = [], done = [];
  const want = (ok, what, more = '') => { (ok ? done : bad).push(what); say(ok ? 'ok  ' : 'BAD ', what, ok ? '' : JSON.stringify(more)); };
  const turn = async (F, inset) => {
    await p.send('Emulation.setDeviceMetricsOverride', { width: F.w, height: F.h, deviceScaleFactor: F.dpr, mobile: true, screenWidth: F.w, screenHeight: F.h, screenOrientation: F.w > F.h ? { type: 'landscapePrimary', angle: 90 } : { type: 'portraitPrimary', angle: 0 } });
    if (inset) await p.send('Emulation.setSafeAreaInsetsOverride', { insets: inset }).catch((e) => say('no safe areas here:', String(e).slice(0, 80)));
    await p.eval('PK.draw(true);PK.run(6)');
  };
  // (a scene that was seen is not played again)
  const SCENE = `for(const f of [...__dw.game.quests.flagSet])if(f.startsWith('scene_'))__dw.game.quests.flagSet.delete(f);__dw.scene('mq05.scene')`;
  await p.eval(`window.HIDE = (on) => { if (on) Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); else delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); };
    window.ST = () => { const g = __dw.game, c = g.gfx.canvas; return { menu: __dw.panels.isOpen, move: { ...g.input.move }, down: [...g.input.down], playing: !!g.director.playing, scene: g.director.scene ?? null, t: g.time, x: g.player.pos.x, z: g.player.pos.z, w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight, sx: scrollX, sy: scrollY, zoom: visualViewport?.scale ?? 1, doc: document.scrollingElement.scrollTop, lost: g.lost, sel: String(getSelection() ?? ''), iw: innerWidth, ih: innerHeight }; };1`);
  const st = () => p.eval('ST()');
  const has = (k) => only.includes(k);

  if (has('hide')) {
    await p.eval(`SM.go('camp').then(()=>PK.secs(1)).then(()=>{MEDIA_ADAPTER.stick({x:0,y:1});return PK.secs(0.5)})`);
    await p.eval(`(async()=>{HIDE(true);const t=performance.now;window.__off=5000;performance.now=()=>t.call(performance)+__off;HIDE(false);MEDIA_ADAPTER.stick(null);await PK.secs(0.5);})()`);
    let s = await st(); want(s.menu, 'back after 5 s away in play: the menu is up', s); want(s.move.x === 0 && s.move.y === 0 && !s.down.length, 'and nothing is pushed', s);
    await p.eval(`__dw.panels.close();PK.secs(0.5)`); s = await st(); const t0 = s.t; await p.eval('PK.secs(1)'); s = await st(); want(!s.menu && s.t > t0, 'the menu closed, the game goes on', s);
    await p.eval(`SM.go('port').then(()=>{${SCENE};return PK.secs(3)})`);
    s = await st(); want(s.playing, 'a scene plays', s);
    await p.eval(`(async()=>{HIDE(true);__off+=60000;HIDE(false);await PK.secs(0.5);})()`);
    s = await st(); want(s.playing && !s.menu, 'back after a minute away in a scene: it goes on, with no menu over it', s);
    const secs = await p.eval(`PK.until(()=>!__dw.game.director.playing,60)`); s = await st(); want(!s.playing, `and comes to its end (${secs})`, s);
  }
  if (has('turn')) {
    for (const [what, go] of [['a fight', `SM.go('crabs')`], ['a scene', `SM.go('camp').then(()=>{${SCENE};return PK.secs(3)})`], ['a talk', `SM.go('camp').then(async()=>{const n=__dw.game.quests.npcs.find((q)=>q.id==='marin')??__dw.game.quests.npcs[0];__dw.game.player.teleport(n.pos.x+1,n.pos.y+0.2,n.pos.z+0.8);await PK.secs(1);__dw.game.input.tap('interact');await PK.secs(1)})`]]) {
      await turn(PHONE, NOTCH.up); await p.eval(`${go}.then(()=>1)`);
      await p.shot(join(dir, `turn-${what.replace(/\W+/g, '-')}-up.jpg`));
      await turn(SIDE, NOTCH.side); let s = await st();
      want(s.cw === SIDE.w && s.ch === SIDE.h && s.w === SIDE.w * SIDE.dpr && !s.sx && !s.sy && !s.doc, `${what}, turned on its side: the picture fills the glass`, s);
      await p.shot(join(dir, `turn-${what.replace(/\W+/g, '-')}-side.jpg`));
      await turn(PHONE, NOTCH.up); s = await st();
      want(s.cw === PHONE.w && s.ch === PHONE.h && s.h === PHONE.h * PHONE.dpr && !s.sy && !s.doc, `${what}, turned back`, s);
      await p.eval(`(async()=>{const g=__dw.game;if(g.director.playing)g.director.stop('skip');if(g.quests.dialog)g.quests.endTalk();await PK.secs(0.5)})()`);
    }
  }
  if (has('lost')) {
    await p.eval(`SM.go('camp').then(()=>PK.secs(2)).then(()=>PK.draw(true))`);
    // (a picture that was taken away comes back lighter, front/again.ts: here it is at its lightest from the start, so that the two can be compared)
    await p.eval(`__dw.gfx.tier.maxDpr=1.15;__dw.gfx.sky.sunLight.castShadow=false;__dw.gfx.scatter.share=0.35;PK.secs(0.5)`);
    const r = await p.eval(`(async()=>{const g=__dw.game,H=__media;H.freeze();SM.pixels();const a0=SM.pixels(),a=SM.pixels(),noise=SM.differ(a0,a),A=g.gfx.renderer.domElement.toDataURL('image/jpeg',0.85),t=g.time,x=g.gfx.renderer.getContext().getExtension('WEBGL_lose_context');
      x.loseContext();await new Promise((f)=>setTimeout(f,400));const lost=g.lost,note=[...g.ui.children].some((e)=>/One moment/.test(e.textContent));H.thaw();await PK.secs(1);const still=g.time===t;
      x.restoreContext();for(let i=0;i<100&&g.lost;i++)await new Promise((f)=>setTimeout(f,100));const back=!g.lost;const gone=![...g.ui.children].some((e)=>/One moment/.test(e.textContent));
      H.freeze();g.gfx.frameNo=0;SM.pixels();const b=SM.pixels(),B=g.gfx.renderer.domElement.toDataURL('image/jpeg',0.85);H.thaw();return {pics:[A,B],noise,lost,note,still,back,gone,...SM.differ(a,b),of:a.length/4};})()`);
    r.pics.forEach((u, i) => writeFileSync(join(dir, `lost-${i ? 'after' : 'before'}.jpg`), Buffer.from(u.split(',')[1], 'base64'))); delete r.pics;
    want(r.lost && r.note && r.still, 'the picture is taken away: the game says so and stands still', r);
    want(r.back && r.gone, 'given back, it plays on', r);
    want(r.n < r.of * 0.14, /* (a second goes by: the sea, the gulls; at this size 0.115 on the build before) */ `the picture is the same as before (${r.n} of ${r.of} pixels differ)`, r);
    await p.eval('PK.secs(1)'); await p.shot(join(dir, 'lost-and-back.jpg'));
    // taken away twice more in front of the player: a step lighter each time, and never a page that starts itself again
    const light = await p.eval(`(async()=>{const g=__dw.game,x=g.gfx.renderer.getContext().getExtension('WEBGL_lose_context'),out=[performance.timeOrigin];localStorage.removeItem('dw-trouble');g.gfx.tier.maxDpr=2;for(let k=0;k<2;k++){x.loseContext();await new Promise((f)=>setTimeout(f,300));x.restoreContext();for(let i=0;i<100&&g.lost;i++)await new Promise((f)=>setTimeout(f,100));g.gfx.resize();out.push(g.gfx.canvas.width);}out.push(performance.timeOrigin);localStorage.removeItem('dw-trouble');return out;})()`);
    want(light[1] === Math.round(PHONE.w * 1.5) && light[2] < light[1] && light[0] === light[3], `taken away twice, the picture is lighter each time (${light[1]}, ${light[2]} points across)`, light);
  }
  if (has('notch')) {
    for (const [F, inset, how] of [[PHONE, NOTCH.up, 'upright'], [SIDE, NOTCH.side, 'on its side']]) {
      await turn(F, inset);
      const inPlay = [['play', `SM.go('camp').then(()=>PK.secs(1))`], ['a fight', `SM.go('crabs').then(()=>PK.secs(1))`], ['the menu', `(__dw.panels.open('menu'),PK.secs(0.6))`], ['the bag', `(__dw.panels.open('bag'),PK.secs(0.6))`], ['the map', `(__dw.panels.open('map'),PK.secs(0.6))`], ['a scene', `(__dw.panels.close(),(()=>{${SCENE}})(),PK.secs(4))`]];
      for (const [what, go] of inPlay) {
        await p.eval(`Promise.resolve(${go}).then(()=>1)`).catch((e) => say(what, String(e).slice(0, 100)));
        // whatever can be pressed or read must lie clear of the camera's cut-out and the home bar
        const under = await p.eval(`(()=>{const I=${JSON.stringify(inset)},W=innerWidth,Hh=innerHeight,out=[];for(const e of __dw.game.ui.querySelectorAll('button,[data-btn],[role=button],.dlg p,.sc-line,.sc-skip')){const s=getComputedStyle(e);if(s.visibility==='hidden'||+s.opacity<0.05||!e.offsetParent&&s.position!=='fixed')continue;let q=e,hid=false;for(;q&&q!==document.body;q=q.parentElement){const c=getComputedStyle(q);if(c.visibility==='hidden'||+c.opacity<0.05)hid=true;}if(hid)continue;const sc=e.closest('.scroll');const b=e.getBoundingClientRect();if(b.width<4||b.height<4||b.right<0||b.bottom<0||b.x>W||b.y>Hh)continue;if(sc)continue;const cx=b.x+b.width/2,cy=b.y+b.height/2;if(cx<I.left||cx>W-I.right||b.y<I.top-3&&I.top>0||b.bottom>Hh-I.bottom+14||b.x<I.left-3&&I.left>0||b.right>W-I.right+3&&I.right>0)out.push([(e.dataset.btn||e.className||e.tagName)+' '+(e.textContent||'').trim().slice(0,20),Math.round(b.x),Math.round(b.y),Math.round(b.right),Math.round(b.bottom)]);}return out.slice(0,12);})()`);
        want(!under.length, `${how}, ${what}: nothing to press or read under the notch or the home bar`, under);
        await p.shot(join(dir, `notch-${how.replace(/\W+/g, '-')}-${what.replace(/\W+/g, '-')}.jpg`));
      }
      await p.eval(`(async()=>{const g=__dw.game;if(g.director.playing)g.director.stop('skip');await PK.secs(0.5)})()`);
    }
    await turn(PHONE, NOTCH.up);
  }
  if (has('thumbs')) {
    await p.eval(`SM.go('camp').then(()=>PK.secs(0.5))`);
    const T = (type, pts) => p.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    // a pinch, a drag up the page, a double tap, a long press on words
    await T('touchStart', [[150, 400], [250, 460]]); for (let i = 1; i < 12; i++) await T('touchMove', [[150 - i * 9, 400 - i * 12], [250 + i * 9, 460 + i * 12]]); await T('touchEnd', []);
    await T('touchStart', [[200, 760]]); for (let i = 1; i < 14; i++) await T('touchMove', [[200, 760 - i * 40]]); await T('touchEnd', []);
    for (let i = 0; i < 2; i++) { await T('touchStart', [[200, 300]]); await T('touchEnd', []); }
    await T('touchStart', [[200, 90]]); await new Promise((r) => setTimeout(r, 900)); await T('touchEnd', []);
    await p.eval('PK.secs(0.3)'); const s = await st();
    want(s.zoom === 1 && !s.sx && !s.sy && !s.doc && !s.sel, 'a pinch, a drag, a double tap and a long press zoom, scroll and select nothing', s);
    want(!s.down.length && !s.move.x && !s.move.y, 'and leave nothing pushed', s);
  }
  if (has('thirty')) {
    // the same half minute at 60 frames a second and at 30: a walk, a jump, a swing, a sail
    const run = (fps) => p.eval(`(async()=>{const H=__media,g=__dw.game,A=MEDIA_ADAPTER,P=g.player,o={};H.step=1000/${fps};const secs=(s)=>PK.run(Math.round(s*${fps}));
      if(__dw.panels.isOpen)__dw.panels.close();if(g.quests.dialog)g.quests.endTalk();A.god(true);PK.calm();await SM.go('dunes');await secs(2);
      // (how far he goes, not where to: a stone in the way turns the two runs apart)
      const far=async(p,n)=>{let l=0,x=p.x,z=p.z;for(let i=0;i<n*${fps};i++){await PK.run(1);l+=Math.hypot(p.x-x,p.z-z);x=p.x;z=p.z;}return l;};
      const t0=g.time;A.stick({x:0,y:1});await secs(1);o.walk=await far(P.pos,2);A.stick(null);await secs(1);
      const y=P.pos.y;let top=0,air=0;g.input.tap('jump');for(let i=0;i<${fps}*1.5;i++){await PK.run(1);top=Math.max(top,P.pos.y-y);if(P.pos.y-y>0.05)air++;}o.jump=top;o.air=air/${fps};
      A.sail(-40,30,Math.PI);await secs(1);A.stick({x:0,y:1});await secs(5);o.sail=await far(g.systems.boat.pos,4);A.stick(null);o.time=g.time-t0;H.step=1000/60;return o;})()`);
    await run(60); const a = await run(60), b = await run(30); say(JSON.stringify(a), JSON.stringify(b));
    for (const k of Object.keys(a)) want(Math.abs(a[k] - b[k]) <= Math.max(0.05, a[k] * 0.06), `${k} is the same at 30 frames a second (${a[k].toFixed(2)}, ${b[k].toFixed(2)})`, [a[k], b[k]]);
  }
  const errors = [...new Set(p.errors)]; want(!errors.length, 'no console errors', errors.slice(0, 5));
  out('phone.json', { done, bad }); console.log(`${done.length} hold, ${bad.length} do not${bad.length ? ': ' + bad.join('; ') : ''}`); process.exitCode = bad.length ? 1 : 0;
  await p.close();
});

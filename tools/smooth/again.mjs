#!/usr/bin/env node
// The ways the page starts itself again (src/front/again.ts), in a real browser: a picture that never comes back, a page
// closed under the player, New Game over a save, and a start that fails. None may go round for ever; no save may be lost.
//   node tools/smooth/again.mjs [--ref work]
import { PHONE, slot, withGame } from './lib.mjs';
slot();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await withGame(async ({ page, base, say }) => {
  const p = await page(PHONE, { clock: false, kit: false, title: true }), bad = [];
  const want = (ok, what, more = '') => { if (!ok) bad.push(what); say(ok ? 'ok  ' : 'BAD ', what, ok ? '' : JSON.stringify(more)); };
  const ev = async (x) => { try { return await p.eval(x, 20000); } catch { return undefined; } };
  const until = async (x, secs = 60) => { for (const t = Date.now(); Date.now() - t < secs * 1000; await sleep(150)) if (await ev(x)) return true; return false; };
  const ready = () => until(`!!window.__dw&&!document.getElementById('boot')&&['title','sailin','play'].includes(__dw.front.state)`);
  const born = () => ev('performance.timeOrigin');
  const SAVE = `(()=>{const g=__dw.game,q=g.quests;for(let i=0;i<40&&!__dw.front.hasSave();i++){g.progress.addXp?.(500);g.systems.save();}return __dw.front.hasSave()})()`;
  await ready();
  want(await ev(`localStorage.getItem('dw-trouble')===null&&__dw.gfx.tier.maxDpr===2`), 'a first visit: nothing noted, the picture at its best');

  // the picture is taken away and never given back
  const lose = `(()=>{const x=__dw.gfx.renderer.getContext().getExtension('WEBGL_lose_context');x.loseContext();return 1})()`;
  let was = await born(); await ev(lose);
  want(await until(`performance.timeOrigin!==${was}`, 15), 'the picture never comes back: the page starts itself again, once');
  await ready(); was = await born();
  const dpr = await ev('__dw.gfx.tier.maxDpr'); want(dpr === 1.5, 'and its picture is lighter', dpr);
  await ev(lose); await sleep(9000);
  const s = await ev(`({same:performance.timeOrigin===${was},words:document.getElementById('ui').textContent.includes('Tap to go on')})`);
  want(s?.same && s?.words, 'the second time in a while it does not: it asks for a tap', s);
  await ev(`dispatchEvent(new PointerEvent('pointerdown'))`);
  want(await until(`performance.timeOrigin!==${was}`, 10), 'and a tap starts it');
  await ready(); const least = await ev('__dw.gfx.tier.maxDpr'); want(least < 1.5, 'lighter again', least);

  // the player loads the page anew: that is no trouble; the page is closed under the player: that is
  await ev(`localStorage.removeItem('dw-trouble');1`); was = await born(); await ev('location.reload()'); await until(`performance.timeOrigin!==${was}`); await ready();
  want(await ev(`localStorage.getItem('dw-trouble')===null`), 'a page loaded anew by hand is not counted');
  was = await born(); void p.send('Page.crash').catch(() => {}); await sleep(800); await p.send('Page.navigate', { url: `${base}?tier=phone&touch` }).catch(() => {}); await until(`performance.timeOrigin!==${was}`); await ready();
  want(await ev(`JSON.parse(localStorage.getItem('dw-trouble')||'[]').length===1&&__dw.gfx.tier.maxDpr===1.5`), 'a page closed under the player is, and the next is lighter', await ev(`[localStorage.getItem('dw-trouble'),__dw.gfx.tier.maxDpr]`));

  // New Game over a save: one load, the graphics given back before it, the old save gone, the sail-in up
  const saved = await ev(SAVE); await ev(`localStorage.removeItem('dw-trouble');sessionStorage.setItem('saw','');(()=>{const x=__dw.gfx.renderer.getContext();addEventListener('pagehide',()=>sessionStorage.setItem('saw',String(x.isContextLost())));__dw.front.state='confirm';__dw.front.event('yes')})()`);
  was = await born(); await sleep(400); await until('!!window.__dw'); await ready();
  const n = await ev(`({state:__dw.front.state,gave:sessionStorage.getItem('saw'),save:__dw.front.hasSave(),trouble:localStorage.getItem('dw-trouble'),q:location.search})`);
  want(saved && n?.state === 'sailin' && n.gave === 'true' && !n.save && !n.trouble && !/sail/.test(n.q), 'New Game over a save: the graphics given back first, then the sail-in on a clean save', { saved, ...n });
  console.log(`${bad.length ? bad.length + ' do not hold: ' + bad.join('; ') : 'all hold'}`);
  process.exitCode = bad.length ? 1 : 0;
  await p.close();
});

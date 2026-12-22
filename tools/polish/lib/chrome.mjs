// One headless, muted browser (an agent-browser session) with many pages in it. Each page is its own
// window in its own browser context (own storage, own renderer process), and the game in it runs on the
// fixed 60 Hz clock of tools/media/init.js, pumped back to back: simulated time does not depend on how
// busy the machine is, only the wait does.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ab, browserUrlAsync, closeSession } from '../../media/cdp.mjs';
import { REPO } from './tree.mjs';

/** an older tree's story() finished a step twice when the item it handed over had finished it already (V2: "The Mountain's Heart") */
const storyOnce = (s) => s.includes('was = st.step') ? s : s.replace('const sd = def.steps[st.step];', 'const sd = def.steps[st.step], was = st.step;')
  .replace('      q.finishStep(def, st);\n    }\n    q.trackedId', "      if (st.step !== was || st.s !== 'active') continue;\n      q.finishStep(def, st);\n    }\n    q.trackedId");
const read = (p, dir = REPO) => readFileSync(join(dir, p), 'utf8');
const INIT = read('tools/media/init.js'), KIT = ['kit', 'walk', 'screen', 'bodies'].map((f) => read(`tools/polish/page/${f}.js`)).join('\n;');
/** a tree's own story bot, with the source module it imports taken from the build instead */
const botOf = (dir) => read('tools/bots/story.js', dir)
  .replace("await import('/src/world/ways.ts')", '({ buildWays: () => __dw.hud.ways.ways })') // (bots older than the walk map)
  .replace("import('/src/data/items.ts')", "import('/__polish/items.js')");

/** the four windows every screen check uses */
export const FORMS = {
  portrait: { w: 390, h: 844, touch: true, tier: 'phone', name: 'phone portrait 390x844' },
  landscape: { w: 844, h: 390, touch: true, tier: 'phone', name: 'phone landscape 844x390' },
  desktop: { w: 1440, h: 900, touch: false, tier: 'desktop', name: 'desktop 1440x900' },
  narrow: { w: 480, h: 900, touch: false, tier: 'desktop', name: 'narrow window 480x900, mouse' },
};

export async function openBrowser(session, baseUrl, dir) {
  // the bot and the story stager know the story's steps, so they come from the tree under test
  const BOT = botOf(dir), ADAPTER = storyOnce(read('tools/media/adapter.js', dir));
  const ws = new WebSocket(await browserUrlAsync(session));
  await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = () => bad(new Error('no browser socket')); });
  let id = 0, dead = false;
  const wait = new Map(), on = new Map();
  ws.onclose = () => { dead = true; for (const w of wait.values()) w.bad(new Error('browser connection closed')); wait.clear(); };
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) { const w = wait.get(m.id); if (!w) return; wait.delete(m.id); if (m.error) w.bad(new Error(w.method + ': ' + m.error.message)); else w.ok(m.result); } else on.get(m.sessionId)?.(m);
  };
  const send = (method, params = {}, sessionId) => new Promise((ok, bad) => {
    if (dead) return bad(new Error('browser connection closed'));
    wait.set(++id, { ok, bad, method }); ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
  // agent-browser shuts a browser nobody talks to; it only counts its own commands
  const ping = setInterval(() => ab(session, 'get', 'url').catch(() => {}), 45000);

  /** a fresh page of the game, booted and handed over at the first frame of play */
  async function page(form, { query = '', render = false, title = false, early = '', before = null, clock = true, kit = true, seed, save = null } = {}) {
    const F = typeof form === 'string' ? FORMS[form] : form;
    const { browserContextId } = await send('Target.createBrowserContext', { disposeOnDetach: true });
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId, newWindow: true });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const s = (m, p) => send(m, p, sessionId), errors = [];
    const more = new Set();
    on.set(sessionId, (m) => {
      for (const f of [...more]) f(m);
      if (m.method === 'Runtime.exceptionThrown') errors.push(String(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 300));
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300));
      if (m.method === 'Inspector.targetCrashed') errors.push('PAGE CRASHED');
    });
    await s('Page.enable'); await s('Runtime.enable'); await s('Inspector.enable');
    await s('Emulation.setFocusEmulationEnabled', { enabled: true });
    await s('Emulation.setDeviceMetricsOverride', { width: F.w, height: F.h, deviceScaleFactor: F.dpr ?? 1, mobile: false });
    if (early) await s('Page.addScriptToEvaluateOnNewDocument', { source: early });
    if (clock) await s('Page.addScriptToEvaluateOnNewDocument', { source: `window.__MEDIA_OPTS=${JSON.stringify({ touch: F.touch, virtualNow: true, ...(seed ? { seed } : {}) })};\n${INIT}\n;if(window.__media)window.__media.fast=true;` });
    // a save to play on from, put where the game looks for it (a page's own storage starts empty)
    if (save) await s('Page.addScriptToEvaluateOnNewDocument', { source: `if(location.protocol!=='about:')localStorage.setItem('driftwood-save-v3',${JSON.stringify(save)})` });
    const P = {
      form: F, errors, send: s,
      /** hear the browser's own events for this page; returns the way to stop */
      onEvent(f) { more.add(f); return () => more.delete(f); },
      async eval(x, ms = 900000) {
        let t;
        try {
          const r = await Promise.race([s('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }), new Promise((_, bad) => { t = setTimeout(() => bad(new Error('eval timed out: ' + x.slice(0, 60))), ms); })]);
          if (r.exceptionDetails) throw new Error('page: ' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text));
          return r.result.value;
        } finally { clearTimeout(t); }
      },
      /** call a kit function with JSON arguments */
      call: (fn, ...a) => P.eval(`PK.${fn}(${a.map((x) => JSON.stringify(x)).join(',')})`),
      /** the bot: layout phone | desktop */
      bot: (o = {}) => P.eval(`window.__srNoShots=true;window.__layout=${JSON.stringify(F.touch ? 'phone' : 'desktop')};window.__stuckS=${o.stuck ?? 1e9};window.__skill=${o.skill ?? 0.6};${BOT};__sr.wantDeath=${!!o.wantDeath};PK.armBot();1`),
      /** a real rendered frame, saved as a JPEG */
      async shot(file, quality = 82, step = 'still', ...args) {
        await P.call(step, ...args);
        const r = await s('Page.captureScreenshot', { format: 'jpeg', quality });
        writeFileSync(file, Buffer.from(r.data, 'base64'));
        if (step !== 'next') await P.call('resume'); // (a strip holds still between its frames: call resume after the last)
        return file;
      },
      async close() { on.delete(sessionId); try { await send('Target.closeTarget', { targetId }); await send('Target.disposeBrowserContext', { browserContextId }); } catch { /* gone */ } },
    };
    try {
      await before?.(P);
      await s('Page.navigate', { url: `${baseUrl}?${clock ? 'media&' : ''}${save ? 'on' : 'new'}${title ? '' : '&nt'}&tier=${F.tier}${F.touch ? '&touch' : ''}${query ? '&' + query : ''}` });
      if (!kit) return P; // (the caller watches it load)
      const t0 = Date.now();
      for (;;) {
        await new Promise((r) => setTimeout(r, 200));
        try { if (await P.eval('!!(window.__dw&&__dw.hud&&__dw.life)', 20000)) break; } catch { /* navigating */ }
        if (Date.now() - t0 > 120000) throw new Error('the game did not boot in 120 s');
      }
      await P.eval(`${ADAPTER};\n${KIT};1`);
      await P.call('init', { render });
    } catch (e) { await P.close(); throw e; }
    return P;
  }
  return { page, async close() { clearInterval(ping); try { ws.close(); } catch { /* gone */ } await closeSession(session); } };
}

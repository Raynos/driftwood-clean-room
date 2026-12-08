// Trailer capture, in the page. Injected after runner.js and the adapter, and
// before trailer/shots.js. It records a shot frame by frame: the simulation
// steps at 60 Hz whatever the machine's speed, every second step (30 fps) the
// game canvas (adapter.trailer.canvas()) is copied and posted to serve.mjs,
// and the frame pump waits while uploads are behind. Only the canvas is
// copied, so the DOM HUD is never in a frame.
//
//   TRAILER.start(name)  stage and record one shot of TRAILER.shots;
//                        TRAILER.status: running, done, error;
//                        TRAILER.done: a promise of that status
//
// A shot: { name, hour, weather, seed, dur (seconds recorded),
//   setup(M, A, T, c) (staged, not recorded),
//   action(M, A, T, c) (runs while recording), after(M, A, T, c) }
// `c` is a fresh object per shot for passing handles from setup to action.
//
// A shot with `screen: true` keeps the HUD: it is recorded as page
// screenshots, not canvas copies. After setup the page freezes with
// TRAILER.phase 'rec'; the shooter (trailer/jobs.mjs) takes a screenshot,
// then TRAILER.scrStep() runs two 60 Hz frames and freezes again, until
// TRAILER.scrN frames are taken. The page's CSS animations are held and moved
// on by hand, a frame's time a step, so the HUD's fades keep to the game.
(() => {
  const H = window.__media, M = window.MEDIA, A = window.MEDIA_ADAPTER;
  const TA = A.trailer || {};
  const T = (window.TRAILER = {
    status: 'idle', error: '', notes: [], shots: [], fps: 30, phase: 'idle', scrN: 0, scrI: 0, stopAt: 0, _stepped: null, _scrDone: null,
    /** frames posted and not yet stored */
    pending: 0, sent: 0,
    rec: null, hold: false, pre: null,
    note(s) { T.notes.push(String(s)); },
    /** portrait or landscape value, since every shot is recorded in both */
    pick(l, p) { return innerWidth > innerHeight ? l : p; },

    /** start capturing every (60 / fps)-th simulated frame into shot `name` */
    async recStart(name) {
      await fetch('/__media/clear?shot=' + name, { method: 'POST' });
      const src = TA.canvas();
      const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height;
      T.rec = { name, n: 0, every: Math.round(60 / T.fps), f0: H.frame, cv, cx: cv.getContext('2d') };
    },
    async recStop() {
      T.rec = null;
      while (T.pending > 0) await new Promise((r) => setTimeout(r, 30));
    },
    /** right after each simulated frame was drawn (the post hook) */
    grab() {
      const r = T.rec;
      if (!r || (H.frame - r.f0) % r.every !== 0) return;
      r.cx.drawImage(TA.canvas(), 0, 0, r.cv.width, r.cv.height);
      const i = r.n++, name = r.name;
      T.pending++; T.sent++;
      if (T.pending >= 4) H.freeze();
      r.cv.toBlob((b) => {
        fetch('/__media/frame?shot=' + name + '&i=' + i, { method: 'POST', body: b })
          .catch((e) => T.note('upload ' + i + ': ' + e))
          .finally(() => { T.pending--; if (H.frozen && T.pending < 2 && !T.hold) H.thaw(); });
      }, 'image/jpeg', 0.94);
    },

    /** the common setup every shot starts from, once per page */
    async boot(item) {
      if (T.booted) return;
      H.pre = (f) => {
        if (!A.ready(item)) return;
        if (M.hold) { try { A.camera(M.hold, false); } catch (e) { /* not built yet */ } }
        if (A.pre) { try { A.pre(f); } catch (e) { /* adapter hook */ } }
        if (T.pre) T.pre();
      };
      H.post = (f) => {
        if (A.post) { try { A.post(f, M.hold); } catch (e) { /* adapter hook */ } }
        const w = M._waiters;
        for (let i = w.length - 1; i >= 0; i--) if (w[i]()) w.splice(i, 1);
        T.grab();
        if (T.stopAt && H.frame >= T.stopAt) { T.stopAt = 0; H.freeze(); const r = T._stepped; T._stepped = null; if (r) r(); }
      };
      if (!(await M.until(() => A.ready(item), 3600))) throw new Error('the game never reported ready');
      A.layout(innerWidth > innerHeight ? 'l' : 'p');
      // the stills' helpers (tools/media/shots.js MS) read per-view lens overrides by M.v
      M.v = innerWidth > innerHeight ? 'l' : 'p';
      await A.freshStart(item, innerWidth > innerHeight ? 'l' : 'p', M);
      T.booted = true;
    },

    async run(name) {
      const s = T.shots.find((x) => x.name === name);
      if (!s) throw new Error('no such shot: ' + name);
      await T.boot(s);
      M.camFree(); T.pre = null; T.hold = false;
      if (TA.reset) TA.reset();
      if (TA.hud) TA.hud(!!(s.hud ?? s.screen));
      const d = A.defaults || {};
      if (A.hour && (s.hour ?? d.hour) !== undefined) await A.hour(s.hour ?? d.hour);
      if (A.weather && (s.weather ?? d.weather) !== undefined) await A.weather(s.weather ?? d.weather);
      if (A.settle) await A.settle();
      H.seed(4242 + (s.seed ?? 0));
      const c = {};
      await s.setup(M, A, T, c);
      if (s.screen) { await T.screenRec(s, c); return; }
      await T.recStart(name + '-' + (innerWidth > innerHeight ? 'l' : 'p'));
      const act = s.action ? s.action(M, A, T, c) : Promise.resolve();
      await M.secs(s.dur);
      await T.recStop();
      await Promise.race([act, M.frames(1)]);
      if (s.after) await s.after(M, A, T, c);
      T.note(name + ': ' + T.sent + ' frames sent');
    },
    /** a `screen` shot: frozen frame by frame for the shooter's screenshots (see the top) */
    async screenRec(s, c) {
      H.freeze();
      T.holdCss();
      T.scrN = Math.round(s.dur * T.fps); T.scrI = 0;
      const act = s.action ? s.action(M, A, T, c) : Promise.resolve();
      await new Promise((resolve) => { T._scrDone = resolve; T.phase = 'rec'; });
      T.phase = 'after';
      await Promise.race([act, M.frames(1)]);
      if (s.after) await s.after(M, A, T, c);
      T.note(s.name + ': ' + T.scrN + ' screenshots');
    },
    /** pause every running CSS animation; they move only in scrStep */
    holdCss() { for (const a of document.getAnimations()) if (a.playState === 'running') { try { a.pause(); } catch (e) { /* gone */ } } },
    /** after a screenshot: the next frame (two 60 Hz steps), resolved frozen; 'end' after the last */
    scrStep() {
      if (++T.scrI >= T.scrN) { const r = T._scrDone; T._scrDone = null; H.thaw(); if (r) r(); return Promise.resolve('end'); }
      const per = 1000 / T.fps;
      for (const a of document.getAnimations()) if (a.playState === 'paused') { try { a.currentTime = (a.currentTime ?? 0) + per; } catch (e) { /* gone */ } }
      return new Promise((resolve) => {
        T._stepped = () => { T.holdCss(); setTimeout(() => resolve(T.scrI), 20); };
        T.stopAt = H.frame + Math.round(60 / T.fps);
        H.thaw();
      });
    },
    /** T.done: a promise of the final status, for shoot.mjs to await */
    start(name) {
      T.status = 'running'; T.error = ''; T.notes = []; T.sent = 0; T.phase = 'setup';
      T.done = T.run(name).then(() => { T.status = 'done'; }, (e) => { T.status = 'error'; T.error = String((e && e.stack) || e); T.rec = null; if (H.frozen) H.thaw(); }).then(() => T.status);
      return 'started';
    },
  });
})();

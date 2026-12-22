// The in-page screen checks of the polish run: stage a state, then measure what is on the glass from outside,
// by the DOM alone, so the checks keep working while the HUD is rebuilt. Added to PK (page/kit.js).
(() => {
  const D = window.__dw, g = D.game, A = window.MEDIA_ADAPTER, PK = window.PK, P = g.player;
  const ui = document.getElementById('ui');
  const BTN = '[data-btn], .rb, button';
  const TAP = '[data-btn], .rb, button, .btn, .op, .tab, .xbtn, .tile, input, select';

  const vis = (e) => {
    for (let x = e; x && x !== document.documentElement; x = x.parentElement) {
      const c = getComputedStyle(x);
      if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.05) return false;
    }
    return true;
  };
  const name = (e) => {
    if (e.dataset.btn) return 'button ' + e.dataset.btn;
    const c = [...e.classList].filter((k) => !['h', 'sh', 'hide', 'on', 'big'].includes(k)).slice(0, 2).join('.') || e.tagName.toLowerCase();
    const t = (e.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 22);
    return t ? `${c} "${t}"` : c;
  };
  const R = Math.round;
  const cross = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  const roundOf = (e, r) => { const c = getComputedStyle(e).borderTopLeftRadius; return Math.abs(r.width - r.height) < 2 && (c.endsWith('%') ? parseFloat(c) >= 50 : parseFloat(c) >= r.width / 2 - 1); };
  /** how far two shapes push into each other, px (round buttons by their circles) */
  const deep = (a, b) => {
    if (a.round && b.round) return a.r.width / 2 + b.r.width / 2 - Math.hypot(a.r.left + a.r.width / 2 - b.r.left - b.r.width / 2, a.r.top + a.r.height / 2 - b.r.top - b.r.height / 2);
    if (!a.round && !b.round) return Math.min(Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top));
    const c = a.round ? a.r : b.r, q = a.round ? b.r : a.r, x = c.left + c.width / 2, y = c.top + c.height / 2;
    return c.width / 2 - Math.hypot(x - Math.max(q.left, Math.min(x, q.right)), y - Math.max(q.top, Math.min(y, q.bottom)));
  };
  /** nearest ancestor that scrolls, or null */
  const scroller = (e) => { for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) { const c = getComputedStyle(x); if (/auto|scroll/.test(c.overflowY + c.overflowX) && (x.scrollHeight > x.clientHeight + 1 || x.scrollWidth > x.clientWidth + 1)) return x; } return null; };
  const ownText = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());

  /** what is on top: an open panel, a conversation, a note, the death card; or the HUD itself */
  const cover = () => [...ui.children].filter((e) => (e.matches('.pn-back, .dlg, .dead, .ending') || (e.matches('.chat') && ui.classList.contains('chatting'))) && vis(e)).at(-1) ?? null;

  Object.assign(PK, {
    /** CSS fades run on real time, the game does not: end every one that has an end */
    faded() { for (const a of document.getAnimations()) { try { if (Number.isFinite(a.effect.getComputedTiming().endTime)) a.finish(); } catch { /* endless */ } } },
    check(world) {
      const at = [...document.querySelectorAll('#ui *')].filter((e) => e.scrollTop).map((e) => [e, e.scrollTop]), out = PK.checkNow(world);
      for (const e of document.querySelectorAll('#ui [data-scroll], #ui .scroll, #ui .cmp')) e.scrollTop = at.find((x) => x[0] === e)?.[1] ?? 0; // as it was, for the picture
      return out;
    },
    checkNow(world) {
      PK.faded();
      const W = innerWidth, H = innerHeight, fails = [], add = (kind, what) => { if (!fails.some((f) => f.kind === kind && f.what === what)) fails.push({ kind, what }); };
      const touch = matchMedia('(pointer: coarse)').matches, top = cover(), root = top ?? ui;
      let thumbs = 0;
      if (!top) { // the HUD: its own frames against each other
        const units = [];
        const push = (e, button) => {
          if (!vis(e)) return;
          let r = e.getBoundingClientRect();
          if (r.width >= W * 0.9 && r.height >= H * 0.9) return; // a full-screen layer
          if (!button && e.children.length) { // a lane is as big as what is in it
            const kids = [...e.children].filter(vis).map((k) => k.getBoundingClientRect()).filter((k) => k.width > 1 && k.height > 1);
            if (kids.length) { const x0 = Math.min(...kids.map((k) => k.left)), y0 = Math.min(...kids.map((k) => k.top)); r = new DOMRect(x0, y0, Math.max(...kids.map((k) => k.right)) - x0, Math.max(...kids.map((k) => k.bottom)) - y0); }
          }
          if (r.width < 2 || r.height < 2 || r.right < 0 || r.bottom < 0 || r.left > W || r.top > H) return;
          units.push({ e, r, button, round: roundOf(e, r) });
        };
        for (const t of ui.children) {
          if (t.matches(BTN)) { push(t, true); continue; }
          const inner = [...t.querySelectorAll(BTN)];
          if (inner.length) for (const b of inner) push(b, true); else push(t, false);
        }
        for (let i = 0; i < units.length; i++) for (let j = i + 1; j < units.length; j++) {
          const a = units[i], b = units[j];
          if (!a.e.contains(b.e) && !b.e.contains(a.e) && cross(a.r, b.r) > 6 && deep(a, b) > 1.5) add('overlap', `${name(a.e)} over ${name(b.e)}`);
        }
        for (const u of units) if (u.r.left < -2 || u.r.top < -2 || u.r.right > W + 2 || u.r.bottom > H + 2) add('cut', `${name(u.e)} runs off the screen`);
        const mid = { left: W * 0.3, right: W * 0.7, top: H * 0.22, bottom: H * 0.75 };
        for (const u of units) if (world && !/prompt|interact|\bxh\b|\bsaid\b/.test(u.e.className + ' ' + (u.e.dataset.btn ?? '')) && cross(u.r, mid) > 6) add('middle', name(u.e));
        thumbs = units.filter((u) => u.button && u.e.dataset.btn).length;
        if (touch) for (const u of units) if (u.button && Math.min(u.r.width, u.r.height) < 43.5) add('small', `${name(u.e)}, ${R(Math.min(u.r.width, u.r.height))} px`);
      } else { // a page over the game: every control can be reached and is the thing under the finger
        const taps = [...root.querySelectorAll(TAP)].filter((e) => vis(e) && !e.matches('.row .tile')); // (a shop row's picture is not a button)
        const boxes = [];
        for (const e of taps) {
          const s = scroller(e);
          if (s) e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
          if (r.width < 1) continue;
          if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) add('cut', `${name(e)} runs off the screen`);
          else { const hit = document.elementFromPoint(x, y); if (hit && !e.contains(hit) && !hit.contains(e)) add('covered', `${name(e)} is under ${name(hit)}`); }
          if (touch && Math.min(r.width, r.height) < 43.5) add('small', `${name(e)}, ${R(Math.min(r.width, r.height))} px`);
          if (!s) boxes.push({ e, r, round: roundOf(e, r) });
        }
        for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) if (!boxes[i].e.contains(boxes[j].e) && !boxes[j].e.contains(boxes[i].e) && cross(boxes[i].r, boxes[j].r) > 6 && deep(boxes[i], boxes[j]) > 1.5) add('overlap', `${name(boxes[i].e)} over ${name(boxes[j].e)}`);
      }
      // words: none cut by their own box, by a box that hides what spills, or by the edge; none too small to read
      for (const e of root.querySelectorAll('*')) {
        if (!ownText(e) || !vis(e) || (!top && e.closest('.pn-back, .dlg, .dead'))) continue;
        const c = getComputedStyle(e), r = e.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) continue;
        if (c.overflow !== 'visible' && c.display !== 'inline' && (e.scrollWidth > e.clientWidth + 1 || (e.scrollHeight > e.clientHeight + 2 && !/auto|scroll/.test(c.overflowY)))) add('cut', `words in ${name(e)}`);
        if (scroller(e)) continue;
        if ((r.left < -2 || r.right > W + 2 || r.top < -2 || r.bottom > H + 2) && r.right > 0 && r.left < W && r.bottom > 0 && r.top < H) add('cut', `words off the screen in ${name(e)}`);
        if (parseFloat(c.fontSize) < 9.5) add('tiny', `${name(e)}, ${parseFloat(c.fontSize).toFixed(1)} px letters`);
      }
      return { fails, thumbs, touch, top: top ? top.className : 'hud' };
    },

    // ------------------------------------------------------------------ the states
    async stage(s) {
      const pn = D.panels, q = g.quests;
      pn.close(true); q.endTalk(); PK.let_go(); if (D.life.chat.open && matchMedia('(pointer: coarse)').matches) D.life.chat.toggle(false);
      if ('statsOpen' in pn) pn.statsOpen = false;
      if (g.systems.dead) { g.systems.respawn(); await PK.secs(2); }
      g.input.release('ranged'); if (g.actions.aimMode) { g.input.tap('ranged'); await PK.secs(0.5); }
      const [kind, arg] = s.split(':');
      const dock = async () => { PK.calm(); A.place(-66, 108, Math.atan2(-4, -7), null); await PK.secs(9); if (g.director?.playing) { g.director.stop('skip'); await PK.secs(1); } }; // (a scene has the hero: no panel opens)
      switch (kind) {
        case 'rest': await dock(); break;
        case 'walk': await dock(); A.stick({ x: 0, y: 1 }); await PK.secs(0.8); break;
        case 'fight': case 'aim': {
          A.tide(0.5); PK.calm(); A.place(-124, 78, Math.atan2(-10, -8)); await PK.secs(7);
          for (const [x, z] of [[-127.5, 76], [-125, 73.5]]) A.spawn('sandCrab', x, z, { level: 2 });
          await PK.secs(kind === 'fight' ? 3 : 1);
          if (kind === 'aim') { g.input.tap('ranged'); await PK.secs(1); if (!g.actions.aimMode && !matchMedia('(pointer: coarse)').matches) { g.input.press('ranged'); await PK.secs(0.6); } }
          break;
        }
        case 'boss': // Bosun Rustjaw in the wreck, the sea drained: the real fight, just begun
          PK.calm(); A.tide(0.5); await PK.secs(2);
          A.place(-165, 58, Math.atan2(-7, -6), -2.5);
          await PK.until(() => { PK.push(-172, 52); return g.combat.activeBoss; }, 20); PK.let_go(); await PK.secs(6); break;
        case 'sail': PK.calm(); A.sail(-20, 150, 1.2); await PK.secs(8); break;
        case 'swim': PK.calm(); A.place(-20, 145, 0, -6); await PK.secs(3); if (P.mode !== 'swim') throw new Error('not swimming: ' + P.mode); break;
        case 'talk': { await dock(); const n = q.npcs.find((x) => x.id === arg); A.place(n.pos.x + 1.6, n.pos.z + 1.2, 0, n.pos.y); q.talk(arg); await PK.secs(6); break; }
        case 'dead': await dock(); A.god(false); P.takeDamage(99999, 'melee'); await PK.secs(5); break;
        case 'panel': { await dock(); if (arg === 'shop') pn.shopId = PK.shop; pn.open(arg); await PK.secs(0.3); break; }
        // the rest is newer than V2: a tree without it says 'hud' and is not checked
        case 'stats': { await dock(); pn.statsOpen = true; pn.selItem = null; pn.open('bag'); await PK.secs(0.3); if (!ui.querySelector('.srow')) pn.close(true); break; }
        case 'large': { await dock(); if (!('text' in pn.settings)) break; pn.settings.text = 2; pn.applySettings(); pn.open(arg); await PK.secs(0.3); break; }
        case 'medium': if ('text' in pn.settings) { pn.settings.text = 1; pn.applySettings(); } break;
        case 'chat': { await dock(); D.life.chat.toggle(true); await PK.secs(0.5); break; }
        case 'ending': g.bus.emit('trigger', { id: 'ending' }); for (let i = 0; i < 30 && !ui.querySelector('.ending'); i++) await new Promise((r) => setTimeout(r, 200)); await PK.secs(23); break;
        default: throw new Error('no state ' + s);
      }
      PK.faded();
      return cover()?.className ?? 'hud';
    },
    tabs() { return cover()?.querySelectorAll('.tab').length ?? 0; },
    async tab(i) { D.panels.tab = i; D.panels.render(); await PK.run(4); },
    /** a bag with something in every pocket, dollars, and the story half told */
    async stock() {
      await PK.story('mq04_wreck', PK.bossStep('mq04_wreck', 'rustjaw')); // (a story told once cannot be told back: the boss's step serves every screen)
      const ids = (await import('/__polish/items.js')).ITEMS ?? [];
      let n = 0;
      for (const it of ids) if (n < 40 && !g.progress.has(it.id)) { g.progress.give(it.id, 1, true); n++; }
      PK.shop = 'port_general';
      return n;
    },
  });
})();

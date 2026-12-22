// The page's half of the random player: half an hour of anything a thumb can do, and some things only bad luck does.
// Every choice comes from the seed, so a run that fails can be run again.
(() => {
  const H = window.__media, D = window.__dw, g = D.game, A = window.MEDIA_ADAPTER, PK = window.PK, SM = window.SM, P = g.player;
  let s = 1; const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = (a) => a[Math.floor(r() * a.length)], B = ['attack', 'attack', 'attack', 'heavy', 'jump', 'jump', 'dodge', 'skill', 'interact', 'interact', 'ranged', 'fire', 'swap', 'potion', 'whistle', 'dive', 'lock', 'barrel'];
  const M = (window.MK = { log: [], bad: [], done: {}, last: '' });
  const say = (w) => { M.last = `${(H.frame / 60).toFixed(0)}s ${w}`; M.log.push(M.last); if (M.log.length > 60) M.log.shift(); const k = w.split(' ')[0]; M.done[k] = (M.done[k] ?? 0) + 1; };
  const bad = (what) => { if (M.bad.length < 60 && !M.bad.some((b) => b.what === what)) M.bad.push({ what, at: M.last, frame: H.frame, pos: [P.pos.x, P.pos.y, P.pos.z].map((v) => +v.toFixed(1)), mode: P.mode, before: M.log.slice(-6) }); };
  const num = (v) => Number.isFinite(v.x + v.y + v.z);
  let hush = 0, frozen = 0, lastTime = 0;
  /** every frame: nothing is NaN, nobody is under the world, the world goes on when nothing holds it */
  const watch = () => {
    if (!num(P.pos) || !num(P.vel)) bad('the hero is nowhere');
    if (!num(g.gfx.camera.position) || !Number.isFinite(g.gfx.camera.quaternion.w)) bad('the lens is nowhere');
    if (P.pos.y < -300 || Math.abs(P.pos.x) > 900 || Math.abs(P.pos.z) > 900) bad('the hero has left the world');
    for (const e of g.combat.enemies) if (!num(e.pos)) { bad(`${e.defId} is nowhere`); break; }
    const b = g.systems.boat; if (b && !num(b.pos)) bad('the boat is nowhere');
    if (g.stumbles.size) for (const k of g.stumbles.keys()) bad('a frame broke: ' + k.slice(0, 240));
    // time must run unless something says why not
    const held = g.paused || g.lost || !!g.cam.shot || g.director.playing || g.quests.dialog || D.panels.isOpen || g.systems.dead;
    if (held || g.time !== lastTime) frozen = 0; else if (++frozen === 240) bad('the world stands still and nothing holds it');
    if (g.paused && !g.quests.dialog && !D.panels.isOpen) { if (++hush === 240) bad('paused with no menu, talk or note up'); } else hush = 0;
    lastTime = g.time;
  };
  const tapDom = (el) => { const b = el.getBoundingClientRect(), o = { bubbles: true, cancelable: true, clientX: b.x + b.width / 2, clientY: b.y + b.height / 2, pointerId: 77, pointerType: 'touch', isPrimary: true }; el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointerup', o)); el.click?.(); };
  const seen = (el) => { const b = el.getBoundingClientRect(); return b.width > 4 && b.height > 4 && b.right > 0 && b.bottom > 0 && b.x < innerWidth && b.y < innerHeight && getComputedStyle(el).visibility !== 'hidden'; };
  /** a talk or a menu: tap about in it for a while, then leave it */
  const inMenus = async () => {
    for (let i = 0; i < 2 + r() * 7; i++) {
      const els = [...g.ui.querySelectorAll('[data-ui] button, [data-ui] [role=button], [data-ui] .btn, .dlg button, .dlg [data-i], .pn-tab, .pn-back .c')].filter(seen).filter((e) => !/quit|title|new game|erase|start again/i.test(e.textContent));
      if (els.length) tapDom(pick(els)); await PK.secs(0.15 + r() * 0.5);
      if (!g.quests.dialog && !D.panels.isOpen) return;
    }
    if (g.quests.dialog) { for (let i = 0; i < 40 && g.quests.dialog; i++) { g.input.tap('interact'); await PK.secs(0.2); } if (g.quests.dialog) g.quests.endTalk(); }
    if (D.panels.isOpen) { D.panels.close(); await PK.secs(0.2); if (D.panels.isOpen) { const n = g.ui.querySelector('.note'); if (n) tapDom(n); } }
  };
  const ACTS = {
    async walk() { const a = r() * 6.28, k = 0.4 + r() * 0.6; A.stick({ x: Math.cos(a) * k, y: Math.sin(a) * k }); const turn = (r() - 0.5) * 0.06, o = PK.each(() => { g.cam.yaw += turn; }); for (let i = 0; i < 1 + r() * 6; i++) { await PK.secs(0.4 + r()); if (r() < 0.6) g.input.tap(pick(B)); } o(); A.stick(null); },
    async mash() { for (let i = 0; i < 6 + r() * 24; i++) { g.input.tap(pick(B)); await PK.run(2 + Math.floor(r() * 14)); } },
    async thumbs() { // real pointers on the glass: stick, look and buttons at once, some let go off the edge, some cancelled
      const send = (t, id, x, y, el) => (el ?? document.elementFromPoint(Math.max(1, Math.min(innerWidth - 1, x)), Math.max(1, Math.min(innerHeight - 1, y))) ?? document.body).dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', clientX: x, clientY: y }));
      const ids = [-3, 12, 5], at = ids.map((_, i) => [innerWidth * (i ? 0.55 + r() * 0.4 : 0.1 + r() * 0.3), innerHeight * (0.4 + r() * 0.5)]);
      ids.forEach((id, i) => send('pointerdown', id, ...at[i]));
      for (let k = 0; k < 20 + r() * 60; k++) { ids.forEach((id, i) => { at[i][0] += (r() - 0.5) * 30; at[i][1] += (r() - 0.5) * 30; send('pointermove', id, ...at[i]); }); await PK.run(2); }
      ids.forEach((id, i) => send(r() < 0.3 ? 'pointercancel' : 'pointerup', id, ...at[i])); await PK.run(3);
      if (Math.hypot(g.input.move.x, g.input.move.y) > 0 && !A._stick) bad('the stick stays pushed with no thumb on it');
      if (g.input.down.size) { await PK.run(5); if (g.input.down.size) bad('buttons stay down: ' + [...g.input.down].join(',')); }
    },
    async menu() { g.input.tap(pick(['menu', 'bag', 'journal', 'map'])); await PK.run(3); await inMenus(); },
    async talk() { const f = [...(g.quests.interactables ?? [])].filter((i) => !i.used && i.pos && num(i.pos)); if (!f.length) return; const i = pick(f); P.teleport(i.pos.x + 0.9, i.pos.y + 0.4, i.pos.z + 0.6); await PK.secs(0.8); g.input.tap('interact'); await PK.secs(0.5); await inMenus(); },
    async person() { const n = pick(g.quests.npcs ?? []); if (!n?.pos) return; P.teleport(n.pos.x + 1, n.pos.y + 0.3, n.pos.z + 0.8); await PK.secs(0.8); g.input.tap('interact'); await PK.secs(0.5); await inMenus(); },
    async place() { const id = pick(Object.keys(SM.VIEWS).filter((v) => v !== 'title')); say('place ' + id); try { await Promise.race([SM.go(id), PK.secs(40)]); } catch (e) { bad(`staging ${id}: ${e}`); } },
    async fight() { const n = 1 + Math.floor(r() * 4); for (let i = 0; i < n; i++) { const e = pick(M.roster); try { A.spawn(e, P.pos.x + (r() - 0.5) * 12, P.pos.z + (r() - 0.5) * 12, {}); } catch (err) { bad(`spawn ${e}: ${err}`); } } for (let i = 0; i < 10 + r() * 40; i++) { if (r() < 0.25) A.stick({ x: r() * 2 - 1, y: r() * 2 - 1 }); g.input.tap(pick(B)); await PK.run(4 + Math.floor(r() * 16)); } A.stick(null); },
    async sail() { A.sail(-200 + r() * 400, -200 + r() * 400, r() * 6.28); for (let i = 0; i < 6; i++) { A.stick({ x: (r() - 0.5) * 2, y: 1 }); await PK.secs(1 + r() * 2); } A.stick(null); if (r() < 0.6) g.input.tap('interact'); },
    async warp() { const deep = r() < 0.4; A.place((r() - 0.5) * 500, (r() - 0.5) * 500, r() * 6.28, null, deep ? -84 : 400); },
    async dive() { A.place((r() - 0.5) * 400, (r() - 0.5) * 400, r() * 6.28, -4 - r() * 30); for (let i = 0; i < 5; i++) { A.stick({ x: r() * 2 - 1, y: 1 }); g.input.tap(pick(['dodge', 'jump', 'attack', 'interact'])); await PK.secs(0.8); } A.stick(null); },
    async scene() { const id = pick(SM.SCENES.filter((x) => x !== 'supper')); say('scene ' + id); const p = SM.scene(id); if (r() < 0.6) { await PK.secs(3 + r() * 5); g.input.tap(pick(['interact', 'jump', 'menu', 'attack'])); const k = g.ui.querySelector('.skip,[data-skip]'); if (k && r() < 0.6) tapDom(k); } await p; },
    async die() { A.god(false); await PK.run(2); P.takeDamage(1e6, 'shot', { knockback: 3 }); await PK.secs(4 + r() * 3); if (g.systems.dead) { const b = [...g.ui.querySelectorAll('button')].filter(seen); if (b.length) tapDom(pick(b)); await PK.secs(2); if (g.systems.dead) g.systems.respawn(); } await PK.secs(1); },
    async hide() { const was = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden'); Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); await PK.run(2); Object.defineProperty(document, 'hidden', { get: () => false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); void was; await PK.secs(0.5); if (D.panels.isOpen) await inMenus(); },
    async turnPhone() { M.turn = (M.turn ?? 0) + 1; await PK.secs(2); },
    async gone() { const x = g.gfx.renderer.getContext().getExtension('WEBGL_lose_context'); if (!x) return; x.loseContext(); await new Promise((f) => setTimeout(f, 300)); x.restoreContext(); for (let i = 0; i < 40 && g.lost; i++) await new Promise((f) => setTimeout(f, 100)); if (g.lost) bad('the graphics context did not come back'); await PK.secs(1); },
    async weather() { if (r() < 0.5) await A.weather({ x: P.pos.x, z: P.pos.z, peak: 0.6 + r() * 0.4 }); else await A.weather('clear'); A.hour(r() * 24); A.tide(r()); },
    async rest() { await PK.secs(1 + r() * 4); },
  };
  const WEIGHT = { walk: 16, mash: 8, thumbs: 6, menu: 7, talk: 9, person: 6, place: 6, fight: 10, sail: 5, warp: 6, dive: 4, scene: 3, die: 3, hide: 3, turnPhone: 3, gone: 1, weather: 3, rest: 2 };
  const BAG = Object.entries(WEIGHT).flatMap(([k, n]) => Array(n).fill(k));
  M.start = (seed, only) => { s = seed | 0; A.god(true); M.only = only; M.roster = D.defs.foes; M.off = PK.each(watch); M.t0 = H.frame; let n = 0; M.pics = PK.each(() => { PK.draw(++n % 3 === 0); }); };
  /** play on for so many seconds of the game's time */
  M.play = async (secs) => {
    const end = H.frame + secs * 60;
    while (H.frame < end) {
      const a = M.only ? pick(M.only) : pick(BAG); if (a !== 'place' && a !== 'scene') say(a);
      A.god(a === 'die' ? false : r() < 0.8);
      try { await ACTS[a](); } catch (e) { bad(`${a} threw: ${String(e?.stack ?? e).slice(0, 300)}`); }
      A.stick(null); if (g.quests.dialog || D.panels.isOpen) await inMenus();
      if (g.systems.dead) { await PK.secs(6); if (g.systems.dead) g.systems.respawn(); }
      if (g.combat.enemies.length > 40) A.clear?.();
      await PK.run(6);
    }
    return { frame: H.frame - M.t0, bad: M.bad.splice(0), last: M.last, done: M.done, turn: M.turn ?? 0, enemies: g.combat.enemies.length };
  };
})();

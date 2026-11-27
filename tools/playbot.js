// Dev helper for driving the game from a browser console / automation.
// Paste (or eval) this once per page load, then: await __bot.talk('nana'), await __bot.kill('sandCrab', 4), ...
(() => {
  const g = window.__dw.game, q = g.quests, dw = window.__dw;
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const bot = {
    w,
    log: [],
    note(s) { bot.log.push(s); return s; },
    step() { const t = q.tracked(); return t ? `${t.id}: ${t.step} [${t.objectives.map((o) => `${o.have}/${o.need}`).join(' ')}]` : 'none'; },
    async tp(x, z, y) { dw.tp(x, z, y); await w(350); },
    async talk(id, pick = 0) {
      const n = q.npcs.find((n) => n.id === id);
      if (!n) return bot.note('no npc ' + id);
      dw.tp(n.pos.x + 1.1, n.pos.z + 1.1, n.pos.y + 0.2); await w(450);
      g.systems.interact();
      for (let i = 0; i < 40; i++) { if (q.dialog) q.choose(Math.min(pick, (q.dialog.options?.length ?? 1) - 1)); await w(25); }
      return bot.step();
    },
    async use(id) {
      const it = q.interactables.find((i) => i.id === id);
      if (!it) return bot.note('no ia ' + id);
      dw.tp(it.pos.x + 0.5, it.pos.z + 0.5, it.pos.y + 0.4); await w(500);
      const p = g.systems.prompt;
      if (!p || p.id !== id) bot.note(`prompt for ${id}: ${p ? p.id : 'none'} (enabled ${it.enabled}, visible ${it.visible})`);
      q.use(id); await w(150);
      return bot.step();
    },
    /** beat n enemies of the given kinds by brute force (strikes), standing next to each */
    async kill(defIds, n = 1, power = 60) {
      const ids = [].concat(defIds); let done = 0;
      for (let guard = 0; guard < n * 4 && done < n; guard++) {
        const p = g.player.pos;
        const es = g.combat.enemies.filter((e) => ids.includes(e.defId) && e.hp > 0).sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p));
        if (!es.length) { bot.note('no live ' + ids.join('/')); await w(600); continue; }
        const e = es[0];
        dw.tp(e.pos.x - 1.6, e.pos.z, e.pos.y + 0.3); await w(250);
        for (let i = 0; i < 400 && e.hp > 0; i++) { g.combat.strike(e.id, g.progress.melee, power, 'slash'); await w(60); }
        if (e.hp <= 0) done++;
      }
      await w(300);
      return bot.step();
    },
    /** play the opening up to owning the boat, then take the helm */
    async toBoat(x, z, yaw) {
      await bot.talk('nana'); await bot.kill('sandCrab', 4); await bot.talk('nana');
      for (const id of ['plank_1', 'plank_2', 'plank_3']) await bot.use(id);
      const nest = q.interactables.find((i) => i.id === 'sailcloth_nest');
      dw.tp(nest.pos.x, nest.pos.z, nest.pos.y + 2); await w(900); q.use('sailcloth_nest'); await w(100);
      await bot.talk('nana'); await bot.talk('nana');
      const s = g.systems;
      dw.tp(s.boat.pos.x + 2.2, s.boat.pos.z + 0.5, 0.5); await w(900); s.interact(); await w(600);
      if (x !== undefined) s.boat.place(x, z, yaw ?? 0);
      return bot.step() + ' sailing=' + s.sailing;
    },
    give(id, n = 1) { g.progress.give(id, n); },
    level(n) { while (g.progress.sheet.level < n) g.progress.addXp(g.progress.sheet.xpNext - g.progress.sheet.xp + 1); },
    state() { const p = g.player.pos, s = g.progress.sheet; return { pos: [p.x, p.y, p.z].map((v) => +v.toFixed(1)), mode: g.player.mode, lvl: s.level, hp: Math.round(s.hp), place: g.systems.place, layer: g.systems.layer, step: bot.step() }; },
  };
  window.__bot = bot;
  return 'bot ready';
})();

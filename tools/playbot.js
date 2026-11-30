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
    // ---- generic main-quest runner: reports every place the world does not yet let the quest through
    async defs() {
      return dw.defs;
    },
    async goto(ref) {
      const D = await bot.defs();
      if (!ref) return false;
      if (ref.place) {
        const p = D.places.find((x) => x.id === ref.place); if (!p) return false;
        if (p.layer === 'sea') {
          // somewhere inside the place with real water over it
          let bx = p.x, bz = p.z, ok = false;
          for (let r = 0; r < p.r - 4 && !ok; r += 6) for (let a = 0; a < 6.28 && !ok; a += 0.5) { const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (g.world.sea.surfaceAt(x, z) - g.world.sea.floorAt(x, z) > 7) { bx = x; bz = z; ok = true; } }
          dw.tp(bx, bz, g.world.sea.level - 3.5);
        } else { const y = p.layer === 'deep' ? g.world.groundAt(p.x, p.z, -100) : Math.max(g.world.groundAt(p.x, p.z, 400), 0.5); dw.tp(p.x, p.z, y + 0.3); }
      }
      else if (ref.ia) { const it = q.interactables.find((i) => i.id === ref.ia); if (!it) return false; dw.tp(it.pos.x + 0.8, it.pos.z + 0.8, it.pos.y + 0.4); }
      else if (ref.npc) { const n = q.npcs.find((i) => i.id === ref.npc); if (!n) return false; dw.tp(n.pos.x + 1.2, n.pos.z + 1.2, n.pos.y + 0.3); }
      else if (ref.at) { const [x, z, mode] = ref.at; dw.tp(x, z, mode === 'deep' ? g.world.groundAt(x, z, -100) + 0.3 : undefined); }
      else if (ref.near) { dw.tp(ref.near.x, ref.near.z, ref.near.minY !== undefined ? ref.near.minY + 3 : ref.near.maxY !== undefined ? Math.min(ref.near.maxY, g.world.groundAt(ref.near.x, ref.near.z, 400) + 0.3) : undefined); }
      else return false;
      await w(700);
      return true;
    },
    async main(maxIter = 200, until = '') {
      const D = await bot.defs(), out = [];
      const say = (s) => { out.push(s); };
      for (let it = 0; it < maxIter; it++) {
        const views = q.quests();
        const next = D.main.find((d) => (views.find((v) => v.id === d.id)?.state ?? 'none') !== 'done');
        if (!next) { say('ALL MAIN QUESTS DONE'); break; }
        if (until && next.id === until) { say('stopped before ' + until); break; }
        const v = views.find((x) => x.id === next.id), st = v?.state ?? 'none';
        if (st === 'none' || st === 'available' || st === 'locked') {
          if (g.progress.sheet.level < next.level) bot.level(next.level);
          if (next.giver) { const r = await bot.talk(next.giver); if (q.questState(next.id).state === 'locked' || q.questState(next.id).state === 'available') { say(`CANNOT START ${next.id} via ${next.giver}: ${JSON.stringify(q.questState(next.id))} req ${JSON.stringify(next.requires ?? {})}`); await w(500); if (it > 3 && out.filter((x) => x.startsWith('CANNOT START ' + next.id)).length > 3) break; } }
          else { await w(600); if ((q.quests().find((x) => x.id === next.id)?.state ?? 'none') === 'none') { say(`WAITING auto-start ${next.id}: ${JSON.stringify(q.questState(next.id))} req ${JSON.stringify(next.requires ?? {})}`); if (out.filter((x) => x.startsWith('WAITING auto-start ' + next.id)).length > 3) break; } }
          continue;
        }
        if (st === 'ready') { await bot.talk(next.turnIn ?? next.giver); continue; }
        const si = q.questState(next.id).step, step = next.steps[si];
        if (!step) { say(`no step ${si} in ${next.id}`); break; }
        const ov = q.quests().find((x) => x.id === next.id).objectives;
        for (let oi = 0; oi < step.objectives.length; oi++) {
          const o = step.objectives[oi];
          if (ov[oi]?.done) continue;
          const tag = `${next.id}#${si} ${o.kind}`;
          if (o.kind === 'talk') await bot.talk(o.npc);
          else if (o.kind === 'kill') {
            let live = g.combat.enemies.filter((e) => o.enemies.includes(e.defId) && e.hp > 0);
            if (!live.length) { await bot.goto(step.marker ?? (o.place ? { place: o.place } : { place: next.area })); await w(1500); live = g.combat.enemies.filter((e) => o.enemies.includes(e.defId) && e.hp > 0); }
            if (!live.length) { say(`${tag}: NO ENEMY ${o.enemies.join('/')} alive anywhere`); await w(1500); }
            else await bot.kill(o.enemies, (o.need ?? 1) - (ov[oi]?.have ?? 0), 400);
          } else if (o.kind === 'collect') {
            for (const id of o.hint ?? []) { if (g.progress.count(o.item) >= (o.need ?? 1)) break; await bot.use(id); }
            if (g.progress.count(o.item) < (o.need ?? 1)) { say(`${tag}: could not collect ${o.item}`); g.progress.give(o.item, (o.need ?? 1) - g.progress.count(o.item)); }
          } else if (o.kind === 'use') {
            const need = (o.need ?? 1);
            for (const id of o.ids) { const cur = q.quests().find((x) => x.id === next.id); if (q.questState(next.id).step !== si || cur.objectives[oi]?.done) break; const before = bot.log.length; await bot.use(id); if (bot.log.length > before) say(`${tag}: ${bot.log[bot.log.length - 1]}`); if (need === 1) break; }
          } else if (o.kind === 'reach') {
            await bot.goto(o.place ? { place: o.place } : { at: o.point.at }); await w(900);
          } else if (o.kind === 'trigger') {
            const alt = o.alt ?? {};
            if (alt.lowTide) { /* a bell was rung; wait for the water */ for (let k = 0; k < 40 && q.questState(next.id).step === si; k++) await w(500); }
            else if (alt.mode === 'sail') { const s = g.systems; if (s.boat) { dw.tp(s.boat.pos.x + 2.2, s.boat.pos.z + 0.5, 0.5); await w(900); s.interact(); await w(700); } }
            else if (alt.near) await bot.goto({ near: alt.near });
            else if (alt.away) { dw.tp(alt.away.x + alt.away.r + 12, alt.away.z); await w(900); }
            else if (alt.place) await bot.goto({ place: alt.place });
            else if (o.at) await bot.goto(o.at);
            await w(1200);
            if (q.questState(next.id).step === si && !(q.quests().find((x) => x.id === next.id).objectives[oi]?.done)) { say(`${tag}: TRIGGER '${o.id}' did not fire by going there (alt ${JSON.stringify(alt)}); forcing it`); g.bus.emit('trigger', { id: o.id }); await w(300); }
          } else say(`${tag}: unhandled`);
        }
        await w(200);
        if (g.systems.sailing && !(step.objectives[0].kind === 'reach')) { g.systems.interact(); await w(400); }
        if (g.systems.dead) { say(`DIED at ${tag0(next, si)}`); g.systems.respawn(); await w(1500); }
      }
      function tag0(n, si) { return `${n.id}#${si}`; }
      return out.concat(bot.log.map((l) => 'log: ' + l)).join('\n') + '\nNOW ' + JSON.stringify(bot.state());
    },
    give(id, n = 1) { g.progress.give(id, n); },
    level(n) { while (g.progress.sheet.level < n) g.progress.addXp(g.progress.sheet.xpNext - g.progress.sheet.xp + 1); },
    state() { const p = g.player.pos, s = g.progress.sheet; return { pos: [p.x, p.y, p.z].map((v) => +v.toFixed(1)), mode: g.player.mode, lvl: s.level, hp: Math.round(s.hp), place: g.systems.place, layer: g.systems.layer, step: bot.step() }; },
  };
  window.__bot = bot;
  return 'bot ready';
})();

// The in-page half of the polish run: the frame pump, the drawing switch, and the counters. It reads the
// game through window.__dw and never changes how it plays; what it stages (a story step, a storm, a foe)
// is said where it is done. Everything counts simulated frames, never wall-clock time.
(() => {
  const H = window.__media, D = window.__dw, g = D.game, A = window.MEDIA_ADAPTER;
  const hooks = new Set();
  H.pre = (f) => A.pre(f);
  H.post = () => { for (const h of [...hooks]) h(); };
  const drawn = g.gfx.frame.bind(g.gfx);
  const V3 = g.player.pos.constructor, tmp = new V3(), tmp2 = new V3();
  const ph = g.physics, T = g.world.terrain;
  const CEIL = -80, P = g.player;
  const r1 = (n) => Math.round(n * 10) / 10, at = (p) => [r1(p.x), r1(p.y), r1(p.z)];
  const errs = [];

  const PK = (window.PK = {
    run(n) { return new Promise((r) => { const end = H.frame + n; const h = () => { if (H.frame >= end) { hooks.delete(h); r(H.frame); } }; hooks.add(h); }); },
    secs(s) { return PK.run(Math.round(s * 60)); },
    /** run until pred() or `max` seconds; resolves to seconds taken, or -1 */
    until(pred, max) { return new Promise((r) => { const t0 = H.frame, end = t0 + max * 60; const h = () => { let ok = false; try { ok = !!pred(); } catch (e) { errs.push(String(e)); } if (ok || H.frame >= end) { hooks.delete(h); r(ok ? (H.frame - t0) / 60 : -1); } }; hooks.add(h); }); },
    each(fn) { hooks.add(fn); return () => hooks.delete(fn); },
    draw(on) { g.gfx.frame = on ? drawn : (() => { g.gfx.camera.updateMatrixWorld(); }); },
    async init({ render }) {
      A.layout(innerWidth >= 1000 || !matchMedia('(pointer: coarse)').matches ? 'd' : innerHeight > innerWidth ? 'p' : 'l');
      A.patch(); D.panels.settings.master = 0; D.panels.applySettings();
      PK.draw(render); g.setPieces.storm.nextFront = 1e9;
      await PK.run(150); // the HUD builds its route graph 1.5 s in
      return true;
    },
    /** two real, drawn frames, then hold still for a screenshot */
    async still() { PK.draw(true); H.real = 3; await PK.run(3); H.freeze(); return true; },
    /** the next frame, drawn, and hold still: for a strip of consecutive frames */
    async next(skip = 0) { H.thaw(); if (skip) await PK.run(skip); PK.draw(true); H.real = 1; await PK.run(1); H.freeze(); PK.draw(false); return true; },
    async resume(render = false) { H.real = 0; PK.draw(render); H.thaw(); return true; },
    /** every fight with one foe, from the first blow either way to a death: some story bosses are not `boss` events */
    watchFoe(id) {
      const W = (PK.foeRuns = []);
      PK.each(() => {
        const r = W[W.length - 1], open = r && r.won === undefined;
        if (!open) { const e = g.combat.enemies.find((x) => x.defId === id && x.alive && (x.hp < x.maxHp || (x.atk && x.pos.distanceTo(P.pos) < 30))); if (e && P.alive) W.push({ id, e: e.id, t0: H.frame }); return; }
        const e = g.combat.get(r.e), end = !P.alive ? false : !e || !e.alive ? true : undefined;
        if (end !== undefined) { r.won = end; r.secs = Math.round((H.frame - r.t0) / 60); }
      });
      return true;
    },
    /** open ground some 16 m from where the tracked quest points, on its own level */
    async atLair() {
      const m = g.quests.tracked().marker;
      let to = null;
      for (const r of [16, 13, 19, 10]) for (let k = 0; k < 16 && !to; k++) {
        const x = m.x + Math.sin(k * 0.3927) * r, z = m.z + Math.cos(k * 0.3927) * r, q = g.player.findOpenGround(x, m.y + 0.5, z);
        if (q && Math.abs(q.y - m.y) < 3 && Math.hypot(q.x - x, q.z - z) < 1) to = q.clone();
      }
      if (!to) { // a lair under water has no floor to stand on: 16 m off, in the water
        for (let k = 0; k < 16 && !to; k++) { const x = m.x + Math.sin(k * 0.3927) * 16, z = m.z + Math.cos(k * 0.3927) * 16; for (const up of [2, 5, 8]) if (!to && !g.physics.overlapSphere(x, m.y + up, z, 1)) to = { x, y: m.y + up, z }; }
        if (!to) throw new Error('no open water by the lair');
      }
      A.place(to.x, to.z, Math.atan2(m.x - to.x, m.z - to.z), to.y); await PK.run(60);
      return [to.x, to.y, to.z, m.x, m.y, m.z].map((v) => +v.toFixed(1));
    },
    /** the main quest at a step, everything before it paid out as play would (tools/media/adapter.js story) */
    /** the step of a quest that fights a boss, found by its objective (the story is being rewritten: numbers move) */
    bossStep(id, boss) { return Math.max(0, D.defs.main.find((q) => q.id === id).steps.findIndex((s) => s.objectives.some((o) => o.kind === 'kill' && o.enemies.includes(boss)))); },
    async story(id, step = 0) { A.story(id, step); await PK.run(30); const s = g.quests.questState(id); return { ...s, level: g.progress.sheet.level }; },
    armBot() { // the desktop bot turns the view with a locked mouse; a headless page grants no lock without a click
      if (!matchMedia('(pointer: coarse)').matches) Object.defineProperty(g.input, 'locked', { get: () => !g.quests.dialog && !D.panels.isOpen, set() {}, configurable: true });
    },

    // ------------------------------------------------------------------ where a point is
    /** what solid a point is inside: 'land', 'mesh', 'solid', or null */
    inside(p) {
      const up = T.upperAt(p.x, p.z);
      if (up > -Infinity && p.y < up - 0.02 && p.y > T.sample(T.root, p.x, p.z)) return 'land';
      if (p.y < T.lowerAt(p.x, p.z) - 0.02) return 'land';
      if (ph.insideMesh(p.x, p.y, p.z) !== null) return 'mesh';
      return PK.solidAt(p, 0.02) ? 'solid' : null;
    },
    /** a ball in a solid, trunks and posts up to 0.6 m round left out (they dissolve round the lens, as src/game/lens.ts has it) */
    solidAt(p, r) {
      if (!ph.overlapSphere(p.x, p.y, p.z, r)) return false;
      let thick = false;
      ph.world.intersectionsWithShape({ x: p.x, y: p.y, z: p.z }, { x: 0, y: 0, z: 0, w: 1 }, ph.ball, (c) => { if (c.isSensor() || (c.radius && c.radius() !== undefined && c.radius() <= 0.6)) return true; thick = true; return false; });
      return thick;
    },
    clear(a, b) { const d = tmp2.copy(b).sub(a), L = d.length(); if (L < 0.3) return true; d.divideScalar(L); return !ph.raycast(a.x, a.y, a.z, d.x, d.y, d.z, L - 0.15); },
    /** in the frame, in front of the lens, with no solid between */
    seen(p, cam = g.gfx.camera) {
      const v = tmp.copy(p).applyMatrix4(cam.matrixWorldInverse);
      if (v.z > -cam.near) return false;
      v.applyMatrix4(cam.projectionMatrix);
      return Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && PK.clear(cam.position, p);
    },

    // ------------------------------------------------------------------ the play counters
    /** count while something else plays: camera, fights, fairness, stops */
    watch() {
      const cam = g.gfx.camera, chest = new V3(), foeAt = new V3();
      const R = (PK.R = { frames: 0, play: 0, inside: 0, insideBy: {}, insideAt: [], near: 0, fight: 0, both: 0, heroHid: 0, foeHid: 0, swing: 0, over: 0, overAt: [], most: 0, hits: 0, unwarned: 0, unwarnedAt: [], burns: 0, shotHits: 0, unseenHits: 0, shotAt: [], stops: 0, stopAt: [], deaths: 0, walked: 0, aground: 0, agroundMost: 0 });
      const warned = new Map(), seen = new WeakMap(); let insideRun = 0, still = 0, last = P.pos.clone(), stopped = false, ag = 0;
      g.bus.on('enemy:telegraph', (t) => warned.set(t.id, { t: g.time, d: t.duration }));
      g.bus.on('player:death', () => { R.deaths++; });
      g.bus.on('player:damaged', (e) => {
        if (e.fromId === null || e.fromId === undefined) return;
        R.hits++;
        const w = warned.get(e.fromId), f = g.combat.enemies.find((x) => x.id === e.fromId), who = f ? f.defId + ':' + (f.atk ? f.atk.id : '?') : '?';
        // a shot in flight was warned when it was fired: 4 s covers the slowest
        // fire left on the ground is its own warning, if it was there to see for 0.4 s (a hazard that has just hurt
        // the hero has its clock wound back to a full tick)
        const fire = (g.combat.hazards ?? []).some((h) => h.owner === e.fromId && h.tickT === h.tick && g.time - (seen.get(h) ?? g.time) >= 0.4);
        if (fire) R.burns++;
        else if (!w || g.time - w.t > 4 + w.d) { R.unwarned++; if (R.unwarnedAt.length < 12) R.unwarnedAt.push(who); }
        if (g.cam.shot || g.setpieceFx.cine || D.hud.cine) { R.shotHits++; if (R.shotAt.length < 12) R.shotAt.push(who); }
      });
      return PK.each(() => {
        for (const h of g.combat.hazards ?? []) if (!seen.has(h)) seen.set(h, g.time);
        if (H.frame % 3) { // stops, aground and swings at 20 Hz are enough; the lens is looked at every frame below
        } else {
          const lvl = g.progress.sheet.level, cap = lvl <= 3 ? 1 : 2;
          let n = 0, atk = null, bd = 1e9;
          for (const e of g.combat.enemies) if (e.alive && e.atk && (e.ai === 'windup' || e.ai === 'attack')) { const d = e.pos.distanceTo(P.pos); if (d < 24) { n++; if (d < bd) { bd = d; atk = e; } } }
          if (n) { R.swing++; R.most = Math.max(R.most, n); if (n > cap) { R.over++; if (R.overAt.length < 8) R.overAt.push(`L${lvl}: ${n} at once`); } }
          if (atk && bd < 14 && !g.systems.dead && !g.cam.shot && g.cam.fp < 0.5) {
            R.fight++;
            chest.copy(P.pos); chest.y += 1.1; foeAt.copy(atk.pos); foeAt.y += atk.boss ? Math.min(2, atk.height * 0.5) : atk.height * 0.5;
            const a = PK.seen(chest), b = PK.seen(foeAt);
            if (a && b) R.both++; if (!a) R.heroHid++; if (!b) R.foeHid++;
          }
          // a stop: the thumb pushes, the feet do not go
          const push = Math.hypot(g.input.move.x, g.input.move.y) > 0.6 && !g.input.blocked && !g.paused, moved = Math.hypot(P.pos.x - last.x, P.pos.z - last.z);
          R.walked += Math.min(1, moved);
          if (P.mode === 'ground' && push && moved < 0.02 && !g.heroAttack) { still += 0.05; if (still > 0.5 && !stopped) { stopped = true; R.stops++; if (R.stopAt.length < 20) R.stopAt.push(at(P.pos)); } } else { still = 0; stopped = false; }
          if (g.systems.sailing && push && moved < 0.03) { ag += 0.05; R.agroundMost = Math.max(R.agroundMost, ag); if (Math.abs(ag - 2) < 0.026) R.aground++; } else ag = 0;
          last.copy(P.pos);
        }
        R.frames++;
        if (g.paused || D.hud.cine) return;
        R.play++;
        const why = PK.inside(cam.position);
        if (why) { R.inside++; R.insideBy[why] = (R.insideBy[why] ?? 0) + 1; if (++insideRun === 1 && R.insideAt.length < 40) R.insideAt.push([...at(cam.position), why, g.cam.shot ? 'shot' : P.mode]); } else { insideRun = 0; if (PK.solidAt(cam.position, 0.3)) R.near++; }
      });
    },
    result() { const S = g.cam.solid; return { ...PK.R, own: S ? { frames: S.frames, inside: S.inside, clipped: S.clipped } : null, errs: errs.slice(0, 5), log: (window.__sr?.log ?? []).slice(-12), step: window.__sr?.step, stuck: window.__sr?.stuck }; },

    // ------------------------------------------------------------------ an inattentive walker, by the stick
    /** push the stick toward a world point (through the camera, as a thumb would) */
    push(x, z, k = 1) {
      const dx = x - P.pos.x, dz = z - P.pos.z, L = Math.hypot(dx, dz) || 1, s = Math.sin(g.cam.yaw), c = Math.cos(g.cam.yaw);
      const wx = dx / L, wz = dz / L; A.stick({ x: (-c * wx + s * wz) * k, y: (s * wx + c * wz) * k });
      return L;
    },
    let_go() { A.stick(null); g.input.stickId = null; },
  });
})();

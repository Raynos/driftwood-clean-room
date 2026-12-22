// The in-page walkers of the polish run: someone who walks up to people and talks, and someone who does
// exactly what the tracker's arrow says. Added to PK (page/kit.js), which must be loaded first.
(() => {
  const H = window.__media, D = window.__dw, g = D.game, A = window.MEDIA_ADAPTER, PK = window.PK;
  const P = g.player, T = g.world.terrain, CEIL = -80;
  const r1 = (n) => Math.round(n * 10) / 10, at = (p) => [r1(p.x), r1(p.y), r1(p.z)];

  Object.assign(PK, {
    prompt() { return g.setPieces.prompt ?? g.systems.prompt; },
    d2(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); },
    /** nothing hostile, nothing that kills: the walk is what is being measured */
    calm(on = true) {
      g.combat.naturalSpawns = !on;
      if (on) A.clear();
      A.god(on);
      g.progress.sheet.hp = g.progress.sheet.maxHp;
    },

    // ------------------------------------------------------------------ people
    /** settle everyone in a state of the world, with the hero far off */
    async folk({ storm = 0, fight = false, waiting = false, hour = 10, secs = 45 }) {
      const F = D.life.folk, step = F.step.bind(F);
      A.hour(hour); PK.calm();
      A.place(-49, 160, 0, 1.2); g.systems.dry = true;
      PK.posts = PK.posts ?? new Map(g.quests.npcs.map((q) => [q.id, { x: q.pos.x, y: q.pos.y, z: q.pos.z }]));
      // one foe roars 6 m from everybody's post, as a raid would bring it
      const foe = (x, z, r) => {
        let b = null, bd = r;
        for (const n of F.list) {
          const q = PK.posts.get(n.id), d = Math.hypot(q.x + 6 - x, q.z - z);
          if (d < bd) { bd = d; b = { x: q.x + 6, z: q.z }; }
        }
        return b;
      };
      F.step = (dt, f) => step(dt, {
        ...f,
        storm: storm ? () => storm : f.storm,
        waiting: waiting ? () => true : f.waiting,
        foeNear: fight ? foe : f.foeNear,
      });
      await PK.secs(secs);
      return F.list.map((f) => f.id);
    },
    /** walk up to someone from their post and from four sides of it; talk to them by the prompt */
    async talkTo(id) {
      const n = g.quests.npcs.find((q) => q.id === id), post = PK.posts.get(id);
      const out = { id, ok: false, at: at(n.pos), why: D.life.folk.get(id)?.why, secs: 0, up: 0, tries: 0 };
      if (!n.visible) return { ...out, hidden: true };
      const gy = n.pos.y < CEIL ? T.lowerAt(n.pos.x, n.pos.z) : T.upperAt(n.pos.x, n.pos.z);
      out.up = r1(n.pos.y - gy);
      for (const [dx, dz] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]]) {
        const q = P.findOpenGround(post.x + dx, post.y + 0.5, post.z + dz);
        if (!q || Math.abs(q.y - post.y) > 4 || Math.hypot(q.x - post.x - dx, q.z - post.z - dz) > 2) continue;
        out.tries++;
        A.place(q.x, q.z, Math.atan2(n.pos.x - q.x, n.pos.z - q.z), q.y);
        const off = PK.each(() => { if (PK.d2(n.pos, P.pos) > 1) PK.push(n.pos.x, n.pos.z, 0.95); else A.stick({ x: 0, y: 0 }); });
        const t = await PK.until(() => { const p = PK.prompt(); return p && p.kind === 'talk' && p.id === id; }, 9);
        off(); PK.let_go();
        if (t < 0) continue;
        g.input.tap('interact'); await PK.run(4);
        const d = g.quests.dialog;
        out.ok = !!d && d.npcId === id; out.secs = r1(t);
        g.quests.endTalk(); await PK.run(3);
        if (out.ok) break;
      }
      return out;
    },

    // ------------------------------------------------------------------ the tracker, followed to the letter
    /** open water a boat can float over, at any tide */
    afloat(x, z) { return T.upperAt(x, z) < -2.2; },
    /** the heading nearest `yaw` with 22 m of open water ahead: a helmsman who sees the shore */
    clearHeading(yaw) {
      let most = 0, pick = yaw;
      for (const off of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2, 1.6, -1.6, 2.1, -2.1, 2.7, -2.7]) {
        const y = yaw + off * PK.tack;
        let d = 0;
        while (d < 24 && PK.afloat(P.pos.x + Math.sin(y) * (d + 3), P.pos.z + Math.cos(y) * (d + 3))) d += 3;
        const hit = g.physics.raycast(P.pos.x, 1.2, P.pos.z, Math.sin(y), 0, Math.cos(y), 24); // piers, hulls, stacks
        if (hit) d = Math.min(d, Math.max(0, hit.dist ?? hit.distance ?? hit.toi ?? 0) - 2);
        if (d >= 24) { if (off) PK.tack = Math.sign(off * PK.tack); return y; } // keep going round the same way
        if (d > most + 2) { most = d; pick = y; }
      }
      return pick;
    },
    tack: 1,
    /**
     * Follow what the screen shows (src/ui/hud.ts marker: the route's aim when it names a leg, the bare marker
     * when it does not). No map and no memory, but eyes and sense: steer the boat round land, whistle for it when
     * the arrow points far over water, dive only over the marker, press the prompt the leg names, jump and
     * sidestep when stuck.
     */
    async follow(max = 200, done = () => false) {
      const W = D.hud.ways, tap = (b) => g.input.tap(b), held = new Set();
      const R = { secs: 0, reached: false, stops: 0, stopAt: [], legs: [], end: null, left: 0 };
      const t0 = H.frame, secs = () => (H.frame - t0) / 60, last = P.pos.clone(), stopPos = P.pos.clone().setY(1e6);
      let still = 0, stopped = false, useAt = -9, whistleAt = -9, side = 1, sideT = 0, sides = 0, jam = 0, backT = 0, jumpT = 0, best = 1e9, bestT = 0, n = 0;
      const hold = (b, on) => {
        if (on === held.has(b)) return;
        if (on) { held.add(b); g.input.press(b); } else { held.delete(b); g.input.release(b); }
      };
      const gull0 = g.quests.tracked()?.id === 'mq09_gull';
      const gull = () => g.quests.tracked()?.id === 'mq09_gull' && g.setPieces.questMarker();
      const goal = () => gull() || g.quests.tracked()?.marker || null;
      const close = (m) => PK.d2(m, P.pos) < 5 && Math.abs(m.y - P.pos.y) < 5;
      const step = () => {
        if (++n % 3) return;
        if (g.quests.dialog || D.panels.isOpen || g.setpieceFx.cine) { PK.let_go(); return; }
        const m = goal();
        if (!m) return;
        const legs = W.legs ?? [], leg = W.label ? legs[0] : null, aim = W.label ? W.aim : m, pr = PK.prompt(), t = secs(), sailing = !!g.systems.sailing;
        const name = W.label ?? 'straight at the marker';
        if (R.legs.at(-1) !== name && R.legs.length < 30) R.legs.push(name);
        // how far is left: along the leg's own line, since a path that winds up a hill leads away from its end for a while
        const left = legs.length * 1000 + (leg?.path?.length > 1 ? PK.along(leg.path) : PK.d2(aim, P.pos) + Math.abs(aim.y - P.pos.y) * 0.3);
        if (left < best - 1 || ['zip', 'ride', 'scripted'].includes(P.mode)) { best = left; bestT = t; }
        const use = () => { if (t - useAt > 1.5) { useAt = t; tap('interact'); } };
        const far = PK.d2(aim, P.pos), b = g.systems.boat, wet = P.mode === 'swim';
        // the arrow says sail, or points far out and there is no way named: what a boat is for
        const sail = leg ? leg.kind === 'sail' : far > 45 && P.pos.y > CEIL && (wet || (P.pos.y < 4 && !PK.afloat(P.pos.x, P.pos.z) && PK.shore(aim)));
        let ax = aim.x, az = aim.z;
        if (sailing) {
          if (gull() && pr && pr.id === 'gull') use(); // (met on the way elsewhere, she is sailed round, not boarded)
          else if (leg && leg.kind === 'bell') { if (PK.d2(leg.path[0], P.pos) < 8 && t - useAt > 3) { useAt = t; tap('dive'); } }
          else if (leg && leg.kind === 'dive') { if (PK.d2(leg.path[0], P.pos) < 10) use(); } // over the side, there
          else if ((leg && leg.kind !== 'sail') || (!gull() && PK.shoreNear(aim))) use(); // step off
          const y = PK.clearHeading(Math.atan2(aim.x - P.pos.x, aim.z - P.pos.z));
          jam = PK.d2(P.pos, last) < 0.05 ? jam + 0.05 : 0;
          if (jam > 1.5) { jam = 0; backT = 2.5; } // aground or against a pier: back her off
          if ((backT -= 0.05) > 0) { ax = P.pos.x - Math.sin(b.yaw) * 20; az = P.pos.z - Math.cos(b.yaw) * 20; }
          else if (far > 14) { ax = P.pos.x + Math.sin(y) * 20; az = P.pos.z + Math.cos(y) * 20; }
        } else if (sail) {
          if (pr && pr.kind === 'board') use();
          else if (b && PK.d2(b.pos, P.pos) < (far > 3 && !wet ? 8 : 30)) { ax = b.pos.x; az = b.pos.z; } // (by the arrow down to the shore, then to her)
          else if (t - whistleAt > 4) { whistleAt = t; tap('whistle'); }
        } else if (gull() && pr && pr.id === 'gull') use();
        else if (leg && pr && pr.kind === 'use' && ['zip', 'lift', 'riser', 'vent'].includes(leg.kind)) use();
        else if (leg && (leg.kind === 'vent' || leg.kind === 'riser') && P.pos.y < leg.path[1].y - (leg.kind === 'riser' ? 1 : 9) && PK.d2(leg.path[1], P.pos) < 9) { ax = leg.path[1].x; az = leg.path[1].z; }
        // the arrow points down on a dive with Skimmer: let go of the stick and hold dive, as the button says
        const sink = P.mode === 'ride' && !!leg && leg.kind === 'dive' && PK.d2(leg.path[0], P.pos) < 40 && P.pos.y - aim.y > Math.max(6, PK.d2(aim, P.pos));
        if (sink) { ax = P.pos.x; az = P.pos.z; }
        hold('down', sink || wet && far < 15 && aim.y < P.pos.y - 2 && !(leg && leg.kind === 'swim'));
        // (a jump is held, as a thumb holds it for a high ledge: a tap is a low hop)
        hold('jump', (jumpT -= 0.05) > 0 || wet && !!P.submerged && (aim.y > P.pos.y + 1.5 || far >= 15));
        if ((sideT -= 0.05) > 0 && !sailing) {
          const dx = ax - P.pos.x, dz = az - P.pos.z;
          ax = P.pos.x + dx * 0.4 - dz * side; az = P.pos.z + dz * 0.4 + dx * side;
        }
        // into a vent 3 m wide slowly, as a player does
        const gap = PK.d2({ x: ax, z: az }, P.pos), vent = leg && leg.kind === 'vent' && P.pos.y < leg.path[1].y - 9;
        if (gap > 0.5) PK.push(ax, az, vent ? Math.min(1, 0.25 + gap / 8) : 1); else A.stick({ x: 0, y: 0 });
        const moved = PK.d2(P.pos, last) + Math.abs(P.pos.y - last.y);
        last.copy(P.pos);
        if (moved < 0.02 && !sailing && ['ground', 'air', 'swim'].includes(P.mode) && !(sail && wet)) {
          still += 0.05;
          // caught again within 2 m of the last place is the same stop
          if (still > 0.5 && !stopped) { stopped = true; if (stopPos.distanceTo(P.pos) > 2) { stopPos.copy(P.pos); R.stops++; if (R.stopAt.length < 8) R.stopAt.push(at(P.pos)); } }
          if (still > 1 && still % 1 < 0.05) jumpT = 0.4;
          if (still > 3) { side = -side; sideT = 1.2 + 0.8 * Math.min(6, sides++); still = 0.55; } // left, then right, so a run repeats
        } else if (moved > 0.05) { still = 0; stopped = false; }
      };
      const off = PK.each(step);
      const took = await PK.until(() => { const m = goal(); return done() || !m || close(m) || g.setPieces.gull.aboard && !!gull0 || secs() - bestT > (g.systems.sailing ? 90 : 45); }, max);
      off(); PK.let_go();
      for (const b of [...held]) hold(b, false);
      const m = goal();
      R.secs = r1(secs()); R.reached = done() || (gull0 && !!g.setPieces.gull.aboard) || (!!m && took >= 0 && close(m)); R.end = at(P.pos); R.mode = P.mode;
      R.left = m ? Math.round(PK.d2(m, P.pos)) : 0; R.dy = m ? Math.round(m.y - P.pos.y) : 0;
      return R;
    },
    /** metres of a line still to go from the point of it nearest the hero, and to get to it */
    along(path) {
      let bi = 0, bd = 1e9, rest = 0;
      for (let i = 0; i < path.length; i++) { const d = Math.hypot(path[i].x - P.pos.x, path[i].y - P.pos.y, path[i].z - P.pos.z); if (d < bd) { bd = d; bi = i; } }
      for (let i = bi; i + 1 < path.length; i++) rest += Math.hypot(path[i + 1].x - path[i].x, path[i + 1].z - path[i].z);
      return rest + bd;
    },
    /** is there open sea on the straight line to a point? */
    shore(m) { for (let i = 1; i < 12; i++) if (PK.afloat(P.pos.x + ((m.x - P.pos.x) * i) / 12, P.pos.z + ((m.z - P.pos.z) * i) / 12)) return true; return false; },
    /** under sail: over the marker, or at the beach under it */
    shoreNear(m) { const d = PK.d2(m, P.pos), y = Math.atan2(m.x - P.pos.x, m.z - P.pos.z); return d < 6 || (d < 60 && !PK.afloat(P.pos.x + Math.sin(y) * 9, P.pos.z + Math.cos(y) * 9)); },
    /** every quest: [id, number of steps] */
    quests() { return g.quests.defs.map((d) => [d.id, d.steps.length]); },
    /** put one quest at a step (staged: earlier steps are paid out, side quests are forced open), tracked */
    async atStep(id, step) {
      const q = g.quests, def = q.defMap.get(id);
      if (def.kind === 'main') A.story(id, step);
      else {
        if (!PK.sided) { PK.sided = true; A.story('mq13_crown', 0); }
        q.endTalk();
        q.st.set(id, { s: 'active', step: 0, c: q.zeros(def.steps[0]), t: 0, low: false });
        for (const f of def.onStart?.flags ?? []) q.flagSet.add(f);
        for (let i = 0; i < step; i++) {
          const st = q.st.get(id);
          st.c = def.steps[i].objectives.map((o) => q.need(o));
          q.finishStep(def, st);
        }
        q.trackedId = id; q.refresh(); q.dirty();
        for (const it of ['boat', 'divingBell']) if (!g.progress.has(it)) g.progress.give(it, 1, true);
      }
    },
    /** follow the tracker from where a step starts to its marker */
    async stepRoute(id, step) {
      const q = g.quests, def = q.defMap.get(id);
      let from = null;
      if (step > 0) { await PK.atStep(id, step - 1); const m = q.tracked()?.marker; from = m && { ...m }; }
      else {
        const mains = A.mains(), prev = def.kind === 'main' ? mains[mains.findIndex((d) => d.id === id) - 1] : null;
        const who = def.giver ?? (prev && (prev.turnIn ?? prev.giver)), n = who && q.npcs.find((x) => x.id === who);
        if (n) from = { x: n.pos.x, y: n.pos.y, z: n.pos.z };
        else if (prev) { await PK.atStep(prev.id, prev.steps.length - 1); const m = q.tracked()?.marker; from = m && { ...m }; }
      }
      await PK.atStep(id, step);
      if (!from) from = { x: -58, y: 2, z: 112 };
      const ok = P.findOpenGround(from.x, from.y + 0.6, from.z) ?? from;
      PK.calm(); g.systems.dry = true;
      A.place(ok.x, ok.z, 0, ok.y);
      await PK.secs(2);
      const t = q.tracked(), m = t?.marker, sig = () => { const s = q.questState(id); return `${s.state}${s.step}`; }, s0 = sig();
      const row = { id, step, text: t?.step, from: at(ok) };
      if (!m) return { ...row, noMarker: true, reached: false, stops: 0, secs: 0, legs: [], stopAt: [] };
      return { ...row, to: at(m), ...(await PK.follow(300, () => sig() !== s0)) };
    },
  });
})();

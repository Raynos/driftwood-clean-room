// A "decent player" boss fighter. Like bossfair.js, but it reads telegraphs: with probability __skill it rolls
// sideways just before the hit lands (or jumps a ring). No free damage, no teleports during the fight.
// window.__skill (0..1, default 0.7), window.__weapon (melee id or null = strongest owned). Results in window.__bossRuns.
(() => {
  const g = window.__dw.game, P = g.player, S = g.systems, pr = g.progress, bot = window.__bot;
  const BOSSES = ['rustjaw', 'captainScuttle', 'admiralMaw', 'pearlWarden'];
  const runs = (window.__bossRuns = window.__bossRuns || []);
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const L = (...a) => { const tl = (window.__tl = window.__tl || []); if (tl.length < 400) tl.push((window.__simT || 0).toFixed(2) + ' ' + a.join(' ')); };
  let want = null, dodgeAt = 0, dodgeDir = null, jumpAt = 0, cur = null, run = null;
  if (!window.__ostep2) {
    window.__ostep2 = P.step.bind(P);
    P.step = (dt, I, ...r) => {
      window.__simT = (window.__simT || 0) + dt;
      if (P.dodging !== window.__wasDodge) { window.__wasDodge = P.dodging; L(P.dodging ? 'ROLL' : 'rollend'); }
      if ((P.mode === 'air') !== window.__wasAir) { window.__wasAir = P.mode === 'air'; L(window.__wasAir ? 'AIR' : 'land'); }
      const d = window.__drive2 && window.__drive2();
      if (d && I) { I.moveX = d.x; I.moveZ = d.z; I.vertical = d.v || 0; I.sprint = !!d.s; if (d.j) { I.jumpPressed = true; I.jumpHeld = true; d.j = false; } if (d.dg) { I.dodgePressed = true; d.dg = false; const out = window.__ostep2(dt, I, ...r); L('DG', P.dodging, P.mode, P.grounded, 'cd' + (+P.dodgeCd).toFixed(2), 'root' + (+P.rootT).toFixed(2), 'dt' + dt.toFixed(3), I.dodgePressed); return out; } }
      return window.__ostep2(dt, I, ...r);
    };
    g.bus.on('enemy:telegraph', (t) => { L('tele', t.attackId, t.shape.kind, t.duration.toFixed(2), 'd' + Math.hypot(t.pos.x - P.pos.x, t.pos.z - P.pos.z).toFixed(1)); window.__onTele && window.__onTele(t); });
    g.bus.on('enemy:attack', (t) => L('ACTIVE', t.attackId));
    const take0 = P.takeDamage.bind(P);
    P.takeDamage = (amt, kind, src) => { const got = take0(amt, kind, src); if (got > 0 && window.__onHurt) window.__onHurt(got, kind); return got; };
  }
  window.__drive2 = () => {
    const now = window.__simT * 1000;
    if (dodgeAt && now >= dodgeAt && dodgeDir) { dodgeAt = 0; if (run) run.dodges++; return { x: dodgeDir.x, z: dodgeDir.z, dg: true }; }
    if (jumpAt && now >= jumpAt) { jumpAt = 0; if (run) run.jumps++; return { ...(want || { x: 0, z: 0 }), j: true }; }
    return want;
  };
  window.__onHurt = (got, kind) => { L('HURT', Math.round(got), kind, cur && cur.atk ? cur.atk.id + ':' + cur.ai : ''); if (!run || !cur) return; const k = (cur.atk && (cur.ai === 'attack' || cur.ai === 'windup' || cur.ai === 'recover') ? cur.atk.id : '?') + '/' + kind; run.by[k] = (run.by[k] || 0) + Math.round(got); run.taken++; };
  window.__onTele = (t) => {
    if (!run || !cur || S.dead) return;
    const src = g.combat.enemies.find((x) => x.id === t.id);
    if (!src || src.pos.distanceTo(P.pos) > 26) return;
    run.tele++;
    if (Math.random() > (window.__skill ?? 0.7)) return;
    const now = window.__simT * 1000, dx = P.pos.x - src.pos.x, dz = P.pos.z - src.pos.z, d = Math.hypot(dx, dz) || 1;
    if (t.shape.kind === 'ring') {
      const a = src.atk, r0 = t.shape.r0 ?? 0, r1 = t.shape.r1 ?? 20, act = a ? a.active : 1;
      // a slam with a core: roll straight out of it, then hop the wave where the roll ends
      let dd = d;
      if (window.__ring === 'jump') { jumpAt = now + (t.duration - (window.__lead ?? 0.12)) * 1000; return; }
      if (a && a.inner && d < a.inner + 1) { dodgeDir = { x: dx / d, z: dz / d }; dodgeAt = now + Math.max(120, (t.duration - 0.16) * 1000); dd = d + 5.5; }
      if (dd < r1) jumpAt = now + (t.duration + act * Math.max(0, (dd - r0) / (r1 - r0)) - 0.2) * 1000;
      return;
    }
    // roll sideways across the boss's aim, landing the i-frames on the hit
    const side = Math.random() < 0.5 ? 1 : -1;
    dodgeDir = { x: (-dz / d) * side, z: (dx / d) * side };
    dodgeAt = now + Math.max(120, (t.duration - 0.14) * 1000);
  };
  const kill0 = window.__kill0 || (window.__kill0 = bot.kill.bind(bot));
  bot.kill = async (defIds, n = 1, power = 60) => {
    const ids = [].concat(defIds), id = ids.find((x) => BOSSES.includes(x));
    if (!id) return kill0(defIds, n, power);
    const live = () => g.combat.enemies.find((x) => x.defId === id && x.alive && !x.removed && x.hp > 0);
    let e = live();
    if (!e) return kill0(defIds, n, power);
    const had = pr.firstKilled(id);
    const best = pr.ownedWeapons('melee').filter((x) => pr.weaponPower(x) > 0).sort((a, b) => pr.weaponPower(b) - pr.weaponPower(a));
    if (window.__weapon) pr.equip('melee', window.__weapon); else best.find((x) => pr.equip('melee', x));
    const s = pr.sheet; s.hp = s.maxHp;
    run = { id, skill: window.__skill ?? 0.7, bossLvl: e.level, lvl: s.level, melee: pr.melee, owned: pr.ownedWeapons('melee').join(','), charms: (pr.charms || []).join(','), atk: s.attack, maxHp: s.maxHp, bossHp: e.maxHp, coconuts: pr.count('coconut'), t: 0, deaths: 0, taken: 0, potions: 0, dodges: 0, jumps: 0, tele: 0, minHp: 1, won: false, travelTp: 0, best: 100, lives: [], by: {}, notes: [] };
    runs.push(run);
    const t0 = performance.now(); let potT = 0, deadAt = 0, farT = 0, lifeT = performance.now();
    const lastP = P.pos.clone(); let stuckT = 0, veer = 0, veerT = 0;
    const beaten = () => !had && pr.firstKilled(id);
    const cap = (window.__cap ?? 240) * 1000;
    while (!beaten() && performance.now() - t0 < cap) {
      await w(110);
      const c = live(); if (c && c !== e) { e = c; run.respawns = (run.respawns || 0) + 1; }
      cur = e;
      run.left = Math.round((e.hp / e.maxHp) * 100); run.best = Math.min(run.best, run.left); run.engaged = g.combat.activeBoss === e; run.phase = e.phase;
      run.minHp = Math.min(run.minHp, s.hp / s.maxHp);
      if (S.dead) { want = null; dodgeAt = 0; jumpAt = 0; if (!deadAt) { deadAt = performance.now(); run.deaths++; run.lives.push(Math.round((deadAt - lifeT) / 1000) + 's@' + run.left + '%'); } else if (performance.now() - deadAt > 2500) { S.respawn(); deadAt = 0; farT = 0; lifeT = performance.now(); } continue; }
      const near = (x) => x.pos.distanceTo(P.pos);
      const adds = g.combat.enemies.filter((x) => x !== e && x.alive && x.hp > 0 && x.aggro && near(x) < 4).sort((a, b) => near(a) - near(b));
      const t = adds[0] ?? e;
      const dx = t.pos.x - P.pos.x, dz = t.pos.z - P.pos.z, d = Math.hypot(dx, dz) || 1, dy = t.pos.y + t.height * 0.4 - (P.pos.y + 1);
      if (d > 30) { farT += 0.11; if (farT > 1.5) { window.__dw.tp(e.pos.x + 5, e.pos.z + 3, e.pos.y + 0.5); run.travelTp++; farT = 0; await w(500); } }
      let yaw = Math.atan2(dx, dz);
      g.cam.yaw = yaw; g.cam.pitch = -0.16;
      const reach = t.radius + 1.4;
      stuckT += 0.11;
      let hop = false;
      if (stuckT >= 1.2) { if (d > reach && P.pos.distanceTo(lastP) < 0.4) { run.stuck = (run.stuck || 0) + 1; hop = true; veer = (run.stuck % 2 ? 1 : -1) * 1.2; veerT = 1.5; } lastP.copy(P.pos); stuckT = 0; }
      if (veerT > 0) { veerT -= 0.11; yaw += veer; }
      const sv = P.mode === 'swim' ? Math.max(-1, Math.min(1, dy / 2)) : 0;
      want = d > reach ? { x: Math.sin(yaw), z: Math.cos(yaw), v: sv, s: d > 12, j: hop } : { x: 0, z: 0, v: sv };
      if (d < reach + 1.2 && Math.abs(dy) < 3.2 && !P.dodging) { g.input.press('attack'); setTimeout(() => g.input.release('attack'), 40); }
      potT -= 0.11;
      if (s.hp < s.maxHp * 0.4 && potT <= 0 && pr.count('coconut') > 0) { g.input.press('potion'); setTimeout(() => g.input.release('potion'), 40); run.potions++; potT = 2; }
    }
    want = null; cur = null;
    run.t = Math.round((performance.now() - t0) / 1000);
    run.won = !!beaten();
    run.coconutsLeft = pr.count('coconut');
    const done = run; run = null;
    if (!done.won) { done.notes.push('gave up; finished by the test'); return kill0(defIds, n, power); }
    await w(400);
    return bot.step();
  };
  return 'boss fights are fair (v2, dodging)';
})()

// A plain fighter for the finale: walks/swims at the nearest thing it may hurt, swings, drinks a coconut when low.
// No teleports during the fight, no HP top-ups. Rolls clear of a warned hit with probability window.__skill (0 = never).
// Records what happens in window.__fin.
(() => {
  const g = window.__dw.game, P = g.player;
  const fin = (window.__fin = { t0: performance.now(), deaths: 0, phases: [], potions: 0, hits: 0, taken: 0, won: false, ending: false, log: [] });
  const say = (s) => fin.log.push(Math.round((performance.now() - fin.t0) / 1000) + 's ' + s);
  g.bus.on('boss:phase', (e) => { fin.phases.push(e.phase); say('phase ' + e.phase); });
  g.bus.on('boss:end', (e) => { say('boss:end won=' + e.won); if (e.won) fin.won = true; });
  g.bus.on('trigger', (e) => { if (e.id === 'ending') { fin.ending = true; say('ending'); } });
  g.bus.on('hit', () => fin.hits++);
  let want = null;
  let simT = 0, dodgeAt = 0, dodgeDir = null, jumpAt = 0;
  fin.dodges = 0; fin.tele = 0; fin.by = {};
  if (!window.__ostep) {
    window.__ostep = P.step.bind(P);
    P.step = (dt, I, ...r) => {
      simT += dt;
      if (window.__drive && I) { const w = window.__drive(); if (w) { I.moveX = w.x; I.moveZ = w.z; I.vertical = w.v || 0; I.sprint = !!w.s; if (w.dg) I.dodgePressed = true; if (w.j) { I.jumpPressed = true; I.jumpHeld = true; } } }
      return window.__ostep(dt, I, ...r);
    };
    const take0 = P.takeDamage.bind(P);
    P.takeDamage = (amt, kind, src) => { const got = take0(amt, kind, src); if (got > 0) { const en = src && g.combat.enemies.find((x) => x.id === src.id); const k = (en && en.atk ? en.atk.id : '?') + '/' + kind; fin.by[k] = (fin.by[k] || 0) + Math.round(got); } return got; };
    // a decent player: when a telegraph covers them, roll out of it just before it lands (with probability __skill)
    g.bus.on('enemy:telegraph', (t) => {
      if (g.systems.dead) return;
      fin.tele++;
      const sk = window.__skill ?? 0.6;
      const dx = P.pos.x - t.pos.x, dz = P.pos.z - t.pos.z, d = Math.hypot(dx, dz) || 1;
      const sh = t.shape; let dir = null;
      if (sh.kind === 'ring') { if (d < sh.r1 && Math.random() < sk) jumpAt = simT + t.duration + 0.35 * Math.max(0, (d - sh.r0) / (sh.r1 - sh.r0)) - 0.15; return; }
      if (sh.kind === 'circle') { if (d < sh.r + 1.2) dir = { x: dx / d, z: dz / d }; }
      else if (sh.kind === 'line') {
        const fx = Math.sin(t.yaw), fz = Math.cos(t.yaw), along = dx * fx + dz * fz, side = dx * fz - dz * fx;
        if (along > -2 && along < sh.len + 2 && Math.abs(side) < sh.width / 2 + 1.6) { const sg = side >= 0 ? 1 : -1; dir = { x: fz * sg, z: -fx * sg }; }
      } else if (sh.kind === 'cone') { if (d < sh.r + 1.5) { const sg = Math.random() < 0.5 ? 1 : -1; dir = { x: (-dz / d) * sg, z: (dx / d) * sg }; } }
      if (dir && Math.random() < sk) { dodgeDir = dir; dodgeAt = simT + Math.max(0.12, t.duration - 0.14); }
    });
  }
  window.__drive = () => {
    if (dodgeAt && simT >= dodgeAt && dodgeDir) { dodgeAt = 0; fin.dodges++; return { x: dodgeDir.x, z: dodgeDir.z, dg: true }; }
    if (jumpAt && simT >= jumpAt) { jumpAt = 0; return { ...(want || { x: 0, z: 0 }), j: true }; }
    return want;
  };
  let lastHp = g.progress.sheet.hp, potT = 0;
  window.__finIv = setInterval(() => {
    const s = g.progress.sheet;
    if (s.hp < lastHp - 0.5) fin.taken++;
    lastHp = s.hp;
    if (g.systems.dead) { want = null; if (!fin.deadAt) { fin.deadAt = performance.now(); fin.deaths++; say('died'); } else if (performance.now() - fin.deadAt > 2500) { g.systems.respawn(); fin.deadAt = 0; say('respawn'); } return; }
    const b = g.combat.enemies.find((e) => e.defId === 'oldHunger');
    if (fin.won) { want = null; return; }
    if (!b || !b.alive || g.combat.activeBoss !== b) { const dx = 0 - P.pos.x, dz = 14 - P.pos.z, d = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz); g.cam.yaw = yaw; want = d > 2 ? { x: Math.sin(yaw), z: Math.cos(yaw), v: 0, s: true } : null; return; }
    // what may be hurt right now
    let tx, ty, tz, r;
    const parts = b.parts.filter((p) => p.alive);
    const adds = g.combat.enemies.filter((e) => e.alive && e !== b && e.aggro && e.pos.distanceTo(P.pos) < 14);
    if (adds.length) { const a = adds[0]; tx = a.pos.x; ty = a.pos.y; tz = a.pos.z; r = a.radius; }
    else if (b.phase === 0 && parts.length) { const p = parts.slice().sort((a, c) => a.pos.distanceTo(P.pos) - c.pos.distanceTo(P.pos))[0]; tx = p.pos.x; ty = p.pos.y; tz = p.pos.z; r = p.radius; }
    else if (b.phase === 2 && parts.find((p) => p.id === 'eye')) { const p = parts.find((q) => q.id === 'eye'); tx = p.pos.x; ty = p.pos.y; tz = p.pos.z; r = p.radius; }
    else { tx = b.vars.headX ?? b.pos.x; ty = b.vars.headY ?? b.pos.y; tz = b.vars.headZ ?? b.pos.z; r = b.radius; }
    // outside the arena (after a respawn): walk in
    const dx = tx - P.pos.x, dz = tz - P.pos.z, d = Math.hypot(dx, dz) || 1, dy = ty - (P.pos.y + 1);
    const yaw = Math.atan2(dx, dz);
    g.cam.yaw = yaw; g.cam.pitch = Math.max(-0.6, Math.min(0.6, Math.atan2(dy, d)));
    const near = d < r + 1.6;
    want = near ? { x: 0, z: 0, v: Math.abs(dy) > 1 ? Math.sign(dy) : 0, s: false } : { x: Math.sin(yaw), z: Math.cos(yaw), v: P.mode === 'swim' ? Math.max(-1, Math.min(1, dy / 3)) : 0, s: d > 12 };
    if (d < r + 2.6 && Math.abs(dy) < 3.5 && !P.dodging) { g.input.press('attack'); setTimeout(() => g.input.release('attack'), 40); }
    potT -= 0.12;
    if (s.hp < s.maxHp * 0.4 && potT <= 0 && g.progress.count('coconut') > 0) { g.input.press('potion'); setTimeout(() => g.input.release('potion'), 40); fin.potions++; potT = 2; say('potion at ' + Math.round(s.hp)); }
  }, 120);
  return 'finale bot on';
})()

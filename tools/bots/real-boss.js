// A boss fought in the real game through the real buttons: the thumb stick, attack, dodge, jump, up, down, potion.
// The page's own loop is stopped and Game.frame is called 1/60 s at a time, drawing left out, so everything the player
// lives through is in it (the freeze on a blow, slow motion, camera shots, the V3 swimming, death and the walk back)
// and a fight takes seconds. It shares nothing with the headless bot (src/sim/combat/fairbot.ts) but the pass mark.
// Eval in the running game (?nt), then:
//   __realBoss({ boss: 'pearlWarden', runs: 5, skill: 0.6, seed: 1, heals: 3, weapon, difficulty, falls: 7, cap: 900 })
// or tools/bots/real-boss.sh pearlWarden 20 0.6. Returns one line per run: falls, seconds of the winning try, what hurt.
window.__realBoss = async (o = {}) => {
  const d = window.__dw, g = d.game, P = g.player, pr = g.progress, I = g.input, S = g.systems, C = g.combat;
  // (echo:captainScuttle = the level 20 rematch, where it haunts, with whoever lives by it)
  const { bossLairs, echoLairs } = await import('/src/sim/combat/lairs.ts');
  const echo = o.boss.startsWith('echo:'); o.boss = o.boss.replace('echo:', '');
  const L = (echo ? echoLairs(g.world) : bossLairs(g.world.terrain)).find((l) => l.id === o.boss);
  const skill = o.skill ?? 0.6, STEP = 1000 / 60;
  let r = ((o.seed ?? 1) * 7919 + 17) % 233280;
  const rand = () => ((r = (r * 9301 + 49297) % 233280) / 233280), gauss = () => (rand() + rand() + rand() + rand() - 2) * 1.73;
  // the clock is ours, and nothing is drawn
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
  await new Promise((q) => setTimeout(q, 150));
  if (!window.__noDraw) { window.__noDraw = true; g.gfx.frame = () => {}; }
  C.naturalSpawns = false;
  for (const e of [...C.enemies]) C.despawn(e, 1e9);
  while (pr.sheet.level < L.level) pr.addXp(pr.sheet.xpNext - pr.sheet.xp);
  // (what the quest has given by then: air, and the lamp that holds the Trench's weight off)
  for (const id of ['breather', 'pressureLamp']) if (!pr.has(id)) pr.give(id, 1, true);
  if (o.weapon) { if (!pr.has(o.weapon)) pr.give(o.weapon, 1, true); pr.equip('melee', o.weapon); }
  // (every run is fought at the boss's level: what the last one taught is not kept)
  pr.addXp = () => {};
  C.setDifficulty(o.difficulty ?? 'normal');
  const stock = () => { const n = (o.heals ?? 3) - pr.count('coconut'); if (n > 0) pr.give('coconut', n, true); else if (n < 0) pr.take('coconut', -n); };

  // ---- the hands
  let now = g.last, t = 0, run = null, boss = null, jumpAt = -1, tapT = 0, holdFrom = -1, drinkT = 0, up = [];
  const tap = (b) => { I.press(b); up.push([t + 0.05, b]); };
  const hold = (b, on) => { if (on !== I.held(b)) on ? I.press(b) : I.release(b); };
  /** push the stick toward (x, z) in the world */
  const stick = (x, z) => { const y = g.cam.yaw, s = Math.sin(y), c = Math.cos(y); I.stickId = -7; I.stickX = -c * x + s * z; I.stickY = s * x + c * z; };
  const frame = () => { now += STEP; t += 1 / 60; g.frame(now); up = up.filter(([at, b]) => at > t || (I.release(b), false)); };
  if (!window.__realHooks) {
    window.__realHooks = true;
    const take = P.takeDamage.bind(P);
    P.takeDamage = (a, kind, src) => { const got = take(a, kind, src); window.__realHurt?.(got, kind, src); return got; };
    g.bus.on('enemy:telegraph', (e) => window.__realTell?.(e));
    g.bus.on('player:evade', () => window.__realEvade?.());
    g.bus.on('enemy:trick', (e) => window.__realTrick?.(e));
    g.bus.on('boss:end', (e) => window.__realEnd?.(e));
  }
  window.__realHurt = (got, kind, src) => {
    if (!run || !(got > 0)) return;
    last.hurt = t;
    const e = src && C.enemies.find((q) => q.id === src.id), k = (e?.cur?.id ?? kind) + (e && e !== boss ? '(add)' : '');
    run.by[k] = (run.by[k] ?? 0) + got / pr.sheet.maxHp;
    if (g.cam.shot) run.shot++;
  };
  window.__realTrick = (e) => { if (run && (e.what === 'break' || e.what === 'finish' || e.what === 'open')) run[e.what] = (run[e.what] ?? 0) + 1; };
  window.__realEvade = () => { if (run) run.evades++; };
  window.__realEnd = (e) => { if (run && e.defId === o.boss && e.won) run.won = true; };
  // ---- the eyes: what a player sees, never combat.threats (the headless bot's exact list)
  /** blows this player has read, by foe: when to answer, off by a hand's error. Times are the fight's own clock
   *  (C.time): a foe frozen by a blow, or slowed by a perfect dodge, is seen to be, and lands that much later */
  const plans = new Map(), seen = new Map();
  window.__realTell = (e) => {
    if (!run || S.dead) return;
    run.tells++;
    const s = e.shape, dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, dist = Math.hypot(dx, dz) || 1;
    if (rand() >= skill) return;
    // (under the slam itself it is rolled, like any blow; farther out its wave is jumped)
    if (s.kind === 'ring' && dist > s.r0 + 0.3) { if (dist < s.r1) jumpAt = C.time + e.duration + 0.35 * Math.max(0, (dist - s.r0) / (s.r1 - s.r0)) - 0.15 + gauss() * 0.04; return; }
    plans.set(e.id + (e.attackId.includes(':') ? e.attackId + t : ''), { id: e.id, hits: C.time + e.duration, from: C.time + 0.25, off: gauss() * 0.09, shape: s.kind === 'ring' ? { kind: 'circle', r: s.r0 } : s, pos: e.pos, yaw: e.yaw, side: rand() < 0.5 ? 1 : -1 });
  };
  /** the roll that answers what is about to land, or null */
  const look = () => {
    const t = C.time;
    for (const [k, p] of plans) {
      const e = C.enemies.find((q) => q.id === p.id), dash = e?.cur?.fx === 'dash' || e?.cur?.fx === 'leap';
      if (!e || !e.alive || t > p.hits + (dash ? 2 : 0.2) || (dash && t > p.hits + 0.1 && e.ai !== 'attack')) { plans.delete(k); continue; }
      if (t < p.from) continue;
      // a charge is seen coming: it lands when it gets here, not when its warning ends
      const at = p.shape.follow || dash ? e.pos : p.pos, dx = P.pos.x - at.x, dz = P.pos.z - at.z, dist = Math.hypot(dx, dz) || 1, s = p.shape;
      const eta = Math.max(0, p.hits - t) + (dash ? Math.max(0, dist - e.radius - 0.8) / (e.cur.speed || 14) : 0);
      if (eta > 0.16 + p.off) continue;
      const reach = s.kind === 'circle' ? s.r + 1 : s.kind === 'cone' ? s.r + 1.5 : 99;
      plans.delete(k); holdFrom = p.id;
      if (!dash && dist > reach) continue;
      if (s.kind === 'line' && !dash) { const side = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw), g2 = side >= 0 ? 1 : -1; if (Math.abs(side) > s.width / 2 + 1.5) continue; return { x: Math.cos(p.yaw) * g2, z: -Math.sin(p.yaw) * g2 }; }
      return s.kind === 'circle' && !dash ? { x: dx / dist, z: dz / dist } : { x: (-dz / dist) * p.side, z: (dx / dist) * p.side };
    }
    for (const q of C.projectiles) {
      if (q.owner === 'player' || q.fromPlayer) continue;
      const dx = P.pos.x - q.pos.x, dy = P.pos.y + 1 - q.pos.y, dz = P.pos.z - q.pos.z, v2 = q.vel.x ** 2 + q.vel.y ** 2 + q.vel.z ** 2 || 1;
      const tc = (dx * q.vel.x + dy * q.vel.y + dz * q.vel.z) / v2;
      if (tc < 0 || tc > 0.4) continue;
      const miss = Math.hypot(dx - q.vel.x * tc, dy - q.vel.y * tc, dz - q.vel.z * tc);
      if (miss > 1.1) continue;
      // one read for a volley, not one a spark
      const key = Math.round(t * 1.5);
      if (!seen.has(key)) seen.set(key, rand() < skill ? 0.16 + gauss() * 0.09 : -1);
      if (tc > seen.get(key)) continue;
      const h = Math.hypot(q.vel.x, q.vel.z) || 1, g2 = rand() < 0.5 ? 1 : -1;
      return { x: (-q.vel.z / h) * g2, z: (q.vel.x / h) * g2 };
    }
    return null;
  };

  const target = () => {
    const adds = C.enemies.filter((e) => e.alive && e !== boss && e.aggro && e.targetable && e.pos.distanceTo(P.pos) < 5);
    if (adds.length) { const a = adds[0]; return [a.pos.x, a.pos.y + a.height * 0.5, a.pos.z, a.radius]; }
    const parts = boss.parts.filter((q) => q.alive);
    if (o.boss === 'oldHunger' && parts.length) { const q = parts.sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos))[0]; return [q.pos.x, q.pos.y, q.pos.z, q.radius]; }
    return [boss.pos.x, boss.pos.y + boss.height * 0.5, boss.pos.z, boss.radius];
  };
  // Captain Scuttle's fight is on his ship, under sail, with her crew: the hero comes over the net, as from the boat
  const SP = g.setPieces, GULL = L.ship ? (await import('/src/game/setpieces.ts')).GULL : null;
  if (GULL) g.quests.deserialize({ quests: { mq09_gull: { s: 'active', step: 1 } } });
  const aboard = () => { const at = SP.gullToWorld(GULL.boardSpot, P.pos.clone()); P.teleport(at.x, at.y, at.z, SP.gull.yaw); };
  let overT = 0;
  /** when the hero last jumped, rolled and was struck: why a run went over the side */
  const last = { jump: -99, roll: -99, hurt: -99 };
  const enter = () => {
    if (GULL) {
      g.world.env.rate = 0; g.world.env.dayPhase = 0.3; g.world.env.tidePhase = 0.05;
      aboard(); stock();
      // (he comes on deck when the ship sees the hero near)
      boss = null;
      for (let i = 0; i < 600 && !boss; i++) { frame(); if (i % 60 === 4) aboard(); boss = C.enemies.find((e) => e.defId === o.boss && e.alive) ?? null; }
      if (!boss) throw new Error(`no ${o.boss} aboard: quest ${JSON.stringify(g.quests.questState('mq09_gull'))}, gull aboard ${SP.gull.aboard}, hero ${P.mode} at ${P.pos.toArray().map((v) => v.toFixed(0))}, foes ${C.enemies.map((e) => e.defId)}`);
      aboard();
      return;
    }
    const f = L.from ?? [L.x, L.y, L.z + 8];
    g.world.env.rate = 0; g.world.env.dayPhase = 0.3; g.world.env.tidePhase = L.lowTide ? 0.5 : 0.05;
    P.teleport(f[0], f[1] + 0.1, f[2], Math.PI);
    if (!boss || !boss.alive || boss.removed || !C.enemies.includes(boss)) boss = C.enemies.find((e) => e.defId === o.boss && e.alive) ?? C.spawn(o.boss, L.x, L.y, L.z, L.opts);
    if (!C.enemies.some((e) => e.vars.near)) for (const q of L.near ?? []) C.spawn(q.id, q.x, q.y, q.z, { level: q.level }).vars.near = 1;
    stock();
  };

  const out = [];
  for (let n = 0; n < (o.runs ?? 1); n++) {
    for (const e of [...C.enemies]) C.despawn(e, 1e9);
    boss = null; pr.restore();
    run = { falls: 0, won: false, tryT: 0, by: {}, shot: 0, left: [], tells: 0, rolls: 0, evades: 0, drinks: 0, lives: [], over: [], how: [] }; overT = 0; plans.clear(); holdFrom = -1;
    enter();
    const t0 = t; let tryAt = t, stuckT = 0, veer = 0, k = 0;
    const lastP = P.pos.clone(); jumpAt = -1;
    while (!run.won && t - t0 < (o.cap ?? 900) && run.falls < (o.falls ?? 7)) {
      if (++k % 600 === 0) await new Promise((q) => setTimeout(q, 0));
      if (S.dead) {
        stick(0, 0); hold('up', false); hold('down', false); jumpAt = -1;
        run.falls++; run.left.push(Math.round((boss.hp / boss.maxHp) * 100)); run.lives.push(Math.round(t - tryAt)); plans.clear();
        for (let i = 0; i < 150 && S.dead; i++) frame();
        if (S.dead) S.respawn();
        for (let i = 0; i < 20; i++) frame();
        enter(); tryAt = t;
        continue;
      }
      if (GULL) {
        // over the side: in the game that is a swim, the boat and the net again; here a wait, and then the net
        if (P.mode === 'swim') { if (overT === 0) { run.over.push(Math.round((boss.hp / boss.maxHp) * 100)); run.how.push(`${(t - last.jump).toFixed(1)} s after its own jump, ${(t - last.roll).toFixed(1)} after a roll, ${(t - last.hurt).toFixed(1)} after a blow`); } if ((overT += 1 / 60) > 12) { aboard(); overT = 0; } } else if (P.grounded) overT = 0;
      }
      const s = pr.sheet, [tx, ty, tz, tr] = target();
      const dx = tx - P.pos.x, dz = tz - P.pos.z, dist = Math.hypot(dx, dz) || 1, dy = ty - (P.pos.y + 1), swim = P.mode === 'swim';
      g.cam.yaw = Math.atan2(dx, dz); g.cam.pitch = swim ? Math.max(-0.6, Math.min(0.6, Math.atan2(dy, dist))) : -0.16;
      let sx = 0, sz = 0;
      // having rolled out of a blow, nobody walks back into it while it is still swinging
      const hf = holdFrom >= 0 ? C.enemies.find((q) => q.id === holdFrom) : null;
      const wait = !!hf && hf.alive && (hf.ai === 'windup' || hf.ai === 'attack') && hf.cur?.fx !== 'dash' && hf.cur?.fx !== 'leap';
      if (!wait) holdFrom = -1;
      if (dist > tr + 1.5 && !wait) {
        const a = Math.atan2(dx, dz) + (veer > 0 ? 1.1 : 0); veer -= 1 / 60;
        sx = Math.sin(a); sz = Math.cos(a);
        if ((stuckT += 1 / 60) > 1) { if (P.pos.distanceTo(lastP) < 0.4) { veer = 1; if (!swim) { tap('jump'); last.jump = t; } } lastP.copy(P.pos); stuckT = 0; }
      }
      const v = swim && !P.dodging ? (dy > 0.8 ? 1 : dy < -0.8 ? -1 : 0) : 0;
      hold('up', v > 0); hold('down', v < 0);
      const roll = P.dodging ? null : look();
      if (roll) { sx = roll.x; sz = roll.z; tap('dodge'); run.rolls++; last.roll = t; }
      stick(sx, sz);
      if (jumpAt >= 0 && C.time >= jumpAt) { if (!swim) { tap('jump'); last.jump = t; } else tap('dodge'); jumpAt = -1; }
      if ((tapT -= 1 / 60) <= 0 && dist < tr + 2.9 && Math.abs(dy) < 2.3 + tr) { tapT = 0.18; tap(g.actions.fighter.skillCd <= 0 && rand() < 0.15 ? 'skill' : 'attack'); }
      if ((drinkT -= 1 / 60) <= 0 && s.hp < s.maxHp * 0.4 && pr.count('coconut') > 0) { drinkT = 2; tap('potion'); run.drinks++; }
      frame();
    }
    run.tryT = Math.round(t - tryAt); run.total = Math.round(t - t0); run.end = Math.round((boss.hp / boss.maxHp) * 100);
    out.push(run);
    run = null;
    for (let i = 0; i < 240; i++) frame();
    if (S.dead) S.respawn();
  }
  window.requestAnimationFrame = raf;
  const by = {}; for (const q of out) for (const k in q.by) by[k] = (by[k] ?? 0) + q.by[k];
  const tot = Object.values(by).reduce((a, b) => a + b, 0) || 1, won = out.filter((q) => q.won), ts = won.map((q) => q.tryT).sort((a, b) => a - b);
  return JSON.stringify({
    boss: o.boss, level: pr.sheet.level, skill, runs: out.length, first: won.filter((q) => !q.falls).length, in3: won.filter((q) => q.falls <= 2).length, ever: won.length,
    falls: out.map((q) => q.falls), tryT: ts, total: won.map((q) => q.total), endLeft: out.map((q) => q.end), over: out.map((q) => q.over), how: out.flatMap((q) => q.how), left: out.map((q) => q.left), hurtInShots: out.reduce((a, q) => a + q.shot, 0),
    breaks: out.reduce((a, q) => a + (q.break ?? 0), 0), finishers: out.reduce((a, q) => a + (q.finish ?? 0), 0), opens: out.reduce((a, q) => a + (q.open ?? 0), 0),
    lives: out.map((q) => q.lives), tells: out.reduce((a, q) => a + q.tells, 0), rolls: out.reduce((a, q) => a + q.rolls, 0), evades: out.reduce((a, q) => a + q.evades, 0), drinks: out.reduce((a, q) => a + q.drinks, 0),
    perfects: g.actions.fighter.perfects, used: g.actions.fighter.used,
    by: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => `${k} ${Math.round((v / tot) * 100)}%`),
  });
};
'ready';

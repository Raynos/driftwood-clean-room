// A plain player for the early game: follows the tracked quest's marker on foot, talks/uses what the prompt offers,
// fights what attacks it (walk up, swing, coconut when low). No teleports, no free damage, no dodging.
(() => {
  const g = window.__dw.game, q = g.quests, P = g.player, S = g.systems;
  const W = (window.__wk = { t0: performance.now(), log: [], deaths: 0, minHp: 1, stuckN: 0, lostT: 0, kills: 0, taken: 0, potions: 0, state: '', done: false });
  const now = () => Math.round((performance.now() - W.t0) / 1000);
  const say = (s) => W.log.push(now() + 's ' + s);
  g.bus.on('enemy:death', () => W.kills++);
  let want = null, jump = false;
  if (!window.__ostep) {
    window.__ostep = P.step.bind(P);
    P.step = (dt, I, ...r) => {
      if (window.__drive && I) { const w = window.__drive(); if (w) { I.moveX = w.x; I.moveZ = w.z; I.vertical = w.v || 0; I.sprint = !!w.s; if (w.j) { I.jumpPressed = true; I.jumpHeld = true; } } }
      return window.__ostep(dt, I, ...r);
    };
  }
  window.__drive = () => { const w = want; if (w && jump) { w.j = true; jump = false; } return w; };
  const step = () => { const t = q.tracked(); return t ? t.id + ': ' + t.step + ' [' + t.objectives.map((o) => o.have + '/' + o.need).join(' ') + ']' : 'none'; };
  let lastStep = '', lastHp = g.progress.sheet.hp, useT = 0, potT = 0, lastPos = P.pos.clone(), stuckT = 0, veer = 0, veerT = 0, deadAt = 0;
  const tick = 0.12;
  window.__wkIv = setInterval(() => {
    const s = g.progress.sheet;
    const st = step();
    if (st !== lastStep) { say('L' + s.level + ' hp' + Math.round(s.hp) + ' | ' + st); lastStep = st; }
    if (s.hp < lastHp - 0.5) W.taken++;
    lastHp = s.hp; W.minHp = Math.min(W.minHp, s.hp / s.maxHp);
    if (S.dead) { want = null; if (!deadAt) { deadAt = performance.now(); W.deaths++; say('DIED'); } else if (performance.now() - deadAt > 2500) { S.respawn(); deadAt = 0; } return; }
    if (q.dialog) { want = null; q.choose(0); W.state = 'talk'; return; }
    if (P.mode === 'sail') { want = null; W.state = 'sailing'; if (!W.done) { W.done = true; say('aboard'); } return; }
    useT -= tick; potT -= tick;
    if (s.hp < s.maxHp * 0.4 && potT <= 0 && g.progress.count('coconut') > 0) { g.input.press('potion'); setTimeout(() => g.input.release('potion'), 40); W.potions++; potT = 2; }
    const t = q.tracked(), m = t && t.marker;
    const near = (e) => e.pos.distanceTo(P.pos);
    const foes = g.combat.enemies.filter((e) => e.alive && e.hp > 0);
    const angry = foes.filter((e) => e.aggro && near(e) < 14).sort((a, b) => near(a) - near(b));
    let tx, tz, ty, r = 0.6, fight = null;
    const pr = S.prompt;
    const md = m ? Math.hypot(m.x - P.pos.x, m.z - P.pos.z) : 1e9;
    if (angry.length) fight = angry[0];
    else if (pr && useT <= 0 && (!m || Math.hypot(pr.pos.x - m.x, pr.pos.z - m.z) < 6)) { S.interact(); useT = 1.2; W.state = 'use ' + pr.kind + ':' + pr.id; want = null; return; }
    else if (m && md > 2.2) { tx = m.x; tz = m.z; ty = m.y; W.state = 'walk ' + Math.round(md) + 'm'; }
    else {
      // at the marker with nothing to press: a hunt
      const prey = foes.filter((e) => near(e) < 30).sort((a, b) => near(a) - near(b));
      if (prey.length) fight = prey[0]; else { W.lostT += tick; W.state = 'lost'; want = null; return; }
    }
    if (fight) { tx = fight.pos.x; tz = fight.pos.z; ty = fight.pos.y; r = fight.radius + 1.3; W.state = 'fight ' + fight.defId; }
    const dx = tx - P.pos.x, dz = tz - P.pos.z, d = Math.hypot(dx, dz) || 1;
    let yaw = Math.atan2(dx, dz);
    // stuck: hop, then veer round whatever it is
    stuckT += tick;
    if (stuckT >= 1) { if (want && P.pos.distanceTo(lastPos) < 0.35 && d > r) { W.stuckN++; jump = true; veer = (W.stuckN % 2 ? 1 : -1) * 1.1; veerT = 1.4; } lastPos.copy(P.pos); stuckT = 0; }
    if (veerT > 0) { veerT -= tick; yaw += veer; }
    g.cam.yaw = Math.atan2(dx, dz); g.cam.pitch = -0.12;
    want = d > r ? { x: Math.sin(yaw), z: Math.cos(yaw), v: P.mode === 'swim' ? 1 : 0, s: !fight && d > 10 } : { x: 0, z: 0 };
    if (fight && d < r + 1.2 && Math.abs(ty - P.pos.y) < 3) { g.input.press('attack'); setTimeout(() => g.input.release('attack'), 40); }
  }, tick * 1000);
  return 'walker on';
})()

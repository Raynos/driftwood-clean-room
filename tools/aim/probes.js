// The aim lane's measurements, evaluated after harness.js. Each probe sets a scene, plays it with real DOM
// input and returns numbers. window.__probe[name]() ; tools/aim/measure.mjs runs the list.
(() => {
  const H = window.__ah, g = H.g, D = window.__dw, V3 = H.V3;
  const r2 = (v, n = 2) => (typeof v === 'number' && Number.isFinite(v) ? +v.toFixed(n) : v);
  const touch = () => document.getElementById('ui').classList.contains('touch') || new URLSearchParams(location.search).has('touch');
  // ---- drivers that work on either device
  const draw = () => { if (touch()) { H.touchBtn('ranged', true, 31); H.step(1); H.touchBtn('ranged', false, 31); } else H.tapKey('KeyF'); };
  const trigger = (on) => { if (touch()) H.touchBtn('fire', on, 32) || H.touchBtn('attack', on, 32); else H.click(on); };
  const walk = (x, y) => { if (touch()) H.stick(x, y); else { H.key('KeyW', y > 0.1); H.key('KeyS', y < -0.1); H.key('KeyD', x > 0.1); H.key('KeyA', x < -0.1); } };
  const holster = () => { if (g.actions.aimMode) { draw(); H.step(60); } };
  const CAMP = { x: -66, z: 108 };
  // open water: 48 m deep or more for 75 m along `yaw` (a shelving floor would lift the swimmer and spoil the numbers)
  const SEA = { x: 160, z: 120, yaw: 1.178 };
  const surf = () => g.world.sea.surfaceAt(g.player.pos.x, g.player.pos.z);
  function sea(depth, yaw = SEA.yaw) {
    holster(); walk(0, 0);
    H.place(SEA.x, SEA.z, yaw, g.world.sea.surfaceAt(SEA.x, SEA.z) - 1.35 - depth);
    g.progress.restore(); g.bus.emit('trigger', { id: 'breath:refill' });
    // (a drowned hero gives numbers too, and they mean nothing: 20 s of breath, a fresh lungful each dive)
    if (!g.player.alive || g.player.mode !== 'swim') throw new Error('not swimming: ' + g.player.mode);
  }
  const P = (window.__probe = {});

  /** Single clicks at set times after the draw: how many shots come out, and how late. */
  P.queuedShots = () => {
    const rows = [];
    if (!touch()) H.lock(); // (the first click on a free pointer only takes it)
    for (const at of [1, 3, 5, 7, 9, 12, 15]) {
      H.gun('flintlock'); holster(); H.place(CAMP.x, CAMP.z, 1.2);
      const n0 = H.shots.length; draw(); H.step(at); const t0 = H.now;
      trigger(true); H.step(2); trigger(false); H.step(45);
      const s = H.shots[n0]; rows.push({ pressedAfterMs: Math.round((at + 1) * 16.7), shots: H.shots.length - n0, waitMs: s ? Math.round(s.t - t0) : null });
      H.step(80);
    }
    holster();
    return { pressed: rows.length, fired: rows.filter((r) => r.shots === 1).length, rows };
  };

  /** The point under the screen's centre before the draw: how far it slides off centre while and after the view goes in, and out. */
  P.entryPoint = () => {
    H.gun('flintlock'); holster();
    const rows = [];
    for (const [yaw, dy] of [[1.2, 0], [1.2, 60], [2.6, 0], [2.6, -60], [-1.9, 0], [0.2, 30]]) {
      H.place(CAMP.x, CAMP.z, yaw);
      if (touch()) { H.ptr('pointerdown', g.canvas, 21, innerWidth * 0.7, innerHeight * 0.35); H.ptr('pointermove', document.body, 21, innerWidth * 0.7 + 1, innerHeight * 0.35 + dy * 0.5); H.ptr('pointerup', document.body, 21, 0, 0); }
      else { H.lock(); H.mouse(1, dy); }
      H.step(30);
      const u = H.under(), row = { dist: r2(u.dist, 1) };
      let mx = 0; draw(); H.step(30, () => { mx = Math.max(mx, H.off(u.p).deg); });
      row.inMaxDeg = r2(mx); const e = H.off(u.p); row.inEndDeg = r2(e.deg); row.inEndPx = r2(e.px, 1);
      const v = H.under(); mx = 0; draw(); H.step(30, () => { mx = Math.max(mx, H.off(v.p).deg); }); H.step(10);
      row.outMaxDeg = r2(mx); row.outEndDeg = r2(H.off(v.p).deg);
      rows.push(row);
    }
    const m = (k) => r2(rows.reduce((a, r) => a + r[k], 0) / rows.length);
    return { inEndDeg: m('inEndDeg'), inMaxDeg: r2(Math.max(...rows.map((r) => r.inMaxDeg))), inEndPx: m('inEndPx'), outEndDeg: m('outEndDeg'), rows };
  };

  /** One shot of each gun: how far the view climbs, and how much of it is left 1.2 s later; then the same with the player pulling it down. */
  P.recoil = () => {
    const out = {};
    for (const id of ['flintlock', 'harpoon', 'blunderbuss']) {
      const one = (pull) => {
        H.gun(id); holster(); H.place(CAMP.x, CAMP.z, 1.2); H.lock(); draw(); H.step(60);
        // (up at the sky: the harpoon must not haul the hero off)
        H.mouse(0, -260); H.step(20);
        const p0 = g.cam.pitch; let pk = 0, low = 0;
        trigger(true); H.step(1); trigger(false);
        H.step(72, (i) => { if (pull && i >= 3 && i < 13) H.mouse(0, pull); pk = Math.max(pk, g.cam.pitch - p0); });
        low = g.cam.pitch - p0; H.step(80);
        return { peak: r2(H.deg(pk)), after: r2(H.deg(low)) };
      };
      const a = one(0), b = touch() ? null : one(2);
      out[id] = { peakDeg: a.peak, leftDeg: a.after, ...(b ? { pulledLeftDeg: b.after } : {}) };
    }
    holster();
    return out;
  };

  /** Aim help: a foe in the open and the same foe behind a wall; and a thumb pulling away from it. */
  P.assist = () => {
    const rad = Math.PI / 180, out = {};
    const run = (wall, away) => {
      H.gun('flintlock'); holster(); H.place(CAMP.x, CAMP.z, 1.2); draw(); H.step(40);
      const C = g.combat, c = g.cam, yaw = c.yaw - 4 * rad, d = 12, e0 = c.eyePos;
      const fx = e0.x + Math.sin(yaw) * d, fz = e0.z + Math.cos(yaw) * d;
      const e = C.spawn('sandCrab', fx, e0.y - 0.4, fz, { level: 2 }); e.stun = 99; e.ai = 'idle';
      const W = g.world, ray = W.raycast, solid = wall ? (ox, oy, oz, dx, dy, dz, m) => (m > 6 ? { dist: 6, x: ox + dx * 6, y: oy + dy * 6, z: oz + dz * 6, nx: 0, ny: 0, nz: 1 } : ray.call(W, ox, oy, oz, dx, dy, dz, m)) : null;
      if (solid) W.raycast = solid;
      const y0 = c.yaw; H.ptr('pointerdown', g.canvas, 22, innerWidth * 0.7, innerHeight * 0.35);
      let x = innerWidth * 0.7;
      H.step(40, (i) => { e.pos.set(fx, e0.y - 0.4, fz); e.targetable = true; e.ai = 'idle'; if (away) x -= 1; else x += i % 2 ? 1 : -1; H.ptr('pointermove', document.body, 22, x, innerHeight * 0.35); });
      H.ptr('pointerup', document.body, 22, x, 0);
      const moved = (c.yaw - y0) / rad;
      out.foe = { alive: e.alive, removed: e.removed, hittable: e.hittable, inList: C.enemies.includes(e), aiming: g.actions.aimMode };
      if (solid) W.raycast = ray;
      C.despawn(e, 1e6); H.step(5); holster();
      return r2(moved);
    };
    if (!touch()) return { skipped: 'touch only' };
    // the foe is 4 degrees to the right (yaw falls to the right): negative is toward it
    out.openTowardDeg = -run(false, false); out.wallTowardDeg = -run(true, false);
    out.awayDeg = run(false, true); out.awayWalledDeg = run(true, true);
    return out;
  };

  const along = (d) => g.player.vel.x * d.x + g.player.vel.y * (d.y ?? 0) + g.player.vel.z * d.z;
  /** Full speed one way, then the stick hard over the other way; then full speed and hands off. */
  P.swimTurn = () => {
    const out = {};
    for (const [name, depth] of [['under', 4], ['surface', 0]]) {
      sea(depth); if (depth) H.key('KeyZ', false);
      walk(0, 1); H.secs(1.6);
      const v = g.player.vel.clone(), top = v.length(), d = v.clone().divideScalar(top);
      walk(0, 0); walk(0, -1);
      let zero = null, full = null; H.step(150, (i) => { const a = along(d); if (zero === null && a <= 0) zero = i; if (full === null && a <= -0.9 * top) full = i; });
      walk(0, 0); H.secs(1.5);
      walk(0, 1); H.secs(1.6);
      const p0 = g.player.pos.clone(), v0 = g.player.vel.length(); walk(0, 0);
      let stop = null, half = null; H.step(180, (i) => { const s = Math.hypot(g.player.vel.x, g.player.vel.z); if (half === null && s < v0 * 0.5) half = i; if (stop === null && s < v0 * 0.1) stop = i; });
      const q = g.player.pos;
      out[name] = { top: r2(top), turnZeroS: r2(zero / 60), turnRoundS: r2(full / 60), halfSpeedS: r2(half / 60), stopS: r2(stop / 60), glideM: r2(Math.hypot(q.x - p0.x, q.z - p0.z)) };
    }
    return out;
  };

  /** Ten seconds under water: hands off everything; then swimming ahead with the look left alone. */
  P.sink = () => {
    const out = {};
    sea(4); H.secs(1); let y = g.player.pos.y; H.secs(10); out.handsOffMps = r2((g.player.pos.y - y) / 10, 3);
    // then only the stick, the lens where it comes to rest by itself
    sea(4); walk(0, 1); H.secs(1); y = g.player.pos.y; H.secs(8); out.swimAheadMps = r2((g.player.pos.y - y) / 8, 3); out.pitchAfter = r2(g.cam.pitch, 3);
    walk(0, 0);
    return out;
  };

  /** Up from below on a gentle look up, then 8 s ahead looking a hair up: how much of it stays under, how often it pops up, and how deep the eyes are. */
  P.skim = () => {
    H.secs(4); sea(3); g.progress.restore(); H.lock(); walk(0, 1);
    const from = g.player.underwater;
    H.secs(4, () => { g.cam.pitch = 0.15; });
    let under = 0, flips = 0, was = g.player.underwater, n = 480; const depths = [];
    H.step(n, () => { g.cam.pitch = 0.04; const u = g.player.underwater; if (u) under++; if (u !== was) flips++; was = u; depths.push(surf() - g.player.pos.y - 1.6); });
    walk(0, 0);
    if (g.player.mode !== 'swim') throw new Error('skim ended in ' + g.player.mode);
    return { startsUnder: from, mode: g.player.mode, underShare: r2(under / n), flips, headDepthMean: r2(depths.reduce((a, b) => a + b, 0) / n) };
  };

  /** A gamepad, both sticks and the triggers: aim, a queued shot, turn speeds, and the water. */
  P.pad = () => {
    const out = {}, deg = 180 / Math.PI;
    H.gun('flintlock'); holster(); H.place(CAMP.x, CAMP.z, 1.2);
    const n0 = H.shots.length;
    H.pad([0, 0, 0, 0], [6]); H.step(4); H.pad([0, 0, 0, 0], [6, 7]); H.step(2); H.pad([0, 0, 0, 0], [6]); H.step(50);
    out.leftTriggerAims = g.actions.aimMode; out.shotPressedInDraw = H.shots.length - n0;
    const turn = (x) => { H.pad([0, 0, x, 0], [6]); H.step(20); const y = g.cam.yaw; H.step(30); return r2(Math.abs(g.cam.yaw - y) * deg * 2, 1); };
    out.turnFullDegS = turn(1); out.turnHalfDegS = turn(0.5); out.turnRestDegS = turn(0.1);
    H.pad([0, 0, 0, 0], []); H.step(30); out.letGoHolsters = !g.actions.aimMode; H.pad(); holster();
    sea(4); H.pad([0, -1, 0, 0]); H.secs(1.6);
    const v = g.player.vel.clone(), top = v.length(), d = v.clone().divideScalar(top); let full = null;
    H.pad([0, 1, 0, 0]); H.step(150, (i) => { if (full === null && along(d) <= -0.9 * top) full = i; });
    out.swimTop = r2(top); out.swimTurnS = r2(full / 60);
    H.pad(); H.secs(2); let y = g.player.pos.y; H.pad([0, 0, 0, 0], [5]); H.secs(1); out.rightShoulderDives = r2(g.player.pos.y - y);
    y = g.player.pos.y; H.pad([0, 0, 0, 0], [0]); H.secs(1); out.jumpRises = r2(g.player.pos.y - y);
    H.noPad(); H.step(5);
    return out;
  };

  /** The buttons a thumb finds: gun while swimming, dive and rise while aiming in the water. */
  P.buttons = () => {
    H.gun('flintlock'); sea(4); H.step(10);
    const seen = () => [...document.querySelectorAll('[data-btn]')].map((e) => e.dataset.btn).filter((b, i, a) => a.indexOf(b) === i && H.btn(b));
    const swim = seen(); draw(); H.step(40); const inFp = g.actions.aimMode, aim = seen();
    const y = g.player.pos.y; let went = null;
    if (touch()) { if (H.touchBtn('down', true, 33)) { H.secs(1); H.touchBtn('down', false, 33); went = r2(g.player.pos.y - y); } }
    else { H.key('KeyZ', true); H.secs(1); H.key('KeyZ', false); went = r2(g.player.pos.y - y); }
    holster();
    return { swim, drewInWater: inFp, aim, diveWhileAiming: went };
  };
})();

// The trailer's shots, as data, recorded in landscape and portrait. Runs in the
// page after runner.js, the adapter and trailer/capture.js (trailer/shoot.mjs).
// Each shot is staged in setup (not recorded), then action runs while `dur`
// seconds are recorded. Only the canvas is recorded, so the HUD is never in a
// frame. Staging is the same as the stills (tools/media/shots.js): the story
// stepped by script, spawned foes, the hero kept alive, held lenses.
//
// A shot: { name, hour, weather, seed, dur, setup(M, A, T, c), action(M, A, T, c), after(M, A, T, c) }.
// T.pick(l, p) picks the landscape or the portrait value.
(() => {
  const T = window.TRAILER;
  const ang = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
  const ease = (k) => k * k * (3 - 2 * k);
  const lerp3 = (a, b, e) => [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e];
  /** a held lens moving from p0 to p1 over secs, looking from a0 to a1 */
  const move = (M, p0, p1, a0, a1, secs, fov) => {
    const n = Math.max(1, Math.round(secs * 60));
    let f = 0, g = 0;
    M.cam({ pos: () => lerp3(p0, p1, ease(Math.min(1, f++ / n))), at: () => lerp3(a0, a1, ease(Math.min(1, g++ / n))), fov });
  };
  /** a lens circling c at radius r and height up, from bearing b0 to b1 over secs */
  const orbit = (M, c, r, up, b0, b1, secs, fov) => {
    const n = Math.max(1, Math.round(secs * 60));
    let f = 0;
    M.cam({ pos: () => { const b = b0 + (b1 - b0) * ease(Math.min(1, f++ / n)); return [c[0] + Math.sin(b) * r, c[1] + up, c[2] + Math.cos(b) * r]; }, at: c, fov });
  };
  const hits = async (M, A, n, gap = 14, skillEvery = 0) => {
    for (let i = 0; i < n; i++) { await A.tap(skillEvery && i % skillEvery === skillEvery - 1 ? 'skill' : 'attack', M); await M.frames(gap); }
  };
  /** the hero at (x, z) facing (tx, tz), invulnerable, with foes [kind, ahead, side, opts] */
  const fight = async (M, A, x, z, tx, tz, foes, o = {}) => {
    A.clear(); A.god(true);
    const yaw = ang(x, z, tx, tz), dx = Math.sin(yaw), dz = Math.cos(yaw);
    const gy = A.place(x, z, yaw, o.y ?? null, o.from ?? 400);
    for (const [kind, ahead, side, fo = {}] of foes) {
      const fx = x + dx * ahead + dz * side, fz = z + dz * ahead - dx * side;
      const y = fo.y ?? (fo.up !== undefined ? gy + fo.up : undefined);
      const e = A.spawn(kind, fx, fz, { aggro: true, ...fo, y, from: o.y !== undefined ? o.y + 6 : gy + 10 });
      e.yaw = Math.atan2(x - fx, z - fz);
    }
    M.cam({ yaw: yaw + (o.turn ?? 0.5), pitch: o.pitch ?? -0.1, zoom: T.pick(o.zoom ?? 1.1, (o.zoom ?? 1.1) * 1.2) });
    await M.secs(o.settle ?? 0.4);
    A.hideClutter();
  };
  const sail = async (M, A, x, z, tx, tz, o = {}) => {
    A.clear();
    const yaw = ang(x, z, tx, tz);
    A.sail(x, z, yaw);
    if (o.storm) { A.stormAt(o.storm[0], o.storm[1], 0.9); A.g.setpieceFx.stormK = 0.9; }
    M.cam({ yaw: yaw + (o.turn ?? 0), pitch: o.pitch ?? -0.08, zoom: T.pick(o.zoom ?? 1.1, (o.zoom ?? 1.1) * 1.2) });
    A.stick({ x: 0, y: 1 });
    await M.secs(o.settle ?? 1);
  };
  const DEEP = -84;

  T.shots.push(
    { name: 'the-sea', dur: 4.5, async setup(M, A) {
      A.story('mq05_lamp'); A.clear(); A.place(-70, 108, 0);
      move(M, [-260, 150, 300], [-220, 120, 250], [0, -10, 0], [-20, -10, 10], 4.8, T.pick(55, 70));
      await M.secs(0.2);
    } },
    { name: 'castaway-camp', dur: 4.5, async setup(M, A) {
      A.story('mq02_boat'); A.clear(); A.place(-64, 110, ang(-64, 110, -70, 103));
      orbit(M, [-70, 4, 103], T.pick(26, 32), 9, 2.2, 1.4, 4.8, T.pick(50, 62));
      await M.secs(0.2);
    } },
    { name: 'sailing', dur: 4.5, async setup(M, A) {
      A.story('mq05_lamp');
      await sail(M, A, -40, 40, -40, -40, { turn: 1.2, zoom: 1.2 });
    }, async after(M, A) { A.stick(null); } },
    { name: 'zipline', dur: 4.5, async setup(M, A) {
      A.story('mq03_lighthouse'); A.clear();
      const yaw = ang(-91, 81.5, -8, 128);
      A.place(-90.6, 79.9, yaw, null, 30); await M.frames(5);
      M.cam({ yaw: yaw + 0.8, pitch: -0.1, zoom: T.pick(1.2, 1.4) });
      A.g.traversal.startZipline('zip_palms'); await M.secs(0.8);
    } },
    { name: 'the-tide', dur: 4.5, async setup(M, A) {
      A.story('mq04_wreck'); A.clear(); A.place(-112, 88, 0);
      A.tide(0.5); await M.frames(30);
      move(M, [-100, 22, 100], [-104, 20, 96], [-158, 0, 58], [-158, 0, 58], 4.8, T.pick(50, 62));
      await M.secs(0.2);
    }, async action(M, A) { for (let i = 0; i < 270; i++) { A.tide(Math.max(0.05, A._tide - 0.45 / 120)); await M.frames(1); } } },
    { name: 'coral', dur: 4.5, async setup(M, A) {
      A.story('mq07_below'); A.clear();
      A.place(130, 66, ang(130, 66, 104, 96), -9); await M.frames(10); A.g.traversal.callManta(); await M.frames(20);
      M.cam({ yaw: ang(130, 66, 104, 96) + 0.5, pitch: -0.05, zoom: T.pick(1.1, 1.3) });
      A.stick({ x: 0, y: 1 }); await M.secs(0.6);
    }, async after(M, A) { A.stick(null); } },
    { name: 'through-the-floor', dur: 4.5, async setup(M, A) {
      A.story('mq07_below'); A.clear();
      A.place(-30, -40, 0, -62); await M.frames(10); A.g.traversal.callManta(); await M.frames(30);
      M.cam({ yaw: 0, pitch: -0.5, zoom: T.pick(1.3, 1.5) }); A.stick({ x: 0, y: 1 }); await M.secs(0.6);
    }, async after(M, A) { A.stick(null); } },
    { name: 'lanternroot', dur: 4.5, async setup(M, A) {
      A.story('mq08_beacons'); A.clear(); A.place(-74, 110, 0, null, DEEP);
      orbit(M, [-80, -166, 95], T.pick(40, 48), 18, 0.4, 1.3, 4.8, T.pick(55, 68));
      await M.secs(0.2);
    } },
    { name: 'diving-bell', dur: 4.5, async setup(M, A) {
      A.story('mq10_maelstrom'); A.give(['divingBell']);
      await sail(M, A, -30, 40, -30, 0, { settle: 0.6 }); A.stick(null);
      M.cam({ yaw: 0.6, pitch: 0.1, zoom: T.pick(1.4, 1.6) });
      A.g.traversal.dive(); await M.secs(2.5);
    } },
    { name: 'sword', dur: 4.5, async setup(M, A) {
      A.story('mq03_lighthouse'); A.tide(0.5);
      await fight(M, A, -124, 78, -134, 70, [['sandCrab', 3, 0.6], ['sandCrab', 4, -1.5], ['puddleJelly', 5, 1.8], ['biscuitGull', 5, 0, { up: 2 }]], { turn: 0.6 });
    }, async action(M, A) { await hits(M, A, 14, 14, 5); } },
    { name: 'trident', dur: 4, async setup(M, A) {
      A.story('mq11_ember'); A.give(['trident']); A.tide(0.5);
      await fight(M, A, -124, 78, -134, 70, [['cutthroat', 4, 0], ['powderMonkey', 6, -2.5], ['cutthroat', 7, 2.5], ['bilgeDeckhand', 9, 0]], { turn: 0.7, zoom: 1.2 });
      await hits(M, A, 5, 14);
    }, async action(M, A) { await A.tap('skill', M); await M.secs(1.5); await hits(M, A, 4, 14); await A.tap('skill', M); } },
    { name: 'the-gull', dur: 4.5, async setup(M, A) {
      A.story('mq09_gull', 1); A.clear(); A.god(true); A.level(12);
      const G = A.g.setPieces.gull, h = G.helm;
      A.place(h.x, h.z, G.yaw + Math.PI, h.y + 0.2, h.y + 3); await M.secs(1.2);
      M.cam({ yaw: G.yaw + Math.PI, pitch: -0.2, zoom: T.pick(1.3, 1.5) });
    }, async action(M, A) { A.stick({ x: 0, y: 1 }); await M.secs(1); A.stick(null); await hits(M, A, 10, 14, 4); } },
    { name: 'storm', dur: 4.5, async setup(M, A) {
      A.story('mq09_gull');
      await sail(M, A, -150, -150, -212, -212, { storm: [-185, -185], settle: 3 });
    }, async after(M, A) { A.stick(null); } },
    { name: 'maelstrom', dur: 4.5, async setup(M, A) {
      A.story('mq10_maelstrom');
      await sail(M, A, 178, -145, 178, -100, { settle: 2.5 });
      M.camFree();
    }, async after(M, A) { A.stick(null); } },
    { name: 'pearl-warden', dur: 4, async setup(M, A) {
      A.story('mq12_palace', 1); A.give(['breather', 'trident']); A.level(18);
      const fy = A.ground(165, 165, -100) + 6;
      await fight(M, A, 165, 155, 165, 165, [['pearlWarden', 10, 0, { y: fy }]], { y: fy, turn: 0.4, pitch: 0, zoom: 1.4, settle: 1.5 });
    }, async action(M, A) { await hits(M, A, 10, 14, 4); } },
    { name: 'old-hunger', dur: 5, async setup(M, A) {
      A.story('mq13_crown', 3); A.level(20); A.clear(); A.god(true);
      A.place(0, 30, Math.PI, null, DEEP);
      M.cam({ yaw: Math.PI, pitch: 0.15, zoom: T.pick(1.6, 1.9) });
      A.g.combat.startFinale(); await M.secs(1.5);
    } },
  );

  // ===================================================================
  // The three trailers of 2026-12-08 (cuts.json `main` 45 s, `world` 30 s,
  // `quests` 30 s), shot from first principles. Many start from a still's
  // own staging (tools/media/shots.js, by id, loaded into the page as
  // MEDIA_SHOTS) and add camera motion; `screen: true` shots keep the HUD.

  /** stage still `id` as the stills do (its quest, gear, tide and lens) */
  const still = async (M, A, id) => {
    const s = window.MEDIA_SHOTS.find((x) => x.id === id);
    if (!s) throw new Error('no still ' + id);
    if (s.tide !== undefined) A.tide(s.tide);
    await s.setup(M, A);
  };
  /**
   * Set the held lens moving at a steady pace from where it is: `push` of the
   * way toward its target, `truck` metres sideways, `rise` metres up, over
   * `secs` (linear, so a cut from any frame moves). fov: o.fov, else the
   * lens's own, opened to at least 68 degrees in portrait.
   */
  const drift = (M, o = {}) => {
    const h = M.hold;
    if (!h || !Array.isArray(h.pos)) return;
    const p0 = h.pos.slice(), a0 = h.at.slice();
    const d = [a0[0] - p0[0], a0[1] - p0[1], a0[2] - p0[2]], hl = Math.hypot(d[0], d[2]) || 1;
    const rt = [d[2] / hl, 0, -d[0] / hl], k = o.push ?? 0.08, tr = o.truck ?? 0, up = o.rise ?? 0;
    const p1 = [p0[0] + d[0] * k + rt[0] * tr, p0[1] + d[1] * k + up, p0[2] + d[2] * k + rt[2] * tr];
    const a1 = [a0[0] + rt[0] * tr * (o.follow ?? 0.5), a0[1] + up * 0.5, a0[2] + rt[2] * tr * (o.follow ?? 0.5)];
    const n = Math.round((o.secs ?? 5) * 60);
    let f = 0, g = 0;
    const fov = o.fov ?? T.pick(h.fov ?? 55, Math.max(h.fov ?? 55, 68));
    M.cam({ pos: () => lerp3(p0, p1, Math.min(1, f++ / n)), at: () => lerp3(a0, a1, Math.min(1, g++ / n)), fov });
  };
  /** a lens through keyframes [t (0..1), pos, at] over secs, linear between keys and eased by a lag */
  const path = (M, keys, secs, fov, lag = 0.1) => {
    const n = Math.max(1, Math.round(secs * 60));
    const at = (t, i) => {
      let k = 0;
      while (k < keys.length - 2 && t > keys[k + 1][0]) k++;
      const [ta, A0] = [keys[k][0], keys[k][i]], [tb, B0] = [keys[k + 1][0], keys[k + 1][i]];
      return lerp3(A0, B0, Math.max(0, Math.min(1, (t - ta) / (tb - ta || 1))));
    };
    let f = 0, g = 0, sp = null, sa = null;
    M.cam({
      pos: () => { const q = at(Math.min(1, f++ / n), 1); sp = sp ? lerp3(sp, q, lag) : q; return sp; },
      at: () => { const q = at(Math.min(1, g++ / n), 2); sa = sa ? lerp3(sa, q, lag) : q; return sa; },
      fov,
    });
  };
  /**
   * A lens riding with the hero (or their boat): `side` metres to the right,
   * `up`, `back` behind (negative: ahead), looking at `ahead` metres in front
   * and `lookUp`; heading o.yaw (fixed) or the hero's own. Lagged by o.k.
   */
  const track = (M, A, o = {}) => {
    const g = A.g; let cp = null, ca = null;
    const k = o.k ?? 0.12;
    const tgt = () => {
      const p = g.player.pos, y = o.yaw ?? g.player.yaw, fx = Math.sin(y), fz = Math.cos(y), rx = -fz, rz = fx;
      const s = o.side ?? 0, b = o.back ?? 6, ah = o.ahead ?? 0, ls = o.lookSide ?? 0;
      return [[p.x + rx * s - fx * b, p.y + (o.up ?? 2), p.z + rz * s - fz * b], [p.x + rx * ls + fx * ah, p.y + (o.lookUp ?? 1.2), p.z + rz * ls + fz * ah]];
    };
    M.cam({
      pos: () => { const q = tgt()[0]; cp = cp ? lerp3(cp, q, k) : q; return cp; },
      at: () => { const q = tgt()[1]; ca = ca ? lerp3(ca, q, k) : q; return ca; },
      fov: o.fov ?? T.pick(55, 70),
    });
  };
  /** the HUD laid out as on a desktop (no thumb controls), for screen shots */
  const desk = async (M, A) => {
    A.layout('d');
    // the chat dock stands empty in a staged scene: hide it
    if (!document.getElementById('trailer-desk')) {
      const st = document.createElement('style'); st.id = 'trailer-desk'; st.textContent = '#ui .chat { display: none !important; }';
      document.head.appendChild(st);
    }
    await M.frames(4);
  };
  /** the render object that flies the whales of the Dry Deep's sky (src/render/seaLife.ts) */
  const whales = (A) => {
    const seen = new Set(), q = [[A.g, 0]];
    while (q.length) {
      const [o, d] = q.shift();
      if (!o || typeof o !== 'object' || seen.has(o)) continue;
      seen.add(o);
      if (Array.isArray(o.whales) && o.whales[0] && o.whales[0].mesh) return o.whales;
      if (d < 3) for (const k of Object.keys(o)) { const v = o[k]; if (v && typeof v === 'object' && !Array.isArray(v) && !(v.isObject3D)) q.push([v, d + 1]); }
    }
    return null;
  };
  const SANDS = [-124, 78, -134, 70];

  T.shots.push(
    // ---------------------------------------------------------------- above the sea
    { name: 'dawn-beach', hour: 6.6, dur: 3.6, async setup(M, A) {
      // the hero on the sand at the water's edge, looking out to sea at sunrise; a low lens creeps up behind
      A.story('mq01_ashore'); A.clear();
      const hx = -58, hz = 128, yaw = ang(hx, hz, -20, 150), dx = Math.sin(yaw), dz = Math.cos(yaw);
      A.place(hx, hz, yaw);
      const gy = Math.max(A.ground(hx, hz) ?? 0, A.sea(hx, hz));
      const p0 = [hx - dx * 6.5 + dz * 1.6, gy + 1.0, hz - dz * 6.5 - dx * 1.6], p1 = [hx - dx * 4.6 + dz * 1.1, gy + 1.7, hz - dz * 4.6 - dx * 1.1];
      move(M, p0, p1, [hx + dx * 30, gy + 2.2, hz + dz * 30], [hx + dx * 30, gy + 3.2, hz + dz * 30], 4.2, T.pick(50, 64));
      await M.secs(0.2); A.hideClutter();
    } },
    { name: 'camp-crane', hour: 9.5, dur: 3, async setup(M, A) {
      A.story('mq01_ashore'); A.clear(); A.place(-64, 110, ang(-64, 110, -70, 103));
      move(M, [-46, 19, 127], [-53, 9, 120], [-70, 3, 103], [-69, 2.6, 104], 3.2, T.pick(50, 66));
      await M.secs(0.1);
    } },
    { name: 'sail-alongside', hour: 10, dur: 3.5, async setup(M, A) {
      A.story('mq05_lamp');
      await sail(M, A, -40, 46, -40, -40, { settle: 1.2 });
      track(M, A, { side: 7.5, up: 1.4, back: -4, lookUp: 2.4, ahead: -1, k: 0.2, fov: T.pick(50, 66) });
      await M.secs(0.4);
    }, async after(M, A) { A.stick(null); } },
    { name: 'fish-race', hour: 10, dur: 3.5, async setup(M, A) {
      A.story('mq05_lamp');
      await sail(M, A, -40, 30, -40, -40, { settle: 0.4 });
      A.g.quests.startHappening('flying_fish_race'); await M.secs(3);
      track(M, A, { side: -4.5, up: 1.6, back: 7, lookUp: 1.4, ahead: 8, k: 0.2, fov: T.pick(56, 72) });
      await M.secs(0.3); A.hideClutter();
    }, async after(M, A) { A.stick(null); } },
    { name: 'zipline-front', dur: 4, async setup(M, A) {
      A.story('mq03_lighthouse'); A.clear();
      const yaw = ang(-91, 81.5, -8, 128);
      A.place(-90.6, 79.9, yaw, null, 30); await M.frames(5);
      A.g.traversal.startZipline('zip_palms'); await M.secs(0.9);
      track(M, A, { yaw, side: 2.5, up: -0.6, back: -7, lookUp: 0.6, k: 0.25, fov: T.pick(58, 72) });
      await M.secs(0.2);
    } },
    { name: 'port-drone', hour: 10.5, dur: 3, async setup(M, A) {
      await still(M, A, 'golden/port-barnacle'); drift(M, { push: 0.1, truck: -10, secs: 4 });
    } },
    { name: 'sands-drain', dur: 3.6, async setup(M, A) {
      // the planet pulls the sea off the Stepping Sands: high water to bare sand in under four seconds
      A.story('mq04_wreck'); A.clear(); A.place(-112, 88, 0);
      A.tide(0.05); await M.frames(30);
      move(M, [-98, 26, 102], [-103, 22, 97], [-155, -2, 60], [-158, -2, 58], 4, T.pick(52, 66));
      await M.secs(0.1);
    }, async action(M, A) { for (let i = 0; i < 216; i++) { A.tide(Math.min(0.5, A._tide + 0.45 / 200)); await M.frames(1); } } },
    { name: 'lighthouse-night', hour: 22.4, dur: 3.5, async setup(M, A) {
      A.story('mq06_skimmer'); A.clear(); A.place(-116, -124, 0);
      move(M, [-86, 22, -88], [-95, 28, -95], [-125, 33, -134], [-125, 34, -134], 4, T.pick(52, 68));
      await M.secs(0.2);
    } },
    { name: 'storm-spout', dur: 3.2, async setup(M, A) {
      A.story('mq09_gull');
      await sail(M, A, -150, -150, -212, -212, { storm: [-185, -185], settle: 3 });
      track(M, A, { side: 6, up: 1.2, back: -7, lookUp: 3, ahead: 6, k: 0.2, fov: T.pick(60, 74) });
      await M.secs(0.3);
    }, async after(M, A) { A.stick(null); } },
    { name: 'gull-broadside', dur: 3.6, async setup(M, A) {
      // a lens on the water ahead of the Grinning Gull's beam as she sails past
      A.story('mq09_gull'); A.clear(); A.place(-64, 110, 0);
      const G = A.g.setPieces.gull;
      await M.secs(0.5);
      const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), rx = -fz, rz = fx;
      const c = [G.pos.x + fx * 26 + rx * 20, A.sea(G.pos.x, G.pos.z) + 2.2, G.pos.z + fz * 26 + rz * 20];
      let s = null;
      M.cam({ pos: c, at: () => { const q = [G.pos.x + fx * 4, G.pos.y + 7, G.pos.z + fz * 4]; s = s ? lerp3(s, q, 0.15) : q; return s; }, fov: T.pick(54, 70) });
      await M.secs(0.2);
    } },
    // ---------------------------------------------------------------- down
    { name: 'plunge-crown', hour: 11, dur: 5.5, async setup(M, A) {
      // from over the Crown Stones straight down through the sea, out of its floor, to the Throne of Tides
      A.story('mq12_palace'); A.clear(); A.place(0, 46, Math.PI, null, DEEP);
      path(M, [
        [0, [34, 30, 62], [0, -6, 0]],
        [0.28, [24, 6, 42], [0, -60, 0]],
        [0.52, [18, -88, 34], [0, -200, 0]],
        [1, [16, -142, 40], [0, -206, 0]],
      ], 5.5, T.pick(58, 72), 0.12);
      await M.secs(0.1);
    } },
    { name: 'plunge-falls', hour: 11, dur: 5, async setup(M, A) {
      // the same fall at Glasswater Falls, where the sea leaks through
      A.story('mq08_beacons'); A.clear(); A.place(-150, -2, Math.PI, null, DEEP);
      path(M, [
        [0, [-112, 26, 20], [-150, -10, -20]],
        [0.28, [-120, 6, 12], [-150, -70, -20]],
        [0.52, [-126, -88, 6], [-150, -205, -20]],
        [1, [-118, -160, 20], [-150, -208, -20]],
      ], 5, T.pick(58, 72), 0.12);
      await M.secs(0.1);
    } },
    { name: 'lanternroot-glide', dur: 3.5, async setup(M, A) {
      A.story('mq08_beacons'); A.clear(); A.place(-74, 110, 0, null, DEEP);
      orbit(M, [-80, -164, 95], T.pick(38, 44), 14, -0.7, 0.1, 4.5, T.pick(55, 68));
      await M.secs(0.1);
    } },
    { name: 'whale-sky', dur: 4, async setup(M, A, T2, c) {
      // a whale of the Dry Deep's sky crosses the open ceiling of the sea east of the Throne (no roots hang there)
      A.story('mq08_beacons'); A.clear(); A.place(40, 30, 0, null, DEEP);
      M.cam({ pos: [40, -150, 40], at: [80, -100, 20], fov: 60 }); await M.frames(4);
      const W = whales(A);
      if (!W) { T.note('whale-sky: no whales found'); return; }
      const w = W[0];
      w.a = Math.atan2(80 - w.cx, 20 - w.cz) - 0.08 * Math.sign(w.sp);
      await M.frames(2);
      const wp = w.mesh.position;
      const cam = [wp.x - 44, -152, wp.z + 30];
      let s = null;
      M.cam({ pos: cam, at: () => { const q = [wp.x, wp.y - 16, wp.z]; s = s ? lerp3(s, q, 0.1) : q; return s; }, fov: T.pick(62, 76) });
      await M.secs(0.3);
    } },
    { name: 'skimmer-reef', dur: 3.5, async setup(M, A) {
      A.story('mq07_below'); A.clear();
      const yaw = ang(130, 66, 104, 96);
      A.place(130, 66, yaw, -9); await M.frames(10); A.g.traversal.callManta(); await M.frames(20);
      A.stick({ x: 0, y: 1 }); await M.secs(0.5);
      track(M, A, { side: 3.5, up: 0.4, back: -6, lookUp: 0.3, k: 0.18, fov: T.pick(58, 72) });
      await M.secs(0.5);
    }, async after(M, A) { A.stick(null); } },
    { name: 'falls-orbit', dur: 3, async setup(M, A) {
      await still(M, A, 'golden/glasswater-falls'); drift(M, { push: 0.1, truck: 14, secs: 4 });
    } },
    { name: 'ceiling-up', dur: 3, async setup(M, A) {
      await still(M, A, 'golden/dry-deep-ceiling'); drift(M, { push: 0.12, truck: 8, secs: 4 });
    } },
    // ---------------------------------------------------------------- fights
    { name: 'wave-sands', dur: 3, async setup(M, A) {
      A.story('mq06_skimmer'); A.tide(0.5); A.level(10);
      await fight(M, A, ...SANDS, [['barnacleBruiser', 8, 0.5], ['bilgeDeckhand', 10, -1.5], ['lostSailor', 12, 1.5]], { turn: 1.0, zoom: 1.0, pitch: -0.08 });
    }, async action(M, A) { await M.secs(0.2); await A.tap('skill', M); await M.secs(2); await hits(M, A, 2, 14); } },
    { name: 'trident-reef', dur: 3.2, async setup(M, A) {
      A.story('mq11_ember'); A.give(['trident', 'breather']);
      await fight(M, A, 119, 79, 104, 92, [['reefEel', 3, 0, { y: -10 }], ['tigerfin', 6, 2, { y: -9 }], ['lanternJelly', 5, -2.5, { y: -9 }]], { y: -10, turn: 0.9, pitch: 0, zoom: 1.2 });
      await hits(M, A, 5, 14);
    }, async action(M, A) { await M.secs(0.3); await A.tap('skill', M); await M.secs(1.2); await hits(M, A, 3, 14); } },
    { name: 'maelstrom-dive', dur: 3.5, async setup(M, A) {
      A.story('mq10_maelstrom');
      await sail(M, A, 178, -145, 178, -100, { settle: 0.5 });
      await M.secs(3.6);
      M.cam({ yaw: A.g.player.yaw + 0.3, pitch: -0.5, zoom: T.pick(1.5, 1.7) });
      await M.secs(0.3);
    }, async after(M, A) { A.stick(null); } },
    { name: 'admiral-fight', dur: 3, async setup(M, A) {
      A.story('mq10_maelstrom', 1); A.level(15);
      await fight(M, A, 140, -152, 140, -145, [['admiralMaw', 5, 0, { y: -120 }]], { y: -120, turn: 0.7, zoom: 1.35, settle: 2 });
    }, async action(M, A) { await hits(M, A, 8, 14, 4); } },
    { name: 'hunger-rise', dur: 8, async setup(M, A) {
      // Old Hunger lifts out of the sea pouring down round the Throne, seen past the hero's shoulder
      A.story('mq13_crown', 3); A.level(20); A.clear(); A.god(true);
      const gy = A.place(0, 30, Math.PI, null, DEEP);
      move(M, [5.5, gy + 1.4, 40], [4, gy + 1.1, 36.5], [0, gy + 7, 0], [0, gy + 12, 0], 8, T.pick(62, 74));
      await M.secs(0.1);
    }, async action(M, A) { A.g.combat.startFinale(); } },
    // ---------------------------------------------------------------- the world, place by place
    { name: 'zone-orbit', hour: 10, dur: 4, async setup(M, A) {
      A.story('mq05_lamp'); A.clear(); A.place(-70, 108, 0);
      orbit(M, [0, -10, 0], 395, 180, -0.62, -0.42, 5, T.pick(55, 72));
      await M.secs(0.1);
    } },
    { name: 'stiltwick-drone', hour: 10, dur: 3, async setup(M, A) {
      await still(M, A, 'zone/stiltwick'); drift(M, { push: 0.12, truck: 8, secs: 4, fov: T.pick(58, 70) });
    } },
    { name: 'lighthouse-day', hour: 11, dur: 3, async setup(M, A) {
      await still(M, A, 'golden/lighthouse-rock'); drift(M, { push: 0.08, truck: -12, secs: 4 });
    } },
    { name: 'atoll-drone', hour: 11.5, dur: 3, async setup(M, A) {
      await still(M, A, 'golden/halo-atoll'); drift(M, { push: 0.12, truck: 10, rise: 2, secs: 4 });
    } },
    { name: 'emberpeak-rise', hour: 12, dur: 3, async setup(M, A) {
      await still(M, A, 'golden/emberpeak'); drift(M, { push: 0.06, rise: 8, truck: 10, secs: 4 });
    } },
    { name: 'mossback-drone', hour: 12, dur: 3, async setup(M, A) {
      await still(M, A, 'zone/mossback-isle'); drift(M, { push: 0.12, truck: -8, secs: 4, fov: T.pick(58, 70) });
    } },
    { name: 'sunset-sail', hour: 18.6, dur: 3, async setup(M, A) {
      A.story('mq05_lamp');
      await sail(M, A, -40, 30, -100, 30, { settle: 1 });
      track(M, A, { side: -6, up: 1.8, back: 8, lookUp: 2.5, ahead: 14, k: 0.2, fov: T.pick(52, 68) });
      await M.secs(0.3);
    }, async after(M, A) { A.stick(null); } },
    { name: 'camp-night', hour: 22, dur: 3, async setup(M, A) {
      await still(M, A, 'golden/castaway-camp-night'); drift(M, { push: 0.1, truck: 4, secs: 4 });
    } },
    { name: 'storm-front', dur: 3, async setup(M, A) {
      await still(M, A, 'golden/storm-front'); drift(M, { push: 0.08, truck: 6, secs: 4 });
    } },
    { name: 'shell-dunes', dur: 3, async setup(M, A) {
      await still(M, A, 'golden/shell-dunes'); drift(M, { push: 0.12, truck: 10, secs: 4 });
    } },
    { name: 'bonefields', dur: 3, async setup(M, A) {
      await still(M, A, 'golden/bonefields'); drift(M, { push: 0.12, truck: -10, secs: 4 });
    } },
    { name: 'quarry', dur: 3, async setup(M, A) {
      await still(M, A, 'zone/stormglass-quarry'); drift(M, { push: 0.15, truck: 3, secs: 4 });
    } },
    { name: 'keep', dur: 3, async setup(M, A) {
      await still(M, A, 'zone/maelstrom-keep'); drift(M, { push: 0.1, truck: 4, secs: 4 });
    } },
    { name: 'throne', dur: 3, async setup(M, A) {
      await still(M, A, 'golden/throne-of-tides'); drift(M, { push: 0.12, truck: 12, secs: 4 });
    } },
    { name: 'crown-gull', hour: 10, dur: 3, async setup(M, A) {
      await still(M, A, 'golden/crown-stones'); drift(M, { push: 0.1, truck: 8, secs: 4 });
    } },
    // ---------------------------------------------------------------- quests, with the HUD
    { name: 'nana-talk', screen: true, hour: 10, dur: 3.6, async setup(M, A) {
      A.story('mq01_ashore'); await desk(M, A);
      await MS.vista(M, A, -70, 103, -71, 101, { pitch: -0.1 });
      A.g.quests.talk('nana'); await M.secs(0.4);
    } },
    { name: 'crab-fight', screen: true, dur: 4, async setup(M, A) {
      A.story('mq03_lighthouse'); A.tide(0.5); await desk(M, A);
      await fight(M, A, ...SANDS, [['sandCrab', 3, 0.6], ['sandCrab', 4, -1.5], ['puddleJelly', 5, 1.8], ['biscuitGull', 5, 0, { up: 2 }]], { turn: 0.6 });
    }, async action(M, A) { await hits(M, A, 14, 14, 5); } },
    { name: 'bell-ring', screen: true, dur: 3.2, async setup(M, A) {
      // the sea already ebbing (the bars bare), so the hero stands dry at the bell when it rings
      A.story('mq04_wreck'); A.tide(0.42); await desk(M, A);
      await fight(M, A, -123, 77.5, -126, 81, [], { turn: 0.9, zoom: 1.15, pitch: -0.14, settle: 0.6 });
    }, async action(M, A) { await M.secs(0.3); A.g.quests.use('bell_sands'); } },
    { name: 'sands-walk', dur: 3.6, async setup(M, A) {
      A.story('mq04_wreck', 1); A.tide(0.5); A.clear();
      const yaw = ang(-128, 76, -172, 52);
      A.place(-128, 76, yaw); A.stick({ x: 0, y: 1 }); await M.secs(0.6);
      track(M, A, { yaw, side: 1.8, up: 2.4, back: 5.5, lookUp: 1.4, ahead: 12, k: 0.15, fov: T.pick(56, 70) });
      await M.secs(0.3); A.hideClutter();
    }, async after(M, A) { A.stick(null); } },
    { name: 'rustjaw-fight', screen: true, dur: 3.4, async setup(M, A) {
      A.story('mq04_wreck', 1); A.tide(0.5); await desk(M, A);
      A.clear(); A.god(true); A.level(6); A.place(-172, 40, 0, null, 2);
      A.spawn('rustjaw', -172, 50, { y: -2.6 }); await M.secs(1.5);
      M.cam({ yaw: 0.35, pitch: -0.12, zoom: 1.35 }); await M.secs(0.8); A.hideClutter();
    }, async action(M, A) { await hits(M, A, 8, 14, 4); } },
    { name: 'gull-deck', dur: 3.4, async setup(M, A) {
      A.story('mq09_gull', 1); A.clear(); A.god(true); A.level(12);
      const G = A.g.setPieces.gull, h = G.helm;
      A.place(h.x, h.z, G.yaw + Math.PI, h.y + 0.2, h.y + 3); await M.secs(1.2);
      A.stick({ x: 0, y: 1 }); await M.secs(0.8); A.stick(null);
      // portrait: the follow lens is pulled into the mast in a tall frame, so one rides along over the rail
      if (T.pick(0, 1)) track(M, A, { yaw: G.yaw, side: 8, up: 6.5, back: 2, lookUp: 0.6, k: 0.3, fov: 66 });
      else M.cam({ yaw: G.yaw + Math.PI + 0.9, pitch: -0.32, zoom: 1.7 });
      await M.secs(0.3);
    }, async action(M, A) { await hits(M, A, 10, 14, 4); } },
    { name: 'harpoon-pull', dur: 2.6, async setup(M, A) {
      A.story('mq06_skimmer'); A.tide(0.5);
      await fight(M, A, ...SANDS, [['coralGolem', 14, 0, { aggro: false }]], { turn: 0 });
      A.g.actions.setAim(true); await M.secs(0.8);
    }, async action(M, A) { await M.secs(0.2); await A.tap('fire', M); } },
    { name: 'flintlock-reef', dur: 2.6, async setup(M, A) {
      A.story('mq10_maelstrom'); A.give(['flintlock', 'breather']);
      await fight(M, A, 119, 79, 104, 92, [['reefEel', 8, 0, { y: -9 }], ['tigerfin', 11, 2, { y: -8 }]], { y: -10, turn: 0 });
      A.g.actions.setAim(true); await M.secs(0.6);
    }, async action(M, A) { for (let i = 0; i < 4; i++) { await A.tap('fire', M); await M.frames(18); } } },
    { name: 'anchor-slam', dur: 3, async setup(M, A) {
      A.story('mq06_skimmer'); A.give(['anchor']); A.tide(0.5);
      await fight(M, A, ...SANDS, [['barnacleBruiser', 3.5, 0.8], ['bilgeDeckhand', 4, -1.6], ['lostSailor', 5, 1.6]], { turn: 1.1, zoom: 1.2 });
      await hits(M, A, 2, 20);
    }, async action(M, A) { await M.secs(0.2); await A.tap('skill', M); } },
    { name: 'quest-done', screen: true, dur: 3.4, async setup(M, A) {
      A.story('mq05_lamp', 1); await desk(M, A);
      await MS.vista(M, A, -58, 128, -20, 150, { pitch: -0.06, turn: 0.5 }); A.hideClutter();
    }, async action(M, A) {
      const q = A.g.quests; q.complete(q.defMap.get('mq05_lamp')); await M.secs(1.4);
      const P = A.g.progress; P.addXp(P.sheet.xpNext - P.sheet.xp);
    } },
    { name: 'hunger-hud', screen: true, dur: 5, async setup(M, A) {
      A.story('mq13_crown', 3); A.level(20); A.clear(); A.god(true); await desk(M, A);
      A.place(0, 30, Math.PI, null, DEEP);
      M.cam({ yaw: Math.PI + 0.35, pitch: 0.12, zoom: 1.9 }); await M.secs(0.3);
    }, async action(M, A) { A.g.combat.startFinale(); } },
  );
})();

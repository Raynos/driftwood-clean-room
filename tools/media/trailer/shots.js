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

// =====================================================================
// The polished 30 s trailer of 2026-12-18 (cuts.json `trailer-30`;
// docs/media/trailer/TRAILER-30.md has the storyboard). Every name starts
// `t30-`. What these shots keep to, that the older ones above did not:
//   - the hero, when the subject, is seen from the front or three-quarter
//     (heroCam's `az` is the lens's bearing from the hero's own facing: 0 is
//     dead ahead of them); running, riding and sailing shots lead or flank;
//   - the world's HUD is off (A.clean: no foe bars, rings, markers or
//     telegraphs);
//   - every lens moves, on a glide that is already under way at any cut.
(() => {
  const T = window.TRAILER, H = window.__media;
  const ang = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
  const lerp3 = (a, b, e) => [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e];
  /** half linear, half smoothstep: moving at any frame a cut takes, settling only at the very ends */
  const glide = (k) => 0.55 * k + 0.45 * k * k * (3 - 2 * k);
  const k01 = (f0, secs) => Math.max(0, Math.min(1, (H.frame - f0) / Math.max(1, secs * 60)));
  const val = (x, e) => (Array.isArray(x) ? x[0] + (x[1] - x[0]) * e : x);
  const DEEP = -84;

  /** run fn every frame of the shot (staging and recording) */
  const every = (fn) => { const prev = T.pre; T.pre = () => { if (prev) prev(); fn(); }; };

  /** a fixed lens moving from p0 to p1, looking from a0 to a1, over secs */
  const move = (M, p0, p1, a0, a1, secs, fov) => {
    const f0 = H.frame;
    M.cam({ pos: () => lerp3(p0, p1, glide(k01(f0, secs))), at: () => lerp3(a0, a1, glide(k01(f0, secs))), fov });
  };

  /**
   * A lens set by the hero (B7). `az` is the lens's bearing from the hero's facing (0 dead ahead,
   * so the lens sees the face; +PI/2 their right; PI behind), `d` metres out, `h` up from the feet;
   * it looks at a point `ahead` metres along the facing, `side` to the right, `lookUp` up. az, d, h,
   * ahead and lookUp may be [from, to], glided over `secs`. The heading is o.yaw, or the hero's facing
   * at the call; o.followYaw turns with them. o.follow rides along with the hero (or o.of(), a boat),
   * smoothed by o.k; else the lens stays by where the hero stood.
   */
  const heroCam = (M, A, o = {}) => {
    const P = A.g.player, f0 = H.frame, secs = o.secs ?? 4;
    const src = () => (o.of ? o.of() : P.pos);
    const s0 = src(), fixed = [s0.x, s0.y, s0.z];
    let yaw = o.yaw ?? P.yaw, base = null, last = -1, pos = null, at = null;
    const tick = () => {
      if (H.frame === last) return;
      last = H.frame;
      const e = glide(k01(f0, secs)), s = src();
      if (o.followYaw) { const want = o.ofYaw ? o.ofYaw() : P.yaw; yaw += Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)) * (o.ky ?? 0.08); }
      const q = o.follow ? [s.x, s.y, s.z] : fixed;
      base = base && o.follow ? lerp3(base, q, o.k ?? 0.25) : q;
      const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -fz, rz = fx;
      const az = val(o.az ?? 0.6, e), d = val(o.d ?? 6, e), h = val(o.h ?? 1.6, e), ah = val(o.ahead ?? 0, e), lu = val(o.lookUp ?? 1.1, e), sd = val(o.side ?? 0, e);
      const dx = fx * Math.cos(az) + rx * Math.sin(az), dz = fz * Math.cos(az) + rz * Math.sin(az);
      pos = [base[0] + dx * d, base[1] + h, base[2] + dz * d];
      if (o.minY !== undefined) pos[1] = Math.max(pos[1], o.minY);
      at = [base[0] + fx * ah + rx * sd, base[1] + lu, base[2] + fz * ah + rz * sd];
    };
    M.cam({ pos: () => { tick(); return pos; }, at: () => { tick(); return at; }, fov: o.fov ?? 50 });
  };
  /** hold the hero's facing at yaw (a standing pose that reads; the game turns them only when they act) */
  const face = (A, yaw) => { const P = A.g.player; P.yaw = yaw; every(() => { P.yaw = yaw; }); };
  /** run (or swim, or ride) the hero along heading yaw: the stick held forward and the rig's yaw on the heading */
  const run = (A, yaw, stick = { x: 0, y: 1 }) => {
    const cam = A.g.cam;
    cam.yaw = yaw;
    every(() => { cam.yaw = yaw; });
    A.stick(stick);
  };
  const hits = async (M, A, n, gap = 14, skillEvery = 0) => {
    for (let i = 0; i < n; i++) { await A.tap(skillEvery && i % skillEvery === skillEvery - 1 ? 'skill' : 'attack', M); await M.frames(gap); }
  };
  /** the hero at (x, z) facing (tx, tz), invulnerable, with foes [kind, ahead, side, opts] in the hero's frame */
  const fight = async (M, A, x, z, tx, tz, foes, o = {}) => {
    A.clear(); A.god(true);
    const yaw = ang(x, z, tx, tz), dx = Math.sin(yaw), dz = Math.cos(yaw);
    const gy = A.place(x, z, yaw, o.y ?? null, o.from ?? 400);
    const out = [];
    for (const [kind, ahead, side, fo = {}] of foes) {
      const fx = x + dx * ahead + dz * side, fz = z + dz * ahead - dx * side;
      const y = fo.y ?? (fo.up !== undefined ? gy + fo.up : undefined);
      const e = A.spawn(kind, fx, fz, { aggro: true, ...fo, y, from: o.y !== undefined ? o.y + 6 : gy + 10 });
      e.yaw = Math.atan2(x - fx, z - fz);
      out.push(e);
    }
    if (out[0]) A.g.actors.focus = out[0];
    return { yaw, gy, foes: out };
  };
  const sail = async (M, A, x, z, tx, tz, o = {}) => {
    A.clear();
    const yaw = ang(x, z, tx, tz);
    A.sail(x, z, yaw);
    if (o.storm) { A.stormAt(o.storm[0], o.storm[1], o.peak ?? 0.9); A.g.setpieceFx.stormK = o.peak ?? 0.9; }
    run(A, yaw);
    await M.secs(o.settle ?? 1);
    return yaw;
  };
  const boat = (A) => A.g.systems.boat;
  /** staged foes last the shot: hit, flinching and fighting back, but never dead before the cut */
  const tough = (foes, k = 8) => { for (const e of foes) { e.maxHp *= k; e.hp = e.maxHp; } };
  /** stage still `id` (tools/media/shots.js) and move its lens: push of the way in, truck metres right, rise up */
  const fromStill = async (M, A, id, o = {}) => {
    const s = window.MEDIA_SHOTS.find((x) => x.id === id);
    if (!s) throw new Error('no still ' + id);
    if (s.tide !== undefined) A.tide(s.tide);
    await s.setup(M, A);
    const h = M.hold, p0 = h.pos.slice(), a0 = h.at.slice();
    const d = [a0[0] - p0[0], a0[1] - p0[1], a0[2] - p0[2]], hl = Math.hypot(d[0], d[2]) || 1;
    const rt = [d[2] / hl, 0, -d[0] / hl], k = o.push ?? 0.1, tr = o.truck ?? 0, up = o.rise ?? 0;
    const p1 = [p0[0] + d[0] * k + rt[0] * tr, p0[1] + d[1] * k + up, p0[2] + d[2] * k + rt[2] * tr];
    const a1 = [a0[0] + rt[0] * tr * 0.4, a0[1] + up * 0.4, a0[2] + rt[2] * tr * 0.4];
    move(M, p0, p1, a0, a1, o.secs ?? 4, o.fov ?? h.fov ?? 55);
  };
  /** every t30 shot: the world's HUD off first */
  const S = (o) => ({ ...o, async setup(M, A, T2, c) { A.clean(true); await o.setup(M, A, T2, c); A.hideClutter(); } });

  T.shots.push(
    // ------------------------------------------------------------- act 1: the world
    S({ name: 't30-zone', hour: 10, dur: 4, async setup(M, A) {
      A.story('mq05_lamp'); A.clear(); A.place(-70, 108, 0);
      move(M, [-266, 182, 318], [-192, 124, 232], [0, -10, 0], [-22, -16, 22], 4.4, 55);
      await M.secs(0.2);
    } }),
    S({ name: 't30-port', hour: 10.5, dur: 3.5, async setup(M, A) {
      A.story('mq09_gull'); A.clear(); A.place(0, -205, Math.PI);
      move(M, [46, 58, -120], [14, 26, -156], [2, 10, -222], [-3, 7, -216], 4, 50);
      await M.secs(0.2);
    } }),
    S({ name: 't30-ceiling', dur: 3.5, async setup(M, A) {
      // under the sea: the lens looks up at the ceiling of water and Driftwood Isle's roots, then tilts down to
      // Lanternroot; from the west, so the root lift's vine runs behind the lens
      A.story('mq08_beacons'); A.clear(); A.place(-74, 110, 0, null, DEEP);
      // (the tilt down comes late and fast: half-way down, the far edge of the Deep shows sky and clouds)
      { const f0 = H.frame; M.cam({ pos: () => lerp3([-150, -150, 150], [-140, -154, 140], glide(k01(f0, 3.8))), at: () => { const k = k01(f0, 3.8), e = k * k * k; return [-80 + 4 * e, -70 - 96 * e, 100 - 4 * e]; }, fov: 62 }); }
      await M.secs(0.1);
    } }),
    S({ name: 't30-falls', dur: 3.5, async setup(M, A) {
      A.story('mq08_beacons');
      await fromStill(M, A, 'golden/glasswater-falls', { push: 0.38, truck: 40, rise: -8, secs: 4 });
    } }),
    // ------------------------------------------------------------- act 2: the play
    S({ name: 't30-sunset', hour: 18.6, dur: 3, async setup(M, A) {
      // the Sandpiper sailing into the sunset, the lens off her other beam so she runs left to right, as in the
      // broadside before her
      A.story('mq05_lamp'); A.give(['bigSail']);
      await sail(M, A, -110, 150, -180, 150, { settle: 1.4 });
      heroCam(M, A, { of: () => boat(A).pos, follow: true, followYaw: true, ofYaw: () => boat(A).yaw, az: [1.2, 0.95], d: 10, h: 1.8, ahead: 4, lookUp: 2.4, secs: 3.6, fov: 52, k: 0.35 });
      await M.secs(0.2);
    }, async after(M, A) { A.stick(null); } }),
    S({ name: 't30-zipline', dur: 3, async setup(M, A) {
      A.story('mq03_lighthouse'); A.clear();
      const yaw = ang(-91, 81.5, -8, 128);
      A.place(-90.6, 79.9, yaw, null, 30); await M.frames(5);
      A.g.traversal.startZipline('zip_palms'); await M.secs(0.9);
      heroCam(M, A, { yaw, follow: true, az: [0.45, 0.32], d: 7, h: 0.3, lookUp: 0.2, secs: 3.4, fov: 55, k: 0.3 });
      await M.secs(0.1);
    } }),
    S({ name: 't30-tide', dur: 3, async setup(M, A) {
      // the planet pulls the sea off the Stepping Sands, high water to bare sand: from over the open sea to the
      // south-west, high, so the Twin Palms cable and the palms stay behind the lens
      A.story('mq04_wreck'); A.clear(); A.place(-112, 88, 0);
      A.tide(0.05); await M.frames(30);
      move(M, [-160, 28, 114], [-156, 23, 106], [-136, 0, 66], [-138, -1, 64], 3.2, 50);
      await M.secs(0.1);
    }, async action(M, A) { await M.secs(0.3); for (let i = 0; i < 150; i++) { A.tide(Math.min(0.5, A._tide + 0.45 / 75)); await M.frames(1); } } }),
    S({ name: 't30-skimmer', dur: 2.4, async setup(M, A) {
      A.story('mq07_below'); A.clear();
      // out over the deeper reef, away from the lagoon's shallows (toward them Skimmer surfaces)
      const yaw = ang(118, 84, 170, 40);
      A.place(118, 84, yaw, -11); await M.frames(10); A.g.traversal.callManta(); await M.frames(20);
      run(A, yaw); await M.secs(0.5);
      heroCam(M, A, { yaw, follow: true, followYaw: true, ky: 0.05, az: [0.75, 0.55], d: 6.5, h: 2.4, lookUp: 0.2, secs: 3, fov: 55, k: 0.3 });
      await M.secs(0.3);
    }, async after(M, A) { A.stick(null); } }),
    S({ name: 't30-sword', dur: 3, async setup(M, A, T2, c) {
      // two shore foes, both coming at the hero, on the far side of the lens: the hero on the left third, face to
      // the lens three-quarter, and the lens side-on enough that the breaking wave runs across the frame through
      // them, not out past the lens's corner
      A.story('mq06_skimmer'); A.tide(0.5); A.level(10);
      const f = await fight(M, A, -124, 78, -134, 70, [['barnacleBruiser', 3.4, 0.5], ['bilgeDeckhand', 4.2, 1.3]]);
      tough(f.foes, 30); face(A, f.yaw);
      heroCam(M, A, { yaw: f.yaw, az: [1.2, 1.05], d: [6, 5.4], h: [1.2, 1.4], ahead: 1.8, lookUp: 0.9, secs: 3.4, fov: 52 });
      await M.secs(0.3); await hits(M, A, 2, 14);
    }, async action(M, A) { await M.secs(0.2); await A.tap('skill', M); await M.secs(1.0); await hits(M, A, 4, 14); } }),
    S({ name: 't30-trident', dur: 3, async setup(M, A) {
      // in the open sand of the Coral Gardens; under water the hero turns to each foe as they strike, and from this
      // side (az -0.9, checked against 0.9 and both rear quarters) the lens has the face, the foes and the lightning
      A.story('mq11_ember'); A.give(['trident', 'breather']);
      const hx = 119, hz = 79, az = -0.9, yaw = ang(hx, hz, 130, 68) + az;
      const f = await fight(M, A, hx, hz, hx + Math.sin(yaw) * 5, hz + Math.cos(yaw) * 5, [['reefEel', 2.8, 0, { y: -10 }], ['tigerfin', 3.8, 1.6, { y: -9.6 }], ['lanternJelly', 3.4, -1.8, { y: -9.4 }]], { y: -10 });
      tough(f.foes, 30); face(A, f.yaw);
      heroCam(M, A, { yaw: f.yaw, az: [az + 0.15, az - 0.1], d: [5, 4.4], h: 0.9, ahead: 1.5, lookUp: 0.7, secs: 3.4, fov: 52 });
      await M.secs(0.3); await hits(M, A, 5, 14);
    }, async action(M, A) { await M.secs(0.2); await A.tap('skill', M); await M.secs(1.2); await hits(M, A, 3, 14); } }),
    S({ name: 't30-night', hour: 22, dur: 3, async setup(M, A) {
      // the ringed planet at night, high over Lighthouse Rock and its lamp, from the water off Gullwing Shoals: a
      // low lens craning up and drifting east, the swell under it (a swimmer here is under the opaque night
      // water and does not read, so the planet is the subject)
      A.story('mq05_lamp'); A.clear(); A.place(-150, -55, 0, A.sea(-150, -55) - 0.9);
      move(M, [-152, 3.2, -44], [-146, 5.5, -48], [-128, 22, -112], [-124, 27, -114], 3.4, 62);
      await M.secs(0.2);
    } }),
    S({ name: 't30-bell', dur: 4, async setup(M, A) {
      // the Sandpiper sealed in her diving bell drops through the sea and out of its ceiling into the Dry Deep, west
      // of Lanternroot: the lens north of her, looking a little east of south, has Lanternroot's glow on the right
      // third and keeps the root lift's long diagonal (x -58 to -10, z 90 to 72) out past the right edge
      A.story('mq10_maelstrom'); A.give(['divingBell']);
      await sail(M, A, -140, 0, -140, 30, { settle: 0.6 }); A.stick(null);
      A.g.traversal.dive(); await M.secs(2.2);
      const b = boat(A).pos, f0 = H.frame, dx = Math.sin(0.17), dz = Math.cos(0.17);
      M.cam({ pos: () => { const e = glide(k01(f0, 4.4)); return [b.x - dx * 12, b.y + 1 + 2 * e, b.z - dz * 12]; },
        at: () => { const e = glide(k01(f0, 4.4)); return [b.x + dx * 6, b.y - 1 - 3 * e, b.z + dz * 6]; }, fov: 60 });
      await M.secs(0.1);
    } }),
    S({ name: 't30-broadside', dur: 3.5, async setup(M, A, T2, c) {
      // the Sandpiper abeam of the Grinning Gull, her guns run out: a broadside across the hero's bow
      A.story('mq09_gull'); A.clear(); A.god(true); A.level(12);
      const G = A.g.setPieces.gull;
      A.place(-64, 110, 0); await M.secs(0.3);
      const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), rx = -fz, rz = fx;
      const bx = G.pos.x + rx * 18, bz = G.pos.z + rz * 18;
      A.sail(bx, bz, G.yaw); run(A, G.yaw);
      A.g.setPieces.volleyT = 0.6;
      await M.secs(0.2);
      heroCam(M, A, { of: () => boat(A).pos, follow: true, followYaw: true, ofYaw: () => boat(A).yaw, az: [1.9, 1.75], d: 12, h: 2.6, ahead: 0, side: -8, lookUp: 2.5, secs: 4, fov: 55, k: 0.35 });
      await M.secs(0.1);
    }, async after(M, A) { A.stick(null); } }),
    // ------------------------------------------------------------- act 3: the spectacle
    S({ name: 't30-storm', dur: 3, async setup(M, A) {
      // the Sandpiper crosses the lens, the front over Stormwatch behind her: rain and the spout round the spire (no bolt:
      // the storm aims its strikes at the hero, and each whites out the frame (post flash) for a few frames,
      // which reads as a flash cut, under a ring on the water; setPieces.strikeT is the countdown to the next)
      A.story('mq09_gull');
      const cam = [-150, 6, -168], spire = [-212, -212];
      const dx = spire[0] - cam[0], dz = spire[1] - cam[2], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, px = uz, pz = -ux;
      const mid = [cam[0] + ux * 30, cam[2] + uz * 30];
      every(() => { A.g.setPieces.strikeT = 99; });
      // (she runs left to right across the lens, the way the Sandpiper runs in every boat shot before this)
      await sail(M, A, mid[0] + px * 14, mid[1] + pz * 14, mid[0] - px * 20, mid[1] - pz * 20, { storm: spire, peak: 0.95, settle: 3 });
      const b = boat(A).pos, f0 = H.frame;
      M.cam({ pos: () => { const e = glide(k01(f0, 3.4)); return [cam[0] + px * 4 * e, cam[1], cam[2] + pz * 4 * e]; }, at: () => [b.x * 0.55 + spire[0] * 0.45, 12, b.z * 0.55 + spire[1] * 0.45], fov: 60 });
      await M.secs(0.2);
    }, async after(M, A) { A.stick(null); } }),
    S({ name: 't30-maelstrom-b', dur: 3, async setup(M, A) {
      A.story('mq10_maelstrom');
      await sail(M, A, 178, -145, 178, -100, { settle: 0.5 });
      await M.secs(1.6);
      heroCam(M, A, { of: () => boat(A).pos, follow: true, followYaw: true, ofYaw: () => boat(A).yaw, ky: 0.05, az: [1.2, 1.0], d: 16, h: [12, 10], ahead: 4, lookUp: -3, side: -6, secs: 3.4, fov: 55, k: 0.3 });
      await M.secs(0.2);
    }, async after(M, A) { A.stick(null); } }),
    S({ name: 't30-warden', dur: 3, async setup(M, A) {
      // the Pearl Warden whole, side-on to the hero, the lens pulled back and low so the palace's columns and
      // glow are behind them, not a bare wall
      A.story('mq12_palace', 1); A.give(['breather', 'trident']); A.level(18);
      const fy = A.ground(165, 165, -100) + 6;
      const f = await fight(M, A, 165, 155, 165, 165, [['pearlWarden', 6, 0, { y: fy }]], { y: fy });
      tough(f.foes, 4);
      await M.secs(1.2); face(A, f.yaw);
      heroCam(M, A, { yaw: f.yaw, az: [1.25, 1.1], d: [10, 9], h: 2.6, ahead: 3.2, lookUp: 0.6, secs: 3.4, fov: 58 });
      await M.secs(0.2);
    }, async action(M, A) { await hits(M, A, 8, 14, 4); } }),
    S({ name: 't30-finale', dur: 3.5, async setup(M, A) {
      // the hero and Old Hunger together at the Throne of Tides. In the fight's first two phases he is in the
      // wall of falling sea or swimming laps round the arena, too high or too close for any lens; in the third
      // he lies beached on the north side, his head low (bosses.ts BEACH (0, floor, -24), the head 3.5 m ahead
      // of it), so the fight is put straight into its third phase (the script's own enter()). He is some 25 m
      // long: the hero stands 23 m off his head, east of the throne, facing him, and the lens is 16 m off the
      // hero's left side and a touch ahead, looking between them (the throne's seat at (0, -3.6) is behind the
      // lens's left shoulder): Old Hunger whole on the left, the hero on the right, face on, and the sword's
      // breaking wave running across the floor into him (the cut takes it mid-swing)
      A.story('mq13_crown', 3); A.level(20); A.clear(); A.god(true); A.give(['driftSword']);
      const hx = 22, hz = -14, head = [0, -20.5], yaw = ang(hx, hz, head[0], head[1]);
      const gy = A.place(hx, hz, yaw, null, DEEP);
      A.g.combat.startFinale(); await M.secs(1);
      const boss = A.g.combat.enemies.find((e) => e.defId === 'oldHunger');
      if (boss && boss.script) { boss.hp = Math.round(boss.maxHp * 0.48); boss.script.enter(boss, 2); }
      await M.secs(4.2); face(A, yaw);
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      let cx = fz + 0.35 * fx, cz = -fx + 0.35 * fz; const l = Math.hypot(cx, cz); cx /= l; cz /= l;
      const mid = [hx * 0.5 + head[0] * 0.5, gy + 5, hz * 0.5 + head[1] * 0.5];
      move(M, [hx + cx * 17, gy + 4.5, hz + cz * 17], [hx + cx * 15.5, gy + 4, hz + cz * 15.5], mid, [mid[0], mid[1] + 0.5, mid[2]], 3.8, 62);
      await M.secs(0.2);
    }, async action(M, A) { await hits(M, A, 1, 12); await A.tap('skill', M); await M.secs(1.1); await hits(M, A, 4, 12); } }),
  );
})();

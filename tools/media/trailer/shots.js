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
})();

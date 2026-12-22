// The shots of the 45 s trailer (cut45.py; storyboard docs/media/trailer/TRAILER-45.md), recorded at 60 fps.
// Runs in the page after shots.js, whose staging helpers it shares (TRAILER.lib). Every name starts `x-`.
// What these keep to: something is moving in every frame, every blow lands in frame, and the hero shows his face.
(() => {
  const T = window.TRAILER, H = window.__media, L = T.lib;
  const { ang, lerp3, glide, k01, val, DEEP, every, move, heroCam, face, run, hits, fight, sail, boat, tough, pin, hold, soft, untouched, hunger, reel, BLOW, this_, over, scene } = L;
  const S = (o) => { const s = L.S(o), set = s.setup; return { ...s, async setup(M, A, T2, c) { T.fps = 60; A._shake = !!o.shake; await set(M, A, T2, c); } }; };
  const TAU = Math.PI * 2;

  /** a lens along keys [k, pos, at], Catmull-Rom, over secs; `lead` seconds of it are gone when recording starts */
  const path = (M, keys, secs, fov, lead = 0) => {
    const f0 = H.frame - lead * 60, cr = (a, b, c, d, t) => a.map((_, i) => 0.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t * t * t));
    const at = (w) => { const k = Math.min(1, (H.frame - f0) / (secs * 60)); let i = 0; while (i < keys.length - 2 && k > keys[i + 1][0]) i++; const t = (k - keys[i][0]) / (keys[i + 1][0] - keys[i][0]), q = (j) => keys[Math.max(0, Math.min(keys.length - 1, j))][w]; return cr(q(i - 1), q(i), q(i + 1), q(i + 2), Math.max(0, Math.min(1, t))); };
    M.cam({ pos: () => at(1), at: () => at(2), fov: typeof fov === 'function' ? fov() : fov });
  };
  /** the game's own hit marks stay out of the lens: swing ribbons are kept, ground telegraphs and numbers are off */
  const melee = (A, id, lvl) => { A.level(lvl); A.give([id]); };
  /** foes run at the hero from their marks, and stop at `stop` metres */
  const charge = (A, foes, speed = 5, stop = 2.2) => { const P = A.g.player; every(() => foes.forEach((e) => {
    if (e.removed || !e.alive) return;
    const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, d = Math.hypot(dx, dz); e.yaw = Math.atan2(dx, dz);
    if (d > stop) { e.pos.x += (dx / d) * speed / 60; e.pos.z += (dz / d) * speed / 60; }
  })); };
  const gull = (A) => A.g.setPieces.gull;
  /** ship space (x port, y up, z bow) to the world */
  const ship = (A, p) => { const V = A.g.player.pos.constructor, o = new V(); A.g.setPieces.gullToWorld(p, o); return o; };

  /** Old Hunger on the floor of the throne, the hero r m from him on bearing b. (T.lib.hunger can pick the copy that clear() has just sent off: the one alive is asked for here.) */
  const beast = async (M, A, r, b) => {
    const hx = r * Math.sin(b), hz = -24 + r * Math.cos(b), yaw = ang(hx, hz, 0, -24), C = A.g.combat;
    A.story('mq13_crown', 3); await over(M, A); A.level(20); A.clear(); A.god(true); A.give(['driftSword']);
    A.place(hx, hz, yaw, null, DEEP); await M.secs(0.3); C.startFinale(); await M.secs(1); await over(M, A);
    const boss = C.enemies.filter((e) => e.defId === 'oldHunger' && e.alive && !e.removed).pop();
    boss.hp = Math.round(boss.maxHp * 0.48); boss.script.enter(boss, 2); await M.secs(4.2);
    every(() => { for (const e of C.enemies) if (e !== boss && !e.removed) C.despawn(e, 1e6); });
    A.place(hx, hz, yaw, null, DEEP); face(A, yaw); untouched(A); soft(A, 0.85);
    T.note(`hunger at ${boss.pos.x.toFixed(0)}, ${boss.pos.y.toFixed(0)}, ${boss.pos.z.toFixed(0)}`);
    return { yaw, boss };
  };
  /** Skimmer under him, out in open water, heading west with Emberpeak behind */
  const manta = async (M, A, pitch) => {
    A.story('mq07_below'); await over(M, A); A.clear(); A.sheathe();
    const yaw = ang(84, 40, 10, 62); let up = 0;
    A.place(84, 40, yaw, -9); await M.frames(10); A.g.traversal.callManta(); await M.frames(20);
    run(A, yaw); every(() => { A.g.cam.pitch = up; }); A.hold('sprint', true);
    return { yaw, up: (v) => { up = v; } };
  };
  /** a blow that moves a great body: from frame f0 its drawn body goes `far` metres along `yaw`, up `lift`, and tips back `tilt` */
  const jolt = (A, e, yaw, o) => {
    const act = A.g.actors, base = act.place, f0 = H.frame;
    act.place = (q, root) => {
      base?.(q, root); if (q !== e) return;
      const t = (H.frame - f0) / 60, k = 1 - Math.pow(1 - Math.min(1, t / (o.secs ?? 0.7)), 3), up = Math.sin(Math.PI * Math.min(1, t / (o.air ?? 0.8)));
      root.position.x += Math.sin(yaw) * o.far * k; root.position.z += Math.cos(yaw) * o.far * k; root.position.y += o.lift * up; root.rotation.x -= o.tilt * k; root.rotation.z += (o.roll ?? 0) * k;
    };
  };
  /** a foe acts his part: `clip(t)` gives [attack id, its wind-up, active and recover seconds, where in it], `mouth(t)` the shape he speaks */
  const acts = (A, e, f0, clip, mouth, face) => {
    const v = A.g.actors.enemies.get(e.id), f = v?.foe; if (!f) { T.note('no body to act with'); return; }
    if (face) f.faces = { ...f.faces, idle: face, ready: face, attack: face };
    const up = f.update.bind(f); f.update = (dt, s) => { const t = (H.frame - f0) / 60, c = clip(t); f.char.face.say(mouth(t)); up(dt, { ...s, hitT: 1e6, aggro: true, atk: c ? { id: c[0], anim: c[0], windup: c[1], active: c[2], recover: c[3] } : null, atkT: c ? c[4] : 0 }); };
  };
  /** the captain on his quarterdeck, held there while she sails */
  const captain = async (M, A) => {
    A.story('mq09_gull', 1); await over(M, A); A.clear(); A.god(true);
    const G = gull(A), h = ship(A, [0, 2.4, 1.2]); A.place(h.x, h.z, G.yaw + Math.PI, h.y, h.y + 1); await M.secs(0.6);
    let e = A.g.combat.enemies.find((q) => q.defId === 'captainScuttle' && !q.removed);
    if (!e) { const q = ship(A, [0, 3.9, -5.4]); e = A.spawn('captainScuttle', q.x, q.z, { y: q.y, from: q.y + 1, aggro: false }); }
    every(() => { const q = ship(A, [0, 3.75, -5.4]); e.pos.x = q.x; e.pos.z = q.z; e.pos.y = q.y; e.yaw = G.yaw + 0.2; e.cds.fill(99); });
    await M.secs(0.5); return e;
  };
  T.shots.push(
    // ------------------------------------------------------------- the storm
    S({ name: 'x-storm', dur: 9.6, shake: true, async setup(M, A) { await scene(M, A, { id: 'intro', scene: 'sail_in', from: 0.25 }); } }),
    // ------------------------------------------------------------- the world
    S({ name: 'x-crane', hour: 9.4, dur: 4.4, async setup(M, A) {
      // the boy at the tiller, close, then up and back until he is a speck on the whole sea
      A.story('mq05_lamp'); await over(M, A); await sail(M, A, 34, 62, -20, -60, { settle: 1.2 });
      const b = boat(A), f0 = H.frame, e = () => { const k = k01(f0, 4.4); return k * k * (3 - 2 * k); };
      M.cam({ pos: () => { const q = e(), s = Math.sin(b.yaw), c = Math.cos(b.yaw), d = -5.2 - 44 * q * q, w = 2.8 + 10 * q; return [b.pos.x + s * d + c * w, b.pos.y + 2.2 + 46 * q * q, b.pos.z + c * d - s * w]; },
        at: () => { const q = e(), s = Math.sin(b.yaw), c = Math.cos(b.yaw), a = 3 + 60 * q; return [b.pos.x + s * a, b.pos.y + 1.6 - 1 * q, b.pos.z + c * a]; }, fov: 58 });
      await M.secs(0.1);
    }, async after(M, A) { A.stick(null); } }),
    S({ name: 'x-helm', hour: 10.4, dur: 3.6, async setup(M, A) {
      // Kit at the tiller: the lens off the open quarter, his face, the wake and the island behind
      A.story('mq05_lamp'); await over(M, A); await sail(M, A, -42, 128, 10, 176, { settle: 1.6 });
      const P = A.g.player;
      heroCam(M, A, { of: () => P.pos, follow: true, followYaw: true, ofYaw: () => boat(A).yaw, az: [-0.95, -0.7], d: [3.9, 3.3], h: [1.5, 1.4], lookUp: [1.15, 1.2], ahead: 0.2, secs: 3.6, fov: 50, k: 0.6 });
      await M.secs(0.2);
    }, async after(M, A) { A.stick(null); } }),
    S({ name: 'x-drain', dur: 3.5, hour: 10, async setup(M, A) {
      A.story('mq04_wreck'); A.clear(); A.place(-60, 100, 0); A.tide(0.2); await M.frames(30);
      path(M, [[0, [-112, 9, 90], [-150, 1, 62]], [0.5, [-122, 6.4, 82], [-158, 1.5, 58]], [1, [-134, 4.6, 74], [-168, 4, 53]]], 3.4, 56, 0.1);
      await M.secs(0.05);
    }, async action(M, A) { for (let i = 0; i < 215; i++) { A.tide(Math.min(0.5, A._tide + 0.3 / 185)); await M.frames(1); } } }),
    // ------------------------------------------------------------- down
    S({ name: 'x-plunge', hour: 11, dur: 3.6, async setup(M, A) {
      A.story('mq08_beacons'); A.clear(); A.place(-150, -2, Math.PI, null, DEEP);
      path(M, [[0, [-108, 24, 26], [-150, -20, -20]], [0.25, [-118, 4, 14], [-150, -70, -20]], [0.55, [-126, -88, 6], [-150, -195, -20]], [1, [-120, -150, 18], [-150, -196, -24]]], 3.6, 64, 0.1);
      await M.secs(0.05);
    } }),
    S({ name: 'x-sky', dur: 5.4, async setup(M, A) {
      await scene(M, A, { id: 'mq07.scene', scene: 'another_sky', from: 4.95, async start() { A.story('mq07_below'); await over(M, A); A.clear(); A.place(-79, 97, 0.3, null, DEEP); await M.secs(1); } });
    } }),
    // ------------------------------------------------------------- the ship
    S({ name: 'x-volley', dur: 4, shake: true, async setup(M, A) {
      // abeam of her: the guns go off toward the lens, and the balls come down round the boat
      A.story('mq09_gull'); A.clear(); A.god(true); A.level(12);
      const G = gull(A), B = () => boat(A);
      A.place(-64, 110, 0); await M.secs(0.3);
      const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), rx = -fz, rz = fx;
      A.sail(G.pos.x + rx * 17, G.pos.z + rz * 17, G.yaw); run(A, G.yaw);
      A.g.setPieces.volleyT = 0.1;
      every(() => { if (A.g.setPieces.volleyT > 1.4) A.g.setPieces.volleyT = 1.4; for (const s of G.shots) {
        const left = s.phase === 'warn' ? s.warn - s.t + s.flight : s.flight - s.t, b = B(), k = [[2.6, -4.6], [-2.8, -4.2], [7.5, -2.6]][s.gun]; // (short of her: a near miss is seen to be one)
        if (left < 1 / 60 && !s.__down) { s.__down = true; b.rollV -= 1.5; b.pitchV += 0.5; for (const q of [0, 1, 2]) A.g.vfx.splash(s.to.x + (q - 1) * 0.7, s.to.y, s.to.z + (q % 2) * 0.7, 3 - q * 0.6); A.g.cam.shake?.(0.5); }
        s.to.set(b.pos.x + b.vel.x * left + fx * k[0] + rx * k[1], s.to.y, b.pos.z + b.vel.z * left + fz * k[0] + rz * k[1]);
      } });
      heroCam(M, A, { of: () => B().pos, follow: true, followYaw: true, ofYaw: () => B().yaw, az: [1.05, 0.72], d: [12, 9.6], h: [1.7, 1.5], side: -3.2, lookUp: 3.1, ahead: 1, secs: 4, fov: 58, k: 0.35 });
      await M.secs(0.3);
    }, async after(M, A) { A.stick(null); } }),
    S({ name: 'x-guns', dur: 2.6, shake: true, async setup(M, A) {
      // down at the waterline under her guns as they go off
      A.story('mq09_gull'); await over(M, A); A.clear(); A.god(true); A.level(12); A.place(-64, 110, 0); await M.secs(0.3);
      const G = gull(A), fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), rx = -fz, rz = fx;
      A.sail(G.pos.x + rx * 26, G.pos.z + rz * 26, G.yaw); run(A, G.yaw); A.g.setPieces.volleyT = 0.1;
      every(() => { if (A.g.setPieces.volleyT > 1.3) A.g.setPieces.volleyT = 1.3; });
      const f0 = H.frame;
      M.cam({ pos: () => { const k = k01(f0, 2.6), q = ship(A, [-11 + 2 * k, 1.5, 9.5 - 3 * k]); return [q.x, Math.max(1.2, q.y), q.z]; }, at: () => { const q = ship(A, [-1, 3.6, 0.5]); return [q.x, q.y, q.z]; }, fov: 62 });
      await M.secs(0.3);
    }, async after(M, A) { A.stick(null); } }),
    // ------------------------------------------------------------- the fights
    S({ name: 'x-whirl', dur: 2.6, tide: 0.5, shake: true, async setup(M, A) {
      // a ring of crabs and a deckhand rush him; one spin sends them all off
      A.story('mq06_skimmer'); A.tide(0.5); melee(A, 'driftSword', 8);
      const f = await fight(M, A, -124, 78, -134, 70, [['sandCrab', 7, 2.6, { level: 3 }], ['sandCrab', 6.4, -2.2, { level: 3 }], ['sandCrab', -5, 4, { level: 3 }], ['bilgeDeckhand', 7, 0.2, { level: 3 }], ['sandCrab', -3, -6, { level: 3 }]]);
      untouched(A); soft(A, 0.6); await M.secs(0.7); charge(A, f.foes, 7, 1.7); face(A, f.yaw);
      heroCam(M, A, { yaw: f.yaw, az: [0.75, 0.4], d: [5.0, 3.9], h: [0.8, 0.7], ahead: 0.4, lookUp: 0.95, secs: 2.6, fov: 56 });
    }, async action(M, A) { await M.frames(30); await A.tap('heavy', M); await M.frames(40); await hits(M, A, 3, 14); } }),
    S({ name: 'x-anchor', hour: 18.2, dur: 2.4, tide: 0.5, shake: true, async setup(M, A) {
      A.story('mq06_skimmer'); A.tide(0.5); melee(A, 'anchor', 12);
      const f = await fight(M, A, -124, 78, -134, 70, [['bilgeDeckhand', 4.6, 1.0, { level: 3 }], ['lostSailor', 4.0, 2.9, { level: 3 }], ['cutthroat', 6.2, 2.0, { level: 3 }]]);
      untouched(A); soft(A, 0.6); pin(A, f.foes, 0.4); await M.secs(0.6); T.pre = null; untouched(A);
      const P = A.g.player, at = [P.pos.x, P.pos.y, P.pos.z];
      heroCam(M, A, { yaw: f.yaw, az: [0.6, 0.5], d: [8.2, 7.4], h: [0.45, 0.5], ahead: 2.6, lookUp: [2.1, 1.3], secs: 2, fov: 54 });
    }, async action(M, A) { await M.frames(8); await A.tap('skill', M); } }),
    S({ name: 'x-bolt', hour: 21, dur: 2.8, tide: 0.5, shake: true, async setup(M, A) {
      // Stormcall at night: the trident up, and the lightning runs down the line
      A.story('mq11_ember'); await over(M, A); A.tide(0.5); melee(A, 'trident', 17);
      const f = await fight(M, A, -124, 78, -134, 70, [['cutthroat', 3.6, 0.2], ['cutthroat', 5.2, -1.8], ['powderMonkey', 5.8, 1.9], ['cutthroat', 7.4, 0.3]]);
      untouched(A); soft(A, 0.7); A.g.actions.fighter.charge = 6; pin(A, f.foes, 0.6); face(A, f.yaw); tough(f.foes, 3);
      heroCam(M, A, { yaw: f.yaw, az: [0.85, 0.65], d: [5.8, 5.0], h: [0.8, 0.8], ahead: 1.8, lookUp: 1.4, secs: 2.8, fov: 56 });
      await M.secs(0.7);
    }, async action(M, A) { await M.frames(12); await A.tap('skill', M); await M.secs(0.8); A.g.actions.fighter.charge = 6; A.g.actions.fighter.skillCd = 0; await A.tap('skill', M); } }),
    S({ name: 'x-ride', dur: 2.6, async setup(M, A) {
      // Skimmer at full tilt over the reef, Kit on her back, from dead ahead
      const m = await manta(M, A); await M.secs(0.3);
      heroCam(M, A, { yaw: m.yaw, follow: true, followYaw: true, ky: 0.05, az: [0.45, 0.2], d: [6.0, 5.0], h: [0.9, 1.1], lookUp: 0.6, secs: 2.6, fov: 64, k: 0.6 });
      await M.secs(0.1);
    }, async after(M, A) { A.hold('sprint', false); A.stick(null); } }),
    // ------------------------------------------------------------- the great ones
    S({ name: 'x-cinder', dur: 2.6, shake: true, async setup(M, A) {
      await scene(M, A, { scene: 'boss_emberTyrant', from: 0.05, async start() { A.story('mq11_ember', 1); await over(M, A); A.god(true); A.g.combat.naturalSpawns = true; A.place(205, 5, 1.57, 219.2); } });
    } }),
    S({ name: 'x-face', dur: 2.6, async setup(M, A) {
      // close on his face, the wall of the sea coming down behind him: he has made up his mind
      const q = await beast(M, A, 26, 0.35); A.g.hero.body.setExpression('idle');
      heroCam(M, A, { yaw: q.yaw, az: [0.42, 0.32], d: [1.75, 1.45], h: [1.2, 1.25], lookUp: [1.42, 1.44], secs: 2.6, fov: 40 });
      const F = A.g.hero, f0 = H.frame + 12, says = [[.64, .86, 'UW'], [1.0, 1.1, 'FV'], [1.1, 1.3, 'EH'], [1.3, 1.45, 'S']]; T.note('face ' + !!F.say);
      if (F.say) { const say = F.say.bind(F); F.say = () => {}; every(() => { const t = (H.frame - f0) / 60; say(says.find((q) => t >= q[0] && t < q[1])?.[2] ?? 'rest'); }); }
      await M.frames(12);
    } }),
    S({ name: 'x-charge', dur: 2.4, shake: true, async setup(M, A) {
      // he runs at it: the lens behind and below him, and its jaws over his head
      const q = await beast(M, A, 34, 0.35); run(A, q.yaw);
      heroCam(M, A, { yaw: q.yaw, follow: true, az: [2.75, 2.6], d: [4.6, 3.8], h: [0.7, 0.5], ahead: 5, lookUp: [3.4, 4.2], secs: 2.4, fov: 66, k: 0.4 });
      await M.secs(0.3);
    }, async after(M, A) { A.stick(null); } }),
    S({ name: 'x-talk', dur: 3.2, hour: 15.5, async setup(M, A) {
      // the captain has the joke of his life: he roars it, and sweeps his sabre at the boat
      const e = await captain(M, A), f0 = H.frame + 24;
      const says = [[.58, .78, 'AA'], [.92, 1.1, 'AA'], [1.1, 1.26, 'EH'], [1.40, 1.6, 'AA'], [1.6, 1.8, 'OH'], [1.8, 2.01, 'IY'], [2.23, 2.36, 'IY'], [2.36, 2.52, 'AA'], [2.76, 2.9, 'AA'], [2.9, 3.05, 'UW']];
      acts(A, e, f0, (t) => (t > 1.25 ? ['sabreFlurry', 0.75, 0.55, 0.9, Math.min(0.62, (t - 1.25) * 0.75)] : null), (t) => says.find((q) => t >= q[0] && t < q[1])?.[2] ?? 'rest', 'shout');
      M.cam({ pos: () => { const k = glide(k01(f0, 3.2)), q = ship(A, [0.95 - 0.35 * k, 5.2, -3.25 - 0.4 * k]); return [q.x, q.y, q.z]; }, at: () => { const q = ship(A, [0.02, 5.52, -5.4]); return [q.x, q.y, q.z]; }, fov: 48 });
      await M.frames(24);
    } }),
    S({ name: 'x-fire', dur: 1.8, hour: 15.5, shake: true, async setup(M, A) {
      // the word itself, close
      const e = await captain(M, A), f0 = H.frame + 24;
      acts(A, e, f0, () => null, (t) => (t > 0.38 && t < 0.62 ? 'AA' : t >= 0.62 && t < 0.95 ? 'EH' : 'rest'), 'shout');
      M.cam({ pos: () => { const k = glide(k01(f0, 1.4)), q = ship(A, [0.55 - 0.1 * k, 5.15, -3.45 - 0.35 * k]); return [q.x, q.y, q.z]; }, at: () => { const q = ship(A, [0.02, 5.5, -5.4]); return [q.x, q.y, q.z]; }, fov: 50 });
      await M.frames(24);
    } }),
    S({ name: 'x-boat', dur: 2.4, hour: 10, async setup(M, A) {
      // what he is laughing at: one boy, one very small boat, and the Gull over him
      A.story('mq09_gull'); await over(M, A); A.clear(); A.god(true); A.place(-64, 110, 0); await M.secs(0.3);
      const G = gull(A), rx = -Math.cos(G.yaw), rz = Math.sin(G.yaw), B = () => boat(A).pos;
      A.sail(G.pos.x + rx * 15, G.pos.z + rz * 15, G.yaw); run(A, G.yaw); A.g.setPieces.volleyT = 9; every(() => { A.g.setPieces.volleyT = 9; });
      heroCam(M, A, { of: B, follow: true, followYaw: true, ofYaw: () => boat(A).yaw, az: [0.95, 0.75], d: [9, 7.6], h: [1.2, 1.1], side: -2.2, lookUp: [4.6, 4.2], ahead: 0.6, secs: 2.4, fov: 62, k: 0.4 });
      await M.secs(0.4);
    }, async after(M, A) { A.stick(null); } }),
    S({ name: 'x-leap2', dur: 3, async setup(M, A) {
      // out of the top of the sea, seen from her side and a little over her: the boy is on her back
      const m = await manta(M, A), P = A.g.player, dx = Math.sin(m.yaw), dz = Math.cos(m.yaw), rx = -dz, rz = dx; await M.secs(0.5);
      let q = null, y = 1; const f0 = H.frame;
      M.cam({ pos: () => { const k = k01(f0, 3), a = 1.15 - 0.3 * k, D = 8.6 - 1.2 * k, t = [P.pos.x + (dx * Math.cos(a) + rx * Math.sin(a)) * D, P.pos.z + (dz * Math.cos(a) + rz * Math.sin(a)) * D]; q = q ? [q[0] + (t[0] - q[0]) * 0.6, q[1] + (t[1] - q[1]) * 0.6] : t; y += (Math.max(1, P.pos.y + 2) - y) * 0.12; return [q[0], Math.max(y, A.sea(q[0], q[1]) + 0.8), q[1]]; },
        at: () => [P.pos.x, Math.max(0.4, P.pos.y + 0.5), P.pos.z], fov: 60 });
      await M.secs(0.2); this_.m = m;
    }, async action(M) { await M.frames(6); this_.m.up(0.6); }, async after(M, A) { A.hold('sprint', false); A.stick(null); } }),
    S({ name: 'x-rush', dur: 2.4, shake: true, async setup(M, A) {
      // three of them at a run, and one swing of the great sword through all three
      A.story('mq11_ember', 1); await over(M, A); melee(A, 'driftSword', 20); // (up in the caldera)
      const f = await fight(M, A, 207, 11, 216, 2, [['cutthroat', 6.4, 0, { level: 2 }], ['bilgeDeckhand', 6.8, 1.0, { level: 2 }], ['cutthroat', 6.8, 2.2, { level: 2 }]], { from: 260 });
      untouched(A); hold(A); soft(A, 0.5); face(A, f.yaw); every(() => f.foes.forEach((e) => e.cds.fill(99))); await M.secs(0.5); charge(A, f.foes, 6.5, 2.0);
      heroCam(M, A, { yaw: f.yaw, az: [1.15, 0.95], d: [5.2, 4.5], h: [0.7, 0.75], ahead: 1.5, lookUp: 1.1, secs: 2.4, fov: 56 });
      await M.frames(6);
    }, async action(M, A) { await M.frames(26); await A.tap('heavy', M); await M.frames(40); await hits(M, A, 2, 14); } }),
    S({ name: 'x-mfight2', dur: 2.4, shake: true, async setup(M, A) {
      // the Dread Admiral takes it on the chest and goes back across his own keep
      A.story('mq10_maelstrom', 1); await over(M, A); melee(A, 'driftSword', 16);
      const f = await fight(M, A, 140, -152, 140, -145, [['admiralMaw', 2.3, 0, { y: -120 }]], { y: -120 }), e = f.foes[0];
      tough(f.foes, 8); untouched(A); hold(A); face(A, f.yaw); soft(A, 0.5); every(() => e.cds.fill(99)); pin(A, f.foes, 0); await M.secs(1); await over(M, A); await M.secs(0.6);
      heroCam(M, A, { yaw: f.yaw, az: [1.05, 0.85], d: [5.0, 4.6], h: [0.8, 0.8], ahead: 2.2, lookUp: 1.3, secs: 2.4, fov: 58 }); this_.f = f;
    }, async action(M, A) { await hits(M, A, 2, 12); await A.tap('attack', M); await M.frames(11); const e = this_.f.foes[0], v = A.g.actors.enemies.get(e.id), F = v.foe; if (F) { const up = F.update.bind(F), f0 = H.frame; F.update = (dt, s) => up(dt, { ...s, atk: null, stagger: H.frame - f0 < 40 }); } jolt(A, e, this_.f.yaw, { far: 2.8, lift: 0.7, tilt: 0.45, secs: 0.6, air: 0.45 }); { const V = A.g.player.pos.constructor, y = this_.f.yaw, at = new V(e.pos.x - Math.sin(y) * 0.45, e.pos.y + 1.25, e.pos.z - Math.cos(y) * 0.45), dir = new V(Math.sin(y), 0.4, Math.cos(y)); A.g.vfx.hit(at, dir, 0xbfefff, true); A.g.vfx.burst(at, { type: 1, n: 18, color: 0xbfefff, color2: 0xffffff, speed: [3, 9], dir, spread: 1.3, up: 2, life: [0.3, 0.6], size: [0.1, 0.24], sizeEnd: 0, gravity: 10 }); }; await M.frames(60); } }),
    S({ name: 'x-blow3', dur: 2.8, shake: true, async setup(M, A) {
      // the last one: a cut, a cut, and the breaking wave takes Old Hunger under the jaw and lifts him off the floor
      const q = await beast(M, A, 8.5, 0.9); hold(A); A.g.actions.fighter.skillCd = 0; tough([q.boss], 1); q.boss.hp = Math.round(q.boss.maxHp * 0.48); this_.q = q; every(() => q.boss.cds.fill(99));
      heroCam(M, A, { yaw: q.yaw, az: [2.15, 2.0], d: [4.1, 4.6], h: [0.55, 0.45], ahead: [2.6, 3.4], lookUp: [2.0, 2.7], secs: 2.8, fov: 68 });
      await M.secs(0.3);
    }, async action(M, A) { const q = this_.q; await M.frames(4); await A.tap('skill', M); await M.frames(13); reel(M, A, q); jolt(A, q.boss, q.yaw, { far: 8, lift: 5.2, tilt: 0.36, roll: 0.42, secs: 1.1, air: 1.5 }); A.g.cam.shake?.(1); await M.frames(90); } }),
    S({ name: 'x-mael2', dur: 3.4, shake: true, async setup(M, A) {
      // the whole of the Maelstrom, and one small boat going round it
      A.story('mq10_maelstrom'); await sail(M, A, 178, -145, 178, -100, { settle: 0.3 }); const f0 = H.frame, b = boat(A).pos;
      const V = () => { const ox = b.x - 140, oz = b.z + 145, l = Math.hypot(ox, oz), w = boat(A).yaw; return [ox / l, oz / l, Math.sin(w), Math.cos(w)]; };
      M.cam({ pos: () => { const k = glide(k01(f0, 3.4)), v = V(), o = 8 - 1.5 * k, t = 11 - 2 * k; return [b.x + v[0] * o - v[2] * t, b.y + 6.5 - 1.2 * k, b.z + v[1] * o - v[3] * t]; }, at: () => { const v = V(); return [b.x - v[0] * 4 + v[2] * 3, b.y - 0.6, b.z - v[1] * 4 + v[3] * 3]; }, fov: 66 });
      await M.secs(0.1);
    }, async after(M, A) { A.stick(null); } }),
    S({ name: 'x-marin', dur: 2, async setup(M, A) {
      // Marin on the Throne of Tides, both arms up under the crown: close, on her face
      await scene(M, A, { id: 'mq13.scene', scene: 'the_crown', from: 0.75, async start() { A.story('mq13_crown'); A.g.quests.setFlag('lanterns_lit'); A.clear(); A.place(0.5, 6, 3.14, null, DEEP); await M.secs(1); } });
      const F = A.g.throne.marin, V = A.g.player.pos.constructor, r = F.root; r.updateWorldMatrix(true, true);
      const head = new V(); let bone = null; r.traverse((o) => { if (!bone && o.isBone && /^head$/i.test(o.name)) bone = o; }); if (bone) bone.getWorldPosition(head); else head.copy(r.position).setY(r.position.y + 1.3);
      const f = new V(0, 0, 1).transformDirection(r.matrixWorld), f0 = H.frame; T.note(`marin ${head.x.toFixed(1)}, ${head.y.toFixed(1)}, ${head.z.toFixed(1)} bone ${!!bone}`);
      const says = [[.13, .3, 'OH'], [.36, .56, 'OH'], [.56, .66, 'MBP'], [.82, 1.0, 'IY'], [1.0, 1.08, 'S']]; every(() => { const t = (H.frame - f0 - 2) / 60; F.mouth = says.find((q) => t >= q[0] && t < q[1])?.[2] ?? 'rest'; });
      M.cam({ pos: () => { const k = glide(k01(f0, 2)), d = 2.5 - 0.35 * k; return [head.x + f.x * d + f.z * 0.55, head.y - 0.12, head.z + f.z * d - f.x * 0.55]; }, at: () => [head.x, head.y + 0.1, head.z], fov: 42 });
      await M.frames(2);
    } }),
  );
})();

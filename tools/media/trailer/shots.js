// The trailer's shots, as data, recorded in landscape. Runs in the page after
// runner.js, the adapter and trailer/capture.js. Each shot is staged in setup
// (not recorded), then action runs while `dur` seconds are recorded. Only the
// canvas is recorded, so the HUD is never in a frame. The story is stepped by
// script, foes are spawned, the hero is kept alive, lenses are held.
//
// A shot: { name, hour, weather, seed, dur, setup(M, A, T, c), action(M, A, T, c), after(M, A, T, c) }.
// The edit is `trailer-30` in cuts.json, the storyboard
// docs/media/trailer/TRAILER-30.md. Every name starts `t30-`. What the shots
// keep to:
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
    run(A, yaw);
    await M.secs(o.settle ?? 1);
    return yaw;
  };
  const boat = (A) => A.g.systems.boat;
  /** staged foes last the shot: hit, flinching and fighting back, but never dead before the cut */
  const tough = (foes, k = 8) => { for (const e of foes) { e.maxHp *= k; e.hp = e.maxHp; } };
  /** staged swimmers keep their places (a foe's own swimming takes it round behind the hero), swaying, face to him */
  const pin = (A, foes, sway = 1, drop = 0) => {
    const at = foes.map((e) => [e.pos.x, e.pos.y, e.pos.z]), P = A.g.player, f0 = H.frame;
    every(() => foes.forEach((e, i) => {
      const t = (H.frame - f0) / 60, q = at[i];
      e.pos.x += (q[0] + sway * 0.25 * Math.sin(t * 2.1 + i * 2) - e.pos.x) * 0.5;
      if (!e.swimmer && !e.flyer) q[1] = (A.ground(e.pos.x, e.pos.z, e.pos.y + 1.5) ?? q[1]);
      if (!e.swimmer && !e.flyer) { // the drawn body only: the sim puts a walker back on its ground every step
        const v = A.g.actors.enemies.get(e.id); e.pos.y = q[1]; e.vel.y = 0;
        if (v) { v.__y0 ??= v.yOff; v.yOff = v.__y0 - drop / e.scale; }
      }
      else e.pos.y += (q[1] + (e.swimmer ? 1 : 0) * sway * 0.2 * Math.sin(t * 2.9 + i) - e.pos.y) * 0.5;
      e.pos.z += (q[2] + sway * 0.25 * Math.cos(t * 1.9 + i * 2) - e.pos.z) * 0.5;
      e.yaw = Math.atan2(P.pos.x - e.pos.x, P.pos.z - e.pos.z);
    }));
  };
  /** the hero held near where he stands: a lunge each swing would walk him into the foe */
  const hold = (A) => { const P = A.g.player, q = [P.pos.x, P.pos.y, P.pos.z]; every(() => { P.pos.x += (q[0] - P.pos.x) * 0.2; P.pos.y += (q[1] - P.pos.y) * 0.2; P.pos.z += (q[2] - P.pos.z) * 0.2; }); };
  /**
   * The blow lands as the blade comes round. The game strikes on the first frame of a swing's active part, and holds
   * there (hit stop), so the flash and the flinch fall while the blade is still behind the hero's back: here the
   * strike waits until `u` of the way through. The swing's ribbon is off too: seen from in front it is a glassy
   * plate over his face.
   */
  const late = (A, u = 0.6) => {
    const act = A.g.actions, st = act.strike.bind(act);
    act.strike = (m) => { if (act.t >= m.windup + m.active * u) st(m); };
    Object.defineProperty(A.g.hero.trail.mesh, 'visible', { get: () => false, set() {} });
  };
  /** a foe struck flushes, not whites out: the game's flash fills a big body with plain white for some frames */
  const soft = (A, k = 0.5) => every(() => {
    A.g.hero.body.rig.flash = () => {}; // nor does the hero: his is the sign of a blow taken
    for (const v of A.g.actors.enemies.values()) {
      const rig = v.creature?.rig ?? v.human?.rig;
      if (!rig || rig.__soft) continue;
      rig.__soft = true; const f = rig.flash.bind(rig); rig.flash = (x = 1) => f(Math.min(1, x) * k);
    }
  });
  /** nobody's blow lands on the hero: a staged exchange shows the hits it was staged for */
  const untouched = (A) => { const P = A.g.player; every(() => { P.iframes = 0.2; }); };
  /**
   * Old Hunger beached at the Throne of Tides, the hero `r` m from the middle of him on bearing `b`, facing him.
   * In the fight's first two phases he is in the wall of falling sea or swimming laps, too high or too close for
   * any lens; in the third he lies on the floor at (0, -24), so the fight is put straight into it (the script's
   * own enter()). He turns to the hero, and his mouth reaches about 14 m toward him. His bone hounds are sent
   * off: they only stood about in the frame.
   */
  const hunger = async (M, A, r, b) => {
    const hx = r * Math.sin(b), hz = -24 + r * Math.cos(b), yaw = ang(hx, hz, 0, -24);
    A.story('mq13_crown', 3); A.level(20); A.clear(); A.god(true); A.give(['driftSword']);
    A.place(hx, hz, yaw, null, DEEP);
    A.g.combat.startFinale(); await M.secs(1);
    const boss = A.g.combat.enemies.find((e) => e.defId === 'oldHunger');
    boss.hp = Math.round(boss.maxHp * 0.48); boss.script.enter(boss, 2);
    await M.secs(4.2);
    every(() => { for (const e of A.g.combat.enemies) if (e !== boss && !e.removed) A.g.combat.despawn(e, 1e6); });
    A.place(hx, hz, yaw, null, DEEP); face(A, yaw); untouched(A); soft(A, 0.85);
    return { yaw, boss };
  };
  /**
   * Old Hunger takes the wave on the jaw as it reaches him, and reels. The game books the hit only when the wave has
   * gone on to the hit circle inside his mouth, a quarter second after it is gone from sight: here the burst, the
   * flush and the recoil come at the touch, and the late flush is dropped. His near lure swings over his face with
   * the next bite, so his lures are drawn small.
   */
  const BLOW = 17, this_ = { q: null };
  const reel = (M, A, q) => {
    const g = A.g, v = g.actors.enemies.get(q.boss.id), P = g.player.pos, dx = Math.sin(q.yaw), dz = Math.cos(q.yaw);
    const rig = v.creature.rig, V = P.constructor, at = new V(P.x + dx * 3.4, P.y + 1.7, P.z + dz * 3.4), dir = new V(dx, 0.5, dz);
    const flush = rig.flash; rig.flash = () => {};
    g.vfx.hit(at, dir, 0xbfefff, true);
    g.vfx.p(4, at.x, at.y, at.z, 0, 0, 0, 0.3, 0xffffff, 6, 1.5); g.vfx.p(2, at.x, at.y, at.z, 0, 0, 0, 0.45, 0xbfefff, 0.6, 5);
    g.vfx.burst(at, { type: 1, n: 26, color: 0xbfefff, color2: 0xffffff, speed: [4, 13], dir, spread: 1.5, up: 4, life: [0.35, 0.8], size: [0.16, 0.36], sizeEnd: 0, gravity: 12 });
    g.vfx.splash(at.x, at.y - 1.2, at.z, 1.6); q.gape = 0.04;
    const f0 = H.frame;
    every(() => { const t = (H.frame - f0) / 60, k = Math.min(1, t / 0.12) * Math.exp(-Math.max(0, t - 0.2) * 1.2); q.back = k; if (t < 0.1) flush.call(rig, 1); });
  };
  /** every shot: the world's HUD off first, and no cable across the frame but the one being ridden */
  const S = (o) => ({ ...o, async setup(M, A, T2, c) { A.clean(true); if (!o.cables) A.noCables(); await o.setup(M, A, T2, c); A.hideClutter(); } });

  T.shots.push(
    // ------------------------------------------------------------- act 1: the world
    S({ name: 't30-camp', hour: 20.3, dur: 3, async setup(M, A) {
      // Castaway Camp at night: the hero and his friend at the fire, Emberpeak's lava seam and the moon behind
      A.story('mq03_lighthouse'); A.clear(); A.sheathe();
      const yaw = ang(-68, 107, -70, 105);
      A.place(-68, 107, yaw); await M.secs(0.6);
      A.g.quests.use('campfire_camp'); await M.secs(1.2);
      heroCam(M, A, { yaw, az: [-1.25, -0.95], d: [7.4, 6.4], h: [1.5, 1.3], ahead: 1.4, lookUp: 1.25, secs: 3.2, fov: 52 });
      await M.secs(0.2);
    } }),
    S({ name: 't30-lantern', dur: 3, async setup(M, A) {
      // Lanternroot: the hero walks out of the lantern village toward the lens, the lens tilting up to the sea that
      // is its sky
      A.story('mq08_beacons'); A.clear(); A.sheathe();
      const yaw = ang(-79, 97, -73, 114);
      A.place(-79, 97, yaw, null, DEEP); run(A, yaw, { x: 0, y: 0.55 });
      heroCam(M, A, { yaw, follow: true, az: [0.5, 0.36], d: [5.2, 5.4], h: [0.9, 0.7], side: 0.9, lookUp: [1.7, 3], secs: 3, fov: 62, k: 0.3 });
      await M.secs(0.5);
    }, async after(M, A) { A.stick(null); } }),
    // ------------------------------------------------------------- act 2: the play
    S({ name: 't30-vent', dur: 2.4, async setup(M, A) {
      // thrown up Emberpeak by a vent of hot air, arms out: he climbs through the frame from its foot to its top, the
      // lens rising slower than he does off his front quarter, Halo Atoll and Mossback below
      A.story('mq11_ember'); A.clear(); A.sheathe(); A.pose('updraft', 'fall', 'smile');
      A.place(156.5, 21, -1.57, null, 30); face(A, Math.atan2(2.5, -5.5) + 0.5); await M.secs(1.5);
      // only the far side of each column of air is drawn: the near one is a brown wash over his face
      const fx = Object.values(A.g).find((v) => v && v.manta && v.dome && v.group);
      for (const m of fx.group.children) if (m.renderOrder === 12 && m.material.uniforms?.uCols) m.material.side = 1;
      const P = A.g.player, f0 = H.frame; let y = P.pos.y;
      const up = () => 1.5 - 2.3 * Math.min(1.2, (H.frame - f0 - 6) / 90);
      M.cam({ pos: () => { y += (P.pos.y - y) * 0.3; return [156.5 + 1.9, y + 1.2 + up(), 21 - 4.3]; }, at: () => [156.5 - 0.9, y + 0.8 + up(), 21 - 0.4], fov: 60 });
      await M.frames(6);
    } }),
    S({ name: 't30-zipline', cables: true, dur: 4, async setup(M, A) {
      // the Twin Palms zipline, from beside the cable: he leaves the lookout, comes at the lens and sweeps past it
      A.story('mq03_lighthouse'); A.clear();
      const a = [-91, 81.5], b = [-8, 128], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
      A.place(-90.6, 79.9, ang(...a, ...b), null, 30); await M.frames(5);
      A.g.traversal.startZipline('zip_palms'); await M.secs(1);
      const P = A.g.player, s = 26, off = -4.5, pos = [a[0] + ux * s + uz * off, 21.7 - 15.9 * (s / l) - 1.2, a[1] + uz * s - ux * off];
      let at = null;
      M.cam({ pos: () => pos, at: () => { const q = [P.pos.x + ux * 0.8, P.pos.y + 1.1, P.pos.z + uz * 0.8]; at = at ? lerp3(at, q, 0.35) : q; return at; }, fov: 54 });
      await M.secs(0.1);
    } }),
    S({ name: 't30-tide', dur: 2.6, async setup(M, A) {
      // the planet pulls the sea off the Stepping Sands: from deep water to a bare road to the wreck of the
      // Marigold, Stiltwick behind her, the planet coming up
      A.story('mq04_wreck'); A.clear(); A.place(-60, 100, 0);
      A.tide(0.14); await M.frames(30);
      move(M, [-115, 13, 86], [-127, 10.5, 78], [-158, 1.5, 57], [-162, 1.5, 54.5], 2.6, 52);
      await M.secs(0.1);
    }, async action(M, A) { for (let i = 0; i < 150; i++) { A.tide(Math.min(0.5, A._tide + 0.45 / 100)); await M.frames(1); } } }),
    S({ name: 't30-skimmer', dur: 2, async setup(M, A) {
      A.story('mq07_below'); A.clear(); A.sheathe();
      // out over the deeper reef, away from the lagoon's shallows (toward them Skimmer surfaces)
      const yaw = ang(118, 84, 170, 40);
      A.place(118, 84, yaw, -11); await M.frames(10); A.g.traversal.callManta(); await M.frames(20);
      run(A, yaw); await M.secs(0.5);
      heroCam(M, A, { yaw, follow: true, followYaw: true, ky: 0.05, az: [0.27, 0.215], d: [8.8, 8], h: 2.4, lookUp: 0.3, secs: 2.6, fov: 55, k: 0.3 });
      await M.secs(0.3);
    }, async after(M, A) { A.stick(null); } }),
    S({ name: 't30-sword', dur: 2.4, async setup(M, A) {
      // one on one with a barnacle bruiser, the lens off the hero's front quarter: his face, the blade and the
      // crab's recoil all in one frame
      A.story('mq06_skimmer'); A.tide(0.5); A.level(10);
      const f = await fight(M, A, -124, 78, -134, 70, [['barnacleBruiser', 2.75, 0]]);
      tough(f.foes, 30); face(A, f.yaw); untouched(A); hold(A); pin(A, f.foes, 0.25, 0.3); late(A); soft(A, 0.7);
      heroCam(M, A, { yaw: f.yaw, az: [1.0, 0.8], d: [5.2, 4.6], h: 1.1, ahead: 1.3, lookUp: 0.75, secs: 3, fov: 54 });
      await M.secs(0.3); await hits(M, A, 1, 14);
    }, async action(M, A) { await hits(M, A, 8, 14); } }),
    S({ name: 't30-broadside', dur: 3.6, async setup(M, A) {
      // the Grinning Gull abeam of the Sandpiper: her guns fire over the sloop and the balls come down round her,
      // all in frame (the game aims them on a spread that can fall anywhere near the boat)
      A.story('mq09_gull'); A.clear(); A.god(true); A.level(12);
      const G = A.g.setPieces.gull, B = () => boat(A);
      A.place(-64, 110, 0); await M.secs(0.3);
      const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), rx = -fz, rz = fx;
      A.sail(G.pos.x + rx * 18, G.pos.z + rz * 18, G.yaw); run(A, G.yaw);
      A.g.setPieces.volleyT = 0.3;
      every(() => { for (const s of G.shots) {
        const left = s.phase === 'warn' ? s.warn - s.t + s.flight : s.flight - s.t, b = B(), k = [[3.5, 4.5], [-3, 4], [7, 3.5]][s.gun];
        s.to.set(b.pos.x + b.vel.x * left + fx * k[0] + rx * k[1], s.to.y, b.pos.z + b.vel.z * left + fz * k[0] + rz * k[1]);
      } });
      await M.secs(0.2);
      heroCam(M, A, { of: () => B().pos, follow: true, followYaw: true, ofYaw: () => B().yaw, az: [1.3, 1.1], d: [14, 12.5], h: 3, side: -4, lookUp: 2.8, secs: 4, fov: 56, k: 0.35 });
      await M.secs(0.1);
    }, async after(M, A) { A.stick(null); } }),
    S({ name: 't30-trident', dur: 2.4, async setup(M, A) {
      // under water in the Coral Gardens: the eel takes the thrust, and the chain runs on from it to the jelly
      // behind, both on the side the hero faces
      A.story('mq11_ember'); A.give(['trident', 'breather']);
      const hx = 119, hz = 79, yaw = ang(hx, hz, 130, 68) - 0.9;
      const f = await fight(M, A, hx, hz, hx + Math.sin(yaw) * 5, hz + Math.cos(yaw) * 5, [['reefEel', 2.5, 0, { y: -9.2 }], ['lanternJelly', 4.6, -1.8, { y: -8.7 }]], { y: -10 });
      tough(f.foes, 30); face(A, f.yaw); untouched(A); pin(A, f.foes); late(A); soft(A, 0.7);
      hold(A);
      heroCam(M, A, { yaw: f.yaw, az: [-0.64, -0.52], d: [7.2, 6.5], h: 0.9, ahead: 2.8, lookUp: 0.8, secs: 3, fov: 54 });
      await M.secs(0.3); await hits(M, A, 5, 14);
    }, async action(M, A) { await M.secs(0.2); await A.tap('skill', M); await M.secs(0.9); await hits(M, A, 3, 14); } }),
    // ------------------------------------------------------------- act 3: the spectacle
    S({ name: 't30-finale', dur: 2.6, async setup(M, A) {
      // the charge: the hero runs at Old Hunger across the throne floor, the lens running with him, the eyes, the
      // teeth and the opening mouth coming in from the left
      const q = await hunger(M, A, 27, 0.9);
      run(A, q.yaw);
      heroCam(M, A, { yaw: q.yaw, follow: true, az: [-1.15, -1.05], d: [9, 8], h: [1.5, 1.1], ahead: 3.4, lookUp: [2.6, 2.4], secs: 2.8, fov: 60, k: 0.3 });
      await M.secs(0.3);
    }, async after(M, A) { A.stick(null); } }),
    S({ name: 't30-hunger', dur: 2.4, async setup(M, A) {
      // the blow: the breaking wave thrown point-blank into his jaw, all of his head in the frame
      // (a plain swing never reaches him: his hit circle sits well inside his mouth)
      const q = await hunger(M, A, 16.4, 0.9); hold(A); late(A, 0); this_.q = q;
      // his mouth stays a little open until the blow knocks it shut and him back: the game's own bite opens and
      // closes in one frame, and his body is placed afresh each step, so both are put on his bones
      const c = A.g.actors.enemies.get(q.boss.id).creature, { jaw, body } = c.rig.bones, root = A.g.actors.enemies.get(q.boss.id).root, upd = c.update.bind(c); let j = 0.26;
      c.rig.bones.lure.scale.setScalar(0.45); q.gape = 0.26; q.back = 0;
      c.update = (dt, st) => { upd(dt, st); j += (q.gape - j) * 0.3; jaw.rotation.x = j; body.position.z -= 3 * q.back / root.scale.z; body.rotation.x -= 0.1 * q.back; };
      heroCam(M, A, { yaw: q.yaw, az: [-1.25, -1.12], d: [13, 11], h: 1.6, ahead: 6.5, lookUp: [3.6, 3.4], secs: 2.6, fov: 62 });
      await M.secs(0.3); await hits(M, A, 1, 10);
    }, async action(M, A) { await M.frames(10); await A.tap('skill', M); await M.frames(BLOW); reel(M, A, this_.q); await M.secs(1.2); } }),
    S({ name: 't30-zone', hour: 10, dur: 4, async setup(M, A) {
      A.story('mq05_lamp'); A.clear(); A.place(-70, 108, 0);
      move(M, [-266, 182, 318], [-192, 124, 232], [0, 34, 0], [-22, 42, 22], 4.4, 64);
      await M.secs(0.2);
    } }),
    S({ name: 't30-port', hour: 10.5, dur: 3.5, async setup(M, A) {
      A.story('mq09_gull'); A.clear(); A.place(0, -205, Math.PI);
      move(M, [46, 58, -120], [14, 26, -156], [2, 10, -222], [-3, 7, -216], 4, 50);
      await M.secs(0.2);
    } }),
    // ------------------------------------------------------------- act 2: the play
    S({ name: 't30-bell', dur: 5.6, async setup(M, A) {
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
    // ------------------------------------------------------------- act 3: the spectacle
    S({ name: 't30-maelstrom', dur: 2.4, async setup(M, A) {
      // the Sandpiper on the rim of the Maelstrom, the funnel open beside her and the Gull and the port far off; she
      // is still above the sea's level here (lower down, the water's tint turns her the colour of the wall)
      A.story('mq10_maelstrom'); await sail(M, A, 186, -165, 186, -125, { settle: 0.4 }); await M.secs(0.4);
      heroCam(M, A, { of: () => boat(A).pos, follow: true, followYaw: true, ofYaw: () => boat(A).yaw, ky: 0.05, az: [-1.4, -0.8], d: [16, 14], h: [10.5, 8.5], ahead: 3, side: 8, lookUp: -2, secs: 3.4, fov: 60, k: 0.3 });
      await M.secs(0.2);
    }, async after(M, A) { A.stick(null); } }),
    S({ name: 't30-warden', dur: 3, async setup(M, A) {
      // the Pearl Warden whole, side-on to the hero, the lens pulled back and low so the palace's columns and
      // glow are behind them, not a bare wall
      A.story('mq12_palace', 1); A.give(['breather', 'trident']); A.level(18);
      const fy = A.ground(165, 165, -100) + 6;
      const f = await fight(M, A, 165, 155, 165, 165, [['pearlWarden', 4.3, 0, { y: fy }]], { y: fy });
      tough(f.foes, 30); untouched(A); hold(A); pin(A, f.foes, 0.4); late(A); soft(A, 0.45);
      await M.secs(1.2); face(A, f.yaw);
      heroCam(M, A, { yaw: f.yaw, az: [1.25, 1.1], d: [9.4, 8.6], h: 2.5, ahead: 3, lookUp: [-0.2, -0.4], secs: 3.4, fov: 61 });
      await M.secs(0.2);
    }, async action(M, A) { await hits(M, A, 8, 14, 4); } }),
  );
})();

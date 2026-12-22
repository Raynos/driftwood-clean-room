// The trailer's shots, as data, recorded in landscape. Runs in the page after
// runner.js, the adapter and trailer/capture.js. Each shot is staged in setup
// (not recorded), then action runs while `dur` seconds are recorded. Only the
// canvas is recorded, so the HUD is never in a frame. The story is stepped by
// script, foes are spawned, the hero is kept alive, lenses are held.
//
// A shot: { name, hour, weather, seed, dur, setup(M, A, T, c), action(M, A, T, c), after(M, A, T, c) }.
// The edit is `trailer-30` in cuts.json, the storyboard
// docs/media/trailer/TRAILER-V3.md. Every name starts `v3-`. What the shots
// keep to:
//   - the hero, when the subject, is seen from the front or three-quarter
//     (heroCam's `az` is the lens's bearing from the hero's own facing: 0 is
//     dead ahead of them); running, riding and sailing shots lead or flank;
//   - a scene of the game's own keeps its own lens (scene(), below);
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
    const act = A.g.actions.fighter, st = act.strike.bind(act);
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

  /**
   * A cutscene of the game's own (src/game/shots), played to `from` seconds; the shot records from there with the
   * scene's own lens. `start` sets the stage; `scene` is the director's name for it, `id` the one __dw.scene takes
   * (none: it starts by itself, as a boss's entrance does when its lair is entered).
   */
  /** a story skip can start a scene of its own: let it be over before the next one is set up */
  const over = async (M, A) => { await M.secs(0.5); while (A.g.director.scene) { A.g.director.stop(); await M.secs(0.5); } };
  const scene = async (M, A, { id = null, scene: name, from, start }) => {
    const D = A.g.director;
    // (stepping the story starts the scenes it passes, and one still running moves the hero and the lens away)
    if (id) { A._scenes = false; A._cues = false; }
    if (start) await start();
    A._scenes = true; A._cues = true;
    const P = A.g.player.pos; T.note(`${name}: hero at ${P.x.toFixed(0)}, ${P.y.toFixed(0)}, ${P.z.toFixed(0)}`);
    if (id && !window.__dw.scene(id)) throw new Error(id + ' would not play');
    if (!(await M.until(() => D.scene === name, 1800))) throw new Error(name + ' never began');
    await M.until(() => D.time >= from || D.scene !== name, 3600);
    if (D.scene !== name) throw new Error(name + ' was over before ' + from);
  };

  /** the staging helpers, for the other cuts' shot files (shots45.js) */
  T.lib = { ang, lerp3, glide, k01, val, DEEP, every, move, heroCam, face, run, hits, fight, sail, boat, tough, pin, hold, soft, untouched, hunger, reel, BLOW, this_, S, over, scene };

  T.shots.push(
    // The story in thirteen shots (docs/media/trailer/TRAILER-V3.md)
    S({ name: 'v3-storm', dur: 3.4, async setup(M, A) { await scene(M, A, { id: 'intro', scene: 'sail_in', from: 0.5 }); } }),
    S({ name: 'v3-launch', dur: 2.6, async setup(M, A) {
      await scene(M, A, { id: 'mq02.scene', scene: 'launch', from: 1.6, async start() { A.story('mq02_boat', 9); A.clear(); A.sail(-48.2, 122.3, 0.56); await M.secs(1); } }); // (Kit at the tiller: the scene does not put him there)
    } }),
    S({ name: 'v3-drain', dur: 2.6, async setup(M, A) {
      // the planet pulls the sea off the Stepping Sands: from deep water to a bare road to the wreck of the Marigold
      A.story('mq04_wreck'); A.clear(); A.place(-60, 100, 0);
      A.tide(0.2); await M.frames(30);
      move(M, [-115, 13, 86], [-127, 10.5, 78], [-158, 1.5, 57], [-162, 1.5, 54.5], 2.6, 52);
      await M.secs(0.1);
    }, async action(M, A) { for (let i = 0; i < 150; i++) { A.tide(Math.min(0.5, A._tide + 0.45 / 100)); await M.frames(1); } } }),
    S({ name: 'v3-tide', tide: 0.5, dur: 2.4, async setup(M, A) {
      await scene(M, A, { id: 'mq04.scene', scene: 'sea_leaves', from: 0.4, async start() { A.story('mq04_wreck'); A.clear(); A.tide(0.5); await M.secs(0.5); const w = A.g.quests.interactables.find((i) => i.id === 'chest_marigold').pos; A.place(w.x + 34, w.z + 6, -1.6); await M.secs(1); } });
    } }),
    S({ name: 'v3-sky', dur: 3.8, async setup(M, A) {
      await scene(M, A, { id: 'mq07.scene', scene: 'another_sky', from: 5, async start() { A.story('mq07_below'); await over(M, A); A.clear(); A.place(-79, 97, 0.3, null, DEEP); await M.secs(1); } });
    } }),
    S({ name: 'v3-freed', dur: 3.6, async setup(M, A) {
      await scene(M, A, { id: 'mq06.scene', scene: 'freed', from: 3.2, async start() { A.story('mq06_skimmer'); A.clear(); A.god(true); A.place(68, 48, 0, -8); await M.secs(1); } });
    } }),
    S({ name: 'v3-gull', dur: 4.4, async setup(M, A) {
      await scene(M, A, { id: 'mq09.scene', scene: 'broadside', from: 1.6, async start() {
        A.story('mq09_gull'); A.clear(); A.god(true);
        const G = A.g.setPieces.gull, a = G.yaw + 0.7;
        A.sail(G.pos.x + Math.sin(a) * 62, G.pos.z + Math.cos(a) * 62, G.yaw + Math.PI); await M.secs(0.5);
      } });
    } }),
    S({ name: 'v3-sword', dur: 2.4, async setup(M, A) {
      // one on one with a barnacle bruiser, the lens off the hero's front quarter: his face, the blade and the
      // crab's recoil all in one frame
      A.story('mq06_skimmer'); A.tide(0.5); A.level(10);
      const f = await fight(M, A, -124, 78, -134, 70, [['barnacleBruiser', 2.75, 0]]);
      tough(f.foes, 30); face(A, f.yaw); untouched(A); hold(A); pin(A, f.foes, 0.25, 0.3); late(A); soft(A, 0.7);
      heroCam(M, A, { yaw: f.yaw, az: [1.0, 0.8], d: [5.2, 4.6], h: 1.1, ahead: 1.3, lookUp: 0.75, secs: 3, fov: 54 });
      await M.secs(0.3); await hits(M, A, 1, 14);
    }, async action(M, A) { await hits(M, A, 8, 14); } }),
    S({ name: 'v3-rustjaw', dur: 1.6, async setup(M, A) {
      await scene(M, A, { scene: 'boss_rustjaw', from: 2.2, async start() { A.tide(0.5); await M.secs(0.5); A.g.quests.setFlag('scene_sea_leaves'); A.god(true); A.g.combat.naturalSpawns = true; A.place(-172, 59, 3.14, -2); } });
    } }),
    S({ name: 'v3-maelstrom', dur: 2.4, async setup(M, A) {
      // the Sandpiper on the rim of the Maelstrom, the funnel open beside her and the Gull and the port far off; she
      // is still above the sea's level here (lower down, the water's tint turns her the colour of the wall)
      A.story('mq10_maelstrom'); await sail(M, A, 186, -165, 186, -125, { settle: 0.4 }); await M.secs(0.4);
      heroCam(M, A, { of: () => boat(A).pos, follow: true, followYaw: true, ofYaw: () => boat(A).yaw, ky: 0.05, az: [-1.4, -0.8], d: [16, 14], h: [10.5, 8.5], ahead: 3, side: 8, lookUp: -2, secs: 3.4, fov: 60, k: 0.3 });
      await M.secs(0.2);
    }, async after(M, A) { A.stick(null); } }),
    S({ name: 'v3-warden', dur: 3, async setup(M, A) {
      await scene(M, A, { scene: 'boss_pearlWarden', from: 7, start() { A.g.quests.setFlag('breather'); A.give(['breather']); A.god(true); A.g.combat.naturalSpawns = true; A.place(157, 153, 3.14, A.g.world.terrain.lowerAt(165, 165) + 3); } });
    } }),
    S({ name: 'v3-somebody', dur: 2.8, async setup(M, A) {
      await scene(M, A, { id: 'mq08.scene', scene: 'somebody', from: 6.6, async start() { A.story('mq08_beacons'); A.clear(); A.place(2, 15, 3.14, null, DEEP); await M.secs(1); } });
    } }),
    S({ name: 'v3-late', dur: 2.6, async setup(M, A) {
      await scene(M, A, { id: 'mq13.scene', scene: 'the_crown', from: 0.02, async start() { A.story('mq13_crown'); A.g.quests.setFlag('lanterns_lit'); A.clear(); A.place(0.5, 6, 3.14, null, DEEP); await M.secs(1); } });
    } }),
  );
})();

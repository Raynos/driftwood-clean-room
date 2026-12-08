// Camera traces in the real game: eval in the page after load. Sets window.__ct = { done, out }.
(() => {
  const dw = window.__dw, g = dw.game, P = g.player, cam = g.cam, C = g.combat;
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  let want = null;
  if (!P.__ctDrive) {
    const step = P.step.bind(P);
    P.step = (dt, I, ...r) => { if (want && I) { I.moveX = want.x; I.moveZ = want.z; I.sprint = false; } return step(dt, I, ...r); };
    P.__ctDrive = true;
  }
  const out = {};
  const rec = (name, foe) => {
    const rows = []; out[name] = rows;
    const t0 = performance.now();
    const f = () => {
      const p = g.gfx.camera.position, h = P.pos;
      rows.push({
        t: +((performance.now() - t0) / 1000).toFixed(3), yaw: +cam.yaw.toFixed(4), pitch: +cam.pitch.toFixed(4), dist: +cam.dist.toFixed(3),
        lens: +p.distanceTo(h).toFixed(3), cx: +p.x.toFixed(3), cy: +p.y.toFixed(3), cz: +p.z.toFixed(3), hx: +h.x.toFixed(3), hy: +h.y.toFixed(3), hz: +h.z.toFixed(3),
        dg: +cam.distGoal.toFixed(3), tilt: +cam.tilt.toFixed(3), gl: +cam.groundLift.toFixed(3), heldY: +cam.heldY.toFixed(3), going: cam.going, boomK: +cam.boomK.toFixed(3), foeDy: foe ? +(foe.pos.y - h.y).toFixed(2) : null,
        mode: P.mode, foeBearing: foe ? +Math.atan2(foe.pos.x - h.x, foe.pos.z - h.z).toFixed(4) : null, framed: cam.framed === undefined ? null : !!cam.framed,
      });
    };
    g.onFrame.push(f);
    return () => { const i = g.onFrame.indexOf(f); if (i >= 0) g.onFrame.splice(i, 1); };
  };
  const clearFoes = () => { for (const e of C.enemies) if (e.alive && e.tag === 'ct') C.despawn(e, 0); };
  const spawn = (x, z) => { const y = g.world.groundAt(x, z, 400); const e = C.spawn('sandCrab', x, y, z, { tag: 'ct' }); e.aggro = true; return e; };
  const shot = async (name) => { window.__ctShot = name; await w(50); };
  window.__ct = { done: false, out, step: '' };
  const home = P.pos.clone(); out.home = home.toArray();
  (async () => {
    // 1. the lookout: on the deck, a crab at the tower's foot below, the hero walks round the deck
    window.__ct.step = 'tower';
    dw.tp(-93, 80.5, 19.4); await w(1500);
    cam.snapBehind(0); await w(800);
    const crab = spawn(-88, 76);
    let stop = rec('tower', crab);
    for (const [x, z, ms] of [[1, 0, 900], [0, -1, 900], [-1, 0, 1200], [0, 1, 900]]) { want = { x, z }; await w(ms); }
    want = null; await w(1500); stop(); clearFoes();
    // 1b. standing by a crab on level ground: framed
    window.__ct.step = 'stand';
    dw.tp(home.x, home.z); await w(1500);
    cam.snapBehind(0); await w(800);
    const c1 = spawn(P.pos.x + 5, P.pos.z + 1);
    stop = rec('stand', c1); await w(2500); stop(); clearFoes();
    // 2. walk away from a crab on open ground (the camp meadow)
    window.__ct.step = 'away';
    dw.tp(home.x, home.z); await w(1500);
    cam.snapBehind(0); await w(800);
    const c2 = spawn(P.pos.x + 1.5, P.pos.z - 4); await w(600);
    stop = rec('away', c2);
    want = { x: 0.15, z: 1 }; await w(4000);
    want = null; await w(800); stop(); clearFoes();
    // 3. a glide: dropped 40 m over the meadow, gliding north then banking
    window.__ct.step = 'glide';
    dw.tp(home.x, home.z); await w(800);
    P.teleport(P.pos.x, P.pos.y + 40, P.pos.z); cam.snapBehind(0); await w(300);
    stop = rec('glide', null);
    P.glide();
    want = { x: 0, z: 1 }; await w(2000); want = { x: 1, z: 0.3 }; await w(2000);
    want = null; await w(1500); stop();
    // 4. an updraft: a column at the hero's feet, 30 m tall, run into it and out
    window.__ct.step = 'updraft';
    dw.tp(home.x, home.z); await w(1200); cam.snapBehind(0); await w(600);
    const u = P.addUpdraft({ x: P.pos.x, z: P.pos.z + 3, r: 2.5, y0: P.pos.y - 1, y1: P.pos.y + 30, glide: true });
    stop = rec('updraft', null);
    want = { x: 0, z: 1 }; await w(700); want = null; await w(2600); want = { x: 0, z: 1 }; await w(2500);
    want = null; await w(1500); stop(); P.removeUpdraft(u);
    // 5. a zip line
    window.__ct.step = 'zip';
    const z = g.traversal.zips[0];
    if (z) {
      const a = z.cable[0]; dw.tp(a.x, a.z); await w(1200); cam.snapBehind(Math.atan2(z.cable[1].x - a.x, z.cable[1].z - a.z)); await w(600);
      stop = rec('zip', null);
      g.traversal.startZipline(z.id); await w(9000); stop();
      out.zipId = z.id;
    }
    window.__ct.done = true;
  })().catch((e) => { window.__ct.err = String(e && e.stack || e); window.__ct.done = true; });
  return 'started';
})();

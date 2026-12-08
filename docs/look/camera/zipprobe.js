// Ride the Lookout Zipline N times; log every frame the boom's reach drops under 60% of its want in the air,
// with what it hit (collider shape, where, terrain or not). Sets window.__zp = { done, hits, runs }.
(() => {
  const dw = window.__dw, g = dw.game, P = g.player, cam = g.cam, ph = g.physics;
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = window.RAPIER_REF;
  const hits = [], runs = [];
  window.__zp = { done: false, hits, runs };
  const orig = cam.boomReach.bind(cam);
  let rows = null;
  cam.boomReach = function (want, D, ...rest) {
    const r = orig(want, D, ...rest);
    D = D || cam.dir;
    if (rows && (P.mode === 'zip' || P.mode === 'air') && r < want * 0.6 && want > 3) {
      const Pv = cam.pivot;
      // find the collider: cast the ball the same way through the physics world
      const s = ph.sphereCast(Pv.x, Pv.y, Pv.z, D.x, D.y, D.z, 0.4, want + 0.5, false);
      let info = null;
      try {
        const ball = ph.ball; ball.radius = 0.4;
        const h = ph.world.castShape({ x: Pv.x, y: Pv.y, z: Pv.z }, ph.ident, { x: D.x, y: D.y, z: D.z }, ball, 0, want + 0.5, false, undefined, undefined);
        if (h) {
          const c = h.collider, t = c.translation();
          info = { handle: c.handle, shape: c.shapeType(), terrain: ph.terrainHandles.includes(c.handle), at: [+t.x.toFixed(1), +t.y.toFixed(1), +t.z.toFixed(1)], he: c.halfExtents ? (() => { try { const e = c.halfExtents(); return [e.x, e.y, e.z].map((v) => +v.toFixed(2)); } catch { return null; } })() : null, r: (() => { try { return +c.radius().toFixed(2); } catch { return null; } })(), hh: (() => { try { return +c.halfHeight().toFixed(2); } catch { return null; } })(), groups: c.collisionGroups() };
        }
      } catch (e) { info = { err: String(e) }; }
      const L = want, ex = Pv.x + D.x * L, ey = Pv.y + D.y * L, ez = Pv.z + D.z * L;
      const ov = ph.overlapSphere(ex, ey, ez, 0.4), back = ph.sphereCast(ex, ey, ez, -D.x, -D.y, -D.z, 0.4, L, true);
      const thin = { ov, back: back && +back.dist.toFixed(2), thick: back && s ? +(L - back.dist - s.dist).toFixed(2) : null, gy: +(g.world.groundAt(ex, ez, ey + 1.5) ?? -99).toFixed(2), ey: +ey.toFixed(2) };
      hits.push({ thin, run: runs.length, mode: P.mode, want: +want.toFixed(2), reach: +r.toFixed(2), hit: s && { d: +s.dist.toFixed(2), x: +s.x.toFixed(2), y: +s.y.toFixed(2), z: +s.z.toFixed(2), ny: +s.ny.toFixed(2) }, pivot: [Pv.x, Pv.y, Pv.z].map((v) => +v.toFixed(2)), yaw: +cam.yaw.toFixed(3), info });
    }
    return r;
  };
  (async () => {
    const z = g.traversal.zips.find((q) => q.id === 'zip_lookout');
    for (let k = 0; k < 4; k++) {
      const a = z.cable[0]; dw.tp(a.x, a.z); await w(1200);
      cam.snapBehind(Math.atan2(z.cable[1].x - a.x, z.cable[1].z - a.z) + (k - 1.5) * 0.3); await w(600);
      rows = [];
      const t0 = performance.now();
      const f = () => { const p = g.gfx.camera.position; rows.push([+((performance.now() - t0) / 1000).toFixed(3), +p.distanceTo(P.pos).toFixed(3), P.mode, +cam.yaw.toFixed(3), +P.pos.x.toFixed(2), +P.pos.y.toFixed(2), +P.pos.z.toFixed(2)]); };
      g.onFrame.push(f);
      g.traversal.startZipline(z.id); await w(5500);
      g.onFrame.splice(g.onFrame.indexOf(f), 1);
      runs.push(rows); rows = null;
    }
    window.__zp.done = true;
  })().catch((e) => { window.__zp.err = String(e && e.stack || e); window.__zp.done = true; });
  return 'started';
})();

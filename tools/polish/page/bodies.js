// Added to PK (page/kit.js): the boat run aground, a blow looked at frame by frame, feet on the ground, and
// spots to look from.
(() => {
  const D = window.__dw, g = D.game, A = window.MEDIA_ADAPTER, PK = window.PK, P = g.player, T = g.world.terrain;
  const V3 = P.pos.constructor, r1 = (n) => Math.round(n * 10) / 10;
  /** a small repeatable random */
  const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  Object.assign(PK, {
    // ------------------------------------------------------------------ the boat
    /** points where the sea meets each island, every 45 degrees */
    coast() {
      const out = [];
      for (const p of D.defs.places) if (p.layer === 'surface' && T.upperAt(p.x, p.z) > -3) for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4, s = Math.sin(a), c = Math.cos(a);
        for (let r = 0; r < p.r + 40; r += 1) if (T.upperAt(p.x + s * r, p.z + c * r) < -4.2) { out.push({ id: p.id, x: p.x + s * r, z: p.z + c * r, sx: -s, sz: -c }); break; }
      }
      return out;
    },
    /** full sail at the shore for 6 s at low tide, then full sail away: how long until she is moving off */
    async ground(c) {
      PK.calm(); A.tide(0);
      const x0 = c.x - c.sx * 14, z0 = c.z - c.sz * 14;
      if (T.upperAt(x0, z0) > -4) return { ...c, skip: true };
      A.sail(x0, z0, Math.atan2(c.sx, c.sz)); await PK.run(30);
      const off = PK.each(() => PK.push(P.pos.x + c.sx * 30, P.pos.z + c.sz * 30, 1));
      await PK.secs(6); off();
      if (!g.systems.sailing) { PK.let_go(); return { ...c, ashore: true, free: 0 }; }
      const at = P.pos.clone(), back = PK.each(() => PK.push(x0 - c.sx * 20, z0 - c.sz * 20, 1));
      const free = await PK.until(() => PK.d2(P.pos, at) > 1, 12);
      back(); PK.let_go();
      return { ...c, free: r1(free), at: [r1(at.x), r1(at.y), r1(at.z)] };
    },

    // ------------------------------------------------------------------ a blow, frame by frame
    /** every bone of a body, flat, in the world */
    pose(root) { const out = [], v = new V3(); root.updateMatrixWorld(true); root.traverse((o) => { if (o.isBone || o.isMesh || o.isGroup) { v.setFromMatrixPosition(o.matrixWorld); out.push(v.x, v.y, v.z); } }); return out; },
    /** the most any part moved between two poses, m */
    moved(a, b) { let m = 0; for (let i = 0; i + 2 < Math.min(a.length, b.length); i += 3) m = Math.max(m, Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2])); return m; },
    /** the shape of a body with where it stands taken out: what a flinch changes and a shove does not */
    shape(p) { const o = p.slice(); for (let i = o.length - 3; i >= 0; i -= 3) { o[i] -= p[0]; o[i + 1] -= p[1]; o[i + 2] -= p[2]; } return o; },
    /** the flattest open ground on the first isle outside the camp's peace */
    arena() {
      if (PK.flat) return PK.flat;
      let best = null, bs = 1e9;
      for (let x = -130; x < -35; x += 3) for (let z = 50; z < 140; z += 3) {
        const y = T.upperAt(x, z); if (y < 1.2 || g.world.placeAt(x, y, z)?.safe || Math.hypot(x + 70, z - 103) < 26) continue;
        let s = 0; for (let k = 0; k < 8; k++) for (const r of [2, 4]) s = Math.max(s, Math.abs(T.upperAt(x + Math.sin(k * 0.785) * r, z + Math.cos(k * 0.785) * r) - y));
        const q = P.findOpenGround(x, y + 0.3, z); if (!q || Math.hypot(q.x - x, q.z - z) > 0.3) continue;
        if (g.physics.overlapSphere(x, y + 3.5, z, 3)) continue;
        if (s < bs) { bs = s; best = [x, q.y, z]; }
      }
      return (PK.flat = best);
    },
    async stageBlow(kind, by) {
      PK.calm(); A.tide(0.05); A.hour(11);
      const [x, y0, z] = PK.arena(), gy = A.place(x, z, 0, y0);
      await PK.secs(1);
      const e = A.spawn(kind, x, z + (by === 'hero' ? 1.7 : 2), { level: 3, y: gy + 0.1, yaw: Math.PI });
      e.hp = e.maxHp = 9999;
      g.cam.snapBehind(Math.PI / 2); g.cam.pitch = 0.12;
      await PK.run(by === 'hero' ? 20 : 2);
      const R = (PK.blow = { hit: -1, n: 0, foe: [], hero: [], stop: 0, amount: 0, e, off: null });
      const view = [...g.actors.enemies.values()].find((v) => v.e === e || v.id === e.id) ?? g.actors.enemies.get(e.id);
      const root = view && (view.root ?? view.h?.root ?? view.creature?.root ?? Object.values(view).find((o) => o && o.isObject3D));
      if (!root) return { error: 'no body found for the foe' };
      g.bus.on(by === 'hero' ? 'hit' : 'player:damaged', (h) => { if (R.hit < 0) { R.hit = R.n; R.amount = h.amount; } });
      R.off = PK.each(() => { R.n++; if (R.hit >= 0 && g.hitStop > 0) R.stop++; const F = root.position, H = g.hero.root.position; R.foe.push({ p: PK.pose(root), x: F.x, z: F.z, sx: e.pos.x, sz: e.pos.z }); R.hero.push({ p: PK.pose(g.hero.root), x: H.x, z: H.z, sx: P.pos.x, sz: P.pos.z }); });
      if (by === 'hero') g.input.tap('attack');
      const t = await PK.until(() => R.hit >= 0, by === 'hero' ? 3 : 14);
      if (t >= 0) window.__media.freeze(); // (the strip starts on the very next frame)
      return { t };
    },
    /** what the struck body did in the 24 frames after the blow; call after the pictures are taken */
    blowResult(by) {
      const R = PK.blow, f = R.hit; R.off();
      if (f < 0) return { hit: false };
      const S = by === 'hero' ? R.foe : R.hero, a = S[Math.max(0, f - 1)], base = PK.shape(a.p);
      let freeze = 0, recoil = 0, sim = 0, react = 0, reactAt = 0; // (the shove is of the body that is drawn; `sim` is the one the fight reckons with)
      for (let k = Math.max(1, f); k < Math.min(S.length, f + 12); k++) { const both = PK.moved(R.hero[k].p, R.hero[k - 1].p) < 0.002 && PK.moved(R.foe[k].p, R.foe[k - 1].p) < 0.002; if (both) freeze++; else if (freeze) break; }
      for (let k = f; k < Math.min(S.length, f + 24); k++) { recoil = Math.max(recoil, Math.hypot(S[k].x - a.x, S[k].z - a.z)); sim = Math.max(sim, Math.hypot(S[k].sx - a.sx, S[k].sz - a.sz)); const m = PK.moved(PK.shape(S[k].p), base); if (m > react) { react = m; reactAt = k - f; } }
      return { hit: true, freeze, stop: R.stop, recoil: Math.round(recoil * 100), sim: Math.round(sim * 100), react: Math.round(react * 100), reactAt, amount: R.amount };
    },

    // ------------------------------------------------------------------ feet
    /** how far a planted foot slides, cm per step, walking a circle on the camp's sand at a stick push of k */
    async feet(k, secs = 8) {
      PK.calm(); const [x0, y0, z0] = PK.arena(); A.place(x0, z0, 0, y0); await PK.secs(1);
      const B = g.hero.body.rig.bones, v = new V3(), rec = { L: [], R: [] };
      let a = 0;
      const off = PK.each(() => {
        a += 0.02 * k; PK.push(P.pos.x + Math.sin(a) * 5, P.pos.z + Math.cos(a) * 5, k);
        g.hero.root.updateMatrixWorld(true);
        for (const s of ['L', 'R']) { v.setFromMatrixPosition(B['foot' + s].matrixWorld); rec[s].push({ x: v.x, z: v.z, y: v.y - T.upperAt(v.x, v.z) }); }
      });
      await PK.secs(1); rec.L.length = rec.R.length = 0; await PK.secs(secs); off(); PK.let_go();
      // planted: the ankle within 2 cm of as low as it ever goes, for 4 frames or more
      const steps = [];
      for (const s of ['L', 'R']) {
        const q = rec[s], low = q.map((p) => p.y).sort((m, n) => m - n)[Math.floor(q.length * 0.05)];
        let st = null;
        for (const p of q) if (p.y < low + 0.02) { if (!st) st = { x: p.x, z: p.z, far: 0, n: 0 }; st.n++; st.far = Math.max(st.far, Math.hypot(p.x - st.x, p.z - st.z)); } else { if (st && st.n >= 4) steps.push(st.far * 100); st = null; }
      }
      steps.sort((p, q) => p - q);
      return { n: steps.length, mid: steps.length ? r1(steps[steps.length >> 1]) : null, worst: steps.length ? r1(steps.at(-1)) : null, speed: r1(Math.hypot(P.vel.x, P.vel.z)) };
    },

    // ------------------------------------------------------------------ views
    /** n open spots to stand on around a place, the same ones every run */
    spots(id, n) {
      const p = D.defs.places.find((q) => q.id === id), R = rng([...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)), out = [];
      const deep = p.layer === 'deep' || p.y < -80;
      for (let i = 0; i < 400 && out.length < n; i++) {
        const a = R() * Math.PI * 2, r = Math.sqrt(R()) * p.r, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
        const y = deep ? T.lowerAt(x, z) : T.upperAt(x, z);
        if (!deep && y < 0.6) continue; // the sea is the same from everywhere
        const q = P.findOpenGround(x, y + 0.5, z);
        if (q && Math.hypot(q.x - x, q.z - z) < 3) out.push([q.x, q.y, q.z]);
      }
      return out;
    },
    async lookFrom([x, y, z], heading, first) {
      if (first) { PK.calm(); A.hour(11); A.place(x, z, heading, y); await PK.run(40); }
      g.cam.snapBehind(heading); await PK.run(2);
    },
    hud(on) { document.getElementById('ui').style.display = on ? '' : 'none'; },
  });
})();

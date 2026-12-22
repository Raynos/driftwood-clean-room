// The in-page half of the smooth lane's measures: 25 busy places and every story scene, staged through the game's own
// story and combat, and counted while they are drawn. Loaded after tools/polish/page/kit.js (PK) and the media adapter.
(() => {
  const H = window.__media, D = window.__dw, g = D.game, A = window.MEDIA_ADAPTER, PK = window.PK, L = window.__ledger, P = g.player;
  // (the adapter keeps the story quiet for its stills; these checks play the game as a player gets it: cutscenes, entrances, lines)
  for (const k of ['_scenes', '_cues']) Object.defineProperty(A, k, { get: () => true, set: () => {}, configurable: true });
  const DEEP = -84;
  const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
  /** on foot at (x, z), looking at (tx, tz) */
  const stand = (x, z, tx, tz, y = null, from = 400) => A.place(x, z, face(x, z, tx, tz), y, from);
  const foes = (list) => { for (const [k, x, z, o] of list) A.spawn(k, x, z, o ?? {}); };
  /** q: the quest (and step) the place belongs to. go: how to get there. fight: something moves, so watch it for a while. spin: turn on the spot */
  const VIEWS = {
    title: { what: 'The title screen', go: async () => { const s = g.cam; A.hour(17); D.shot(-52, 9, 122, -70, 3, 101, 50); s.shotK = 1; }, spin: false },
    camp: { what: 'Castaway Camp', q: ['mq01_ashore', 0], go: async () => stand(-62, 112, -70, 101) },
    'camp-night': { what: 'Castaway Camp, 22:00', hour: 22, go: async () => stand(-64, 108, -70, 101) },
    nest: { what: 'Nest Head, over the isle', q: ['mq02_boat', 0], go: async () => stand(-73.5, 53.5, -80, 95) },
    crabs: { what: 'Stepping Sands, four crabs', go: async () => { A.tide(0.5); stand(-124, 78, -134, 70); foes([['sandCrab', -127.5, 76], ['sandCrab', -125, 73.5], ['sandCrab', -128, 73], ['sandCrab', -122, 74]]); }, fight: 6 },
    lighthouse: { what: 'Lighthouse Rock, the brow', q: ['mq03_lighthouse', 1], go: async () => stand(-119, -132.5, -125, -142) },
    stiltwick: { what: 'Stiltwick, the middle deck', q: ['mq04_wreck', 0], go: async () => stand(-222, -2, -226, -10) },
    rustjaw: { what: 'Bosun Rustjaw in the wreck', q: ['mq04_wreck', 'rustjaw'], go: async () => { A.tide(0.5); await PK.secs(2); stand(-165, 58, -172, 52, -2.5); await PK.until(() => { PK.push(-172, 52); return g.combat.activeBoss; }, 20); PK.let_go(); }, fight: 12 },
    storm: { what: 'A storm at sea, at the helm', q: ['mq05_lamp', 0], go: async () => { A.sail(-40, 30, Math.PI); await A.weather({ x: -40, z: 10, peak: 0.95 }); A.stick({ x: 0, y: 1 }); await PK.secs(3); }, fight: 6, spin: true },
    shoals: { what: 'Gullwing Shoals', go: async () => { await A.weather('clear'); stand(-68, -40, -68, -56); } },
    reef: { what: 'The Coral Gardens, under water', q: ['mq06_skimmer', 0], go: async () => { A.place(62, 60, 0, -9); } },
    port: { what: 'Port Barnacle, the quay', q: ['mq09_gull', 0], go: async () => stand(2, -196, 0, -230) },
    'port-town': { what: 'Port Barnacle, the upper town', go: async () => stand(-4, -212, 4, -228) },
    'port-sea': { what: 'Port Barnacle from the sea', go: async () => { A.sail(14, -150, Math.PI); } },
    mossback: { what: 'Mossback, the jungle ruins', go: async () => stand(1, 200, 1, 212) },
    lanternroot: { what: 'Lanternroot, the plaza', go: async () => stand(-76, 108, -80, 92, null, DEEP) },
    dunes: { what: 'The Shell Dunes', go: async () => stand(-15, 160, -15, 180, null, DEEP) },
    fleet: { what: 'The Drowned Fleet', go: async () => stand(8, -88, 30, -110, null, DEEP) },
    gull: { what: "The Gull's deck, Captain Scuttle", q: ['mq09_gull', 1], go: async () => { A.level(12); const G = g.setPieces.gull, h = G.helm; A.place(h.x, h.z, G.yaw + Math.PI, h.y + 0.2, h.y + 3); await PK.secs(2); }, fight: 12 },
    maelstrom: { what: 'The Maelstrom, riding down', q: ['mq10_maelstrom', 0], go: async () => { A.sail(178, -145, 0); A.stick({ x: 0, y: 1 }); }, fight: 14, spin: false },
    keep: { what: 'Admiral Maw in his keep', q: ['mq10_maelstrom', 'admiralMaw'], go: async () => { A.level(15); stand(140, -152, 140, -145, -120, -115); foes([['admiralMaw', 140, -139, { y: -120 }]]); }, fight: 10 },
    caldera: { what: 'Cindermaw in the caldera', q: ['mq11_ember', 0], go: async () => { stand(213, 12, 213, 5); foes([['emberTyrant', 213, 3]]); }, fight: 10 },
    trench: { what: 'The lip of the Trench, looking down', q: ['mq12_palace', 0], go: async () => { A.give(['breather']); A.place(160, 128, 0, -30); g.cam.pitch = -0.6; }, pitch: -0.6 },
    palace: { what: 'The Pearl Warden', q: ['mq12_palace', 'pearlWarden'], go: async () => { A.level(18); const y = A.ground(165, 165, -100) + 6; A.place(165, 155, 0, y); foes([['pearlWarden', 165, 171, { y }]]); }, fight: 10 },
    throne: { what: 'The Throne of Tides', q: ['mq13_crown', 0], go: async () => stand(0, 24, 0, 0, null, DEEP) },
    hunger: { what: 'Old Hunger', q: ['mq13_crown', 3], go: async () => { A.level(20); A.place(0, 30, Math.PI, null, DEEP); g.combat.startFinale(); await PK.secs(4); }, fight: 12 },
  };
  /** the cutscenes by their block in the script, with where the hero has to be */
  const SCENES = {
    'mq02.scene': { q: ['mq03_lighthouse', 0], go: () => A.sail(-49, 124, 0.9) },
    'mq04.scene': { q: ['mq04_wreck', 0], go: () => { A.tide(0.4); stand(-126, 81, -172, 52); } },
    'mq05.scene': { q: ['mq05_lamp', 1], go: () => stand(-120.5, -135.5, -125, -142) },
    'mq06.scene': { q: ['mq06_skimmer', 1], go: () => A.place(64, 40, 0, -8) },
    'mq07.scene': { q: ['mq07_below', 1], go: () => stand(-70, 110, -80, 95, null, DEEP) },
    'mq08.scene': { q: ['mq08_beacons', 1], go: () => stand(-30, 150, 0, 0, null, DEEP) },
    'mq09.scene': { q: ['mq09_gull', 0], go: () => { const G = g.setPieces.gull; A.sail(G.pos.x + 45, G.pos.z + 20, 0); } },
    'mq13.scene': { q: ['mq13_crown', 1], go: () => stand(0, 6, 0, 0, null, DEEP) },
    supper: { go: () => { g.bus.emit('trigger', { id: 'ending' }); }, secs: 38 },
  };
  const zero = () => ({ main: [0, 0], shadow: [0, 0], all: [0, 0] });
  const take = (m) => {
    const S = g.gfx.passes, up = (k, c, t) => { if (c > m[k][0]) m[k][0] = c; if (t > m[k][1]) m[k][1] = t; };
    up('main', S.main.calls, S.main.tris); up('shadow', S.shadow.calls, S.shadow.tris);
    up('all', S.main.calls + S.shadow.calls + S.post.calls, S.main.tris + S.shadow.tris + S.post.tris);
  };
  let frames = 0;
  /** files that were asked for as somebody came near have come, and have been drawn */
  const settled = async (secs = 1) => { for (let i = 0; i < 40; i++) { const n = performance.getEntriesByType('resource').length; await PK.secs(0.5); await new Promise((r) => setTimeout(r, 120)); if (performance.getEntriesByType('resource').length === n && i > 1) break; } await PK.secs(secs); };
  const S = (window.SM = {
    VIEWS: Object.fromEntries(Object.entries(VIEWS).map(([id, v]) => [id, v.what])), SCENES: Object.keys(SCENES),
    settled,
    async story(q) { if (!q) return; const [id, st] = q, i = g.quests.defs.filter((d) => d.kind === 'main').findIndex((d) => d.id === id), cur = g.quests.defs.filter((d) => d.kind === 'main').findIndex((d) => g.quests.questState(d.id).state !== 'done');
      if (cur > i) return; const step = typeof st === 'string' ? PK.bossStep(id, st) : st; if (cur === i && g.quests.questState(id).step >= step) return; await PK.story(id, step); },
    /** go there and no more */
    async go(id) { const v = VIEWS[id]; if (g.systems.dead) { g.systems.respawn(); await PK.secs(2); } g.cam.shot = null; if (g.director.playing) g.director.stop('skip'); if (g.quests.dialog) g.quests.endTalk(); await v.go(); PK.let_go(); },
    /** go there, wait for what loads, then count: eight ways round on the spot, or a while of the fight */
    async view(id) {
      const v = VIEWS[id]; PK.draw(true); if (g.systems.dead) { g.systems.respawn(); await PK.secs(2); }
      PK.let_go(); PK.calm(); g.cam.shot = null; g.cam.fovKick = 0; A.tide(0.05); A.hour(v.hour ?? 10); if (g.director.playing) g.director.stop('skip');
      await S.story(v.q); if (g.quests.dialog) g.quests.endTalk();
      A.god(true); await v.go(); await settled();
      const m = zero(), up0 = L.count(), f0 = H.frame;
      let worst = 0; const off = PK.each(() => { take(m); if (m.all[1] > worst) { worst = m.all[1]; S.worst = { yaw: g.cam.yaw, pitch: g.cam.pitch, pos: g.gfx.camera.position.clone(), q: g.gfx.camera.quaternion.clone(), fov: g.gfx.camera.fov }; } });
      if (v.fight) { for (let i = 0; i < v.fight && !(i > v.fight); i++) { if (g.director.playing?.yields) g.director.stop('yield'); g.input.tap('attack'); await PK.secs(1); } }
      if (v.spin !== false) for (let i = 0; i < 8; i++) { const hold = PK.each(() => { g.cam.yaw = (i * Math.PI) / 4; if (v.pitch) g.cam.pitch = v.pitch; }); await PK.run(8); hold(); }
      else if (!v.fight) await PK.run(24);
      off(); const n = H.frame - f0, up = L.count(); PK.let_go();
      return { id, what: v.what, m, at: [P.pos.x, P.pos.y, P.pos.z].map(Math.round), frames: n, subKB: (up.bufSubBytes - up0.bufSubBytes) / n / 1024, texKB: (up.texBytes - up0.texBytes) / n / 1024, held: L.held(), three: { ...g.gfx.renderer.info.memory } };
    },
    async scene(id) {
      const v = SCENES[id]; PK.draw(true); PK.let_go(); PK.calm(); g.cam.shot = null; if (g.director.playing) g.director.stop('skip'); A.tide(0.05); A.hour(10);
      await S.story(v.q); if (g.quests.dialog) g.quests.endTalk(); await v.go(); await settled(0.5);
      const m = zero(), off = PK.each(() => take(m));
      if (g.director.playing) g.director.stop('skip');
      for (const f of [...g.quests.flagSet]) if (f.startsWith('scene_')) g.quests.flagSet.delete(f); // (staged before, or seen on the way here)
      const ok = id === 'supper' ? true : D.scene(id); let name = g.director.scene;
      const secs = v.secs ?? 26, end = await PK.until(() => { name ??= g.director.scene; return id !== 'supper' && !g.director.playing; }, secs); off();
      return { id, what: name ?? id, ok, secs: end, m };
    },
    /** what is drawn now, by who draws it: the worst first */
    async who(n = 24) {
      PK.draw(true); const W = S.worst; if (W) { const d = new P.pos.constructor(0, 0, -10).applyQuaternion(W.q).add(W.pos); D.game.cam.shot = { pos: W.pos.clone(), look: d, fov: W.fov }; g.cam.shotK = 1; await PK.run(3); }
      const R = g.gfx.renderer, by = new Map(), was = R.renderBufferDirect, info = R.info.render;
      const nameOf = (o) => { const p = []; for (let x = o; x && x !== g.gfx.scene; x = x.parent) if (x.name || x.userData?.what) p.unshift(x.name || x.userData.what); if (p.length > 1 || (p.length && o.name)) return p.slice(-3).join('/');
        const b = o.geometry.boundingSphere, c = b ? b.center.clone().applyMatrix4(o.matrixWorld) : null; return `${p.join('/')} ${o.isSkinnedMesh ? 'skinned' : o.isInstancedMesh ? 'inst' : o.type} ${o.geometry.attributes.position?.count ?? '?'}v${c ? ` r${Math.round(b.radius)} at ${[c.x, c.y, c.z].map(Math.round)}` : ''}`; };
      R.renderBufferDirect = function (cam, sc, geo, mat, o, grp) {
        const c = info.calls, t = info.triangles; was.call(this, cam, sc, geo, mat, o, grp);
        const k = (cam === g.gfx.camera ? '' : cam.isOrthographicCamera && o.parent !== g.gfx.post.scene ? 'shadow ' : 'post ') + nameOf(o); const e = by.get(k) ?? { k, d: 0, t: 0 }; e.d += info.calls - c; e.t += info.triangles - t; by.set(k, e);
      };
      g.gfx.renderer.shadowMap.needsUpdate = true; const fr = g.gfx.frameNo; g.gfx.frameNo = 0;
      await PK.run(1); R.renderBufferDirect = was; g.gfx.frameNo = fr; g.cam.shot = null;
      return [...by.values()].sort((a, b) => b.t - a.t).slice(0, n);
    },
    /** the frame as it stands, with no time passing: its pixels, for a cut to be compared with */
    pixels() {
      const R = g.gfx.renderer, gl = R.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; g.gfx.frameNo = 0;
      g.gfx.frame(0, g.rpos); const a = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); return a;
    },
    differ(a, b) { let n = 0, most = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); if (d > 2) n++; if (d > most) most = d; } return { n, most }; },
    /** the same held frame with everything in the frustum drawn, and with only what can be seen: draws, triangles, and the pixels that differ */
    cut(shoot = false) {
      PK.draw(true); H.freeze(); const u = g.gfx.unseen, info = g.gfx.renderer.info.render, pic = () => (shoot ? g.gfx.renderer.domElement.toDataURL('image/jpeg', 0.85) : null);
      u.on = false; const a = S.pixels(), was = [info.calls, info.triangles], A = pic(); u.on = true; const b = S.pixels(), now = [info.calls, info.triangles], B = pic();
      H.thaw(); return { was, now, ...S.differ(a, b), pics: shoot ? [A, B] : undefined, at: g.gfx.camera.position.toArray().map((v) => +v.toFixed(1)) };
    },
    async turnAndCut(yaw, walk, shoot) {
      const o = PK.each(() => { g.cam.yaw = yaw; if (walk) A.stick({ x: 0, y: 1 }); });
      await PK.run(walk ? 40 : 8); A.stick(null); o(); return S.cut(shoot);
    },
    /** Hold the frame and take the big things out one at a time: what changes no pixel is drawn for nothing. */
    unseen(min = 3000) {
      PK.draw(true); H.freeze(); const A0 = S.pixels(), noise = S.differ(A0, S.pixels()), list = [], T = g.gfx.terrain, out = [];
      for (const grp of [T.upper, T.lower, T.roots]) if (grp.visible) grp.traverse((o) => { if (o.isMesh && o.visible) list.push([grp === T.upper ? 'upper' : grp === T.lower ? 'lower' : 'roots', o]); });
      const info = g.gfx.renderer.info.render, full = info.triangles;
      for (const [layer, o] of list) { o.visible = false; const was = g.gfx.scatter.update; g.gfx.scatter.update = () => {}; const b = S.pixels(); g.gfx.scatter.update = was; const t = full - info.triangles; o.visible = true;
        if (t < min) continue; const d = S.differ(A0, b), s = o.geometry.boundingSphere; out.push({ layer, name: (g.gfx.sites.find((q) => q.mesh === o)?.name ?? o.name) || o.parent?.name || '', at: s ? [s.center.x, s.center.y, s.center.z, s.radius].map(Math.round) : null, t, n: d.n, most: d.most }); }
      H.thaw(); return { noise, full, out: out.sort((a, b) => b.t - a.t) };
    },
    /** things of the game's own that could pile up */
    kept() { let objects = 0; g.gfx.scene.traverse(() => objects++); return { objects, enemies: g.combat.enemies.length, onFrame: g.onFrame.length, onStep: g.onStep.length, bodies: g.physics.world?.bodies?.len?.() ?? null, colliders: g.physics.world?.colliders?.len?.() ?? null }; },
    /** every texture, buffer and target, biggest first */
    textures(n = 60) { const by = new Map(); for (const t of L.tex.values()) { const k = `${t.w}x${t.h}${t.d > 1 ? 'x' + t.d : ''} 0x${t.fmt.toString(16)} L${t.levels}`; const e = by.get(k) ?? { k, n: 0, mb: 0 }; e.n++; e.mb += t.bytes / 1048576; by.set(k, e); } return [...by.values()].sort((a, b) => b.mb - a.mb).slice(0, n); },
    /** geometry by the thing that holds it */
    meshes(n = 60) {
      const by = new Map(), seen = new Set();
      g.gfx.scene.traverse((o) => { if (!o.geometry || seen.has(o.geometry)) return; seen.add(o.geometry); let b = 0; const G = o.geometry; for (const k in G.attributes) b += (G.attributes[k].data ?? G.attributes[k]).array?.byteLength ?? 0; b += G.index?.array?.byteLength ?? 0; if (o.instanceMatrix) b += o.instanceMatrix.array.byteLength;
        const p = []; for (let x = o; x && x !== g.gfx.scene; x = x.parent) if (x.name) p.unshift(x.name); const k = p.slice(0, 2).join('/') || o.type; const e = by.get(k) ?? { k, n: 0, mb: 0 }; e.n++; e.mb += b / 1048576; by.set(k, e); });
      return [...by.values()].sort((a, b) => b.mb - a.mb).slice(0, n);
    },
  });
  // who is being drawn, for the ledger's programs (three calls onBeforeRender's caller with the object; the renderer is ours to wrap)
  { const R = g.gfx.renderer, was = R.renderBufferDirect; let now = null; R.renderBufferDirect = function (c, sc, geo, mat, o, gr) { now = o; const r = was.call(this, c, sc, geo, mat, o, gr); now = null; return r; };
    window.__drawing = () => { if (!now) return null; const p = []; for (let x = now; x && x !== g.gfx.scene; x = x.parent) p.unshift(x.name || (x.isSkinnedMesh ? 'skinned' : x.isInstancedMesh ? 'inst' : x.type)); return `${p.slice(-4).join('/')} (${now.material?.name || now.material?.type})`; }; }
  void frames;
})();

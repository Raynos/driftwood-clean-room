// The media adapter for Driftwood Isle: the one file in tools/media that knows
// this game. shoot.mjs and trailer/shoot.mjs read its plain fields in node;
// the page gets it after runner.js.
//
// Conventions for shots.js and clips.js:
//   - Coordinates are game metres (src/world/layout.ts): x east, z south, y up,
//     the zone cube [-250, 250]^3, mean sea level y 0. The Dry Deep is the dry
//     world under a ceiling of water at y -80 (CEIL); its floor runs down to
//     about y -249. North is -z.
//   - Yaw: a body or a camera facing (dx, dz) has yaw atan2(dx, dz); the hero
//     and the camera rig use the same convention (src/game/camera.ts).
//   - M.cam(hold) takes one of two shapes:
//       { yaw, pitch, zoom, fov }          the game's own orbit rig, held at
//                                          that yaw and pitch (radians); zoom
//                                          scales the boom (0.6..2.5); fov, if
//                                          given, replaces the rig's own
//       { pos: [x,y,z], at: [x,y,z], fov } a fixed lens through the rig's
//                                          scripted shot (cam.shot, the one
//                                          dialogue uses); pos and at may be
//                                          functions of the frame for moves
//     Either may carry per-view overrides under p, l and d (runner.js,
//     M.lens); camera() gets the hold already resolved for the view.
//   - The query is `nt`, the game's own "no title card" switch (src/main.ts).
//     It skips the title and the intro and changes nothing else.
//   - Time: the game runs a fixed-step sim on the rAF clock (src/game/game.ts).
//     Its accumulator is snapped each frame so one 60 Hz frame is exactly one
//     sim step (no float drift into a skipped or doubled step), and the HUD's
//     own setTimeout removals (toasts, banners, damage feed) run on the fixed
//     clock too, so stepped clips keep them in step.
//   - Story state is reached through the game's own quest engine: A.story()
//     finishes main-quest steps in order (rewards, flags and item grants as a
//     player would get them) and A.level() adds XP until the level is reached.
window.MEDIA_ADAPTER = {
  // ======================================================== node side (data)

  query(item, view) {
    if (item && item.titleCard) return '';
    return 'nt';
  },

  views: { p: [402, 874, 2], l: [874, 402, 2], d: [1440, 900, 1] },

  // the sim's frame time is the rAF timestamp; the HUD's low-health pulse and
  // the input timers read performance.now(), so that follows the fixed clock too
  init: { touch: true, virtualNow: true },

  // staging frames pumped back to back (the kit README, "Faster takes"):
  // checked 2026-12-05 on 34 stills from every section, three views, against
  // two plain runs: the worst takes the same picture by eye (rain, the
  // maelstrom's water), staging 5.2 s to 0.8 s a take, except
  // features/aboard-the-gull, where the hero came out flung off the deck; it
  // sets fastPump: false, though shot alone it comes out flung (or the camera
  // in the mast) at the display's pace too, so its staging wants a fix.
  fastPump: true,

  inject: [],

  // ====================================================== page side (verbs)

  get g() { return window.__dw && window.__dw.game; },
  get dw() { return window.__dw; },

  defaults: { hour: 10, weather: 'clear' },

  ready(item) {
    const d = window.__dw;
    if (!d || !d.game || !d.hud || !d.panels) return false;
    // (render/kit/pieces.ts sets __dwKit once the kit's sets have settled)
    if (!window.__dwKit || window.__dwKit.far === 'pending') return false; // ('pending': the far sites are still being built, render/sites.ts)
    if (item && item.titleCard) return !!document.querySelector('.h.title');
    return true;
  },

  _view: 'p',
  _god: false,
  _shake: false,
  _natural: false,
  _hour: null,
  _tide: null,
  _storm: null,
  _stick: null,
  _timers: [],

  async freshStart(item, view, M) {
    const g = this.g;
    this._shake = !!item.shake;
    this._natural = !!item.natural;
    this._god = false;
    this._hour = null;
    this._tide = item.tideRun ? null : (item.tide ?? 0.05);
    this._storm = null;
    this._stick = null;
    this.patch();
    // the one quality tier the game has (src/render/gfx.ts pickQuality), at full detail
    const P = this.dw.panels;
    if (P.settings.quality !== 3) { P.settings.quality = 3; P.applySettings(); }
    P.settings.master = 0; P.applySettings();
    if (!this._natural) { g.combat.naturalSpawns = false; this.clear(); }
    // no storm front rolls in unless an item asks for one
    const S = g.setPieces;
    S.storm.nextFront = 1e9;
    S.front = null;
    g.world.env.tidePhase = this._tide ?? g.world.env.tidePhase;
    await M.frames(10);
    this.hideClutter();
  },

  /** the game's own handles, patched from the page once per load */
  patch() {
    const g = this.g;
    if (g.__media) return;
    g.__media = true;
    const A = this, H = window.__media;
    const STEP = 1 / 60;
    // one 60 Hz frame is one sim step: snap the accumulator's float drift away
    const frame = g.frame.bind(g);
    g.frame = (now) => {
      const k = Math.round((g.acc / STEP) * 1e4) / 1e4;
      g.acc = k * STEP + 1e-9;
      frame(now);
    };
    // god mode: the blow lands (numbers, flinch, red edge) but health never falls below 85%
    const P = g.progress;
    const mit = P.mitigate.bind(P);
    P.mitigate = (raw, kind) => {
      if (!A._god) return mit(raw, kind);
      const hp = P.sheet.hp, d = mit(raw, kind);
      if (P.sheet.hp < P.sheet.maxHp * 0.85) P.sheet.hp = Math.max(P.sheet.maxHp * 0.85, Math.min(hp, P.sheet.maxHp));
      return d;
    };
    // camera shake only when an item asks for it
    const shake = g.cam.shake.bind(g.cam);
    g.cam.shake = (k) => { if (A._shake) shake(k); };
    // the HUD's own timers (toasts, banners, loot feed, intro) on the fixed clock
    const realST = window.setTimeout.bind(window), realCT = window.clearTimeout.bind(window);
    let tid = 1e6;
    // a browser frame-rate cap loaded ahead of init.js (window.__agentFpsCap) defers its next real frame with
    // setTimeout; held on the fixed clock, that timer waits for a frame that waits for it, and the page stops
    const capTimer = (fn) => window.__agentFpsCap && /\braf\(flush\)/.test(Function.prototype.toString.call(fn));
    // a timer set while frozen is the shooter's (the card waits on one between frames): nothing would
    // ever fire it on the fixed clock, so it runs on the wall clock, as init.js does for its own
    window.setTimeout = (fn, ms, ...args) => {
      if (typeof fn !== 'function' || capTimer(fn) || H.frozen) return realST(fn, ms, ...args);
      const id = ++tid;
      A._timers.push({ id, due: H.now() + (Number(ms) || 0), fn, args });
      return id;
    };
    window.clearTimeout = (id) => {
      const i = A._timers.findIndex((t) => t.id === id);
      if (i >= 0) A._timers.splice(i, 1); else realCT(id);
    };
    // desktop: play as if the pointer were locked (no "click to play" card)
    Object.defineProperty(g.input, 'pointerLocked', { get: () => A._view === 'd', configurable: true });
    // a clean world (A.clean, trailer only): the game's world-space HUD is drawn but never seen.
    // Foe health bars and NPC quest markers are set each frame in actors.update, so they are
    // hidden right after it; the fight's con rings, head chevrons, feet wedges and wind-up rims
    // (combat/moments.ts CombatMarks) and the ground telegraph shapes (vfx.telegraph) are off.
    const act = g.actors, upd = act.update.bind(act);
    act.update = (...a) => {
      upd(...a);
      if (!A._clean) return;
      act.bars.mesh.visible = false;
      for (const v of act.npcs.values()) v.marker.visible = false;
    };
    const vfx = g.vfx, tel = vfx.telegraph.bind(vfx);
    vfx.telegraph = (...a) => { if (!A._clean) tel(...a); };
    // on a zipline the game hangs the hero's feet 1.9 m under the cable, which leaves the raised hands a head
    // short of it, and the sword in hand pokes through the hair: in clean mode the body is lifted until the
    // hands close on the cable and the sword is put away for the ride (drawn only; the sim is untouched)
    const hero = g.hero, hup = hero.update.bind(hero), hand = new (g.gfx.camera.position.constructor)();
    hero.update = (dt, now, s) => {
      if (A._clean && A._pose && s.move === A._pose[0]) s = { ...s, move: A._pose[1] };
      const r = hup(dt, now, s), m = hero.melee && hero.melee.mesh;
      // (a rider of hot air turns slowly on the spot, and so his back on the lens: held to his heading)
      if (A._clean && s.move === 'updraft') { hero.body.rig.bones.body.rotation.y = 0; hero.root.updateMatrixWorld(true); }
      if (!A._clean) { if (m) m.visible = true; return r; }
      const zip = s.move === 'zip';
      if (m) m.visible = !zip && !A._sheathed;
      if (zip) {
        const cable = s.y + 1.9 + 0.12, left = hero.body.rig.bones.handL;
        hero.handR(hand); let y = hand.y;
        if (left) { left.updateWorldMatrix(true, false); hand.setFromMatrixPosition(left.matrixWorld); y = Math.max(y, hand.y); }
        hero.root.position.y += cable - 0.03 - y; hero.root.updateMatrixWorld(true);
      }
      return r;
    };
  },

  /**
   * The ziplines' cables and the root lifts' lines out of the picture (trailer only): they cross most wide
   * framings as hard black diagonals. Their vertices in the traversal meshes are folded onto one point far
   * below the world; the posts, masts and landings stay.
   */
  noCables() {
    const g = this.g, fx = g.traversalFx || Object.values(g).find((v) => v && v.manta && v.dome && v.group);
    if (!fx || fx.__noCables) return;
    fx.__noCables = true;
    const lines = [...fx.trav.zips.map((z) => [z.cable.map((c) => [c.x, c.y + 0.12, c.z]), 0.1]), ...fx.trav.lifts.map((l) => [l.path.map((c) => [c.x, c.y + 2.7, c.z]), 1.6])];
    const near = (x, y, z) => lines.some(([c, r]) => {
      for (let i = 0; i + 1 < c.length; i++) {
        const a = c[i], b = c[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz || 1)));
        if (Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) < r) return true;
      }
      return false;
    });
    fx.group.traverse((m) => {
      const q = m.isMesh && m.castShadow && m.geometry.attributes.position;
      if (!q || m.parent !== fx.group) return;
      const ix = m.geometry.index, n = ix ? ix.count : q.count, cut = new Set(), at = (i) => (ix ? ix.getX(i) : i);
      for (let i = 0; i < n; i += 3) if ([0, 1, 2].every((k) => near(q.getX(at(i + k)), q.getY(at(i + k)), q.getZ(at(i + k))))) for (const k of [0, 1, 2]) cut.add(at(i + k));
      for (const i of cut) q.setXYZ(i, 0, -9000, 0);
      if (cut.size) q.needsUpdate = true;
    });
  },

  _pose: null,
  /**
   * Draw the hero's move `from` with the pose of move `to` (clean mode, drawn only), wearing `face` (a humanoid
   * expression). A rider of hot air holds both arms up before his face, as if from a glider that is not there.
   */
  pose(from, to, face = null) { this._pose = [from, to]; this.g.hero.body.setExpression(face); },
  _sheathed: false,
  /** no blade in the hero's hand (clean mode): a walk through a village, a seat at a fire */
  sheathe() { this._sheathed = true; },

  _clean: false,
  /** the world without its HUD (foe bars, rings, markers, telegraphs) for the trailer; off for stills */
  clean(on = true) {
    this._clean = on;
    const g = this.g, marks = g.actions && g.actions.moments && g.actions.moments.marks;
    if (marks) marks.visible = !on;
    if (!on && g.actors.bars) g.actors.bars.mesh.visible = true;
  },

  /** p portrait touch, l landscape touch, d desktop mouse: the HUD reads input.device and the window */
  layout(view) {
    this._view = view;
    const g = this.g;
    if (!g) return;
    g.input.device = view === 'd' ? 'mouse' : 'touch';
    window.dispatchEvent(new Event('resize'));
    g.gfx.resize();
  },

  // ----------------------------------------------------------- clock and weather

  /** hold the hour (0..24); the day cycle is 0 = sunrise, 0.78 = sunset (src/world/env.ts) */
  async hour(h) {
    // map a clock hour to the game's day phase: sunrise 6:00 is 0, sunset 19:00 is 0.78
    const p = h >= 6 && h <= 19 ? ((h - 6) / 13) * 0.78 : 0.78 + (((h + 24 - 19) % 24) / 11) * 0.22;
    this._hour = p % 1;
    this.g.world.env.dayPhase = this._hour;
  },
  /** 'clear', or 'storm' (a full storm front over the hero), or { x, z, peak } */
  async weather(kind) {
    const g = this.g, S = g.setPieces;
    if (kind === 'clear') { this._storm = null; S.front = null; S.storm.nextFront = 1e9; return; }
    const p = g.player.pos;
    const o = typeof kind === 'object' ? kind : {};
    this._storm = { x: o.x ?? p.x, z: o.z ?? p.z, peak: o.peak ?? 0.95 };
    S.startFront(this._storm.x, this._storm.z, 0, 0, this._storm.peak, 1e6, 30);
  },
  /** move the storm front to (x, z) (stills place it after teleporting) */
  stormAt(x, z, peak) {
    const S = this.g.setPieces;
    this._storm = { x, z, peak: peak ?? (this._storm ? this._storm.peak : 0.95) };
    S.startFront(x, z, 0, 0, this._storm.peak, 1e6, 30);
  },
  /** run the sky, water and fx until they settle on the held hour and weather */
  async settle() { await window.MEDIA.frames(this._storm ? 240 : 30); },
  tide(phase) { this._tide = phase; if (phase !== null) this.g.world.env.tidePhase = phase; },

  // ----------------------------------------------------------- camera

  camera(hold, snap) {
    const g = this.g, cam = g.cam;
    if (hold.pos) {
      const f = window.__media.frame;
      const pos = typeof hold.pos === 'function' ? hold.pos(f) : hold.pos;
      const at = typeof hold.at === 'function' ? hold.at(f) : hold.at;
      const s = this._shot || (this._shot = { pos: new (g.player.pos.constructor)(), look: new (g.player.pos.constructor)(), fov: 60 });
      s.pos.set(pos[0], pos[1], pos[2]);
      s.look.set(at[0], at[1], at[2]);
      s.fov = hold.fov ?? (this._view === 'p' ? 70 : 50);
      cam.shot = s;
      if (snap) cam.shotK = 1;
    } else {
      if (cam.shot === this._shot) cam.shot = null;
      if (snap) cam.shotK = 0;
      cam.autoFollow = false;
      if (hold.yaw !== undefined) cam.yaw = hold.yaw;
      if (hold.pitch !== undefined) cam.pitch = hold.pitch;
      if (hold.zoom !== undefined) cam.zoom = hold.zoom;
      // a field of view on the rig: the rig's third-person fov is 54 + 22 * portrait
      // (camera.ts), so hold its kick at the difference each frame
      if (hold.fov !== undefined) {
        const t = Math.max(0, Math.min(1, (1.25 - cam.camera.aspect) / 0.7));
        cam.fovKick = hold.fov - (54 + t * t * (3 - 2 * t) * 22);
      }
      if (snap) cam.first = true;
    }
  },
  cameraFree() {
    const cam = this.g.cam;
    if (cam.shot === this._shot) cam.shot = null;
    cam.autoFollow = true;
    cam.zoom = 1;
  },

  pre(frame) {
    const g = this.g;
    if (!g || !g.__media) return;
    const env = g.world.env;
    if (this._hour !== null) env.dayPhase = this._hour;
    if (this._tide !== null) env.tidePhase = this._tide;
    if (this._god) { const s = g.progress.sheet; if (s.hp < s.maxHp * 0.85) s.hp = s.maxHp * 0.85; if (!g.player.alive) { /* never */ } }
    if (this._stick) { const I = g.input; I.stickId = 9999; I.stickX = this._stick.x ?? 0; I.stickY = this._stick.y ?? 0; }
    if (!this._shake) g.cam.trauma = 0;
    // fire the HUD timers that are due on the fixed clock
    const now = window.__media.now(), T = this._timers;
    for (let i = 0; i < T.length; i++) {
      const t = T[i];
      if (t.due <= now) { T.splice(i--, 1); try { t.fn(...t.args); } catch (e) { /* the element is gone */ } }
    }
  },

  god(on = true) { this._god = on; },

  // ----------------------------------------------------------- places

  V(x, y, z) { return new (this.g.player.pos.constructor)(x, y, z); },

  /** the ground under (x, z), searching down from y (default the cube's top) */
  ground(x, z, from = 400) {
    const y = this.g.world.groundAt(x, z, from);
    return Number.isFinite(y) ? y : null;
  },
  /** the sea's surface at (x, z) */
  sea(x, z) { return this.g.world.sea.surfaceAt(x, z); },

  /** a named place (src/world/layout.ts PLACES) */
  place_(id) { return this.dw.defs.places.find((p) => p.id === id); },

  /** the hero at (x, z) facing yaw, on the ground (searching down from `from`) unless y is given */
  place(x, z, yaw = 0, y = null, from = 400) {
    const g = this.g, p = g.player;
    if (p.mounted) p.dismount();
    if (g.systems.sailing) g.systems.sailing_ = false;
    const gy = y ?? this.ground(x, z, from) ?? 0;
    p.teleport(x, gy + 0.05, z, yaw);
    g.cur.copy(p.pos); g.prev.copy(p.pos);
    g.cam.snapBehind(yaw);
    return gy;
  },

  /** the hero at the helm of the Sandpiper at (x, z) heading yaw */
  sail(x, z, yaw = 0) {
    const g = this.g, s = g.systems;
    if (!s.boat) { g.progress.give('boat', 1, true); g.quests.setFlag('boat_ready'); s.ensureBoat(); }
    const p = g.player;
    if (p.mounted) p.dismount();
    s.boat.place(x, z, yaw);
    p.teleport(x, this.sea(x, z) + 0.5, z, yaw);
    p.mount(s.boat);
    s.sailing_ = true;
    g.cur.copy(p.pos); g.prev.copy(p.pos);
    g.cam.snapBehind(yaw);
  },

  /** spawn an enemy on the ground near (x, z); o.y for swimmers, o.level, o.rare, o.elite, o.aggro */
  spawn(kind, x, z, o = {}) {
    const g = this.g;
    const y = o.y ?? (this.ground(x, z, o.from ?? g.player.pos.y + 10) ?? g.player.pos.y);
    const e = g.combat.spawn(kind, x, y, z, { level: o.level, rare: o.rare, elite: o.elite, aggro: o.aggro ?? true, leash: o.leash });
    if (o.yaw !== undefined) e.yaw = o.yaw;
    return e;
  },

  clear() {
    const g = this.g, C = g.combat;
    for (const e of C.enemies) if (!e.removed) C.despawn(e, 1e6);
    if (C.activeBoss) C.activeBoss = null;
  },

  openPanel(name) { this.dw.panels.open(name); },
  closePanels() { this.dw.panels.close(true); },

  hideClutter() {
    const ui = this.g.ui;
    for (const sel of ['.toasts', '.loot']) { const e = ui.querySelector(sel); if (e) e.innerHTML = ''; }
    for (const b of ui.querySelectorAll('.banner')) b.remove();
    const hud = this.dw.hud;
    hud.bannerQ.length = 0; hud.bannerT = 0; hud.hintT = 1e9;
    this._timers = this._timers.filter((t) => !t.hud);
  },

  // ----------------------------------------------------------- the thumbs

  /** hold the stick every frame ({ x, y }: y 1 is forward); null lets go */
  stick(s) {
    this._stick = s;
    if (!s) { const I = this.g.input; I.stickId = -1; I.stickX = 0; I.stickY = 0; }
  },
  /** hold or let go of a button */
  hold(b, down) { const I = this.g.input; if (down) I.press(b); else I.release(b); },
  /** one press of a button, as a tap on the HUD does, counted in frames */
  async tap(b, M, frames = 3) {
    const I = this.g.input;
    I.press(b);
    await M.frames(frames);
    I.release(b);
    await M.frames(1);
  },

  // ----------------------------------------------------------- story state

  /** the main quests in order */
  mains() { return this.g.quests.defs.filter((d) => d.kind === 'main'); },
  /**
   * Bring the main quest up to quest `id` at step `step` (0-based), finishing
   * every step before it through the game's own quest engine: step rewards,
   * quest rewards, flags and items arrive as they would in play.
   */
  story(id, step = 0) {
    const q = this.g.quests;
    q.ensure();
    // the items a step's interactables would have handed over (the engine's use() would start set pieces)
    const GIVES = { chest_marigold: ['lens', 'breather', 'shardWreck'] };
    for (let guard = 0; guard < 400; guard++) {
      const def = this.mains().find((d) => (q.st.get(d.id)?.s ?? 'x') !== 'done');
      if (!def) break;
      let st = q.st.get(def.id);
      if (!st) { q.start(def); st = q.st.get(def.id); }
      if (def.id === id && st.s === 'active' && st.step >= step) break;
      if (st.s === 'ready') { q.complete(def); continue; }
      const sd = def.steps[st.step];
      for (const o of sd.objectives) if (o.kind === 'use') for (const ia of o.ids) {
        if (GIVES[ia]) { for (const it of GIVES[ia]) if (!this.g.progress.has(it)) this.g.progress.give(it, 1, true); q.used.add(ia); const r = q.iaMap.get(ia); if (r) r.view.used = true; }
        else if (ia === 'lighthouse_lamp') { q.flagSet.add('lighthouse_lit'); this.g.progress.take('lens'); q.used.add(ia); }
        else if (!q.used.has(ia)) { q.used.add(ia); const r = q.iaMap.get(ia); if (r) { r.view.used = true; for (const f of r.def.flags ?? []) q.flagSet.add(f); for (const gv of r.def.give ?? []) this.g.progress.give(gv.item, gv.count ?? 1, true); } }
      }
      if (sd.objectives.some((o) => o.kind === 'collect')) for (const o of sd.objectives) if (o.kind === 'collect' && !this.g.progress.has(o.item)) this.g.progress.give(o.item, o.need ?? 1, true);
      q.finishStep(def, st);
    }
    q.trackedId = id;
    q.refresh(); q.dirty();
    this.level(def0(this, id));
    function def0(A, qid) { const d = A.mains().find((x) => x.id === qid); return d ? d.level : 20; }
    this.g.progress.restore();
    this.hideClutter();
  },
  /** add XP until the hero is level n */
  level(n) {
    const P = this.g.progress;
    for (let i = 0; i < 40 && P.sheet.level < n; i++) P.addXp(P.sheet.xpNext - P.sheet.xp);
    P.restore();
  },
  /** give items (and equip weapons and charms) */
  give(ids, equip = true) {
    const P = this.g.progress;
    for (const id of ids) {
      if (!P.has(id)) P.give(id, 1, true);
      if (!equip) continue;
      if (['driftSword', 'anchor', 'trident'].includes(id)) P.equip('melee', id);
      else if (['harpoon', 'flintlock', 'blunderbuss'].includes(id)) P.equip('ranged', id);
    }
  },

  async afterSetup(item, view, M) {
    if (!item.keep) this.hideClutter();
    if (item.hud === false) this.trailer.hud(false);
  },

  // ============================================================== trailer
  trailer: {
    canvas() { return document.getElementById('game'); },
    hud(on) {
      const h = document.getElementById('ui');
      if (h) h.style.visibility = on ? '' : 'hidden';
    },
    reset() {
      const A = window.MEDIA_ADAPTER, g = A.g;
      if (g) { A.cameraFree(); A.stick(null); }
    },
    card: { title: 'DRIFTWOOD ISLE', sub: 'An island zone above and below the sea', end: 'Wash up. Set sail. Go deeper.' },
    // card variants (trailer/card.js; recorded as `card-<name>`): `logo` is the game's own title-screen logo (index.html .dw-logo)
    cards: {
      // the polished cut's card: the game's logo, the tag line on a dark plate so it reads over sand and leaves,
      // over Halo Atoll with Emberpeak behind it at golden hour; the lens looks east from west of the atoll, so
      // Driftwood Isle's zipline cables are all behind it
      logo30: {
        hour: 17.4,
        html: '<div class="tc-logo"><div class="dw-logo"><div class="sun"></div><div class="l1">Driftwood</div><div class="l2">Isle</div>'
          + '<div class="tag">The sea is held up. Go and see what is under it.</div></div><div class="tc-end2">Wash up · Set sail · Go deeper</div></div>',
        css: ' .tcard{font-family:"Driftwood UI",system-ui,sans-serif;background:radial-gradient(ellipse 70% 60% at 50% 45%,rgba(10,16,48,.38),rgba(10,16,48,0) 70%)}'
          + ' .tcard .tc-logo{animation:tc-in .45s cubic-bezier(.2,1.2,.3,1) both}'
          + ' .tcard .dw-logo{margin-top:0}'
          + ' .tcard .dw-logo .tag{display:inline-block;margin-top:1.2vh;padding:.45em 1.1em;border-radius:999px;background:rgba(8,14,40,.62);'
          + 'color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.8);box-shadow:0 4px 18px rgba(8,14,40,.35);animation:tc-fade .8s .45s both}'
          + ' .tcard .tc-end2{margin-top:2.4vh;padding:.5em 1.2em;border-radius:999px;background:rgba(8,14,40,.55);font-weight:900;font-size:min(2.4vw,2.3vh);'
          + 'letter-spacing:.32em;text-transform:uppercase;color:#ffd86a;text-shadow:0 1px 3px rgba(8,12,40,.9);animation:tc-fade .8s .9s both}',
        async scene(M, A) {
          A.clear();
          A.place(70, 105, Math.PI);
          const t0 = window.__media.frame;
          M.cam({ pos: (f) => { const t = (f - t0) / 60; return [4 + t * 1.8, 40 + t * 0.2, 132 - t * 1.4]; }, at: [99.5, 4, 104.5], fov: 50 });
          await M.secs(0.5);
        },
      },
      logo: {
        hour: 17.4,
        html: '<div class="tc-logo"><div class="dw-logo"><div class="sun"></div><div class="l1">Driftwood</div><div class="l2">Isle</div>'
          + '<div class="tag">The sea is held up. Go and see what is under it.</div></div><div class="tc-end2">Wash up · Set sail · Go deeper</div></div>',
        css: ' .tcard{font-family:"Driftwood UI",system-ui,sans-serif;background:radial-gradient(ellipse 70% 60% at 50% 45%,rgba(10,16,48,.38),rgba(10,16,48,0) 70%)}'
          + ' .tcard .tc-logo{animation:tc-in .9s cubic-bezier(.2,1.2,.3,1) both}'
          + ' .tcard .dw-logo{margin-top:0}'
          + ' .tcard .dw-logo .tag{animation:tc-fade .8s .45s both}'
          + ' .tcard .tc-end2{margin-top:3.2vh;font-weight:900;font-size:min(2.4vw,2.3vh);letter-spacing:.32em;text-transform:uppercase;color:#ffd86a;'
          + 'text-shadow:0 1px 3px rgba(8,12,40,.9),0 0 12px rgba(8,12,40,.7);animation:tc-fade .8s .9s both}'
          // a tall frame: the logo's own 17vw runs edge to edge, so it is drawn a size down
          + ' @media (max-aspect-ratio: 1/1){.tcard .dw-logo .l1{font-size:13.5vw}.tcard .dw-logo .l2{font-size:20vw}.tcard .tc-end2{font-size:2.9vw}}',
        async scene(M, A) {
          A.clear();
          A.place(-70, 110, Math.PI);
          const t0 = window.__media.frame;
          M.cam({ pos: (f) => { const t = (f - t0) / 60; return [-12 - t * 1.6, 36 + t * 0.25, 168 - t * 1.2]; }, at: [-82, 8, 92], fov: 50 });
          await M.secs(0.5);
        },
      },
    },
    async cardScene(M, A) {
      A.clear();
      A.place(-70, 110, Math.PI);
      const t0 = window.__media.frame;
      M.cam({ pos: (f) => { const t = (f - t0) / 60; return [-150 + t * 1.5, 28 + t * 0.2, 190 - t * 0.6]; }, at: [-80, 6, 90], fov: 50 });
      await M.secs(0.5);
    },
  },
};

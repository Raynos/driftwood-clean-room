// The story runner: a player who plays the main quest from a fresh save by real input only.
//
// It READS the game through window.__dw (where the quest marker is, who is hostile, what the
// prompt says) and ACTS only through DOM events the game's own input layer listens to:
//   phone   - touch PointerEvents: a floating stick on the left, taps on the HUD buttons, taps on
//             the dialog options and the death card
//   desktop - KeyboardEvents (WASD, Shift, E, Space, C, R, X, Z, digits) and mouse PointerEvents on
//             the action bar
// No teleports, no flags, no __dw writes, no P.step hooks, no camera writes. Observers only:
// bus.on() listeners that log what happens.
//
// Eval once per page load (tools/storyrun.sh does it): window.__layout = 'phone' | 'desktop' first.
// Status lives in window.__sr; the shell polls it for screenshots, the log and where it stuck.
(() => {
  if (window.__sr && window.__sr.iv) { clearInterval(window.__sr.iv); clearInterval(window.__sr.iv2); }
  const D = window.__dw, g = D.game, q = g.quests, P = g.player, S = g.systems, pr = g.progress;
  const MAIN = D.defs.main, PLACES = D.defs.places;
  const LAYOUT = window.__layout === 'desktop' ? 'desktop' : 'phone';
  const t0 = performance.now();
  const SR = (window.__sr = {
    layout: LAYOUT, log: [], shots: [], shotReq: null, shotAck: null, done: false, ending: false, stuck: null,
    deaths: 0, wantDeath: true, kills: 0, state: '', step: '', stepT: 0, notes: [], iv: 0,
  });
  const wall = () => Math.round((performance.now() - t0) / 1000);
  SR.gOff = (window.__srCarry && window.__srCarry.gameT) ? window.__srCarry.gameT - g.time : 0; // game time played before a lost browser
  const gt = () => Math.round(g.time + SR.gOff);
  const say = (s) => { SR.log.push(`[game ${gt()}s | wall ${wall()}s] ${s}`); };
  const note = (s) => { if (!SR.notes.includes(s)) { SR.notes.push(s); say('NOTE ' + s); } };

  // ------------------------------------------------------------------ input: DOM events only
  const W = innerWidth, H = innerHeight;
  const vis = (el) => !!el && el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden';
  const btnEl = (name) => [...document.querySelectorAll(`[data-btn="${name}"]`)].find(vis) || null;
  const center = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const pev = (type, target, x, y, id, ptype, button = 0) =>
    target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: id, pointerType: ptype, isPrimary: id === 11, clientX: x, clientY: y, button, buttons: type === 'pointerup' ? 0 : 1, width: 20, height: 20, pressure: type === 'pointerup' ? 0 : 0.5 }));
  const kev = (type, code, key) => window.dispatchEvent(new KeyboardEvent(type, { bubbles: true, cancelable: true, code, key: key ?? code }));
  const KEY = { interact: 'KeyE', jump: 'Space', dodge: 'KeyC', potion: 'KeyR', whistle: 'KeyX', dive: 'KeyZ', skill: 'KeyQ', heavy: 'KeyV', barrel: 'KeyG', map: 'KeyM', menu: 'Escape' };
  let pid = 40;
  const IN = {
    stickOn: false, sx: 0, sy: 0, keys: new Set(),
    /** hold the stick at (x right, y forward), each -1..1; (0,0) lets go */
    stick(x, y) {
      const m = Math.hypot(x, y);
      if (LAYOUT === 'desktop') {
        const want = new Set();
        if (m > 0.05) {
          const nx = x / m, ny = y / m;
          if (ny > 0.38) want.add('KeyW'); if (ny < -0.38) want.add('KeyS');
          if (nx > 0.38) want.add('KeyD'); if (nx < -0.38) want.add('KeyA');
          if (m > 0.93) want.add('ShiftLeft');
        }
        for (const k of [...IN.keys]) if (!want.has(k)) { kev('keyup', k); IN.keys.delete(k); }
        for (const k of want) if (!IN.keys.has(k)) { kev('keydown', k); IN.keys.add(k); }
        return;
      }
      const ox = W * 0.2, oy = H * 0.8, R = Math.min(W, H) * 0.13;
      if (m < 0.05) { if (IN.stickOn) { pev('pointerup', document, ox, oy, 11, 'touch'); IN.stickOn = false; } return; }
      if (IN.stickOn && g.input.stickId !== 11) { pev('pointerup', document, ox, oy, 11, 'touch'); IN.stickOn = false; } // the game dropped it (a menu, a cut-scene)
      if (!IN.stickOn) {
        const el = document.elementFromPoint(ox, oy) || document.body;
        pev('pointerdown', el, ox, oy, 11, 'touch'); IN.stickOn = true;
      }
      const k = Math.min(1, m) / m;
      pev('pointermove', document, ox + x * k * R, oy - y * k * R, 11, 'touch');
    },
    /** tap a HUD button the way a thumb or a mouse does */
    tap(name, hold = 60) {
      if (LAYOUT === 'desktop' && KEY[name]) { kev('keydown', KEY[name]); setTimeout(() => kev('keyup', KEY[name]), hold); return true; }
      const el = btnEl(name);
      if (!el) { note(`no visible '${name}' button`); return false; }
      const [x, y] = center(el), id = ++pid;
      if (LAYOUT === 'desktop') { pev('pointerdown', el, x, y, 1, 'mouse'); setTimeout(() => pev('pointerup', window, x, y, 1, 'mouse'), hold); }
      else { pev('pointerdown', el, x, y, id, 'touch'); setTimeout(() => pev('pointerup', el, x, y, id, 'touch'), hold); }
      return true;
    },
    /** hold a button down (true) or let it go (false) */
    held: new Map(),
    hold(name, on) {
      if (!!IN.held.get(name) === on) return;
      if (LAYOUT === 'desktop' && (KEY[name] || name === 'up')) { const k = name === 'up' ? 'Space' : KEY[name]; kev(on ? 'keydown' : 'keyup', k); IN.held.set(name, on); return; }
      const el = btnEl(name);
      if (on) { if (!el) { note(`no visible '${name}' button to hold`); return; } const [x, y] = center(el), id = ++pid; pev('pointerdown', el, x, y, id, 'touch'); IN.held.set(name, { el, x, y, id }); }
      else { const h = IN.held.get(name); pev('pointerup', h.el, h.x, h.y, h.id, 'touch'); IN.held.set(name, false); }
    },
    /** tap a DOM element (dialog option, death card button) */
    click(el) {
      const [x, y] = center(el), id = ++pid, ty = LAYOUT === 'desktop' ? 'mouse' : 'touch';
      pev('pointerdown', el, x, y, id, ty); pev('pointerup', el, x, y, id, ty);
      el.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
    },
    key(code) { kev('keydown', code); setTimeout(() => kev('keyup', code), 50); },
    /** turn the view: a drag on the right half (phone); nothing on desktop (the camera follows) */
    look(dx, dy = 0) {
      if (LAYOUT === 'desktop') {
        // the mouse under pointer lock (the shell clicks the canvas for real to take the lock: SR.lockReq)
        if (!g.input.pointerLocked) { SR.lockReq = true; return; }
        const n = Math.max(1, Math.round(Math.hypot(dx, dy) / 20));
        for (let i = 0; i < n; i++) document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementX: dx / n, movementY: dy / n }));
        return;
      }
      const x0 = W * 0.75, y0 = H * 0.45, id = 31;
      pev('pointerdown', document.elementFromPoint(x0, y0) || document.body, x0, y0, id, 'touch');
      const n = Math.max(1, Math.round(Math.hypot(dx, dy) / 20));
      for (let i = 1; i <= n; i++) pev('pointermove', document, x0 + (dx * i) / n, y0 + (dy * i) / n, id, 'touch');
      pev('pointerup', document, x0 + dx, y0 + dy, id, 'touch');
    },
    /** swing the camera by about `rad` (phone: a drag on the look pad; 20 px steps turn ~0.0113 rad a pixel) */
    turn(rad) {
      if (LAYOUT === 'desktop') { const px = Math.max(-400, Math.min(400, -rad / 0.0023)); if (Math.abs(px) > 4) IN.look(px); return; }
      const px = Math.max(-170, Math.min(170, -rad / 0.0113)); if (Math.abs(px) > 8) IN.look(px);
    },
    /** tilt the camera toward a pitch (radians, negative looks down) */
    tilt(want) {
      const d = want - g.cam.pitch;
      if (Math.abs(d) < 0.08) return;
      if (LAYOUT === 'desktop') IN.look(0, Math.max(-200, Math.min(200, -d / 0.0023)));
      else IN.look(0, Math.max(-150, Math.min(150, -d / (0.0113 * 0.85))));
    },
    release() { IN.stick(0, 0); for (const [n, v] of IN.held) if (v) IN.hold(n, false); },
  };
  SR.IN = IN; SR.steer = (...a) => steer(...a);

  // ------------------------------------------------------------------ reading the world
  const mainView = () => {
    const views = q.quests();
    // a side quest instead of the story (tools/bots/sides.mjs): the same player, sent to one giver
    if (window.__sideQuest) { const v = views.find((x) => x.id === window.__sideQuest); return v && v.state === 'done' ? null : { def: q.defMap.get(window.__sideQuest), v: v || null }; }
    for (const d of MAIN) { const v = views.find((x) => x.id === d.id); if (!v || v.state !== 'done') return { def: d, v: v || null }; }
    return null;
  };
  const qstate = (id) => q.questState(id);
  const npcPos = (id) => { const n = q.npcs.find((x) => x.id === id); return n && n.pos; };
  const iaPos = (id) => { const n = q.interactables.find((x) => x.id === id); return n && n.pos; };
  const place = (id) => PLACES.find((p) => p.id === id);
  const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

  // ------------------------------------------------------------------ steering
  // world direction -> the stick, through the camera (src/game/camera.ts moveDir, inverted)
  const stickFor = (wx, wz) => { const s = Math.sin(g.cam.yaw), c = Math.cos(g.cam.yaw); return [-c * wx + s * wz, s * wx + c * wz]; };
  const nav = { last: P.pos.clone(), lastT: 0, stuckN: 0, veer: 0, veerT: 0, hop: false };
  function steer(tx, tz, { r = 0.8, sprint = true, ty, careful = false } = {}) {
    const dx = tx - P.pos.x, dz = tz - P.pos.z, d = Math.hypot(dx, dz);
    if (d < r) { IN.stick(0, 0); return true; }
    let yaw = Math.atan2(dx, dz);
    nav.lastT += TICK;
    if (nav.lastT >= 1.1) {
      if (P.pos.distanceTo(nav.last) < 0.35 && P.mode !== 'sail') { nav.stuckN++; nav.hop = true; if (!careful || nav.stuckN > 3) { nav.veer = (nav.stuckN % 2 ? 1 : -1) * (0.9 + 0.3 * (nav.stuckN % 3)); nav.veerT = careful ? 0.5 : 1.3; } }
      else if (P.pos.distanceTo(nav.last) > 2) nav.stuckN = 0;
      nav.last.copy(P.pos); nav.lastT = 0;
    }
    if (nav.veerT > 0) { nav.veerT -= TICK; yaw += nav.veer; }
    // keep the camera behind the hero's heading (a player swings the view to see where they go)
    nav.camT = (nav.camT || 0) - TICK;
    if (nav.camT <= 0 && P.mode !== 'scripted') {
      let diff = Math.atan2(dx, dz) - g.cam.yaw; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      if (Math.abs(diff) > 0.8) { IN.turn(diff * 0.85); nav.camT = 1.2; } else nav.camT = 0.4;
    }
    const [sx, sy] = stickFor(Math.sin(yaw), Math.cos(yaw));
    const mag = careful ? 0.8 : sprint && d > 8 ? 1 : 0.85;
    IN.stick(sx * mag, sy * mag);
    if (nav.hop) { nav.hop = false; IN.tap('jump'); }
    // swimming: up (jump held) or down (the down button; on desktop the view tilts down) to the target's height
    swimVert(P.mode === 'swim' && ty !== undefined ? ty - P.pos.y : 0, d);
    return false;
  }

  function swimVert(dy, flat) {
    const up = dy > 1, down = dy < -1.5;
    IN.hold('jump', up);
    IN.hold(LAYOUT === 'desktop' ? 'dive' : 'down', down && P.mode === 'swim'); // desktop: Z dives while swimming
  }
  const SEA = D.world.sea, TER = D.world.terrain;
  /** a point in open water: under the surface, or on the sea with no land under it */
  const wet = (t) => { const sf = SEA.surfaceAt(t.x, t.z); return sf > -1e9 && (t.y < sf - 1.2 || TER.upperAt(t.x, t.z) < sf - 2.5) && t.y > -78; };
  /** the bearing with the most open water round the boat, 30 m out */
  function openWater() {
    let best = null, far = -1;
    for (let a = 0; a < 6.28; a += 0.26) { let r = 0; while (r < 60 && TER.upperAt(P.pos.x + Math.sin(a) * (r + 3), P.pos.z + Math.cos(a) * (r + 3)) < SEA.level - 2.5) r += 3; if (r > far) { far = r; best = { x: P.pos.x + Math.sin(a) * 30, z: P.pos.z + Math.cos(a) * 30 }; } }
    return best;
  }
  /** to a point in the sea: sail near (when it is far), step off over it, swim to it */
  function goSea(t, r) {
    const flat = Math.hypot(t.x - P.pos.x, t.z - P.pos.z);
    const ty = Math.min(t.y, SEA.surfaceAt(t.x, t.z) - 0.6);
    if (S.sailing) {
      if (flat < 10) { IN.stick(0, 0); if (useT <= 0) { IN.tap('interact'); useT = 1.5; say('over the spot: over the side'); } return false; }
      SR.leg = 'sail to the spot';
      // nose on the land and no way on for 3 s: hard about for a moment, as anyone at a tiller does
      R.gr = R.gr || { x: P.pos.x, z: P.pos.z, t: g.time, off: 0 };
      if (Math.hypot(P.pos.x - R.gr.x, P.pos.z - R.gr.z) > 4) Object.assign(R.gr, { x: P.pos.x, z: P.pos.z, t: g.time });
      else if (g.time - R.gr.t > 3 && g.time > R.gr.off) { R.gr.off = g.time + 4; R.gr.t = g.time + 4; R.gr.way = openWater(); }
      if (g.time < R.gr.off && R.gr.way) { SR.state = 'turning her about'; steer(R.gr.way.x, R.gr.way.z, { r: 1 }); return false; }
      // the lane the tracker's arrow follows bends round the isles between
      const W = D.hud.ways, L = W && W.legs && W.legs[0], tq = q.tracked(), mv = mainView();
      if (L && L.kind === 'sail' && tq && mv && tq.id === mv.def.id && flat > 40) steer(W.aim.x, W.aim.z, { r: 2 }); else steer(t.x, t.z, { r: 6 });
      return false;
    }
    if (P.mode === 'swim' || flat < 30 || !pr.has('boat')) {
      SR.leg = 'swim'; if (flat < r && Math.abs(ty - P.pos.y) < 2) { IN.stick(0, 0); swimVert(0, 0); return true; }
      steer(t.x, t.z, { r: Math.min(r, 1), ty, sprint: flat > 6 }); return false;
    }
    SR.leg = 'board for the spot'; boardBoat(null); return false;
  }

  // ------------------------------------------------------------------ routes (src/world/ways.ts, read only)
  // The route graph the quest tracker uses: trails, stairs, ziplines, lifts, risers, vents, sea lanes.
  // A player who knows the map; the bot still walks every metre of it.
  const R = { ways: null, legs: null, key: '', i: 0, pi: 0, t: 0, wait: 0, sail: '' };
  SR.R = R; R.footBlock = (window.__srCarry && window.__srCarry.footBlock) || []; R.wedges = (window.__srCarry && window.__srCarry.wedges) || [];
  SR.ready = (async () => {
    try {
      // the HUD's own, once the walk map is baked
      for (let k = 0; k < 1200 && !D.hud.ways; k++) await new Promise((r) => setTimeout(r, 100));
      R.ways = D.hud.ways.ways;
      say(`route graph: ${R.ways.spots.length} spots, ${R.ways.ways.length} ways`);
    } catch (err) { say('no route graph (' + err + '); steering straight'); }
  })();
  const routeOpts = () => ({ boat: pr.has('boat'), flag: (f) => q.flag(f), sailing: S.sailing, bell: pr.has('divingBell') });
  /** the route to a point, with the climb onto a build (a deck, the lookout) the graph's walk check misses */
  function planRoute(t) {
    const W = R.ways;
    let legs = W.route(P.pos, P.pos.clone().set(t.x, t.y, t.z), routeOpts());
    const layer = t.y < -80 ? 'deep' : 'surface';
    const land = W.landAt(t.x, t.z, layer);
    if (t.y - land > 2.2) {
      const stair = W.ways.find((w) => w.kind === 'stair' && w.to.built && Math.hypot(w.to.pos.x - t.x, w.to.pos.z - t.z) < 9 && Math.abs(w.to.pos.y - t.y) < 3);
      if (stair && !(Math.hypot(P.pos.x - stair.to.pos.x, P.pos.z - stair.to.pos.z) < 9 && Math.abs(P.pos.y - stair.to.pos.y) < 2)) {
        const climb = { way: stair, kind: 'stair', from: stair.from, to: stair.to, reversed: false, cost: 0, path: stair.path };
        const head = W.onLeg(climb, P.pos) && P.pos.y > stair.from.pos.y - 1 ? [] : W.route(P.pos, stair.from.pos, routeOpts()) || [];
        legs = [...head, climb];
      }
    }
    return legs;
  }
  /** A* over the ground in 2 m cells, every step no steeper than the hero can walk (50 degrees, kept to 45) */
  function footPath(t, relaxed = false, C = 2) {
    // the game's own walk map first: the way its trail and arrow show
    const map = R.ways && R.ways.map, seen = map && !R.footBlock.length && map.path(P.pos, t, 900, true);
    if (seen) return seen.pts;
    const fine = C === 1; // 1 m cells: a narrow gorge floor the 2 m cells straddle
    const T = D.world.terrain, deep = P.pos.y < CEIL;
    const h = (x, z) => { const v = deep ? T.lowerAt(x, z) : T.upperAt(x, z); return Number.isFinite(v) ? v : null; };
    const pad = fine ? 60 : 80;
    const x0 = Math.min(P.pos.x, t.x) - pad, z0 = Math.min(P.pos.z, t.z) - pad;
    const nx = Math.ceil((Math.abs(t.x - P.pos.x) + 2 * pad) / C), nz = Math.ceil((Math.abs(t.z - P.pos.z) + 2 * pad) / C);
    if (nx * nz > 60000) return null;
    const H = new Float32Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const v = h(x0 + i * C, z0 + j * C); H[j * nx + i] = v === null || (!deep && v < SEA.level - 0.6) ? NaN : v; }
    // how sheer the ground is round a cell: rims of gorges score high
    const RG = new Float32Array(nx * nz).fill(-1);
    const rough = (k) => { if (RG[k] >= 0) return RG[k]; const i = k % nx, j = (k / nx) | 0, h0 = H[k]; let m = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const i2 = i + di, j2 = j + dj; if (i2 < 0 || j2 < 0 || i2 >= nx || j2 >= nz) continue; const v = H[j2 * nx + i2]; if (!Number.isNaN(v)) m = Math.max(m, Math.abs(v - h0)); } return (RG[k] = Math.max(0, m - 1.6)); };
    const cell = (x, z) => [Math.max(0, Math.min(nx - 1, Math.round((x - x0) / C))), Math.max(0, Math.min(nz - 1, Math.round((z - z0) / C)))];
    const [si, sj] = cell(P.pos.x, P.pos.z), [ti, tj] = cell(t.x, t.z);
    const N = nx * nz, gS = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), shut = new Uint8Array(N);
    const open = [[0, sj * nx + si]]; gS[sj * nx + si] = 0;
    const goal = tj * nx + ti, hd = (k) => Math.hypot((k % nx) - ti, ((k / nx) | 0) - tj) * C;
    let best = sj * nx + si, bestH = hd(best), n = 0;
    while (open.length && n++ < 60000) {
      let m = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[m][0]) m = k;
      const [, c] = open[m]; open[m] = open[open.length - 1]; open.pop();
      if (shut[c]) continue; shut[c] = 1;
      if (hd(c) < bestH) { bestH = hd(c); best = c; }
      if (c === goal) break;
      const ci = c % nx, cj = (c / nx) | 0, hc = H[c];
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const i2 = ci + di, j2 = cj + dj; if (i2 < 0 || j2 < 0 || i2 >= nx || j2 >= nz) continue;
        const k = j2 * nx + i2, hk = H[k]; if (shut[k] || Number.isNaN(hk)) continue;
        if (!relaxed && !fine && rough(k) > 2.6 && Math.hypot(i2 - si, j2 - sj) > 3 && Math.hypot(i2 - ti, j2 - tj) > 3) continue; // sheer ground: gorge walls and the V of a gorge floor, where the body wedges
        const run = Math.hypot(di, dj) * C; const rise = Number.isNaN(hc) ? 0 : hk - hc; if (rise > run * (relaxed ? 1.19 : fine ? 1.15 : 1.1)) continue; // too steep to climb (the body takes 50 degrees)
        if (Math.hypot(x0 + i2 * C - P.pos.x, z0 + j2 * C - P.pos.z) > 2.5 && R.footBlock.some((b) => Math.hypot(x0 + i2 * C - b.x, z0 + j2 * C - b.z) < 3)) continue; // where we stuck before
        if (!relaxed && (fine ? rise < -3 : rise < -run * 1.4)) continue; // no stepping off into a gorge (they wedge you)
        const ng = gS[c] + run + Math.abs(rise) * 0.5 + Math.max(0, rise - run * 0.6) * 12 + (fine ? 0 : rough(k) * 6); // steep climbs and gorge rims only when there is no other way
        if (ng < gS[k]) { gS[k] = ng; from[k] = c; open.push([ng + hd(k), k]); }
      }
    }
    R.footDbg = { bestH: Math.round(bestH), n, best: [Math.round(x0 + (best % nx) * C), Math.round(z0 + ((best / nx) | 0) * C)] };
    // down in a gorge: out along its floor on 1 m cells, then up at the body's steepest
    if (bestH > 6) return fine ? footPath(t, true) : relaxed ? null : footPath(t, false, 1);
    const out = []; for (let k = best; k >= 0; k = from[k]) out.push({ x: x0 + (k % nx) * C, z: z0 + ((k / nx) | 0) * C });
    out.reverse(); out.push({ x: t.x, z: t.z });
    return out;
  }
  SR.footPath = footPath;
  /** out of a gorge: pick the wall whose steepest 2 m step over the next 14 m is least, sprint at it and jump */
  function climbOut() {
    const T = D.world.terrain, deep = P.pos.y < CEIL, h = (x, z) => (deep ? T.lowerAt(x, z) : T.upperAt(x, z));
    if (!R.climbOut) {
      let best = null;
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) {
        const sx = Math.sin(a), sz = Math.cos(a); let worst = 0, prev = h(P.pos.x, P.pos.z), top = prev;
        for (let r = 2; r <= 14; r += 2) { const v = h(P.pos.x + sx * r, P.pos.z + sz * r); worst = Math.max(worst, v - prev); prev = v; top = Math.max(top, v); }
        if (top - h(P.pos.x, P.pos.z) < 6) continue; // not a way up
        if (!best || worst < best.worst) best = { a, worst, x: P.pos.x + sx * 14, z: P.pos.z + sz * 14, y0: P.pos.y };
      }
      if (!best) return false;
      R.climbOut = { ...best, t: g.time }; say(`climbing out of the gorge toward ${Math.round(best.x)},${Math.round(best.z)} (steepest step ${best.worst.toFixed(1)} m)`);
    }
    const c = R.climbOut;
    if (P.pos.y > c.y0 + 7 || g.time - c.t > 25) { say(P.pos.y > c.y0 + 7 ? 'out of the gorge' : 'could not climb out of the gorge'); R.footBlock.length = 0; R.wedges.length = 0; R.climbOut = null; R.foot = null; return false; }
    SR.state = 'climbing out of the gorge'; steer(c.x, c.z, { r: 0.5, sprint: true });
    if ((R.jumpT = (R.jumpT || 0) - TICK) <= 0 && P.mode === 'ground') { IN.tap('jump'); R.jumpT = 0.5; }
    return true;
  }
  const nm = (sp) => (sp && (sp.name || sp.id)) || 'here';
  const legName = (l) => l ? `${l.kind} ${nm(l.from)} -> ${nm(l.to)}` : 'walk';
  /** go to a point by the route graph; true when there */
  function goTo(t, { r = 1.2, sprint = true } = {}) {
    if (R.upTo && t !== R.upTo) { if (P.pos.y > CEIL) R.upTo = null; else return goTo(R.upTo, { r: 2 }); }
    // Maelstrom Keep: its curtain wall (r 20.5) has one gate, to the south-west by the quay; the graph walks through the wall
    { const K = { x: 140, z: -145 }, rp = Math.hypot(P.pos.x - K.x, P.pos.z - K.z), rt = Math.hypot(t.x - K.x, t.z - K.z);
      if (Math.abs(P.pos.y + 120) < 4 && (rp < 20 ? rt > 21 : rp < 34 && rt < 20)) {
        const s = -Math.SQRT1_2, inner = { x: K.x + s * 16, z: K.z + s * 16 }, outer = { x: K.x + s * 25, z: K.z + s * 25 };
        const w = rp < 20 ? (Math.hypot(P.pos.x - inner.x, P.pos.z - inner.z) > 2.5 && !R.gateIn ? inner : (R.gateIn = true, outer)) : (Math.hypot(P.pos.x - outer.x, P.pos.z - outer.z) > 2.5 && !R.gateOut ? outer : (R.gateOut = true, inner));
        SR.leg = 'through the Keep gate'; steer(w.x, w.z, { r: 0.8 }); return false;
      }
      R.gateIn = R.gateOut = false;
      // outside the wall on the mesa: walk round it at r 25 until the way out is straight
      const cur = R.legs && R.legs[R.i], dst = cur && cur.kind === 'walk' ? cur.path[cur.path.length - 1] : t;
      if (Math.abs(P.pos.y + 120) < 4 && rp >= 20 && rp < 30 && Math.hypot(dst.x - K.x, dst.z - K.z) > 21) {
        const ap = Math.atan2(P.pos.x - K.x, P.pos.z - K.z), ad = Math.atan2(dst.x - K.x, dst.z - K.z);
        let da = ad - ap; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
        if (Math.abs(da) > 0.35) { const a = ap + Math.sign(da) * 0.3; SR.leg = 'round the Keep wall'; steer(K.x + Math.sin(a) * 25, K.z + Math.cos(a) * 25, { r: 0.8 }); return false; }
        if (cur && cur.kind === 'walk') { SR.leg = 'from the Keep wall'; steer(dst.x, dst.z, { r: 1 }); if (Math.hypot(dst.x - P.pos.x, dst.z - P.pos.z) < 2) R.i++; return false; }
      } }
    const flatD = Math.hypot(t.x - P.pos.x, t.z - P.pos.z);
    if (flatD < r && Math.abs((t.y ?? P.pos.y) - P.pos.y) < 3.5) { IN.stick(0, 0); return true; }
    if (P.pos.y > -78 && wet(t)) return goSea(t, r);
    if (!R.ways) return steer(t.x, t.z, { r, sprint, ty: t.y });
    const key = `${Math.round(t.x)},${Math.round(t.z)}`;
    R.t -= TICK;
    const cur = R.legs && R.legs[R.i];
    if (key === R.key && cur && R.t <= 0 && cur.kind !== 'sail' && R.ways.onLeg(cur, P.pos)) R.t = 3; // on a leg: keep to it
    if (key !== R.key || !R.legs || R.t <= 0) {
      const legs = planRoute(t);
      const nk = (legs || []).map((l) => l.way.id).join('|');
      if (key !== R.key || nk !== R.legIds) { R.i = 0; R.pi = 1; if (legs && legs.length) say(`route to ${key}: ${legs.map(legName).join(' / ')}`); }
      R.legs = legs || []; R.key = key; R.legIds = nk; R.t = 6;
      // pulled off the way by a fight (the same legs, but no longer on the one in hand): from its start again
      { const c = R.legs[R.i]; if (R.i > 0 && c && (c.kind === 'stair' || c.kind === 'trail') && !R.ways.onLeg(c, P.pos) && Math.hypot(c.from.pos.x - P.pos.x, c.from.pos.z - P.pos.z) > 3) { R.i = 0; R.pi = 1; } }
    }
    // a sea lane ahead and the boat at hand (or we are already in the water): get aboard first
    const k = R.legs.findIndex((l, j) => j >= R.i && l.kind === 'sail');
    if (k >= 0 && P.mode === 'ride') {
      // on Skimmer (a whistle in the water calls her once she is yours): ride her across instead
      const L = R.legs[k].path, l1 = R.legs[k].to.landing || L[L.length - 2];
      SR.leg = 'ride Skimmer for ' + R.legs[k].to.name; SR.state = `riding Skimmer ${Math.round(Math.hypot(l1.x - P.pos.x, l1.z - P.pos.z))}m`;
      if (Math.hypot(l1.x - P.pos.x, l1.z - P.pos.z) < 12) { R.i = k + 1; IN.tap('interact'); return false; }
      steer(l1.x, l1.z, { r: 3 }); return false;
    }
    if (k >= 0 && !S.sailing && R.sail !== 'sailing') {
      const b = S.boat, bd = b ? Math.hypot(b.pos.x - P.pos.x, b.pos.z - P.pos.z) : 1e9;
      // (the boat overhead counts only up on the sea: down in the Deep under her, the lift or riser comes first)
      if (k === R.i || P.mode === 'swim' || (bd < 40 && Math.abs(b.pos.y - P.pos.y) < 15)) { R.i = k; SR.leg = legName(R.legs[k]) + ' (boarding)'; boardBoat(R.legs[k].from.landing || R.legs[k].path[1]); return false; }
    }
    const leg = R.legs[R.i];
    if (!leg && t.y < CEIL - 10 && descend(t)) return false;
    if (!leg && t.y > CEIL && P.pos.y < CEIL - 2 && P.mode !== 'swim') {
      // in the Deep for a place above: to the foot of the riser that comes up nearest it, and ride it up
      const outOf = (f) => R.ways.spots.find((s) => s.id === f.id.replace(':foot', ':out'));
      const feet = R.ways.spots.filter((s) => /^riser_.*:foot$/.test(s.id) && outOf(s));
      const f = feet.sort((a, c) => (d2(a.pos, P.pos) + d2(outOf(a).pos, t)) - (d2(c.pos, P.pos) + d2(outOf(c).pos, t)))[0];
      if (f) {
        SR.leg = `up ${f.name || f.id}`;
        if (Math.hypot(f.pos.x - P.pos.x, f.pos.z - P.pos.z) > 1.2) { const save = R.legs; R.legs = []; const done = goTo({ x: f.pos.x, y: f.pos.y, z: f.pos.z }, { r: 1 }); R.legs = save; return done && false; }
        IN.stick(0, 0); SR.state = 'riding the riser up'; return false;
      }
    }
    if (!leg) {
      // down in a gorge where we wedged before: scramble straight up the gentlest wall, jumping
      if (P.mode !== 'swim' && (R.climbOut || R.wedges.some((b) => Math.hypot(b.x - P.pos.x, b.z - P.pos.z) < 6)) && climbOut()) return false;
      // no way in the graph: walk the ground itself, on a path that keeps to slopes a hero can climb
      if (P.mode !== 'swim' && flatD > 6) {
        if (!R.foot || R.foot.key !== key || g.time > R.foot.until) { let fp = R.footBlock.some((b) => Math.hypot(b.x - P.pos.x, b.z - P.pos.z) < 10) ? footPath(t, false, 1) : footPath(t);
          if (!fp && R.footBlock.length) { R.footBlock.length = 0; say('no footpath round the places we stuck: try them again'); fp = footPath(t, false, 1); }
          R.foot = { key, path: fp, pi: 1, until: g.time + 10 }; if (fp) say(`footpath to ${key}: ${fp.length} steps`); }
        const fp = R.foot.path;
        if (fp && fp.length > 1) {
          while (R.foot.pi < fp.length - 1 && Math.hypot(fp[R.foot.pi].x - P.pos.x, fp[R.foot.pi].z - P.pos.z) < 2.2) R.foot.pi++;
          const w = fp[R.foot.pi]; SR.leg = 'footpath';
          // no headway for 8 s: the ground is not what the height map says here; plan round it
          const F = R.foot; if (!F.mark || Math.hypot(P.pos.x - F.mark.x, P.pos.z - F.mark.z) > 2) F.mark = { x: P.pos.x, z: P.pos.z, t: g.time };
          else if (g.time - F.mark.t > 8) { R.footBlock.push({ x: w.x, z: w.z }); if (R.footBlock.length > 40) R.footBlock.shift(); say(`footpath blocked near ${Math.round(w.x)},${Math.round(w.z)}; round it`); F.until = 0; F.mark = null; }
          // no headway for 2 s: hop along, as a player does in the V of a gorge floor where walking wedges the body
          const hop = F.mark && g.time - F.mark.t > 2;
          if (hop && Math.random() < 0.3) IN.tap('jump');
          steer(w.x, w.z, { r: 0.5, sprint, careful: !hop }); return false;
        }
      }
      SR.leg = 'walk'; return steer(t.x, t.z, { r, sprint, ty: t.y });
    }
    SR.leg = legName(leg);
    return followLeg(leg, t) && false;
  }
  /** the heading with the most room at knee and chest height (physics rays: what the height map leaves out) */
  function openSide() {
    const ph = P.physics; let best = 0, room = -1;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a);
      const h1 = ph.raycast(P.pos.x, P.pos.y + 0.4, P.pos.z, dx, 0, dz, 6), h2 = ph.raycast(P.pos.x, P.pos.y + 1.2, P.pos.z, dx, 0, dz, 6);
      const r = Math.min(h1 ? h1.dist : 6, h2 ? h2.dist : 6); if (r > room) { room = r; best = a; }
    }
    return best;
  }
  function nextLeg() { R.i++; R.pi = 1; R.wait = 0; R.rode = false; R.legFoot = null; R.legMark = null; }
  function followLeg(leg, t) {
    const path = leg.path, end = path[path.length - 1];
    if (leg.kind === 'sail') return sailLeg(leg);
    if (leg.kind === 'vent' || leg.kind === 'riser') {
      // a hot vent (or a riser): stand in the column, ride it up, then steer out for the next ledge and glide
      const col = path[1], top = col.y;
      const inCol = Math.hypot(P.pos.x - col.x, P.pos.z - col.z) < 1.3;
      if (P.mode === 'ground' && Math.hypot(P.pos.x - end.x, P.pos.z - end.z) < 3 && Math.abs(P.pos.y - end.y) < 3) { nextLeg(); return; }
      // glided onto the ledge's own vent and it carried us on up: that ledge is passed, ride on to the next
      if (R.rode && P.mode !== 'ground' && Math.hypot(P.pos.x - end.x, P.pos.z - end.z) < 3 && P.pos.y > end.y - 1) { const nx = R.legs[R.i + 1]; if (nx && nx.kind === leg.kind) { nextLeg(); R.rode = true; return; } }
      if (P.inUpdraft || (inCol && P.pos.y > path[0].y + 1.5)) {
        if (leg.kind === 'riser' && P.mode === 'swim') { SR.state = 'out of the riser, up to the air'; IN.stick(0, 0); IN.hold(LAYOUT === 'desktop' ? 'dive' : 'down', false); IN.hold('jump', true); R.rode = true; return; }
        if (P.pos.y < top - (leg.kind === 'riser' ? 1 : 9)) {
          SR.state = `riding the ${leg.kind} ${Math.round(P.pos.y)}/${Math.round(top)}`; R.rode = true;
          // hold the middle of the column: a small push back whenever it drifts
          const ox = col.x - P.pos.x, oz = col.z - P.pos.z, off = Math.hypot(ox, oz);
          if (off > 0.45) { const k = off > 0.9 ? 0.75 : 0.35; const [sx, sy] = stickFor(ox / off, oz / off); IN.stick(sx * k, sy * k); } else IN.stick(0, 0);
          return;
        }
      }
      // pushed out of the column (a storm's wind) below the height a glide needs: back in, not off toward a ledge out of reach
      const offC = Math.hypot(col.x - P.pos.x, col.z - P.pos.z);
      if (R.rode && P.mode === 'air' && P.pos.y < top - 9 && P.pos.y < end.y + 8 && offC < 8) { SR.state = 'back into the vent column'; steer(col.x, col.z, { r: 0.3, sprint: false }); return; }
      if (R.rode || P.pos.y > path[0].y + 3) { SR.state = `gliding for ${nm(leg.to)}`; steer(end.x, end.z, { r: 0.8, sprint: false }); if (P.mode === 'ground' || P.mode === 'swim') R.rode = false; return; }
      SR.state = `into the ${leg.kind} column`; steer(col.x, col.z, { r: 0.35, sprint: false, careful: true });
      return;
    }
    if (['zip', 'lift'].includes(leg.kind)) {
      // a ride: get to its start, use it, let it carry you
      if (P.mode === 'zip' || P.mode === 'ride' || P.mode === 'scripted' || P.mode === 'air' && R.wait > 0) { IN.stick(0, 0); R.wait += TICK; return; }
      if (R.wait > 0 && Math.hypot(P.pos.x - end.x, P.pos.z - end.z) < 12) { nextLeg(); return; }
      if (Math.hypot(P.pos.x - path[0].x, P.pos.z - path[0].z) > 2.5) { steer(path[0].x, path[0].z, { r: 1.5, ty: path[0].y }); return; }
      IN.stick(0, 0);
      const pp = prompt(), wid = leg.way.id.replace(/^lift_/, '');
      if (pp && pp.kind === 'use' && (pp.id.includes(wid) || wid.includes(pp.id))) { if (useT <= 0) { IN.tap('interact'); R.wait = 0.01; useT = 1.5; } }
      else {
        R.noPrompt = (R.noPrompt || 0) + TICK;
        steer(path[0].x + Math.sin(R.noPrompt * 2) * 1.2, path[0].z + Math.cos(R.noPrompt * 2) * 1.2, { r: 0.3 });
        // no prompt where the way starts: a finding; leave it out of this run's routes (our own copy of the graph)
        if (R.noPrompt > 4) { note(`FINDING no prompt at the start of ${legName(leg)} (${leg.way.id}) at ${[path[0].x, path[0].y, path[0].z].map((n) => n.toFixed(1))}`); leg.way.gate = 'storyrun_unusable'; R.noPrompt = 0; R.t = 0; R.legs = null; }
      }
      return;
    }
    // walk, trail, stair, swim, glide: along the line, point by point
    if (Math.hypot(P.pos.x - end.x, P.pos.z - end.z) < 2.2 && Math.abs(P.pos.y - end.y) < 3) { R.legFoot = null; nextLeg(); return; }
    // ashore from a swim but held under a bank too steep to climb for 6 s: walk the ground up to the
    // leg's end on slopes a hero can climb (the line's own way out of the water is a wall here)
    // (and a walk whose straight line crosses ground the feet can't: a dip or gorge on the Deep floor)
    if ((leg.kind === 'swim' || leg.kind === 'walk') && P.mode !== 'swim') {
      const M = R.legMark; if (!M || Math.hypot(P.pos.x - M.x, P.pos.z - M.z) > 2) R.legMark = { x: P.pos.x, z: P.pos.z, t: g.time };
      else if (g.time - M.t > 6 && !R.legFoot) { const fp = footPath(end, false, 1); if (fp) { R.legFoot = { path: fp, pi: 1, until: g.time + 60 }; say(`no headway on ${legName(leg)}: footpath to its end, ${fp.length} steps`); } R.legMark = null; }
    }
    const LF = R.legFoot;
    if (R.escape && g.time < R.escape.until) { SR.state = 'out of a hollow the height map does not show'; steer(R.escape.x, R.escape.z, { r: 0.4 }); return; }
    if (LF && g.time < LF.until) {
      // held by something the height map doesn't know (a prop, a shell, a rock ring): out by the most open side, then plan again
      if (!LF.mark || Math.hypot(P.pos.x - LF.mark.x, P.pos.z - LF.mark.z) > 1.5) LF.mark = { x: P.pos.x, z: P.pos.z, t: g.time };
      else if (g.time - LF.mark.t > 4) { const wb = LF.path[LF.pi]; if (wb) { R.footBlock.push({ x: wb.x, z: wb.z }); if (R.footBlock.length > 40) R.footBlock.shift(); } const o = openSide(); R.escape = { x: P.pos.x + Math.sin(o) * 6, z: P.pos.z + Math.cos(o) * 6, until: g.time + 3 }; R.legFoot = null; say(`held on the footpath at ${Math.round(P.pos.x)},${Math.round(P.pos.z)}: out by the open side`); return; }
      while (LF.pi < LF.path.length - 1 && Math.hypot(LF.path[LF.pi].x - P.pos.x, LF.path[LF.pi].z - P.pos.z) < 1.5) LF.pi++;
      const w = LF.path[LF.pi]; SR.state = `up the bank to ${nm(leg.to)}`; steer(w.x, w.z, { r: 0.4, careful: true }); return;
    }
    R.legFoot = null;
    // pure pursuit: the nearest point on the line (never behind the segment we are on), then 2.5 m on
    if (path.length < 2) return steer(path[0].x, path[0].z, { r: 0.2 });
    R.pi = Math.min(R.pi, path.length - 1); // (a new route may be shorter than the one it was counted on)
    let bi = Math.max(0, R.pi - 1), bt = 0, bd = Infinity;
    for (let i = Math.max(0, R.pi - 1); i + 1 < path.length; i++) {
      const a = path[i], b = path[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1e-6;
      const t = Math.max(0, Math.min(1, ((P.pos.x - a.x) * dx + (P.pos.z - a.z) * dz) / l2));
      const d = Math.hypot(a.x + dx * t - P.pos.x, a.z + dz * t - P.pos.z);
      if (d < bd - 0.01) { bd = d; bi = i; bt = t; }
    }
    R.pi = bi + 1;
    let left = bd > 1.2 ? 0.8 : 2.5, si = bi, st = bt, ax = 0, az = 0, ay = 0;
    for (;;) {
      const a = path[si], b = path[si + 1], L = Math.hypot(b.x - a.x, b.z - a.z), rem = L * (1 - st);
      if (rem >= left || si + 2 >= path.length) { const k = L > 0 ? Math.min(1, st + left / L) : 1; ax = a.x + (b.x - a.x) * k; az = a.z + (b.z - a.z) * k; ay = a.y + (b.y - a.y) * k; break; }
      left -= rem; si++; st = 0;
    }
    steer(ax, az, { r: 0.2, ty: ay, careful: leg.kind === 'trail' || leg.kind === 'stair' });
  }
  /** a sea lane: to the water, whistle the Sandpiper, board, sail to the far landing, step off */
  function sailLeg(leg) {
    // (down to the water on foot, the lane between the two landings, and up from the water on foot)
    const land0 = leg.from.landing, land1 = leg.to.landing, to = leg.path[leg.path.length - 1], at = (q) => leg.path.findIndex((e) => Math.hypot(e.x - q.x, e.z - q.z) < 0.1);
    const path = leg.path.slice(at(land0), at(land1) + 1), up = leg.path.slice(at(land1) + 1);
    const b = S.boat;
    if (S.sailing) {
      R.sail = 'sailing';
      const d = Math.hypot(P.pos.x - land1.x, P.pos.z - land1.z);
      if (d < 14 || (b && b.grounded && d < 40)) { IN.stick(0, 0); if (useT <= 0) { IN.tap('interact'); useT = 1.5; say(`step off the Sandpiper near ${nm(leg.to)}`); } return; }
      // aground (a beach at low tide): step off, wade out, whistle her to deep water
      R.sm = R.sm || { p: P.pos.clone(), t: 0 };
      R.sm.t += TICK;
      if (R.sm.t > 5) { const moved = P.pos.distanceTo(R.sm.p); R.sm.p.copy(P.pos); R.sm.t = 0; if (moved < 1.5) { say('the Sandpiper is aground; wading out to whistle her off'); R.aground = { x: land1.x, z: land1.z, until: g.time + 25 }; R.sail = ''; IN.stick(0, 0); IN.tap('interact'); useT = 1.5; return; } }
      // follow the lane's own turns (it keeps to water deep enough at low tide), then the landing
      if (R.spLeg !== leg) { R.spLeg = leg; R.spi = 1; R.upi = 0; }
      while (R.spi < path.length - 1 && Math.hypot(P.pos.x - path[R.spi].x, P.pos.z - path[R.spi].z) < 10) R.spi++;
      const w = R.spi < path.length - 1 ? path[R.spi] : land1;
      steer(w.x, w.z, { r: 6 });
      return;
    }
    R.sm = null;
    // aboard already passed: walk up from the landing to the spot
    if (R.sail === 'sailing') { if (Math.hypot(P.pos.x - to.x, P.pos.z - to.z) < 3) { R.sail = ''; nextLeg(); return; } R.upi = R.upi || 0; while (R.upi < up.length - 1 && Math.hypot(P.pos.x - up[R.upi].x, P.pos.z - up[R.upi].z) < 1.5) R.upi++; const w = up[R.upi] || to; steer(w.x, w.z, { r: 1, ty: w.y }); return; }
    boardBoat(land0);
  }
  /** get aboard the Sandpiper: walk to her if she is near, else to the water and whistle */
  function boardBoat(water) {
    const b = S.boat, p = prompt();
    if (R.aground) {
      // she is stuck on a shoal: wade/swim out toward deep water and whistle her to us there
      if (g.time > R.aground.until + 30) R.aground = null;
      else if (P.mode !== 'swim') { SR.state = 'wading out'; steer(R.aground.x, R.aground.z, { r: 2 }); return; }
      else if (b && Math.hypot(b.pos.x - P.pos.x, b.pos.z - P.pos.z) < 15) R.aground = null;
      else { IN.stick(0, 0); if (g.time > (R.aground.wT || 0)) { IN.tap('whistle'); R.aground.wT = g.time + 4; say('whistle her off the shoal'); } else SR.state = 'waiting for her'; return; }
    }
    if (p && p.kind === 'board') { IN.stick(0, 0); if (useT <= 0) { IN.tap('interact'); useT = 1.5; say('board the Sandpiper'); } return; }
    // (pushing at the same rock for a while: a person turns round. That shore is left alone, and so is walking to her)
    const H = (R.held ??= { x: 0, z: 0, t: 0, last: -99 });
    if (g.time - H.last > 3 || Math.hypot(P.pos.x - H.x, P.pos.z - H.z) > 5) { H.x = P.pos.x; H.z = P.pos.z; H.t = g.time; }
    H.last = g.time;
    if (g.time - H.t > 14) {
      H.t = g.time; R.noWalk = g.time + 40; R.wadeTo = null;
      const at = SR.shoreAt; if (at) R.badWhistle.push({ x: at.x, z: at.z });
      say(`no headway to the boat at ${Math.round(P.pos.x)},${Math.round(P.pos.z)}: another way`);
    }
    const bd = b ? Math.hypot(b.pos.x - P.pos.x, b.pos.z - P.pos.z) : 1e9;
    if (bd < 40 && !(R.noWalk > g.time) && Math.abs(b.pos.y - P.pos.y) < 15) { SR.state = `to the Sandpiper ${Math.round(bd)}m`; steer(b.pos.x, b.pos.z, { r: 1.0 }); return; }
    // the game says when she can't reach a spot ("Find open water"): never whistle within 25 m of one again
    const bad = (p) => R.badWhistle.some((w) => Math.hypot(p.x - w.x, p.z - w.z) < 12);
    if (R.wadeTo && Math.hypot(R.wadeTo.x - P.pos.x, R.wadeTo.z - P.pos.z) > 60) R.wadeTo = null;
    const whistle = () => { R.wadeTo = null; IN.stick(0, 0); if ((R.whistleT = (R.whistleT || 0) - TICK) <= 0) { IN.tap('whistle'); R.whistleT = 4; R.whistleAt = { x: P.pos.x, z: P.pos.z }; say('whistle for the Sandpiper'); } };
    const shore = P.mode !== 'swim' && P.pos.y - SEA.level < 3.5 && P.pos.y > SEA.level - 2 && !bad(P.pos);
    const W = R.ways, s0 = W && W.spots.filter((s) => s.landing && s.layer === 'surface' && !bad(s.landing)).sort((a, c) => d2(a.pos, P.pos) - d2(c.pos, P.pos))[0];
    if (water && bad(water)) water = null;
    SR.shoreAt = s0 ? s0.landing : null;
    const walkTo = (t, why) => { SR.state = why; if (Math.hypot(t.x - P.pos.x, t.z - P.pos.z) > 30 && R.ways && !wet(t) && !R.inWalk) { R.inWalk = true; try { goTo({ x: t.x, y: t.y ?? P.pos.y, z: t.z }, { r: 2 }); } finally { R.inWalk = false; } } else steer(t.x, t.z, { r: 1.5 }); };
    // the boat is whistled from the shore: in the water the phone shows no whistle for her (and once
    // Skimmer is ours a whistle there calls Skimmer), and high on a quay at low tide she can't come
    {
      if (shore) return whistle();
      if (!s0) return;
      // to the spot by the water; at low tide on into the shallows until the water is at our feet (not over our heads)
      // (straight there: a route from deep water starts with the boat, and would come back here for ever)
      if (P.mode === 'swim' && P.pos.y < SEA.level - 8) { SR.state = 'up to the air'; IN.stick(0, 0); IN.hold(LAYOUT === 'desktop' ? 'dive' : 'down', false); IN.hold('jump', true); return; }
      if (P.mode === 'swim') { SR.state = 'back out of the water to whistle'; steer(s0.pos.x, s0.pos.z, { r: 1.5, ty: SEA.level }); return; }
      if (Math.hypot(s0.pos.x - P.pos.x, s0.pos.z - P.pos.z) > 3 && !R.wadeTo) return walkTo(s0.pos, 'to a shore she can reach, to whistle');
      // past the landing too if need be: off the end of a jetty onto the sand the ebb has bared
      if (!R.wadeTo) { const L = s0.landing, dx = L.x - s0.pos.x, dz = L.z - s0.pos.z, n = Math.hypot(dx, dz) || 1; R.wadeTo = { x: L.x + (dx / n) * 12, y: L.y, z: L.z + (dz / n) * 12 }; }
      steer(R.wadeTo.x, R.wadeTo.z, { r: 1 }); SR.state = 'down to the water to whistle';
    }
  }
  R.badWhistle = (window.__srCarry && window.__srCarry.badWhistle) || [];
  g.bus.on('toast', (e) => {
    if (!/can't reach you/.test(e.text || '')) return;
    const at = R.whistleAt || { x: P.pos.x, z: P.pos.z };
    if (!R.badWhistle.some((w) => Math.hypot(at.x - w.x, at.z - w.z) < 5)) { R.badWhistle.push(at); say(`"${e.text}" at ${Math.round(at.x)},${Math.round(at.z)} (${S.place ? S.place.id : '?'}): off to another shore`); }
    R.whistleT = 0;
  });

  // ------------------------------------------------------------------ the dialog and the death card
  let dlgT = 0;
  function talkStep() {
    const v = q.dialog;
    if (!v) return false;
    IN.release();
    dlgT += TICK;
    if (dlgT < 0.5) return true;
    dlgT = 0;
    const box = document.querySelector('.dlg');
    const ops = box ? [...box.querySelectorAll('.op')] : [];
    const shown = ops.length && box.querySelector('.ops').style.visibility !== 'hidden';
    if (!shown) {
      // finish the typewriter: tap the text (or Space)
      if (LAYOUT === 'desktop') IN.key('Space'); else if (box) IN.click(box.querySelector('.tx') || box);
      return true;
    }
    // (an offer's own choices are up from its first page, over the words' "read on")
    const opts = v.final || v.options, kinds = opts.map((o) => o.kind || '');
    const mv = mainView();
    let pick = kinds.indexOf('turnin');
    if (pick < 0 && SHOP.want && kinds.includes('shop')) pick = kinds.indexOf('shop');
    if (pick >= 0 && opts[pick].text === 'Pay up!') pick = 0; // bounty pay-out: take it
    if (pick < 0 && kinds.includes('accept')) {
      const mine = mv && mv.def.giver === v.npcId && (!mv.v || mv.v.state === 'available' || mv.v.state === 'none');
      pick = mine ? kinds.indexOf('accept') : kinds.indexOf('bye');
    }
    if (pick < 0) pick = kinds.findIndex((k) => k === '' || k === 'ask');
    if (pick < 0) pick = kinds.indexOf('bye');
    if (pick < 0) pick = 0;
    if (kinds[pick] === 'turnin' && !SR.shotReq && SR.lastShot !== v.text) {
      SR.lastShot = v.text;
      shoot(`turnin-${mv ? mv.def.id : 'x'}-${v.npcId}`);
      return true;
    }
    if (SR.shotReq) return true;
    if (kinds[pick] === 'accept' || kinds[pick] === 'turnin') say(`${kinds[pick]} at ${v.npcId}: "${opts[pick].text}"`);
    if (LAYOUT === 'desktop') IN.key('Digit' + (pick + 1)); else IN.click(ops[pick]);
    return true;
  }
  function shoot(name) { if (window.__srNoShots) { say('(shot skipped) ' + name); return; } SR.shotReq = name; SR.shotAt = performance.now(); say('SHOT ' + name); }

  let deadT = 0;
  function deadStep() {
    if (!S.dead) { deadT = 0; SR.tappedUp = false; return false; }
    IN.release();
    if (!deadT) { SR.deaths++; say(`DIED (${SR.deaths}) at L${pr.sheet.level} in ${S.place ? S.place.id : '?'}`); if (SR.deaths === 1) shoot('death-1'); }
    deadT += TICK;
    if (deadT > 2.5 && (!SR.shotReq || deadT > 5.4)) { // the card waits 6 s before it gets you up itself
      const b = document.querySelector('.dead .btn');
      if (!SR.tappedUp) { SR.tappedUp = true; say(LAYOUT === 'desktop' ? 'pressed Enter on the death card' : 'tapped "' + (b ? b.textContent : '?') + '" on the death card'); }
      if (LAYOUT === 'desktop') IN.key('Enter'); else if (b) IN.click(b);
    }
    return true;
  }

  // ------------------------------------------------------------------ fighting
  let potT = 0;
  const BOSSES = ['rustjaw', 'captainScuttle', 'admiralMaw', 'emberTyrant', 'pearlWarden', 'oldHunger'];
  const alive = (e) => e.alive && e.hp > 0 && !e.removed;
  const HUNT = { id: 0, d: 0, t: 0 }, FAR = {};
  function fightStep(only) {
    // (backed into the palace's riser in the middle of the fight: out of its side again, toward the foe)
    if (P.inUpdraft && P.mode === 'swim' && g.combat.activeBoss && g.combat.activeBoss.alive !== false) {
      const b = g.combat.enemies.find((e) => e.boss && e.alive); if (b) { SR.state = 'out of the riser'; steer(b.pos.x, b.pos.z, { r: 1 }); return true; }
    }
    if (S.sailing || P.mode === 'sail' || P.mode === 'ride' || P.mode === 'zip' || P.mode === 'scripted' || P.inUpdraft || P.gliding) return false;
    const foes = g.combat.enemies.filter(alive);
    // Old Hunger stands over the bowl, out of reach: what is fought is the arm nearest to hand
    const oh = g.combat.activeBoss;
    if (oh && oh.defId === 'oldHunger' && oh.alive && (oh.phase === 0 || oh.phase === 2) && P.mode !== 'scripted') {
      const a = aimAt(oh);
      SR.state = `fight oldHunger ${oh.phase} ${Math.round(Math.hypot(a.x - P.pos.x, a.z - P.pos.z))}m`; SR.foe = oh; SR.foeUntil = performance.now() + 900; return true;
    }
    const near = (e) => d2(e.pos, P.pos);
    let list = foes.filter((e) => e.aggro && near(e) < 16 && Math.abs(e.pos.y - P.pos.y) < 6);
    // (one up a cliff is not run at: the way there is the route's)
    if (only) { const want = foes.filter((e) => only.includes(e.defId) && near(e) < 45 && Math.abs(e.pos.y - P.pos.y) < 6); list = list.concat(want); }
    // a foe on the deck above cannot be hit: after 20 s with no harm done, walk on for a while;
    // and one no nearer after 6 s of running at it is left for 20 s, as a player would turn away
    const F = SR.futile ??= { id: -1, hp: 0, t: 0, skip: new Map() };
    // (overboard in the captain's fight: nobody on her deck is hit from the water. Up the net first)
    if (P.mode === 'swim') list = list.filter((e) => !/^(gull|captainScuttle)/.test(e.defId));
    list = list.filter((e) => !(F.skip.get(e.id) > g.time) && !(FAR[e.id] > g.time));
    if (!list.length) return false;
    list.sort((a, b) => near(a) - near(b));
    const e = list[0];
    if (F.id !== e.id || e.hp < F.hp) { F.id = e.id; F.hp = e.hp; F.t = g.time; }
    else if (near(e) < 6 && g.time - F.t > 20 && !(g.combat.activeBoss && e.boss)) { F.skip.set(e.id, g.time + 25); F.id = -1; note(`${e.defId} out of reach at ${[P.pos.x, P.pos.y, P.pos.z].map(Math.round)}: walking on`); return false; }
    const reach = (e.radius || 0.8) + 1.3;
    SR.state = `fight ${e.defId} ${Math.round(near(e))}m`;
    if (HUNT.id !== e.id || near(e) < HUNT.d - 1 || near(e) <= reach + 0.5) { HUNT.id = e.id; HUNT.d = near(e); HUNT.t = g.time; }
    else if (g.time - HUNT.t > 6 && !(e.boss && g.combat.activeBoss)) { FAR[e.id] = g.time + 20; HUNT.id = 0; note(`cannot get to ${e.defId}: leaving it`); }
    // from afar the way there is walked; close in the hands take over, sixty times a second
    if (near(e) > 8 + reach) { SR.foe = null; steer(e.pos.x, e.pos.z, { r: reach, sprint: true, ty: e.pos.y }); }
    else { SR.foe = e; SR.foeUntil = performance.now() + 200; }
    return true;
  }
  // ---- hands and eyes in a fight, sixty times a second: the reading of tools/bots/real-boss.js (which measured the
  // bosses), through the same keys and touches as the rest. With probability SR.skill a player reads a blow's warning
  // and rolls out of it just before it lands, off by a hand's error, or jumps a wave; the others he swings through.
  SR.skill = window.__skill ?? 0.6; SR.tele = 0; SR.dodges = 0; SR.dodgeUntil = 0;
  const CB = g.combat, plans = new Map(), volleys = new Map(), gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.73;
  let jumpAt = -1, holdFrom = -1, tapAt = 0, veerT = 0, sideT = 0; const sideP = P.pos.clone();
  g.bus.on('enemy:telegraph', (t) => {
    if (S.dead || S.sailing || SR.skill <= 0) return;
    const s = t.shape, dx = P.pos.x - t.pos.x, dz = P.pos.z - t.pos.z, dist = Math.hypot(dx, dz) || 1;
    if (dist > 30) return;
    SR.tele++;
    if (Math.random() >= SR.skill) return;
    // (under the slam itself it is rolled, like any blow; farther out its wave is jumped)
    if (s.kind === 'ring' && dist > (s.r0 ?? 0) + 0.3) { if (dist < s.r1) jumpAt = CB.time + t.duration + 0.35 * Math.max(0, (dist - s.r0) / (s.r1 - s.r0)) - 0.15 + gauss() * 0.04; return; }
    plans.set(t.id + (t.attackId.includes(':') ? t.attackId + CB.time : ''), { id: t.id, hits: CB.time + t.duration, from: CB.time + 0.25, off: gauss() * 0.09, shape: s.kind === 'ring' ? { kind: 'circle', r: s.r0 } : s, pos: t.pos, yaw: t.yaw, side: Math.random() < 0.5 ? 1 : -1 });
  });
  /** the roll that answers what is about to land, or null */
  function look() {
    const t = CB.time;
    for (const [k, p] of plans) {
      const e = CB.enemies.find((x) => x.id === p.id), dash = e && e.cur && (e.cur.fx === 'dash' || e.cur.fx === 'leap');
      if (!e || !e.alive || t > p.hits + (dash ? 2 : 0.2) || (dash && t > p.hits + 0.1 && e.ai !== 'attack')) { plans.delete(k); continue; }
      if (t < p.from) continue;
      // a charge is seen coming: it lands when it gets here, not when its warning ends
      const at = p.shape.follow || dash ? e.pos : p.pos, dx = P.pos.x - at.x, dz = P.pos.z - at.z, dist = Math.hypot(dx, dz) || 1, s = p.shape;
      const eta = Math.max(0, p.hits - t) + (dash ? Math.max(0, dist - e.radius - 0.8) / (e.cur.speed || 14) : 0);
      if (eta > 0.16 + p.off) continue;
      plans.delete(k); holdFrom = p.id;
      if (!dash && dist > (s.kind === 'circle' ? s.r + 1 : s.kind === 'cone' ? s.r + 1.5 : 99)) continue;
      if (s.kind === 'line' && !dash) { const off = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw), k2 = off >= 0 ? 1 : -1; if (Math.abs(off) > s.width / 2 + 1.5) continue; return { x: Math.cos(p.yaw) * k2, z: -Math.sin(p.yaw) * k2 }; }
      return s.kind === 'circle' && !dash ? { x: dx / dist, z: dz / dist } : { x: (-dz / dist) * p.side, z: (dx / dist) * p.side };
    }
    for (const b of CB.projectiles) {
      if (b.owner === 'player' || b.fromPlayer) continue;
      const dx = P.pos.x - b.pos.x, dy = P.pos.y + 1 - b.pos.y, dz = P.pos.z - b.pos.z, v2 = b.vel.x ** 2 + b.vel.y ** 2 + b.vel.z ** 2 || 1, tc = (dx * b.vel.x + dy * b.vel.y + dz * b.vel.z) / v2;
      if (tc < 0 || tc > 0.4 || Math.hypot(dx - b.vel.x * tc, dy - b.vel.y * tc, dz - b.vel.z * tc) > 1.1) continue;
      const key = Math.round(t * 1.5); // one read for a volley, not one a spark
      if (!volleys.has(key)) volleys.set(key, Math.random() < SR.skill ? 0.16 + gauss() * 0.09 : -1);
      if (tc > volleys.get(key)) continue;
      const h = Math.hypot(b.vel.x, b.vel.z) || 1, k2 = Math.random() < 0.5 ? 1 : -1;
      return { x: (-b.vel.z / h) * k2, z: (b.vel.x / h) * k2 };
    }
    return null;
  }
  /** what to hit of a foe: its middle, or the nearest of Old Hunger's limbs */
  function aimAt(e) {
    const parts = e.defId === 'oldHunger' ? (e.parts || []).filter((p) => p.alive) : [];
    if (parts.length) { const p = parts.sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos))[0]; return { x: p.pos.x, y: p.pos.y, z: p.pos.z, r: p.radius }; }
    return { x: e.pos.x, y: e.pos.y + (e.height || 1) * 0.5, z: e.pos.z, r: e.radius || 0.8 };
  }
  function hands() {
    if (SR.halt || S.dead || q.dialog || g.paused || S.sailing || SR.shotReq || SR.ending || g.director.holds || P.mode === 'scripted') { plans.clear(); jumpAt = -1; return; }
    if (performance.now() < SR.dodgeUntil) return;
    const roll = P.dodging ? null : look();
    if (roll) { SR.dodges++; SR.dodgeUntil = performance.now() + 120; const [sx, sy] = stickFor(roll.x, roll.z); IN.stick(sx, sy); IN.tap('dodge'); return; }
    if (jumpAt >= 0 && CB.time >= jumpAt) { jumpAt = -1; IN.tap(P.mode === 'swim' ? 'dodge' : 'jump'); }
    const e = SR.foe;
    if (!e || !e.alive || performance.now() > SR.foeUntil) return;
    const a = aimAt(e), dx = a.x - P.pos.x, dz = a.z - P.pos.z, dist = Math.hypot(dx, dz) || 1, dy = a.y - (P.pos.y + 1), swim = P.mode === 'swim';
    // having rolled out of a blow, nobody walks back into it while it is still swinging
    const hf = holdFrom >= 0 ? CB.enemies.find((x) => x.id === holdFrom) : null;
    const wait = !!hf && hf.alive && (hf.ai === 'windup' || hf.ai === 'attack') && !(hf.cur && (hf.cur.fx === 'dash' || hf.cur.fx === 'leap'));
    if (!wait) holdFrom = -1;
    veerT -= 1 / 60;
    if (dist > a.r + 1.5 && !wait) {
      const yaw = Math.atan2(dx, dz) + (veerT > 0 ? 1.1 : 0), [sx, sy] = stickFor(Math.sin(yaw), Math.cos(yaw));
      IN.stick(sx, sy);
      if ((sideT += 1 / 60) > 1) { if (P.pos.distanceTo(sideP) < 0.4) { veerT = 1; if (!swim) IN.tap('jump'); } sideP.copy(P.pos); sideT = 0; }
    } else IN.stick(0, 0);
    swimVert(swim ? dy * 1.6 : 0, dist);
    if ((nav.fightCam = (nav.fightCam || 0) - 1 / 60) <= 0) {
      nav.fightCam = 0.25;
      let d = Math.atan2(dx, dz) - g.cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) > 0.5) IN.turn(d * 0.8);
      if (swim) IN.tilt(Math.max(-0.6, Math.min(0.6, Math.atan2(dy, dist))));
    }
    if ((tapAt -= 1 / 60) <= 0 && dist < a.r + 2.9 && Math.abs(dy) < 2.3 + a.r) { tapAt = 0.18; IN.tap(g.actions.fighter.skillCd <= 0 && Math.random() < 0.15 ? 'skill' : 'attack'); }
  }
  SR.iv2 = setInterval(() => { try { hands(); } catch (err) { say('ERR ' + (err && err.stack || err)); } }, 1000 / 60);
  // gear: a stronger melee weapon goes on through the bag, as a player does it (open the bag, tap the
  // weapon, tap it again to wear it, close the bag)
  let ITEMS = null;
  import('/src/data/items.ts').then((m) => { ITEMS = m; }).catch(() => {});
  const better = () => pr.ownedWeapons('melee').filter((id) => pr.weaponPower(id) > pr.weaponPower(pr.melee) * 1.02).sort((a, b) => pr.weaponPower(b) - pr.weaponPower(a))[0] || null;
  const GEAR = { t: 0, n: 0 };
  function gearStep() {
    const want = better();
    const bagOpen = D.panels.kind === 'bag';
    if (!want || !ITEMS || GEAR.n > 6) { if (bagOpen && GEAR.mine) { closePanel(); GEAR.mine = false; } return false; }
    IN.release();
    GEAR.t -= TICK; if (GEAR.t > 0) return true;
    GEAR.t = 0.6;
    if (!bagOpen) {
      GEAR.n++; GEAR.mine = true;
      if (LAYOUT === 'desktop') IN.key('KeyB'); else { const b = document.querySelector('.mb .rb'); if (b) IN.click(b); }
      say(`open the bag to wear ${want}`);
      return true;
    }
    const order = ['weapon', 'charm', 'consumable', 'key', 'boat', 'material'];
    const inv = pr.inventory().sort((a, b) => order.indexOf(ITEMS.itemById(a.id)?.kind ?? '') - order.indexOf(ITEMS.itemById(b.id)?.kind ?? ''));
    const i = inv.findIndex((x) => x.id === want), tiles = document.querySelectorAll('.grid .tile');
    if (i < 0 || !tiles[i]) { note('no bag tile for ' + want); GEAR.n = 99; return true; }
    IN.click(tiles[i]);
    if (pr.melee === want) { say(`wearing ${want}`); closePanel(); GEAR.mine = false; GEAR.n = 0; }
    return true;
  }
  // supplies: low on coconuts with sand dollars to spend and a vendor close by, go and buy some
  const SHOP = { want: false, t: 0, n: 0, vendor: null };
  const vendorOf = (n) => n && ['nana', 'odessa', 'wren', 'mote'].includes(n.id); // (who sells coconuts)
  function shopStep() {
    const kind = D.panels.kind;
    if (kind === 'shop' && SHOP.want) {
      SHOP.t -= TICK; if (SHOP.t > 0) return true; SHOP.t = 0.4;
      const rows = [...document.querySelectorAll('.row')].filter((r) => /Coconut/.test(r.querySelector('b')?.textContent || ''));
      // chosen on the shelf, then bought at the foot of the card beside it
      if (rows[0] && !rows[0].classList.contains('sel') && SHOP.n < 12) { IN.click(rows[0]); SHOP.n++; return true; }
      const btn = [...document.querySelectorAll('.acts .sbtn')].find((b) => /^Buy/.test(b.textContent));
      if (rows[0] && btn && pr.count('coconut') < 8 && SHOP.n < 12) { IN.click(btn); SHOP.n++; return true; }
      say(`bought coconuts: now ${pr.count('coconut')}, ${pr.sheet.dollars} sand dollars left`);
      SHOP.want = false; SHOP.n = 0; SHOP.vendor = null; closePanel(); return true;
    }
    if (SHOP.want && SHOP.vendor) {
      if (g.time > SHOP.until) { SHOP.want = false; SHOP.vendor = null; return false; }
      goTalk(SHOP.vendor); SR.state = 'to buy coconuts from ' + SHOP.vendor; return true;
    }
    if (pr.count('coconut') >= 4 || pr.sheet.dollars < 30 || g.time < (SHOP.next || 0)) return false;
    const v = q.npcs.filter((n) => vendorOf(n) && n.visible !== false && Math.abs(n.pos.y - P.pos.y) < 30 && d2(n.pos, P.pos) < 260).sort((a, b) => d2(a.pos, P.pos) - d2(b.pos, P.pos))[0];
    SHOP.next = g.time + (v ? 60 : 6);
    if (!v) return false;
    SHOP.want = true; SHOP.vendor = v.id; SHOP.until = g.time + 240; say(`low on coconuts (${pr.count('coconut')}): off to ${v.id}'s shop`);
    return true;
  }
  function closePanel() { if (LAYOUT === 'desktop') IN.key('Escape'); else { const x = document.querySelector('.xbtn'); if (x) IN.click(x); } }
  function potionStep() {
    potT -= TICK;
    const s = pr.sheet;
    if (s.hp < s.maxHp * 0.4 && potT <= 0 && pr.count('coconut') > 0 && !(SR.wantDeath && SR.deaths === 0 && SR.dieNow)) { IN.tap('potion'); potT = 2.5; }
  }

  // ------------------------------------------------------------------ objectives
  const prompt = () => g.setPieces.prompt || S.prompt || null;
  let useT = 0;
  function useIfPrompt(ids) {
    const p = prompt();
    if (!p || useT > 0) return false;
    if (ids && !ids.includes(p.id)) return false;
    IN.stick(0, 0); IN.tap('interact'); useT = 1.2; SR.state = 'use ' + p.id;
    return true;
  }
  function goTalk(npc) {
    const p = npcPos(npc);
    if (!p) { note('no npc ' + npc); return; }
    if (useIfPrompt([npc])) return;
    SR.state = `to ${npc} ${Math.round(d2(p, P.pos))}m`;
    goTo(p, { r: 1.6 });
  }
  function goUse(ids) {
    if (useIfPrompt(ids)) return;
    const live = ids.map((id) => q.interactables.find((x) => x.id === id)).filter((x) => x && x.enabled !== false && x.visible !== false && !x.used);
    const pool = live.length ? live : ids.map((id) => q.interactables.find((x) => x.id === id)).filter(Boolean);
    if (!pool.length) { note('no interactable ' + ids.join('/')); return; }
    pool.sort((a, b) => d2(a.pos, P.pos) - d2(b.pos, P.pos));
    const it = pool[0];
    SR.state = `to ${it.id} ${Math.round(d2(it.pos, P.pos))}m`;
    goTo(it.pos, { r: 1.0 });
  }
  function goMarker(v) {
    const m = v && v.marker;
    if (!m) { IN.stick(0, 0); SR.state = 'no marker'; return; }
    SR.state = `marker ${Math.round(d2(m, P.pos))}m`;
    goTo(m, { r: 2 });
  }

  function questStep() {
    const mv = mainView();
    if (!mv) { SR.done = true; return; }
    const { def, v } = mv;
    const st = v ? v.state : 'none';
    const key = `${def.id}:${st}:${v ? v.step : ''}`;
    if (key !== SR.step) {
      SR.step = key; SR.stepT = g.time;
      say(`L${pr.sheet.level} hp${Math.round(pr.sheet.hp)} | ${def.id} ${st}${v ? ' - ' + v.step : ''}`);
    }
    // not started: find the giver
    if (!v || st === 'available' || st === 'none' || st === 'locked') {
      if (def.giver) return goTalk(def.giver);
      SR.state = 'waiting for ' + def.id + ' to start'; IN.stick(0, 0); return;
    }
    if (st === 'ready') return goTalk(def.turnIn || def.giver);
    const si = qstate(def.id).step, step = def.steps[si];
    const special = PLAN[`${def.id}#${si}`];
    if (special && special(def, v, step) !== false) return;
    for (let oi = 0; oi < step.objectives.length; oi++) {
      const o = step.objectives[oi];
      if (v.objectives[oi] && v.objectives[oi].done) continue;
      if (o.kind === 'talk') return goTalk(o.npc);
      if (o.kind === 'use') return goUse(o.need > 1 ? o.ids : [o.ids[0]]); // "ring a tide bell": the one the step names
      if (o.kind === 'collect') return goUse(o.hint || []);
      if (o.kind === 'kill') {
        if (BOSSES.some((b) => o.enemies.includes(b)) && !g.combat.activeBoss && !g.combat.inCombat && rest()) return;
        if (fightStep(o.enemies)) return;
        // none close: walk to the nearest of them anywhere near the marker, or wait there for the next
        const m = v.marker, pl = o.place && place(o.place);
        const far = g.combat.enemies.filter((e) => alive(e) && o.enemies.includes(e.defId) && (!pl || Math.hypot(e.pos.x - pl.x, e.pos.z - pl.z) < pl.r + 25)).sort((a, b) => d2(a.pos, P.pos) - d2(b.pos, P.pos));
        if (far.length && o.enemies.includes('oldHunger') && !g.combat.activeBoss) return goMarker(v); // back into the bowl
        if (far.length) { SR.state = `hunt ${far[0].defId} ${Math.round(d2(far[0].pos, P.pos))}m`; if (P.mode === 'swim' && d2(far[0].pos, P.pos) < 25 && far[0].pos.y < P.pos.y - 4) return steer(far[0].pos.x, far[0].pos.z, { r: 0.5, ty: far[0].pos.y }); return goTo(far[0].pos, { r: 2 }); }
        if (m && d2(m, P.pos) > 6) return goMarker(v);
        // the mark is on the sea and the place is under it: down, as the tracker says
        if (P.mode === 'swim') { SR.state = 'diving to the mark'; steer(m.x, m.z, { r: 1 }); if (Math.hypot(m.x - P.pos.x, m.z - P.pos.z) < 8) IN.stick(0, 0); IN.hold(LAYOUT === 'desktop' ? 'dive' : 'down', true); return; }
        SR.state = 'waiting for ' + o.enemies.join('/') + ' to come back'; IN.stick(0, 0); return;
      }
      return goMarker(v);
    }
    goMarker(v);
  }

  // per-step plans: `${quest}#${step}` -> handler; return false to fall through to the generic
  const WRECK = { x: -172, z: 52 };
  /** before a boss: get the health back up (out-of-fight mending, a coconut if it is low), as a player would */
  function rest() {
    const s0 = pr.sheet;
    if (s0.hp >= s0.maxHp * 0.9 || g.combat.inCombat || g.time < (R.restBad || 0)) { R.resting = false; R.restHp = null; return false; }
    // losing health while standing still (heat on Emberpeak's shore, a hazard): no resting here, go on
    if (R.restHp != null && s0.hp < R.restHp - 1) { R.restBad = g.time + 60; R.resting = false; R.restHp = null; say(`losing health while resting (${Math.round(s0.hp)}): going on instead`); return false; }
    R.restHp = R.restHp == null ? s0.hp : Math.max(R.restHp, s0.hp);
    if (!R.resting) { R.resting = true; say(`resting before the fight (${Math.round(s0.hp)}/${Math.round(s0.maxHp)})`); }
    if (s0.hp < s0.maxHp * 0.5 && pr.count('coconut') > 0 && potT <= 0) { IN.tap('potion'); potT = 3; }
    IN.stick(0, 0); SR.state = 'resting'; return true;
  }
  const CEIL = -80;
  /** open water over the Dry Deep nearest a point below: nothing under the sea but the drop */
  /** no way down in the graph to a point in the Dry Deep: up a riser off a Deep island first, then dive through the sea floor near it */
  function descend(t) {
    const W = R.ways;
    // on the Deep floor: the route graph walks the floor to every riser now (lane C, 9b897eb); only an island
    // the floor can't reach (the Keep's mesa) goes up its riser to dive down nearer
    if (P.pos.y < CEIL - 2 && P.mode !== 'swim') {
      if (Math.abs(P.pos.y + 120) > 4) return false;
      if (Math.abs(t.y + 120) < 6 && Math.hypot(t.x - P.pos.x, t.z - P.pos.z) < 45) return false; // (on the mesa already)
      const o = R.ways.spots.find((s) => s.id === 'riser_keep:out');
      if (!o) return false;
      R.upTo = { x: o.pos.x, y: o.pos.y, z: o.pos.z }; say('no way across the Deep from the Keep: up the Keep Riser to dive down nearer'); goTo(R.upTo, { r: 2 }); return true;
    }
    if (P.pos.y < CEIL + 1 && P.mode !== 'swim') { SR.state = 'falling into the Dry Deep'; IN.release(); return true; }
    if (P.pos.y < CEIL + 6 && P.mode === 'swim') { SR.state = 'through the floor of the sea'; IN.stick(0, 0); IN.hold(LAYOUT === 'desktop' ? 'dive' : 'down', true); return true; }
    if (!R.dive2 || R.dive2.key !== `${Math.round(t.x)},${Math.round(t.z)}`) { const d = diveSpot(t.x, t.z); R.dive2 = d && { ...d, key: `${Math.round(t.x)},${Math.round(t.z)}` }; say(`dive spot for ${Math.round(t.x)},${Math.round(t.z)}: ${d && [Math.round(d.x), Math.round(d.z)]}`); }
    const d = R.dive2; if (!d) return false;
    const flat = Math.hypot(d.x - P.pos.x, d.z - P.pos.z);
    if (flat > 8 || P.mode !== 'swim') { SR.state = `to the dive spot ${Math.round(flat)}m`; goSea({ x: d.x, y: SEA.level - 0.5, z: d.z }, 6); return true; }
    SR.state = `diving ${Math.round(P.pos.y)}m`;
    IN.stick(0, 0); IN.hold('jump', false); IN.hold(LAYOUT === 'desktop' ? 'dive' : 'down', true);
    return true;
  }
  function diveSpot(x, z) {
    let best = null, bd = Infinity;
    for (let r = 10; r < 260; r += 8) for (let a = 0; a < 6.283; a += 0.12) {
      const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      if (TER.upperAt(px, pz) > -1e9 || TER.lowerAt(px, pz) > CEIL - 25 || SEA.inHole(px, pz)) continue;
      // keep clear of the land: every point 12 m round is open too
      let ok = true; for (let k = 0; k < 8 && ok; k++) { const qx = px + Math.sin(k * 0.785) * 12, qz = pz + Math.cos(k * 0.785) * 12; if (TER.upperAt(qx, qz) > -1e9) ok = false; }
      if (!ok) continue;
      const d = Math.hypot(px - P.pos.x, pz - P.pos.z) * 0.3 + r;
      if (d < bd) { bd = d; best = { x: px, z: pz }; }
    }
    return best;
  }
  const PLAN = {
    // the Grinning Gull never stops: sail alongside her amidships and board when she offers it
    'mq09_gull#1': () => (g.setPieces.gull.aboard ? false : PLAN['mq09_gull#0']()),
    'mq09_gull#0': () => {
      const G = g.setPieces.gull;
      if (G.aboard) return false;
      if (rest()) return;
      const sp = g.setPieces.prompt;
      if (sp && sp.id === 'gull' && useT <= 0) { IN.tap('interact'); useT = 1.5; say('board the Grinning Gull'); return; }
      const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), lx = Math.cos(G.yaw), lz = -Math.sin(G.yaw);
      const side = ((P.pos.x - G.pos.x) * lx + (P.pos.z - G.pos.z) * lz) >= 0 ? 1 : -1;
      const flat = Math.hypot(G.pos.x - P.pos.x, G.pos.z - P.pos.z);
      SR.state = `chasing the Gull ${Math.round(flat)}m`;
      if (S.sailing) { const off = flat > 30 ? 12 : 4.5; steer(G.pos.x + lx * side * off + fx * (flat > 30 ? 10 : 2), G.pos.z + lz * side * off + fz * (flat > 30 ? 10 : 2), { r: 0.5 }); return; }
      if (P.mode === 'swim' && flat < 30) { steer(G.pos.x + lx * side * 2.2 + fx * 1, G.pos.z + lz * side * 2.2 + fz * 1, { r: 0.3, ty: SEA.level - 0.3 }); return; }
      boardBoat(null);
    },
    // into the whirlpool under sail; the spiral takes her down
    'mq10_maelstrom#0': () => {
      if (P.pos.y < CEIL) { SR.state = 'riding the Maelstrom down'; IN.stick(0, 0); return; }
      if (!S.sailing && P.mode !== 'scripted') { SR.state = 'to the boat for the Maelstrom'; boardBoat(null); return; }
      SR.state = 'into the Maelstrom'; steer(140, -145, { r: 0.5 });
    },
    // down through the floor of the sea: out over open water, then down until the water lets go
    'mq07_below#0': (def, v) => {
      if (P.pos.y < CEIL + 1 && P.mode !== 'swim') { SR.state = 'falling into the Dry Deep'; IN.release(); return; }
      if (P.pos.y < CEIL + 6 && P.mode === 'swim') { SR.state = 'through the floor of the sea'; IN.stick(0, 0); IN.hold(LAYOUT === 'desktop' ? 'dive' : 'down', true); return; }
      // the tracker: "Dive, then whistle for Skimmer", then "Look down and ride, right through the floor"
      if (P.mode === 'ride') {
        const m = v && v.marker || { x: 64, z: -4 }, near = d2(m, P.pos) < 30 || P.pos.y < -20;
        SR.state = `riding down ${Math.round(P.pos.y)}m`;
        if (near) { IN.stick(0, 0); IN.hold('jump', false); } else steer(m.x, m.z, { r: 3 });
        IN.hold(LAYOUT === 'desktop' ? 'dive' : 'down', near); return;
      }
      if (P.mode === 'swim' && pr.has('mantaWhistle')) { SR.state = 'whistling for Skimmer'; if (!P.underwater) { IN.stick(0, 0); IN.hold(LAYOUT === 'desktop' ? 'dive' : 'down', true); return; } IN.hold(LAYOUT === 'desktop' ? 'dive' : 'down', false); IN.stick(0, 0); if (g.time > (R.mantaT || 0)) { IN.tap('whistle'); R.mantaT = g.time + 5; say('whistle for Skimmer'); } return; }
      if (!R.dive) { const l = npcPos('lumen'); R.dive = diveSpot(l.x, l.z); say(`dive spot ${R.dive && [Math.round(R.dive.x), Math.round(R.dive.z)]}`); }
      const t = R.dive, flat = Math.hypot(t.x - P.pos.x, t.z - P.pos.z);
      if (flat > 8 || P.mode !== 'swim') { SR.state = `to the dive spot ${Math.round(flat)}m`; goSea({ x: t.x, y: SEA.level - 0.5, z: t.z }, 6); return; }
      SR.state = `diving ${Math.round(P.pos.y)}m`;
      IN.stick(0, 0);
      IN.stick(0, 0); IN.hold('jump', false); IN.hold(LAYOUT === 'desktop' ? 'dive' : 'down', true);
    },
    // low tide: wait on the Stepping Sands for the sea to drain
    'mq04_wreck#1': () => { const sp = place('sands'); if (d2(sp, P.pos) > 14) return goTo({ x: sp.x, y: 1, z: sp.z }, { r: 6 }); SR.state = 'waiting for the tide'; IN.stick(0, 0); },
    // walk into the Marigold's hold while the sea is out
    'mq04_wreck#2': () => { const c = iaPos('chest_marigold'); SR.state = `into the Marigold ${Math.round(d2(c, P.pos))}m`; goTo({ x: c.x, y: c.y, z: c.z }, { r: 1.5 }); },
    // the sea is coming back: run for the sands
    'mq04_wreck#5': () => { const sp = place('sands'); SR.state = 'running from the wreck'; const a = Math.atan2(sp.x - WRECK.x, sp.z - WRECK.z); steer(WRECK.x + Math.sin(a) * 50, WRECK.z + Math.cos(a) * 50, { r: 2 }); },
    // launch the Sandpiper: get aboard her where Nana built her
    'mq03_lighthouse#0': () => {
      if (S.sailing) return false;
      const b = S.boat; // she waits at the end of the camp dock: walk out to her
      if (b && Math.hypot(b.pos.x - P.pos.x, b.pos.z - P.pos.z) > 6 && !(prompt() && prompt().kind === 'board')) { SR.state = 'out along the dock to the Sandpiper'; steer(b.pos.x, b.pos.z, { r: 1 }); return; }
      boardBoat(null);
    },
    // the death and restart the proof asks for: once the boat quest is in hand, swim out from the camp
    // and stay under until the air runs out; the death card's button brings the hero back
    'mq02_boat#0': () => {
      if (!SR.wantDeath || SR.deaths > 0) { SR.dieNow = false; if (IN.held.get('down')) IN.hold('down', false); return false; }
      SR.dieNow = true;
      if (P.mode !== 'swim') { SR.state = 'out to sea (to drown once)'; steer(-50, 123, { r: 1 }); return; }
      SR.state = `under, holding breath ${Math.round(S.breath ?? 0)}`;
      IN.stick(0, 0); IN.hold(LAYOUT === 'desktop' ? 'dive' : 'down', true);
    },
  };

  // ------------------------------------------------------------------ the loop
  const TICK = 0.12;
  let lastStepLog = '';
  g.bus.on('quest:complete', (e) => { say(`QUEST COMPLETE ${e.id}`); const d = MAIN.find((m) => m.id === e.id); if (d && d.turnIn === null) setTimeout(() => shoot(`complete-${e.id}`), 600); });
  g.bus.on('quest:start', (e) => say(`quest start ${e.id}`));
  g.bus.on('player:levelup', (e) => say(`level ${e.level}`));
  g.bus.on('enemy:death', () => SR.kills++);
  SR.bossRuns = [];
  // what this run already did before the browser was lost (the shell carries it across a reopen)
  if (window.__srCarry) { const c = window.__srCarry; SR.deaths = c.deaths || 0; SR.tele = c.tele || 0; SR.dodges = c.dodges || 0; SR.bossRuns = c.bossRuns || []; SR.footBlock0 = c.footBlock || []; SR.badWhistle0 = c.badWhistle || []; }
  g.bus.on('boss:start', (e) => { say(`boss start ${e.defId} (L${pr.sheet.level} hp${Math.round(pr.sheet.hp)}/${Math.round(pr.sheet.maxHp)} ${pr.melee})`); SR.bossRuns.push({ id: e.defId, t0: g.time, tele0: SR.tele, dodges0: SR.dodges, deaths0: SR.deaths }); });
  g.bus.on('boss:end', (e) => {
    const r = SR.bossRuns.filter((x) => x.id === e.defId).pop();
    if (r) { r.secs = Math.round(g.time - r.t0); r.won = e.won; r.tele = SR.tele - r.tele0; r.dodges = SR.dodges - r.dodges0; r.hpLeft = Math.round(pr.sheet.hp); }
    say(`boss end ${e.defId} won=${e.won}${r ? ` after ${r.secs}s, ${r.tele} warnings, ${r.dodges} rolls` : ''}`);
  });
  g.bus.on('trigger', (e) => { say(`trigger ${e.id}`); if (e.id === 'ending') SR.ending = true; });
  g.bus.on('player:respawn', () => say('respawned'));
  SR.iv = setInterval(() => {
    try {
      if (SR.halt) { IN.release(); return; }
      if (SR.shotReq) { IN.release(); if (performance.now() - SR.shotAt > 20000) SR.shotReq = null; return; }
      useT -= TICK;
      if (document.querySelector('.ending, .end-card')) { SR.ending = true; }
      if (SR.ending) { IN.release(); return; }
      if (performance.now() < SR.dodgeUntil) return; // mid-roll: keep the stick where the roll aimed it
      if (deadStep()) return;
      // wedged: falling at full speed without moving and no input frees it; a player reloads the page
      if (P.mode === 'air' && !S.sailing && P.vel && P.vel.y < -30) {
        const w = SR.wedge; if (!w || Math.hypot(P.pos.x - w.x, P.pos.y - w.y, P.pos.z - w.z) > 0.5) SR.wedge = { x: P.pos.x, y: P.pos.y, z: P.pos.z, t: g.time };
        else if (g.time - w.t > 8 && !SR.reloadReq) { say(`FINDING wedged in mid-fall at ${Math.round(P.pos.x)},${Math.round(P.pos.y)},${Math.round(P.pos.z)} (${S.place ? S.place.id : '?'}); jump, roll and stick do nothing: reload the page`); SR.reloadReq = `${Math.round(P.pos.x)},${Math.round(P.pos.y)},${Math.round(P.pos.z)}`; R.wedges.push({ x: P.pos.x, z: P.pos.z }); R.footBlock.push({ x: P.pos.x, z: P.pos.z }, { x: P.pos.x + 2, z: P.pos.z }, { x: P.pos.x - 2, z: P.pos.z }, { x: P.pos.x, z: P.pos.z + 2 }, { x: P.pos.x, z: P.pos.z - 2 }); shoot('wedged'); }
      } else SR.wedge = null;
      if (talkStep()) return;
      if (GEAR.mine && D.panels.kind === 'bag') { gearStep(); return; }
      if (SHOP.want && D.panels.kind === 'shop') { shopStep(); return; }
      // a letter or a sign held up to read: put it down the way a player does
      const paper = g.paused && document.querySelector('.note');
      if (paper && g.time - (SR.readT ?? -9) > 2) { SR.readT = g.time; if (LAYOUT === 'desktop') IN.key('KeyE'); else IN.click(paper); return; }
      if (g.paused) { IN.release(); SR.state = 'paused'; return; }
      if (g.director.holds) { IN.release(); SR.state = 'watching a scene'; if (SR.futile) SR.futile.t = g.time; return; }
      potionStep();
      if (!SR.dieNow && fightStep()) return;
      if (SR.dieNow && S.dead === false && PLAN['mq02_boat#0'] && SR.step.startsWith('mq02_boat:active')) { PLAN['mq02_boat#0'](); return; }
      if (!S.sailing && P.mode === 'ground' && gearStep()) return;
      if (!S.sailing && !g.combat.activeBoss && shopStep()) return;
      if (window.__labTarget) { SR.state = 'lab'; goTo(window.__labTarget); return; } // dev only: try a route outside the story
      // an errand of its own (tools/bots/activities.mjs) in place of a quest: done when it says so
      if (window.__errand) { if (window.__errand({ g, P, S, IN, say, goTo, goUse, goTalk, steer, boardBoat, useIfPrompt, prompt, fightStep, alive, d2 }) === true) { IN.release(); SR.done = true; } return; }
      questStep();
      // stuck watchdog: the same main-quest step for too long
      const lim = (window.__stuckS || 900);
      if (g.time - SR.stepT > lim && !SR.stuck) { SR.stuck = `${SR.step} (${SR.state}) for ${Math.round(g.time - SR.stepT)}s game time at ${[P.pos.x, P.pos.y, P.pos.z].map((n) => n.toFixed(1)).join(',')} mode ${P.mode}`; say('STUCK ' + SR.stuck); }
    } catch (err) { say('ERR ' + (err && err.stack || err)); }
  }, TICK * 1000);
  say(`story bot on (${LAYOUT}), ${W}x${H}`);
  return 'story bot on';
})()

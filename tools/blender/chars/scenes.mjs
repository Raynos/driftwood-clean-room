// Scripted moves for ingame.mjs. PRELUDE runs once in the page and makes `__play`; each scene is a function of it.
/** open ground with a slope between lo and hi (rise per metre), nothing solid within 5 m, near (x, z) */
const find = `(P, lo, hi, cx, cz, R) => { const g = P.g, w = g.world; for (let r = 4; r < R; r += 3) for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, y = w.groundAt(x, z, 400); if (y < 1.2 || y > 90) continue;
  let ok = true, s = 0; for (let k = 0; k < 16 && ok; k++) { const b = k / 16 * 6.283; for (const q of [1, 2.5, 5]) { const h = w.groundAt(x + Math.cos(b) * q, z + Math.sin(b) * q, 400), e = Math.abs(h - y) / q; if (h < 0.7 || e > hi * 1.25 + 0.05) ok = false; if (q === 2.5) s = Math.max(s, e); } }
  if (ok && s >= lo && s <= hi) return [x, z, s]; } return null; }`;

export const PRELUDE = `(() => {
  const g = window.__dw.game, P = window.__play = {}; let cb = null, now = performance.now();
  window.requestAnimationFrame = (f) => { cb = f; return 1; };
  P.g = g; P.cells = []; P.yaw = 0; P.view = { yaw: 90, dist: 5.2, up: 1.0, fov: 24, pitch: 6 }; P.log = [];
  P.wait = () => new Promise((r) => { const t = () => (cb ? r() : setTimeout(t, 5)); t(); });
  const D = Math.PI / 180;
  P.lens = () => { const v = P.view, p = P.at || g.rpos, a = P.yaw + v.yaw * D, d = v.dist, c = Math.cos(v.pitch * D); const V = p.constructor;
    g.cam.shot = { pos: new V(p.x + Math.sin(a) * d * c, p.y + v.up + Math.sin(v.pitch * D) * d, p.z + Math.cos(a) * d * c), look: new V(p.x, p.y + v.up, p.z), fov: v.fov }; g.cam.shotK = 1; };
  P.step = (n = 1) => { for (let i = 0; i < n; i++) { g.cam.yaw = P.yaw; P.lens(); now += 1000 / 60; const f = cb; cb = null; f(now); if (P.onStep) P.onStep(); } };
  P.key = (k, on = true) => { const s = g.input.keys; if (on) s.add(k); else s.delete(k); };
  P.tap = (b) => g.input.press(b); P.up = (b) => g.input.release(b);
  P.cell = (label, w = 240, h = 300) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const s = g.gfx.renderer.domElement, k = s.height / h, x = c.getContext('2d');
    x.drawImage(s, (s.width - w * k) / 2, 0, w * k, s.height, 0, 0, w, h); x.font = '600 13px system-ui'; x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 3; x.strokeText(label, 6, 16); x.fillText(label, 6, 16); P.cells.push(c); };
  P.whole = () => { const s = g.gfx.renderer.domElement; const c = document.createElement('canvas'); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); P.cells.push(c); P.cols = 1; };
  P.strip = (n, every, label = '') => { for (let i = 0; i < n; i++) { P.step(every); P.cell(label + ' ' + g.player.anim.state + (g.hero.anim ? ' ' + g.hero.anim.clip : '')); } };
  P.cols = 8;
  P.tp = (x, z, y) => { g.player.teleport(x, y ?? g.world.groundAt(x, z, 400) + 0.05, z, P.yaw); g.player.yaw = P.yaw; P.step(40); };
  P.finish = () => { if (!P.cells.length) P.cell('nothing filmed'); const W = P.cells[0].width, H = P.cells[0].height, C = Math.min(P.cols, P.cells.length), R = Math.ceil(P.cells.length / C), s = document.createElement('canvas'); s.width = W * C; s.height = H * R; const x = s.getContext('2d'); P.cells.forEach((c, i) => x.drawImage(c, (i % C) * W, Math.floor(i / C) * H)); s.style.cssText = 'position:fixed;left:0;top:0;z-index:99999'; document.body.append(s); P.sheet = s; return 1; };
  P.reset = () => { P.sheet.remove(); P.cells = []; P.cols = 8; P.onStep = null; P.at = null; P.view = { yaw: 90, dist: 5.2, up: 1.0, fov: 24, pitch: 6 }; for (const k of ['KeyW','KeyA','KeyS','KeyD','ShiftLeft','Space']) P.key(k, false); return 1; };
  P.find = (...a) => (${find})(P, ...a); P.open = () => { P.spot = P.spot || P.find(0, 0.09, g.player.pos.x, g.player.pos.z, 200); P.tp(P.spot[0], P.spot[1]); };
  return P.wait().then(() => 1);
})()`;

// one of the folk where they live: standing, turning to him, talking, sitting down, and seen from far
const folk = (id, high, say, flag) => async (P) => {
  if (flag) { P.g.quests.setFlag(flag); P.step(30); }
  const g = P.g, V = g.rpos.constructor, n = g.quests.npcs.find((x) => x.id === id), wait = (ms) => new Promise((r) => setTimeout(r, ms)); P.open(); window.__dw.story.speaker.hush();
  g.player.teleport(n.pos.x + 1.2, g.world.groundAt(n.pos.x + 1.2, n.pos.z + 3, n.pos.y + 3) + 0.05, n.pos.z + 3, 0); P.at = new V(n.pos.x, n.pos.y, n.pos.z);
  for (let i = 0; i < 80 && !g.actors.folk(id); i++) { P.step(2); await wait(100); }
  const f = g.actors.folk(id); if (!f) return 'she never came'; P.step(60); const yaw = () => (g.actors.npcs.get(id).yaw * 180) / Math.PI;
  P.view = { yaw: yaw() - 20, dist: 3.4, up: high * 0.66, fov: 34, pitch: 6 }; for (let i = 0; i < 4; i++) { P.step(30); P.cell('idle'); }
  P.view = { yaw: yaw() + 20, dist: 1.7, up: high, fov: 28, pitch: 3 }; const up = P.onStep; P.onStep = () => { P.view.yaw = yaw() + 20; }; const sp = window.__dw.story.speaker; for (let i = 0; i < 2400 && g.director.holds; i++) { if (g.director.skip) g.director.skip(); P.step(1); } sp.hush(); sp.say([{ id: 'n1', who: id, say }]); for (let i = 0; i < 300 && !(sp.now && sp.now.id === 'n1'); i++) P.step(1); if (g.quests.npcs.find((x) => x.id === id).anim === 'sit') P.step(50); for (let i = 0; i < 8; i++) { P.step(9); const q = g.actors.speaking; P.cell(q ? q.id + ' ' + q.shape : 'nobody speaks'); }
  P.onStep = up; window.__dw.story.speaker.hush(); P.view = { yaw: yaw() + 40, dist: 3.4, up: high * 0.6, fov: 34, pitch: 6 }; const low = f.anim.has('sit') ? 'sit' : 'cheer'; f.scene = low; for (let i = 0; i < 5; i++) { P.step(28); P.cell(low); } f.release(); P.step(130); P.view = { yaw: yaw() + 30, dist: 13, up: high * 0.7, fov: 11, pitch: 6 }; P.step(3); P.cell('13 m, near model'); P.view = { ...P.view, dist: 15.5, fov: 9.3 }; P.step(3); P.cell('15.5 m, far model');
  P.view = { yaw: yaw() + 140, dist: 3.4, up: high * 0.66, fov: 34, pitch: 6 }; P.step(3); P.cell('behind'); P.view = { yaw: yaw() + 90, dist: 3.4, up: high * 0.66, fov: 34, pitch: 6 }; P.step(3); P.cell('side'); P.view = { yaw: yaw() + 35, dist: 4, up: high * 0.5, fov: 34, pitch: 8 }; P.step(3); P.cell('front');
  return { tris: [f.char.near.index.count / 3, f.char.farG.index.count / 3], height: f.height, ground: g.world.groundAt(n.pos.x, n.pos.z, n.pos.y + 1) - n.pos.y, at: [n.pos.x, n.pos.y, n.pos.z].map((v) => +v.toFixed(2)), faces: +n.yaw.toFixed(2) };
};

// one of the people he fights: he comes on, strikes with everything he has, is hit, dazed, and felled by Kit's own sword
const foe = (def, high, hour = null) => async (P) => {
  const g = P.g, V = g.rpos.constructor, wait = (ms) => new Promise((r) => setTimeout(r, ms)); P.open(); window.__dw.story.speaker.hush();
  // the fight stands down for a scripted lens, and in a settlement: this one is only being filmed, on open ground outside the camp
  Object.defineProperty(g.combat, 'scene', { get: () => false, set() {}, configurable: true });
  let at = null; for (const [cx, cz] of [[-110, 70], [-40, 60], [-100, 140], [0, 40], [-20, 110], [30, -190]]) { const f = P.find(0, 0.12, cx, cz, 40); if (f && Math.hypot(f[0] + 70, f[1] - 103) > 24) { at = f; break; } } if (!at) return 'no open ground';
  if (hour !== null) g.world.env.dayPhase = hour;
  g.player.teleport(at[0], g.world.groundAt(at[0], at[1], 400) + 0.05, at[1] - 2, 0); P.step(20); const h = g.player.pos, X = h.x, Z = h.z;
  const e = g.combat.spawn(def, X + 0.5, g.world.groundAt(X + 0.5, Z + 5, 400) + 0.1, Z + 5, { level: 3, tag: 'lab', aggro: true }), view = () => g.actors.enemies.get(e.id), seen = {}; if (e.habitat === 'water') e.habitat = 'land'; P.onStep = () => { g.combat.peace = 0; g.player.hp = g.player.maxHp ?? 999; e.maxHp = 9999; if (!P.kill && e.alive) e.hp = 9999; const v = view(); if (v && v.foe) seen[v.foe.anim.clip] = 1; };
  for (let i = 0; i < 80 && !(view() && view().foe); i++) { P.step(1); await wait(100); } if (!view() || !view().foe) return 'he never came';
  const mid = () => { const k = Math.min(0.5, 1.1 / Math.max(0.1, Math.hypot(h.x - e.pos.x, h.z - e.pos.z))); P.at = new V(e.pos.x + (h.x - e.pos.x) * k, Math.min(h.y, e.pos.y), e.pos.z + (h.z - e.pos.z) * k); }, face = (y, dist, up, fov) => { P.at = new V(e.pos.x, e.pos.y, e.pos.z); P.view = { yaw: e.yaw * 57.3 + y - P.yaw * 57.3, dist, up, fov, pitch: 4 }; };
  const name = () => view().foe.anim.clip + ' ' + e.ai; for (let i = 0; i < 6; i++) { face(30, 4.2, high * 0.6, 32); P.step(8); P.cell(name()); } face(15, 3.4, high, 15); P.step(1); P.cell('close');
  const done = {}; let cells = 0;
  for (let i = 0; i < 1800 && cells < 40; i++) { mid(); P.view = { yaw: (Math.atan2(h.x - e.pos.x, h.z - e.pos.z) - P.yaw) * 57.3 - 75, dist: 6.6 * Math.max(1, high / 1.7), up: 0.95 * Math.max(1, high / 1.7), fov: 30, pitch: 5 }; P.step(1); const a = e.atk; if (a && e.ai === 'windup' && !done[a.id]) { done[a.id] = 1; const T = a.windup + a.active + a.recover * 0.5; for (let k = 0; k < 13; k++) { while (e.atk === a && e.atkT < T * k / 12) { mid(); P.step(1); } P.cell(a.id + ' ' + e.atkT.toFixed(2) + (e.ai === 'attack' ? ' HIT' : '')); cells++; } } if (e.ai !== 'windup' && Object.keys(done).length >= (e.def?.attacks?.length ?? 2)) break; }
  // a boss chooses for himself: hand him one attack at a time, and see each through
  if (e.script) { P.cells.length = Math.min(P.cells.length, 8); const own = e.script.lists; for (const a of e.def.attacks) { if (a.auto) continue; e.script.lists = [[a], [a], [a]]; for (const k of e.def.attacks.keys()) e.cds[k] = 0; let shot = 0;
      for (let i = 0; i < 900 && !shot; i++) { P.view = { yaw: 80, dist: 9, up: 1.3, fov: 34, pitch: 6 }; P.at = new V(e.pos.x, e.pos.y, e.pos.z); const d = Math.hypot(e.pos.x - h.x, e.pos.z - h.z); if (i % 60 === 0 && (d < (a.minRange || 0) + 0.8 || d > 11)) { const r = Math.max(2.6, (a.minRange || 0) + 1.6); g.player.teleport(e.pos.x + (X - e.pos.x) / Math.max(1, Math.hypot(X - e.pos.x, Z - e.pos.z)) * r, h.y + 0.1, e.pos.z + (Z - e.pos.z) / Math.max(1, Math.hypot(X - e.pos.x, Z - e.pos.z)) * r, 0); } P.step(1); const q = e.atk;
        if (q && q.id === a.id && e.ai === 'windup') { shot = done[a.id] = 1; const T = q.windup + q.active + q.recover * 0.5; for (let k = 0; k < 8; k++) { while (e.atk === q && e.atkT < T * k / 7.5) { P.at = new V(e.pos.x, e.pos.y, e.pos.z); P.step(1); } P.cell(a.id + ' ' + e.atkT.toFixed(2) + (e.ai === 'attack' ? ' HIT' : '')); } } } } e.script.lists = own; const f = view()?.foe; g.combat.clearTag('lab'); P.step(4); delete g.combat.scene; g.combat.scene = false; return { done: Object.keys(done), seen: Object.keys(seen), height: f?.height }; }
  while (P.cells.length % 8) P.cell(' '); g.player.teleport(e.pos.x + Math.sin(e.yaw) * 1.7, g.world.groundAt(e.pos.x + Math.sin(e.yaw) * 1.7, e.pos.z + Math.cos(e.yaw) * 1.7, e.pos.y + 1) + 0.05, e.pos.z + Math.cos(e.yaw) * 1.7, e.yaw + Math.PI); g.player.yaw = e.yaw + Math.PI;
  P.kill = true; e.hp = 1; for (let i = 0; i < 90 && e.alive; i++) { mid(); if (i % 20 === 0) P.tap('attack'); P.step(1); if (i % 20 === 1) P.up('attack'); } for (let i = 0; i < 8; i++) { face(70, 5.4, 0.7, 32); P.cell('felled ' + e.deadT.toFixed(2)); P.step(6); } P.kill = false; delete g.combat.scene; g.combat.scene = false;
  const f = view()?.foe; return { at, done: Object.keys(done), seen: Object.keys(seen), alive: e.alive, height: f?.height };
};

// the other sailors, a row each: standing by, close, running, a rod out, on guard, two cuts at somebody, sat down, at the tiller
const crew = (...ids) => async (P) => {
  const g = P.g, V = g.rpos.constructor, L = window.__dw.life, view = L.sailorView, wait = (ms) => new Promise((r) => setTimeout(r, ms)), was = L.sailors.step; P.open(); window.__dw.story.speaker.hush(); L.sailors.step = () => {}; const out = {}, [x, z] = P.spot, far = L.sailors.list.map((s) => [s, s.x, s.z]);
  const sea = (() => { for (let r = 20; r < 400; r += 6) for (let i = 0; i < 32; i++) { const a = i / 32 * 6.283, u = x + Math.cos(a) * r, w = z + Math.sin(a) * r; if (g.world.terrain.upperAt(u, w) < -4) return [u, w]; } return null; })();
  for (const id of ids) {
    const s = L.sailors.list.find((q) => q.def.id === id); if (!s) { out[id] = 'nobody'; continue; } for (const [q] of far) if (q !== s) { q.x = 9e3; q.z = 9e3; }
    Object.assign(s, { x: x + 2.2, z: z + 1.6, yaw: 0, speed: 0, mode: 'do', doing: 'shop', foe: null, wave: 0, cheer: 0, held: false }); const b = () => view.bodies.get(id), at = (u, w, y) => { P.at = new V(u, y ?? g.world.groundAt(u, w, 400), w); };
    for (let i = 0; i < 80 && !(b() && b().f); i++) { P.step(2); await wait(100); } if (!b() || !b().f) { out[id] = 'never came'; continue; }
    const hi = b().f.height * 0.9; at(s.x, s.z); P.view = { yaw: 24, dist: 3.8, up: hi * 0.58, fov: 34, pitch: 6 }; s.doing = 'chat'; P.step(40); P.cell(id); P.view = { yaw: 24, dist: 1.8, up: hi, fov: 26, pitch: 3 }; P.step(20); P.cell('close');
    s.speed = 4; P.view = { yaw: 62, dist: 3.8, up: hi * 0.55, fov: 34, pitch: 6 }; P.step(33); P.cell('run'); P.step(9); P.cell('run'); s.speed = 0; s.doing = 'fish'; P.view = { ...P.view, yaw: 70, dist: 5.4 }; P.step(40); P.cell('fish');
    s.doing = 'fight'; s.foe = { name: 'Gull Corsair', x: s.x, z: s.z + 1.7, hp: 1, age: 0, blows: 0, dead: -1 }; for (let i = 0; i < 60 && !b().man; i++) { P.step(2); await wait(60); } P.view = { yaw: 90, dist: 5.4, up: hi * 0.55, fov: 34, pitch: 6 }; at(s.x, s.z + 0.8); P.step(40); P.cell('ready'); for (const k of [1, 2]) { s.swings++; P.step(k === 1 ? 17 : 19); P.cell('cut ' + k); P.step(30); }
    s.foe = null; s.doing = 'rest'; at(s.x, s.z); P.view = { yaw: 40, dist: 3.8, up: hi * 0.4, fov: 34, pitch: 8 }; P.step(100); P.cell('sit');
    if (sea) { s.mode = 'sail'; s.boat.moored = false; s.boat.x = s.x = sea[0]; s.boat.z = s.z = sea[1]; s.boat.yaw = 0; g.player.teleport(x, g.world.groundAt(x, z, 400) + 0.05, z, 0); at(sea[0], sea[1] - 0.6, 0.3); P.view = { yaw: 70, dist: 6.5, up: 0.9, fov: 34, pitch: 10 }; P.step(60); P.cell('sail'); }
    out[id] = { height: +b().f.height.toFixed(2), tris: [b().f.char.near.index.count / 3, b().f.char.farG.index.count / 3], man: !!b().man };
  }
  P.cols = 10; for (const [q, a, c] of far) { q.x = a; q.z = c; } L.sailors.step = was; return out;
};

// a scene is sent as its source: one made for somebody is [maker, ...what it is told]
export const SCENES = {
  nana: [folk, 'nana', 1.25, 'Eat first. Then you may be brave, and not one minute before.'],
  pip: [folk, 'pip', 1.05, 'Permission to come aboard! I have a sword, and a map, and it is on my head!'],
  fitch: [folk, 'fitch', 1.5, 'Go away! All of you! I am not in!'],
  lumen: [folk, 'lumen', 1.58, 'Three lanterns. The Falls, the Standing Kelp, the Shell Dunes. Light them, and the sky lifts a little.'],
  marin: [folk, 'marin', 1.5, 'You left a lamp on. I saw it, you know. Every single night.', 'ending_seen'],
  // the villages and the Deep
  juno: [folk, 'juno', 1.54, 'Mind the wet paint. And the dry paint. It is all paint, really.'],
  odessa: [folk, 'odessa', 1.67, 'Anchor down, mouth shut, eyes on the water. That is the whole job.'],
  tully: [folk, 'tully', 1.62, 'Fresh this morning! Well. Fresh when it was morning.'],
  marisol: [folk, 'marisol', 1.44, 'Sit down, you look like something the tide thought better of.'],
  rook: [folk, 'rook', 1.69, 'I counted them twice. There is one more boat than there are people.'],
  wren: [folk, 'wren', 1.22, 'These boards have held me ninety years. They will hold you a minute.'],
  teo: [folk, 'teo', 1.20, 'Can you really breathe down there? Show me! Show me now!'],
  gus: [folk, 'gus', 1.49, 'Shh. The big one is listening.'],
  quill: [folk, 'quill', 1.69, 'It is all written down. Nobody reads it, but it is written down.'],
  barnaby: [folk, 'barnaby', 1.59, 'I have pulled worse than you out of worse than that.'],
  margo: [folk, 'margo', 1.49, 'Forty years on that bell. It has never once rung itself.'],
  hollis: [folk, 'hollis', 1.55, 'The nets come up lighter every week.'],
  ines: [folk, 'ines', 1.61, 'If it is broken, bring it here. If it is not, bring it anyway.'],
  mote: [folk, 'mote', 1.05, 'You are very dry. Is it sore, being dry?'],
  flicker: [folk, 'flicker', 1.55, 'I dance so the dark has something to look at.'],
  wick: [folk, 'wick', 1.73, 'We were the lamp lighters. Now we are only the lamps.'],
  dim: [folk, 'dim', 1.00, 'I am not hiding. I am only being small.'],
  brakka: [folk, 'brakka', 1.84, 'Hold still. This is iron. It will not bite unless you do.'],
  // the new land
  dorrit: [folk, 'dorrit', 1.42, 'I hear everything at this tub, and I name no names.'],
  caskie: [folk, 'caskie', 1.47, 'Slow fire. Slow tar. That is all there is to it.'],
  clover: [folk, 'clover', 1.46, 'It is not a yawn. It is the oven. The oven is warm.'],
  hob: [folk, 'hob', 1.55, 'She floats. I would not put it more strongly than that.'],
  sela: [folk, 'sela', 1.5, 'Broken things come here. Mostly pots.'],
  minnow: [folk, 'minnow', 1.13, 'You have to whisper now. The crabs are asleep.'],
  osk: [folk, 'osk', 1.6, 'Biggest fish on the island! And I will tell you where, if you keep it quiet.'],
  tansy: [folk, 'tansy', 1.47, 'Every plank of that bridge is mine. Ask me about the third one!'],
  pell: [folk, 'pell', 1.58, 'The wind has had four of my hats. I think it is saving up.'],
  // the ending, through the director's own lens: who sits, who stands, and whether Marin gets down onto her log
  supper: async (P) => {
    const g = P.g, wait = (ms) => new Promise((r) => setTimeout(r, ms)), who = ['marin', 'nana', 'pip', 'fitch', 'lumen'], n = (id) => g.quests.npcs.find((q) => q.id === id); P.open(); window.__dw.story.speaker.hush();
    g.player.teleport(-74, g.world.groundAt(-74, 104, 12) + 0.05, 104, 0); const mod = await import('/src/game/shots/supper.ts'), lens = P.lens; P.lens = () => {}; let over = false; g.cam.shot = null;
    try { if (!mod.supper(g, () => { over = true; })) return 'it did not start'; for (let i = 0; i < 60 && !who.every((id) => g.actors.folk(id)); i++) { P.step(1); await wait(100); } const missing = who.filter((id) => !g.actors.folk(id));
      P.cols = 4; for (let i = 0; i < 24 && !over; i++) { P.step(66); const m = g.actors.folk('marin'); P.cell('kit ' + (g.hero.anim ? g.hero.anim.clip : '?') + ', marin ' + (m ? m.anim.clip : '?'), 480, 270); } return { missing, over, heights: who.map((id) => +(n(id).pos.y).toFixed(2)) }; } finally { P.lens = lens; }
  },
  deckhand: [foe, 'bilgeDeckhand', 1.62],
  cutthroat: [foe, 'cutthroat', 1.7],
  // Scuttle on his own deck, felled by Kit, then sitting there and saying his piece while she sails on
  beaten: async (P) => {
    const g = P.g, S = g.setPieces, V = g.rpos.constructor, wait = (ms) => new Promise((r) => setTimeout(r, ms)), sp = window.__dw.story.speaker, w = new V(); P.open(); sp.hush();
    Object.defineProperty(g.combat, 'scene', { get: () => false, set() {}, configurable: true }); S.gullToWorld([0.6, 3.9, -8.0], w); g.player.teleport(w.x, w.y, w.z, S.gull.yaw + Math.PI); P.step(30);
    S.gullToWorld([0, 3.8, -9.6], w); const e = g.combat.spawn('captainScuttle', w.x, w.y, w.z, { level: 12, tag: 'gull:captain' }), view = () => g.actors.enemies.get(e.id); e.yaw = S.gull.yaw; let aim = null; P.onStep = () => { g.player.hp = g.player.maxHp ?? 999; if (aim) on(...aim); };
    for (let i = 0; i < 80 && !(view() && view().foe); i++) { P.step(1); await wait(100); } if (!view() || !view().foe) return 'he never came';
    const B = () => g.actors.beaten, on = (yaw, dist, up, fov, pitch = 6) => { const r = B() ? B().foe.root : null; P.at = r ? r.position.clone() : new V(e.pos.x, e.pos.y, e.pos.z); const f = new V(0, 0, 1); if (r) f.applyQuaternion(r.quaternion); else f.set(Math.sin(e.yaw), 0, Math.cos(e.yaw)); P.view = { yaw: (Math.atan2(f.x, f.z) - P.yaw) * 57.3 + yaw, dist, up, fov, pitch }; };
    on(30, 5.5, 1.3, 32); P.step(3); P.cell('before'); e.hp = 1; for (let i = 0; i < 160 && e.alive; i++) { on(60, 6, 1.0, 34); g.player.yaw = Math.atan2(e.pos.x - g.player.pos.x, e.pos.z - g.player.pos.z); if (i % 20 === 0) P.tap('attack'); P.step(1); if (i % 20 === 1) P.up('attack'); } if (e.alive) return 'he would not fall';
    aim = [40, 5, 0.9, 34, 16]; for (let i = 0; i < 15; i++) { P.step(1); P.cell('beaten ' + (B() ? B().t.toFixed(2) : 'NO')); P.step(6); }
    for (let i = 0; i < 4; i++) { aim = [25, 3.4, 0.7, 32, 14]; P.step(24); P.cell('sits'); } if (!g.actors.speaking) sp.say([{ id: 'b1', who: 'scuttle', say: 'She came back, you know. Next day. Every coin I had paid her, and her boots, and her ring.' }]);
    for (let i = 0; i < 12; i++) { aim = [14, 2.4, 0.95, 26, 8]; P.step(14); P.cell('says ' + (g.actors.speaking ? g.actors.speaking.id + ' ' + g.actors.speaking.shape : '')); }
    aim = [12, 5.5, 1.0, 40, 26]; P.step(3); P.cell('from off'); const held = !!B(), t = B() && B().t; g.player.teleport(-70, 6, 103, 0); P.step(10); const left = !!B(); delete g.combat.scene; g.combat.scene = false;
    return { held, t, stillThereOnceKitHasGone: left };
  },
  ghost: [foe, 'lostSailor', 1.66, 0.86],
  captain: [foe, 'captainScuttle', 2.2],
  admiral: [foe, 'admiralMaw', 3.0],
  gunner: [foe, 'powderMonkey', 1.39],
  corsair: [foe, 'gullCorsair', 1.69],
  marine: [foe, 'keepMarine', 1.61],
  golem: [foe, 'coralGolem', 2.0],
  sentinel: [foe, 'drownedSentinel', 1.81],
  crewA: [crew, 'marlo', 'kaia', 'wim', 'sunny'],
  crewB: [crew, 'nell', 'bram', 'pem', 'dax'],
  // the palace guard where they stand their watch, in the water of the Deep
  guard: async (P) => {
    const g = P.g, V = g.rpos.constructor, wait = (ms) => new Promise((r) => setTimeout(r, ms)); P.open(); window.__dw.story.speaker.hush(); Object.defineProperty(g.combat, 'scene', { get: () => false, set() {}, configurable: true });
    const gy = g.world.groundAt(165, 165, -100); g.player.teleport(165, gy + 1.2, 185, 0); const all = () => [...g.actors.enemies.values()].filter((v) => v.foe), near = () => g.combat.enemies.filter((e) => e.def.id === 'drownedSentinel' && e.alive).sort((a, b) => Math.hypot(a.pos.x - g.player.pos.x, a.pos.z - g.player.pos.z) - Math.hypot(b.pos.x - g.player.pos.x, b.pos.z - g.player.pos.z))[0]; let e = null;
    for (let i = 0; i < 90 && !(e && g.actors.enemies.get(e.id) && g.actors.enemies.get(e.id).foe); i++) { P.step(3); await wait(100); if (g.director.holds && g.director.skip) g.director.skip(); e = near(); } if (!e) return { none: g.combat.enemies.length, foes: all().length }; const log = [];
    P.onStep = () => { g.player.hp = g.player.maxHp ?? 999; P.at = new V(e.pos.x, e.pos.y, e.pos.z); }; for (let i = 0; i < 24; i++) { P.view = { yaw: e.yaw * 57.3 + (i < 8 ? 30 : 70) - P.yaw * 57.3, dist: 5.6, up: 0.9, fov: 34, pitch: 5 }; P.step(14); const f = g.actors.enemies.get(e.id)?.foe; P.cell((f ? f.anim.clip : 'V2') + ' ' + e.ai); if (i === 8) g.player.teleport(e.pos.x + 3, e.pos.y + 0.2, e.pos.z + 3, 0); log.push(+(e.pos.y - g.world.groundAt(e.pos.x, e.pos.z, e.pos.y + 1)).toFixed(2)); }
    P.onStep = null; delete g.combat.scene; g.combat.scene = false; return { log };
  },
  // the lost sailor going from one place to another: out from the feet up, and in again
  blink: async (P) => {
    const g = P.g, V = g.rpos.constructor, wait = (ms) => new Promise((r) => setTimeout(r, ms)); P.open(); window.__dw.story.speaker.hush(); const [x, z] = P.spot, e = g.combat.spawn('lostSailor', x + 2.5, g.world.groundAt(x + 2.5, z + 1, 400), z + 1, { level: 5 }), v = () => g.actors.enemies.get(e.id);
    for (let i = 0; i < 80 && !(v() && v().foe); i++) { P.step(1); await wait(100); } if (!v() || !v().foe) return 'he never came'; const f = v().foe, real = f.gone.bind(f); let k = 0; f.gone = () => real(k); P.onStep = () => { P.at = new V(e.pos.x, e.pos.y, e.pos.z); }; P.view = { yaw: 20, dist: 4, up: 0.95, fov: 34, pitch: 4 };
    for (const q of [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1]) { k = q; P.step(4); P.cell('gone ' + q); } P.onStep = null; e.hp = 0; return { fade: e.vars.fade ?? null };
  },
  // what stands inside somebody: every drawn thing whose box holds their face, by the names above it
  inside: async (P) => {
    const g = P.g, V = g.rpos.constructor, wait = (ms) => new Promise((r) => setTimeout(r, ms)), id = 'dim', n = g.quests.npcs.find((q) => q.id === id); P.open(); g.player.teleport(n.pos.x + 1.2, n.pos.y + 0.1, n.pos.z + 3, 0); for (let i = 0; i < 80 && !g.actors.folk(id); i++) { P.step(2); await wait(100); } P.step(60); P.at = new V(n.pos.x, n.pos.y, n.pos.z); P.view = { yaw: 30, dist: 3, up: 0.8, fov: 34, pitch: 5 }; P.step(2); P.cell('as it is');
    const cand = [], B = new V(), I = new V(), near = new V(n.pos.x, n.pos.y + 0.9, n.pos.z); g.gfx.scene.traverseVisible((o) => { if (!o.isMesh || !o.geometry.attributes.position) return; const pa = o.geometry.attributes.position, m = o.matrixWorld, c = o.isInstancedMesh ? o.count : 1; let d = 1e9; if (o.isInstancedMesh && c * pa.count > 4e6) return;
      for (let k = 0; k < c; k++) { let M = m; if (o.isInstancedMesh) { M = m.clone(); o.getMatrixAt(k, M); M.premultiply(m); if (I.setFromMatrixPosition(M).distanceTo(near) > 12) continue; } for (let q = 0; q < pa.count; q++) { const e = B.fromBufferAttribute(pa, q).applyMatrix4(M).distanceTo(near); if (e < d && e > 0.02) d = e; } } if (d < 0.7) cand.push([o, d]); });
    const path = (o) => { const a = []; for (let q = o; q && a.length < 6; q = q.parent) a.push((q.name || q.type) + (q.isInstancedMesh ? 'x' + q.count : '')); return a.join(' < '); }, out = []; P.cols = 8;
    for (const [o, d] of cand.slice(0, 22)) { o.visible = false; P.step(1); o.visible = false; g.gfx.renderer.render && 0; P.cell('- ' + (o.name || o.parent?.name || o.type).slice(0, 26)); o.visible = true; out.push(d.toFixed(2) + ' ' + path(o)); } return out;
  },
  // Kit going up the mast to a zipline, and away down it
  climb: async (P) => {
    const g = P.g, T = g.traversal; P.open(); window.__dw.story.speaker.hush(); g.player.teleport(-210.5, g.world.groundAt(-210.5, -205.6, 400) + 0.05, -205.6, Math.PI); P.step(40); const got = T.startZipline('zip_stormwatch'); const seen = [];
    P.view = { yaw: 30, dist: 4.4, up: 1.0, fov: 30, pitch: 4 }; for (let i = 0; i < 8; i++) { P.step(8); seen.push(T.zip.climbing); P.cell((T.zip.climbing ? 'up ' : 'not ') + (g.hero.anim ? g.hero.anim.clip : '?')); } P.view = { yaw: 130, dist: 4.4, up: 1.0, fov: 30, pitch: 4 }; for (let i = 0; i < 4; i++) { P.step(8); P.cell(g.hero.anim ? g.hero.anim.clip : '?'); }
    for (let i = 0; i < 1500 && T.zip.climbing; i++) P.step(1); for (let i = 0; i < 4; i++) { P.step(10); P.cell('ride ' + (g.hero.anim ? g.hero.anim.clip : '?')); } return { got, seen };
  },
  // Marin on the Throne, state by state
  throne: async (P) => {
    const g = P.g, V = g.rpos.constructor, T = g.throne, wait = (ms) => new Promise((r) => setTimeout(r, ms)); P.open(); g.player.teleport(0, -211.9, 8, Math.PI); T.set('open', 0); P.step(5);
    for (let i = 0; i < 80 && !T.marin.folk; i++) { P.step(2); await wait(100); }
    if (!T.marin.folk) return 'she never came'; P.step(40); const look = (yaw, dist, up, fov) => { P.at = new V(0, -211.1, -2.0); P.view = { yaw, dist, up, fov, pitch: 2 }; };
    look(12, 6, 1.4, 30); for (let i = 0; i < 3; i++) { P.step(40); P.cell('open'); } look(20, 2.6, 2.0, 30); P.step(2); P.cell('open, close');
    look(12, 6, 1.4, 30); T.set('broken', 1); for (let i = 0; i < 6; i++) { P.step(20); P.cell('broken'); } T.set('held', 1); for (let i = 0; i < 10; i++) { P.step(24); P.cell('held ' + (i * 0.4).toFixed(1)); }
    look(20, 3.2, 1.6, 34); P.step(3); P.cell('held, close'); const sp = window.__dw.story.speaker; for (let i = 0; i < 2400 && g.director.holds; i++) P.step(1); sp.hush(); sp.say([{ id: 'm1', who: 'marin', say: 'You came all this way down. You daft, brave, wonderful boy.' }]); for (let i = 0; i < 300 && !(sp.now && sp.now.id === 'm1'); i++) P.step(1); for (let i = 0; i < 8; i++) { look(20, 3.2, 1.62, 20); P.at.x = -0.3; P.step(8); P.cell('says ' + T.marin.mouth); } sp.hush(); const own = T.marin.folk.height; T.release(); return { own };
  },
  // who speaks moves their mouth: Kit and Nana with no recording, then Kit with a made-up one (quiet, silent, loud) heard through the real analyser
  speech: async (P) => {
    const g = P.g, st = window.__dw.story, V = g.rpos.constructor; P.open(); g.quests.setFlag('x'); st.speaker.hush();
    P.view = { yaw: 24, dist: 2.0, up: 1.42, fov: 22, pitch: 2 }; st.speaker.say([{ id: 'no1', who: 'kit', say: 'You left a lamp on. I kept it lit, a whole year.' }]); P.step(4);
    for (let i = 0; i < 16; i++) { P.step(7); P.cell('kit ' + (g.actors.speaking ? g.actors.speaking.shape : 'done')); }
    const n = g.quests.npcs.find((x) => x.id === 'nana'); st.speaker.hush();
    if (n) { g.player.teleport(n.pos.x + 1.6, g.world.groundAt(n.pos.x + 1.6, n.pos.z + 1.6, 400) + 0.05, n.pos.z + 1.6, 0); P.step(90); P.at = new V(n.pos.x, n.pos.y, n.pos.z); P.view = { yaw: g.actors.npcs.get('nana').yaw * 57.3 + 12, dist: 1.9, up: 1.35, fov: 28, pitch: 4 }; P.step(5);
      st.speaker.say([{ id: 'no2', who: 'nana', say: 'Eat first. Then you may be brave.' }]); P.step(4); for (let i = 0; i < 8; i++) { P.step(7); P.cell('nana ' + (g.actors.speaking ? g.actors.speaking.shape : 'done')); } P.at = null; }
    const rate = 44100, N = 40, ctx = new OfflineAudioContext(1, rate * 2.1, rate), bus = ctx.createGain(); bus.connect(ctx.destination); Object.defineProperty(ctx, 'state', { value: 'running' });
    const b = ctx.createBuffer(1, rate * 2, rate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) { const t = i / rate; a[i] = (t < 0.6 ? 0.16 : t < 1.2 ? 0 : 0.5) * Math.sin(i * 0.03) * (0.6 + 0.4 * Math.sin(t * 30)); }
    const src = ctx.createBufferSource(); src.buffer = b; src.connect(bus); src.start(0);
    const real = g.audio, eng = { ctx, voiceBus: bus, duck() {} }; g.audio = new Proxy(real, { get: (o, k) => { if (k === 'engine') return eng; const v = o[k]; return typeof v === 'function' ? v.bind(o) : v; } });
    st.speech.has = (id) => id === 't1'; st.speech.secs = () => 2; st.speech.play = () => {}; P.open(); P.view = { yaw: 24, dist: 2.0, up: 1.42, fov: 22, pitch: 2 }; st.speaker.hush(); P.step(2); st.speaker.say([{ id: 't1', who: 'kit', say: 'Never have I ever wanted a warm plate so badly in all my life.' }]); P.step(1);
    const seen = []; for (let i = 1; i < N; i++) ctx.suspend(i * 0.05).then(() => { P.step(3); const v = g.actors.speaking && g.actors.speaking.shape; seen.push([+(i * 0.05).toFixed(2), v]); if (i % 5 === 0) P.cell((i * 0.05).toFixed(2) + ' ' + v); ctx.resume(); });
    await ctx.startRendering(); g.audio = real; for (const k of ['has', 'secs', 'play']) delete st.speech[k]; return { seen };
  },
  run: async (P) => { P.open(); P.cell('stand'); P.key('KeyW'); P.strip(11, 3); P.key('ShiftLeft'); P.step(20); P.strip(8, 3); P.key('ShiftLeft', false); P.key('KeyW', false); P.strip(12, 4); },
  about: async (P) => { P.open(); P.key('KeyW'); P.step(30); P.yaw += Math.PI; P.view.yaw -= 180; P.strip(16, 2); P.key('KeyW', false); },
  jump: async (P) => { P.open(); P.key('KeyW'); P.step(20); P.tap('jump'); P.step(1); P.strip(7, 4); P.up('jump'); P.tap('jump'); P.step(1); P.up('jump'); P.strip(17, 4); P.key('KeyW', false); },
  combo: async (P) => { P.open(); for (let i = 0; i < 3; i++) { P.tap('attack'); P.step(1); P.up('attack'); P.strip(8, i === 2 ? 4 : 3); } P.strip(8, 5); },
  heavy: async (P) => { P.open(); P.tap('heavy'); P.step(1); P.up('heavy'); P.strip(24, 3); },
  roll: async (P) => { P.open(); P.key('KeyW'); P.step(20); P.tap('dodge'); P.step(1); P.up('dodge'); P.strip(16, 2); P.key('KeyW', false); },
  slope: async (P) => { const s = P.find(0.3, 0.6, P.g.player.pos.x, P.g.player.pos.z, 220); if (!s) return 'no slope'; P.view.dist = 4.2; P.view.up = 0.8;
    for (const a of [0, 1.57, 3.14, 4.71]) { P.yaw = a; P.tp(s[0], s[1]); for (const v of [90, 20]) { P.view.yaw = v; P.step(6); P.cell('slope ' + s[2].toFixed(2) + ' yaw ' + a.toFixed(1)); } }
    P.view.yaw = 90; P.yaw = 0; P.tp(s[0], s[1]); P.key('KeyW'); P.step(10); P.strip(8, 3); P.key('KeyW', false); return s; },
  weapons: async (P) => { P.open(); const pr = P.g.progress; P.view.dist = 4.6; P.cols = 9; const K = Object.getOwnPropertyDescriptor(pr, 'melee');
    for (const m of ['driftSword', 'anchor', 'trident']) { Object.defineProperty(pr, 'melee', { value: m, configurable: true, writable: true }); P.step(10); for (const v of [90, 20, 200]) { P.view.yaw = v; P.step(30); P.cell(m); } P.key('KeyW'); P.view.yaw = 90; P.step(24); P.strip(3, 5, m); P.key('KeyW', false); P.step(40); P.tap('attack'); P.step(1); P.up('attack'); P.strip(3, 8, m); P.step(400); }
    if (K) Object.defineProperty(pr, 'melee', K); else delete pr.melee; },
  guns: async (P) => { P.open(); const pr = P.g.progress; P.view.dist = 4.6; P.cols = 6; const h = P.g.hero, up = h.update.bind(h);
    for (const r of ['flintlock', 'harpoon', 'blunderbuss']) { const sw = h.setWeapons.bind(h); h.setWeapons = (m, t) => sw(m, t, r, P.aim ? 'ranged' : 'melee'); h.update = (d, n, s) => up(d, n, P.aim ? { ...s, move: 'aim' } : s);
      P.aim = false; for (const v of [90, 200]) { P.view.yaw = v; P.step(20); P.cell(r + ' stowed'); } P.aim = true; for (const v of [90, 20, -90, 200]) { P.view.yaw = v; P.step(20); P.cell(r + ' aim'); } h.setWeapons = sw; } h.update = up; void pr; },
  swim: async (P) => { P.yaw = Math.PI; P.view.dist = 5; const p = P.g.player.pos, w = P.g.world; let z = p.z, x = p.x, f = 0; for (let r = 10; r < 240 && !f; r += 4) for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, X = p.x + Math.cos(a) * r, Z = p.z + Math.sin(a) * r; if (w.groundAt(X, Z, 60) < -9) { x = X; z = Z; f = 1; break; } }
    P.g.player.teleport(x, -1.3, z, P.yaw); P.step(60); P.strip(4, 12); P.key('KeyW'); P.step(30); P.strip(12, 5); P.key('ShiftLeft'); P.step(30); P.strip(8, 4); P.key('ShiftLeft', false); P.view.pitch = -8; P.tap('dive'); P.step(30); P.up('dive'); P.strip(8, 5); P.key('ShiftLeft'); P.step(30); P.strip(8, 5); P.tap('dodge'); P.step(1); P.up('dodge'); P.strip(8, 3); return [x, z]; },
  // the helm, the manta, a zipline, a high dive and a haul out: does he fit what was built for a shorter boy
  craft: async (P) => { const g = P.g, pl = g.player, w = g.world, S = g.systems, T = g.traversal ?? S.traversal, X = -40, Z = 30; P.cols = 8; P.view.dist = 6; P.log = [];
    const deep = (x0, z0) => { for (let r = 0; r < 240; r += 4) for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r; if (w.groundAt(x, z, 60) < -9) return [x, z]; } };
    const [x, z] = deep(X, Z); P.yaw = 0; g.progress.flags?.add?.('boat'); const own = g.progress.has.bind(g.progress); g.progress.has = (k) => k === 'boat' || k === 'mantaWhistle' || own(k);
    try { pl.teleport(x, w.sea.surfaceAt(x, z) + 0.5, z, 0); P.step(20); if (!S.boat) P.log.push('no boat'); else { S.boat.place(x, z, 0); pl.teleport(x, w.sea.surfaceAt(x, z) + 0.5, z, 0); pl.mount(S.boat); S.sailing_ = true; P.view.up = 1.0; P.view.pitch = 12; P.step(30); P.key('KeyW'); for (const v of [90, 20, -60, 180]) { P.view.yaw = v; P.step(20); P.cell('sail ' + v); } P.key('KeyA'); P.step(40); P.view.yaw = 150; P.step(1); P.cell('sail turning'); P.view.yaw = 30; P.step(1); P.cell('sail turning'); P.key('KeyA', false); P.key('KeyW', false); pl.dismount?.(); S.sailing_ = false; } } catch (e) { P.log.push('sail ' + e.message); }
    try { pl.teleport(x + 30, -3, z, 0); P.view.pitch = 6; P.step(40); T.callManta(); P.step(40); P.key('KeyW'); for (const v of [90, 20]) { P.view.yaw = v; P.step(30); P.cell('manta ' + pl.anim.state); } P.key('KeyW', false); T.dismountManta?.(); } catch (e) { P.log.push('manta ' + e.message); }
    try { const q = T.zips[0]; const c = q.cable[0]; P.yaw = Math.atan2(q.cable[1].x - c.x, q.cable[1].z - c.z); pl.teleport(c.x, c.y, c.z, P.yaw); P.step(4); T.startZipline(q.id); P.view.up = 1.4; for (let i = 0; i < 120 && pl.anim.state !== 'zip'; i++) P.step(1); P.step(15); for (const v of [90, 20, 160, -60]) { P.view.yaw = v; P.step(8); P.cell('zip ' + pl.anim.state); } P.view.up = 1.0; for (let i = 0; i < 900 && pl.anim.state === 'zip'; i++) P.step(1); } catch (e) { P.log.push('zip ' + e.message); }
    try { P.yaw = 0; pl.teleport(x, 9, z, 0); P.view.yaw = 90; P.key('KeyW'); for (let i = 0; i < 200 && pl.mode !== 'swim'; i++) P.step(1); P.strip(8, 4); P.key('KeyW', false); } catch (e) { P.log.push('plunge ' + e.message); }
    // a ledge over deep enough water
    let led = null; const sw = pl.swim; pl.teleport(x, w.sea.surfaceAt(x, z) - 1.35, z, 0); P.step(10);
    for (let r = 10; r < 170 && !led; r += 2) for (let i = 0; i < 60 && !led; i++) { const a = i / 60 * 6.283, ox = -64 + Math.cos(a) * r, oz = 108 + Math.sin(a) * r; if (w.groundAt(ox, oz, 1.3) > -2.2) continue; const sf = w.sea.surfaceAt(ox, oz); pl.pos.set(ox, sf - 1.35, oz);
      for (let k = 0; k < 8 && !led; k++) { const b = k / 8 * 6.283; if (sw.findLedge(Math.sin(b), Math.cos(b), sf)) { led = [ox, oz, b, sw.motion.haulHeight]; sw.reset(); } } }
    P.log.push('ledge', led);
    if (led) { P.yaw = led[2]; pl.teleport(led[0], -1.2, led[1], P.yaw); P.view.yaw = 100; P.view.dist = 4.5; P.view.up = 1.3; P.step(8); pl.pos.set(led[0], w.sea.surfaceAt(led[0], led[1]) - 1.35, led[1]); if (!sw.findLedge(Math.sin(led[2]), Math.cos(led[2]), w.sea.surfaceAt(led[0], led[1]))) P.log.push('the ledge would not take him'); P.strip(16, 4, 'haul'); P.key('KeyW', false); } else P.log.push('no ledge');
    g.progress.has = own; return P.log; },
  // what he costs: the frame drawn with him and without him
  cost: async (P) => { P.open(); P.view.yaw = 20; const r = P.g.gfx.renderer, inf = r.info, auto = inf.autoReset, h = P.g.hero, up = h.update.bind(h); inf.autoReset = false; const read = (show) => { h.update = (d, n, s) => up(d, n, { ...s, visible: show && s.visible }); P.step(6); let c = 0, t = 0; for (let i = 0; i < 4; i++) { inf.reset(); P.step(1); c += inf.render.calls; t += inf.render.triangles; } return [c / 4, t / 4]; };
    const a = read(true), b = read(false); h.update = up; inf.autoReset = auto; P.step(2); P.cell('cost'); return { draws: a[0] - b[0], tris: Math.round(a[1] - b[1]), frame: a }; },
};

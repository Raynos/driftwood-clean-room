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
  P.finish = () => { const W = P.cells[0].width, H = P.cells[0].height, C = Math.min(P.cols, P.cells.length), R = Math.ceil(P.cells.length / C), s = document.createElement('canvas'); s.width = W * C; s.height = H * R; const x = s.getContext('2d'); P.cells.forEach((c, i) => x.drawImage(c, (i % C) * W, Math.floor(i / C) * H)); s.style.cssText = 'position:fixed;left:0;top:0;z-index:99999'; document.body.append(s); P.sheet = s; return 1; };
  P.reset = () => { P.sheet.remove(); P.cells = []; P.cols = 8; P.onStep = null; P.at = null; P.view = { yaw: 90, dist: 5.2, up: 1.0, fov: 24, pitch: 6 }; for (const k of ['KeyW','KeyA','KeyS','KeyD','ShiftLeft','Space']) P.key(k, false); return 1; };
  P.find = (...a) => (${find})(P, ...a); P.open = () => { P.spot = P.spot || P.find(0, 0.09, g.player.pos.x, g.player.pos.z, 200); P.tp(P.spot[0], P.spot[1]); };
  return P.wait().then(() => 1);
})()`;

// one of the folk where they live: standing, turning to him, talking, sitting down, and seen from far
const folk = (id, high, say) => async (P) => {
  const g = P.g, V = g.rpos.constructor, n = g.quests.npcs.find((x) => x.id === id), wait = (ms) => new Promise((r) => setTimeout(r, ms)); P.open(); window.__dw.story.speaker.hush();
  g.player.teleport(n.pos.x + 1.2, g.world.groundAt(n.pos.x + 1.2, n.pos.z + 3, 400) + 0.05, n.pos.z + 3, 0); P.at = new V(n.pos.x, n.pos.y, n.pos.z);
  for (let i = 0; i < 80 && !g.actors.folk(id); i++) { P.step(2); await wait(100); }
  const f = g.actors.folk(id); if (!f) return 'she never came'; P.step(60); const yaw = () => (g.actors.npcs.get(id).yaw * 180) / Math.PI;
  P.view = { yaw: yaw() - 20, dist: 3.4, up: high * 0.66, fov: 34, pitch: 6 }; for (let i = 0; i < 4; i++) { P.step(30); P.cell('idle'); }
  P.view = { yaw: yaw() + 20, dist: 1.7, up: high, fov: 28, pitch: 3 }; window.__dw.story.speaker.say([{ id: 'n1', who: id, say }]); for (let i = 0; i < 8; i++) { P.step(16); P.cell('talk'); }
  window.__dw.story.speaker.hush(); P.view = { yaw: yaw() + 40, dist: 3.4, up: high * 0.6, fov: 34, pitch: 6 }; f.scene = 'sit'; for (let i = 0; i < 5; i++) { P.step(28); P.cell('sit'); } f.release(); P.step(130); P.view = { yaw: yaw() + 30, dist: 13, up: high * 0.7, fov: 11, pitch: 6 }; P.step(3); P.cell('13 m, near model'); P.view = { ...P.view, dist: 15.5, fov: 9.3 }; P.step(3); P.cell('15.5 m, far model');
  P.view = { yaw: yaw() + 140, dist: 3.4, up: high * 0.66, fov: 34, pitch: 6 }; P.step(3); P.cell('behind'); P.view = { yaw: yaw() + 90, dist: 3.4, up: high * 0.66, fov: 34, pitch: 6 }; P.cell('side');
  return { tris: [f.char.near.index.count / 3, f.char.farG.index.count / 3], height: f.height, ground: g.world.groundAt(n.pos.x, n.pos.z, n.pos.y + 1) - n.pos.y };
};

// a scene is sent as its source: one made for somebody is [maker, ...what it is told]
export const SCENES = {
  nana: [folk, 'nana', 1.25, 'Eat first. Then you may be brave, and not one minute before.'],
  pip: [folk, 'pip', 1.05, 'Permission to come aboard! I have a sword, and a map, and it is on my head!'],
  fitch: [folk, 'fitch', 1.5, 'Go away! All of you! I am not in!'],
  // Marin on the Throne, state by state
  throne: async (P) => {
    const g = P.g, V = g.rpos.constructor, T = g.throne, wait = (ms) => new Promise((r) => setTimeout(r, ms)); P.open(); g.player.teleport(0, -211.9, 8, Math.PI); T.set('open', 0); P.step(5);
    for (let i = 0; i < 80 && !T.marin.folk; i++) { P.step(2); await wait(100); }
    if (!T.marin.folk) return 'she never came'; P.step(40); const look = (yaw, dist, up, fov) => { P.at = new V(0, -211.1, -2.0); P.view = { yaw, dist, up, fov, pitch: 2 }; };
    look(12, 6, 1.4, 30); for (let i = 0; i < 3; i++) { P.step(40); P.cell('open'); } look(20, 2.6, 2.0, 30); P.step(2); P.cell('open, close');
    look(12, 6, 1.4, 30); T.set('broken', 1); for (let i = 0; i < 6; i++) { P.step(20); P.cell('broken'); } T.set('held', 1); for (let i = 0; i < 10; i++) { P.step(24); P.cell('held ' + (i * 0.4).toFixed(1)); }
    look(20, 3.2, 1.6, 34); P.step(3); P.cell('held, close'); const own = T.marin.folk.height; T.release(); return { own };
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

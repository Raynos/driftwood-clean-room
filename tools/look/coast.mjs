#!/usr/bin/env node
// The coasts, seen from a boat, the beach and the top: frames for judging cliffs, foam, wakes and shore plants, with
// the draws and triangles of each.
//
//   npx vite --port 5533 &
//   tools/slot.sh node tools/look/coast.mjs --url http://localhost:5533/ --out tmp/coast
//                     [--only port,ember-w60] [--tiers phone,desktop] [--hours 10,18.5,22] [--tag before]
//
// A view: `eye` [x, z, metres over the ground or the sea], `to` [x, y, z]; or `ring` [isle, bearing, metres off its
// shore mark, metres up, height looked at]. --only takes view names or their first part. Serve a copy of the tree
// that nobody edits: a live dev server puts half-made work in the frames.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const base = opt('url', 'http://localhost:5533/'), out = opt('out', 'tmp/coast'), tag = opt('tag', ''), session = process.env.COAST_SESSION || 'dw-coast';

// bearing: 0 is north (-z), 90 east; the lens stands that way from the middle
const ISLE = { port: [0, -218, 46], driftwood: [-84, 82, 46], lighthouse: [-125, -122, 26], ember: [212, 5, 80], mossback: [-5, 212, 54], wreck: [-172, 52, 32] };
const ring = (id, b, off, up = 3, y = 9, fov) => { const [x, z, r] = ISLE[id], a = (b * Math.PI) / 180, d = r + off; return { eye: [x + Math.sin(a) * d, z - Math.cos(a) * d, up], to: [x + Math.sin(a) * r * 0.5, y, z - Math.cos(a) * r * 0.5], fov }; };
const VIEWS = {
  'port-e30': ring('port', 85, 30), 'port-e70': ring('port', 70, 70, 3, 10), 'port-n60': ring('port', 0, 55), 'port-w60': ring('port', 285, 60),
  'port-top': { eye: [30, -238, 2.2], to: [62, 3, -214] }, 'port-foot': { eye: [36, -188, 1.8], to: [44, 9, -208] }, 'port-bluff': { chase: [-4, -190, -8, -206] }, 'port-bluff2': { chase: [16, -192, 21, -206] },
  'drift-n40': { eye: [-86, 9, 3], to: [-66, 8, 34] }, 'drift-w60': ring('driftwood', 262, 40, 3, 10), 'drift-nw100': ring('driftwood', 320, 90, 3, 12),
  'drift-lagoon': { eye: [-52, 66, 1.8], to: [-68, 8, 48] }, 'drift-camp': { eye: [-60, 116, 2.4], to: [-76, 7, 93] }, 'drift-top': { eye: [-74, 50, 2.2], to: [-66, 2, 24] },
  'light-w60': ring('lighthouse', 262, 60, 3, 14), 'light-e40': ring('lighthouse', 95, 40, 3, 14), 'light-ne90': ring('lighthouse', 40, 90, 3, 16), 'light-n30': ring('lighthouse', 20, 50, 3, 14),
  'light-strand': { eye: [-155, -108, 1.8], to: [-134, 14, -126] }, 'light-top': { eye: [-119, -126, 2.4], to: [-104, 6, -150] }, 'light-golden': { abs: true, eye: [-75, -75, 40], to: [-125, 28, -135], fov: 50 },
  'ember-w60': ring('ember', 275, 60, 3, 50), 'ember-sw120': ring('ember', 230, 110, 3, 60), 'ember-n60': ring('ember', 350, 60, 3, 50), 'ember-landing': { eye: [146, 30, 4], to: [180, 40, 12] },
  'ember-flank': { eye: [166, 22, 2.2], to: [186, 74, -6] }, 'ember-golden': { abs: true, eye: [-30, 160, 70], to: [205, 110, 5], fov: 50 },
  'moss-n60': ring('mossback', 0, 60, 3, 22), 'moss-w50': ring('mossback', 270, 50, 3, 24), 'moss-ne110': ring('mossback', 45, 110, 3, 24), 'moss-beach': { eye: [-46, 186, 1.8], to: [-26, 26, 212] },
  'moss-ruins': { eye: [2, 192, 2.2], to: [-20, 26, 216] }, 'moss-glade': { eye: [-1.6, 214.4, 2.2], to: [-1, 19, 231] },
  'wreck-e40': ring('wreck', 80, 18, 3, 6), 'wreck-s50': ring('wreck', 200, 16, 3, 6), 'wreck-in': { eye: [-166, 58, 1.8], to: [-198, 6, 50] }, 'wreck-n40': ring('wreck', 350, 36, 3, 5), 'wreck-nw90': ring('wreck', 310, 90, 3, 6),
  // the boat's wake, at speed: `sail` [x, z, toward x, toward z, throttle seconds], and the lens over the stern, beside and behind
  'wake-chase': { sail: [-20, 40, -20, -60, 7] }, 'wake-side': { sail: [-20, 40, -20, -60, 7], off: [9, 4, -4] }, 'wake-astern': { sail: [-20, 40, -20, -60, 7], off: [1.5, 7, -17] },
  // the game's own camera behind the hero (`chase` [x, z, toward x, toward z]), among plants
  'leaf-ruins': { chase: [-6, 190, 4, 210] }, 'leaf-ruins2': { chase: [4, 200, -10, 214] }, 'leaf-moss': { chase: [-24, 184, -14, 200] }, 'leaf-moss2': { chase: [18, 186, 8, 204] },
  'leaf-camp': { chase: [-88, 104, -92, 90] }, 'leaf-ember': { chase: [150, 22, 170, 24] },
  // under water, looking level into the open sea
  'under-open': { abs: true, eye: [120, 60, -7], to: [170, -7.5, 110], hero: [117, -9, 64], wait: 40 }, 'under-west': { abs: true, eye: [-126, -36, -7], to: [-150, -11, -50], hero: [-128, -9, -47], wait: 40 },
  'under-up': { abs: true, eye: [30, 60, -14], to: [60, -8, 20], hero: [33, -14, 58], wait: 40 },
};
const only = opt('only')?.split(','), names = Object.keys(VIEWS).filter((n) => !only || only.some((o) => n === o || n.startsWith(o + '-')));

const ab = (...a) => execFileSync('agent-browser', ['--session', session, ...a], { encoding: 'utf8', maxBuffer: 1 << 24 }).trim();
const run = (js) => {
  const o = execFileSync('agent-browser', ['--session', session, 'eval', '--stdin'], { input: js, encoding: 'utf8', maxBuffer: 1 << 24 }).trim();
  let v = o;
  try { v = JSON.parse(o); } catch { /* raw */ }
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch { /* raw */ } }
  return v;
};
const STAGE = (v, hour) => `(async () => {
  const dw = window.__dw, g = dw.game, v = ${JSON.stringify(v)}, pl = g.player, env = g.world.env, V = pl.pos.constructor, H = ${hour};
  const frames = (n) => new Promise((r) => { let i = 0; const t = () => (++i >= n ? r() : requestAnimationFrame(t)); requestAnimationFrame(t); });
  window.__hold = { day: (H >= 6 && H <= 19 ? ((H - 6) / 13) * 0.78 : 0.78 + (((H + 5) % 24) / 11) * 0.22) % 1, tide: v.low ? 0.5 : 0.25, shot: null };
  if (!window.__held) { window.__held = true; g.onFrame.push(() => { env.dayPhase = window.__hold.day; env.tidePhase = window.__hold.tide; window.__hold.shot?.(); }); }
  env.dayPhase = window.__hold.day; env.tidePhase = window.__hold.tide;
  for (const e of g.combat.enemies) if (!e.removed) g.combat.despawn(e, 1e6);
  if (pl.mounted) pl.dismount();
  g.progress.restore(); g.bus.emit('trigger', { id: 'breath:refill' });
  const fov = v.fov ?? (innerHeight > innerWidth ? 72 : 60);
  if (v.chase) {
    const [x, z, tx, tz] = v.chase, yaw = Math.atan2(tx - x, tz - z);
    g.cam.shot = null; g.cam.shotK = 0;
    pl.teleport(x, g.world.groundAt(x, z, 400) + 0.05, z, yaw); g.cur.copy(pl.pos); g.prev.copy(pl.pos); g.cam.snapBehind(yaw); g.cam.pitch = v.pitch ?? 0.05;
    await frames(120);
  } else if (v.sail) {
    const [x, z, tx, tz, secs] = v.sail, yaw = Math.atan2(tx - x, tz - z), s = g.systems;
    g.cam.shot = null; g.cam.shotK = 0;
    if (!s.boat) { g.progress.give('boat', 1, true); g.quests.setFlag('boat_ready'); s.ensureBoat(); }
    s.boat.place(x, z, yaw); pl.teleport(x, g.world.sea.surfaceAt(x, z) + 0.5, z, yaw); pl.mount(s.boat); s.sailing_ = true;
    g.cur.copy(pl.pos); g.prev.copy(pl.pos); g.cam.snapBehind(yaw);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w' }));
    if (v.off) window.__hold.shot = () => { const b = s.boat.pos ?? pl.pos, yw = s.boat.yaw ?? yaw, f = [Math.sin(yw), Math.cos(yw)], [r, u, a] = v.off;
      g.cam.shot = { pos: new V(b.x + f[1] * r + f[0] * a, b.y + u, b.z - f[0] * r + f[1] * a), look: new V(b.x - f[0] * 3, b.y, b.z - f[1] * 3), fov }; g.cam.shotK = 1; };
    const t0 = env.time; for (let i = 0; i < 900 && env.time - t0 < secs; i++) await frames(1);
  } else {
    const G = (x, z) => g.world.groundAt(x, z, 400);
    const [ex, ez, up] = v.eye, ey = v.abs ? up : Math.max(G(ex, ez), env.tide) + up;
    // the hero is put out of the frame, behind the lens, unless the view stands it somewhere
    let [hx, hy, hz] = v.hero ?? [ex - (v.to[0] - ex) * 0.3, null, ez - (v.to[2] - ez) * 0.3];
    if (hy === null) hy = Math.max(G(hx, hz), env.tide - 1) + 0.05;
    pl.teleport(hx, hy, hz, Math.atan2(v.to[0] - hx, v.to[2] - hz)); g.cur.copy(pl.pos); g.prev.copy(pl.pos);
    g.cam.shot = { pos: new V(ex, ey, ez), look: new V(...v.to), fov }; g.cam.shotK = 1;
    await frames(v.wait ?? 60);
  }
  let d = 0, t = 0;
  for (let i = 0; i < 6; i++) { await frames(1); const s = dw.stats(); d = Math.max(d, s.main.calls + s.shadow.calls + s.post.calls); t = Math.max(t, s.main.tris + s.shadow.tris + s.post.tris); }
  return JSON.stringify({ d, t });
})()`;

mkdirSync(out, { recursive: true });
const SIZES = { phone: ['390', '844', '2'], desktop: ['1280', '800', '1'] };
try {
  for (const tier of opt('tiers', 'desktop').split(',')) {
    ab('open', 'about:blank'); ab('set', 'viewport', ...SIZES[tier]);
    ab('open', `${base}?nt&new&res=1&${tier === 'phone' ? 'tier=phone&touch' : 'tier=desktop'}${opt('query', '')}`);
    ab('wait', '--fn', "window.__dw && window.__dwKit && __dw.stats().calls > 0 && window.__dwKit.far !== 'pending'");
    ab('eval', "(()=>{const s=document.createElement('style');s.textContent='#ui{opacity:0!important}';document.head.append(s);return 1})()");
    for (const name of names) for (const hour of opt('hours', '10').split(',').map(Number)) {
      const r = run(STAGE(VIEWS[name], hour)), h = hour === 10 ? '' : hour > 20 ? '-night' : '-dusk';
      if (VIEWS[name].sail) run(`window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w' })); 1`);
      const file = `${out}/${name}${h}-${tier[0]}${tag ? '-' + tag : ''}.jpg`;
      ab('screenshot', file);
      execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '80', '-Z', '1280', file], { stdio: 'ignore' }); // (the shot is a png whatever its name)
      console.log(`${tier.padEnd(8)}${(name + h).padEnd(24)}${String(r.d).padStart(4)} draws ${(r.t / 1000).toFixed(0).padStart(5)}k tris${r.d ? '' : '  ' + JSON.stringify(r).slice(0, 300)}`);
    }
  }
} finally { ab('close'); }

#!/usr/bin/env node
// Eye-level frames of the land, on phone and desktop, with the draws and triangles of each.
//
//   npx vite --port 5417 &
//   tools/slot.sh node tools/land/frames.mjs --url http://localhost:5417/ --set driftwood --out docs/v3/art/land/driftwood
//                                            [--tiers phone,desktop] [--only head,arch] [--small] [--hour 22] [--tag -night]
//
// A view: `eye` [x, z, metres over the ground or the sea (1.7)], `to` [x, y, z], the hero stands at `hero`.
// Under water (`abs`) the third number of `eye` and `hero` is a height in the world, and `wait` is the frames let run.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const base = opt('url', 'http://localhost:5417/'), out = opt('out', 'tmp/land'), session = opt('session', 'dw-land'), hour = opt('hour'), tag = opt('tag', '');

const SETS = {
  currents: {
    'trench-mouth-from-above': { abs: true, eye: [148, 153, 7], to: [160, -5, 165], hero: [153, 158, 0], fov: 60 },
    'trench-mouth-under': { abs: true, eye: [148, 156, -5], to: [160, -16, 166], hero: [156, 161, -7], wait: 40 },
    'trench-lip': { abs: true, eye: [150, 150, -36], to: [165, -66, 168], hero: [159, 165, -30], wait: 50 },
    'trench-shaft': { abs: true, eye: [168, 158, -108], to: [166, -140, 168], hero: [173, 170, -112], wait: 40 },
    'trench-floor': { abs: true, eye: [127, 160.5, -235], to: [150, -232, 164], hero: [140, 161, -232], wait: 50 },
    'trench-up': { abs: true, eye: [172, 160, -232], to: [184, -212, 169], hero: [183, 168, -232], wait: 40 },
    'west-ring': { abs: true, eye: [-126, -36, -7], to: [-150, -11, -50], hero: [-128, -47, -9], wait: 60 },
    'halo-ring': { abs: true, eye: [132, 112, -6], to: [148, -11, 134], hero: [137, 119, -9], wait: 40 },
  },
  stiltwick: {
    'loft-from-the-village': { eye: [-226.4, -9.4, 2.4], to: [-220, 12, -29], hero: [-222.4, -14.6], fov: 65 },
    'on-the-loft': { abs: true, eye: [-228, -25, 7.2], to: [-218, 8.4, -29.6], hero: [-224.4, -26.2, 5.1], fov: 68 },
    'crows-nest': { abs: true, eye: [-219.3, -29.6, 15.4], to: [-214, 10, 0], hero: [-218.2, -26.4, 13.3], fov: 70 },
    'west-walk': { abs: true, eye: [-243.6, -21.5, 7.6], to: [-241, 6, 0], hero: [-243, -16.6, 5.5], fov: 65 },
    'fish-market': { abs: true, eye: [-223.2, 11.6, 7], to: [-224, 6.4, 25], hero: [-224, 16.6, 4.7], fov: 65 },
    'low-landing': { abs: true, eye: [-231.6, -48.6, 4], to: [-222, 9.5, -29], hero: [-227.4, -41.6, 1.9], fov: 65 },
    'from-the-wreck': { abs: true, eye: [-196, 26, 6], to: [-224, 7, -8], hero: [-224, 21.6, 5.3], fov: 55 },
    'ring-at-night': { abs: true, eye: [-212, -41, 7.6], to: [-224, 7, -20], hero: [-217, -31.6, 5.1], hour: 22, fov: 65 },
  },
  port: {
    'lane-from-the-plaza': { eye: [-9.6, -222.8, 2], to: [-24, 11, -221], hero: [-12.6, -222.4], under: 11 },
    'tarpot-lane': { eye: [-19.6, -221.4, 2], to: [-31, 9.6, -217], hero: [-22.6, -220.8], fov: 65 },
    'top-of-the-stair': { eye: [-31.2, -213.4, 2.4], to: [-31, 2, -184], hero: [-30.4, -210.4], fov: 68 },
    'careenage': { eye: [-29.4, -201, 2.6], to: [-34, 2.6, -186], hero: [-31, -196], fov: 68 },
    'the-keel': { eye: [-30.6, -190.6, 2.2], to: [-39.6, 3.6, -199], hero: [-34.6, -194.4] },
    'in-the-keel': { abs: true, eye: [-37.2, -195.9, 3.9], to: [-40.4, 2.9, -201.2], hero: [-38.9, -198.1, 2.1], fov: 75 },
    'mole-light': { eye: [-22.6, -190.5, 3.4], to: [-28, 5, -172.4], hero: [-21.5, -185] },
    'from-a-boat': { eye: [-50, -172, 2.4], to: [-32, 7, -200], hero: [-33.2, -184], fov: 60 },
    'careenage-at-night': { eye: [-34.6, -177, 5.4], to: [-32, 6, -206], hero: [-33.2, -184.4], hour: 22, fov: 68 },
  },
  mossback: {
    'glade-from-the-ruins': { eye: [-1.6, 214.4, 2.2], to: [-1, 19, 231], hero: [-1.2, 219.6], fov: 70 },
    'jungle-road': { eye: [0.8, 249.6, 2], to: [-1, 17, 231], hero: [-0.2, 245], fov: 65 },
    'glade-floor': { abs: true, eye: [4.2, 227.4, 10.4], to: [-2.5, 16, 232], hero: [2.6, 235, 8.6], fov: 80 },
    'root-bridge': { eye: [1.6, 215.6, 3.4], to: [-1.6, 13.6, 227], hero: [-1.2, 221], fov: 65 },
    'rope-bridge': { eye: [-11.6, 224.4, 2.2], to: [-4, 26, 233], hero: [-10.8, 227.4], fov: 65 },
    'on-the-deck': { abs: true, eye: [-7.6, 235.6, 27.6], to: [2, 24, 222], hero: [-5, 232.6, 25.4], fov: 70 },
  },
  shoals: {
    'hand-low-tide': { eye: [-50, -23, 1.8], to: [-68, 4, -50], hero: [-56, -28], low: true },
    'hand-high-tide': { eye: [-47, -20, 5], to: [-68, 5, -50], hero: [-64, -44], fov: 60 },
    'up-the-arm': { eye: [-59, -29, 2], to: [-68, 8, -52], hero: [-62, -36], low: true },
    'in-the-palm': { eye: [-66.5, -47.2, 2.4], to: [-70, 9, -56], hero: [-69, -51], fov: 70 },
    'slab-from-islet': { eye: [-85, -46, 3], to: [-70, 7, -52], hero: [-79, -49.9] },
    'gull-table': { eye: [-70, -34, 2.2], to: [-88, 3, -38], hero: [-75, -37.6], low: true },
    'plain-from-the-table': { eye: [-89.5, -38.5, 2.2], to: [-62, -1, -44], hero: [-86.6, -38], low: true, fov: 65 },
  },
  lighthouse: {
    'strand-from-headland': { eye: [-139, -97, 2.2], to: [-160, 1, -100], hero: [-142, -99] },
    'ribs-aisle': { eye: [-143.5, -103.6, 2], to: [-166, 3.5, -100], hero: [-148, -101.4] },
    'ribs-at-night': { eye: [-174, -98, 2.2], to: [-150, 4, -102], hero: [-160, -101], low: true, hour: 23 },
    'wrack-ledge': { eye: [-150.5, -118], to: [-138, 6, -150], hero: [-148, -125] },
    'old-light': { eye: [-134, -157.5], to: [-131, 8, -171], hero: [-131.6, -162.5] },
    'old-light-floor': { eye: [-134.6, -168.2, 6.6], to: [-126, 26, -142], hero: [-133.2, -171.4], fov: 75 },
    'from-the-sea': { eye: [-196, -112, 3], to: [-140, 14, -125], hero: [-155, -100], fov: 60 },
  },
  driftwood: {
    'saddle-to-nest-head': { eye: [-81, 72.5], to: [-70, 11, 44], hero: [-79, 68.5] },
    'nest-stair-from-lagoon': { eye: [-54, 71], to: [-64, 7, 52], hero: [-58, 68] },
    'arch-and-nest': { eye: [-74, 43], to: [-62, 14, 20], hero: [-70.5, 39.5] },
    'on-the-stack-looking-back': { eye: [-62, 18.5, 2.2], to: [-74, 11, 55], hero: [-63, 23] },
    'great-driftwood': { eye: [-46.5, 77], to: [-37, 5, 62], hero: [-42.5, 74] },
    'lagoon-low-tide': { eye: [-46, 70], to: [-60, 4, 50], hero: [-50, 66], low: true },
    'camp-green': { eye: [-60.5, 92.5, 2], to: [-50, 3, 91], hero: [-56.5, 93.5] },
    'from-the-sea': { eye: [-86, 9, 3], to: [-66, 8, 34], hero: [-72, 48], fov: 65 },
  },
};
const only = opt('only'), views = Object.entries(SETS[opt('set', 'driftwood')]).filter(([n]) => !only || only.split(',').includes(n));

const ab = (...a) => execFileSync('agent-browser', ['--session', session, ...a], { encoding: 'utf8', maxBuffer: 1 << 24 }).trim();
const run = (js) => {
  const o = execFileSync('agent-browser', ['--session', session, 'eval', '--stdin'], { input: js, encoding: 'utf8', maxBuffer: 1 << 24 }).trim();
  let v = o;
  try { v = JSON.parse(o); } catch { /* raw */ }
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch { /* raw */ } }
  return v;
};
const STAGE = (v) => `(async () => {
  const dw = window.__dw, g = dw.game, v = ${JSON.stringify(v)}, pl = g.player, env = g.world.env;
  const frames = (n) => new Promise((r) => { let i = 0; const t = () => (++i >= n ? r() : requestAnimationFrame(t)); requestAnimationFrame(t); });
  window.__hold = { day: (((v.hour ?? 10) - 6) / 13) * 0.78, tide: v.low ? 0.5 : 0 };
  if (!window.__held) { window.__held = true; g.onFrame.push(() => { env.dayPhase = window.__hold.day; env.tidePhase = window.__hold.tide; }); }
  env.dayPhase = window.__hold.day; env.tidePhase = window.__hold.tide;
  for (const e of g.combat.enemies) if (!e.removed) g.combat.despawn(e, 1e6);
  if (pl.mounted) pl.dismount();
  g.progress.restore(); g.bus.emit('trigger', { id: 'breath:refill' }); // (a hero left under water drowns between views)
  const deep = !!v.deep, G = (x, z) => g.world.groundAt(x, z, deep ? -84 : v.under ?? 400);
  const [ex, ez, up = 1.7] = v.eye, ey = v.abs ? up : (deep ? G(ex, ez) : Math.max(G(ex, ez), env.tide)) + up;
  const [hx, hz, hy] = v.hero;
  pl.teleport(hx, v.abs ? hy : G(hx, hz) + 0.05, hz, Math.atan2(v.to[0] - hx, v.to[2] - hz)); g.cur.copy(pl.pos); g.prev.copy(pl.pos);
  const V = pl.pos.constructor;
  g.cam.shot = { pos: new V(ex, ey, ez), look: new V(...v.to), fov: v.fov ?? (innerHeight > innerWidth ? 72 : 60) }; g.cam.shotK = 1;
  await frames(v.wait ?? 100);
  let d = 0, t = 0;
  for (let i = 0; i < 12; i++) { await frames(1); const s = dw.stats(); d = Math.max(d, s.main.calls + s.shadow.calls + s.post.calls); t = Math.max(t, s.main.tris + s.shadow.tris + s.post.tris); }
  return JSON.stringify({ d, t, hero: pl.pos.toArray().map((n) => +n.toFixed(1)) });
})()`;

mkdirSync(out, { recursive: true });
const SIZES = args.includes('--small') ? { phone: ['390', '844', '2'], desktop: ['1280', '800', '1'] } : { phone: ['402', '874', '2'], desktop: ['1440', '900', '1'] };
try {
  for (const tier of opt('tiers', 'phone,desktop').split(',')) {
    ab('open', 'about:blank'); ab('set', 'viewport', ...SIZES[tier]);
    ab('open', `${base}?nt&new&res=1&${tier === 'phone' ? 'tier=phone&touch' : 'tier=desktop'}`);
    ab('wait', '--fn', "window.__dw && window.__dwKit && __dw.stats().calls > 0 && window.__dwKit.far !== 'pending'");
    ab('eval', "(()=>{const s=document.createElement('style');s.textContent='#ui{opacity:0!important}';document.head.append(s);return 1})()");
    for (const [name, v] of views) {
      const r = run(STAGE(hour ? { ...v, hour: Number(hour) } : v));
      const file = `${out}/${name}${tag}-${tier}.jpg`;
      ab('screenshot', file);
      execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '80', '-Z', '1440', file], { stdio: 'ignore' }); // (the shot is a png whatever its name)
      console.log(`${tier.padEnd(8)}${name.padEnd(30)}${String(r.d).padStart(4)} draws ${(r.t / 1000).toFixed(0).padStart(5)}k tris  hero ${r.hero}`);
    }
  }
} finally { ab('close'); }

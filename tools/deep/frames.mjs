#!/usr/bin/env node
// Fixed frames of the Dry Deep and the story's last places, on phone (390x844) and desktop, with draws and triangles.
//
//   DW_PORT=5461 npx vite &
//   tools/slot.sh node tools/deep/frames.mjs --set throne --out tmp/deep [--tiers phone,desktop] [--only at-the-wall]
//                                            [--js "game.throne.set('lit', 0)"] [--tag lit] [--session name]
//
// A view: `eye` [x, z, metres over the floor (1.7)], `to` [x, y, z], the hero stands at `hero`, `fov` / `tallFov` on a
// wide and a tall screen, `js` run before it. `abs`: the third number of `eye` and `hero` is a height in the world.
// `layer: 'up'` is the surface. `--js` runs before every view (`dw` and `game` are in scope); `--tag` ends each file's name.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { SETS } from './views.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const base = opt('url', 'http://localhost:5461/'), out = opt('out', 'tmp/deep'), session = opt('session', 'dw-deep'), tag = opt('tag') ? '-' + opt('tag') : '';
const only = opt('only'), sets = opt('set', 'throne').split(',');
const views = sets.flatMap((s) => Object.entries(SETS[s])).filter(([n]) => !only || only.split(',').includes(n));

const ab = (...a) => execFileSync('agent-browser', ['--session', session, ...a], { encoding: 'utf8', maxBuffer: 1 << 24 }).trim();
const run = (js) => {
  const o = execFileSync('agent-browser', ['--session', session, 'eval', '--stdin'], { input: js, encoding: 'utf8', maxBuffer: 1 << 24 }).trim();
  let v = o;
  try { v = JSON.parse(o); } catch { /* raw */ }
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch { /* raw */ } }
  return v;
};
const STAGE = (v) => `(async () => {
  const dw = window.__dw, game = dw.game, g = game, v = ${JSON.stringify(v)}, pl = g.player, env = g.world.env;
  const frames = (n) => new Promise((r) => { let i = 0; const t = () => (++i >= n ? r() : requestAnimationFrame(t)); requestAnimationFrame(t); });
  window.__hold = { day: (((v.hour ?? 10) - 6) / 13) * 0.78, tide: v.low ? 0.5 : 0 };
  if (!window.__held) { window.__held = true; g.onFrame.push(() => { env.dayPhase = window.__hold.day; env.tidePhase = window.__hold.tide; }); }
  env.dayPhase = window.__hold.day; env.tidePhase = window.__hold.tide;
  for (const e of g.combat.enemies) if (!e.removed) g.combat.despawn(e, 1e6);
  if (pl.mounted) pl.dismount();
  g.progress.restore(); g.bus.emit('trigger', { id: 'breath:refill' });
  { ${v.js ?? ''} }
  const deep = v.layer !== 'up', G = (x, z) => g.world.groundAt(x, z, deep ? -84 : 400);
  const [ex, ez, up = 1.7] = v.eye, ey = v.abs ? up : (deep ? G(ex, ez) : Math.max(G(ex, ez), env.tide)) + up;
  const [hx, hz, hy] = v.hero;
  pl.teleport(hx, v.abs && hy !== undefined ? hy : G(hx, hz) + 0.05, hz, Math.atan2(v.to[0] - hx, v.to[2] - hz)); g.cur.copy(pl.pos); g.prev.copy(pl.pos);
  const V = pl.pos.constructor, tall = innerHeight > innerWidth;
  g.cam.shot = { pos: new V(ex, ey, ez), look: new V(...v.to), fov: tall ? v.tallFov ?? 72 : v.fov ?? 60 }; g.cam.shotK = 1;
  await frames(v.wait ?? 70);
  let d = 0, t = 0;
  for (let i = 0; i < 8; i++) { await frames(1); const s = dw.stats(); d = Math.max(d, s.main.calls + s.shadow.calls + s.post.calls); t = Math.max(t, s.main.tris + s.shadow.tris + s.post.tris); }
  return JSON.stringify({ d, t, eye: [ex, +ey.toFixed(1), ez], hero: pl.pos.toArray().map((n) => +n.toFixed(1)) });
})()`;

mkdirSync(out, { recursive: true });
const SIZES = { phone: ['390', '844', '2'], desktop: ['1440', '900', '1'] };
try {
  for (const tier of opt('tiers', 'phone,desktop').split(',')) {
    ab('open', 'about:blank'); ab('set', 'viewport', ...SIZES[tier]);
    ab('open', `${base}?nt&new&res=1&${tier === 'phone' ? 'tier=phone&touch' : 'tier=desktop'}`);
    ab('wait', '--fn', "window.__dw && window.__dwKit && __dw.stats().calls > 0 && window.__dwKit.far !== 'pending'");
    ab('eval', "(()=>{const s=document.createElement('style');s.textContent='#ui{opacity:0!important}';document.head.append(s);return 1})()");
    for (const [name, v] of views) {
      const r = run(STAGE({ ...v, js: [opt('js', ''), v.js ?? ''].join(';') }));
      const file = `${out}/${name}${tag}-${tier}.jpg`;
      ab('screenshot', file);
      execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '80', '-Z', '1440', file], { stdio: 'ignore' }); // (the shot is a png whatever its name)
      console.log(`${tier.padEnd(8)}${(name + tag).padEnd(30)}${String(r.d).padStart(4)} draws ${(r.t / 1000).toFixed(0).padStart(5)}k tris  eye ${r.eye} hero ${r.hero}`);
    }
  }
} finally { ab('close'); }

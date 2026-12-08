#!/usr/bin/env node
// The draw budget at the worst views (bible §1.2, §1.8d; docs/REMASTER-PLAN.md, Budget).
// Opens the game in a headless agent-browser session per tier, stands at each view, samples
// __dw.stats() over a run of frames and prints a table of draws and triangles per pass
// (main, shadow, post), worst frame of the run.
//
//   node tools/look/budget.mjs [--url http://localhost:5391/] [--tiers phone,desktop]
//                              [--views camp,port-barnacle,...] [--md out.md] [--json out.json] [--shots dir]
//
// Serve the game first: the vite dev server (`npx vite --port 5391`), or a built dist/ with
// `node tools/media/serve.mjs --dir dist --port 5211`. BUDGET_SESSION names the browser
// session (default "budget"); every browser is headless.
// Phone: 402x874 at dpr 2, ?tier=phone&touch. Desktop: 1440x900 at dpr 1, ?tier=desktop.
// The phone tier redraws its shadow map every 2nd frame: its shadow column is the pass when
// drawn, and "frame" is main + shadow + post, the frame that draws it.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const base = opt('url', 'http://localhost:5391/');
const tiers = opt('tiers', 'phone,desktop').split(',');
const session = process.env.BUDGET_SESSION || 'budget';

// Each view: where the hero stands and where the lens is. `hour` is a clock hour (the media
// kit's mapping, tools/media/adapter.js hour()); `lens` [pos, at, fov] is fixed, `over` is a
// lens over a place in the Dry Deep (tools/media/shots.js MS.over), `chase` keeps the game's
// own camera behind the hero (its yaw held where the view asks), `sail` puts the hero at the helm heading toward a point.
const VIEWS = {
  camp: { what: 'Castaway Camp, golden lens, 10:00', hour: 10, lens: [[-52, 9, 122], [-70, 3, 101], 50], hero: [-64, 108] },
  'camp-chase': { what: 'Castaway Camp, chase camera at the fire', hour: 10, chase: [-62, 112, -70, 101] },
  'camp-night': { what: 'Castaway Camp, golden lens, 22:00', hour: 22, lens: [[-52, 9, 122], [-70, 3, 101], 50], hero: [-64, 108] },
  'port-barnacle': { what: 'Port Barnacle from the south', hour: 10, lens: [[14, 30, -150], [0, 8, -220], 50], hero: [0, -205] },
  'port-chase': { what: 'Port Barnacle quay, chase camera', hour: 10, chase: [2, -196, 0, -230] },
  lanternroot: { what: 'Lanternroot in the Dry Deep, lens over', hour: 10, over: [-80, 95, 34, 55] },
  throne: { what: 'Throne of Tides, lens over', hour: 10, over: [0, 0, 62, 55] },
  'shell-dunes': { what: 'The Shell Dunes in the Dry Deep, lens over', hour: 10, over: [-15, 170, 60, 55] },
  'sunset-sea': { what: 'Open sea at sunset, at the helm', hour: 18.6, sail: [-40, 30, -100, 30] },
  'whole-zone': { what: 'The whole zone from outside the cube', hour: 10, lens: [[-250, 170, 300], [0, -10, 0], 55], hero: [-70, 108] },
};
const views = opt('views', Object.keys(VIEWS).join(',')).split(',');

const ab = (...a) => execFileSync('agent-browser', ['--session', session, ...a], { encoding: 'utf8', maxBuffer: 1 << 24 }).trim();
const run = (js) => {
  const out = execFileSync('agent-browser', ['--session', session, 'eval', '--stdin'], { input: js, encoding: 'utf8', maxBuffer: 1 << 24 }).trim();
  let v = out;
  try { v = JSON.parse(out); } catch { /* raw */ }
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch { /* raw */ } }
  return v;
};

// In-page: stage a view, settle, then sample frames.
const STAGE = (v) => `(async () => {
  const dw = window.__dw, g = dw.game, v = ${JSON.stringify(v)};
  const frames = (n) => new Promise((r) => { let i = 0; const t = () => (++i >= n ? r() : requestAnimationFrame(t)); requestAnimationFrame(t); });
  const h = v.hour, p = h >= 6 && h <= 19 ? ((h - 6) / 13) * 0.78 : 0.78 + (((h + 24 - 19) % 24) / 11) * 0.22;
  const hold = () => { g.world.env.dayPhase = p % 1; };
  hold(); if (!window.__budgetHold) { window.__budgetHold = true; g.onFrame.push(() => { if (window.__budgetP !== undefined) g.world.env.dayPhase = window.__budgetP; if (window.__budgetYaw !== undefined) g.cam.yaw = window.__budgetYaw; }); }
  window.__budgetYaw = undefined;
  window.__budgetP = p % 1;
  for (const e of g.combat.enemies) if (!e.removed) g.combat.despawn(e, 1e6);
  const pl = g.player; if (pl.mounted) pl.dismount();
  const ang = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
  g.cam.shot = null;
  if (v.lens || v.over) {
    let pos, at, fov, hero;
    if (v.lens) { [pos, at, fov] = v.lens; hero = v.hero; }
    else {
      const [x, z, r, f] = v.over, gy = g.world.groundAt(x, z, -84), b = 0.6, d = r * 1.3;
      pos = [x + Math.sin(b) * d, Math.min(-84, gy + 22), z + Math.cos(b) * d]; at = [x, gy + 2, z]; fov = f; hero = [x, z];
    }
    const from = pos[1] < -60 ? -84 : 400, hy = g.world.groundAt(hero[0], hero[1], from);
    pl.teleport(hero[0], hy + 0.05, hero[1], ang(hero[0], hero[1], pos[0], pos[2]));
    g.cur.copy(pl.pos); g.prev.copy(pl.pos);
    const V = pl.pos.constructor;
    g.cam.shot = { pos: new V(...pos), look: new V(...at), fov };
    g.cam.shotK = 1;
  } else if (v.chase) {
    const [x, z, tx, tz] = v.chase, yaw = ang(x, z, tx, tz);
    // The chase camera swings off whatever stands between the lens and the hero (the camp's awning), and where it
    // comes to rest depends on frame timing: 6 degrees of it put Port Barnacle's site (297k triangles, 334 m off)
    // in or out of the camp-chase frame, so two runs read 320k apart. The view's own yaw is held.
    window.__budgetYaw = yaw;
    pl.teleport(x, g.world.groundAt(x, z, 400) + 0.05, z, yaw); g.cur.copy(pl.pos); g.prev.copy(pl.pos); g.cam.snapBehind(yaw);
  } else if (v.sail) {
    const [x, z, tx, tz] = v.sail, yaw = ang(x, z, tx, tz), s = g.systems;
    if (!s.boat) { g.progress.give('boat', 1, true); g.quests.setFlag('boat_ready'); s.ensureBoat(); }
    s.boat.place(x, z, yaw); pl.teleport(x, g.world.sea.surfaceAt(x, z) + 0.5, z, yaw); pl.mount(s.boat); s.sailing_ = true;
    g.cur.copy(pl.pos); g.prev.copy(pl.pos); g.cam.snapBehind(yaw);
  }
  await frames(90);
  const max = { main: { calls: 0, tris: 0 }, shadow: { calls: 0, tris: 0 }, post: { calls: 0, tris: 0 }, frame: { calls: 0, tris: 0 } };
  for (let i = 0; i < 24; i++) {
    await frames(1);
    const s = dw.stats();
    for (const k of ['main', 'shadow', 'post']) { max[k].calls = Math.max(max[k].calls, s[k].calls); max[k].tris = Math.max(max[k].tris, s[k].tris); }
    max.frame.calls = Math.max(max.frame.calls, s.main.calls + s.shadow.calls + s.post.calls);
    max.frame.tris = Math.max(max.frame.tris, s.main.tris + s.shadow.tris + s.post.tris);
  }
  const s = dw.stats();
  return JSON.stringify({ tier: s.tier, warmMs: s.warmMs, cam: g.gfx.camera.position.toArray().map(Math.round), ...max });
})()`;

const SIZES = { phone: ['402', '874', '2'], desktop: ['1440', '900', '1'] };
const rows = [];
for (const tier of tiers) {
  const q = tier === 'phone' ? 'tier=phone&touch' : 'tier=desktop';
  ab('set', 'viewport', ...SIZES[tier]);
  ab('open', `${base}${base.includes('?') ? '&' : '?'}nt&new&res=1&${q}`);
  ab('set', 'viewport', ...SIZES[tier]);
  // (__dwKit: render/kit/pieces.ts sets it once the kit's sets have settled; its `far` is 'pending' until the far
  // sites are built, which starts after the first frames)
  ab('wait', '--fn', "window.__dw && window.__dwKit && __dw.stats().calls > 0 && window.__dwKit.far !== 'pending'");
  for (const name of views) {
    const v = VIEWS[name];
    if (!v) { console.error('no such view', name); continue; }
    const r = run(STAGE(v));
    if (typeof r !== 'object' || !r) { console.error(tier, name, 'failed:', r); continue; }
    if (r.tier !== tier) console.error(`${tier} ${name}: the page reports tier ${r.tier}`);
    rows.push({ tier, view: name, what: v.what, ...r });
    if (opt('shots')) ab('screenshot', `${opt('shots')}/${tier}-${name}.jpg`);
    console.error(`${tier} ${name}: main ${r.main.calls}/${r.main.tris} shadow ${r.shadow.calls}/${r.shadow.tris} post ${r.post.calls}`);
  }
}
ab('close');

const k = (n) => (n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : Math.round(n / 1000) + 'k');
const cols = [['Tier', 5], ['View', 13], ['Main d', 6], ['Main t', 6], ['Shd d', 5], ['Shd t', 5], ['All d', 5], ['All t', 5]];
const line = (cells) => '| ' + cells.map((c, i) => (i < 2 ? String(c).padEnd(cols[i][1]) : String(c).padStart(cols[i][1]))).join(' | ') + ' |';
const md = [line(cols.map((c) => c[0])), '|' + cols.map((c, i) => '-'.repeat(c[1] + 1) + (i < 2 ? '-' : ':')).join('|') + '|',
  ...rows.map((r) => line([r.tier === 'desktop' ? 'desk' : r.tier, r.view, r.main.calls, k(r.main.tris), r.shadow.calls, k(r.shadow.tris), r.frame.calls, k(r.frame.tris)]))].join('\n');
console.log(md);
if (opt('md')) writeFileSync(opt('md'), md + '\n');
if (opt('json')) writeFileSync(opt('json'), JSON.stringify(rows, null, 1) + '\n');

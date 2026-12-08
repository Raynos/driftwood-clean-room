#!/usr/bin/env node
// The asset lineup, shot headless (docs/REMASTER-PLAN.md, phase 4b). Opens `?lineup=<set>` in a
// headless agent-browser session and shoots every model of the set on its turntable: front,
// three-quarter and back, and for people a face close-up, into
// docs/look/assets/<stage>/<set>/<name>-<view>.jpg.
//
//   node tools/look/lineup.mjs --set npcs [--stage now] [--only nana,pip] [--views front,tq,back,face,left,right,top]
//                              [--url http://localhost:5397/] [--tier phone] [--sun x,y,z] [--expr smile] [--cin '{"flip":true}'] [--size 720x900] [--turntable] [--stats out.json]
//                              [--pose talk --t 0.6] [--look old] [--rare]
//
// Serve the game first (`DW_PORT=5397 npx vite`). `--turntable` adds the left and right sides
// (the img2threejs turntable gate wants 0, 90, 180 and 270). `--stats` writes triangles, draws
// and bones per model. LINEUP_SESSION names the browser session. Every browser is headless.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const has = (n) => args.includes('--' + n);
const set = opt('set', 'npcs');
const stage = opt('stage', 'now');
const base = opt('url', 'http://localhost:5397/');
const [W, H] = opt('size', '720x900').split('x');
const session = process.env.LINEUP_SESSION || 'lineup';
const out = resolve(REPO, opt('out', `docs/look/assets/${stage}/${set}`));
const YAW = { front: 0, tq: -35, back: 180, left: 90, right: -90, face: 0, 'face-tq': -30, top: -30 };
let views = opt('views', 'front,tq,back,face').split(',');
if (has('turntable')) views = [...new Set([...views, 'left', 'right'])];

const env = { ...process.env, AGENT_BROWSER_ARGS: '--disable-background-timer-throttling --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --use-mock-keychain --password-store=basic --mute-audio --use-angle=metal --enable-unsafe-swiftshader' };
delete env.AGENT_BROWSER_HEADED;
const ab1 = (...a) => execFileSync('agent-browser', ['--session', session, ...a], { encoding: 'utf8', maxBuffer: 1 << 24, env, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
// a session that has just closed can refuse the next command for a moment: wait and ask again
const ab = (...a) => { for (let i = 0; ; i++) { try { return ab1(...a); } catch (e) { if (i >= 3) throw e; execFileSync('sleep', ['2']); } } };
const run = (js) => {
  const o = execFileSync('agent-browser', ['--session', session, 'eval', '--stdin'], { input: js, encoding: 'utf8', maxBuffer: 1 << 24, env }).trim();
  let v = o;
  try { v = JSON.parse(o); } catch { /* raw */ }
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch { /* raw */ } }
  return v;
};

mkdirSync(out, { recursive: true });
ab('set', 'viewport', W, H, '1');
ab('open', `${base}?lineup=${set}&still${opt('look') ? '&look=' + opt('look') : ''}${opt('tier') ? '&tier=' + opt('tier') : ''}${opt('sun') ? '&sun=' + opt('sun') : ''}${has('rare') ? '&rare' : ''}`);
ab('set', 'viewport', W, H, '1');
ab('wait', '--fn', 'window.__lineup && window.__lineup.ready');
let names = run('JSON.stringify(__lineup.names)');
if (opt('only')) names = names.filter((n) => opt('only').split(',').includes(n));
const stats = {};
const shoot = (name) => {
  const ok = run(`JSON.stringify(__lineup.show(${JSON.stringify(name)}))`);
  if (ok !== true) { console.error('no model', name); return; }
  if (opt('pose')) run(`JSON.stringify(__lineup.pose(${JSON.stringify(opt('pose'))}, ${Number(opt('t', 0.4))}, ${Number(opt('speed', 0))}))`);
  if (opt('expr')) run(`JSON.stringify(__lineup.expr(${JSON.stringify(opt('expr'))}))`);
  if (opt('cin')) run(`JSON.stringify(__lineup.cin(${opt('cin')}, ${Number(opt('t', 0.6))}))`);
  stats[name] = run('JSON.stringify(__lineup.stats())');
  const human = run('JSON.stringify(!!__lineup.stand().human)') === true;
  for (const v of views) {
    const face = v.startsWith('face');
    const at = run(`__lineup.view(${v === 'top' ? '"top"' : face ? '"face"' : '"full"'}); __lineup.yaw(${YAW[v] ?? Number(v)}); JSON.stringify(__lineup.shown)`);
    if (at !== name) throw new Error('the page reloaded');
    const png = `${out}/${name}-${v}.png`, jpg = `${out}/${name}-${v}.jpg`;
    ab('screenshot', png);
    execFileSync('magick', [png, '-quality', '88', jpg]);
    execFileSync('rm', [png]);
  }
  console.error(`${set}/${name}: ${stats[name].tris} tris, ${stats[name].draws} draws, ${stats[name].bones} bones`);
};
for (const name of names) {
  // the dev server reloads the page when another lane saves a file: wait for the lineup and shoot the model again
  for (let i = 0; ; i++) {
    try { shoot(name); break; } catch (e) {
      if (i >= 4) throw e;
      execFileSync('sleep', ['2']);
      try { ab('wait', '--fn', 'window.__lineup && window.__lineup.ready'); } catch { /* next try */ }
    }
  }
}
ab('close');
if (opt('stats')) writeFileSync(resolve(REPO, opt('stats')), JSON.stringify(stats, null, 1) + '\n');
console.log(JSON.stringify(stats));

#!/usr/bin/env node
// Motion strips and turntables from the character lab, headless and muted, one browser, closed at the end.
//   node tools/blender/chars/strip.mjs --url http://localhost:5491/ --char hero --out <dir> [--tier phone] [--expr 1]
//        clip[:n][@yaw,yaw][#weapon][~dist][^at] ...    or  js:<name>:<expression that draws on __lab and returns [w, h]>
// Serve the game first (`DW_PORT=5491 npx vite`). Run under tools/slot.sh.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const url = opt('url', 'http://localhost:5491/'), char = opt('char', 'hero'), tier = opt('tier', 'desktop'), out = resolve(opt('out', 'tmp/strips')), sun = opt('sun'), ext = opt('ext', 'jpg');
const session = process.env.LAB_SESSION || 'herolab';
const env = { ...process.env, AGENT_BROWSER_ARGS: '--disable-background-timer-throttling --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --use-mock-keychain --password-store=basic --mute-audio --use-angle=metal --enable-unsafe-swiftshader' };
delete env.AGENT_BROWSER_HEADED;
const ab = (...a) => { for (let i = 0; ; i++) { try { return execFileSync('agent-browser', ['--session', session, ...a], { encoding: 'utf8', maxBuffer: 1 << 26, env, stdio: ['ignore', 'pipe', 'pipe'] }).trim(); } catch (e) { if (i >= 3) throw e; execFileSync('sleep', ['2']); } } };
const run = (js) => { const o = execFileSync('agent-browser', ['--session', session, 'eval', '--stdin'], { input: js, encoding: 'utf8', maxBuffer: 1 << 26, env }).trim(); let v = o; try { v = JSON.parse(o); } catch { /* raw */ } if (typeof v === 'string') { try { v = JSON.parse(v); } catch { /* raw */ } } return v; };
mkdirSync(out, { recursive: true });
try {
  ab('open', `${url}?charlab=${char}&tier=${tier}${sun ? '&sun=' + sun : ''}`);
  ab('wait', '--fn', 'window.__lab && window.__lab.ready');
  for (const a of args) {
    let name, js;
    if (a.startsWith('js:')) { const k = a.indexOf(':', 3); name = a.slice(3, k); js = a.slice(k + 1); }
    else {
      const m = /^([\w]+)(?::(\d+))?(?:@([-\d,]+))?(?:#(\w+))?(?:~([\d.]+))?(?:\^([\d.]+))?$/.exec(a); name = m[1];
      js = `__lab.strip(${JSON.stringify(m[1])}, ${JSON.stringify({ n: m[2] ? +m[2] : 8, yaws: m[3] ? m[3].split(',').map(Number) : [90, 25], weapon: m[4], dist: m[5] ? +m[5] : undefined, at: m[6] ? +m[6] : undefined })})`;
    }
    const wh = run(`JSON.stringify(${js})`);
    if (!Array.isArray(wh)) { console.error(name, wh); continue; }
    ab('set', 'viewport', String(wh[0]), String(wh[1]), '1');
    run(`JSON.stringify(${js})`);
    const png = `${out}/${name}.png`; ab('screenshot', png);
    if (ext === 'jpg') { execFileSync('magick', [png, '-quality', '88', `${out}/${name}.jpg`]); rmSync(png); }
  }
  console.log(out);
} finally { try { ab('close'); } catch { /* gone */ } }

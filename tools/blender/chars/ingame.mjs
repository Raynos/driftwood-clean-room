#!/usr/bin/env node
// The hero in the real game, frame by frame: scripted moves shot as strips, headless and muted, one browser.
//   tools/slot.sh node tools/blender/chars/ingame.mjs --out <dir> [--q 'hero=v3&body=plain'] [--tier phone] <scene>...
// The game's own clock is stopped (rAF is taken over) and stepped by hand at 1/60 s, so a strip is the same every run.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { SCENES, PRELUDE } from './scenes.mjs';

const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const url = opt('url', 'http://localhost:5491/'), out = resolve(opt('out', 'tmp/ingame')), q = opt('q', 'hero=v3'), tier = opt('tier', 'desktop'), size = opt('size', tier === 'phone' ? '844x390' : '1280x720').split('x').map(Number);
const session = process.env.LAB_SESSION || 'herolab';
const env = { ...process.env, AGENT_BROWSER_ARGS: '--disable-background-timer-throttling --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --use-mock-keychain --password-store=basic --mute-audio --autoplay-policy=no-user-gesture-required --use-angle=metal --enable-unsafe-swiftshader' };
delete env.AGENT_BROWSER_HEADED;
const ab = (...a) => { for (let i = 0; ; i++) { try { return execFileSync('agent-browser', ['--session', session, ...a], { encoding: 'utf8', maxBuffer: 1 << 26, env, stdio: ['ignore', 'pipe', 'pipe'] }).trim(); } catch (e) { if (i >= 3) throw e; execFileSync('sleep', ['2']); } } };
const run = (js) => { const o = execFileSync('agent-browser', ['--session', session, 'eval', '--stdin'], { input: js, encoding: 'utf8', maxBuffer: 1 << 28, env }).trim(); let v = o; try { v = JSON.parse(o); } catch { /* raw */ } if (typeof v === 'string') { try { v = JSON.parse(v); } catch { /* raw */ } } return v; };
mkdirSync(out, { recursive: true });
try {
  ab('set', 'viewport', String(size[0]), String(size[1]), '1');
  ab('open', `${url}?nt&tier=${tier}&res=1&${q}`);
  ab('wait', '--fn', 'window.__dw && window.__dw.game && window.__dw.game.frames > 5');
  run(PRELUDE);
  for (const name of args) {
    const s = SCENES[name]; if (!s) { console.error('no scene ' + name); continue; }
    // started here and asked for after: on a busy Mac a scene outlives the browser tool's own patience
    run(`window.__r = null; setTimeout(() => (${Array.isArray(s) ? '(' + s[0] + ')(...' + JSON.stringify(s.slice(1)) + ')' : s.toString()})(window.__play).then((x) => { window.__r = { x: x ?? null }; }, (e) => { window.__r = { x: 'failed: ' + ((e && e.stack) || e) }; }), 20); 1`);
    let r = null;
    for (let t = 0; t < 200 && !r; t++) { execFileSync('sleep', ['1.5']); try { r = run('JSON.stringify(window.__r)'); } catch { /* still at it */ } }
    if (!r) { console.error(name + ' never ended'); continue; }
    if (r.x) console.log(name, JSON.stringify(r.x));
    const n = run('String(window.__play.finish())');
    void n; ab('set', 'viewport', String(run('window.__play.sheet.width')), String(run('window.__play.sheet.height')), '1');
    const png = `${out}/${name}.png`; ab('screenshot', png);
    execFileSync('magick', [png, '-quality', '88', `${out}/${name}.jpg`]); rmSync(png);
    run('window.__play.reset()'); ab('set', 'viewport', String(size[0]), String(size[1]), '1');
  }
  const errs = ab('errors'); if (errs) console.log(errs.slice(0, 1500));
} finally { try { ab('close'); } catch { /* gone */ } }

#!/usr/bin/env node
// Measures first-person aim and swimming by playing the running game with real input (harness.js, probes.js).
//   DW_PORT=5461 npx vite &   then   node tools/aim/measure.mjs [--port 5461] [--device desktop|touch|both]
//                                       [--query 'fp=b'] [--only swimTurn,sink] [--out file.json]
// On the shared Mac run it as: tools/slot.sh node tools/aim/measure.mjs ... It closes its browser when done.
// The page's clock is stepped by hand, so a busy machine changes nothing. Headless and muted.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const port = opt('port', process.env.DW_PORT ?? '5391'), dev = opt('device', 'both'), out = opt('out', ''), extra = opt('query', ''), only = opt('only', '');
const S = ['--session', process.env.AIM_SESSION || 'dwaim'];
const ab = (a, input) => execFileSync('agent-browser', [...S, ...a], { encoding: 'utf8', input, maxBuffer: 1 << 26, timeout: 300000 }).trim();
const ev = (js) => { let v = ab(['eval', '--stdin'], js); for (let i = 0; i < 2 && typeof v === 'string'; i++) { try { v = JSON.parse(v); } catch { break; } } return v; };
const NAMES = only ? only.split(',') : ['queuedShots', 'entryPoint', 'recoil', 'assist', 'swimTurn', 'sink', 'skim', 'buttons', 'pad'];
const res = {};
for (const d of dev === 'both' ? ['desktop', 'touch'] : [dev]) {
  const q = (d === 'touch' ? 'touch&tier=phone' : 'tier=desktop') + (extra ? '&' + extra : '');
  ab(['--args', '--mute-audio', 'open', `http://localhost:${port}/?nt&new&${q}&v=${Date.now()}`]);
  ab(d === 'touch' ? ['set', 'viewport', '402', '874', '1'] : ['set', 'viewport', '1280', '800']);
  for (let i = 0; i < 60; i++) { if (ev('!!(window.__dw && __dw.game && __dw.game.time > 0.5)') === true) break; ab(['wait', '1000']); }
  ev(readFileSync(join(here, 'harness.js'), 'utf8') + ';1'); ev(readFileSync(join(here, 'probes.js'), 'utf8') + ';1');
  res[d] = {};
  for (const n of NAMES) { try { res[d][n] = ev(`JSON.stringify(window.__probe.${n}())`); } catch (e) { res[d][n] = { failed: String(e.stderr || e.message).slice(0, 400) }; } }
}
try { ab(['close']); } catch { /* already gone */ }
const text = JSON.stringify(res, null, 1);
if (out) writeFileSync(out, text);
console.log(text);

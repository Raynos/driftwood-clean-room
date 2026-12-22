#!/usr/bin/env node
// A creature in the real game, posed by the states the sim gives and shot into one contact sheet, headless.
//   DW_PORT=5493 npx vite --port 5493 &
//   tools/slot.sh node tools/blender/foes/shoot.mjs --id pearlWarden --out tmp/foes/shots/a.jpg \
//        --cells "idle@1,atk:tailSweep@0.7,stagger@1,dead@1.4" [--tier phone] [--old] [--dist 9] [--yaw -35] [--up 1] [--hp 0.4]
//        [--cell 480x360] [--cols 4] [--at x,z[,y]] [--hero 4] [--day 0.25]
// A cell is state[:attack][@seconds]: idle, guard, move, atk, open, stagger, dead, enter, tuck, hitF|hitB|hitL|hitR, flip, kill (by a real blow, thrown).
// `;small=1`: a droplet of a split jelly.
// `--jobs file`: many sheets out of one browser: a line each of the arguments above (tier and --old are the run's).
// `;k=v` on a cell changes yaw, dist, up or hp for that one. The sim's own step is held: only the view runs.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

let args = process.argv.slice(2); const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; }, has = (n) => args.includes('--' + n);
const base = opt('url', 'http://localhost:5493/'), session = opt('session', 'dw-foes'), tier = opt('tier', 'desktop'), old = has('old'), jobs = opt('jobs');
const [W, H] = opt('cell', tier === 'phone' ? '300x650' : '480x360').split('x').map(Number);
const env = { ...process.env, AGENT_BROWSER_ARGS: '--disable-background-timer-throttling --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --use-mock-keychain --password-store=basic --mute-audio --use-angle=metal --enable-unsafe-swiftshader' }; delete env.AGENT_BROWSER_HEADED;
const ab = (...a) => execFileSync('agent-browser', ['--session', session, ...a], { encoding: 'utf8', maxBuffer: 1 << 28, env, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const run = (js) => { let v = execFileSync('agent-browser', ['--session', session, 'eval', '--stdin'], { input: js, encoding: 'utf8', maxBuffer: 1 << 28, env }).trim(); for (let i = 0; i < 2 && typeof v === 'string'; i++) { try { v = JSON.parse(v); } catch { break; } } return v; };
const num = (n, d) => Number(opt(n, d));
const OPTS = () => ({ id: opt('id', 'pearlWarden'), W, H, cols: num('cols', 4), dist: num('dist', 9), yaw: num('yaw', -35), up: num('up', 1), hp: num('hp', 1), fov: num('fov', 45), at: opt('at')?.split(',').map(Number), hero: num('hero', 0), day: num('day', 0.25), look: num('look', 0), rare: has('rare'), elite: has('elite'),
  cells: opt('cells', 'idle@1,guard@0.6').split(',').map((c) => { const [a, ...kv] = c.split(';'), [s, t] = a.split('@'), [st, atk] = s.split(':'); return { label: a, st, atk, t: Number(t ?? 0.5), ...Object.fromEntries(kv.map((q) => { const [k, v] = q.split('='); return [k, Number(v)]; })) }; }) });
const PAGE = (O) => `(async () => {
  const O = ${JSON.stringify(O)}, d = window.__dw, g = d.game, C = g.combat, V = g.player.pos.constructor, raf = window.__raf ??= window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = () => 0; await new Promise((r) => setTimeout(r, 200));
  const { bossLairs } = await import('/src/sim/combat/lairs.ts'), { DEFS } = await import('/src/sim/combat/defs.ts');
  const L = bossLairs(g.world.terrain).find((l) => l.id === O.id) ?? { x: -70, z: 103 };
  const [x, z, y0] = O.at ?? [L.x, L.z, L.y]; const y = y0 ?? L.y ?? g.world.groundAt(x, z, 400);
  document.getElementById('ui').style.display = 'none';
  C.naturalSpawns = false; for (const e of [...C.enemies]) C.despawn(e, 1e9); if (window.__foe) C.enemies.length = 0;
  const e = window.__foe = C.spawn(O.id, x, y, z, { rare: O.rare, elite: O.elite }); e.yaw = 0; const home = e.pos.clone();
  C.step = () => {}; g.setPieces.step = () => {}; g.quests.step = () => {};
  g.world.env.held = true; g.player.step = () => {};
  const can = document.getElementById('game'), sheet = document.createElement('canvas'), rows = Math.ceil(O.cells.length / O.cols); sheet.width = O.W * O.cols; sheet.height = O.H * rows; const c2 = sheet.getContext('2d');
  let now = g.last; const DT = 1 / 30;
  // Old Hunger is staged by its phase (;ph=0|1|2): the lens stands where the hero would, the sea is open or flooded
  const H = O.id === 'oldHunger', stage = (c) => { const ph = c.ph ?? 0, sea = g.world.sea; e.phase = ph; sea.throneMode = ph === 1 ? 'flood' : 'hole'; sea.throneR = 46; g.throne?.set(ph === 2 ? 'held' : 'broken', 0);
    e.pos.set(0, ph === 0 ? -92 : ph === 1 ? -206 : -212, ph === 0 ? -50 : -24); e.vars.sea = c.sea ?? 1; e.vars.beached = e.vars.eye = ph === 2 ? 1 : 0; e.vars.headX = 0; e.vars.headY = ph === 2 ? -209 : -201; e.vars.headZ = ph === 2 ? -20.5 : -18; const arm = c.arm ?? 1; for (let i = 0; i < 4; i++) { e.vars['t' + i] = i === arm && c.st === 'atk' ? 0.8 : 0.2; e.parts[i].alive = ph === 0; e.parts[i].pos.set([-30, 30, 40, -40][i], -209 + 5 * e.vars['t' + i], [-30, -30, 10, 10][i]); } e.parts[4].alive = ph === 2; e.parts[4].pos.set(0, -207.5, -20.5);
    const tall = innerHeight > innerWidth, z = c.dist ?? (ph === 0 ? 30 : ph === 1 ? 12 : 2); g.player.pos.set((c.x ?? 9) + 1.5, ph === 1 ? -204 : -212, z - 6); g.player.yaw = Math.PI; g.cur.copy(g.player.pos); g.prev.copy(g.player.pos); g.cam.shot = { pos: new V(c.x ?? 9, (ph === 1 ? -202 : -209.5) + (c.up ?? 0), z), look: new V(0, ph === 0 ? -200 : ph === 1 ? -201 : -207, -24), fov: tall ? 78 : O.fov }; g.cam.shotK = 1; };
  const place = (c) => { if (H) return stage(c); const a = ((c.yaw ?? O.yaw) * Math.PI) / 180, D = c.dist ?? O.dist, m = e.pos.y + O.look + (e.habitat === 'land' ? e.height * 0.5 : 0);
    const h = O.hero; if (h) { g.player.pos.set(e.pos.x + Math.sin(a) * h + Math.cos(a) * 0.9, e.habitat === 'land' ? g.world.groundAt(e.pos.x + Math.sin(a) * h, e.pos.z + Math.cos(a) * h, e.pos.y + 3) : e.pos.y - 0.6, e.pos.z + Math.cos(a) * h - Math.sin(a) * 0.9); g.player.yaw = a + Math.PI; } else g.player.pos.set(e.pos.x, e.pos.y, e.pos.z - 6);
    g.cur.copy(g.player.pos); g.prev.copy(g.player.pos); g.cam.shot = { pos: new V(e.pos.x + Math.sin(a) * D, m + (c.up ?? O.up), e.pos.z + Math.cos(a) * D), look: new V(e.pos.x, m, e.pos.z), fov: O.fov }; g.cam.shotK = 1; };
  const reset = (c) => { e.pos.copy(home); Object.assign(e, { yaw: 0, pitch: 0, ai: 'idle', aiT: 0, atk: null, cur: null, atkT: 0, aggro: true, alive: true, deadT: 0, hitT: 1e6, sp: '', spT: 0, hp: e.maxHp * (c.hp ?? O.hp) }); e.vel.set(0, 0, 0); if (c.small) { e.vars.small = 1; e.scale = 0.62; } else delete e.vars.small; for (const k of ['intro', 'broken', 'open', 'tuck', 'flip', 'wind', 'shell']) delete e.vars[k]; };
  const drive = (c, t) => { const s = c.st; g.world.env.dayPhase = O.day; e.hitT += DT;
    if (s === 'idle') e.aggro = false;
    else if (s === 'move') { e.vel.set(0, 0, 5); e.pos.z += 5 * DT; e.ai = 'chase'; }
    else if (s === 'atk') { const a = DEFS[O.id].attacks.find((q) => q.id === c.atk); e.atk = e.cur = a; e.atkT = t; e.ai = t < a.windup ? 'windup' : t < a.windup + a.active ? 'attack' : 'recover'; if (t > a.windup + a.active + a.recover) { e.atk = e.cur = null; e.ai = 'chase'; } }
    else if (s === 'stagger') { e.ai = 'stagger'; e.vars.broken = 1; } else if (s === 'open') e.vars.open = 1; else if (s === 'ground') { e.ai = 'stagger'; e.sp = 'grounded'; } else if (s === 'shell') { e.ai = 'hidden'; e.vars.shell = 1; } else if (s === 'phase') { e.sp = 'phase'; e.spT = t; e.ai = 'special'; } else if (s === 'tuck') e.vars.tuck = 1; else if (s === 'flip') { e.vars.flip = 1; e.ai = 'stagger'; }
    else if (s === 'enter') e.vars.intro = Math.max(0, 1 - t / 2); else if (s === 'dead' || s === 'kill') { if (s === 'kill' && t < DT * 1.5) { const A = 0.6; C.ctx.bus.emit('hit', { targetId: e.id, amount: 20, crit: false, killed: true, blocked: false, weak: false, kind: 'slash', pos: e.pos.clone(), dir: new V(Math.sin(A), 0, Math.cos(A)) }); } e.alive = false; e.ai = 'dead'; e.hp = 0; e.deadT = t; }
    else if (s.startsWith('hit') && t < DT * 1.5) { e.hitT = 0; const k = s[3]; e.hitDir.set(k === 'L' ? -1 : k === 'R' ? 1 : 0, 0, k === 'F' ? -1 : k === 'B' ? 1 : 0); } };
  const frame = () => { now += DT * 1000; g.hitStop = 0; g.frame(now); };
  if (H) { C.enemies.filter((q) => q !== e).forEach((q) => C.despawn(q, 1e9)); }
  // the files first
  reset(O.cells[0]); for (let i = 0; i < 80; i++) { drive({ st: 'idle' }, 0.5); place(O.cells[0]); frame(); await new Promise((r) => setTimeout(r, 50)); if (i > 20 && (${old} || C.__v3 !== undefined || i > 45)) break; }
  let n = 0, st = null;
  for (const c of O.cells) {
    reset(c); for (let i = 0; i < 12; i++) { drive({ st: c.st === 'idle' || c.st === 'enter' ? 'idle' : 'guard' }, 0); place(c); frame(); }
    for (let t = 0; t < c.t - 1e-6; t += DT) { drive(c, t + DT); place(c); frame(); }
    const X = (n % O.cols) * O.W, Y = Math.floor(n / O.cols) * O.H, k = Math.max(O.W / can.width, O.H / can.height), sw = O.W / k, sh = O.H / k;
    c2.drawImage(can, (can.width - sw) / 2, (can.height - sh) / 2, sw, sh, X, Y, O.W, O.H); c2.font = '13px sans-serif'; c2.fillStyle = '#fff'; c2.strokeStyle = '#000'; c2.lineWidth = 3; c2.strokeText(c.label, X + 6, Y + 16); c2.fillText(c.label, X + 6, Y + 16); n++;
    st = d.stats();
  }
  window.__sheet = sheet.toDataURL('image/jpeg', 0.9);
  return JSON.stringify({ n: window.__sheet.length, stats: { main: st.main, shadow: st.shadow }, foe: e.pos.toArray() });
})()`;
try {
  ab('open', 'about:blank'); ab('set', 'viewport', ...(tier === 'phone' ? ['390', '844', '2'] : ['1200', '900', '1']));
  ab('open', `${base}?nt&new&res=1&${tier === 'phone' ? 'tier=phone&touch' : 'tier=desktop'}${old ? '&foes=old' : ''}`);
  for (let i = 0; i < 90; i++) { if (run('!!(window.__dw && __dw.game && __dw.game.frames > 5)') === true) break; execFileSync('sleep', ['2']); }
  for (const line of jobs ? readFileSync(jobs, 'utf8').split('\n').filter((l) => l.trim()) : [null]) {
    if (line) args = line.trim().split(/\s+/);
    const out = opt('out', 'tmp/foes/shots/a.jpg');
    console.log(out, JSON.stringify(run(PAGE(OPTS()))));
    mkdirSync(dirname(out), { recursive: true }); let b = ''; const n = run('window.__sheet.length');
    for (let i = 0; i < n; i += 400000) b += run(`window.__sheet.slice(${i}, ${i + 400000})`);
    writeFileSync(out, Buffer.from(b.split(',')[1], 'base64'));
  }
  console.log(ab('errors').split('\n').slice(0, 12).join('\n'));
} finally { try { ab('close'); } catch { /* gone */ } }

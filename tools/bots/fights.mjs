// Ten ordinary fights as sheets of single frames, for eyes: how a blow lands, how each kind of foe goes, what each
// weapon's moves look like. The game runs on the fixed 60 Hz clock, so a sheet shows exactly the frames it names.
//   tools/slot.sh node tools/bots/fights.mjs [names...] [--tree work|<commit>] [--every 3] [--n 24] [--from 0]
//        [--crop 640x480+0+60] [--cell 384x288] [--cols 6] [--out dir] [--form desktop|portrait] [--query a=b]
//   names: any of FIGHTS below; none = all but the tell-* ones ('tell': every wind-up without its paint)
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { openBrowser } from '../polish/lib/chrome.mjs';
import { REPO, TMP, treeFor } from '../polish/lib/tree.mjs';

// foes: [kind, metres ahead, metres aside, options]; keys: { frame: press }; hp: the foes' health (a number, or 'last' for one blow left)
const K = (...a) => Object.fromEntries(a);
const FIGHTS = {
  crab: { foes: [['sandCrab', 1.8, 0]], hp: 60, keys: K([2, 'attack'], [20, 'attack'], [40, 'attack'], [75, 'attack'], [95, 'attack'], [115, 'attack']) },
  gull: { foes: [['biscuitGull', 1.8, 0]], hp: 25, keys: K([2, 'attack'], [22, 'attack'], [42, 'attack']) },
  deckhand: { foes: [['bilgeDeckhand', 1.8, 0]], hp: 40, keys: K([2, 'attack'], [22, 'attack'], [44, 'attack']) },
  ghost: { hour: 23, foes: [['lostSailor', 1.8, 0]], hp: 30, keys: K([2, 'attack'], [22, 'attack'], [44, 'attack']) },
  jelly: { foes: [['puddleJelly', 1.8, 0]], hp: 26, keys: K([2, 'attack'], [22, 'attack'], [44, 'attack']) },
  pack: { foes: [['sandCrab', 1.9, -0.9], ['sandCrab', 2.1, 0.9], ['puddleJelly', 2.6, 0]], hp: 30, keys: K([2, 'attack'], [22, 'attack'], [44, 'attack'], [84, 'heavy']) },
  sword: { weapon: 'driftSword', foes: [['bilgeDeckhand', 1.8, 0]], hp: 9999, keys: K([2, 'attack'], [22, 'attack'], [44, 'attack'], [90, 'heavy']) },
  anchor: { weapon: 'anchor', foes: [['bilgeDeckhand', 1.9, 0]], hp: 9999, keys: K([2, 'attack'], [34, 'attack'], [100, 'heavy']) },
  trident: { weapon: 'trident', foes: [['bilgeDeckhand', 2.2, 0]], hp: 9999, keys: K([2, 'attack'], [18, 'attack'], [34, 'attack'], [80, 'heavy']) },
  // the big moves: broken and finished; read and countered; swapped in on
  ...Object.fromEntries(['driftSword', 'anchor', 'trident'].flatMap((w) => [
    [`finish-${w}`, { weapon: w, foes: [['bilgeDeckhand', 2, 0]], hp: 9999, brk: 0.99, keys: K([2, 'attack'], [70, 'attack']) }],
    [`counter-${w}`, { weapon: w, foes: [['bilgeDeckhand', 3.2, 0]], hp: 9999, counter: 4, keys: K([8, 'attack']) }],
    [`swap-${w}`, { weapon: w === 'driftSword' ? 'anchor' : 'driftSword', swapTo: w, foes: [['bilgeDeckhand', 2, 0]], hp: 9999, keys: K([4, 'swap']) }],
  ])),
  // guns: the foe five metres off, seen down the barrel
  ...Object.fromEntries(['harpoon', 'flintlock', 'blunderbuss'].map((w) => [`gun-${w}`, { ranged: w, foes: [['bilgeDeckhand', 5, 0]], hp: 9999, aim: true, keys: K([30, 'attack']) }])),
  // a wind-up read off the body alone: no paint on the floor, the hero standing still; frame 0 is the start of it
  ...Object.fromEntries([['sandCrab', 'pinch', 1.9], ['bilgeDeckhand', 'combo', 2.2], ['bilgeDeckhand', 'lunge', 4.5], ['barnacleBruiser', 'slam', 2.4], ['barnacleBruiser', 'pinch', 2], ['lostSailor', 'lantern', 2.3], ['cutthroat', 'slash', 2.1], ['cutthroat', 'flurry', 2.2], ['gullCorsair', 'overhead', 2.5], ['gullCorsair', 'shoulder', 4.5], ['gullCorsair', 'slash', 2.3], ['glowCrawler', 'pinch', 2.1]].map(([k, a, d]) => [`tell-${k}-${a}`, { foes: [[k, d, 0.3, { aggro: true }]], hp: 9999, tell: a, hour: k === 'lostSailor' ? 23 : 11, keys: {} }])),
};

const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv.splice(i, 2)[1]; };
const ref = opt('tree', 'work'), every = +opt('every', 3), n = +opt('n', 24), from = +opt('from', 0), crop = opt('crop', '640x480+0+60'), cell = opt('cell', '384x288'), cols = +opt('cols', 6), form = opt('form', 'desktop'), query = opt('query', ''), out = resolve(opt('out', join(REPO, 'tmp/feel/fights')));
const names = argv.length ? argv.flatMap((a) => Object.keys(FIGHTS).filter((k) => k === a || k.startsWith(a + '-'))) : Object.keys(FIGHTS).filter((k) => !k.startsWith('tell-'));
mkdirSync(out, { recursive: true });
const tree = await treeFor(ref);
const port = await new Promise((r) => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const srv = spawn(process.execPath, [join(REPO, 'tools/media/serve.mjs'), '--dir', tree.dist, '--port', String(port), '--out', join(TMP, 'frames')], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));
const B = await openBrowser('dwfights-' + process.pid, `http://127.0.0.1:${port}/`, tree.dir);

/** in the page: set the fight up and start its clock (frame 0 is the next one) */
const stage = async (F) => {
  const g = __dw.game, A = MEDIA_ADAPTER, P = g.player;
  PK.calm(); A.tide(0.05); A.hour(F.hour ?? 11); A.level(5); g.ui.classList.add('nosubs');
  if (F.swapTo) A.give([F.swapTo]); if (F.weapon) A.give([F.weapon]); if (F.ranged) A.give([F.ranged]);
  const [x, y0, z] = PK.arena(), gy = A.place(x, z, 0, y0);
  await PK.secs(1);
  const es = F.foes.map(([k, d, s, o]) => A.spawn(k, x + s, z + d, { level: 3, y: gy + 0.1, yaw: Math.PI, ...o }));
  for (const e of es) { if (F.hp) e.hp = e.maxHp = F.hp; if (F.brk) e.brk = 1e3; }
  g.cam.snapBehind(F.aim ? 0 : Math.PI / 2 - 0.35); g.cam.pitch = -0.12;
  await PK.run(F.aim ? 2 : 14);
  if (F.tell) {
    // (only that attack is ready; the paint is taken off)
    g.vfx.marks.group.visible = false; P.takeDamage = () => 0;
    const e = es[0], only = () => { const L = e.def.attacks; for (let i = 0; i < L.length; i++) e.cds[i] = L[i].id === F.tell ? Math.min(e.cds[i], 0.01) : 99; };
    for (let i = 0; i < 900 && !(e.ai === 'windup' && e.cur?.id === F.tell); i++) { if (e.ai !== 'windup' && e.ai !== 'attack') only(); await PK.run(1); g.cam.yaw = Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z) - 0.3; }
  }
  const log = (window.__log = []); let f = 0;
  if (F.tell) log.push(`${es[0].ai} ${es[0].cur?.id} windup ${es[0].cur?.windup}`);
  g.bus.on('hit', (h) => log.push(`${f}: ${g.actions.fighter.move?.id ?? 'shot'} ${Math.round(h.amount)}${h.crit ? ' crit' : ''}${h.killed ? ' KILL' : ''} stop ${g.hitStop.toFixed(2)}`));
  g.bus.on('enemy:trick', (t) => log.push(`${f}: ${t.what}`));
  PK.each(() => {
    f++;
    if (F.aim && f < 30) { const e = es[0], d = Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z); g.cam.yaw = Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z); g.cam.pitch = Math.atan2(e.pos.y + e.height * 0.6 - P.pos.y - 1.5, d); }
    if (F.aim && f === 1) g.input.tap('ranged');
    if (F.counter === f) { const T = g.actions.fighter; T.counterT = 1.1; T.counterId = es[0].id; g.combat.armRiposte(); }
    const k = F.keys[f]; if (k) g.input.press(k); const up = F.keys[f - 3]; if (up) g.input.release(up);
  });
  __media.freeze();
  return true;
};
try {
  for (const name of names) {
    const p = await B.page(form, { query });
    try {
      await p.eval(`(${stage})(${JSON.stringify(FIGHTS[name])})`);
      const pics = [];
      for (let i = 0; i < n; i++) {
        const file = join(out, `.${name}-${String(i).padStart(2, '0')}.jpg`);
        await p.shot(file, 90, 'next', i ? every - 1 : from);
        execFileSync('magick', [file, '-gravity', 'center', '-crop', crop, '+repage', '-resize', cell, '-gravity', 'northwest', '-fill', 'white', '-undercolor', '#0008', '-pointsize', '16', '-font', '/System/Library/Fonts/Supplemental/Arial.ttf', '-annotate', '+4+4', ` ${from + i * every} `, file]);
        pics.push(file);
      }
      execFileSync('magick', ['montage', ...pics, '-geometry', '+2+2', '-tile', `${cols}x`, '-background', '#222', '-quality', '86', join(out, `${name}.jpg`)]);
      for (const f of pics) rmSync(f);
      console.log(name, JSON.stringify(await p.eval('__log')), p.errors.length ? 'ERRORS ' + p.errors.slice(0, 3).join(' | ') : '');
    } catch (e) { console.log(name, 'BROKE', String(e.stack ?? e).slice(0, 400)); } finally { await p.close(); }
  }
} finally { await B.close(); srv.kill(); }

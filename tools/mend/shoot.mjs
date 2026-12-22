#!/usr/bin/env node
// Frames of any place, for finding what looks broken: a fixed lens, a turn on the spot in 45 degree steps, or a strip of
// a staged moment. The game runs on the fixed 60 Hz clock (tools/polish), from a build of the tree, so nothing moves
// under it. Draws and triangles (main + shadow + post) are printed for each frame.
//
//   tools/slot.sh node tools/mend/shoot.mjs [names or first parts...] [--tree work|<commit>|built|snap:name] [--form desktop,portrait]
//        [--out dir] [--tag before] [--set places] [--add '{"x":{"turn":[-69,-47,3]}}'] [--ui] [--cell 480x300]
//
// A view (tools/mend/views.mjs, or --add as JSON):
//   turn  [x, z, y?]           the hero there, the game's own camera behind him at eight bearings: one sheet, north first
//   chase [x, z, tx, tz, y?]   the game's own camera behind the hero, facing (tx, tz)
//   eye [x, y, z] to [x, y, z] a fixed lens; `up: true` counts eye's y from the ground or the sea; `hero` [x, z, y?]
//   js + strip [from, every, n]  `js` stages it (A = adapter, g = game, PK = kit; may await), then n frames in a sheet
//   any of: hour, low (tide), fov, swim (y is kept in the water), wait (frames), js
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { openBrowser } from '../polish/lib/chrome.mjs';
import { REPO, TMP, treeFor } from '../polish/lib/tree.mjs';
import { SETS } from './views.mjs';

const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv.splice(i, 2)[1]; }, flag = (k) => { const i = argv.indexOf('--' + k); return i >= 0 && !!argv.splice(i, 1); };
const ui = flag('ui'), ref = opt('tree', 'work'), forms = opt('form', 'desktop').split(','), out = resolve(opt('out', join(REPO, 'tmp/mend'))), tag = opt('tag', ''), set = opt('set', ''), add = opt('add', ''), query = opt('query', '');
const cellOf = opt('cell', '');
const all = add ? JSON.parse(add) : Object.assign({}, ...(set ? set.split(',').map((s) => SETS[s]) : Object.values(SETS)));
// --snap name: build the working tree now, outside any slot, and keep it as `--tree snap:name`, so the queue may be long and the tree edited
const snap = opt('snap', ''), snapDir = (n) => join(TMP, 'trees', 'snap-' + n);
if (snap) { await treeFor('work'); rmSync(snapDir(snap), { recursive: true, force: true }); execFileSync('cp', ['-Rc', join(TMP, 'trees/work'), snapDir(snap)]); process.exit(0); }
const names = Object.keys(all).filter((n) => add || !argv.length || argv.some((a) => n === a || n.startsWith(a + '-')));
if (!names.length) throw new Error('no such view');
mkdirSync(out, { recursive: true });
const tree = ref.startsWith('snap:') ? { dir: snapDir(ref.slice(5)), dist: join(snapDir(ref.slice(5)), 'dist') } : ref === 'built' ? { dir: join(TMP, 'trees/work'), dist: join(TMP, 'trees/work/dist') } : await treeFor(ref);
const port = await new Promise((r) => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const srv = spawn(process.execPath, [join(REPO, 'tools/media/serve.mjs'), '--dir', tree.dist, '--port', String(port), '--out', join(TMP, 'frames')], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));
const B = await openBrowser('dwmend-' + process.pid, `http://127.0.0.1:${port}/`, tree.dir);

/** in the page: put the hero and the lens there */
const stage = async (v, ui) => {
  const g = __dw.game, A = MEDIA_ADAPTER, P = g.player, W = g.world, V = P.pos.constructor;
  if (!window.__mendUi) { window.__mendUi = document.createElement('style'); document.head.append(window.__mendUi); }
  window.__mendUi.textContent = ui || v.ui ? '' : '#ui{opacity:0!important}';
  __media.thaw(); PK.calm ? PK.calm() : A.clear(); g.combat.naturalSpawns = false; A.clear();
  g.cam.shot = null; g.cam.shotK = 0; A.tide(v.low ? 0.5 : v.high ? 0.25 : 0.05); A.hour(v.hour ?? 10); g.progress.restore(); g.bus.emit('trigger', { id: 'breath:refill' });
  const G = (x, z, from = 400) => W.groundAt(x, z, from);
  for (const k of ['__pin', '__near', '__flood']) { window[k]?.(); window[k] = null; }
  const pin = (x, y, z) => { const at = new V(x, y, z); window.__pin = PK.each(() => { P.pos.copy(at); P.vel?.set(0, 0, 0); g.cur.copy(at); g.prev.copy(at); g.bus.emit('trigger', { id: 'breath:refill' }); }); };
  const put = (x, z, y, yaw) => { const gy = y === undefined ? G(x, z) : v.swim ? y : G(x, z, y + 1.6); A.place(x, z, yaw, gy); if (v.swim) pin(x, y, z); };
  // what is drawn at a point of the frame (0..1, from the top left): the nearest few surfaces, by name and place
  window.PICK = (u, w) => { const c = g.gfx.camera, a = c.position.clone(), b = new V(u * 2 - 1, 1 - w * 2, 0.5).unproject(c).sub(a).normalize(), R = new window.__dw.Ray(a, b, 0.1, 900); R.camera = c;
    return R.intersectObjects(g.gfx.scene.children, true).filter((h) => h.object.visible && !h.object.isInstancedMesh).slice(0, 4).map((h) => { let o = h.object, n = []; while (o && n.length < 4) { if (o.name || o === h.object) n.push(o.name || o.type); o = o.parent; } return `${n.join('<')} ${h.object.material?.type ?? ''} #${h.object.id} [${h.object.geometry?.boundingSphere?.center.toArray().map((q) => q.toFixed(0))}] d${h.distance.toFixed(1)} at ${h.point.toArray().map((q) => q.toFixed(1))}`; }); };
  // the dearest meshes in the frame: triangles of the main pass, by name and place
  window.DEAR = (n = 25) => { const c = g.gfx.camera, M = c.projectionMatrix.clone().multiply(c.matrixWorldInverse), out = {}; let sum = 0;
    const plane = (p, r) => { const e = M.elements; for (const [i, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) { const a = e[3] + s * e[i], b = e[7] + s * e[4 + i], d = e[11] + s * e[8 + i], w = e[15] + s * e[12 + i]; if ((a * p.x + b * p.y + d * p.z + w) / Math.hypot(a, b, d) < -r) return false; } return true; };
    const walk = (o) => { if (!o.visible) return; if (o.isMesh && o.geometry && o.layers.test(c.layers)) { const G = o.geometry; let on = true; if (o.frustumCulled) { if (!G.boundingSphere) G.computeBoundingSphere(); const q = G.boundingSphere.center.clone().applyMatrix4(o.matrixWorld); on = plane(q, G.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis()); }
      if (on) { const k = G.index ? G.index.count : G.attributes.position?.count ?? 0, t = (Math.min(k, G.drawRange.count) / 3) * (o.isInstancedMesh ? o.count : 1); sum += t; const nm = (o.name || '') + '<' + (o.parent?.name || o.parent?.parent?.name || '') + ' ' + (o.isInstancedMesh ? 'x' + o.count : '') + ' ' + (G.boundingSphere ? G.boundingSphere.center.toArray().map((q) => q.toFixed(0)) : ''); out[nm] = (out[nm] || 0) + t; } } for (const k of o.children) walk(k); };
    walk(g.gfx.scene); return [Math.round(sum / 1000) + 'k', ...Object.entries(out).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, t]) => Math.round(t / 1000) + 'k ' + k)]; };
  const js = v.js ? new Function('A', 'g', 'PK', 'V', 'W', 'P', 'return (async () => {' + v.js + '})()') : null;
  if (v.chase) { const [x, z, tx, tz, y] = v.chase, yaw = Math.atan2(tx - x, tz - z); put(x, z, y, yaw); await PK.run(v.wait ?? 50); g.cam.snapBehind(yaw); g.cam.pitch = v.pitch ?? g.cam.pitch; await PK.run(20); }
  else if (v.turn) { const [x, z, y] = v.turn; put(x, z, v.floor ? W.groundAt(x, z, y) + 0.1 : y, 0); await PK.run(v.wait ?? 60); }
  else if (v.eye) {
    const [ex, ey, ez] = v.eye, y = v.up ? Math.max(G(ex, ez, v.from), W.env.tide) + ey : ey;
    const [hx, hz, hy] = v.hero ?? [ex - (v.to[0] - ex) * 0.4, ez - (v.to[2] - ez) * 0.4, ey < -60 ? ey : undefined];
    put(hx, hz, hy, Math.atan2(v.to[0] - hx, v.to[2] - hz));
    g.cam.shot = { pos: new V(ex, y, ez), look: new V(...v.to), fov: v.fov ?? (innerHeight > innerWidth ? 72 : 60) }; g.cam.shotK = 1; await PK.run(v.wait ?? 60);
  }
  const said = js ? await js(A, g, PK, V, W, P) : undefined; // (what `js` returns is printed)
  if (v.strip) __media.freeze();
  return P.pos.toArray().map((n) => +n.toFixed(1)) + (said === undefined ? '' : ' ' + JSON.stringify(said));
};
const face = async (yaw, pitch) => { const g = __dw.game; __media.thaw(); g.cam.snapBehind(yaw); if (pitch !== null) g.cam.pitch = pitch; await PK.run(16); return true; };
const cost = () => { const s = __dw.stats(); return [s.main.calls + s.shadow.calls + s.post.calls, s.main.tris + s.shadow.tris + s.post.tris]; };
const label = (f, t) => ['-gravity', 'northwest', '-fill', 'white', '-undercolor', '#000a', '-pointsize', '15', '-font', '/System/Library/Fonts/Supplemental/Arial.ttf', '-annotate', '+4+4', ` ${t} `, f];
const sheet = (pics, cols, file) => { execFileSync('magick', ['montage', ...pics, '-geometry', '+3+3', '-tile', `${cols}x`, '-background', '#222', '-quality', '86', file]); for (const f of pics) rmSync(f); };

try {
  for (const form of forms) {
    const p = await B.page(form, { query }), tall = form === 'portrait', px = tall ? 'p' : 'd';
    for (const name of names) {
      const v = all[name], file = join(out, `${name}-${px}${tag ? '-' + tag : ''}.jpg`), t0 = Date.now(); let most = [0, 0], at;
      const count = async () => { const c = await p.eval(`(${cost})()`); most = [Math.max(most[0], c[0]), Math.max(most[1], c[1])]; };
      try {
        at = await p.eval(`(${stage})(${JSON.stringify(v)}, ${ui})`);
        const cell = cellOf || (tall ? '300x650' : '640x400'), pics = [];
        if (v.turn) for (let i = 0; i < 8; i++) {
          const f = join(out, `.${name}-${px}-${i}.jpg`);
          await p.eval(`(${face})(${Math.PI - (i * Math.PI) / 4}, ${v.pitch ?? null})`); await p.shot(f, 88); await count();
          execFileSync('magick', [f, '-resize', cell, ...label(f, `${name} ${['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][i]}`)]); pics.push(f);
        } else if (v.strip) for (let i = 0; i < v.strip[2]; i++) {
          const f = join(out, `.${name}-${px}-${String(i).padStart(3, '0')}.jpg`);
          await p.shot(f, 90, 'next', i ? v.strip[1] - 1 : v.strip[0]); await count();
          execFileSync('magick', [f, ...(v.crop ? ['-gravity', 'center', '-crop', v.crop, '+repage'] : []), '-resize', cell, ...label(f, v.strip[0] + i * v.strip[1])]); pics.push(f);
        }
        if (pics.length) sheet(pics, v.cols ?? 4, file); else { await p.shot(file, 86); await count(); }
        console.log(`${form.padEnd(9)}${name.padEnd(26)}${String(most[0]).padStart(4)} draws ${(most[1] / 1000).toFixed(0).padStart(5)}k  hero ${at}  ${((Date.now() - t0) / 1000).toFixed(0)}s${p.errors.length ? '  ERRORS ' + p.errors.splice(0).slice(0, 2).join(' | ') : ''}`);
        await p.call('resume');
      } catch (e) { console.log(name, 'BROKE', String(e.stack ?? e).slice(0, 500)); }
    }
    await p.close();
  }
} finally { await B.close(); srv.kill(); }

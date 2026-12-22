#!/usr/bin/env node
// Every face beside a way, at arm's length: is there anything on it? The tool stands at eye level wherever feet can go
// round a named place, finds the walls within a few strides, looks at each square on from 2.6 m, and measures the widest
// square of the picture with nothing in it. The aim is no blank face wider than 2 m within 6 m of anywhere a player walks.
//
//   node tools/mend/shoot.mjs --snap mine && tools/slot.sh node tools/near/scan.mjs --tree snap:mine [places...]
//        [--form desktop,portrait] [--out tmp/near/scan] [--tag after] [--max 60] [--worst 20] [--hour 10] [--list file]
//
// A sheet of the blankest faces a place, blankest first (each with its number, its blank width and where it is), and
// scan.json with all of them. `--list` takes such a json: the same faces again, to set one tree against another.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { openBrowser } from '../polish/lib/chrome.mjs';
import { REPO, TMP, treeFor } from '../polish/lib/tree.mjs';

const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv.splice(i, 2)[1]; };
const ref = opt('tree', 'work'), forms = opt('form', 'desktop').split(','), out = resolve(opt('out', join(REPO, 'tmp/near/scan'))), tag = opt('tag', ''), max = +opt('max', 60), worst = +opt('worst', 20), hour = +opt('hour', 10), list = opt('list', ''), again = list ? JSON.parse(readFileSync(list, 'utf8')) : null;
mkdirSync(out, { recursive: true });
const tree = ref.startsWith('snap:') ? { dir: join(TMP, 'trees', 'snap-' + ref.slice(5)), dist: join(TMP, 'trees', 'snap-' + ref.slice(5), 'dist') } : await treeFor(ref);
const port = await new Promise((r) => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const srv = spawn(process.execPath, [join(REPO, 'tools/media/serve.mjs'), '--dir', tree.dist, '--port', String(port), '--out', join(TMP, 'frames')], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));
const B = await openBrowser('dwnear-' + process.pid, `http://127.0.0.1:${port}/`, tree.dir);

/** in the page: the faces round a place that feet can come up to */
const find = async (id, max) => {
  const D = __dw, g = D.game, W = g.world, ph = g.physics, map = g.walk, q = D.defs.places.find((p) => p.id === id);
  if (!map.done) map.bakeAll();
  const deep = q.layer === 'deep', [mx, mz] = q.mark ?? [q.x, q.z], R = Math.min(q.r, 46), out = [], seen = new Set();
  const top = (x, z) => deep ? W.terrain.lowerAt(x, z) + 6 : W.groundAt(x, z, 400) + 0.5;
  const spots = [];
  for (let dz = -R; dz <= R; dz += 2.2) for (let dx = -R; dx <= R; dx += 2.2) { const d = Math.hypot(dx, dz); if (d <= R) spots.push([q.x + dx, q.z + dz, Math.hypot(q.x + dx - mx, q.z + dz - mz)]); }
  spots.sort((a, b) => a[2] - b[2]);
  for (const [x, z] of spots) {
    const f = map.ground({ x, y: top(x, z), z });
    if (!f || Math.hypot(f.x - x, f.z - z) > 1.2 || (!deep && f.y < (id === 'wreck' ? -3.4 : -2.6)) || map.pieceOf(f).area < 60) continue;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a), h = ph.raycast(f.x, f.y + 1.5, f.z, dx, 0, dz, 5);
      if (!h || h.ny > 0.7 || h.ny < -0.5) continue;
      const nl = Math.hypot(h.nx, h.nz); if (nl < 0.3) continue;
      const nx = h.nx / nl, nz = h.nz / nl, px = h.x, py = h.y, pz = h.z;
      const key = [Math.round(px / 2.4), Math.round(py / 3), Math.round(pz / 2.4), Math.round(Math.atan2(nx, nz) / 1.05)].join();
      if (seen.has(key)) continue; seen.add(key);
      // stand back from it, square on, as far as there is room
      const b = ph.raycast(px + nx * 0.2, py, pz + nz * 0.2, nx, 0, nz, 2.7), back = Math.min(2.6, b ? b.dist - 0.1 : 2.6);
      if (back < 1.3) continue;
      out.push([px, py, pz, nx, nz, back].map((v) => +v.toFixed(2)));
    }
  }
  // (all round the place, not its middle only)
  const n = out.length, keep = n <= max ? out : Array.from({ length: max }, (_, i) => out[Math.floor((i * n) / max)]);
  return { n, keep };
};
/** in the page: look at each, measure it, and give back a sheet of the blankest */
const look = async (id, faces, worst, hour, wide) => {
  const D = __dw, g = D.game, cam = g.gfx.camera, ph = g.physics, V = g.player.pos.constructor, A = MEDIA_ADAPTER, PK_ = PK;
  __media.thaw(); PK_.calm ? PK_.calm() : A.clear(); g.combat.naturalSpawns = false; A.clear(); A.hour(hour); A.tide(id === 'wreck' ? 0.5 : 0.05); g.progress.restore();
  const q = D.defs.places.find((p) => p.id === id), first = faces[0]; if (!first) return { rows: [], url: '' };
  A.place(first[0] + first[3] * first[5], first[2] + first[4] * first[5], 0, first[1] - 1.4); await PK_.run(90); __media.freeze();
  const W = 416, H = 260, BX = 26, BY = 16, S = W / BX, small = document.createElement('canvas'); small.width = W; small.height = H; const sc = small.getContext('2d', { willReadFrequently: true });
  const gl = g.gfx.renderer.domElement, was = [cam.fov, cam.position.clone(), cam.quaternion.clone()], rows = [], pics = [];
  PK_.draw(true);
  const bodies = g.actors.group; const bv = bodies?.visible; if (bodies) bodies.visible = false;
  let i = 0;
  for (const [px, py, pz, nx, nz, back] of faces) {
    const at = new V(px + nx * back, py + 0.05, pz + nz * back);
    cam.position.copy(at); cam.up.set(0, 1, 0); cam.fov = 60; cam.lookAt(px, py, pz); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    const focus = new V(at.x, py - 1.4, at.z);
    for (let k = 0; k < 3; k++) { g.gfx.frame(k ? 0.02 : 0.4, focus); }
    // the middle of the frame, 1.6 to 1
    const cw = gl.width, ch = gl.height, hh = Math.min(ch, cw / 1.6), ww = hh * 1.6, zoom = hh / ch;
    sc.drawImage(gl, (cw - ww) / 2, (ch - hh) / 2, ww, hh, 0, 0, W, H);
    const px4 = sc.getImageData(0, 0, W, H).data, flat = new Uint8Array(BX * BY), t = Math.tan((30 * Math.PI) / 180) * zoom, dir = new V();
    for (let by = 0; by < BY; by++) for (let bx = 0; bx < BX; bx++) {
      const L = []; for (let y = 0; y < S; y += 2) for (let x = 0; x < S; x += 2) { const o = ((Math.floor(by * S) + y) * W + bx * S + x) * 4; L.push(px4[o] * 0.3 + px4[o + 1] * 0.59 + px4[o + 2] * 0.11); }
      L.sort((a, b) => a - b); const span = L[Math.floor(L.length * 0.94)] - L[Math.floor(L.length * 0.06)];
      if (span > 9) continue;
      dir.set(((bx + 0.5) / BX * 2 - 1) * t * 1.6, (1 - ((by + 0.5) / BY) * 2) * t, -1).normalize().applyQuaternion(cam.quaternion);
      const h = ph.raycast(at.x, at.y, at.z, dir.x, dir.y, dir.z, 6);
      if (h && h.ny < 0.75) flat[by * BX + bx] = 1; // (a floor is not a face)
    }
    // the widest square with nothing in it, in metres at the wall
    const sq = new Int16Array(BX * BY); let best = 0; for (let y = 0; y < BY; y++) for (let x = 0; x < BX; x++) { const o = y * BX + x; if (flat[o]) { sq[o] = x && y ? Math.min(sq[o - 1], sq[o - BX], sq[o - BX - 1]) + 1 : 1; if (sq[o] > best) best = sq[o]; } }
    const m = best * ((2 * t * back) / BY);
    rows.push({ i, m: +m.toFixed(2), share: +(flat.reduce((a, b) => a + b, 0) / flat.length).toFixed(2), face: [px, py, pz, nx, nz, back] });
    const p = document.createElement('canvas'); p.width = W; p.height = H; p.getContext('2d').drawImage(small, 0, 0); pics.push(p); i++;
  }
  cam.fov = was[0]; cam.position.copy(was[1]); cam.quaternion.copy(was[2]); cam.updateProjectionMatrix(); if (bodies) bodies.visible = bv; __media.thaw(); PK_.draw(false);
  const order = [...rows].sort((a, b) => b.m - a.m || b.share - a.share).slice(0, worst), cols = 4, sheet = document.createElement('canvas'); sheet.width = cols * (W + 4); sheet.height = Math.ceil(order.length / cols) * (H + 4);
  const c = sheet.getContext('2d'); c.fillStyle = '#222'; c.fillRect(0, 0, sheet.width, sheet.height); c.font = '15px Arial';
  order.forEach((r, k) => { const x = (k % cols) * (W + 4), y = Math.floor(k / cols) * (H + 4); c.drawImage(pics[r.i], x, y); const s = ` ${id} #${r.i}  ${r.m} m  (${r.face.slice(0, 3).map((v) => v.toFixed(0)).join(', ')}) `; c.fillStyle = '#000b'; c.fillRect(x, y, c.measureText(s).width, 20); c.fillStyle = '#fff'; c.fillText(s, x, y + 15); });
  return { rows, url: sheet.toDataURL('image/jpeg', 0.85) };
};

const file = join(out, `scan${tag ? '-' + tag : ''}.json`), all = {};
try {
  for (const form of forms) {
    const p = await B.page(form), px = form === 'portrait' ? 'p' : 'd', ids = argv.length ? argv : (await p.eval('__dw.defs.places.filter((q) => q.layer !== "sea" && !["crown", "maelstrom"].includes(q.id)).map((q) => q.id)'));
    all[px] = {};
    for (const id of ids) try {
      const t0 = Date.now(), f = again ? { n: 0, keep: again[px]?.[id]?.map((r) => r.face) ?? again.d?.[id]?.map((r) => r.face) ?? [] } : await p.eval(`(${find})(${JSON.stringify(id)}, ${max})`);
      const r = await p.eval(`(${look})(${JSON.stringify(id)}, ${JSON.stringify(f.keep)}, ${worst}, ${hour})`);
      if (r.url) writeFileSync(join(out, `${id}-${px}${tag ? '-' + tag : ''}.jpg`), Buffer.from(r.url.split(',')[1], 'base64'));
      all[px][id] = r.rows; writeFileSync(file, JSON.stringify(all));
      const over = r.rows.filter((q) => q.m > 2).length;
      console.log(`${form.padEnd(9)}${id.padEnd(13)}${String(f.n).padStart(4)} faces, ${String(r.rows.length).padStart(3)} looked at, ${String(over).padStart(3)} blank over 2 m, widest ${Math.max(0, ...r.rows.map((q) => q.m)).toFixed(1)}  ${((Date.now() - t0) / 1000).toFixed(0)}s${p.errors.length ? '  ERRORS ' + p.errors.splice(0).slice(0, 2).join(' | ') : ''}`);
    } catch (e) { console.log(id, 'BROKE', String(e.stack ?? e).slice(0, 400)); }
    await p.close();
  }
} finally { await B.close(); srv.kill(); }

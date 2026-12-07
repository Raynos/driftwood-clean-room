#!/usr/bin/env node
// The HUD layout check (docs/REMASTER-PLAN.md, phase 0 and phase 3): in three layouts
// (402x874 touch, 874x402 touch, 1440x900 desktop), at rest and in a fight, collect the
// HUD's visible boxes and fail on
//   overlap  two boxes that cross (round buttons by their circles), more than 6 px²
//   thumbs   more than 7 thumb buttons on a touch layout (the prompt counts)
//   middle   a box inside the clear middle (30-70% across, 22-75% down), the
//            interaction prompt excepted
//   small    a touch target under 44 CSS px on a touch layout
// Patterned on mossgate's hud.check() (tools/hud-check.sh) and showcase's
// tools/hud-matrix/check.js, but measured from outside: it reads #ui's DOM, so it keeps
// working while the HUD is rebuilt. A box is a top-level child of #ui, or a button
// ([data-btn], .rb, button) inside one; full-screen layers (vignette, fade, the world
// marker layer) are skipped, so world markers and damage numbers are not checked.
//
//   node tools/hud-check.mjs [--url http://localhost:5391/] [--out dir] [--json file]
//                            [--layouts p,l,d] [--states rest,fight]
// HUD_SESSION names the headless browser session (default "hudcheck"). Exit 1 on any failure.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const base = opt('url', 'http://localhost:5391/');
const out = opt('out', '');
const session = process.env.HUD_SESSION || 'hudcheck';
const LAYOUTS = {
  p: { w: 402, h: 874, q: 'touch&tier=phone', name: 'portrait 402x874 touch' },
  l: { w: 874, h: 402, q: 'touch&tier=phone', name: 'landscape 874x402 touch' },
  d: { w: 1440, h: 900, q: 'tier=desktop', name: 'desktop 1440x900' },
};
const layouts = opt('layouts', 'p,l,d').split(',');
const states = opt('states', 'rest,fight').split(',');
if (out) mkdirSync(out, { recursive: true });

const ab = (...a) => execFileSync('agent-browser', ['--session', session, ...a], { encoding: 'utf8', maxBuffer: 1 << 24 }).trim();
const run = (js) => {
  let v = execFileSync('agent-browser', ['--session', session, 'eval', '--stdin'], { input: js, encoding: 'utf8', maxBuffer: 1 << 24 }).trim();
  for (let i = 0; i < 2 && typeof v === 'string'; i++) { try { v = JSON.parse(v); } catch { break; } }
  return v;
};

// ---------------------------------------------------------------- in page
const STAGE = {
  rest: `(async () => {
    const g = __dw.game; for (const e of g.combat.enemies) if (!e.removed) g.combat.despawn(e, 1e6);
    const p = g.player, x = -66, z = 108, yaw = Math.atan2(-70 + 66, 101 - 108);
    p.teleport(x, g.world.groundAt(x, z, 400) + 0.05, z, yaw); g.cur.copy(p.pos); g.prev.copy(p.pos); g.cam.snapBehind(yaw);
    // at rest: the arrival's banners and notices have come and gone
    await new Promise((r) => setTimeout(r, 12000)); return 'rest';
  })()`,
  fight: `(async () => {
    __dw.tide(0.5); // the Stepping Sands drained (as the media kit's fight shots)
    const g = __dw.game, C = g.combat, p = g.player, x = -124, z = 78, yaw = Math.atan2(-134 + 124, 70 - 78);
    for (const e of C.enemies) if (!e.removed) C.despawn(e, 1e6);
    const gy = g.world.groundAt(x, z, 400);
    p.teleport(x, gy + 0.05, z, yaw); g.cur.copy(p.pos); g.prev.copy(p.pos); g.cam.snapBehind(yaw);
    // arrive first, so the place's discovery banner has come and gone before the fight
    await new Promise((r) => setTimeout(r, 6000));
    const dx = Math.sin(yaw), dz = Math.cos(yaw), foes = [];
    for (const [a, s] of [[3, 0.8], [4, -1.5]]) {
      const fx = x + dx * a + dz * s, fz = z + dz * a - dx * s;
      const e = C.spawn('sandCrab', fx, g.world.groundAt(fx, fz, gy + 10), fz, { level: 2, aggro: true }); foes.push(e);
    }
    g.actors.focus = foes[0];
    // the foes close in and bite; the hero is kept alive
    const keep = setInterval(() => { const sh = g.progress.sheet; if (sh && sh.hp < sh.maxHp * 0.6) sh.hp = sh.maxHp; }, 100);
    await new Promise((r) => setTimeout(r, 3000)); clearInterval(keep); return 'fight';
  })()`,
};

const CHECK = `(() => {
  const W = innerWidth, H = innerHeight, ui = document.getElementById('ui');
  const touch = ui.classList.contains('touch') || new URLSearchParams(location.search).has('touch');
  const vis = (e) => {
    for (let x = e; x && x !== document.documentElement; x = x.parentElement) {
      const cs = getComputedStyle(x);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return false;
    }
    return true;
  };
  const name = (e) => {
    const c = [...e.classList].filter((k) => !['h', 'sh', 'hide', 'on', 'big'].includes(k));
    if (e.dataset.btn) return 'btn:' + e.dataset.btn;
    if (e.classList.contains('rb')) return 'menu:' + (e.dataset.key || [...e.parentElement.children].indexOf(e));
    return c.join('.') || e.tagName.toLowerCase();
  };
  const BTN = '[data-btn], .rb, button';
  const units = [];
  const add = (e, kind) => {
    if (!vis(e)) return;
    // a lane (the notice stack, the loot feed) is as big as what is in it, not its own box
    let r = e.getBoundingClientRect();
    if (r.width >= W * 0.9 && r.height >= H * 0.9) return; // a full-screen layer (vignette, fade, world markers)
    if (kind === 'box' && e.children.length) {
      const kids = [...e.children].filter(vis).map((k) => k.getBoundingClientRect()).filter((k) => k.width > 1 && k.height > 1);
      if (kids.length) {
        const x0 = Math.min(...kids.map((k) => k.left)), y0 = Math.min(...kids.map((k) => k.top));
        r = { left: x0, top: y0, width: Math.max(...kids.map((k) => k.right)) - x0, height: Math.max(...kids.map((k) => k.bottom)) - y0 };
        r.right = r.left + r.width; r.bottom = r.top + r.height;
      }
    }
    if (r.width < 2 || r.height < 2 || r.right < 0 || r.bottom < 0 || r.left > W || r.top > H) return;
    if (r.width >= W * 0.9 && r.height >= H * 0.9) return; // a full-screen layer
    const cs = getComputedStyle(e), rad = parseFloat(cs.borderTopLeftRadius) || 0;
    const round = cs.borderTopLeftRadius.endsWith('%') ? parseFloat(cs.borderTopLeftRadius) >= 50 : rad >= Math.min(r.width, r.height) / 2 - 1;
    units.push({ name: name(e), kind, x: r.left, y: r.top, w: r.width, h: r.height, round: round && Math.abs(r.width - r.height) < 2, el: e });
  };
  for (const top of ui.children) {
    if (top.matches(BTN)) { add(top, 'button'); continue; }
    const btns = [...top.querySelectorAll(BTN)].filter((b) => !b.parentElement.closest(BTN) || b.parentElement.closest(BTN) === top);
    if (btns.length) { for (const b of btns) add(b, 'button'); continue; }
    add(top, top.dataset.ui !== undefined ? 'tap' : 'box');
  }
  const box = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const pen = (c, b) => {
    const r = c.w / 2, cx = c.x + r, cy = c.y + c.h / 2;
    if (b.round) return r + b.w / 2 - Math.hypot(cx - b.x - b.w / 2, cy - b.y - b.h / 2);
    const nx = Math.max(b.x, Math.min(cx, b.x + b.w)), ny = Math.max(b.y, Math.min(cy, b.y + b.h));
    return r - Math.hypot(cx - nx, cy - ny);
  };
  const ov = (a, b) => { const area = box(a, b); if (!area || !(a.round || b.round)) return area; return pen(a.round ? a : b, a.round ? b : a) > 1.5 ? area : 0; };
  const fails = [], R = (v) => Math.round(v);
  for (let i = 0; i < units.length; i++) for (let j = i + 1; j < units.length; j++) {
    const a = units[i], b = units[j];
    if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
    const area = ov(a, b);
    if (area > 6) fails.push({ kind: 'overlap', what: a.name + ' x ' + b.name, px: R(area) });
  }
  const mid = { x: W * 0.3, y: H * 0.22, w: W * 0.4, h: H * 0.53, round: false };
  for (const u of units) {
    if (u.name === 'prompt' || u.name === 'btn:interact') continue;
    const a = box(u, mid);
    if (a > 6) fails.push({ kind: 'middle', what: u.name, px: R(a) });
  }
  const thumbs = units.filter((u) => u.kind === 'button' && u.el.dataset.btn);
  if (touch && thumbs.length > 7) fails.push({ kind: 'thumbs', what: thumbs.length + ' thumb buttons: ' + thumbs.map((u) => u.name.slice(4)).join(' ') });
  if (touch) for (const u of units) if (u.kind !== 'box' && Math.min(u.w, u.h) < 44) fails.push({ kind: 'small', what: u.name, px: R(Math.min(u.w, u.h)) });
  return JSON.stringify({ W, H, touch, tier: document.documentElement.dataset.tier, thumbs: thumbs.length,
    boxes: units.map((u) => ({ name: u.name, kind: u.kind, at: [R(u.x), R(u.y), R(u.w), R(u.h)] })), fails });
})()`;

// ---------------------------------------------------------------- drive
const results = [];
let failed = 0;
for (const l of layouts) {
  const L = LAYOUTS[l];
  ab('set', 'viewport', String(L.w), String(L.h), '1');
  ab('open', `${base}${base.includes('?') ? '&' : '?'}nt&new&${L.q}`);
  ab('set', 'viewport', String(L.w), String(L.h), '1');
  ab('wait', '--fn', 'window.__dw && __dw.stats().calls > 0');
  for (const s of states) {
    run(STAGE[s]);
    const r = run(CHECK);
    if (typeof r !== 'object' || !r) { console.log(`${l} ${s}: check failed: ${r}`); failed = 1; continue; }
    if (out) ab('screenshot', `${out}/${s}-${l}.jpg`);
    results.push({ layout: l, state: s, ...r });
    const f = r.fails.map((x) => `${x.kind} ${x.what}${x.px !== undefined ? ` (${x.px})` : ''}`);
    console.log(`${L.name}, ${s}: ${r.fails.length ? 'FAIL' : 'ok'}, ${r.boxes.length} boxes, ${r.thumbs} thumb buttons${f.length ? '\n  ' + f.join('\n  ') : ''}`);
    if (r.fails.length) failed = 1;
  }
}
ab('close');
if (opt('json')) writeFileSync(opt('json'), JSON.stringify(results, null, 1) + '\n');
process.exit(failed);

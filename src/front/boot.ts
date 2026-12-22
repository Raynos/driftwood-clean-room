// The loading screen's script half. The screen itself is inline in index.html (#boot), so the
// key art, the logo and a lore line are on the first paint before any module loads. This
// module is in the page's small first chunk (src/front/entry.ts; it imports nothing heavy), so
// the stone-skipping toy and the rotating lines run while the game's code still downloads.
// main.ts imports the same module and moves the bar through the real stages of the build.

import { firstLine, holdFor, LAST_LINE_AT, LOAD_STAGES, LoadProgress, nextIndex, type LoadStage } from './front-logic';
import { LORE } from './lore';
import { BAY, Stones } from './stones';

const BEST_KEY = 'driftwood-skip-best';
const root = document.getElementById('boot');
const prog = new LoadProgress(0);
const TAP = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch') ? 'Tap' : 'Click';
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 12.5l5 5L19.5 7"/></svg>';
let alive = !!root;

const q = <T extends HTMLElement = HTMLElement>(s: string): T | null => (root ? (root.querySelector(s) as T | null) : null);

// ---------------------------------------------------------------- stages

const list = q('.b-stages');
if (list) list.innerHTML = LOAD_STAGES.map((s) => `<div class="b-st"><i></i><span>${s.label}</span></div>`).join('');
const rows = list ? [...list.children] as HTMLElement[] : [];
const pct = q('.b-pct'), now = q('.b-now'), bar = q('.b-bar i');
let lastIdx = -1, lastPct = -1;

function paintStages(): void {
  const idx = prog.index;
  if (idx !== lastIdx) {
    lastIdx = idx;
    rows.forEach((r, i) => {
      const st = prog.status(i);
      r.className = 'b-st' + (st === 2 ? ' done' : st === 1 ? ' busy' : '');
      const ic = r.firstElementChild as HTMLElement;
      if (st === 2 && !ic.innerHTML) ic.innerHTML = CHECK;
    });
    if (now) now.textContent = prog.label;
  }
  const f = prog.fraction(performance.now());
  if (bar) bar.style.transform = `scaleX(${f.toFixed(4)})`;
  const p = Math.round(f * 100);
  if (pct && p !== lastPct) { lastPct = p; pct.textContent = p + '%'; }
}

// ---------------------------------------------------------------- lore and tips: rotate, tap to advance

const lore = q('.b-lore'), loreK = lore?.querySelector('small'), loreP = lore?.querySelector('p'), dots = q('.b-dots');
let li = firstLine(LORE, Math.random()), loreT = 0;
if (dots) dots.innerHTML = LORE.map(() => '<i></i>').join('');
function showLore(): void {
  if (!lore || !loreK || !loreP) return;
  const [k, t] = LORE[li];
  loreK.textContent = k === 'Tip' ? `Tip · ${TAP} for another` : `Lore · ${TAP} for another`;
  loreK.className = k === 'Tip' ? 'tip' : '';
  loreP.textContent = t;
  lore.classList.remove('in'); void lore.offsetWidth; lore.classList.add('in');
  if (dots) [...dots.children].forEach((d, i) => d.classList.toggle('on', i === li));
}
lore?.addEventListener('pointerup', () => { li = nextIndex(li, LORE.length); loreT = 0; showLore(); });
showLore();

// ---------------------------------------------------------------- the toy: skip a stone across the shallows

let best = 0;
try { best = +(localStorage.getItem(BEST_KEY) ?? 0) || 0; } catch { /* private mode */ }
const stones = new Stones(best);
const cv = q<HTMLCanvasElement>('.b-toy canvas'), score = q('.b-score'), call = q('.b-call');
const ctx = cv?.getContext('2d') ?? null;
let cw = 0, ch = 0, dpr = 1, savedBest = best, lastCall: string | null = '', callT = 0, lastSkips = -1, scoreSig = '';
q('.b-toy')?.addEventListener('pointerdown', (e) => { e.preventDefault(); stones.tap(); });

function fit(): void {
  if (!cv) return;
  const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
  if (r.width === cw && r.height === ch && d === dpr) return;
  cw = r.width; ch = r.height; dpr = d;
  cv.width = Math.round(cw * d); cv.height = Math.round(ch * d);
}

const CALLS: Record<string, [string, string]> = {
  perfect: ['Perfect skip!', 'gold'], good: ['Skip!', ''], early: ['Too early: plop', 'miss'], late: ['Plop', 'miss'], shore: ['Onto the far sand! +3', 'gold'],
};

function paintScore(): void {
  if (!score) return;
  const s = stones;
  const sig = `${s.phase === 'idle'}:${s.skips}:${s.best}`;
  if (sig === scoreSig) return;
  scoreSig = sig;
  lastSkips = s.skips;
  if (s.best > savedBest) { savedBest = s.best; try { localStorage.setItem(BEST_KEY, String(savedBest)); } catch { /* ignore */ } }
  score.innerHTML = s.phase === 'idle'
    ? `<b>Skip a stone</b><small>${TAP} to throw, then again as it lands${savedBest ? ` · Best ${savedBest}` : ''}</small>`
    : `<b>${s.skips} skip${s.skips === 1 ? '' : 's'}</b><small>${savedBest ? `Best ${savedBest}` : `${TAP} just as it lands`}</small>`;
}

function drawToy(t: number): void {
  if (!ctx || !cw) return;
  const c = ctx, w = cw, h = ch, s = stones;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  const wy = Math.round(h * 0.66), pad = 18, sx = (w - pad * 2) / BAY, sy = Math.max(10, (wy - 30) / 2.3);
  const X = (x: number) => pad + x * sx, Y = (y: number) => wy - y * sy;
  // the water: lit shallows over sand, deeper towards the camera
  const g = c.createLinearGradient(0, wy, 0, h);
  g.addColorStop(0, 'rgba(120, 236, 228, 0.92)'); g.addColorStop(0.35, 'rgba(46, 190, 200, 0.9)'); g.addColorStop(1, 'rgba(14, 92, 150, 0.95)');
  c.fillStyle = g; c.fillRect(0, wy, w, h - wy);
  // the far sand on the right: the goal
  c.fillStyle = '#f3dca0';
  c.beginPath(); c.moveTo(X(BAY - 1.6), wy + 1); c.quadraticCurveTo(X(BAY - 0.2), wy - 10, w + 2, wy - 12); c.lineTo(w + 2, wy + 1); c.closePath(); c.fill();
  // a palm on it
  { const px = w - 14, py = wy - 10; c.strokeStyle = '#6b4a2a'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px - 2, py - 14, px - 6, py - 24); c.stroke();
    c.fillStyle = '#2f9a68'; for (const a of [-2.6, -1.9, -1.2, -0.5, 0.2]) { c.beginPath(); c.ellipse(px - 6 + Math.cos(a) * 7, py - 24 + Math.sin(a) * 3 + 2, 8, 2.4, a, 0, Math.PI * 2); c.fill(); } }
  // the near sand on the left, where you stand
  c.fillStyle = '#e9cd8a';
  c.beginPath(); c.moveTo(-2, wy - 8); c.quadraticCurveTo(X(0.9), wy - 7, X(2.2), wy + 1); c.lineTo(-2, wy + 1); c.closePath(); c.fill();
  // glints and the surface line
  c.strokeStyle = 'rgba(255, 255, 255, 0.85)'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(X(2.2), wy + 0.5); c.lineTo(X(BAY - 1.6), wy + 0.5); c.stroke();
  c.strokeStyle = 'rgba(255, 255, 255, 0.35)'; c.lineWidth = 1.2;
  for (let i = 0; i < 14; i++) {
    const gx = ((i * 73.1 + t * 0.012 * (1 + (i % 3))) % (w + 40)) - 20, gy = wy + 6 + ((i * 37) % Math.max(8, h - wy - 10));
    c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx + 8 + (i % 4) * 4, gy); c.stroke();
  }
  // rings where the stone touched
  for (const r of s.rings) {
    const k = r.t / 1.6, rad = (r.big ? 26 : 18) * (0.2 + k);
    c.strokeStyle = `rgba(255, 255, 255, ${(1 - k) * (r.big ? 0.95 : 0.75)})`; c.lineWidth = r.big ? 2.2 : 1.6;
    c.beginPath(); c.ellipse(X(r.x), wy + 1, rad, rad * 0.22, 0, 0, Math.PI * 2); c.stroke();
  }
  // the timing cue: a ring on the water where the stone will land, closing as it falls
  if (s.phase === 'fly' && s.vy < 0) {
    const tl = (s.vy + Math.sqrt(s.vy * s.vy + 2 * 26 * Math.max(0, s.y))) / 26;
    if (tl < 0.45) {
      const lx = X(s.x + s.vx * tl), k = tl / 0.45;
      c.strokeStyle = `rgba(255, 214, 106, ${0.95 - k * 0.6})`; c.lineWidth = 2;
      c.beginPath(); c.ellipse(lx, wy + 1, 5 + k * 22, (5 + k * 22) * 0.26, 0, 0, Math.PI * 2); c.stroke();
    }
  }
  // the stone, its shadow on the water
  if (s.phase === 'fly' || s.phase === 'dip') {
    const x = X(s.x), y = Y(Math.max(-0.1, s.y));
    c.fillStyle = `rgba(10, 40, 70, ${0.35 - Math.min(0.25, s.y * 0.1)})`;
    c.beginPath(); c.ellipse(x, wy + 2, 7, 1.8, 0, 0, Math.PI * 2); c.fill();
    const sq = 0.45 + 0.25 * Math.abs(Math.sin(s.spin));
    c.fillStyle = '#4d5866'; c.strokeStyle = '#1b2230'; c.lineWidth = 1.6;
    c.beginPath(); c.ellipse(x, y - 3, 7.5, 7.5 * sq, Math.sin(s.spin * 0.5) * 0.2, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255, 255, 255, 0.55)';
    c.beginPath(); c.ellipse(x - 2, y - 3 - 7.5 * sq * 0.35, 3, 1.1, 0, 0, Math.PI * 2); c.fill();
  }
  // a plop
  if (s.splash && s.splash.t < 0.9) {
    const k = s.splash.t, x = X(s.splash.x);
    c.fillStyle = `rgba(255, 255, 255, ${0.9 - k})`;
    for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.32, v = 70 + (i % 3) * 18; c.beginPath(); c.arc(x + Math.cos(a) * v * k * 0.6, wy - (Math.sin(-a) * v * k - 160 * k * k), 2.2, 0, Math.PI * 2); c.fill(); }
    c.strokeStyle = `rgba(255, 255, 255, ${0.8 - k * 0.8})`; c.lineWidth = 1.6;
    c.beginPath(); c.ellipse(x, wy + 1, 6 + k * 26, (6 + k * 26) * 0.22, 0, 0, Math.PI * 2); c.stroke();
  }
}

function paintCall(dt: number): void {
  if (!call) return;
  if (stones.call !== lastCall || (stones.call && stones.skips !== lastSkips)) {
    lastCall = stones.call;
    const cc = stones.call ? CALLS[stones.call] : null;
    call.textContent = cc ? cc[0] : '';
    call.className = 'b-call' + (cc ? ' on ' + cc[1] : '');
    void call.offsetWidth; callT = 0;
  }
  callT += dt;
  if (callT > 1.1 && call.classList.contains('on')) call.classList.remove('on');
}

// ---------------------------------------------------------------- the loop

let last = performance.now();
function frame(t: number): void {
  if (!alive) return;
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  loreT += dt;
  if (loreT > 8 && prog.fraction(t) < LAST_LINE_AT) { loreT = 0; li = nextIndex(li, LORE.length); showLore(); }
  fit();
  stones.step(dt);
  paintCall(dt);
  paintScore();
  drawToy(t);
  paintStages();
  requestAnimationFrame(frame);
}
if (root) {
  root.classList.add('live');
  paintScore();
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- the API main.ts drives

/** The browser has painted what was just written, then the next task starts. */
function yieldPaint(): Promise<void> {
  return new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
}

/** A stage of the build begins: say it, and let the page paint (and the toy move) before the work behind it. */
export async function bootStage(id: LoadStage): Promise<void> {
  prog.start(id, performance.now());
  if (!alive) return;
  paintStages();
  await yieldPaint();
}

/**
 * Everything is built and drawn. Fill the bar, then lift the screen: the cards fade first, then
 * the still dissolves into the live title under it; the logo stays where it is (the title
 * draws the same logo in the same place). `instant` skips the fade (?nt, ?bake).
 */
export function bootDone(instant = false): Promise<void> {
  prog.finish(); tried(0);
  if (!root || !alive) return Promise.resolve();
  paintStages();
  const end = () => { alive = false; root.remove(); };
  if (instant) { end(); return Promise.resolve(); }
  return new Promise((res) => {
    let going = false;
    const go = () => {
      if (going) return;
      going = true;
      root.classList.add('out');
      setTimeout(() => { end(); res(); }, 900);
    };
    // a warm load is over before its line is read: wait for the reader, unless they tap
    setTimeout(go, Math.max(260, holdFor(LORE[li][1], loreT) * 1000));
    root.addEventListener('pointerdown', () => setTimeout(go, 0), { once: true });
  });
}

/** how often in a row this tab's start has failed (a browser keeps a script that did not come as failed until the page is loaded anew) */
const TRIES = 'dw-boot-tries';
const tried = (n?: number): number => { try { if (n === undefined) return Number(sessionStorage.getItem(TRIES)) || 0; sessionStorage.setItem(TRIES, String(n)); return n; } catch { return Infinity; } };

/** The start failed, as a rule because a line dropped: the page begins again by itself, twice; after that at a tap. */
export function bootFailed(err: unknown): void {
  const n = tried();
  root?.classList.add('failed');
  if (n < 2) {
    tried(n + 1);
    if (now) now.textContent = 'The line went slack. Casting off again\u2026';
    setTimeout(() => location.reload(), 1500 * (n + 1));
    return;
  }
  tried(0);
  if (now) now.textContent = 'The tide would not turn. Tap to try again. (' + (err instanceof Error ? err.message : String(err)).slice(0, 120) + ')';
  addEventListener('pointerdown', () => location.reload(), { once: true });
  addEventListener('keydown', () => location.reload(), { once: true });
}

/** the screen is up (for main.ts: skip the fade when nothing is showing) */
export function bootShowing(): boolean { return alive; }

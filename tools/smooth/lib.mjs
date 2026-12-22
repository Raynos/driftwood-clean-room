// What every measure of the smooth lane shares: the tree built and served, one silent headless browser, and pages with
// the ledger (early.js) in them from before the game's first line. Numbers here do not depend on how busy the Mac is.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { openBrowser } from '../polish/lib/chrome.mjs';
import { REPO, TMP, treeFor } from '../polish/lib/tree.mjs';

export { REPO };
export const args = process.argv.slice(2);
export const has = (n) => args.includes('--' + n);
export const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
/** an iPhone 17 Pro held upright and on its side, at the density the phone tier draws */
export const PHONE = { w: 402, h: 874, dpr: 2, touch: true, tier: 'phone', name: 'iPhone 17 Pro, upright' };
export const SIDE = { ...PHONE, w: 874, h: 402, name: 'iPhone 17 Pro, on its side' };
export const DESK = { w: 1440, h: 900, dpr: 1, touch: false, tier: 'desktop', name: 'laptop' };
const EARLY = readFileSync(join(REPO, 'tools/smooth/early.js'), 'utf8'), PAGE = readFileSync(join(REPO, 'tools/smooth/page.js'), 'utf8');

/** queue for one of the shared slots, once */
export function slot() {
  if (process.env.DRIFTWOOD_SLOT) return;
  const r = spawnSync(join(REPO, 'tools/slot.sh'), [process.execPath, ...process.argv.slice(1)], { stdio: 'inherit' });
  process.exit(r.status ?? 130);
}

export const mb = (b) => (b / 1048576).toFixed(b < 1e7 ? 1 : 0);
export const k = (n) => (n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : Math.round(n / 1000) + 'k');
export const row = (cells, w) => '| ' + cells.map((c, i) => (i ? String(c).padStart(w[i]) : String(c).padEnd(w[i]))).join(' | ') + ' |';
export const rule = (w) => '|' + w.map((n, i) => '-'.repeat(n + 1) + (i ? ':' : '-')).join('|') + '|';

/** serve the tree and open the browser; `fn` gets page(form, opts) and the base address, and all is closed after it */
export async function withGame(fn, { ref = opt('ref', 'work'), gzip = false } = {}) {
  slot();
  const t0 = Date.now(), tree = opt('dist') ? { dir: REPO, dist: opt('dist'), label: 'dist' } : await treeFor(ref);
  const port = await new Promise((r) => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
  const server = spawn(process.execPath, [join(REPO, 'tools/media/serve.mjs'), '--dir', tree.dist, '--port', String(port), ...(gzip ? ['--gzip'] : []), '--out', join(TMP, 'frames')], { stdio: 'ignore' });
  const base = `http://127.0.0.1:${port}/`;
  for (let i = 0; i < 50; i++) { try { await fetch(base); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  let browser = null;
  const stop = async () => { await browser?.close(); server.kill(); };
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await stop(); process.exit(130); });
  try {
    browser = await openBrowser(`dwsmooth-${process.pid}`, base, tree.dir);
    const page = async (form, o = {}) => {
      const p = await browser.page(form, { render: true, ...o, early: `${EARLY}\n;${o.early ?? ''}` });
      if (o.kit !== false) await p.eval(`${PAGE};1`);
      return p;
    };
    const say = (...a) => console.error(((Date.now() - t0) / 1000).toFixed(0).padStart(5) + ' s', ...a);
    say(`built ${tree.label}`);
    return await fn({ page, base, tree, say, browser });
  } finally { await stop(); }
}

export function out(name, data) {
  const dir = opt('out', join(REPO, 'tmp/smooth')); mkdirSync(dir, { recursive: true });
  const f = join(dir, name); writeFileSync(f, typeof data === 'string' ? data : JSON.stringify(data, null, 1) + '\n'); return f;
}

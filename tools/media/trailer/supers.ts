/**
 * The trailers' text supers, drawn in the game's own type (Nunito, the HUD's
 * "Driftwood UI", public/fonts) on a transparent canvas, one PNG per super and
 * aspect. Loaded by audio.html beside the soundtrack; trailer/render.mjs calls
 * `renderSupers('main', postBase)` and the page posts
 * super-<edit>-<k>-<l|p>.png to serve.mjs, which cut.mjs lays over the cut.
 *
 * A super in cuts.json: { at, beats, text, kicker, pos, size }. `text` is the
 * big line (`\n` breaks it), `kicker` a small gold line above it, `pos` is
 * 'center' (default), 'low' or 'top', `size` scales the big line (1 default).
 * Over footage a soft dark wash sits behind the words; `bare: true` drops it
 * (for supers over black).
 */

interface Super { at: number; beats: number; text?: string; kicker?: string; pos?: 'center' | 'low' | 'top'; size?: number; bare?: boolean }

const CREAM = '#fff6dc', GOLD = '#ffd86a', INK = 'rgba(8, 12, 40, 0.9)';
let fontReady: Promise<void> | null = null;

/** the HUD's font, from the game's own public folder */
function loadFont(): Promise<void> {
  if (!fontReady) {
    const f = new FontFace('Driftwood UI', 'url(/fonts/nunito.woff2)', { weight: '200 1000' });
    fontReady = f.load().then((ff) => { document.fonts.add(ff); });
  }
  return fontReady;
}

/** one super on a w x h transparent canvas */
function draw(sp: Super, w: number, h: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const cx = cv.getContext('2d');
  if (!cx) throw new Error('no 2d context');
  const portrait = h > w;
  const unit = (portrait ? w * 0.78 : h) / 1080;
  const lines = (sp.text ?? '').toUpperCase().split('\n').filter(Boolean);
  let big = 128 * unit * (sp.size ?? 1);
  const kick = 44 * unit;
  const maxW = w * 0.86;
  const font = (px: number, wt: number): string => `${wt} ${px}px "Driftwood UI", system-ui, sans-serif`;
  // shrink the big line until every line fits
  cx.font = font(big, 900); cx.letterSpacing = `${big * 0.04}px`;
  for (let i = 0; i < 30 && Math.max(0, ...lines.map((l) => cx.measureText(l).width)) > maxW; i++) {
    big *= 0.94; cx.font = font(big, 900); cx.letterSpacing = `${big * 0.04}px`;
  }
  const lineH = big * 1.04, gap = sp.kicker ? kick * 0.9 : 0;
  const blockH = (sp.kicker ? kick : 0) + gap + lines.length * lineH;
  const midY = sp.pos === 'low' ? h * (portrait ? 0.74 : 0.76) : sp.pos === 'top' ? h * (portrait ? 0.2 : 0.22) : h * 0.5;
  let y = midY - blockH / 2;
  // a soft wash behind the words, so they read over any frame
  if (!sp.bare) {
    cx.letterSpacing = `${big * 0.04}px`; cx.font = font(big, 900);
    const tw = Math.max(kick * 8, ...lines.map((l) => cx.measureText(l).width));
    const rx = tw * 0.75 + big, ry = blockH * 0.9 + big * 0.6;
    cx.save();
    cx.translate(w / 2, midY); cx.scale(1, ry / rx);
    const g = cx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, 'rgba(10, 16, 48, 0.55)'); g.addColorStop(0.55, 'rgba(10, 16, 48, 0.32)'); g.addColorStop(1, 'rgba(10, 16, 48, 0)');
    cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, rx, 0, Math.PI * 2); cx.fill();
    cx.restore();
  }
  cx.textAlign = 'center'; cx.textBaseline = 'top';
  const text = (s: string, py: number, px: number, wt: number, col: string, spacing: number): void => {
    cx.font = font(px, wt); cx.letterSpacing = `${spacing}px`;
    cx.shadowColor = INK; cx.shadowBlur = px * 0.18; cx.shadowOffsetY = px * 0.03;
    cx.fillStyle = col; cx.fillText(s, w / 2, py);
    cx.shadowBlur = px * 0.5; cx.shadowOffsetY = 0; cx.shadowColor = 'rgba(8, 12, 40, 0.55)';
    cx.fillText(s, w / 2, py);
  };
  if (sp.kicker) { text(sp.kicker.toUpperCase(), y, kick, 900, GOLD, kick * 0.32); y += kick + gap; }
  for (const l of lines) { text(l, y, big, 900, CREAM, big * 0.04); y += lineH; }
  return cv;
}

async function renderSupers(id: string, postBase: string): Promise<string> {
  await loadFont();
  const cuts = await (await fetch('./cuts.json')).json();
  const sps: Super[] = cuts.edits[id]?.supers ?? [];
  for (let k = 0; k < sps.length; k++) {
    for (const [asp, w, h] of [['l', 1920, 1080], ['p', 1080, 1920]] as const) {
      const cv = draw(sps[k], w, h);
      const blob = await new Promise<Blob | null>((r) => cv.toBlob(r, 'image/png'));
      if (!blob) throw new Error('toBlob failed');
      // raw bytes: a typed body (image/png) would need a CORS preflight serve.mjs does not answer
      await fetch(postBase + `super-${id}-${k}-${asp}.png`, { method: 'POST', body: await blob.arrayBuffer() });
    }
  }
  return JSON.stringify({ supers: sps.length });
}

(window as unknown as { renderSupers: typeof renderSupers }).renderSupers = renderSupers;

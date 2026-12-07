#!/usr/bin/env node
// A board: one static page of frames in rows to compare, before | now | target, each with a
// caption. Built from mossgate's tools/look/board.mjs. The out-dir is the whole artifact
// (index.html and images/), ready to publish as it is.
//
//   node tools/look/board.mjs <spec.json> <out-dir>
//
// The spec (paths from the repo root or absolute):
//   { "title": "...", "lede": "...",
//     "rows": [ { "heading": "Castaway Camp", "note": "...",
//                 "cells": [ { "label": "before", "src": "docs/media/golden/castaway-camp-d.jpg", "caption": "..." },
//                            { "label": "now", "src": "...", "caption": "..." },
//                            { "label": "target", "src": "docs/look/targets/castaway-camp-d.jpg", "caption": "..." } ] } ] }
// A cell with no src (or a src that is not there yet) is drawn as an empty slot with its caption (a frame not shot yet).
// Images are copied to images/<row>-<label>.<ext>; JPEGs and PNGs as they are.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const [specPath, outDir] = process.argv.slice(2);
if (!specPath || !outDir) { console.error('usage: board.mjs <spec.json> <out-dir>'); process.exit(1); }
const spec = JSON.parse(readFileSync(specPath, 'utf8'));
mkdirSync(join(outDir, 'images'), { recursive: true });

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';
const files = ['index.html'];
const cols = Math.max(1, ...spec.rows.map((r) => r.cells.length));

const cell = (row, ri, c) => {
  const label = c.label ?? '';
  if (c.src && !existsSync(resolve(c.src))) { console.error(`missing ${c.src}: drawn as an empty slot`); c = { ...c, src: null, caption: `${c.caption ?? ''} (missing)`.trim() }; }
  if (!c.src) return `<figure class="empty"><div class="slot">${esc(label)}</div><figcaption>${label ? `<b>${esc(label)}</b>` : ''}${c.caption ? `<span>${esc(c.caption)}</span>` : ''}</figcaption></figure>`;
  const name = `images/${String(ri + 1).padStart(2, '0')}-${slug(row.heading)}-${slug(label)}${extname(c.src).toLowerCase()}`;
  copyFileSync(resolve(c.src), join(outDir, name));
  files.push(name);
  return `<figure><button type="button" class="shot" aria-label="Enlarge: ${esc(row.heading)}, ${esc(label)}"><img src="${name}" alt="${esc(row.heading)}, ${esc(label)}" loading="lazy"></button>` +
    `<figcaption>${label ? `<b>${esc(label)}</b>` : ''}${c.caption ? `<span>${esc(c.caption)}</span>` : ''}</figcaption></figure>`;
};
const rowHtml = (r, i) => `<section id="${slug(r.heading)}"><h2>${esc(r.heading)}</h2>${r.note ? `<p class="note">${esc(r.note)}</p>` : ''}` +
  `<div class="row">${r.cells.map((c) => cell(r, i, c)).join('')}</div></section>`;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(spec.title)}</title>
<style>
/* A light table for frames: a dark neutral ground so the pictures set the colour. */
:root {
  color-scheme: dark;
  --ground: #121518; --panel: #1b1f24; --rule: #2f353d;
  --ink: #eef0ec; --dim: #9ba3a8; --sea: #3fd0c9;
  --display: ui-rounded, 'SF Pro Rounded', system-ui, sans-serif; --body: system-ui, -apple-system, 'Segoe UI', sans-serif;
}
* { box-sizing: border-box; }
html, body { margin: 0; background: var(--ground); color: var(--ink); font: 400 16px/1.5 var(--body); }
main { max-width: 1800px; margin: 0 auto; padding: 28px 20px 64px; display: flex; flex-direction: column; gap: 40px; }
header h1 { font: 800 clamp(26px, 4vw, 42px)/1.1 var(--display); margin: 0 0 10px; text-wrap: balance; }
header p { max-width: 72ch; margin: 0; color: var(--dim); }
nav { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 14px; }
nav a { color: var(--dim); text-decoration: none; border-bottom: 1px solid var(--rule); }
nav a:hover { color: var(--ink); }
h2 { font: 800 22px/1.2 var(--display); margin: 0 0 6px; }
h2::before { content: ''; display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: var(--sea); margin-right: 10px; vertical-align: middle; }
.note { max-width: 80ch; margin: 0 0 12px; color: var(--dim); }
.row { display: grid; grid-template-columns: repeat(${cols}, minmax(0, 1fr)); gap: 12px; align-items: start; }
figure { margin: 0; background: var(--panel); border: 1px solid var(--rule); border-radius: 6px; overflow: hidden; }
.shot { display: block; width: 100%; padding: 0; border: 0; background: none; cursor: zoom-in; }
.shot:focus-visible { outline: 2px solid var(--sea); outline-offset: -2px; }
img { display: block; width: 100%; height: auto; }
.slot { aspect-ratio: 16 / 10; display: grid; place-items: center; color: var(--dim); background: repeating-linear-gradient(45deg, #181b20 0 10px, #1d2127 10px 20px); }
figcaption { padding: 8px 12px 10px; display: flex; flex-direction: column; gap: 2px; font-size: 14px; }
figcaption b { font: 800 13px/1.2 var(--display); text-transform: uppercase; letter-spacing: 0.06em; color: var(--sea); }
figcaption span { color: var(--dim); }
dialog { border: 0; padding: 0; background: transparent; max-width: 100vw; max-height: 100vh; }
dialog::backdrop { background: rgba(6, 8, 10, 0.94); }
dialog img { max-width: 98vw; max-height: 96vh; width: auto; cursor: zoom-out; }
@media (max-width: 900px) { .row { grid-template-columns: 1fr; } }
</style>
</head>
<body>
<main>
<header><h1>${esc(spec.title)}</h1>${spec.lede ? `<p>${esc(spec.lede)}</p>` : ''}</header>
<nav>${spec.rows.map((r) => `<a href="#${slug(r.heading)}">${esc(r.heading)}</a>`).join('')}</nav>
${spec.rows.map(rowHtml).join('\n')}
</main>
<dialog id="big"><img alt=""></dialog>
<script>
const big = document.getElementById('big'), bigImg = big.querySelector('img');
document.addEventListener('click', (e) => {
  const shot = e.target.closest('.shot');
  if (shot) { const im = shot.querySelector('img'); bigImg.src = im.src; bigImg.alt = im.alt; big.showModal(); return; }
  if (big.open) big.close();
});
</script>
</body>
</html>
`;
writeFileSync(join(outDir, 'index.html'), html);
console.log(JSON.stringify({ outDir: resolve(outDir), files: files.length }));

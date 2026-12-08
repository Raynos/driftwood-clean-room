// Costume paint: one small atlas per look, four tiles painted on a canvas and laid on the
// body by `aTex` (sculpt.ts) in the character material. A print that repeats over cloth
// (hibiscus, dots, stripes, stars, leaves), an embroidered band that runs round a hem or a
// cuff, a straw weave, and an emblem that lies once on the chest. The cloth's own colour is
// the vertex colour underneath; the paint is what a flat colour cannot say.

import * as THREE from 'three';
import { bleed } from './face';

export type PrintName = 'hibiscus' | 'dots' | 'stripes' | 'stars' | 'leaves';
export type BandName = 'blossom' | 'zigzag' | 'waves' | 'stars';
export type EmblemName = 'filigree' | 'star' | 'anchor';

export interface CostumeSpec {
  print: PrintName | null; printA: number; printB: number;
  band: BandName; bandBg: number; bandA: number; bandB: number;
  weaveA: number; weaveB: number;
  emblem: EmblemName | null; emblemCol: number;
}

/** the tiles, as `aTex.z` names them */
export const TILE = { print: 0, band: 1, weave: 2, emblem: 3 } as const;

type Ctx = CanvasRenderingContext2D;
const css = (hex: number, a = 1): string => `rgba(${(hex >> 16) & 255},${(hex >> 8) & 255},${hex & 255},${a})`;
const mixh = (a: number, b: number, t: number): number => {
  const m = (s: number): number => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (m(16) << 16) | (m(8) << 8) | m(0);
};
const TAU = Math.PI * 2;

function flower(c: Ctx, x: number, y: number, r: number, petal: number, heart: number, turn = 0): void {
  for (let i = 0; i < 5; i++) {
    const a = turn + (i / 5) * TAU;
    c.save(); c.translate(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55); c.rotate(a);
    c.fillStyle = css(petal); c.beginPath(); c.ellipse(0, 0, r * 0.52, r * 0.36, 0, 0, TAU); c.fill();
    c.strokeStyle = css(mixh(petal, heart, 0.45), 0.8); c.lineWidth = r * 0.07; c.beginPath(); c.moveTo(-r * 0.3, 0); c.lineTo(r * 0.3, 0); c.stroke();
    c.restore();
  }
  c.fillStyle = css(heart); c.beginPath(); c.arc(x, y, r * 0.24, 0, TAU); c.fill();
  c.fillStyle = css(mixh(heart, 0xffffff, 0.6)); c.beginPath(); c.arc(x + r * 0.06, y + r * 0.07, r * 0.09, 0, TAU); c.fill();
}
function leaf(c: Ctx, x: number, y: number, r: number, a: number, col: number): void {
  c.save(); c.translate(x, y); c.rotate(a);
  c.fillStyle = css(col); c.beginPath(); c.moveTo(-r, 0); c.quadraticCurveTo(0, r * 0.7, r, 0); c.quadraticCurveTo(0, -r * 0.7, -r, 0); c.fill();
  c.strokeStyle = css(mixh(col, 0x000000, 0.3), 0.7); c.lineWidth = r * 0.1; c.beginPath(); c.moveTo(-r * 0.8, 0); c.lineTo(r * 0.8, 0); c.stroke();
  c.restore();
}
function star(c: Ctx, x: number, y: number, r: number, col: number, points = 5, inner = 0.45): void {
  c.fillStyle = css(col); c.beginPath();
  for (let i = 0; i < points * 2; i++) { const a = Math.PI / 2 + (i / (points * 2)) * TAU, k = i % 2 ? r * inner : r; if (i) c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); else c.moveTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
  c.closePath(); c.fill();
}

function print(c: Ctx, s: CostumeSpec): void {
  const A = s.printA, B = s.printB;
  if (s.print === 'hibiscus') {
    leaf(c, 0.47, 0.2, 0.1, 0.5, mixh(B, 0x3a8a3a, 0.75)); leaf(c, 0.6, 0.86, 0.09, 2.4, mixh(B, 0x3a8a3a, 0.75));
    flower(c, 0.27, 0.32, 0.2, A, B, 0.3); flower(c, 0.74, 0.72, 0.17, mixh(A, 0xffffff, 0.35), B, 1.1);
    c.fillStyle = css(A, 0.9); for (const [x, y] of [[0.78, 0.2], [0.14, 0.78], [0.5, 0.52]]) { c.beginPath(); c.arc(x, y, 0.025, 0, TAU); c.fill(); }
  } else if (s.print === 'dots') {
    c.fillStyle = css(A); for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]]) { c.beginPath(); c.arc(x, y, 0.1, 0, TAU); c.fill(); }
    c.fillStyle = css(B); for (const [x, y] of [[0.75, 0.25], [0.25, 0.75]]) { c.beginPath(); c.arc(x, y, 0.045, 0, TAU); c.fill(); }
  } else if (s.print === 'stripes') {
    c.fillStyle = css(A, 0.92); c.fillRect(0, 0.08, 1, 0.3); c.fillStyle = css(B, 0.9); c.fillRect(0, 0.62, 1, 0.1);
  } else if (s.print === 'stars') {
    star(c, 0.27, 0.3, 0.15, A, 4, 0.36); star(c, 0.75, 0.74, 0.11, mixh(A, 0xffffff, 0.4), 4, 0.36);
    c.fillStyle = css(B, 0.9); for (const [x, y] of [[0.72, 0.24], [0.2, 0.76]]) { c.beginPath(); c.arc(x, y, 0.03, 0, TAU); c.fill(); }
  } else if (s.print === 'leaves') {
    leaf(c, 0.28, 0.3, 0.19, 0.7, A); leaf(c, 0.74, 0.7, 0.17, 2.3, mixh(A, B, 0.5)); leaf(c, 0.7, 0.2, 0.08, -0.5, B);
  }
}

function band(c: Ctx, s: CostumeSpec): void {
  const A = s.bandA, B = s.bandB, pale = mixh(A, 0xffffff, 0.3);
  c.fillStyle = css(s.bandBg); c.fillRect(0, 0, 1, 1);
  // two stitched lines, top and bottom
  c.fillStyle = css(pale); c.fillRect(0, 0.84, 1, 0.1); c.fillRect(0, 0.06, 1, 0.1);
  c.fillStyle = css(mixh(A, 0x6a3a10, 0.5)); for (let i = 0; i < 8; i++) { c.fillRect(i / 8 + 0.02, 0.875, 0.06, 0.03); c.fillRect(i / 8 + 0.02, 0.095, 0.06, 0.03); }
  if (s.band === 'blossom') {
    leaf(c, 0.63, 0.5, 0.1, 0.5, B); leaf(c, 0.88, 0.5, 0.1, -0.5, B);
    c.strokeStyle = css(B); c.lineWidth = 0.035; c.beginPath(); c.moveTo(0.5, 0.5); c.quadraticCurveTo(0.75, 0.36, 1, 0.5); c.stroke();
    flower(c, 0.25, 0.5, 0.24, A, mixh(A, 0xe8402a, 0.75), 0.3);
  } else if (s.band === 'zigzag') {
    c.strokeStyle = css(A); c.lineWidth = 0.09; c.lineJoin = 'miter'; c.beginPath(); c.moveTo(-0.01, 0.3); c.lineTo(0.25, 0.7); c.lineTo(0.5, 0.3); c.lineTo(0.75, 0.7); c.lineTo(1.01, 0.3); c.stroke();
    c.fillStyle = css(B); for (const x of [0, 0.5, 1]) { c.beginPath(); c.arc(x, 0.62, 0.05, 0, TAU); c.fill(); }
  } else if (s.band === 'waves') {
    c.strokeStyle = css(A); c.lineWidth = 0.085; c.lineCap = 'butt'; c.beginPath(); c.moveTo(-0.01, 0.5);
    c.bezierCurveTo(0.2, 0.86, 0.3, 0.86, 0.5, 0.5); c.bezierCurveTo(0.7, 0.14, 0.8, 0.14, 1.01, 0.5); c.stroke();
    c.fillStyle = css(B); for (const [x, y] of [[0.25, 0.4], [0.75, 0.6]]) { c.beginPath(); c.arc(x, y, 0.055, 0, TAU); c.fill(); }
  } else {
    star(c, 0.25, 0.5, 0.2, A); star(c, 0.75, 0.5, 0.1, B, 4, 0.36);
  }
}

/** a plain weave: flat strands over and under, each lit along its middle, a dark gap between */
function weave(c: Ctx, s: CostumeSpec): void {
  const A = s.weaveA, B = s.weaveB, n = 4, k = 1 / n;
  c.fillStyle = css(mixh(B, 0x2a1a08, 0.45)); c.fillRect(0, 0, 1, 1);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const across = (i + j) % 2 === 0, x = i * k, y = j * k, tone = (i * 3 + j * 5) % 4 === 0 ? mixh(A, 0xffffff, 0.22) : (i + j * 3) % 5 === 0 ? mixh(A, B, 0.6) : A;
    for (let m = 0; m < 2; m++) {
      const g = across ? c.createLinearGradient(0, y + m * k / 2, 0, y + (m + 1) * k / 2) : c.createLinearGradient(x + m * k / 2, 0, x + (m + 1) * k / 2, 0);
      g.addColorStop(0, css(mixh(tone, B, 0.75))); g.addColorStop(0.3, css(tone)); g.addColorStop(0.6, css(mixh(tone, 0xffffff, 0.16))); g.addColorStop(1, css(mixh(tone, B, 0.85)));
      c.fillStyle = g;
      if (across) c.fillRect(x - 0.012, y + m * k / 2 + 0.008, k + 0.024, k / 2 - 0.016); else c.fillRect(x + m * k / 2 + 0.008, y - 0.012, k / 2 - 0.016, k + 0.024);
    }
  }
}

function emblem(c: Ctx, s: CostumeSpec): void {
  const A = s.emblemCol, pale = mixh(A, 0xffffff, 0.35);
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (s.emblem === 'filigree') {
    // embroidery round a V neck: two lines, curls to either side, a drop and three leaves below
    c.strokeStyle = css(A); c.lineWidth = 0.05; c.beginPath(); c.moveTo(0.16, 0.98); c.lineTo(0.5, 0.52); c.lineTo(0.84, 0.98); c.stroke();
    c.strokeStyle = css(pale); c.lineWidth = 0.02; c.beginPath(); c.moveTo(0.25, 0.98); c.lineTo(0.5, 0.64); c.lineTo(0.75, 0.98); c.stroke();
    c.strokeStyle = css(A); c.lineWidth = 0.032;
    for (const k of [-1, 1]) { c.beginPath(); c.moveTo(0.5 + k * 0.06, 0.5); c.bezierCurveTo(0.5 + k * 0.3, 0.5, 0.5 + k * 0.34, 0.74, 0.5 + k * 0.2, 0.72); c.stroke(); c.beginPath(); c.arc(0.5 + k * 0.2, 0.66, 0.045, 0, TAU); c.stroke(); }
    c.fillStyle = css(A); c.beginPath(); c.moveTo(0.5, 0.5); c.quadraticCurveTo(0.6, 0.38, 0.5, 0.24); c.quadraticCurveTo(0.4, 0.38, 0.5, 0.5); c.fill();
    leaf(c, 0.36, 0.34, 0.1, -0.6, A); leaf(c, 0.64, 0.34, 0.1, 0.6 + Math.PI, A);
    c.fillStyle = css(pale); for (const [x, y] of [[0.5, 0.14], [0.3, 0.5], [0.7, 0.5]]) { c.beginPath(); c.arc(x, y, 0.028, 0, TAU); c.fill(); }
  } else if (s.emblem === 'star') {
    star(c, 0.5, 0.5, 0.36, A); star(c, 0.5, 0.5, 0.16, pale);
  } else if (s.emblem === 'anchor') {
    c.strokeStyle = css(A); c.lineWidth = 0.08;
    c.beginPath(); c.moveTo(0.5, 0.78); c.lineTo(0.5, 0.2); c.moveTo(0.34, 0.64); c.lineTo(0.66, 0.64); c.stroke();
    c.beginPath(); c.arc(0.5, 0.42, 0.24, Math.PI, TAU); c.stroke();
    c.beginPath(); c.arc(0.5, 0.84, 0.06, 0, TAU); c.stroke();
  }
}

let blank: THREE.Texture | null = null;
const cache = new Map<string, THREE.Texture>();

/** The atlas for a costume (cached by its numbers): 2 x 2 tiles, `size` across. */
export function costumeAtlas(s: CostumeSpec, size = 512): THREE.Texture {
  if (typeof document === 'undefined') return (blank ??= new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1));
  const key = size + JSON.stringify(s);
  const hit = cache.get(key);
  if (hit) return hit;
  const T = size / 2, cv = document.createElement('canvas');
  cv.width = size; cv.height = size;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  // tile t sits at column t % 2 and at row floor(t / 2) counted from the bottom, drawn with y up in 0..1
  const tile = (t: number, draw: () => void): void => {
    const x = (t % 2) * T, y = (1 - Math.floor(t / 2)) * T;
    c.save(); c.beginPath(); c.rect(x, y, T, T); c.clip();
    c.translate(x, y + T); c.scale(T, -T);
    draw(); c.restore();
  };
  tile(TILE.print, () => print(c, s)); tile(TILE.band, () => band(c, s)); tile(TILE.weave, () => weave(c, s)); tile(TILE.emblem, () => emblem(c, s));
  const img = c.getImageData(0, 0, size, size);
  bleed(img.data, size, size, 3);
  const W4 = size * 4, px = new Uint8Array(img.data.length);
  for (let y = 0; y < size; y++) px.set(img.data.subarray(y * W4, (y + 1) * W4), (size - 1 - y) * W4);
  const tex = new THREE.DataTexture(px, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4;
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}

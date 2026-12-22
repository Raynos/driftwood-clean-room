// Anime faces, painted: each look gets one small atlas drawn on a canvas at first use (layered
// eyes with highlights, lashes and brows, mouth shapes, blush, age lines), and the character
// material (charMaterial.ts) lays it on the clean head by the face plane. An expression is three
// cell numbers (lids, eye whites, mouth); the iris is its own layer so the eyes can look about.
//
// Atlas: 4 columns x 6 rows of square cells.
//   0 lids open   1 lids half    2 lids closed  3 lids happy
//   4 lids wide   5 white open   6 white half   7 white wide
//   8 iris        9 blank       10 mouth idle  11 mouth smile
//  12 talk a     13 talk b      14 mouth o     15 lids stern
//  rows 4-5: the face base (blush, nose, age lines, freckles, marks), 4 cells wide

import * as THREE from 'three';

export type EyeStyle = 'round' | 'soft' | 'sharp' | 'narrow' | 'droop';
export type BrowStyle = 'soft' | 'thick' | 'arched' | 'stern' | 'bushy' | 'thin';

export interface FaceLook {
  skin: number;
  iris: number;
  eye: EyeStyle;
  /** upper lash weight 0..1 */
  lash: number;
  brow: BrowStyle;
  browCol: number;
  /** mouth width, 1 = usual */
  mouthW: number;
  blush: number;
  /** 0 young, 1 smile lines, 2 elder */
  age: number;
  freckles: boolean;
  /** glimmerfolk: glowing dots on the cheeks and brow */
  marks: number | null;
  /** glowing eyes of this colour (no pupil) */
  glow: number | null;
  /** a scar through one brow */
  scar: boolean;
  /** eye size, spacing and height, 1 = usual */
  eyeScale: number; eyeGap: number; eyeY: number;
}

export const CELL = { open: 0, half: 1, closed: 2, happy: 3, wide: 4, wOpen: 5, wHalf: 6, wWide: 7, iris: 8, blank: 9, mIdle: 10, mSmile: 11, mTalkA: 12, mTalkB: 13, mO: 14, stern: 15, brow: 16, mGrin: 17 } as const;

/** where the features sit on the face plane, in head radii from the head's centre */
export const FACE = { eyeX: 0.4, eyeY: -0.15, eyeR: 0.37, mouthY: -0.64, mouthR: 0.35, baseY: -0.15, baseW: 0.8, baseH: 0.5 };
/** atlas rows of cells (4 across); the base strip is the last two */
export const FACE_ROWS = 8;

type Ctx = CanvasRenderingContext2D;
const css = (c: THREE.Color, a = 1): string => `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`;
/** a display-space colour (canvas works in sRGB) */
const sc = (hex: number): THREE.Color => { const c = new THREE.Color(); c.setHex(hex, THREE.LinearSRGBColorSpace); return c; };
const mixs = (a: number | THREE.Color, b: number | THREE.Color, t: number): THREE.Color => (typeof a === 'number' ? sc(a) : a.clone()).lerp(typeof b === 'number' ? sc(b) : b, t);

interface EyeShape { top: number; bot: number; tilt: number; iris: number }
const EYES: Record<EyeStyle, EyeShape> = {
  round: { top: 0.56, bot: 0.5, tilt: 0.03, iris: 0.5 },
  soft: { top: 0.5, bot: 0.42, tilt: 0.08, iris: 0.46 },
  sharp: { top: 0.42, bot: 0.32, tilt: 0.16, iris: 0.4 },
  narrow: { top: 0.33, bot: 0.27, tilt: 0.05, iris: 0.35 },
  droop: { top: 0.4, bot: 0.34, tilt: -0.1, iris: 0.4 },
};
/** where a face's brow rests above its eye's middle, in the eye cell's units */
export const browRest = (f: FaceLook): number => EYES[f.eye].top * 1.3 + 0.42 + (f.brow === 'bushy' || f.brow === 'thick' ? 0.05 : 0);

/** a glow's own colour at full strength (the looks give pale ones) */
const deep = (h: number): number => { const o = { h: 0, s: 0, l: 0 }; new THREE.Color(h).getHSL(o); return new THREE.Color().setHSL(o.h, 1, Math.min(o.l, 0.6)).getHex(); };

/** the eye opening: inner corner to outer along the top, back along the bottom (cell units, +x outward) */
function opening(c: Ctx, e: EyeShape, open: number): void {
  const t = e.top * open, b = e.bot * (0.55 + 0.45 * open), ix = -0.6, iy = -0.1 - e.tilt * 0.5, ox = 0.62, oy = e.tilt * 0.6;
  c.beginPath();
  c.moveTo(ix, iy);
  c.bezierCurveTo(ix + 0.22, t * 1.3 + iy * 0.3, ox - 0.34, t * 1.28 + oy, ox, oy);
  c.bezierCurveTo(ox - 0.2, -b * 1.25 + oy * 0.4, ix + 0.3, -b * 1.3, ix, iy);
  c.closePath();
}

function lids(c: Ctx, f: FaceLook, state: 'open' | 'half' | 'closed' | 'happy' | 'wide' | 'stern'): void {
  const e = EYES[f.eye], line = mixs(f.browCol, 0x1c1016, 0.72), dark = css(mixs(line, 0x000000, 0.25));
  const open = state === 'half' ? 0.5 : state === 'wide' ? 1.16 : state === 'stern' ? 0.86 : 1;
  const lw = 0.07 + f.lash * 0.085;
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (state === 'closed' || state === 'happy') {
    // a single lash line: a bowl when shut, an arch when the eye smiles
    const k = state === 'happy' ? 1 : -1;
    c.strokeStyle = dark; c.lineWidth = lw * 1.15;
    c.beginPath(); c.moveTo(-0.56, -0.06 - k * 0.1); c.quadraticCurveTo(0.02, -0.06 + k * 0.34, 0.6, -0.04 - k * 0.1); c.stroke();
    if (f.lash > 0.4) { c.lineWidth = lw * 0.6; c.beginPath(); c.moveTo(0.6, -0.04 - k * 0.1); c.lineTo(0.76, -0.02 - k * 0.02); c.stroke(); }
  } else {
    const t = e.top * open, ix = -0.6, iy = -0.1 - e.tilt * 0.5, ox = 0.62, oy = e.tilt * 0.6;
    // the lid's shade on the skin above, then the upper lash: a wedge that thickens outward and flicks
    c.fillStyle = dark;
    c.beginPath();
    c.moveTo(ix - 0.03, iy - 0.01);
    c.bezierCurveTo(ix + 0.22, t * 1.3 + iy * 0.3, ox - 0.34, t * 1.28 + oy, ox, oy);
    c.lineTo(ox + 0.15 + f.lash * 0.16, oy + 0.16 + f.lash * 0.18);
    c.bezierCurveTo(ox - 0.3, t * 1.28 + oy + lw * 2.3, ix + 0.26, t * 1.3 + iy * 0.3 + lw * 1.7, ix - 0.03, iy + 0.03);
    c.closePath(); c.fill();
    // the lower lid: the outer half only
    c.strokeStyle = css(line, 0.85); c.lineWidth = 0.045 + f.lash * 0.02;
    const b = e.bot * (0.55 + 0.45 * open);
    c.beginPath(); c.moveTo(ox, oy); c.bezierCurveTo(ox - 0.12, -b * 0.8 + oy * 0.4, ox - 0.3, -b * 1.0, 0.0, -b * 0.98); c.stroke();
    // the crease
    c.strokeStyle = css(mixs(f.skin, line, 0.55), 0.8); c.lineWidth = 0.035;
    c.beginPath(); c.moveTo(-0.3, t * 0.98 + 0.2 + iy * 0.3); c.quadraticCurveTo(0.15, t * 1.08 + 0.26 + oy, 0.52, t * 0.5 + 0.2 + oy); c.stroke();
    if (f.age >= 2) { // a bag under an old eye
      c.strokeStyle = css(mixs(f.skin, line, 0.45), 0.7); c.lineWidth = 0.03;
      c.beginPath(); c.moveTo(-0.4, -b - 0.16); c.quadraticCurveTo(0.05, -b - 0.3, 0.45, -b - 0.12); c.stroke();
    }
  }
}

/** the brow alone, about the cell's middle: the material moves and tilts it */
function brow(c: Ctx, f: FaceLook): void {
  const bc = css(mixs(f.browCol, 0x1c1016, 0.25));
  const B: Record<BrowStyle, [number, number, number, number]> = { // inner y, arch, outer y, thickness
    soft: [0, 0.1, -0.04, 0.1], thick: [-0.02, 0.1, 0.0, 0.2], arched: [-0.04, 0.2, 0.02, 0.085], stern: [-0.14, 0.04, 0.1, 0.14], bushy: [0, 0.08, -0.02, 0.2], thin: [0.02, 0.1, -0.02, 0.06],
  };
  const [bi, ba, bo, bt] = B[f.brow], by = -0.1;
  c.fillStyle = bc;
  c.beginPath();
  c.moveTo(-0.62, by + bi - bt * 0.5);
  c.quadraticCurveTo(0.0, by + ba + bt * 0.2, 0.7, by + bo);
  c.quadraticCurveTo(0.0, by + ba + bt * 1.25, -0.62, by + bi + bt * 0.6);
  c.closePath(); c.fill();
  if (f.scar) { c.strokeStyle = css(mixs(f.skin, 0xffffff, 0.45)); c.lineWidth = 0.06; c.beginPath(); c.moveTo(0.2, by + 0.3); c.lineTo(0.34, by - 0.2); c.stroke(); }
}

function white(c: Ctx, f: FaceLook, open: number): void {
  const e = EYES[f.eye];
  opening(c, e, open);
  const g = c.createLinearGradient(0, e.top * open, 0, -e.bot);
  g.addColorStop(0, f.glow != null ? css(mixs(deep(f.glow), 0x202040, 0.45)) : 'rgb(176,186,214)'); g.addColorStop(0.42, f.glow != null ? css(mixs(deep(f.glow), 0xffffff, 0.5)) : 'rgb(255,255,255)');
  c.fillStyle = g; c.fill();
}

function iris(c: Ctx, f: FaceLook): void {
  const e = EYES[f.eye], rx = e.iris, ry = e.iris * 1.14, cy = 0.02;
  const ell = (x: number, y: number, a: number, b: number): void => { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, Math.PI * 2); };
  if (f.glow != null) {
    const g = c.createRadialGradient(0, cy, 0, 0, cy, ry);
    g.addColorStop(0, css(mixs(deep(f.glow), 0xffffff, 0.8))); g.addColorStop(0.45, css(mixs(deep(f.glow), 0xffffff, 0.15))); g.addColorStop(1, css(mixs(deep(f.glow), 0x202050, 0.3)));
    ell(0, cy, rx, ry); c.fillStyle = g; c.fill();
    return;
  }
  const base = sc(f.iris);
  const g = c.createLinearGradient(0, cy + ry, 0, cy - ry);
  g.addColorStop(0, css(mixs(base, 0x08060c, 0.72))); g.addColorStop(0.45, css(base)); g.addColorStop(1, css(mixs(base, 0xfff2d8, 0.5)));
  ell(0, cy, rx, ry); c.fillStyle = g; c.fill();
  c.lineWidth = rx * 0.17; c.strokeStyle = css(mixs(base, 0x08060c, 0.78)); ell(0, cy, rx * 0.92, ry * 0.93); c.stroke();
  // the pupil, a lit crescent under it, and two highlights on the sun's side
  ell(0, cy + ry * 0.06, rx * 0.44, ry * 0.46); c.fillStyle = css(mixs(base, 0x06040a, 0.9)); c.fill();
  c.save(); ell(0, cy, rx * 0.86, ry * 0.88); c.clip();
  ell(0, cy - ry * 0.74, rx * 0.74, ry * 0.42); c.fillStyle = css(mixs(base, 0xfff6e0, 0.62), 0.85); c.fill();
  c.restore();
  ell(rx * 0.36, cy + ry * 0.42, rx * 0.34, ry * 0.29); c.fillStyle = 'rgb(255,255,255)'; c.fill();
  ell(-rx * 0.36, cy - ry * 0.3, rx * 0.13, ry * 0.11); c.fillStyle = 'rgba(255,255,255,0.92)'; c.fill();
}

function mouth(c: Ctx, f: FaceLook, k: 'idle' | 'smile' | 'a' | 'b' | 'o' | 'grin'): void {
  const w = f.mouthW, line = css(mixs(f.skin, 0x3a1418, 0.78)), inner = 'rgb(122,36,44)', tongue = 'rgb(232,112,112)';
  c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = line; c.lineWidth = 0.075;
  if (k === 'idle') {
    c.beginPath(); c.moveTo(-0.34 * w, 0.04); c.quadraticCurveTo(0, -0.14, 0.34 * w, 0.04); c.stroke();
  } else if (k === 'smile') {
    c.beginPath(); c.moveTo(-0.5 * w, 0.12); c.quadraticCurveTo(0, -0.34, 0.5 * w, 0.12); c.stroke();
    c.lineWidth = 0.05; c.beginPath(); c.moveTo(-0.56 * w, 0.2); c.lineTo(-0.48 * w, 0.08); c.moveTo(0.56 * w, 0.2); c.lineTo(0.48 * w, 0.08); c.stroke();
  } else if (k === 'grin') {
    // an open smile: a flat top, a round bowl, the upper teeth in one band and the tongue below
    const hw = 0.7 * w, top = 0.22;
    const shape = (): void => { c.beginPath(); c.moveTo(-hw, top); c.quadraticCurveTo(0, top - 0.07, hw, top); c.bezierCurveTo(hw * 0.94, -0.78, -hw * 0.94, -0.78, -hw, top); c.closePath(); };
    shape(); c.fillStyle = inner; c.fill();
    c.save(); shape(); c.clip();
    c.fillStyle = tongue; c.beginPath(); c.ellipse(0, -0.52, hw * 0.6, 0.24, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgb(252,250,244)'; c.beginPath(); c.moveTo(-hw, top + 0.05); c.lineTo(hw, top + 0.05); c.lineTo(hw, top - 0.2); c.quadraticCurveTo(0, top - 0.27, -hw, top - 0.2); c.closePath(); c.fill();
    c.restore();
    shape(); c.stroke();
    c.lineWidth = 0.05; c.beginPath(); c.moveTo(-hw - 0.07, top + 0.1); c.lineTo(-hw, top); c.moveTo(hw + 0.07, top + 0.1); c.lineTo(hw, top); c.stroke();
  } else if (k === 'o') {
    c.beginPath(); c.ellipse(0, -0.04, 0.17 * w, 0.22, 0, 0, Math.PI * 2); c.fillStyle = inner; c.fill(); c.stroke();
  } else {
    const hw = (k === 'b' ? 0.52 : 0.36) * w, top = k === 'b' ? 0.2 : 0.12, bot = k === 'b' ? -0.52 : -0.3;
    const shape = (): void => { c.beginPath(); c.moveTo(-hw, top); c.quadraticCurveTo(0, top - 0.08, hw, top); c.bezierCurveTo(hw * 0.86, bot * 1.06, -hw * 0.86, bot * 1.06, -hw, top); c.closePath(); };
    shape(); c.fillStyle = inner; c.fill();
    c.save(); shape(); c.clip();
    c.fillStyle = tongue; c.beginPath(); c.ellipse(0, bot + 0.02, hw * 0.62, 0.2, 0, 0, Math.PI * 2); c.fill();
    if (k === 'b') { c.fillStyle = 'rgb(250,248,240)'; c.fillRect(-hw, top - 0.15, hw * 2, 0.2); }
    c.restore();
    shape(); c.stroke();
  }
}

/** the face base, drawn in head radii about the head's centre: blush, nose, lines of age, freckles, marks */
function base(c: Ctx, f: FaceLook): void {
  const skin = sc(f.skin), shade = css(mixs(skin, 0x6a2a1e, 0.42)), E = FACE;
  const ex = E.eyeX * f.eyeGap, ey = E.eyeY * f.eyeY;
  c.lineCap = 'round';
  if (f.blush > 0) for (const s of [-1, 1]) {
    const g = c.createRadialGradient(s * 0.5, -0.4, 0, s * 0.5, -0.4, 0.2);
    g.addColorStop(0, `rgba(255,110,104,${0.62 * f.blush})`); g.addColorStop(0.55, `rgba(255,110,104,${0.34 * f.blush})`); g.addColorStop(1, 'rgba(255,110,104,0)');
    c.fillStyle = g; c.beginPath(); c.ellipse(s * 0.5, -0.4, 0.2, 0.13, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = `rgba(214,70,74,${0.5 * f.blush})`; c.lineWidth = 0.014;
    for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(s * 0.5 + i * 0.05 - 0.02, -0.43); c.lineTo(s * 0.5 + i * 0.05 + 0.02, -0.37); c.stroke(); }
  }
  // the nose: a small shadow under the tip and a hint of the bridge
  c.strokeStyle = shade; c.lineWidth = 0.022;
  c.beginPath(); c.moveTo(-0.035, -0.4); c.quadraticCurveTo(0.0, -0.43, 0.04, -0.395); c.stroke();
  if (f.age >= 1) {
    c.strokeStyle = css(mixs(skin, 0x5a2418, 0.4), 0.9); c.lineWidth = 0.016;
    for (const s of [-1, 1]) { // smile lines from the nose to the mouth's corners
      c.beginPath(); c.moveTo(s * 0.13, -0.4); c.quadraticCurveTo(s * 0.27, -0.47, s * 0.29, -0.62); c.stroke();
    }
  }
  if (f.age >= 2) {
    c.lineWidth = 0.011; c.strokeStyle = css(mixs(skin, 0x5a2418, 0.4), 0.6);
    for (const s of [-1, 1]) {
      const x = s * (ex + E.eyeR * 0.84 * f.eyeScale);
      for (let i = 0; i <= 1; i++) { c.beginPath(); c.moveTo(x, ey - 0.035 + i * 0.05); c.lineTo(x + s * 0.05, ey - 0.06 + i * 0.1); c.stroke(); }
      c.beginPath(); c.moveTo(s * 0.33, -0.3); c.quadraticCurveTo(s * 0.47, -0.27, s * 0.6, -0.31); c.stroke();
    }
    for (let i = 0; i < 2; i++) { c.beginPath(); c.moveTo(-0.26, 0.2 + i * 0.07); c.quadraticCurveTo(0, 0.235 + i * 0.07, 0.26, 0.2 + i * 0.07); c.stroke(); }
  }
  if (f.freckles) {
    c.fillStyle = css(mixs(skin, 0x8a3a1e, 0.5), 0.85);
    for (const s of [-1, 1]) for (const [x, y] of [[0.3, -0.33], [0.4, -0.3], [0.5, -0.33], [0.36, -0.38], [0.46, -0.39], [0.08, -0.33]]) { c.beginPath(); c.arc(s * x, y, 0.016, 0, Math.PI * 2); c.fill(); }
  }
  if (f.marks != null) {
    c.fillStyle = css(mixs(f.marks, 0xffffff, 0.35));
    for (const s of [-1, 1]) for (const [x, y, r] of [[0.58, -0.3, 0.022], [0.66, -0.36, 0.016], [0.52, -0.38, 0.014], [0.1, 0.24, 0.018], [0.2, 0.28, 0.013]]) { c.beginPath(); c.arc(s * x, y, r, 0, Math.PI * 2); c.fill(); }
    c.beginPath(); c.arc(0, 0.3, 0.024, 0, Math.PI * 2); c.fill();
  }
}

/** spread colour under clear texels so a filtered edge has no dark fringe (most of an atlas is clear with nothing beside it: one look at four words) */
export function bleed(d: Uint8ClampedArray, w: number, h: number, passes: number): void {
  const src = new Uint8ClampedArray(d.length), px = new Uint32Array(src.buffer);
  for (let n = 0; n < passes; n++) {
    src.set(d);
    for (let y = 0, q = 0; y < h; y++) for (let x = 0; x < w; x++, q++) {
      if (src[q * 4 + 3] !== 0) continue;
      const e = x + 1 < w && px[q + 1] !== 0, a = x > 0 && px[q - 1] !== 0, s = y + 1 < h && px[q + w] !== 0, u = y > 0 && px[q - w] !== 0;
      const k = +e + +a + +s + +u;
      if (!k) continue;
      let r = 0, g = 0, b = 0;
      if (e) { const j = q * 4 + 4; r += src[j]; g += src[j + 1]; b += src[j + 2]; }
      if (a) { const j = q * 4 - 4; r += src[j]; g += src[j + 1]; b += src[j + 2]; }
      if (s) { const j = (q + w) * 4; r += src[j]; g += src[j + 1]; b += src[j + 2]; }
      if (u) { const j = (q - w) * 4; r += src[j]; g += src[j + 1]; b += src[j + 2]; }
      const i = q * 4; d[i] = r / k; d[i + 1] = g / k; d[i + 2] = b / k;
    }
  }
}

let blank: THREE.Texture | null = null;
const cache = new Map<string, THREE.Texture>();

/** The atlas for a face (cached by its numbers). `size` is the atlas width: 512, or 256 on a phone. */
export function faceAtlas(f: FaceLook, size = 512): THREE.Texture {
  if (typeof document === 'undefined') return (blank ??= new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1));
  const key = size + JSON.stringify(f);
  const hit = cache.get(key);
  if (hit) return hit;
  const S = size / 4, cv = document.createElement('canvas');
  cv.width = size; cv.height = S * FACE_ROWS;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  const cell = (i: number, draw: () => void): void => {
    c.save();
    c.beginPath(); c.rect((i % 4) * S + 1, Math.floor(i / 4) * S + 1, S - 2, S - 2); c.clip();
    c.translate((i % 4) * S + S / 2, Math.floor(i / 4) * S + S / 2); c.scale(S / 2 * 0.94, -S / 2 * 0.94);
    draw(); c.restore();
  };
  cell(CELL.open, () => lids(c, f, 'open')); cell(CELL.half, () => lids(c, f, 'half')); cell(CELL.closed, () => lids(c, f, 'closed')); cell(CELL.happy, () => lids(c, f, 'happy'));
  cell(CELL.wide, () => lids(c, f, 'wide')); cell(CELL.stern, () => lids(c, f, 'stern'));
  cell(CELL.wOpen, () => white(c, f, 1)); cell(CELL.wHalf, () => white(c, f, 0.5)); cell(CELL.wWide, () => white(c, f, 1.16));
  cell(CELL.iris, () => iris(c, f));
  cell(CELL.mIdle, () => mouth(c, f, 'idle')); cell(CELL.mSmile, () => mouth(c, f, 'smile')); cell(CELL.mTalkA, () => mouth(c, f, 'a')); cell(CELL.mTalkB, () => mouth(c, f, 'b')); cell(CELL.mO, () => mouth(c, f, 'o')); cell(CELL.mGrin, () => mouth(c, f, 'grin'));
  cell(CELL.brow, () => brow(c, f));
  // the base: 4 cells wide, 2 tall, in head radii
  c.save();
  c.beginPath(); c.rect(1, S * (FACE_ROWS - 2) + 1, size - 2, S * 2 - 2); c.clip();
  c.translate(size / 2, S * (FACE_ROWS - 1)); c.scale(size / 2 / FACE.baseW, -S / FACE.baseH); c.translate(0, -FACE.baseY);
  base(c, f); c.restore();
  const img = c.getImageData(0, 0, cv.width, cv.height);
  bleed(img.data, cv.width, cv.height, 3);
  // rows bottom-up, as a data texture is read
  const W4 = cv.width * 4, px = new Uint8Array(img.data.length);
  for (let y = 0; y < cv.height; y++) px.set(img.data.subarray(y * W4, (y + 1) * W4), (cv.height - 1 - y) * W4);
  const tex = new THREE.DataTexture(px, cv.width, cv.height, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4;
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}

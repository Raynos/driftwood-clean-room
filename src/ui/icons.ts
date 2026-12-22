// Driftwood Isle icon set: hand-authored, faceted flat-colour SVG.
// Item + skill icons are cut-paper facets (base, light top/left, dark bottom/right, white glint).
// "ui-" glyphs are single-colour (fill="currentColor") so CSS can tint them.

type Pt = [number, number];
type Pal = readonly [base: string, light: string, dark: string];
type Pts = string | Pt[];

// ---------------------------------------------------------------- colour

const mix = (hex: string, t: number): string => {
  const c = parseInt(hex.slice(1), 16);
  const ch = [c >> 16, (c >> 8) & 255, c & 255].map((v) => Math.round(t >= 0 ? v + (255 - v) * t : v * (1 + t)));
  return '#' + ch.map((v) => v.toString(16).padStart(2, '0')).join('');
};
const pal = (b: string, l = 0.38, d = 0.3): Pal => [b, mix(b, l), mix(b, -d)];

const SAND = pal('#f2d9a0', 0.55, 0.2);
const WOOD: Pal = ['#b9875a', '#d8aa7a', '#7a5236'];
const SEA = pal('#3fd0c9', 0.45, 0.3);
const BLUE = pal('#2a6fd6', 0.35, 0.3);
const FOAM: Pal = ['#dce7f3', '#f8fbff', '#9fb3c8'];
const CORAL = pal('#e8483a', 0.35, 0.28);
const GOLD = pal('#ffc83a', 0.5, 0.24);
const LEAF = pal('#5fc84a', 0.38, 0.3);
const STORM: Pal = ['#9fe8ff', '#dcf7ff', '#4fb0d8'];
const VIOLET = pal('#b08cff', 0.4, 0.3);
const IRON = pal('#6c7a8c', 0.4, 0.3);
const INK = pal('#2a2440', 0.2, 0.3);
const STEEL: Pal = ['#c9d6e4', '#f8fbff', '#8296ae'];
const PEARL: Pal = ['#efe3f2', '#ffffff', '#b9a2cc'];
const IVORY: Pal = ['#efe8d2', '#ffffff', '#c3b78f'];
const NUT: Pal = ['#8d5d3b', '#b9875a', '#5c3a24'];
const COAL: Pal = ['#3d3552', '#655b86', '#1f1a2c'];
const OBSID: Pal = ['#352c52', '#8070b8', '#17121f'];
const SCALE: Pal = ['#6a54d6', '#b08cff', '#3a2e86'];
const MOON: Pal = ['#c8b2ff', '#efe6ff', '#8a68e0'];
const GHOST: Pal = ['#b4d6e6', '#e8f7fc', '#7598ae'];
const GLASS: Pal = ['#b6e6e3', '#e8fbfa', '#76bdb9'];
const WARM: Pal = ['#ffd45a', '#fff2b8', '#f0a43a'];
const FLAME: Pal = ['#ff8a3a', '#ffbe6b', '#e8483a'];
const W = '#ffffff';
const GRILL = '#7a2e22';

// ---------------------------------------------------------------- geometry

const r2 = (v: number) => Math.round(v * 100) / 100;
const toPts = (s: Pts): Pt[] => {
  if (typeof s !== 'string') return s;
  const a = s.trim().split(/[\s,]+/).map(Number);
  const o: Pt[] = [];
  for (let i = 0; i + 1 < a.length; i += 2) o.push([a[i], a[i + 1]]);
  return o;
};
const fmt = (s: Pts) => (typeof s === 'string' ? s : s.map(([x, y]) => `${r2(x)},${r2(y)}`).join(' '));
const rad = (a: number) => (a * Math.PI) / 180;
const polar = (cx: number, cy: number, r: number, a: number): Pt => [cx + r * Math.cos(rad(a)), cy + r * Math.sin(rad(a))];
/** regular n-gon (optionally squashed to an ellipse with ry) */
const reg = (cx: number, cy: number, r: number, n: number, a0 = -90, ry = r): Pt[] =>
  Array.from({ length: n }, (_, i) => [cx + r * Math.cos(rad(a0 + (360 * i) / n)), cy + ry * Math.sin(rad(a0 + (360 * i) / n))]);
const star = (cx: number, cy: number, ro: number, ri: number, n: number, a0 = -90): Pt[] =>
  Array.from({ length: n * 2 }, (_, i) => polar(cx, cy, i % 2 ? ri : ro, a0 + (180 * i) / n));
const arc = (cx: number, cy: number, r: number, a0: number, a1: number): Pt[] => {
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 8));
  return Array.from({ length: n + 1 }, (_, i) => polar(cx, cy, r, a0 + ((a1 - a0) * i) / n));
};
/** annular sector (angles in degrees, 0 = right, 90 = down) */
const band = (cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): Pt[] => [
  ...arc(cx, cy, r1, a0, a1),
  ...arc(cx, cy, r0, a1, a0),
];
/** crescent swoosh along a circle; taper = thin at a0, full at a1 */
const swoosh = (cx: number, cy: number, r: number, w: number, a0: number, a1: number, taper = false): Pt[] => {
  const n = Math.max(6, Math.ceil(Math.abs(a1 - a0) / 6));
  const o: Pt[] = [];
  const i: Pt[] = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const a = a0 + (a1 - a0) * t;
    const ww = w * (taper ? Math.sin((Math.PI / 2) * t) : Math.sin(Math.PI * t) ** 0.7);
    o.push(polar(cx, cy, r, a));
    i.push(polar(cx, cy, r - ww, a));
  }
  return [...o, ...i.reverse()];
};
/** a thick line segment as a quad */
const bar = (x1: number, y1: number, x2: number, y2: number, w: number): Pt[] => {
  const l = Math.hypot(x2 - x1, y2 - y1);
  const nx = (-(y2 - y1) / l) * (w / 2);
  const ny = ((x2 - x1) / l) * (w / 2);
  return [[x1 + nx, y1 + ny], [x2 + nx, y2 + ny], [x2 - nx, y2 - ny], [x1 - nx, y1 - ny]];
};
const ell = (cx: number, cy: number, rx: number, ry: number, rot = 0, n = 20): Pt[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (2 * Math.PI * i) / n;
    const x = rx * Math.cos(a);
    const y = ry * Math.sin(a);
    const c = Math.cos(rad(rot));
    const s = Math.sin(rad(rot));
    return [cx + x * c - y * s, cy + x * s + y * c];
  });
const mirX = (s: Pts, cx = 24): Pt[] => toPts(s).map(([x, y]): Pt => [2 * cx - x, y]);
const move = (s: Pts, dx: number, dy: number): Pt[] => toPts(s).map(([x, y]): Pt => [x + dx, y + dy]);
/** sine ribbon from x0..x1 (for water lines) */
const ribbon = (x0: number, x1: number, y: number, amp: number, th: number, waves: number): Pt[] => {
  const top: Pt[] = [];
  const n = waves * 8;
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    top.push([x, y + amp * Math.sin((i / n) * waves * 2 * Math.PI)]);
  }
  return [...top, ...top.map(([x, yy]): Pt => [x, yy + th]).reverse()];
};
/** a "?" mark as one polygon, ~24 tall at s = 1, plus its dot */
const qmark = (cx: number, cy: number, s: number): [Pt[], Pt[]] => {
  const c = (p: Pt): Pt => [cx + p[0] * s, cy + p[1] * s];
  const hook = [
    ...arc(0, -5, 8, 185, 425),
    [3, 7] as Pt,
    [-3, 7] as Pt,
    [-3, 2] as Pt,
    ...arc(0, -5, 3, 425, 185),
  ].map(c);
  return [hook, reg(cx, cy + 12 * s, 3 * s, 10)];
};

// ---------------------------------------------------------------- svg pieces

const fa = (f: string) => (f ? ` fill="${f}"` : '');
const P = (f: string, s: Pts) => `<polygon${fa(f)} points="${fmt(s)}"/>`;
const D = (f: string, d: string, eo = false) => `<path${fa(f)}${eo ? ' fill-rule="evenodd"' : ''} d="${d}"/>`;
const O = (f: string, cx: number, cy: number, r: number) => `<circle${fa(f)} cx="${cx}" cy="${cy}" r="${r}"/>`;
const G = (t: string, ...k: string[]) => `<g transform="${t}">${k.join('')}</g>`;
const cd = (cx: number, cy: number, r: number) =>
  `M${r2(cx - r)} ${r2(cy)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const pd = (s: Pts) => `M${fmt(s).trim().split(/\s+/).join('L')}Z`;
const rr = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
const ring = (f: string, cx: number, cy: number, r: number, w: number) => D(f, cd(cx, cy, r) + cd(cx, cy, r - w), true);
const limb = (f: string, x1: number, y1: number, x2: number, y2: number, w: number) =>
  P(f, bar(x1, y1, x2, y2, w)) + O(f, x1, y1, w / 2) + O(f, x2, y2, w / 2);
/** 4-point sparkle */
const glint = (x: number, y: number, s = 1) =>
  P(W, [[x, y - 3 * s], [x + 0.8 * s, y - 0.8 * s], [x + 3 * s, y], [x + 0.8 * s, y + 0.8 * s], [x, y + 3 * s], [x - 0.8 * s, y + 0.8 * s], [x - 3 * s, y], [x - 0.8 * s, y - 0.8 * s]]);

/**
 * Faceted convex-ish polygon. Each edge gets a facet towards the centre (k = 0: fan to a point,
 * k > 0: bevel ring with an inset top face) shaded by which way the edge faces the top-left light.
 */
const facet = (p: Pal, s: Pts, k = 0, c?: Pt): string => {
  const v = toPts(s);
  const cc: Pt = c ?? [v.reduce((a, q) => a + q[0], 0) / v.length, v.reduce((a, q) => a + q[1], 0) / v.length];
  const inn = v.map(([x, y]): Pt => [cc[0] + (x - cc[0]) * k, cc[1] + (y - cc[1]) * k]);
  let o = P(p[0], v);
  v.forEach((a, i) => {
    const j = (i + 1) % v.length;
    const b = v[j];
    let nx = b[1] - a[1];
    let ny = a[0] - b[0];
    if (nx * ((a[0] + b[0]) / 2 - cc[0]) + ny * ((a[1] + b[1]) / 2 - cc[1]) < 0) [nx, ny] = [-nx, -ny];
    const d = (-0.6 * nx - 0.8 * ny) / Math.hypot(nx, ny);
    const quad = k ? [a, b, inn[j], inn[i]] : [a, b, cc];
    if (d > 0.3) o += P(p[1], quad);
    else if (d < -0.3) o += P(p[2], quad);
  });
  return o;
};

/** Mirror-symmetric shape split down x = cx: left half light, right half base. `half` runs down the right side, x relative to cx. */
const sym = (p: Pal, cx: number, half: string): string => {
  const r = toPts(half).map(([x, y]): Pt => [cx + x, y]);
  const l = r.map(([x, y]): Pt => [2 * cx - x, y]).reverse();
  return P(p[0], [...r, ...l]) + P(p[1], l);
};

// ---------------------------------------------------------------- shared art

const swordArt = (b: Pal) =>
  sym(b, 24, '0,-3 6,5 6,31 0,31') +
  sym(GOLD, 24, '0,29 12,29 13,32 12,35 0,35') +
  sym(WOOD, 24, '0,35 3,35 3,44 0,44') +
  facet(GOLD, reg(24, 47.5, 4, 4), 0) +
  glint(21.5, 8);
/** sword art placed with its centre at (x, y), turned a degrees from pointing up */
const swordAt = (x: number, y: number, a: number, s: number, b: Pal = STEEL) =>
  G(`translate(${x} ${y}) rotate(${a}) scale(${s}) translate(-24 -24)`, swordArt(b));

const anchorArt = (p: Pal) =>
  P(p[0], band(24, 21, 13, 17, 12, 168)) +
  P(p[1], band(24, 21, 13, 15, 90, 168)) +
  P(p[2], band(24, 21, 15, 17, 12, 90)) +
  P(p[0], '20.5,36 27.5,36 24,41.5') +
  P(p[0], '8,15 13.5,26 4,27.5') + P(p[1], '8,15 9,26.6 4,27.5') +
  P(p[0], '40,15 44,27.5 34.5,26') + P(p[2], '40,15 44,27.5 40,26.8') +
  sym(p, 24, '0,12 3,12 3,37 0,37') +
  sym(p, 24, '0,14 11,14 12,16 11,18 0,18') +
  ring(p[0], 24, 9, 5, 2.6) + P(p[1], band(24, 9, 2.4, 5, 150, 280));

const shardBody = (p: Pal, s: Pt[], bandPts: Pts, gems: number[]) =>
  facet(p, s, 0, [23.5, 28]) + P(GOLD[0], bandPts) + gems.map((x) => facet(p, reg(x, 36.5, 2.2, 4), 0)).join('');
const SHARD_L = toPts('12,40 11,16 18,25 24,5 30,22 33,27 30,31 35,35 33,40');
const SHARD_L_BAND = toPts('11.7,33 32.5,33 35,35 33,40 12,40');

// ---------------------------------------------------------------- boat fittings (the shop's Fittings tab)

const COPPER = pal('#d27a3e', 0.42, 0.3);
const TAR: Pal = ['#3a2e2a', '#64504a', '#1d1614'];
/** the Sandpiper side-on, bow to the right, its waterline band in the temper's colour */
const hullArt = (low: Pal) =>
  facet(WOOD, '3,19 45,15 40,35 10,35', 0.55) +
  P(low[0], '7.4,29 41.8,28 40,35 10,35') + P(low[1], '7.4,29 41.8,28 41.5,29.5 7.9,30.5') +
  P(WOOD[2], bar(5, 23.2, 43.6, 19.8, 1.1)) +
  O(WOOD[2], 14, 26, 1.1) + O(WOOD[2], 34, 24.4, 1.1);
const seaBack = `<path fill="${SEA[0]}" fill-opacity=".32" d="${rr(2, 24, 44, 22, 6)}"/>`;
/** a sail on a mast at x = 20, half-width w, with reef lines; gold pips on the right count its tier */
const sailFit = (w: number, reefs: number[], tier: number) =>
  P(WOOD[0], '18.5,3 21.5,3 21.5,45 18.5,45') +
  sym(FOAM, 20, `0,10 ${w},10 ${w + 3},22 ${w + 1},35 0,36`) +
  P(FOAM[2], `${20 + w + 3},22 ${20 + w + 1},35 ${20 + w - 8},35.5`) +
  sym(CORAL, 20, `0,19 ${w + 2.3},19 ${w + 2.9},24 0,24`) +
  reefs.map((y) => P(FOAM[2], bar(21 - w, y, 19 + w + 2, y, 1.1)) + O(WOOD[2], 20 - w + 2, y + 1.6, 0.8) + O(WOOD[2], 20 + w - 1, y + 1.6, 0.8)).join('') +
  P(WOOD[2], bar(17 - w, 9.5, 23 + w, 9.5, 3)) + P(WOOD[2], bar(18 - w, 35.5, 22 + w, 35.5, 3)) +
  P(CORAL[0], '21.5,2 29,4.5 21.5,7') +
  Array.from({ length: tier }, (_, i) => facet(GOLD, reg(42.5, 41 - i * 8, 3.4, 4), 0)).join('');
const lanternArt = () =>
  ring(GOLD[2], 24, 5.5, 3.2, 1.7) +
  sym(WARM, 24, '0,15 9,15 9,35 0,35') +
  sym(FLAME, 24, '0,18 3.5,24 4,29 2.5,32 0,32') +
  sym(GOLD, 24, '0,8 4,8 13,15 13,17 0,17') +
  P(GOLD[1], '14,16 16.5,16 16.5,35 14,35') + P(GOLD[2], '31.5,16 34,16 34,35 31.5,35') +
  sym(GOLD, 24, '0,34 12,34 12,38 8,41 0,41') +
  glint(19.5, 20, 0.7);
const featherArt = () =>
  sym(FOAM, 24, '0,3 6,10 7.5,19 5,21 7.5,24 6,33 0,42') +
  sym(IRON, 24, '0,3 6,10 6.6,13 0,11') +
  P(SAND[2], bar(24, 9, 24, 47, 1.8));

const FIT_ART: Record<string, () => string> = {
  fit_tiller: () => {
    // a tiller with its rudder, the grip wrapped in old net
    let s = facet(WOOD, '4,29 15,29 16,45 6,45', 0.5) + limb(WOOD[0], 11, 33, 41, 9, 5) + P(WOOD[1], bar(12, 31.5, 40, 8.6, 1.6));
    const [dx, dy] = [0.62, 0.785];
    for (let i = 0; i < 5; i++) {
      const t = 0.5 + i * 0.09, x = 11 + 30 * t, y = 33 - 24 * t;
      s += P(i % 2 ? SAND[2] : SAND[0], bar(x - dx * 3.6, y - dy * 3.6, x + dx * 3.6, y + dy * 3.6, 2.3));
    }
    return s + P(SAND[0], bar(26, 21, 23, 27, 1.4)) + P(SAND[2], bar(23, 27, 25, 31, 1.2)) + O(WOOD[2], 11, 33, 2);
  },
  fit_pennant: () =>
    P(WOOD[0], '10,5 13,5 13,46 10,46') + P(WOOD[1], '10,5 11.2,5 11.2,46 10,46') + facet(GOLD, reg(11.5, 4.5, 2.8, 6), 0) +
    D(CORAL[0], 'M13 8 C22 6 30 12 45 10 C37 14 31 15 39 20 C28 22 21 15 13 20 Z') +
    D(CORAL[1], 'M13 8 C22 6 30 12 45 10 C34 11.5 24 9.5 13 12.5 Z') +
    G('translate(27 33) rotate(-35) scale(.55) translate(-24 -24)', featherArt()),
  fit_sail1: () => sailFit(11, [], 1),
  fit_sail2: () => sailFit(13, [14.5, 28.5], 2),
  fit_sail3: () => sailFit(15, [14.5, 28.5], 3),
  fit_lantern: () =>
    `<circle fill="${WARM[1]}" fill-opacity=".5" cx="33" cy="14" r="12"/>` +
    G('translate(-1 9)', hullArt(WOOD)) +
    P(WOOD[2], bar(41.5, 27, 40, 6, 2.6)) + P(WOOD[2], bar(40, 6.5, 33, 6.5, 2.2)) +
    G('translate(33 17) scale(.46) translate(-24 -24)', lanternArt()),
  fit_keel: () =>
    seaBack + facet(IRON, '15,29 33,29 30.5,43 18.5,43', 0.4) + G('translate(0 -6)', hullArt(NUT)) + glint(22, 35, 0.6),
  fit_ballast: () =>
    seaBack + facet(IRON, '20.5,28 27.5,28 26.5,40 21.5,40', 0.4) + facet(COAL, ell(24, 41.5, 10, 3.8), 0.5) +
    G('translate(0 -6)', hullArt(NUT)) + glint(18, 40.5, 0.6),
  fit_tar: () =>
    G('translate(0 4)', hullArt(TAR)) + D(TAR[0], 'M19 38 v4.5 a2.2 2.2 0 0 0 4.4 0 V38 Z') + D(TAR[0], 'M30 38 v2.5 a1.6 1.6 0 0 0 3.2 0 V38 Z') +
    glint(16, 34.5, 0.55),
  fit_copper: () =>
    G('translate(0 4)', hullArt(COPPER)) + [12, 18, 24, 30, 36].map((x) => O(COPPER[2], x, 36, 0.9)).join('') +
    P(COPPER[2], bar(9, 34.6, 41.5, 33.6, 0.6)) + glint(26, 35, 0.7),
  fit_storm: () =>
    G('translate(0 6)', hullArt(GLASS)) +
    P(VIOLET[0], move('27,1 18,12 23.5,12 20,21 31.5,8.5 26,8.5 30.5,1', 1.5, 1.2)) + P(STORM[0], '27,1 18,12 23.5,12 20,21 31.5,8.5 26,8.5 30.5,1') +
    glint(36, 38, 0.6) + glint(12, 38.5, 0.45),
};

// ---------------------------------------------------------------- item icons

const ITEM_ART: Record<string, () => string> = {
  sword: () => G('rotate(45 24 24)', swordArt(SAND)),
  anchor: () => anchorArt(IRON) + glint(21, 7, 0.7),
  trident: () =>
    G(
      'rotate(40 24 24)',
      sym(WOOD, 24, '0,27 2.5,27 2.5,48 0,48'),
      sym(STORM, 15, '0,4 5.5,12 2.5,11 2.5,22 0,22'),
      sym(STORM, 33, '0,4 5.5,12 2.5,11 2.5,22 0,22'),
      sym(STORM, 24, '0,-1 6.5,8 3,7 3,26 0,26'),
      sym(GOLD, 24, '0,19 12,19 12,22 7,28 0,28'),
      sym(GOLD, 24, '0,46 3.5,46 3.5,50 0,50'),
      glint(22, 7, 0.8),
    ),
  harpoon: () =>
    G(
      'rotate(45 24 24)',
      sym(WOOD, 24, '0,10 2,10 2,26 0,26'),
      sym(IRON, 24, '0,-3 8,9 3.5,8 3.5,13 0,13'),
      P(WOOD[2], '29,31 39,34 38,40 28,38'),
      sym(WOOD, 24, '0,24 6,24 6,46 0,46'),
      sym(IRON, 24, '0,24 4.5,24 4.5,33 0,33'),
      sym(GOLD, 24, '0,32 6.5,32 6.5,35 0,35'),
      sym(GOLD, 24, '0,43 6.5,43 6.5,46 0,46'),
      glint(22, 2, 0.7),
    ),
  flintlock: () =>
    P(IRON[0], '17,11 43,11 43,24 17,24') +
    P(IRON[1], '17,11 43,11 43,16.5 17,16.5') +
    P(IRON[2], '17,17.3 43,17.3 43,18.3 17,18.3') +
    P(IRON[2], '17,22 43,22 43,24 17,24') +
    sym(GOLD, 39.5, '0,10 1.8,10 1.8,25 0,25') +
    P(WOOD[0], '6,13 24,10 26,25 20,28 15,41 5,38 10,27') +
    P(WOOD[1], '6,13 24,10 24.5,15 8,18') +
    P(WOOD[2], '20,28 15,41 11,40 16,27') +
    P(GOLD[0], '5,38 15,41 14,44 4,41') +
    P(IRON[0], band(22, 25.5, 2.4, 4.3, 0, 180)) +
    P(IRON[2], '9,13 12,6 16,7 14,12') +
    glint(32, 13.5, 0.8),
  blunderbuss: () =>
    G(
      'rotate(-35 24 24)',
      P(WOOD[0], '1,18 18,21 22,21 22,28 18,28 1,34'),
      P(WOOD[1], '1,18 18,21 22,21 22,24 1,25'),
      P(WOOD[2], '1,30 18,28 1,34'),
      P(IRON[0], '20,21 38,21 38,27 20,27'),
      P(IRON[1], '20,21 38,21 38,23.5 20,23.5'),
      P(GOLD[0], '36,21 46,15 48,16 48,32 46,33 36,27'),
      P(GOLD[1], '36,21 46,15 48,16 48,22 36,23.5'),
      P(GOLD[2], '36,27 46,33 47,30 38,26'),
      P(INK[0], ell(47.2, 24, 1.4, 7)),
      sym(GOLD, 19.5, '0,20 1.5,20 1.5,29 0,29'),
      O(SAND[1], 27, 21, 2),
      O(SAND[0], 32, 27.2, 1.7),
      O(FOAM[1], 42, 19, 1.6),
    ),
  boat: () =>
    P(FOAM[0], '26,6 40,28 26,28') +
    P(CORAL[0], '26,17 33,17 35.5,21 26,21') +
    P(FOAM[1], '22,10 22,28 9,28') +
    P(WOOD[0], '23,4 25.5,4 25.5,31 23,31') +
    P(CORAL[0], '25.5,3 33,5.5 25.5,8') +
    P(WOOD[0], '4,30 44,30 38,40 10,40') +
    P(WOOD[1], '4,30 44,30 42.8,32 5.2,32') +
    P(WOOD[2], '6.6,35 41.3,35 38,40 10,40') +
    P(SEA[0], ribbon(4, 44, 40.5, 1.2, 3.5, 4)) +
    P(SEA[1], ribbon(4, 44, 40.5, 1.2, 1.2, 4)),
  breather: () =>
    facet(GOLD, reg(24, 21, 16, 10, -90), 0.6) +
    P(GOLD[2], '9,33 39,33 41,42 7,42') +
    P(GOLD[0], '9,33 39,33 39.5,35.5 8.5,35.5') +
    facet(IRON, reg(24, 21, 10.5, 8, -67.5), 0.75) +
    facet(STORM, reg(24, 21, 7.5, 8, -67.5), 0.4) +
    O(GOLD[1], 12, 38.5, 1.5) + O(GOLD[1], 24, 39, 1.5) + O(GOLD[1], 36, 38.5, 1.5) +
    glint(21, 18, 0.9),
  manta: () =>
    P(BLUE[2], bar(24, 32, 27, 45, 1.8)) +
    P(BLUE[0], '20.5,12.5 20,7 23.5,11') + P(BLUE[0], '27.5,12.5 28,7 24.5,11') +
    facet(BLUE, '24,10.5 31,12.5 37,17 44,27 32,28 27,33 24,34 21,33 16,28 4,27 11,17 17,12.5', 0, [24, 22]) +
    O(FOAM[1], 18.5, 14.5, 1.1) + O(FOAM[1], 29.5, 14.5, 1.1) +
    O(SEA[1], 19, 22, 1.3) + O(SEA[1], 29, 22, 1.3) + O(SEA[1], 24, 26, 1.1) +
    glint(13, 20, 0.7),
  bell: () =>
    ring(GOLD[2], 24, 6.5, 3.5, 1.9) +
    facet(IRON, reg(24, 40.5, 3.5, 6), 0) +
    sym(GOLD, 24, '0,8 6,8 10,11 12,18 13,28 17,34 17,37 0,37') +
    sym([GOLD[2], GOLD[0], GOLD[2]], 24, '0,32 15.7,32 17,34 17,37 0,37') +
    glint(19, 16),
  lens: () => facet(GOLD, reg(24, 24, 19, 8, -67.5), 0.8) + facet(STORM, reg(24, 24, 14.5, 8, -67.5), 0.5) + glint(19, 18, 1.1),
  chart: () =>
    P(SAND[0], '9,9 39,9 39,39 9,39') +
    P(SAND[2], '6,7 12,7 12,41 6,41') + P(SAND[1], '6,7 9,7 9,41 6,41') +
    P(SAND[2], '36,7 42,7 42,41 36,41') + P(SAND[0], '36,7 38.5,7 38.5,41 36,41') +
    P(BLUE[0], swoosh(22, 22, 10, 4, -60, 250)) +
    P(SEA[0], swoosh(22, 22, 5.5, 3, 80, 380)) +
    P(CORAL[0], bar(27, 29, 34, 36, 2.8)) + P(CORAL[0], bar(34, 29, 27, 36, 2.8)),
  shard1: () => shardBody(SEA, SHARD_L, SHARD_L_BAND, [18, 27]) + glint(21, 17, 0.9),
  shard2: () =>
    shardBody(VIOLET, toPts('13,40 15,34 12,30 15,25 19,27 24,5 29,27 33,25 36,30 33,34 35,40'), '14.25,33 33.75,33 33,34 35,40 13,40 15,34', [19.5, 28.5]) +
    glint(21.5, 17, 0.9),
  shard3: () => shardBody(PEARL, mirX(SHARD_L), mirX(SHARD_L_BAND), [30, 21]) + glint(23, 17, 0.9),
  ember: () =>
    sym(GOLD, 24, '0,3 5,9 6,15 3,19 0,20') +
    facet(CORAL, '24,42 9,28 6,19 9,12 16,10 24,16 32,10 39,12 42,19 39,28', 0, [24, 25]) +
    facet(GOLD, '24,34 17,27 16,22 19,19 24,22 29,19 32,22 31,27', 0, [24, 26]) +
    glint(14, 17, 0.9),
  lamp: () =>
    P(IRON[0], band(24, 10, 4, 6.5, 180, 360)) +
    sym(IRON, 24, '0,9 7,9 10,14 0,14') +
    sym(SEA, 24, '0,14 10,14 12,19 12,30 10,34 0,34') +
    facet(['#fffbe0', '#ffffff', '#ffd86a'], reg(24, 24, 4.5, 6), 0) +
    P(IRON[2], bar(18, 14, 18, 34, 2.2)) + P(IRON[2], bar(30, 14, 30, 34, 2.2)) +
    sym(IRON, 24, '0,33 13,33 14,39 12,41 0,41') +
    sym(GOLD, 24, '0,33 13,33 13.3,35 0,35'),
  sail: () =>
    P(WOOD[0], '22.5,3 25.5,3 25.5,45 22.5,45') +
    sym(FOAM, 24, '0,10 16,10 19,22 17,35 0,36') +
    P(FOAM[2], '43,22 41,35 30,35.5') +
    sym(CORAL, 24, '0,19 18.3,19 18.9,24 0,24') +
    P(WOOD[2], '6,8 42,8 42,11 6,11') + P(WOOD[2], '7,34 41,34 41,37 7,37') +
    P(CORAL[0], '25.5,2 33,4.5 25.5,7'),
  lantern: () =>
    ring(GOLD[2], 24, 5.5, 3.2, 1.7) +
    sym(WARM, 24, '0,15 9,15 9,35 0,35') +
    sym(FLAME, 24, '0,18 3.5,24 4,29 2.5,32 0,32') +
    sym(GOLD, 24, '0,8 4,8 13,15 13,17 0,17') +
    P(GOLD[1], '14,16 16.5,16 16.5,35 14,35') + P(GOLD[2], '31.5,16 34,16 34,35 31.5,35') +
    sym(GOLD, 24, '0,34 12,34 12,38 8,41 0,41') +
    glint(19.5, 20, 0.7),
  divingbell: () =>
    ring(IRON[1], 24, 4.5, 2.6, 1.4) +
    sym(IRON, 24, '0,8 7,8 12,12 14,19 15,34 17,38 17,41 0,41') +
    sym([GOLD[2], GOLD[0], GOLD[2]], 24, '0,36 15.6,36 17,38 17,41 0,41') +
    facet(GOLD, reg(24, 23, 8.5, 8, -67.5), 0.7) +
    facet(SEA, reg(24, 23, 6, 8, -67.5), 0.4) +
    O(GOLD[1], 13, 30, 1.2) + O(GOLD[1], 35, 30, 1.2) +
    glint(22, 21, 0.7),
  feather: () =>
    G(
      'rotate(35 24 24)',
      sym(FOAM, 24, '0,3 6,10 7.5,19 5,21 7.5,24 6,33 0,42'),
      sym(IRON, 24, '0,3 6,10 6.6,13 0,11'),
      P(SAND[2], bar(24, 9, 24, 47, 1.8)),
    ),
  pearl: () =>
    sym(SAND, 24, '0,30 9,30 16,33 18,37 15,41 0,42') +
    P(SAND[2], bar(24, 33, 24, 42, 1.3)) + P(SAND[2], bar(23, 33, 14, 40, 1.3)) + P(SAND[2], bar(25, 33, 34, 40, 1.3)) +
    facet(PEARL, reg(24, 21, 12, 10, -90), 0.55) +
    glint(20, 16, 1.1),
  tooth: () =>
    P(WOOD[2], bar(21, 5, 7, 2, 1.6)) + P(WOOD[2], bar(27, 5, 41, 2, 1.6)) +
    ring(WOOD[2], 24, 6.5, 3.6, 1.8) +
    P(IVORY[0], '8,13 40,13 37,18 34,25 30,33 27,40 25,44 22,38 18,30 14,23 11,18') +
    P(IVORY[1], '8,13 24,13 25,44 22,38 18,30 14,23 11,18') +
    P(IVORY[2], '40,13 37,18 34,25 30,33 27,40 25,44 26,36 30,27 34,19') +
    sym(SAND, 24, '0,10 9,10 16,11 17,14 0,16') +
    glint(18, 20, 0.8),
  shell: () =>
    facet(LEAF, reg(24, 6, 4.2, 6, -90), 0) +
    P(LEAF[1], ell(11, 13, 5, 3, -40)) + P(LEAF[0], ell(37, 13, 5, 3, 40)) +
    P(LEAF[0], ell(12, 36, 4.5, 2.8, 40)) + P(LEAF[2], ell(36, 36, 4.5, 2.8, -40)) +
    facet(pal('#3fa434', 0.4, 0.3), '24,9 34,12 39,21 38,31 31,38 17,38 10,31 9,21 14,12', 0.62, [24, 24]) +
    facet(SAND, reg(24, 23.5, 6.5, 6, -90), 0) +
    glint(17, 15, 0.8),
  coal: () =>
    facet(COAL, '15,11 30,8 40,17 41,31 32,40 15,40 7,30 8,18', 0, [24, 24]) +
    P(FLAME[0], bar(20, 13, 24, 21, 2.2)) + P(FLAME[0], bar(24, 21, 19, 28, 2.2)) +
    P(FLAME[0], bar(19, 28, 23, 35, 2.2)) + P(FLAME[0], bar(24, 21, 33, 25, 2.2)) +
    P(GOLD[0], bar(33, 25, 36, 32, 2)) +
    O(GOLD[1], 24, 21, 1.8),
  bead: () =>
    P(WOOD[2], bar(4, 25, 44, 25, 2.4)) +
    facet(WOOD, reg(6, 25, 3, 6), 0) + facet(WOOD, reg(42, 25, 3, 6), 0) +
    facet(STORM, reg(24, 25, 13, 12, -90), 0.55) +
    P(W, '25.5,16 19.5,26 24,26 21.5,34 28.5,23.5 24.5,23.5 27.5,16'),
  knot: () =>
    P(LEAF[2], '22,24 14,42 19,43 25,28') + P(LEAF[0], '26,24 34,42 29,43 23,28') +
    D(LEAF[1], pd(ell(15, 18, 10, 7, -20)) + pd(ell(15, 18, 5, 2.8, -20)), true) +
    D(LEAF[0], pd(ell(33, 18, 10, 7, 20)) + pd(ell(33, 18, 5, 2.8, 20)), true) +
    facet(LEAF, reg(24, 22, 5.5, 6, -90), 0),
  drop: () =>
    sym(MOON, 24, '0,5 5,13 10,21 12,28 11,34 7,39 0,42') +
    P(MOON[2], '35.7,31 35,34 31,39 24,42 24,39.5 30,36.5 33.6,31') +
    glint(19, 25, 1.1),
  pincer: () => {
    // two tapered jaws curling round a gap at (31, 17), on an oval palm
    const jaw = (a0: number, a1: number, f: number): Pt[] => {
      const o: Pt[] = [];
      const i: Pt[] = [];
      for (let k = 0; k <= 16; k++) {
        const t = k / 16;
        const a = a0 + (a1 - a0) * t;
        o.push(polar(30, 16, 6 + 9 * (1 - t ** 1.5) * f, a));
        i.push(polar(30, 16, 6, a));
      }
      return [...o, ...i.reverse()];
    };
    const teeth = [205, 245, 60, 20].map((t) => P(GOLD[0], [polar(30, 16, 6.3, t - 10), polar(30, 16, 3.8, t), polar(30, 16, 6.3, t + 10)])).join('');
    return facet(GOLD, '3,45 4,37 12,40 9,45', 0) + facet(GOLD, ell(17, 32, 11.5, 9, -45, 12), 0) +
      P(GOLD[0], jaw(140, 292, 1)) + P(GOLD[1], jaw(140, 292, 0.55).slice(0, 17).concat(jaw(140, 292, 1).slice(0, 17).reverse())) +
      P(GOLD[0], jaw(130, -18, 1)) + P(GOLD[2], jaw(130, -18, 0.55).slice(0, 17).concat(jaw(130, -18, 1).slice(0, 17).reverse())) +
      teeth + glint(14, 27, 1);
  },
  locket: () =>
    P(GOLD[2], bar(22, 10, 9, 4, 1.4)) + P(GOLD[2], bar(26, 10, 39, 4, 1.4)) +
    ring(GOLD[0], 24, 11, 3, 1.6) +
    facet(GOLD, reg(24, 28, 12, 10, -90, 14), 0.72) +
    facet(VIOLET, reg(24, 28, 5, 6, -90, 6), 0) +
    glint(19, 21, 0.9),
  lure: () =>
    P(INK[1], band(32, 40, 22, 25, 180, 262)) +
    ring(STORM[2], 29, 13, 10, 1.6) +
    P(IRON[1], bar(33.5, 18, 33.5, 32, 2.6)) +
    P(IRON[1], band(29, 32, 3, 5.6, 0, 180)) + P(IRON[1], '23.4,32 26,32 23.4,26') +
    facet(['#fff2a0', '#ffffff', '#ffc83a'], reg(29, 13, 6.5, 8), 0) +
    glint(27, 11, 0.6),
  scale: () => {
    const s: Pt[] = [[7, 19], [12, 9], [24, 4], [36, 9], [41, 19], ...arc(24, 22, 17, 10, 170)];
    const l: Pt[] = [[24, 4], [12, 9], [7, 19], ...arc(24, 22, 17, 170, 90)];
    const rows: Pt[] = [[18, 13], [30, 13], [12, 22], [24, 22], [36, 22], [18, 31], [30, 31]];
    return P(SCALE[0], s) + P(SCALE[1], l) + P(SEA[0], band(24, 22, 14.5, 17, 100, 170)) + P(SCALE[2], band(24, 22, 14.5, 17, 10, 80)) +
      rows.map(([x, y]) => P(SCALE[2], band(x, y, 4.4, 6, 10, 170))).join('') + glint(14, 13, 0.9);
  },
  coconut: () =>
    facet(NUT, reg(24, 29, 15, 9, -90), 0, [24, 29]) +
    P(FOAM[1], ell(24, 18, 10, 4)) + P(SEA[1], ell(24, 18, 7, 2.6)) +
    P(CORAL[0], bar(27, 18, 33, 5, 2.6)) + P(CORAL[0], bar(33, 5, 39, 5, 2.6)) +
    glint(15, 27, 0.8),
  fish: () =>
    P(CORAL[2], '17,15 25,7 29,14') +
    facet(CORAL, '36,24 44,15 42,24 44,33', 0) +
    facet(CORAL, '5,24 13,15 25,12 35,17 38,24 35,31 25,35 13,33', 0, [22, 24]) +
    P(GRILL, bar(19, 15, 15, 31, 2.4)) + P(GRILL, bar(26, 13.5, 22, 33.5, 2.4)) + P(GRILL, bar(33, 17, 29, 31, 2.4)) +
    O(FOAM[1], 11, 21, 2.2) + O(INK[0], 11, 21, 1.1),
  fizz: () =>
    sym(GLASS, 24, '0,8 4,8 4,15 10,21 11,25 11,40 9,43 0,43') +
    sym(GOLD, 24, '0,25 9.5,25 9.5,39 8,41 0,41') +
    sym(WOOD, 24, '0,3 4.5,3 4.5,9 0,9') +
    O(FOAM[1], 21, 31, 1.6) + O(FOAM[1], 27, 35, 1.3) + O(FOAM[1], 26, 28.5, 1) +
    glint(19, 19, 0.8),
  bubble: () =>
    facet(LEAF, '12,44 8,33 10,22 15,30 17,44', 0) +
    facet(LEAF, '18,44 17,28 22,14 27,26 26,44', 0) +
    facet(LEAF, '26,44 29,32 36,27 35,36 32,44', 0) +
    facet(STORM, reg(33, 12, 6.5, 8), 0.5) +
    facet(STORM, reg(41, 23, 3.5, 8), 0.5) +
    glint(31, 10, 0.7),
  plank: () =>
    G(
      'rotate(-30 24 24)',
      P(WOOD[0], '5,19 9,15 40,16 43,20 42,30 39,33 7,32 4,28'),
      P(WOOD[1], '5,19 9,15 40,16 43,20'),
      P(WOOD[2], '4,28 42,30 39,33 7,32'),
      P(WOOD[2], bar(13, 22, 30, 22.5, 1.3)),
      P(WOOD[2], bar(18, 26.5, 35, 26, 1.3)),
      O(IRON[0], 9, 24, 1.6),
      O(IRON[0], 38.5, 24.5, 1.6),
    ),
  cloth: () =>
    P(SAND[2], '27,35 38,35 43,43 31,43') +
    P(SAND[0], '12,12 37,12 37,36 12,36') +
    P(SAND[1], '12,12 37,12 37,17 12,17') +
    P(SAND[2], '12,31 37,31 37,36 12,36') +
    P(CORAL[0], '12,22 37,22 37,26 12,26') +
    P(WOOD[2], '18,11 21,11 21,37 18,37') + P(WOOD[2], '29,11 32,11 32,37 29,37') +
    P(SAND[1], ell(12, 24, 7, 12)) +
    D(SAND[2], pd(ell(12, 24, 5, 8.6)) + pd(ell(12, 24, 3.2, 5.8)), true) +
    O(SAND[2], 12, 24, 1.5),
  crabshell: () =>
    P(CORAL[0], bar(19, 12, 17, 6, 2.2)) + P(CORAL[0], bar(29, 12, 31, 6, 2.2)) +
    O(INK[0], 17, 6, 2.4) + O(INK[0], 31, 6, 2.4) +
    P(CORAL[2], '9,18 3,15 8,23') + P(CORAL[2], '8,26 3,28 9,30') +
    P(CORAL[2], '39,18 45,15 40,23') + P(CORAL[2], '40,26 45,28 39,30') +
    facet(CORAL, '6,22 12,13 24,9 36,13 42,22 38,33 24,39 10,33', 0.55) +
    O(SAND[1], 19, 24, 1.6) + O(SAND[1], 29, 24, 1.6) +
    glint(15, 17, 0.8),
  coral: () =>
    limb(CORAL[1], 24, 30, 14, 22, 5) + limb(CORAL[1], 14, 22, 11, 12, 4.5) + limb(CORAL[1], 14, 22, 7, 20, 3.5) +
    limb(CORAL[2], 24, 28, 34, 18, 5) + limb(CORAL[2], 34, 18, 37, 9, 4.5) + limb(CORAL[2], 34, 18, 41, 19, 3.5) +
    limb(CORAL[0], 24, 40, 24, 24, 6) + limb(CORAL[0], 24, 24, 23, 8, 4.5) +
    sym(SAND, 24, '0,36 7,36 12,41 12,44 0,44'),
  glass: () =>
    G('rotate(-30 24 40)', sym(STORM, 24, '0,13 5,18 5,40 0,42')) +
    G('rotate(32 24 40)', sym(STORM, 24, '0,17 4,21 4,40 0,42')) +
    sym(STORM, 24, '0,4 6,10 6,38 0,41') +
    P(VIOLET[0], '25,14 21,22 24,22 22,29 27,20 24,20 26,14') +
    sym(SAND, 24, '0,35 10,36 17,41 18,44 0,44') +
    glint(21, 12, 0.8),
  obsidian: () =>
    facet(OBSID, '12,13 25,5 38,13 43,29 31,42 14,40 6,26', 0, [22, 22]) +
    P(OBSID[1], '22,22 25,5 29,8') +
    glint(16, 16, 0.9),
  glowcap: () =>
    sym(SAND, 24, '0,22 4,22 5,36 7,41 0,41') +
    sym(VIOLET, 24, '0,7 8,8 14,12 18,19 18,22 16,24 0,24') +
    O(STORM[1], 18, 15, 2) + O(STORM[1], 27, 12.5, 1.6) + O(STORM[1], 33, 19, 1.8) +
    P(STORM[0], reg(8, 10, 2.5, 4)) + P(STORM[0], reg(40, 32, 2.5, 4)) + P(STORM[0], reg(10, 35, 2, 4)),
  rope: () => {
    const eb = (cy: number, rx: number, a0: number, a1: number, w = 5.4): Pt[] => {
      const o: Pt[] = [];
      const i: Pt[] = [];
      for (let k = 0; k <= 24; k++) {
        const a = rad(a0 + ((a1 - a0) * k) / 24);
        o.push([24 + rx * Math.cos(a), cy + rx * 0.45 * Math.sin(a)]);
        i.push([24 + (rx - w) * Math.cos(a), cy + (rx * 0.45 - w * 0.55) * Math.sin(a)]);
      }
      return [...o, ...i.reverse()];
    };
    let s = P(GHOST[0], bar(38, 35, 41, 42, 5)) + P(GHOST[1], '38,41 44,40.5 43.5,45 39,45');
    for (const [y, rx] of [[32, 19], [25.5, 15.5], [19.5, 12]]) {
      s += P(GHOST[0], eb(y, rx, 0, 360)) + P(GHOST[1], eb(y, rx, 175, 290)) + P(GHOST[2], eb(y, rx, 15, 100));
      for (let a = 15; a < 175; a += 18) {
        const [p, q] = [polar(0, 0, 1, a), polar(0, 0, 1, a + 9)];
        s += P(GHOST[2], bar(24 + (rx - 4.8) * p[0], y + (rx * 0.45 - 2.6) * p[1], 24 + rx * q[0], y + rx * 0.45 * q[1], 1.2));
      }
    }
    return s;
  },
  ...FIT_ART,
};

// ---------------------------------------------------------------- skill icons

const SKILL_ART: Record<string, () => string> = {
  slash: () =>
    P(SEA[0], swoosh(24, 31, 21, 10, 195, 345)) + P(FOAM[1], swoosh(24, 31, 21, 5.5, 205, 335)) + swordAt(20, 30, 45, 0.55),
  whirl: () =>
    P(SEA[0], swoosh(24, 24, 20, 8, 0, 130, true)) +
    P(SEA[0], swoosh(24, 24, 20, 8, 120, 250, true)) +
    P(SEA[0], swoosh(24, 24, 20, 8, 240, 370, true)) +
    P(FOAM[1], swoosh(24, 24, 20, 4, 20, 130, true)) +
    P(FOAM[1], swoosh(24, 24, 20, 4, 140, 250, true)) +
    P(FOAM[1], swoosh(24, 24, 20, 4, 260, 370, true)) +
    swordAt(24, 24, 45, 0.48),
  heavy: () =>
    P(SEA[0], swoosh(20, 24, 19, 9, 190, 375)) + P(FOAM[1], swoosh(20, 24, 19, 4.5, 200, 370)) +
    P(GOLD[0], star(38, 37, 8, 3, 8, -90)) +
    swordAt(27, 28, 130, 0.56),
  thrust: () =>
    P(FOAM[2], bar(3, 15, 15, 15, 2.6)) + P(FOAM[1], bar(5, 24, 12, 24, 2.6)) + P(FOAM[2], bar(3, 33, 15, 33, 2.6)) +
    swordAt(25, 24, 90, 0.56) +
    P(GOLD[0], star(41.5, 24, 5.5, 2, 4, 0)),
  wave: () =>
    P(BLUE[0], ribbon(4, 44, 38, 1.5, 6, 3)) +
    D(SEA[0], 'M4 42 V30 C4 16 16 6 29 6 C39 6 45 13 44 21 C44 25 41 27 38 26 C40 22 37 17 32 18 C27 19 25 25 28 30 C31 35 38 36 44 34 V42 Z') +
    D(SEA[1], 'M4 42 V30 C4 16 16 6 29 6 C22 9 14 16 12 28 C11 34 13 39 16 42 Z') +
    P(FOAM[1], swoosh(29, 19, 13, 4, 200, 375)) +
    O(FOAM[1], 41, 31, 1.6) + O(FOAM[1], 7, 12, 1.4),
  anchordrop: () =>
    P(FOAM[1], bar(13, 4, 13, 15, 2.4)) + P(FOAM[1], bar(35, 4, 35, 15, 2.4)) + P(FOAM[2], bar(24, 2, 24, 8, 2.4)) +
    [195, 225, 315, 345].map((a) => P(GOLD[0], bar(...polar(24, 40, 13, a), ...polar(24, 40, 20, a), 2.6))).join('') +
    P(SAND[2], '6,41 42,41 44,44 4,44') +
    G('translate(24 22) scale(.74) translate(-24 -24)', anchorArt(IRON)),
  bolt: () =>
    P(VIOLET[0], move('28,4 12,26 22,26 17,44 37,19 26,19 33,4', 2.5, 2)) +
    P(STORM[0], '28,4 12,26 22,26 17,44 37,19 26,19 33,4') +
    P(STORM[1], '28,4 12,26 22,26 33,4') +
    glint(26, 11, 0.8),
};

// ---------------------------------------------------------------- ui glyphs (currentColor)

const U = (...ds: string[]) => ds.map((d) => `<path d="${d}"/>`).join('');
const X = (...ds: string[]) => `<path fill-rule="evenodd" d="${ds.join('')}"/>`;
const UP_ARROW = '24,5 41,23 31,23 31,43 17,43 17,23 7,23';
const speaker = pd('5,18 13,18 24,9 24,39 13,30 5,30');
const arcArrow = (cx: number, cy: number, r0: number, r1: number, a0: number, a1: number) => {
  const m = (r0 + r1) / 2;
  return pd(band(cx, cy, r0, r1, a0, a1)) + pd([polar(cx, cy, m - 7, a1), polar(cx, cy, m + 7, a1), polar(cx, cy, m, a1 + 28)]);
};
const anchorGlyph = () =>
  X(cd(24, 9, 5.5), cd(24, 9, 2.6)) +
  U(rr(12, 15, 24, 4.5, 2), rr(21.5, 13, 5, 26, 1), pd(band(24, 21, 13, 17.5, 12, 168)), pd('8,14 14,27 3.5,28'), pd('40,14 44.5,28 34,27'), pd('20,36 28,36 24,42'));

const UI_ART: Record<string, () => string> = {
  'ui-jump': () => U(pd('24,4 39,19 32,19 24,11 16,19 9,19'), pd('24,15 39,30 32,30 24,22 16,30 9,30'), rr(8, 37, 32, 5, 2.5)),
  'ui-dodge': () => U(pd('18,19 26,19 26,10 43,24 26,38 26,29 18,29'), rr(4, 12, 11, 4, 2), rr(2, 22, 13, 4, 2), rr(4, 32, 11, 4, 2)),
  'ui-aim': () => X(cd(24, 24, 14), cd(24, 24, 10.5)) + U(rr(22, 3, 4, 12, 2), rr(22, 33, 4, 12, 2), rr(3, 22, 12, 4, 2), rr(33, 22, 12, 4, 2), cd(24, 24, 2.6)),
  'ui-holster': () =>
    U(rr(6, 8, 32, 8, 2), pd('34,8 37,3.5 40,5.5 38,9'), pd('27,14 37,14 41,32 31,34'), pd(band(23, 15, 2.5, 5, 0, 180)), pd('8,21 16,21 16,31 21,31 12,42 3,31 8,31')),
  'ui-fire': () => X(pd(star(24, 24, 20, 9.5, 8, -90)), cd(24, 24, 5)),
  'ui-barrel-air': () => U(pd('7,9 26,9 33,13.5 26,18 7,18'), cd(15, 33, 7), cd(25, 29, 9), cd(35, 34, 6), rr(8, 32, 33, 9, 4.5)),
  'ui-barrel-water': () => U(pd('7,10 26,10 33,14.5 26,19 7,19'), pd(ribbon(4, 44, 28, 2.5, 4, 3)), pd(ribbon(8, 40, 37, 2.5, 4, 2.5))),
  'ui-interact': () => U(rr(12, 22, 23, 21, 7), rr(12, 10, 5, 22, 2.5), rr(18.5, 5, 5, 24, 2.5), rr(25, 6, 5, 23, 2.5), rr(31.5, 10, 5, 20, 2.5), pd(bar(14, 34, 5, 25, 5.5))),
  'ui-talk': () => X(rr(4, 7, 40, 27, 10), cd(15, 20.5, 3), cd(24, 20.5, 3), cd(33, 20.5, 3)) + U(pd('11,31 22,31 9,43')),
  'ui-whistle': () =>
    X(cd(29, 29, 13), pd('25.5,17 33,17 33,21.5 25.5,21.5')) + U(rr(4, 16, 24, 9, 2), pd(bar(33, 11, 35, 4, 3)), pd(bar(39, 14, 44, 9, 3)), pd(bar(26, 11, 25, 5, 3))),
  'ui-bag': () => X(rr(8, 13, 32, 31, 8), rr(8, 23, 32, 2.6, 0), rr(15, 31, 18, 8, 2)) + U(pd(band(24, 13, 4, 7.5, 180, 360)), rr(21.5, 21, 5, 7, 1.5)),
  'ui-map': () => X(pd('4,11 16,7 16,37 4,41'), pd('18,7 30,11 30,41 18,37'), pd('32,11 44,7 44,37 32,41')),
  'ui-journal': () => X(rr(10, 4, 29, 36, 3), rr(15, 4, 2, 36, 0), rr(21, 11, 13, 5, 1)) + U(pd('27,38 34,38 34,45 30.5,42 27,45')),
  'ui-settings': () => {
    const p: Pt[] = [];
    for (let i = 0; i < 8; i++) {
      const a = i * 45;
      p.push(polar(24, 24, 14.5, a - 17), polar(24, 24, 20, a - 9), polar(24, 24, 20, a + 9), polar(24, 24, 14.5, a + 17));
    }
    return X(pd(p), cd(24, 24, 6.5));
  },
  'ui-close': () => U(pd(bar(10, 10, 38, 38, 7)), pd(bar(38, 10, 10, 38, 7))),
  'ui-check': () => U(pd('5,25 11,19 19,27 37,9 43,15 19,39')),
  'ui-lock': () => U(pd(band(24, 21, 8, 12.5, 180, 360)), rr(11.5, 20, 4.5, 4, 0), rr(32, 20, 4.5, 4, 0)) + X(rr(9, 21, 30, 22, 4), cd(24, 30, 3.2), pd('22.5,31 25.5,31 26.5,38 21.5,38')),
  'ui-up': () => U(pd(UP_ARROW)),
  'ui-down': () => U(pd(toPts(UP_ARROW).map(([x, y]): Pt => [x, 48 - y]))),
  'ui-swap': () => U(arcArrow(24, 24, 11, 16.5, 190, 320), arcArrow(24, 24, 11, 16.5, 10, 140)),
  'ui-heart': () => U('M24 42 L8 26 C2 20 4 9 13 8 C18 7.5 22 10 24 14 C26 10 30 7.5 35 8 C44 9 46 20 40 26 Z'),
  'ui-breath': () => X(cd(17, 29, 11), cd(17, 29, 7.5)) + X(cd(34, 14, 7), cd(34, 14, 4.2)) + X(cd(36, 35, 5), cd(36, 35, 2.5)),
  'ui-star': () => U(pd(star(24, 25.5, 21, 9, 5))),
  'ui-skull': () => X(cd(24, 20, 16), cd(17.5, 21, 4.6), cd(30.5, 21, 4.6), pd('24,26 21,31 27,31')) + X(rr(15, 33, 18, 10, 3), rr(19.8, 37, 2, 6, 0), rr(26.2, 37, 2, 6, 0)),
  'ui-dollar': () => X(cd(24, 24, 20), ...[0, 1, 2, 3, 4].map((i) => pd(ell(...polar(24, 24, 9.5, -90 + 72 * i), 2.6, 6, 72 * i)))),
  'ui-quest': () => X(pd('24,2 46,24 24,46 2,24'), pd('20.5,11 27.5,11 26,28 22,28'), cd(24, 34, 3)),
  'ui-quest-done': () => {
    const [h, d] = qmark(24, 21, 0.75);
    return X(pd('24,2 46,24 24,46 2,24'), pd(h), pd(d));
  },
  'ui-compass': () => X(cd(24, 24, 20), cd(24, 24, 16)) + G('rotate(40 24 24)', U(pd('24,8 30,23 18,23'), pd('19,26 29,26 24,40'))),
  'ui-sound': () => U(speaker, pd(band(25, 24, 6, 9.5, -45, 45)), pd(band(25, 24, 13, 16.5, -50, 50))),
  'ui-mute': () => U(speaker, pd(bar(29, 17, 43, 31, 4)), pd(bar(43, 17, 29, 31, 4))),
  'ui-music': () => U(pd(ell(13, 36, 6, 4.5, -20)), pd(ell(33, 32, 6, 4.5, -20)), rr(16, 10, 3.5, 26, 0), rr(36, 6, 3.5, 26, 0), pd('16,8 39.5,3 39.5,9.5 16,14.5')),
  'ui-sail': () => U(pd('5,32 43,32 37,41 11,41'), rr(23, 4, 3, 28, 0), pd('27.5,5 41,29 27.5,29'), pd('21.5,9 21.5,29 8,29')),
  'ui-dive': () => U(pd('18,3 30,3 30,14 37,14 24,27 11,14 18,14'), pd(ribbon(4, 44, 32, 2.5, 4, 3)), pd(ribbon(8, 40, 40, 2, 3.5, 2.5))),
  'ui-target': () =>
    U(pd('4,4 17,4 17,9 9,9 9,17 4,17'), pd(mirX('4,4 17,4 17,9 9,9 9,17 4,17')), pd('4,44 17,44 17,39 9,39 9,31 4,31'), pd(mirX('4,44 17,44 17,39 9,39 9,31 4,31')), pd('24,15 33,24 24,33 15,24')),
  'ui-camera': () => X(rr(4, 14, 40, 27, 5), cd(24, 27, 9), rr(35, 18, 4, 3, 1)) + U(pd('15,15 19,8 29,8 33,15'), cd(24, 27, 5.5)),
  'ui-save': () => X(pd('5,5 37,5 43,11 43,43 5,43'), pd('13,5 33,5 33,17 13,17'), rr(11, 25, 26, 14, 2)) + U(rr(26, 8, 4, 6, 0)),
  'ui-home': () => X(pd('24,5 45,39 3,39'), pd('24,22 31,39 17,39')) + U(rr(2, 40.5, 44, 3.5, 1.7)),
  'ui-anchor': anchorGlyph,
  'ui-chevron': () => U(pd('15,5 34,24 15,43 9,37 22,24 9,11')),
  'ui-plus': () => U(rr(20.5, 6, 7, 36, 2.5), rr(6, 20.5, 36, 7, 2.5)),
  'ui-clock': () => X(cd(24, 24, 20), cd(24, 24, 15.5)) + U(rr(22, 12.5, 4, 13.5, 2)) + G('rotate(120 24 24)', U(rr(22, 15, 4, 11, 2))),
  'ui-minus': () => U(rr(6, 20.5, 36, 7, 2.5)),
  'ui-potion': () => X(cd(24, 30, 14), cd(24, 30, 10.5)) + U(rr(19, 9, 10, 9, 1), rr(16.5, 3, 15, 6, 2), pd([...arc(24, 30, 8, 0, 180)])),
};

// ---------------------------------------------------------------- unknown + api

const unknownArt = () => {
  const [h, d] = qmark(24, 21, 0.62);
  return facet(VIOLET, '24,4 40,16 40,32 24,44 8,32 8,16', 0, [24, 24]) + P(W, h) + P(W, d);
};

export const ICON_GROUPS = {
  items: Object.keys(ITEM_ART),
  skills: Object.keys(SKILL_ART),
  ui: Object.keys(UI_ART),
} as const;

export const ICON_NAMES: readonly string[] = [...ICON_GROUPS.items, ...ICON_GROUPS.skills, ...ICON_GROUPS.ui, 'unknown'];

const cache = new Map<string, string>();

/** Inline SVG markup (a complete <svg> element, viewBox 0 0 48 48, no width/height attrs, class "ic") for a named icon. Unknown names return the 'unknown' icon. */
export function icon(name: string): string {
  const hit = cache.get(name);
  if (hit) return hit;
  const ui = Object.hasOwn(UI_ART, name);
  const art = ui ? UI_ART[name] : Object.hasOwn(ITEM_ART, name) ? ITEM_ART[name] : Object.hasOwn(SKILL_ART, name) ? SKILL_ART[name] : unknownArt;
  const body = art();
  const svg = `<svg class="ic" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"${ui ? ' fill="currentColor"' : ''}>${body}</svg>`;
  cache.set(name, svg);
  return svg;
}

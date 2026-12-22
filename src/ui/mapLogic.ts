// The map's rules: the fog of discovery, the view (pan, pinch, wheel), what a place's label says
// (a name and its level band in con colours, or a rumour), and the legend. Pure: panels.ts draws.

export type Realm = 'surface' | 'sea' | 'deep';
/** the charted cube: -HALF..HALF metres on x and z */
export const HALF = 250;

// ---------------------------------------------------------------- the fog of discovery
export const FOG_KEY = 'driftwood-fog-v3'; // older ones went with their saves (systems.ts LEGACY_KEYS)
/** cells across the charted cube (about 7.8 m each) */
export const FOG_N = 64;
/** how far round the hero the fog lifts as they go (m) */
export const SIGHT = 42;

/** Where the hero has been, per layer: the sea and the surface share one sheet, the Dry Deep has its own. */
export class Fog {
  readonly up = new Uint8Array(FOG_N * FOG_N);
  readonly deep = new Uint8Array(FOG_N * FOG_N);
  /** bumped on every change (the map redraws its fog picture when it moves) */
  rev = 0;
  sheet(realm: Realm): Uint8Array { return realm === 'deep' ? this.deep : this.up; }
  /** Lift the fog in a circle. True if any cell opened. */
  reveal(realm: Realm, x: number, z: number, r: number): boolean {
    const s = this.sheet(realm), c = (2 * HALF) / FOG_N;
    const i0 = Math.max(0, Math.floor((x - r + HALF) / c)), i1 = Math.min(FOG_N - 1, Math.floor((x + r + HALF) / c));
    const j0 = Math.max(0, Math.floor((z - r + HALF) / c)), j1 = Math.min(FOG_N - 1, Math.floor((z + r + HALF) / c));
    let opened = false;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const cx = -HALF + (i + 0.5) * c, cz = -HALF + (j + 0.5) * c;
      if ((cx - x) ** 2 + (cz - z) ** 2 <= r * r && !s[j * FOG_N + i]) { s[j * FOG_N + i] = 1; opened = true; }
    }
    if (opened) this.rev++;
    return opened;
  }
  /** Is the point charted? */
  open(realm: Realm, x: number, z: number): boolean {
    const c = (2 * HALF) / FOG_N, i = Math.floor((x + HALF) / c), j = Math.floor((z + HALF) / c);
    if (i < 0 || j < 0 || i >= FOG_N || j >= FOG_N) return false;
    return this.sheet(realm)[j * FOG_N + i] === 1;
  }
  /** share of the sheet charted, 0..1 */
  /** the charted cells' bounds in metres [x0, z0, x1, z1], or null when nothing is */
  bounds(realm: Realm): [number, number, number, number] | null {
    const s = this.sheet(realm), c = (2 * HALF) / FOG_N;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let j = 0; j < FOG_N; j++) for (let i = 0; i < FOG_N; i++) if (s[j * FOG_N + i]) {
      x0 = Math.min(x0, -HALF + i * c); x1 = Math.max(x1, -HALF + (i + 1) * c); z0 = Math.min(z0, -HALF + j * c); z1 = Math.max(z1, -HALF + (j + 1) * c);
    }
    return x0 === Infinity ? null : [x0, z0, x1, z1];
  }
  charted(realm: Realm): number { const s = this.sheet(realm); let n = 0; for (const v of s) n += v; return n / s.length; }
  save(): string { return JSON.stringify({ v: 1, up: pack(this.up), deep: pack(this.deep) }); }
  load(raw: string | null): void {
    if (!raw) return;
    try {
      const o = JSON.parse(raw) as { v?: number; up?: string; deep?: string };
      if (o.v !== 1) return;
      if (o.up) unpack(o.up, this.up);
      if (o.deep) unpack(o.deep, this.deep);
      this.rev++;
    } catch { /* a broken record charts nothing */ }
  }
}
/** a sheet as hex, 4 cells a digit */
function pack(s: Uint8Array): string {
  let out = '';
  for (let i = 0; i < s.length; i += 4) out += ((s[i] | (s[i + 1] << 1) | (s[i + 2] << 2) | (s[i + 3] << 3)) & 15).toString(16);
  return out;
}
function unpack(hex: string, s: Uint8Array): void {
  for (let k = 0; k < hex.length && k * 4 < s.length; k++) {
    const v = parseInt(hex[k], 16) || 0;
    for (let b = 0; b < 4; b++) s[k * 4 + b] = (v >> b) & 1;
  }
}

// ---------------------------------------------------------------- the view
export interface View { cx: number; cz: number; zoom: number }
export const ZOOM_MIN = 1, ZOOM_MAX = 6;
/** px per metre at zoom 1: the cube covers the pane (its long side), so the chart always fills it; the short side pans */
export const fitScale = (w: number, h: number): number => Math.max(w, h) / (2 * HALF);
/** Keep the zoom in range and the cube on screen (no panning off into empty sea). */
export function clampView(v: View, w: number, h: number): View {
  const zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, v.zoom)), k = fitScale(w, h) * zoom;
  const lim = (half: number) => Math.max(0, HALF - half / k);
  const lx = lim(w / 2), lz = lim(h / 2);
  return { zoom, cx: Math.max(-lx, Math.min(lx, v.cx)), cz: Math.max(-lz, Math.min(lz, v.cz)) };
}
/** The view that fits a box of the world (what has been explored, and the hero) to the pane, with a margin. */
export function fitView(b: readonly [number, number, number, number], w: number, h: number, pad = 48): View {
  const bw = Math.max(60, b[2] - b[0]), bh = Math.max(60, b[3] - b[1]);
  const zoom = Math.min((w - pad * 2) / bw, (h - pad * 2) / bh) / fitScale(w, h);
  return clampView({ cx: (b[0] + b[2]) / 2, cz: (b[1] + b[3]) / 2, zoom }, w, h);
}
/** the least (m) a map opens on, along the pane's short side: closer in than an isle and its neighbours the chart is a blur */
export const OPEN_SPAN = 280;
/** The view a map opens on: all of `all` if the pane can show it, else at least `must` (the hero and the goal). */
export function openView(all: Box4, must: Box4, w: number, h: number): View {
  const far = Math.min(w, h) / OPEN_SPAN / fitScale(w, h);
  const fit = (b: Box4): View => { const f = fitView(b, w, h); return f.zoom <= far ? f : clampView({ cx: (b[0] + b[2]) / 2, cz: (b[1] + b[3]) / 2, zoom: far }, w, h); };
  const v = fit(all), m = 24;
  const [x0, y0] = toScreen(v, w, h, must[0], must[1]), [x1, y1] = toScreen(v, w, h, must[2], must[3]);
  return x0 >= m && y0 >= m && x1 <= w - m && y1 <= h - m ? v : fit(must);
}
type Box4 = readonly [number, number, number, number];
export function toScreen(v: View, w: number, h: number, x: number, z: number): [number, number] {
  const k = fitScale(w, h) * v.zoom;
  return [w / 2 + (x - v.cx) * k, h / 2 + (z - v.cz) * k];
}
export function toWorld(v: View, w: number, h: number, sx: number, sy: number): [number, number] {
  const k = fitScale(w, h) * v.zoom;
  return [v.cx + (sx - w / 2) / k, v.cz + (sy - h / 2) / k];
}
/** Pan by a screen drag. */
export function pan(v: View, w: number, h: number, dx: number, dy: number): View {
  const k = fitScale(w, h) * v.zoom;
  return clampView({ ...v, cx: v.cx - dx / k, cz: v.cz - dy / k }, w, h);
}
/** Zoom by a factor about a screen point, which stays under the finger (or the mouse). */
export function zoomAt(v: View, w: number, h: number, f: number, sx: number, sy: number): View {
  const [wx, wz] = toWorld(v, w, h, sx, sy);
  const zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, v.zoom * f)), k = fitScale(w, h) * zoom;
  return clampView({ zoom, cx: wx - (sx - w / 2) / k, cz: wz - (sy - h / 2) / k }, w, h);
}

// ---------------------------------------------------------------- what a place says
export interface PlaceFacts { name: string; band: readonly [number, number] | null; safe?: boolean; discovered: boolean }
export interface Label { name: string; sub: string; rumour: boolean; con: string | null }
/**
 * A discovered place shows its name and level band; a safe one says so. One not yet found is a
 * rumour: its name, in quotes, with a question, and no band (you hear of places before you see them).
 */
export function placeLabel(p: PlaceFacts, level: number, con: (foe: number, hero: number) => string): Label {
  if (!p.discovered) return { name: `“${p.name}”?`, sub: 'rumoured', rumour: true, con: null };
  if (p.safe) return { name: p.name, sub: 'safe haven', rumour: false, con: null };
  if (!p.band) return { name: p.name, sub: '', rumour: false, con: null };
  const [a, b] = p.band;
  return { name: p.name, sub: a === b ? `Lv ${a}` : `Lv ${a}–${b}`, rumour: false, con: con(Math.round((a + b) / 2), level) };
}

// ---------------------------------------------------------------- the legend
export interface LegendRow { mark: 'you' | 'track' | 'quest' | 'give' | 'turnin' | 'shop' | 'boat' | 'safe' | 'band' | 'rumour' | 'fog' | 'area' | 'height' | 'bell' | 'zip' | 'reef' | 'cross'; text: string }
export function legendFor(realm: Realm): LegendRow[] {
  const rows: LegendRow[] = [
    { mark: 'you', text: 'You' },
    { mark: 'track', text: 'Tracked quest' },
    { mark: 'area', text: 'Somewhere in here' },
    { mark: 'height', text: 'Above you, or below' },
    { mark: 'quest', text: 'Other quests' },
    { mark: 'give', text: 'Someone with a quest' },
    { mark: 'turnin', text: 'A quest to hand in' },
    { mark: 'shop', text: 'Trader' },
  ];
  if (realm !== 'deep') rows.push({ mark: 'boat', text: 'Your boat' }, { mark: 'bell', text: 'Tide bell' }, { mark: 'reef', text: 'Bare at low tide' });
  rows.push({ mark: 'cross', text: 'Worth finding (seen from a view)' });
  if (realm === 'surface') rows.push({ mark: 'zip', text: 'Zipline' });
  rows.push({ mark: 'safe', text: 'Safe haven' }, { mark: 'band', text: 'Foes’ levels, by colour' }, { mark: 'rumour', text: 'A place you have heard of' }, { mark: 'fog', text: 'Not yet explored' });
  return rows;
}

/** Which realm a world point belongs to (the Dry Deep lies under the ceiling at `ceil`). */
export function realmAt(y: number, ceil: number, layer?: string): Realm {
  if (y < ceil - 2) return 'deep';
  return layer === 'sea' ? 'sea' : 'surface';
}

/**
 * Has the hero heard of a place they have not found? Towns and havens everyone talks of; wild
 * places only once the hero is near strong enough for them (the rest stay blank sea until then).
 */
export function heard(p: { band: readonly [number, number] | null; safe?: boolean }, level: number): boolean {
  if (!p.band || p.safe) return true;
  return p.band[0] <= level + 3;
}

/** The Sandpiper as a map glyph (a hull and a sail), on the minimap and the map alike, so the boat is never a guess. */
export function drawBoat(x: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  x.lineJoin = 'round'; x.strokeStyle = '#141a36'; x.lineWidth = Math.max(2, r * 0.32);
  x.beginPath(); x.moveTo(cx - r * 1.1, cy + r * 0.25); x.lineTo(cx + r * 1.1, cy + r * 0.25); x.lineTo(cx + r * 0.7, cy + r * 0.95); x.lineTo(cx - r * 0.7, cy + r * 0.95); x.closePath();
  x.moveTo(cx - r * 0.05, cy - r * 1.25); x.lineTo(cx + r * 0.85, cy + r * 0.1); x.lineTo(cx - r * 0.05, cy + r * 0.1); x.closePath();
  x.stroke();
  x.fillStyle = '#d8aa7a'; x.beginPath(); x.moveTo(cx - r * 1.1, cy + r * 0.25); x.lineTo(cx + r * 1.1, cy + r * 0.25); x.lineTo(cx + r * 0.7, cy + r * 0.95); x.lineTo(cx - r * 0.7, cy + r * 0.95); x.closePath(); x.fill();
  x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(cx - r * 0.05, cy - r * 1.25); x.lineTo(cx + r * 0.85, cy + r * 0.1); x.lineTo(cx - r * 0.05, cy + r * 0.1); x.closePath(); x.fill();
}

/** Under this depth (m) a goal in the sea is a dive, not a wade. */
export const DIVE_DEPTH = 5;
/** the dive is right here: near enough to the spot above it (m) to go down */
export const DIVE_NEAR = 12;
interface Spot3 { x: number; y: number; z: number }
/**
 * A goal on the sea bed, for a hero who is not under water: where to go is the sea above it (`under` keeps
 * where it really lies). Under the water, or for anything else, the goal as it is. A goal under the ceiling (`ceil`)
 * is in the Dry Deep, which has its own ways down, unless the sea runs all the way down there (`shaft`: the Trench).
 */
export function fromAbove<M extends Spot3>(m: M, heroY: number, ceil: number, shaft = false): M & { under?: Spot3 } {
  if (m.y > -DIVE_DEPTH || (m.y < ceil && !shaft) || heroY < -2.5) return m;
  return { ...m, y: 0.4, under: { x: m.x, y: m.y, z: m.z } };
}

/** a marker this far (m) above or below the hero says so: a storey, more than a slope underfoot */
export const STOREY = 5;
/** Is a spot above the hero, below them, or about level? */
export function heightOf(y: number, heroY: number): 'up' | 'down' | null {
  return y - heroY > STOREY ? 'up' : heroY - y > STOREY ? 'down' : null;
}
/** The small chevron that says a pin is above (up) or below (down), beside it on both maps. */
export function drawHeight(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, dir: 'up' | 'down'): void {
  const s = dir === 'up' ? -1 : 1;
  x.beginPath(); x.moveTo(cx - r, cy - s * r * 0.5); x.lineTo(cx, cy + s * r * 0.6); x.lineTo(cx + r, cy - s * r * 0.5);
  x.lineJoin = 'round'; x.lineCap = 'round';
  x.strokeStyle = '#141a36'; x.lineWidth = r * 1.35; x.stroke();
  x.strokeStyle = '#fff4d6'; x.lineWidth = r * 0.62; x.stroke();
}
/** A hunt's ground, ringed: a soft gold wash with a dashed edge. */
export function drawArea(x: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  x.save();
  x.beginPath(); x.arc(cx, cy, r, 0, 6.283);
  x.fillStyle = 'rgba(255,200,58,0.16)'; x.fill();
  x.strokeStyle = 'rgba(20,26,54,0.55)'; x.lineWidth = 4; x.stroke();
  x.setLineDash([7, 5]); x.strokeStyle = '#ffc83a'; x.lineWidth = 2; x.stroke();
  x.restore();
}
const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'] as const;
/** Which way a spot lies, as a sailor says it (the map's up is north, -z; east is +x). */
export function compass(dx: number, dz: number): (typeof POINTS)[number] {
  const a = Math.atan2(dx, -dz), i = Math.round(a / (Math.PI / 4));
  return POINTS[(i + 8) % 8];
}
/** "Castaway Camp · 120 m north-west": where a quest's marker is, from the hero. */
export function whereLine(place: string | null, dx: number, dz: number): string {
  const d = Math.hypot(dx, dz);
  if (d < 8) return place ? `${place} · here` : 'Right here';
  const far = d >= 1000 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d / 10) * 10} m`;
  return `${place ? place + ' · ' : ''}${far} ${compass(dx, dz)}`;
}

/** A map label waiting for room: its box on the screen, how much it matters, the nudges it may take (px, up or down), and how to draw it. */
export interface MapLabel { box: { left: number; top: number; right: number; bottom: number }; pri: number; alts?: readonly number[]; draw: (dy: number) => void }
type B = MapLabel['box'];
const crosses = (a: B, b: B) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const shift = (b: B, dy: number): B => ({ left: b.left, right: b.right, top: b.top + dy, bottom: b.bottom + dy });
/**
 * The labels that get room, most important first: each tries its own place, then its nudges; none crosses
 * another or a kept box (the hero, the pins). Returns each placed label with the nudge it took.
 */
export function declutter<T extends MapLabel>(labels: readonly T[], keep: readonly B[] = []): { label: T; dy: number }[] {
  const taken: B[] = [...keep], out: { label: T; dy: number }[] = [];
  for (const l of [...labels].sort((a, b) => b.pri - a.pri)) {
    for (const dy of [0, ...(l.alts ?? [])]) {
      const bx = shift(l.box, dy);
      if (taken.some((t) => crosses(t, bx))) continue;
      taken.push(bx); out.push({ label: l, dy });
      break;
    }
  }
  return out;
}

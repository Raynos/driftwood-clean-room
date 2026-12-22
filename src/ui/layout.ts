// The HUD's slot tables (docs/REMASTER-PLAN.md phase 3; showcase-zone's src/ui/layout.ts). One
// system for three forms: every frame of the HUD lives in a named slot and every thumb button in a
// named seat, and a form is a table that places them. A stance (explore, fight, aim, swim, sail,
// ride) only says which button sits in which seat: a button has one seat per form and never moves
// when the stance changes; a seat may hold different buttons in different stances (the primary is
// the sword on foot, the gun drawn, the sail at sea). Pure: hud.ts turns the answer into styles.
//
// Offsets are px at scale 1 measured inward from the safe-area edge the slot or seat hangs from, so
// the left-handed mirror swaps the edges and keeps the numbers.

/** `compact`: a mouse in a small window, the desk's keys and bar in a phone's frames. */
export type Form = 'portrait' | 'landscape' | 'desktop' | 'compact';
export type TouchForm = 'portrait' | 'landscape';
export type Stance = 'explore' | 'fight' | 'aim' | 'swim' | 'sail' | 'ride';
export const STANCES: Stance[] = ['explore', 'fight', 'aim', 'swim', 'sail', 'ride'];

/** the HUD's thumb buttons (data-btn names, plus `fire2`, the other thumb's trigger, and `boost`, the sail) */
export type BtnId = 'attack' | 'fire' | 'boost' | 'dodge' | 'jump' | 'skill' | 'barrel' | 'down' | 'ranged' | 'potion' | 'swap' | 'whistle' | 'dive' | 'heavy' | 'fire2';
/** the seats of the thumb cluster; `far` is on the other thumb's side */
export type SeatId = 'primary' | 'dodge' | 'jump' | 'skill' | 'ranged' | 'potion' | 'ctx' | 'far';
/** a seat: px from the thumb-side edge to the button's near edge, px up from the bottom, diameter */
export interface Seat { x: number; y: number; d: number }

/** At most this many thumb buttons on a touch screen in any state, the interaction prompt counted. */
export const MAX_THUMBS = 7;
/** No touch target under this many CSS px (Apple's 44 pt). */
export const MIN_TARGET = 44;
/** The primary is about this share of the screen's short side in landscape (the rubric's 18%). */
export const PRIMARY_SHARE = 0.18;

// ---------------------------------------------------------------- seats per form (touch)
/**
 * Portrait (402x874): the cluster in the bottom third on the thumb side, the primary under the
 * thumb's rest, dodge inward of it, jump above it on the edge, the skill on the arc between, the
 * gun on the edge above jump (clear of the middle), the potion and the context seat on the inner
 * arc. The other thumb's trigger rides high on the stick side.
 */
const PORTRAIT_SEATS: Record<SeatId, Seat> = {
  primary: { x: 20, y: 80, d: 84 },
  dodge: { x: 118, y: 56, d: 58 },
  jump: { x: 24, y: 178, d: 60 },
  skill: { x: 112, y: 140, d: 60 },
  ranged: { x: 30, y: 252, d: 50 },
  potion: { x: 190, y: 50, d: 50 },
  ctx: { x: 182, y: 118, d: 48 },
  far: { x: 18, y: 262, d: 60 },
};
/**
 * Landscape (874x402): the same arrangement, flatter. The primary is 74 px, 18% of the height;
 * every seat stays inside 262 px of the edge, outside the clear middle.
 */
const LAND_SEATS: Record<SeatId, Seat> = {
  primary: { x: 30, y: 30, d: 74 },
  dodge: { x: 124, y: 18, d: 56 },
  jump: { x: 26, y: 124, d: 56 },
  skill: { x: 116, y: 92, d: 56 },
  ranged: { x: 92, y: 168, d: 50 },
  potion: { x: 200, y: 20, d: 48 },
  ctx: { x: 192, y: 92, d: 46 },
  far: { x: 20, y: 150, d: 58 },
};
export const SEATS: Record<TouchForm, Record<SeatId, Seat>> = { portrait: PORTRAIT_SEATS, landscape: LAND_SEATS };

/**
 * What sits in each seat, by stance. A list is a seat that takes turns: the first one available
 * shows (the context seat: the diving bell where it can go down, else the boat's whistle, else the
 * next weapon). Seats left out are empty in that stance.
 */
export const STANCE_SEATS: Record<Stance, Partial<Record<SeatId, BtnId[]>>> = {
  explore: { primary: ['attack'], dodge: ['dodge'], jump: ['jump'], skill: ['skill'], ranged: ['ranged'], potion: ['potion'], ctx: ['dive', 'whistle', 'swap'] },
  fight: { primary: ['attack'], dodge: ['dodge'], jump: ['jump'], skill: ['skill'], ranged: ['ranged'], potion: ['potion'], ctx: ['whistle', 'swap'] },
  aim: { primary: ['fire'], dodge: ['dodge'], jump: ['jump'], skill: ['down', 'barrel'], ranged: ['ranged'], ctx: ['swap'], far: ['fire2'] },
  swim: { primary: ['attack'], dodge: ['dodge'], jump: ['jump'], skill: ['down'], ranged: ['ranged'], potion: ['potion'], ctx: ['whistle'] },
  sail: { primary: ['boost'], ranged: ['ranged'], potion: ['potion'], ctx: ['dive'] },
  ride: { primary: ['boost'], skill: ['down'], ranged: ['ranged'], potion: ['potion'] },
};
type Spot = { x: number; y: number; z: number };
/** In a fight: may the hero whistle for the boat and go? By the water, nobody in reach, no boss, and she is not here already. */
export function canLeave(f: { boss: boolean; /** metres over the sea */ over: number; foes: readonly { aggro: boolean; alive: boolean; pos: Spot }[]; at: Spot; boat: { x: number; z: number } | null }): boolean {
  const far = (p: Spot, r: number) => Math.hypot(p.x - f.at.x, p.y - f.at.y, p.z - f.at.z) > r;
  return !f.boss && f.over < 3 && (!f.boat || Math.hypot(f.boat.x - f.at.x, f.boat.z - f.at.z) > 14) && f.foes.every((e) => !e.aggro || !e.alive || far(e.pos, 7));
}

/** Seats given up, in this order, when the interaction prompt needs a thumb's turn. */
const YIELD: SeatId[] = ['ctx', 'potion', 'far'];

export interface Facts {
  mode: string;
  aim: boolean;
  fight: boolean;
}
export function stanceFor(f: Facts): Stance {
  // a gun drawn has its trigger wherever the hero stands: at the tiller and astride Skimmer a thumb had none
  if (f.aim) return 'aim';
  if (f.mode === 'sail') return 'sail';
  if (f.mode === 'ride') return 'ride';
  if (f.mode === 'swim') return 'swim';
  return f.fight ? 'fight' : 'explore';
}

/** The smallest window (CSS px) that holds every desktop frame without one touching another. */
export const DESK_MIN = { w: 1000, h: 620 } as const;
/** The HUD's scale for a window: a thumb's reach on a phone, the height on a desk, whichever is scarcer in a small window. */
export function hudScale(w: number, h: number, form: Form): number {
  const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  if (form === 'desktop') return clamp(h / 900, 0.85, 1.5);
  if (form === 'compact') return clamp(Math.min(w / 460, h / 420), 0.8, 1.1);
  return clamp(Math.min(w, h) / 400, 0.78, 1.5);
}
/** Which form a viewport and input give: a mouse on a big window is the desktop, in a small one compact; a touch screen goes by its shape. */
export function formFor(w: number, h: number, touch: boolean): Form {
  if (!touch) return w < DESK_MIN.w || h < DESK_MIN.h ? 'compact' : 'desktop';
  return h > w ? 'portrait' : 'landscape';
}

export interface Placed { id: BtnId; seat: SeatId; x: number; y: number; d: number; far: boolean }
/**
 * The buttons a touch form shows in a stance: each available button in its seat, at most
 * MAX_THUMBS with the prompt counted (the context seat yields first).
 */
export function seatsFor(form: TouchForm, stance: Stance, avail: ReadonlySet<BtnId>, prompt = false): Placed[] {
  const table = SEATS[form], out: Placed[] = [];
  for (const [seat, ids] of Object.entries(STANCE_SEATS[stance]) as [SeatId, BtnId[]][]) {
    const id = ids.find((b) => avail.has(b));
    if (id) out.push({ id, seat, ...table[seat], far: seat === 'far' });
  }
  const room = MAX_THUMBS - (prompt ? 1 : 0);
  for (const s of YIELD) {
    if (out.length <= room) break;
    const i = out.findIndex((p) => p.seat === s);
    if (i >= 0) out.splice(i, 1);
  }
  return out;
}

// ---------------------------------------------------------------- the desktop's action bar
/**
 * A desktop shows its bar all the time, a key on every slot, in one order that never changes. A slot that
 * cannot be used for a moment is dimmed; one the stance has no use for at all (a sword at the tiller) goes
 * away until the stance changes, so no button on the bar is dead (`barGone`). A slot with two buttons shows
 * the one the stance wants (the gun's trigger when it is drawn, the sail at sea).
 */
export interface BarSlot { ids: BtnId[]; key: string; name: string }
export const DESK_BAR: BarSlot[] = [
  { ids: ['attack', 'fire', 'boost'], key: 'LMB', name: 'Attack' },
  { ids: ['heavy'], key: 'V', name: 'Heavy' },
  { ids: ['skill'], key: 'Q', name: 'Skill' },
  { ids: ['ranged'], key: 'RMB', name: 'Aim' },
  { ids: ['barrel'], key: 'G', name: 'Barrel' },
  { ids: ['dodge'], key: 'C', name: 'Dodge' },
  { ids: ['potion'], key: 'R', name: 'Eat' },
  { ids: ['swap'], key: 'Tab', name: 'Swap' },
  { ids: ['whistle'], key: 'X', name: 'Whistle' },
  { ids: ['dive', 'down'], key: 'Z', name: 'Bell' },
];
/** The button a bar slot shows in a stance (the first of its buttons the stance seats, else its first). */
export function barPick(slot: BarSlot, stance: Stance, swimming = stance === 'swim'): BtnId {
  if (slot.ids.length === 1) return slot.ids[0];
  if (stance === 'aim' && slot.ids.includes('fire')) return 'fire';
  if ((stance === 'sail' || stance === 'ride') && slot.ids.includes('boost')) return 'boost';
  // swimming, Z (held) swims down (STORYRUN finding 6: the desktop dived only by looking down)
  // (and so does Skimmer under him: second review #2)
  if ((swimming || stance === 'ride') && slot.ids.includes('down')) return 'down';
  return slot.ids[0];
}

/** Is a slot that cannot be used now gone, rather than dimmed? On foot only what a tool or a place brings goes. */
export function barGone(id: BtnId, stance: Stance, avail: ReadonlySet<BtnId>): boolean {
  if (avail.has(id)) return false;
  return stance === 'sail' || stance === 'ride' || stance === 'swim' || stance === 'aim' || id === 'barrel' || id === 'dive';
}

// ---------------------------------------------------------------- slots: the frames
export type SlotId = 'pf' | 'buffs' | 'party' | 'tr' | 'mm' | 'mb' | 'tg' | 'boss' | 'lane' | 'loot' | 'prompt' | 'xpb' | 'bar' | 'chat';
/** Which edge or centre of the safe rect a slot hangs from: t/b then l/c/r. */
export type Anchor = 'tl' | 'tc' | 'tr' | 'bl' | 'bc' | 'br';
export interface Place {
  at: Anchor;
  /** px inward from the anchored side edge (ignored for a centre anchor) */
  x?: number;
  /** px inward from the anchored top or bottom edge */
  y?: number;
  /** width in px at scale 1 */
  w?: number;
  /** a centred frame's width stops short of the menu's glyphs: their 44 px targets do not shrink with the scale */
  clear?: boolean;
  hide?: boolean;
  /** the element places itself (the phone's chat sheet, src/ui/chat.css): the slot only clears what another form set */
  own?: boolean;
  /** classes for the slot's inner arrangement in this form */
  cls?: string;
}
const HIDE: Place = { at: 'tl', hide: true };
const OWN: Place = { at: 'tl', own: true };

/**
 * Portrait: everything read lives in the top band, above the clear middle (22% down). The left
 * column holds the plate, then the quest chip (the target frame takes its place in a fight), then
 * the notice lane; the right column the minimap and, under it, the menu glyphs in a column.
 */
const PORTRAIT_SLOTS: Record<SlotId, Place> = {
  pf: { at: 'tl', x: 10, y: 10 },
  buffs: { at: 'tl', x: 212, y: 14 },
  party: HIDE,
  tr: { at: 'tl', x: 10, y: 58, w: 236 },
  tg: { at: 'tl', x: 10, y: 58, w: 236 },
  boss: { at: 'tl', x: 10, y: 58, w: 270 },
  lane: { at: 'tl', x: 10, y: 108, w: 270 },
  mm: { at: 'tr', x: 10, y: 10 },
  mb: { at: 'tr', x: 4, y: 130, cls: 'col' },
  loot: { at: 'tl', x: 10, y: 372 },
  prompt: { at: 'br', x: 12, y: 330 },
  xpb: HIDE,
  bar: HIDE,
  chat: OWN,
};
/**
 * Landscape: the minimap top on the stick side with the quest chip beside it; the target or boss
 * top centre (the chip steps aside in a fight); the menu glyphs in the thumb-side top corner and
 * the notice lane under them, right of the middle; health a bar at the bottom centre between the thumbs.
 */
const LAND_SLOTS: Record<SlotId, Place> = {
  mm: { at: 'tl', x: 12, y: 10 },
  tr: { at: 'tl', x: 110, y: 12, w: 240 },
  tg: { at: 'tc', y: 12, w: 220 },
  boss: { at: 'tc', y: 10, w: 330, clear: true },
  mb: { at: 'tr', x: 6, y: 6 },
  lane: { at: 'tr', x: 12, y: 60, w: 240 },
  loot: { at: 'tl', x: 12, y: 128 },
  pf: { at: 'bc', y: 8, cls: 'wide' },
  buffs: { at: 'bc', y: 52 },
  party: HIDE,
  prompt: { at: 'br', x: 196, y: 150 },
  xpb: HIDE,
  bar: HIDE,
  chat: OWN,
};
/**
 * Desktop, an MMO's frame: the hero's plate top left with the buff row and the crew under it,
 * the target top centre with its cast bar, the minimap top right and the quest card under it, the
 * notice lane above the middle (a happening's countdown heads it, in every form), the action bar bottom centre with experience under it, chat
 * docked bottom left (src/ui/chat.ts) with loot over it, the menu glyphs bottom right.
 */
const DESK_SLOTS: Record<SlotId, Place> = {
  pf: { at: 'tl', x: 16, y: 16, cls: 'unit' },
  buffs: { at: 'tl', x: 92, y: 88 },
  party: { at: 'tl', x: 16, y: 132 },
  tg: { at: 'tc', y: 16, w: 320 },
  boss: { at: 'tc', y: 12, w: 460 },
  mm: { at: 'tr', x: 16, y: 16 },
  tr: { at: 'tr', x: 16, y: 206, w: 270 },
  lane: { at: 'tc', y: 108, w: 560 },
  bar: { at: 'bc', y: 30 },
  xpb: { at: 'bc', y: 10, w: 640 },
  loot: { at: 'bl', x: 18, y: 266 },
  mb: { at: 'br', x: 16, y: 16 },
  prompt: { at: 'bc', y: 128 },
  chat: { at: 'bl', x: 16, y: 16, w: 330 },
};
/**
 * Compact, a mouse in a small window: the phone's top band (plate, quest chip and notices on the
 * left, minimap and glyphs on the right) over the desk's action bar, which shrinks to the width.
 */
const COMPACT_SLOTS: Record<SlotId, Place> = {
  ...PORTRAIT_SLOTS,
  loot: { at: 'bl', x: 10, y: 140 },
  prompt: { at: 'bc', y: 96 },
  xpb: HIDE,
  bar: { at: 'bc', y: 18 },
  chat: { at: 'bl', x: 10, y: 92, w: 320 },
};
export const SLOTS: Record<Form, Record<SlotId, Place>> = { portrait: PORTRAIT_SLOTS, landscape: LAND_SLOTS, desktop: DESK_SLOTS, compact: COMPACT_SLOTS };

/** The left-handed mirror: left and right swap, the numbers stay. */
export function mirror(p: Place, lefty: boolean): Place {
  if (!lefty || p.at[1] === 'c') return p;
  return { ...p, at: (p.at[0] + (p.at[1] === 'l' ? 'r' : 'l')) as Anchor };
}

/** what a clear frame leaves free on either side: the menu's inset (px at scale 1), its four glyphs and a gap (px) */
const GLYPHS = { x: 6, px: 4 * 44 + 8 };
/** how wide a clear frame comes out in a window (no safe areas) */
export const clearWidth = (p: Place, w: number, s: number): number => Math.min((p.w ?? 0) * s, w - 2 * (GLYPHS.x * s + GLYPHS.px));

/** CSS for a slot: px values at scale 1 become `calc(var(--s) * n)` from the safe-area edge. */
export function slotStyle(p: Place): Record<string, string> {
  const S = (n: number) => `calc(var(--s) * ${n}px)`;
  const st: Record<string, string> = { left: 'auto', right: 'auto', top: 'auto', bottom: 'auto', translate: 'none', display: '' };
  if (p.own) return { left: '', right: '', top: '', bottom: '', translate: '', display: '', width: '' };
  if (p.hide) { st.display = 'none'; return st; }
  const [v, hz] = p.at;
  if (v === 't') st.top = `calc(var(--st) + ${S(p.y ?? 0)})`; else st.bottom = `calc(var(--sb) + ${S(p.y ?? 0)})`;
  if (hz === 'l') st.left = `calc(var(--sl) + ${S(p.x ?? 0)})`;
  else if (hz === 'r') st.right = `calc(var(--sr) + ${S(p.x ?? 0)})`;
  else { st.left = '50%'; st.translate = '-50% 0'; }
  st.width = p.w ? (p.clear ? `min(${S(p.w)}, calc(100vw - 2 * (max(var(--sl), var(--sr)) + ${S(GLYPHS.x)} + ${GLYPHS.px}px)))` : S(p.w)) : '';
  return st;
}

// ---------------------------------------------------------------- the checks the tests run
/** centre of a seat in px from the thumb-side bottom corner */
export const centre = (s: Seat): [number, number] => [s.x + s.d / 2, s.y + s.d / 2];
/** the gap between two seats' circles (negative when they cross) */
export function gap(a: Seat, b: Seat): number {
  const [ax, ay] = centre(a), [bx, by] = centre(b);
  return Math.hypot(ax - bx, ay - by) - (a.d + b.d) / 2;
}
/** a seat's box crosses the clear middle (30-70% across, 22-75% down) of a w x h screen at scale s */
export function seatInMiddle(seat: Seat, far: boolean, w: number, h: number, s: number): boolean {
  const d = seat.d * s, xr = seat.x * s, yb = seat.y * s;
  const left = far ? xr : w - xr - d, top = h - yb - d;
  return left < w * 0.7 && left + d > w * 0.3 && top < h * 0.75 && top + d > h * 0.22;
}
/** the touch scale hud.ts uses for a viewport */
export const touchScale = (w: number, h: number): number => hudScale(w, h, h > w ? 'portrait' : 'landscape');

// ---------------------------------------------------------------- the waypoint keeps off the thumbs
export interface Box { left: number; top: number; right: number; bottom: number }
/**
 * Where an edge-pinned marker may sit: if it lands on a thumb button (with room for its own size),
 * it climbs above that button's cluster, again until it is clear (a few passes; the buttons are few).
 */
export function offThumbs(x: number, y: number, boxes: readonly Box[], half = 26, minY = 40): [number, number] {
  for (let pass = 0; pass < 6; pass++) {
    const hit = boxes.find((b) => x > b.left - half && x < b.right + half && y > b.top - half && y < b.bottom + half);
    if (!hit) break;
    y = hit.top - half - 4;
  }
  return [x, Math.max(minY, y)];
}

// ---------------------------------------------------------------- the talk shot
/** the top of a tall speaker's hat (m over their feet) */
export const HEAD_TOP = 1.95;
/**
 * How high a lens at `pos` must look so that a point `top` high over `look` sits just under the frame's upper edge
 * (0.84 of the way from the middle to it): nobody speaks with their head off the screen, however the ground lies.
 */
export function headroomLook(pos: { x: number; y: number; z: number }, look: { x: number; z: number }, top: number, fov: number): number {
  const d = Math.hypot(look.x - pos.x, look.z - pos.z), up = Math.atan2(top - pos.y, d);
  return pos.y + Math.tan(up - Math.atan(0.84 * Math.tan((fov * Math.PI) / 360))) * d;
}


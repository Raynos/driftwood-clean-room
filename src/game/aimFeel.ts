// First-person feel: the three feels Jake picks between (?fp=a|b|c), what each gun does to the hands and the
// view, and the settings a player may change. Pure data and small functions; aim.ts, aimAssist.ts,
// aimMotion.ts, cameraFp.ts and input.ts read it. The settings menu (`screen` lane) draws AIM_FIELDS.

import type { RangedId } from '../data/items';

export type FeelId = 'a' | 'b' | 'c';
export interface Feel {
  id: FeelId; name: string; about: string;
  /** seconds from third person to the eyes, and the share of it after which a held shot goes off */
  raise: number; ready: number;
  /** the aimed lens (vertical field of view, degrees): a wide screen and a tall one */
  fovWide: number; fovTall: number;
  /** touch: radians per CSS px on a 402 px wide phone; `flick` 0 is a straight line, 1 adds the most speed to a fast thumb */
  touch: number; flick: number;
  /** mouse: radians per count; pad: rad/s with the stick hard over, and the stick's curve (1 is a straight line) */
  mouse: number; pad: number; padPow: number;
  /** aim help on touch and pad: the most the look slows on a foe (share), the pull (deg/s) and its cone (deg), and how far off a shot still bends (deg) */
  slow: number; pull: number; cone: number; bend: number;
  /** recoil: the view's climb times this, and how fast it comes back (1/s) */
  kick: number; recover: number;
  /** the gun's weight: how far it trails a turn (rad per rad), how quick its springs are, how much the body's moves throw it */
  lag: number; spring: number; swing: number;
}

export const FEELS: Record<FeelId, Feel> = {
  a: {
    id: 'a', name: 'Steady', about: "Showcase Zone's numbers: an even thumb with no speed-up, a middling lens, a gun with some weight.",
    raise: 0.2, ready: 0.6, fovWide: 50, fovTall: 64,
    touch: 0.0052, flick: 0, mouse: 0.0024, pad: 3.0, padPow: 1.7,
    slow: 0.33, pull: 16, cone: 4.5, bend: 2, kick: 1, recover: 6, lag: 0.42, spring: 11, swing: 1,
  },
  b: {
    id: 'b', name: 'Quick', about: 'Fast and light: the gun is up sooner, a flick turns further, a wider lens, small recoil, more help on a foe.',
    raise: 0.14, ready: 0.5, fovWide: 58, fovTall: 74,
    touch: 0.0052, flick: 0.75, mouse: 0.0024, pad: 3.8, padPow: 1.5,
    slow: 0.42, pull: 20, cone: 5.5, bend: 2.6, kick: 0.6, recover: 10, lag: 0.24, spring: 16, swing: 0.6,
  },
  c: {
    id: 'c', name: 'Heavy', about: 'Slow and weighty: a close lens, a big kick to pull down, a gun that swings behind the turn, little help.',
    raise: 0.27, ready: 0.7, fovWide: 42, fovTall: 54,
    touch: 0.0046, flick: 0.2, mouse: 0.0022, pad: 2.6, padPow: 2,
    slow: 0.22, pull: 9, cone: 3.5, bend: 1.4, kick: 1.7, recover: 4.2, lag: 0.62, spring: 8.5, swing: 1.6,
  },
};
export const DEFAULT_FEEL: FeelId = 'a';

/** What each gun does. `up`, `side`: the view's climb (rad). `back`, `nose`, `roll`: the gun's own throw (m, rad). `weight` 1 is the flintlock. `zoom` narrows the lens. */
export interface GunFeel { up: number; side: number; back: number; nose: number; roll: number; weight: number; zoom: number }
export const GUN_FEEL: Record<RangedId, GunFeel> = {
  flintlock: { up: 0.03, side: 0.006, back: 0.06, nose: 0.2, roll: 0.06, weight: 1, zoom: 1 },
  harpoon: { up: 0.022, side: 0.004, back: 0.085, nose: 0.09, roll: 0.04, weight: 1.2, zoom: 0.88 },
  blunderbuss: { up: 0.062, side: 0.014, back: 0.12, nose: 0.26, roll: 0.08, weight: 1.4, zoom: 1.06 },
};

// ---- settings ---------------------------------------------------------------------------
export interface AimSettings {
  feel: FeelId;
  /** look speed while aiming, times the feel's */
  speed: number;
  /** aim help, 0 none .. 1 all of the feel's */
  assist: number;
  /** degrees added to the aimed lens */
  fov: number;
  /** up looks down, in every view */
  invert: boolean;
  /** turning the phone turns the aim; and how much (1: as far as the phone turned) */
  gyro: boolean; gyroSpeed: number;
}
export const AIM_DEFAULTS: Readonly<AimSettings> = { feel: DEFAULT_FEEL, speed: 1, assist: 1, fov: 0, invert: false, gyro: false, gyroSpeed: 1 };

export type AimField =
  | { key: 'speed' | 'assist' | 'fov' | 'gyroSpeed'; kind: 'range'; label: string; min: number; max: number; step: number; touchOnly?: boolean }
  | { key: 'invert' | 'gyro'; kind: 'switch'; label: string; touchOnly?: boolean }
  | { key: 'feel'; kind: 'choice'; label: string; options: { value: FeelId; label: string; about: string }[]; touchOnly?: boolean };
/** The rows a settings menu shows, in order. A switch for `gyro` must call Input.gyro.request() from its own tap (iOS). */
export const AIM_FIELDS: readonly AimField[] = [
  { key: 'feel', kind: 'choice', label: 'Aim feel', options: (['a', 'b', 'c'] as const).map((k) => ({ value: k, label: FEELS[k].name, about: FEELS[k].about })) },
  { key: 'speed', kind: 'range', label: 'Aim speed', min: 0.4, max: 2, step: 0.1 },
  { key: 'assist', kind: 'range', label: 'Aim help', min: 0, max: 1, step: 0.1 },
  { key: 'fov', kind: 'range', label: 'Aim field of view', min: -10, max: 16, step: 2 },
  { key: 'invert', kind: 'switch', label: 'Invert look up and down' },
  { key: 'gyro', kind: 'switch', label: 'Turn the phone to aim', touchOnly: true },
  { key: 'gyroSpeed', kind: 'range', label: 'Turn-to-aim speed', min: 0.4, max: 3, step: 0.2, touchOnly: true },
];
export const AIM_KEY = 'driftwood-aim-v1';

/** Only known keys in range: a stale or hand-edited value never reaches the camera. */
export function cleanAim(raw: unknown): AimSettings {
  const out: AimSettings = { ...AIM_DEFAULTS }, r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, o = out as unknown as Record<string, unknown>;
  for (const f of AIM_FIELDS) {
    const v = r[f.key];
    if (f.kind === 'range') { if (typeof v === 'number' && Number.isFinite(v)) o[f.key] = Math.max(f.min, Math.min(f.max, v)); }
    else if (f.kind === 'switch') { if (typeof v === 'boolean') o[f.key] = v; }
    else if (f.options.some((x) => x.value === v)) o[f.key] = v;
  }
  return out;
}

interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void }
/** The live settings: read `v`, write with `set` (it saves). `?fp=` picks a feel for this visit and saves nothing. */
export class AimPrefs {
  readonly v: AimSettings;
  private readonly flag: FeelId | null;
  constructor(private store: Store | null, query = '') {
    let raw: unknown = null;
    try { raw = JSON.parse(store?.getItem(AIM_KEY) ?? 'null'); } catch { /* defaults */ }
    this.v = cleanAim(raw);
    const q = new URLSearchParams(query).get('fp');
    this.flag = q === 'a' || q === 'b' || q === 'c' ? q : null;
  }
  get feel(): Feel { return FEELS[this.flag ?? this.v.feel]; }
  set<K extends keyof AimSettings>(key: K, value: AimSettings[K]): void {
    Object.assign(this.v, cleanAim({ ...this.v, [key]: value }));
    try { this.store?.setItem(AIM_KEY, JSON.stringify(this.v)); } catch { /* private mode */ }
  }
}

const RAD = Math.PI / 180;
/** The aimed lens for a screen (`portrait` 0 wide .. 1 tall), a gun and the player's own setting (degrees). */
export function aimFov(feel: Feel, portrait: number, zoom: number, extra: number): number {
  const base = feel.fovWide + (feel.fovTall - feel.fovWide) * portrait;
  return Math.max(24, Math.min(100, (2 * Math.atan(Math.tan((base * RAD) / 2) * zoom)) / RAD + extra));
}
/** Look speed for a lens: the picture slides past at the same rate as through `from` (degrees). */
export function zoomScale(fov: number, from: number): number {
  return Math.max(0.3, Math.min(1.2, Math.tan((fov * RAD) / 2) / Math.tan((from * RAD) / 2)));
}

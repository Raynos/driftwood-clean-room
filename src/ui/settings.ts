// The settings: what they are, what each may be, and keeping them. Pure: panels.ts draws them and
// `applySettings` hands them to the game. Difficulty (the combat lane's) and aim (the aim lane's) are
// owned by those systems; the menu reaches them through the two small ports at the end, and shows a
// section only once its port is there, so no control on the screen ever does nothing.

export const SETTINGS_KEY = 'driftwood-settings-v1';

export interface Settings {
  master: number; music: number; sfx: number;
  /** the recorded voices */
  voice: number;
  /** look speed */
  sens: number;
  /** graphics detail */
  quality: number;
  /** 1: the buttons on the left */
  lefty: number;
  /** camera shake: 0 none, 5 all of it */
  shake: number;
  /** words on the screen: 0 small, 1 as drawn, 2 large */
  text: number;
  /** spoken lines written out: 0 off, 1 small, 2 medium, 3 large */
  subs: number;
}
export type SettingKey = keyof Settings;
export const DEFAULTS: Readonly<Settings> = { master: 4, music: 3, sfx: 4, voice: 4, sens: 3, quality: 3, lefty: 0, shake: 5, text: 1, subs: 2 };
const MAX: Readonly<Settings> = { master: 5, music: 5, sfx: 5, voice: 5, sens: 5, quality: 3, lefty: 1, shake: 5, text: 2, subs: 3 };

/** What was kept, made safe: only known keys, each a whole number in its range (a stale value never reaches the camera as NaN). */
export function readSettings(raw: string | null): Settings {
  const out: Settings = { ...DEFAULTS };
  try {
    const got = JSON.parse(raw ?? '{}') as Record<string, unknown> | null;
    for (const k of Object.keys(out) as SettingKey[]) {
      const v = got?.[k];
      if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.max(0, Math.min(MAX[k], Math.round(v)));
    }
  } catch { /* a broken record: the defaults */ }
  return out;
}

/** how much bigger the reading text is drawn */
export const TEXT_SCALE = [0.9, 1, 1.18] as const;
/** how much bigger a spoken line is written (src/ui/subtitle.css) */
export const SUB_SCALE = [0, 0.85, 1, 1.35] as const;

/** One row of the menu: a scale of pips, or a choice of words. */
export type Row =
  | { kind: 'pips'; label: string; key: SettingKey; max: number }
  | { kind: 'pick'; label: string; key: SettingKey; choices: readonly { text: string; v: number }[] };
export interface Section { title: string; rows: readonly Row[] }
export const SECTIONS: readonly Section[] = [
  { title: 'Sound', rows: [
    { kind: 'pips', label: 'Master volume', key: 'master', max: 5 },
    { kind: 'pips', label: 'Music', key: 'music', max: 5 },
    { kind: 'pips', label: 'Sound effects', key: 'sfx', max: 5 },
    { kind: 'pips', label: 'Voices', key: 'voice', max: 5 },
  ] },
  { title: 'Looking round', rows: [
    { kind: 'pips', label: 'Look speed', key: 'sens', max: 5 },
    { kind: 'pips', label: 'Camera shake', key: 'shake', max: 5 },
  ] },
  { title: 'The screen', rows: [
    { kind: 'pick', label: 'Text size', key: 'text', choices: [{ text: 'Small', v: 0 }, { text: 'Medium', v: 1 }, { text: 'Large', v: 2 }] },
    { kind: 'pick', label: 'Subtitles', key: 'subs', choices: [{ text: 'Off', v: 0 }, { text: 'Small', v: 1 }, { text: 'Medium', v: 2 }, { text: 'Large', v: 3 }] },
    { kind: 'pips', label: 'Graphics detail', key: 'quality', max: 3 },
    { kind: 'pick', label: 'Buttons on the', key: 'lefty', choices: [{ text: 'Left', v: 1 }, { text: 'Right', v: 0 }] },
  ] },
];

// ---------------------------------------------------------------- the two ports
export interface DifficultyPort {
  choices: readonly { id: string; name: string; blurb: string }[];
  get(): string;
  /** may be called at any moment, even in a boss fight */
  set(id: string): void;
}
/** The aim lane's own table of rows and the live values behind it (src/game/aimFeel.ts AIM_FIELDS and AimPrefs). */
export type AimField =
  | { key: string; kind: 'range'; label: string; min: number; max: number; step: number; touchOnly?: boolean }
  | { key: string; kind: 'switch'; label: string; touchOnly?: boolean }
  | { key: string; kind: 'choice'; label: string; options: readonly { value: string; label: string; about?: string }[]; touchOnly?: boolean };
export interface AimPort {
  fields: readonly AimField[];
  get(key: string): number | boolean | string;
  /** called from the player's own tap (a phone asks for its motion sensor only then) */
  set(key: string, value: number | boolean | string): void;
}
/** a range's value as a player reads it: a share, degrees, or times the usual */
export function rangeText(f: { max: number; step: number }, v: number): string {
  return f.max <= 1 ? `${Math.round(v * 100)}%` : f.step >= 1 ? `${v > 0 ? '+' : v < 0 ? '\u2212' : ''}${Math.abs(v)}°` : `${v.toFixed(1)}×`;
}
/** a range one step up or down, on its grid and in its bounds */
export function stepRange(f: { min: number; max: number; step: number }, v: number, dir: 1 | -1): number {
  const n = Math.round((v - f.min) / f.step) + dir;
  return Number(Math.max(f.min, Math.min(f.max, f.min + n * f.step)).toFixed(3));
}

// The score. Pure data and generators: no Web Audio here, so it is testable in node.
//
// Everything is in one key: D major (and its relative B minor for the darker states),
// so every state shares the same seven pitch classes and the same main theme.

import type { MusicState } from '../sim/api';

// -----------------------------------------------------------------------------
// key and notation
// -----------------------------------------------------------------------------

/** D major pitch classes: D E F# G A B C# */
export const SCALE_PCS: readonly number[] = [2, 4, 6, 7, 9, 11, 1];

const LETTER: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** 'F#5' -> 78 */
export function nm(name: string): number {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
  if (!m) throw new Error(`bad note ${name}`);
  return 12 * (Number(m[3]) + 1) + LETTER[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

export const inScale = (midi: number) => SCALE_PCS.includes(((midi % 12) + 12) % 12);

export interface NoteEv {
  /** step within the bar */
  step: number;
  /** length in steps (may run past the bar end) */
  len: number;
  /** one or more MIDI notes (a chord); drum parts use drum codes */
  midi: number[];
  /** 0..1 */
  vel: number;
  /** seconds between strings for strummed chords (negative = upstroke) */
  strum?: number;
  /** glide to this MIDI note over the note length */
  glideTo?: number;
}

/**
 * Melody notation, one token per step, bars separated by '|':
 *   'F#5'  note    'D4+F#4+A4'  chord    '-'  tie (holds the previous note)    '.'  rest
 *   suffix '!' accent (vel 1), '?' ghost (vel 0.45). Default vel 0.8.
 * Throws if any bar has the wrong number of steps.
 */
export function parseLine(src: string, stepsPerBar: number): NoteEv[][] {
  const bars = src.split('|').map((b) => b.trim()).filter((b) => b.length > 0);
  const out: NoteEv[][] = [];
  let last: NoteEv | null = null;
  bars.forEach((bar, bi) => {
    const toks = bar.split(/\s+/);
    if (toks.length !== stepsPerBar) throw new Error(`bar ${bi + 1} has ${toks.length} steps, want ${stepsPerBar}: "${bar}"`);
    const evs: NoteEv[] = [];
    toks.forEach((tok, step) => {
      if (tok === '.') { last = null; return; }
      if (tok === '-') { if (last) last.len++; return; }
      let vel = 0.8;
      if (tok.endsWith('!')) { vel = 1; tok = tok.slice(0, -1); }
      else if (tok.endsWith('?')) { vel = 0.45; tok = tok.slice(0, -1); }
      const ev: NoteEv = { step, len: 1, midi: tok.split('+').map(nm), vel };
      evs.push(ev);
      last = ev;
    });
    out.push(evs);
  });
  return out;
}

export const DRUM = { K: 36, S: 38, R: 37, H: 42, C: 39, T: 41, M: 45, G: 47, I: 50, B: 35, W: 76, J: 54, Y: 49 } as const;
export type DrumKey = keyof typeof DRUM;

/** Drum grid: one char per step ('x' hit, 'o' soft, '.' rest), bars separated by '|', spaces ignored. */
export function parseDrums(lines: Partial<Record<DrumKey, string>>, stepsPerBar: number): NoteEv[][] {
  const out: NoteEv[][] = [];
  for (const [k, src] of Object.entries(lines) as [DrumKey, string][]) {
    const bars = src.replace(/ /g, '').split('|').filter((b) => b.length > 0);
    bars.forEach((bar, bi) => {
      if (bar.length !== stepsPerBar) throw new Error(`drum ${k} bar ${bi + 1} has ${bar.length} steps, want ${stepsPerBar}`);
      out[bi] ??= [];
      for (let s = 0; s < bar.length; s++) {
        const c = bar[s];
        if (c === 'x' || c === 'o') out[bi].push({ step: s, len: 1, midi: [DRUM[k]], vel: c === 'x' ? 0.95 : 0.5 });
      }
    });
  }
  return out;
}

// -----------------------------------------------------------------------------
// chords
// -----------------------------------------------------------------------------

/** chord pitch classes (root first). Every chord stays inside the key. */
export const CHORDS: Record<string, number[]> = {
  D: [2, 6, 9], Em: [4, 7, 11], 'F#m': [6, 9, 1], G: [7, 11, 2], A: [9, 1, 4], Bm: [11, 2, 6],
  A7: [9, 1, 4, 7], Dmaj7: [2, 6, 9, 1], Bm7: [11, 2, 6, 9], Gmaj7: [7, 11, 2, 6], Em7: [4, 7, 11, 2],
  Asus4: [9, 2, 4], Dadd9: [2, 6, 9, 4], Gadd9: [7, 11, 2, 9],
};

/** chord tones from `low` upward: n notes */
export function voicing(chord: string, low: number, n = 3): number[] {
  const pcs = CHORDS[chord];
  if (!pcs) throw new Error(`bad chord ${chord}`);
  const out: number[] = [];
  for (let m = low; out.length < n; m++) if (pcs.includes(m % 12)) out.push(m);
  return out;
}

/** root of the chord in the octave starting at `low` */
export function rootOf(chord: string, low: number): number {
  const pc = CHORDS[chord][0];
  let m = low;
  while (m % 12 !== pc) m++;
  return m;
}

/** shift notes along the scale by `deg` steps (diatonic harmony) */
export function diatonic(midi: number, deg: number): number {
  let m = midi;
  const dir = Math.sign(deg);
  for (let i = 0; i < Math.abs(deg); i++) {
    m += dir;
    while (!inScale(m)) m += dir;
  }
  return m;
}

// -----------------------------------------------------------------------------
// the main theme: 8 bars, 4/4, eighth-note steps
// -----------------------------------------------------------------------------

export const THEME_SRC =
  'D5 - F#5 A5 - - F#5 A5 | B5 - A5 - E5 - - . | D5 - F#5 B5 - - A5 F#5 | E5 - - - - - . A4 |' +
  'B4 - D5 G5 - - F#5 E5 | F#5 - A5 D6 - - C#6 B5 | A5 - G5 - E5 - C#5 - | D5 - - - - - . . ';
export const THEME = parseLine(THEME_SRC, 8);
export const THEME_PROG = ['D', 'A', 'Bm', 'A', 'G', 'D', 'A7', 'D'];

/** the same tune in 6/8 for full sail */
export const THEME_68 = parseLine(
  'D5 - F#5 A5 F#5 A5 | B5 - A5 E5 - - | D5 - F#5 B5 A5 F#5 | E5 - - - - A4 |' +
  'B4 - D5 G5 F#5 E5 | F#5 - A5 D6 C#6 B5 | A5 - G5 E5 - C#5 | D5 - - - - - ', 6);

/** and as a waltz for town */
export const THEME_34 = parseLine(
  'D5 - F#5 A5 - - | B5 - A5 - E5 - | D5 - F#5 B5 - - | E5 - - - A4 - |' +
  'B4 - D5 G5 - - | F#5 - A5 D6 - - | C#6 B5 A5 G5 E5 C#5 | D5 - - - . . ', 6);

// -----------------------------------------------------------------------------
// generators
// -----------------------------------------------------------------------------

export type InstName =
  | 'uke' | 'harp' | 'koto' | 'bass' | 'marimba' | 'celesta' | 'glass' | 'pad' | 'warmpad' | 'darkpad' | 'drone'
  | 'whistle' | 'concertina' | 'brass' | 'lowbrass' | 'choir' | 'swell' | 'kit';

export type Rnd = () => number;
export type BarGen = (bar: number, rnd: Rnd) => NoteEv[];

export interface PartDef {
  inst: InstName;
  gain: number;
  pan?: number;
  /** reverb send 0..1 */
  verb?: number;
  bar: BarGen;
}

export interface StateDef {
  bpm: number;
  stepsPerBar: number;
  stepsPerBeat: number;
  /** swing amount 0..0.5 of a step for off-steps */
  swing?: number;
  /** level trim for the whole state (mix balance between states) */
  level?: number;
  /** crossfade time in seconds when entering this state */
  fade: number;
  /** music reverb return for this state */
  verb: number;
  parts: PartDef[];
  /** play this many bars, then move to the last calm state */
  thenCalmAfter?: number;
}

export const shift = (evs: NoteEv[], semis: number, stepMul = 1): NoteEv[] =>
  evs.map((e) => ({ ...e, step: e.step * stepMul, len: e.len * stepMul, midi: e.midi.map((m) => m + semis) }));

export const loopBars = (bars: NoteEv[][], semis = 0, stepMul = 1): BarGen => (i) => shift(bars[i % bars.length] ?? [], semis, stepMul);

export const vel = (evs: NoteEv[], k: number): NoteEv[] => evs.map((e) => ({ ...e, vel: Math.min(1, e.vel * k) }));

/** harmonise a melody a diatonic interval away */
export const harmony = (bars: NoteEv[][], deg: number): NoteEv[][] =>
  bars.map((b) => b.map((e) => ({ ...e, midi: e.midi.map((m) => diatonic(m, deg)) })));

/** a strum part: pattern chars per step: 'D' down, 'U' up (softer), 'd' muted down, '.' rest */
export function strum(prog: string[], pattern: string, low: number, n: number, barsPerChord = 1, ring = 2): BarGen {
  const pat = pattern.replace(/ /g, '');
  return (i) => {
    const ch = prog[Math.floor(i / barsPerChord) % prog.length];
    const notes = voicing(ch, low, n);
    const evs: NoteEv[] = [];
    for (let s = 0; s < pat.length; s++) {
      const c = pat[s];
      if (c === '.') continue;
      const down = c === 'D' || c === 'd';
      evs.push({ step: s, len: c === 'd' ? 1 : ring, midi: notes, vel: c === 'D' ? 0.85 : c === 'd' ? 0.5 : 0.6, strum: down ? 0.012 : -0.01 });
    }
    return evs;
  };
}

/** arpeggio over chord tones; pattern = space-separated indices or '.', one per step */
export function arpeggio(prog: string[], pattern: string, low: number, len = 2, barsPerChord = 1, v = 0.7): BarGen {
  const toks = pattern.trim().split(/\s+/);
  return (i) => {
    const ch = prog[Math.floor(i / barsPerChord) % prog.length];
    const tones = voicing(ch, low, 8);
    const evs: NoteEv[] = [];
    toks.forEach((t, s) => {
      if (t === '.') return;
      evs.push({ step: s, len, midi: [tones[Number(t)]], vel: v * (s === 0 ? 1.1 : 1) });
    });
    return evs;
  };
}

/** bass from a pattern of 'R' root, '5' fifth, '3' third, '8' octave, '.' rest, '-' tie */
export function bassline(prog: string[], pattern: string, low: number, barsPerChord = 1, v = 0.8): BarGen {
  const toks = pattern.trim().split(/\s+/);
  return (i) => {
    const ch = prog[Math.floor(i / barsPerChord) % prog.length];
    const r = rootOf(ch, low);
    const tones = voicing(ch, r, 4); // root, third, fifth, octave
    const evs: NoteEv[] = [];
    let last: NoteEv | null = null;
    toks.forEach((t, s) => {
      if (t === '.') { last = null; return; }
      if (t === '-') { if (last) last.len++; return; }
      const m = t === 'R' ? tones[0] : t === '3' ? tones[1] : t === '5' ? tones[2] : tones[3];
      last = { step: s, len: 1, midi: [m], vel: v * (s === 0 ? 1.1 : 1) };
      evs.push(last);
    });
    return evs;
  };
}

/** sustained chord, one per `barsPerChord`, lasting that long */
export function padChords(prog: string[], low: number, n: number, steps: number, barsPerChord = 1, v = 0.6): BarGen {
  return (i) => {
    if (i % barsPerChord !== 0) return [];
    const ch = prog[Math.floor(i / barsPerChord) % prog.length];
    return [{ step: 0, len: steps * barsPerChord, midi: voicing(ch, low, n), vel: v }];
  };
}

export const drumLoop = (lines: Partial<Record<DrumKey, string>>, steps: number): BarGen => loopBars(parseDrums(lines, steps));

/** keep only events passing a probability (per bar), deterministic per rnd */
export const sometimes = (p: number, g: BarGen): BarGen => (i, rnd) => (rnd() < p ? g(i, rnd) : []);
export const onlyBars = (pred: (i: number) => boolean, g: BarGen): BarGen => (i, rnd) => (pred(i) ? g(i, rnd) : []);
export const thin = (p: number, g: BarGen): BarGen => (i, rnd) => g(i, rnd).filter(() => rnd() < p);
export const either = (pred: (i: number) => boolean, a: BarGen, b: BarGen): BarGen => (i, rnd) => (pred(i) ? a(i, rnd) : b(i, rnd));

/** random notes from a pitch set at random steps (bells, drips) */
export function scatter(set: number[], steps: number, maxN: number, len: number, v: number): BarGen {
  return (_i, rnd) => {
    const n = Math.floor(rnd() * (maxN + 1));
    const evs: NoteEv[] = [];
    for (let k = 0; k < n; k++) evs.push({ step: Math.floor(rnd() * steps), len, midi: [set[Math.floor(rnd() * set.length)]], vel: v * (0.6 + 0.4 * rnd()) });
    return evs;
  };
}

// -----------------------------------------------------------------------------
// the states
// -----------------------------------------------------------------------------

const NIGHT_PROG = ['Bm', 'G', 'D', 'A', 'Bm', 'G', 'Em', 'F#m'];
const DEEP_SET = ['B4', 'D5', 'E5', 'F#5', 'A5', 'B5', 'D6', 'F#6'].map(nm);
export const COMBAT_PROG = ['Bm', 'Bm', 'G', 'A', 'Bm', 'Bm', 'Em', 'F#m'];
export const BOSS_PROG = ['Bm', 'Bm', 'G', 'G', 'Em', 'Em', 'F#m', 'F#m'];
const FINALE_PROG = ['Bm', 'A', 'Bm', 'A', 'G', 'D', 'A', 'D'];

// 16-step bars: the theme's eighths become pairs of sixteenths
const THEME_16 = THEME.map((b) => shift(b, 0, 2));

export const BOSS_OSTINATO = parseLine('B1! . . B1 . . D2 . C#2 . . B1 . A1 B1 . ', 16)[0];
export const ostFollow = (prog: string[]): BarGen => (i) => {
  const r = rootOf(prog[i % prog.length], nm('F#1'));
  const d = r - nm('B1');
  return BOSS_OSTINATO.map((e) => ({ ...e, midi: e.midi.map((m) => {
    let x = m + d;
    while (!inScale(x)) x--;
    return x;
  }) }));
};

export const urgent = (prog: string[]): BarGen => arpeggio(prog, '0 2 4 2 3 2 4 2 0 2 4 2 3 2 5 4', nm('F#4'), 1, 1, 0.6);

const bossDrums = drumLoop({
  B: 'x.....x.x....... | x.....x.x.....x. | x.....x.x....... | x.....x.x...x.x.',
  I: 'x.........x..... | x.........x..... | x.........x..... | x.......x.x.xxxx',
  S: '....x.......x... | ....x.......x... | ....x.......x... | ....x.......x.xx',
  H: 'o.o.o.o.o.o.o.o. | o.o.o.o.o.o.o.o. | o.o.o.o.o.o.o.o. | o.o.o.o.o.o.o.o.',
}, 16);

export const MUSIC: Record<Exclude<MusicState, 'silence'>, StateDef> = {
  title: {
    bpm: 88, stepsPerBar: 8, stepsPerBeat: 2, fade: 3, verb: 0.45, level: 1.5,
    parts: [
      { inst: 'celesta', gain: 0.5, pan: 0.1, verb: 0.5, bar: onlyBars((i) => i % 16 < 8, loopBars(THEME)) },
      { inst: 'whistle', gain: 0.42, pan: 0, verb: 0.4, bar: onlyBars((i) => i % 16 >= 8, loopBars(THEME)) },
      { inst: 'harp', gain: 0.4, pan: -0.25, verb: 0.5, bar: arpeggio(THEME_PROG, '0 1 2 3 4 3 2 1', nm('D4'), 2) },
      { inst: 'warmpad', gain: 0.2, verb: 0.6, bar: padChords(THEME_PROG, nm('F#3'), 3, 8) },
      { inst: 'bass', gain: 0.45, bar: onlyBars((i) => i % 16 >= 8, bassline(THEME_PROG, 'R - . 5 R - . .', nm('D2'))) },
      { inst: 'uke', gain: 0.3, pan: 0.3, bar: onlyBars((i) => i % 16 >= 8, strum(THEME_PROG, 'D . D U . U D U', nm('F#4'), 4)) },
      { inst: 'kit', gain: 0.32, bar: onlyBars((i) => i % 16 >= 8, drumLoop({ H: 'o.o.x.o.', G: '..o..x..', M: 'x.....o.' }, 8)) },
    ],
  },
  explore_day: {
    bpm: 104, stepsPerBar: 8, stepsPerBeat: 2, swing: 0.12, fade: 3, verb: 0.3, level: 1.0,
    parts: [
      { inst: 'uke', gain: 0.32, pan: 0.25, bar: either((i) => i % 8 === 7, strum(THEME_PROG, 'D . . . . . . .', nm('F#4'), 4, 1, 6), strum(THEME_PROG, 'D . D U . U D U', nm('F#4'), 4)) },
      // the theme in fragments: two bars at a time, often left out for air
      { inst: 'marimba', gain: 0.42, pan: -0.15, verb: 0.3, bar: (i, rnd) => {
        const phrase = Math.floor(i / 2);
        const seed = Math.sin(phrase * 12.9898) * 43758.5453;
        const on = seed - Math.floor(seed) < 0.6;
        return on && i % 16 < 12 ? THEME[i % 8] : thin(0.6, arpeggio(THEME_PROG, '. . 2 . 4 . 3 .', nm('D5'), 1))(i, rnd);
      } },
      { inst: 'bass', gain: 0.5, bar: bassline(THEME_PROG, 'R - . 5 . . R .', nm('D2')) },
      { inst: 'kit', gain: 0.3, bar: either((i) => i % 8 === 7, drumLoop({ M: 'x.......' }, 8), (i, rnd) => thin(0.9, drumLoop({ H: 'o.o.x.o.|o.o.x.oo', G: '...x..o.|...x.o.o', M: 'x.....x.|x.......' }, 8))(i, rnd)) },
      { inst: 'whistle', gain: 0.3, verb: 0.4, bar: onlyBars((i) => i % 32 >= 24 && i % 32 < 28, loopBars(THEME)) },
    ],
  },
  explore_night: {
    bpm: 72, stepsPerBar: 8, stepsPerBeat: 2, fade: 3.5, verb: 0.55, level: 1.5,
    parts: [
      { inst: 'darkpad', gain: 0.22, verb: 0.6, bar: padChords(NIGHT_PROG, nm('F#3'), 3, 8) },
      { inst: 'celesta', gain: 0.4, pan: 0.2, verb: 0.6, bar: (i, rnd) => (Math.floor(i / 2) % 3 !== 2 ? loopBars(THEME, 12)(i, rnd) : []) },
      { inst: 'harp', gain: 0.32, pan: -0.3, verb: 0.6, bar: sometimes(0.7, arpeggio(NIGHT_PROG, '0 . 1 . 2 . 1 .', nm('B2'), 3)) },
      { inst: 'glass', gain: 0.18, pan: 0.4, verb: 0.8, bar: scatter(['C#6', 'G5', 'E6', 'B5'].map(nm), 8, 1, 4, 0.5) },
      { inst: 'kit', gain: 0.2, bar: drumLoop({ T: 'o.......|........' }, 8) },
    ],
  },
  sail: {
    bpm: 76, stepsPerBar: 6, stepsPerBeat: 3, fade: 2.5, verb: 0.3, level: 0.9,
    parts: [
      { inst: 'whistle', gain: 0.42, verb: 0.35, bar: either((i) => i % 16 < 8, loopBars(THEME_68), loopBars(harmony(THEME_68, 2).map((b) => vel(b, 0.7)))) },
      { inst: 'concertina', gain: 0.3, pan: -0.25, bar: onlyBars((i) => i % 16 >= 8, loopBars(THEME_68)) },
      { inst: 'uke', gain: 0.36, pan: 0.3, bar: strum(THEME_PROG, 'D . U D . U', nm('F#4'), 4) },
      { inst: 'bass', gain: 0.5, bar: bassline(THEME_PROG, 'R . . 5 . .', nm('D2')) },
      { inst: 'kit', gain: 0.38, bar: drumLoop({ K: 'x..o..|x..o..', C: '...x..|...x.o', J: 'xooxoo|xooxoo', G: '.o...o|.o..oo' }, 6) },
    ],
  },
  underwater: {
    bpm: 64, stepsPerBar: 8, stepsPerBeat: 2, fade: 3, verb: 0.8, level: 1.2,
    parts: [
      { inst: 'warmpad', gain: 0.26, verb: 0.8, bar: padChords(['Dmaj7', 'Bm7', 'Gmaj7', 'Asus4'], nm('F#3'), 4, 8, 2) },
      { inst: 'harp', gain: 0.36, pan: -0.2, verb: 0.8, bar: arpeggio(['Dmaj7', 'Dmaj7', 'Bm7', 'Bm7', 'Gmaj7', 'Gmaj7', 'Asus4', 'A'], '0 1 2 3 4 3 2 1', nm('D4'), 3) },
      { inst: 'celesta', gain: 0.3, pan: 0.3, verb: 0.9, bar: onlyBars((i) => i % 16 >= 8 && i % 2 === 0, loopBars(THEME, 12)) },
      { inst: 'bass', gain: 0.35, verb: 0.4, bar: bassline(['Dmaj7', 'Dmaj7', 'Bm7', 'Bm7', 'Gmaj7', 'Gmaj7', 'Asus4', 'A'], 'R - - - 5 - - -', nm('D2')) },
    ],
  },
  deep: {
    bpm: 56, stepsPerBar: 8, stepsPerBeat: 2, fade: 4, verb: 0.9, level: 1.4,
    parts: [
      { inst: 'drone', gain: 0.3, verb: 0.5, bar: (i) => (i % 4 === 0 ? [{ step: 0, len: 32, midi: [nm('B1'), nm('F#2')], vel: 0.7 }] : []) },
      { inst: 'darkpad', gain: 0.16, verb: 0.9, bar: padChords(['Bm', 'G', 'Em', 'Bm'], nm('D3'), 3, 8, 4) },
      { inst: 'glass', gain: 0.3, pan: 0.3, verb: 0.9, bar: scatter(DEEP_SET, 8, 3, 6, 0.6) },
      { inst: 'swell', gain: 0.22, pan: -0.3, verb: 1, bar: (i, rnd) => (i % 4 === 2 ? [{ step: 0, len: 14, midi: [nm(['B3', 'D4', 'F#4'][Math.floor(rnd() * 3)])], glideTo: nm(['E4', 'A3', 'B3'][Math.floor(rnd() * 3)]), vel: 0.7 }] : []) },
      { inst: 'celesta', gain: 0.22, pan: -0.1, verb: 1, bar: onlyBars((i) => i % 16 === 8 || i % 16 === 9, loopBars(THEME, 0)) },
    ],
  },
  town: {
    bpm: 150, stepsPerBar: 6, stepsPerBeat: 2, fade: 2.5, verb: 0.25, level: 1.04,
    parts: [
      { inst: 'concertina', gain: 0.38, pan: 0.1, bar: either((i) => i % 16 < 8, loopBars(THEME_34), loopBars(harmony(THEME_34, -2))) },
      { inst: 'marimba', gain: 0.38, pan: -0.2, bar: onlyBars((i) => i % 16 >= 8, loopBars(THEME_34)) },
      { inst: 'bass', gain: 0.55, bar: bassline(THEME_PROG, 'R - . . . .', nm('D2')) },
      { inst: 'concertina', gain: 0.2, pan: -0.3, bar: (i) => voicingStabs(THEME_PROG[i % 8]) },
      { inst: 'kit', gain: 0.3, bar: drumLoop({ K: 'o.....', W: '..o.o.|..o.oo', J: '..o.o.' }, 6) },
    ],
  },
  combat: {
    bpm: 144, stepsPerBar: 16, stepsPerBeat: 4, fade: 2, verb: 0.2, level: 0.96,
    parts: [
      { inst: 'koto', gain: 0.3, pan: 0.25, bar: arpeggio(COMBAT_PROG, '0 0 2 0 3 0 2 0 0 0 2 0 3 2 3 4', nm('B3'), 1, 1, 0.6) },
      { inst: 'bass', gain: 0.55, bar: bassline(COMBAT_PROG, 'R . R . R . R . R . R . 5 . R .', nm('A1')) },
      { inst: 'brass', gain: 0.32, pan: -0.15, bar: (i) => [{ step: 0, len: 3, midi: voicing(COMBAT_PROG[i % 8], nm('D4'), 3), vel: 0.85 }, { step: 6, len: 2, midi: voicing(COMBAT_PROG[i % 8], nm('D4'), 3), vel: 0.6 }] },
      { inst: 'brass', gain: 0.34, pan: 0.05, verb: 0.3, bar: onlyBars((i) => i % 16 >= 8 && i % 16 < 12, loopBars(THEME_16)) },
      { inst: 'kit', gain: 0.42, bar: drumLoop({
        K: 'x..x..x.x..x..x. | x..x..x.x..x.xx.',
        S: '....x.......x... | ....x.......x.ox',
        G: '..o..o.o..o.o.oo | ..o..o.o..o.....',
        H: 'oooooooooooooooo | oooooooooooooooo',
      }, 16) },
    ],
  },
  boss: {
    bpm: 132, stepsPerBar: 16, stepsPerBeat: 4, fade: 2, verb: 0.35, level: 0.5,
    parts: [
      { inst: 'lowbrass', gain: 0.42, bar: ostFollow(BOSS_PROG) },
      { inst: 'koto', gain: 0.26, pan: 0.3, bar: urgent(BOSS_PROG) },
      { inst: 'darkpad', gain: 0.2, verb: 0.5, bar: padChords(BOSS_PROG, nm('F#3'), 3, 16) },
      { inst: 'brass', gain: 0.3, pan: -0.2, bar: onlyBars((i) => i % 2 === 1, (i) => [{ step: 12, len: 4, midi: voicing(BOSS_PROG[i % 8], nm('D4'), 3), vel: 0.9 }]) },
      { inst: 'kit', gain: 0.45, bar: bossDrums },
    ],
  },
  finale: {
    bpm: 132, stepsPerBar: 16, stepsPerBeat: 4, fade: 3, verb: 0.45, level: 0.45,
    parts: [
      { inst: 'lowbrass', gain: 0.4, bar: ostFollow(FINALE_PROG) },
      { inst: 'koto', gain: 0.22, pan: 0.3, bar: urgent(FINALE_PROG) },
      { inst: 'choir', gain: 0.3, verb: 0.7, bar: padChords(FINALE_PROG, nm('F#3'), 3, 16) },
      // the main theme fighting through, on brass and whistle
      { inst: 'brass', gain: 0.36, verb: 0.4, bar: loopBars(THEME_16, -12) },
      { inst: 'whistle', gain: 0.3, verb: 0.4, bar: onlyBars((i) => i % 16 >= 8, loopBars(THEME_16)) },
      { inst: 'kit', gain: 0.45, bar: bossDrums },
    ],
  },
  victory: {
    bpm: 112, stepsPerBar: 8, stepsPerBeat: 2, fade: 1, verb: 0.45, thenCalmAfter: 5, level: 0.65,
    parts: [
      { inst: 'brass', gain: 0.42, verb: 0.4, bar: loopBars(parseLine('D5! - F#5 A5 - - F#5 A5 | B5 - A5 - G5 - E5 - | F#5! - - - - - - - | . . . . . . . . | . . . . . . . . | . . . . . . . .', 8)) },
      { inst: 'brass', gain: 0.3, pan: -0.2, bar: loopBars(parseLine('D4+F#4+A4! - . . D4+F#4+A4 - - . | G4+B4+D5 - . . A4+C#5+E5 - - . | D4+F#4+A4+D5! - - - - - - - | . . . . . . . . | . . . . . . . . | . . . . . . . .', 8)) },
      { inst: 'uke', gain: 0.32, pan: 0.3, bar: (i, r) => (i < 2 ? strum(['D', 'G'], 'D . D U D U D U', nm('F#4'), 4)(i, r) : i === 2 ? strum(['D'], 'D . . . . . . .', nm('F#4'), 4, 1, 8)(i, r) : []) },
      { inst: 'harp', gain: 0.6, verb: 0.6, bar: (i, r) => (i >= 3 ? arpeggio(['D', 'D', 'D', 'G', 'D', 'D'], '0 1 2 3 4 3 2 1', nm('D4'), 3)(i, r) : []) },
      { inst: 'warmpad', gain: 0.3, verb: 0.6, bar: (i) => (i === 2 ? [{ step: 0, len: 24, midi: voicing('D', nm('F#3'), 4), vel: 0.7 }] : []) },
      { inst: 'bass', gain: 0.5, bar: (i, r) => (i < 3 ? bassline(['D', 'G', 'D'], 'R - - - 5 - - -', nm('D2'))(i, r) : []) },
      { inst: 'kit', gain: 0.45, bar: loopBars(parseDrums({ I: 'x...x...|x...x.xx|x.......|........|........|........', Y: '........|......x.|x.......|........|........|........' }, 8)) },
    ],
  },
};

function voicingStabs(ch: string): NoteEv[] {
  const v = voicing(ch, nm('F#4'), 3);
  return [{ step: 2, len: 1, midi: v, vel: 0.55 }, { step: 4, len: 1, midi: v, vel: 0.5 }];
}

/** music states that are "calm" (victory returns to the last one of these) */
export const CALM_STATES: readonly MusicState[] = ['explore_day', 'explore_night', 'sail', 'underwater', 'deep', 'town', 'title'];

/** deterministic small RNG (mulberry32) for repeatable generation */
export function seeded(seed: number): Rnd {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

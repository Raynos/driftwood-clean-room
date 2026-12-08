// Music and ambience by place. Pure data and functions (no Web Audio), so tests can call them.
//
// Every region plays the same 8-bar main theme, re-harmonised by modal shift (the tune moved
// along the home scale so it centres on another mode: E dorian for the lighthouse, F# phrygian
// for the dunes, B aeolian for the Dry Deep...), then transposed to the region's own key and
// re-orchestrated with its own instruments, tempo and a signature motif. Fights and bosses are
// the region's theme re-voiced (its key, lead and motif over a fight rhythm section), so a
// fight at the lighthouse still sounds like the lighthouse.
//
// Everything is generated in the home key's pitch space (D major and its modes) and shifted by
// the region's `semis` at the end, so the existing generators and the scale tests still apply.

import type { AmbienceParams, MusicState } from '../sim/api';
import { PLACES, type Layer, type PlaceId } from '../world/layout';
import {
  BOSS_OSTINATO, type BarGen, CHORDS, type DrumKey, type InstName, MUSIC, type NoteEv, type PartDef, SCALE_PCS,
  type StateDef, THEME, THEME_34, THEME_68, arpeggio, bassline, diatonic, drumLoop, harmony, inScale, nm, onlyBars,
  padChords, parseLine, rootOf, strum, thin, voicing,
} from './patterns';

// -----------------------------------------------------------------------------
// regions and the places in them
// -----------------------------------------------------------------------------

export type RegionId =
  | 'driftwood' | 'port' | 'sea' | 'lighthouse' | 'falls' | 'coral' | 'dunes' | 'ember' | 'deep' | 'throne' | 'storm';

export const REGION_IDS: readonly RegionId[] = ['driftwood', 'port', 'sea', 'lighthouse', 'falls', 'coral', 'dunes', 'ember', 'deep', 'throne', 'storm'];

/** every place in the zone belongs to the region whose music fits it best (a compile error if one is missing) */
export const PLACE_REGION: Record<PlaceId, RegionId> = {
  driftwood: 'driftwood', camp: 'driftwood', sands: 'driftwood', twinpalms: 'driftwood', hermit: 'driftwood',
  port: 'port', stiltwick: 'port', cutthroat: 'port', skull: 'port',
  lighthouse: 'lighthouse', shoals: 'lighthouse', stiltreef: 'lighthouse', wreck: 'lighthouse', lastlight: 'lighthouse',
  turtle: 'sea',
  atoll: 'coral', coral: 'coral', kelpshelf: 'coral',
  ember: 'ember', forge: 'ember', mossback: 'ember',
  stormwatch: 'storm', teeth: 'storm', maelstrom: 'storm', keep: 'storm',
  falls: 'falls', quarry: 'falls',
  dunes: 'dunes', bonefields: 'dunes',
  lanternroot: 'deep', kelpwood: 'deep', fleet: 'deep', hollow: 'deep', trench: 'deep',
  throne: 'throne', crown: 'throne', palace: 'throne',
};

type PlaceLite = { id: string; layer: Layer; x: number; z: number; r: number };
const PLACE_BY_ID = new Map<string, PlaceLite>((PLACES as readonly PlaceLite[]).map((p) => [p.id, p]));

/** how far (m) the listener may stray past a place's edge before the place counts as left
 *  (the sim keeps a place a few metres past its border, and the camera trails the player) */
export const PLACE_SLACK = 14;

export interface RegionInput {
  /** the last place the sim announced ('place:enter') */
  place?: string | null;
  /** the current layer ('layer:change'); guessed from the music state when unknown */
  layer?: Layer | null;
  /** the music state the game asked for */
  state: MusicState;
  /** storm strength 0..1 */
  storm?: number;
  /** listener position: a place the listener has clearly left no longer counts */
  pos?: { x: number; z: number } | null;
}

function layerOf(inp: RegionInput): Layer {
  if (inp.layer) return inp.layer;
  return inp.state === 'deep' ? 'deep' : inp.state === 'underwater' ? 'sea' : 'surface';
}

/** a place still holds while the listener is inside it (with slack) and on a layer it covers */
function placeHolds(p: PlaceLite, layer: Layer, pos?: { x: number; z: number } | null): boolean {
  if (layer === 'surface' && p.layer !== 'surface') return false;
  if (layer === 'deep' && p.layer !== 'deep') return false;
  if (pos && Math.hypot(pos.x - p.x, pos.z - p.z) > p.r + PLACE_SLACK) return false;
  return true;
}

/** the smallest place around a point on a layer (the world's own rule, without heights) */
export function placeNear(x: number, z: number, layer: Layer): PlaceLite | null {
  let best: PlaceLite | null = null;
  for (const p of PLACE_BY_ID.values()) {
    if (p.layer !== layer && !(layer === 'sea' && p.layer === 'surface')) continue;
    if (Math.hypot(x - p.x, z - p.z) > p.r) continue;
    if (!best || p.r < best.r || (p.layer === layer && best.layer !== layer)) best = p;
  }
  return best;
}

/**
 * Which region's music plays. Pure.
 *   the finale is the Throne; a storm on the water is the storm; under sail is the open sea;
 *   otherwise the place's region (falling back to where the listener is), and with no place at
 *   all the Dry Deep below or the open sea above.
 */
export function regionOf(inp: RegionInput): RegionId {
  if (inp.state === 'finale') return 'throne';
  const layer = layerOf(inp);
  const surfaceish = layer !== 'deep' && inp.state !== 'underwater' && inp.state !== 'deep';
  if (surfaceish && (inp.storm ?? 0) >= 0.5) return 'storm';
  if (inp.state === 'sail') return 'sea';
  let p = inp.place ? PLACE_BY_ID.get(inp.place) ?? null : null;
  if (p && !placeHolds(p, layer, inp.pos)) p = null;
  if (!p && inp.pos) p = placeNear(inp.pos.x, inp.pos.z, layer);
  if (p) return PLACE_REGION[p.id as PlaceId] ?? (layer === 'deep' ? 'deep' : 'sea');
  return layer === 'deep' ? 'deep' : 'sea';
}

// -----------------------------------------------------------------------------
// themes
// -----------------------------------------------------------------------------

export type RegionMode = 'day' | 'night' | 'under' | 'combat' | 'boss';
export const REGION_MODES: readonly RegionMode[] = ['day', 'night', 'under', 'combat', 'boss'];

type Meter = '4/4' | '6/8' | '3/4';
type Comp =
  | { kind: 'strum'; inst: InstName; pattern: string; low: string }
  | { kind: 'arp'; inst: InstName; pattern: string; low: string; len: number }
  | { kind: 'stab'; inst: InstName; steps: number[]; low: string }
  | { kind: 'swell'; inst: InstName };
type Low =
  | { kind: 'bass'; inst: InstName; pattern: string; low: string }
  | { kind: 'drone'; inst: InstName; low: string };

export interface RegionTheme {
  id: RegionId;
  name: string;
  /** which mode of the home scale the tune is shifted to: 0 ionian, 1 dorian, 2 phrygian, 3 lydian, 4 mixolydian, 5 aeolian */
  deg: number;
  /** transposition from the home key, in semitones */
  semis: number;
  bpm: number;
  meter: Meter;
  swing?: number;
  /** tempo of the region's fight voicing (the boss runs a little slower and heavier) */
  fightBpm: number;
  /** carries the main theme */
  lead: InstName;
  /** where the lead sits (MIDI note the tune is centred on) */
  leadAt: number;
  /** plays the motif */
  motifInst: InstName;
  /** the region's signature figure: one bar, home pitch space (before `semis`) */
  motif: string;
  comp: Comp;
  pad?: InstName;
  low: Low;
  /** day percussion, home grid */
  kit?: Partial<Record<DrumKey, string>>;
  /** the chord over each bar of the theme (home key names); default: the theme's own chords, shifted with the tune */
  prog?: string[];
  /** brass-like stabs in fights */
  stab: InstName;
  /** fight percussion accent layered on the shared fight kit */
  fightKit?: Partial<Record<DrumKey, string>>;
  /** sparse regions only state the full tune every other cycle */
  sparse?: boolean;
  verb: number;
  fade: number;
  bed: RegionBed;
}

/** the region's ambience bed (see ambience.ts) */
export type RegionBed = 'palms' | 'harbour' | 'rigging' | 'lamp' | 'falls' | 'reef' | 'sand' | 'magma' | 'lantern' | 'throne' | 'gale';
export const REGION_BEDS: readonly RegionBed[] = ['palms', 'harbour', 'rigging', 'lamp', 'falls', 'reef', 'sand', 'magma', 'lantern', 'throne', 'gale'];

export const REGIONS: Record<RegionId, RegionTheme> = {
  driftwood: {
    id: 'driftwood', name: 'Driftwood Isle', deg: 0, semis: 0, bpm: 104, meter: '4/4', swing: 0.12, fightBpm: 144,
    lead: 'marimba', leadAt: 76, motifInst: 'whistle', motif: 'A5 - F#5 . A5 F#5 D5 -',
    comp: { kind: 'strum', inst: 'uke', pattern: 'D . D U . U D U', low: 'F#4' },
    low: { kind: 'bass', inst: 'bass', pattern: 'R - . 5 . . R .', low: 'D2' },
    kit: { H: 'o.o.x.o.|o.o.x.oo', G: '...x..o.|...x.o.o', M: 'x.....x.|x.......' },
    stab: 'brass', verb: 0.3, fade: 3, bed: 'palms',
  },
  port: {
    id: 'port', name: 'Port Barnacle', deg: 0, semis: 5, bpm: 150, meter: '3/4', fightBpm: 152,
    lead: 'concertina', leadAt: 74, motifInst: 'marimba', motif: 'A5 B5 A5 G5 F#5 -',
    comp: { kind: 'stab', inst: 'concertina', steps: [2, 4], low: 'F#4' },
    low: { kind: 'bass', inst: 'bass', pattern: 'R - . . 5 .', low: 'A1' },
    kit: { K: 'o.....', W: '..o.o.|..o.oo', J: '..o.o.' },
    stab: 'concertina', fightKit: { W: '..o...o...o...o.' }, verb: 0.25, fade: 2.5, bed: 'harbour',
  },
  sea: {
    id: 'sea', name: 'The open sea', deg: 4, semis: 0, bpm: 76, meter: '6/8', fightBpm: 140,
    lead: 'whistle', leadAt: 79, motifInst: 'concertina', motif: 'E5 - - A5 G5 E5',
    comp: { kind: 'strum', inst: 'uke', pattern: 'D . U D . U', low: 'E4' },
    low: { kind: 'bass', inst: 'bass', pattern: 'R . . 5 . .', low: 'D2' },
    kit: { B: 'x.....|x..o..', J: 'xooxoo|xooxoo', C: '...x..|...x.o' },
    prog: ['A', 'G', 'D', 'A', 'Em', 'G', 'A', 'A'],
    stab: 'brass', verb: 0.3, fade: 2.5, bed: 'rigging',
  },
  lighthouse: {
    id: 'lighthouse', name: 'Lighthouse Rock', deg: 1, semis: 0, bpm: 84, meter: '4/4', fightBpm: 136,
    lead: 'whistle', leadAt: 78, motifInst: 'glass', motif: 'B5 - - - E5 - - -',
    comp: { kind: 'arp', inst: 'harp', pattern: '0 . 2 . 1 . 2 .', low: 'E3', len: 3 },
    pad: 'warmpad',
    low: { kind: 'bass', inst: 'bass', pattern: 'R - - - . . . .', low: 'D2' },
    stab: 'brass', sparse: true, verb: 0.5, fade: 3.5, bed: 'lamp',
  },
  falls: {
    id: 'falls', name: 'Glasswater Falls', deg: 3, semis: -2, bpm: 66, meter: '4/4', fightBpm: 128,
    lead: 'glass', leadAt: 79, motifInst: 'celesta', motif: 'C#6 B5 A5 G5 F#5 E5 D5 -',
    comp: { kind: 'arp', inst: 'harp', pattern: '0 1 2 3 4 3 2 1', low: 'G3', len: 2 },
    pad: 'pad',
    low: { kind: 'drone', inst: 'pad', low: 'G2' },
    prog: ['Gmaj7', 'D', 'Em7', 'D', 'A', 'Gmaj7', 'D', 'Gadd9'],
    stab: 'brass', sparse: true, verb: 0.7, fade: 3.5, bed: 'falls',
  },
  coral: {
    id: 'coral', name: 'The Coral Gardens', deg: 0, semis: 1, bpm: 92, meter: '4/4', fightBpm: 132,
    lead: 'celesta', leadAt: 79, motifInst: 'marimba', motif: 'A4 D5 F#5 A5 . F#5 A5 D6',
    comp: { kind: 'arp', inst: 'harp', pattern: '0 2 1 3 2 4 3 5', low: 'D4', len: 2 },
    pad: 'warmpad',
    low: { kind: 'bass', inst: 'bass', pattern: 'R - - 5 - - 3 -', low: 'D2' },
    kit: { J: '.o.o.o.o|.o.o.ooo', G: '......o.|..o.....' },
    prog: ['Dmaj7', 'A', 'Bm7', 'A', 'Gmaj7', 'Dmaj7', 'Asus4', 'D'],
    stab: 'marimba', verb: 0.6, fade: 3, bed: 'reef',
  },
  dunes: {
    id: 'dunes', name: 'The Shell Dunes', deg: 2, semis: 0, bpm: 96, meter: '4/4', fightBpm: 138,
    lead: 'koto', leadAt: 71, motifInst: 'whistle', motif: 'F#5 G5 F#5 E5 F#5 - - .',
    comp: { kind: 'swell', inst: 'drone' },
    low: { kind: 'bass', inst: 'bass', pattern: 'R . . R . . 5 .', low: 'D2' },
    kit: { M: 'x..x..x.|x..x.x..', G: '...x...x|..x...xx', J: 'o.o.o.o.|o.o.o.o.' },
    prog: ['F#m', 'G', 'F#m', 'Em', 'F#m', 'G', 'Em', 'F#m'],
    stab: 'brass', fightKit: { M: 'x..x..x.x..x..x.', G: '...x..x....x.xx.' }, verb: 0.45, fade: 3, bed: 'sand',
  },
  ember: {
    id: 'ember', name: 'Emberpeak', deg: 5, semis: 1, bpm: 116, meter: '4/4', fightBpm: 148,
    lead: 'brass', leadAt: 70, motifInst: 'lowbrass', motif: 'B2! - D3 C#3 B2 - F#2 -',
    comp: { kind: 'arp', inst: 'koto', pattern: '0 0 2 0 3 0 2 0', low: 'B3', len: 1 },
    pad: 'darkpad',
    low: { kind: 'bass', inst: 'bass', pattern: 'R . R . R . 5 .', low: 'A1' },
    kit: { B: 'x.......|x.....x.', T: '....x...|....x.xx', M: '..x...x.|..x...x.' },
    stab: 'brass', fightKit: { T: '......x.......x.' }, verb: 0.3, fade: 2.5, bed: 'magma',
  },
  deep: {
    id: 'deep', name: 'Lanternroot and the Dry Deep', deg: 5, semis: 0, bpm: 58, meter: '4/4', fightBpm: 126,
    lead: 'celesta', leadAt: 81, motifInst: 'glass', motif: 'F#5 . B5 . D6 . C#6 .',
    comp: { kind: 'arp', inst: 'harp', pattern: '0 . 1 . 2 . 1 .', low: 'B2', len: 3 },
    pad: 'darkpad',
    low: { kind: 'drone', inst: 'drone', low: 'F#1' },
    stab: 'brass', sparse: true, verb: 0.9, fade: 4, bed: 'lantern',
  },
  throne: {
    id: 'throne', name: 'The Throne of Tides', deg: 5, semis: -1, bpm: 52, meter: '4/4', fightBpm: 120,
    lead: 'lowbrass', leadAt: 57, motifInst: 'choir', motif: 'B4 - - - D5 - C#5 -',
    comp: { kind: 'swell', inst: 'swell' },
    low: { kind: 'drone', inst: 'drone', low: 'F#1' },
    kit: { B: 'x.....x.|........' },
    prog: ['Bm', 'Bm', 'G', 'G', 'Em', 'Em', 'F#m', 'F#m'],
    stab: 'lowbrass', verb: 0.8, fade: 4, bed: 'throne',
  },
  storm: {
    id: 'storm', name: 'Storms', deg: 1, semis: -2, bpm: 132, meter: '4/4', fightBpm: 156,
    lead: 'whistle', leadAt: 79, motifInst: 'koto', motif: 'E4 G4 B4 E5 G5 B5 E5 B4',
    comp: { kind: 'arp', inst: 'harp', pattern: '0 2 4 2 0 2 4 2', low: 'E3', len: 1 },
    pad: 'pad',
    low: { kind: 'bass', inst: 'lowbrass', pattern: 'R . R . R . 5 .', low: 'D2' },
    kit: { T: 'x..x..x.|x..x.xx.', S: '....x...|....x..x', Y: 'x.......|........' },
    prog: ['Em', 'D', 'Em', 'A', 'Em', 'D', 'Bm', 'Em'],
    stab: 'lowbrass', fightKit: { Y: 'x...............' }, verb: 0.35, fade: 2, bed: 'gale',
  },
};

const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const MODE_NAMES = ['major', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'minor'];

/** 'E dorian', 'Bb minor'... */
export function keyName(r: RegionTheme): string {
  return `${NOTE_NAMES[(((SCALE_PCS[r.deg] + r.semis) % 12) + 12) % 12]} ${MODE_NAMES[r.deg]}`;
}

/** the region's scale as pitch classes */
export function regionScale(r: RegionTheme): number[] {
  return SCALE_PCS.map((pc) => (((pc + r.semis) % 12) + 12) % 12);
}

// ---- harmony -----------------------------------------------------------------

/** diatonic triads on each degree of the home scale; the diminished vii borrows V (they share two notes) */
const DEGREE_TRIAD = ['D', 'Em', 'F#m', 'G', 'A', 'Bm', 'A'];
const THEME_DEGS = [0, 4, 5, 4, 3, 0, 4, 0];
const FIGHT_DEGS = [5, 5, 3, 4, 5, 5, 1, 2];
const BOSS_DEGS = [5, 5, 3, 3, 1, 1, 2, 2];
const shiftDegs = (degs: number[], by: number) => degs.map((d) => DEGREE_TRIAD[(((d + by) % 7) + 7) % 7]);

/** the theme's chords, moved with the tune */
export const progOf = (r: RegionTheme): string[] => r.prog ?? shiftDegs(THEME_DEGS, r.deg);
/** dorian, phrygian and aeolian regions fight on their own tonic; the bright ones on their relative minor */
const minorish = (r: RegionTheme) => r.deg === 1 || r.deg === 2 || r.deg === 5;
export const fightProgOf = (r: RegionTheme): string[] => shiftDegs(FIGHT_DEGS, minorish(r) ? r.deg - 5 : 0);
const bossProgOf = (r: RegionTheme): string[] => shiftDegs(BOSS_DEGS, minorish(r) ? r.deg - 5 : 0);

// ---- note helpers ----------------------------------------------------------------

const STEPS: Record<Meter, [number, number]> = { '4/4': [8, 2], '6/8': [6, 3], '3/4': [6, 2] };
const BASE_THEME: Record<Meter, NoteEv[][]> = { '4/4': THEME, '6/8': THEME_68, '3/4': THEME_34 };

const mapNotes = (evs: NoteEv[], f: (m: number) => number): NoteEv[] =>
  evs.map((e) => ({ ...e, midi: e.midi.map(f), ...(e.glideTo !== undefined ? { glideTo: f(e.glideTo) } : {}) }));

/** transpose a generator by `semis` (percussion untouched) */
const tr = (g: BarGen, semis: number): BarGen => (semis === 0 ? g : (i, rnd) => mapNotes(g(i, rnd), (m) => m + semis));
const scaleVel = (g: BarGen, k: number): BarGen => (i, rnd) => g(i, rnd).map((e) => ({ ...e, vel: Math.min(1, e.vel * k) }));
const silent: BarGen = () => [];

/** re-time bars from one grid to another (6-step meters into 16-step fight bars) */
function restep(bars: NoteEv[][], from: number, to: number): NoteEv[][] {
  const k = to / from;
  return bars.map((b) => b.map((e) => ({ ...e, step: Math.min(to - 1, Math.floor(e.step * k)), len: Math.max(1, Math.round(e.len * k)) })));
}

/** move whole bars by octaves so their average pitch sits nearest `at` */
function centre(bars: NoteEv[][], at: number): number {
  let sum = 0, n = 0;
  for (const b of bars) for (const e of b) for (const m of e.midi) { sum += m; n++; }
  if (!n) return 0;
  return Math.round((at - sum / n) / 12) * 12;
}

const at = (bars: NoteEv[][], i: number) => bars[((i % bars.length) + bars.length) % bars.length] ?? [];

/** the region's version of the main theme: modal shift, then the lead's octave (home pitch space) */
function themeBars(r: RegionTheme, meter: Meter, leadAt = r.leadAt): NoteEv[][] {
  const bars = harmony(BASE_THEME[meter], r.deg);
  const oct = centre(bars, leadAt - r.semis);
  return bars.map((b) => mapNotes(b, (m) => m + oct));
}

function motifBars(r: RegionTheme): NoteEv[][] {
  const steps = STEPS[r.meter][0];
  return parseLine(r.motif, steps);
}

/** the motif answered a third lower (diatonic) */
const answer = (bars: NoteEv[][]): NoteEv[][] => bars.map((b) => mapNotes(b, (m) => diatonic(m, -2)));

// ---- part builders (home pitch space) -------------------------------------------

function compGen(r: RegionTheme, prog: string[], steps: number): BarGen {
  const c = r.comp;
  switch (c.kind) {
    case 'strum': return strum(prog, c.pattern, nm(c.low), 4);
    case 'arp': return arpeggio(prog, c.pattern, nm(c.low), c.len);
    case 'stab': return (i) => {
      const v = voicing(prog[i % prog.length], nm(c.low), 3);
      return c.steps.filter((s) => s < steps).map((s, k) => ({ step: s, len: 1, midi: v, vel: k === 0 ? 0.6 : 0.5 }));
    };
    case 'swell': return (i, rnd) => {
      if (i % 2) return [];
      const ch = prog[i % prog.length];
      const tones = voicing(ch, nm('F#3'), 3);
      if (c.inst === 'drone') return [{ step: 0, len: steps * 2, midi: [rootOf(ch, nm('D3')), tones[2]], vel: 0.6 }];
      const from = tones[Math.floor(rnd() * 3)];
      const to = voicing(prog[(i + 1) % prog.length], nm('F#3'), 3)[Math.floor(rnd() * 3)];
      return [{ step: 0, len: steps * 2 - 2, midi: [from], glideTo: to, vel: 0.65 }];
    };
  }
}

function lowGen(r: RegionTheme, prog: string[], steps: number): BarGen {
  const l = r.low;
  if (l.kind === 'bass') return bassline(prog, l.pattern, nm(l.low));
  return (i) => (i % 2 ? [] : [{ step: 0, len: steps * 2, midi: [rootOf(prog[i % prog.length], nm(l.low)), rootOf(prog[i % prog.length], nm(l.low)) + 7].filter(inScale), vel: 0.6 }]);
}

const FIGHT_KIT: Partial<Record<DrumKey, string>> = {
  K: 'x..x..x.x..x..x. | x..x..x.x..x.xx.',
  S: '....x.......x... | ....x.......x.ox',
  H: 'oooooooooooooooo | oooooooooooooooo',
};
const BOSS_KIT: Partial<Record<DrumKey, string>> = {
  B: 'x.....x.x....... | x.....x.x.....x. | x.....x.x....... | x.....x.x...x.x.',
  S: '....x.......x... | ....x.......x... | ....x.......x... | ....x.......x.xx',
  H: 'o.o.o.o.o.o.o.o. | o.o.o.o.o.o.o.o. | o.o.o.o.o.o.o.o. | o.o.o.o.o.o.o.o.',
};
/** the timpani is tuned to D: only regions on D use it */
const BOSS_TIMP: Partial<Record<DrumKey, string>> = { I: 'x.........x..... | x.........x..... | x.........x..... | x.......x.x.xxxx' };

function kitGen(lines: Partial<Record<DrumKey, string>>[], steps: number): BarGen {
  const gens = lines.map((l) => drumLoop(l, steps));
  return (i, rnd) => gens.flatMap((g) => g(i, rnd));
}

/** the boss ostinato, following the chords, in the home scale */
const ostinato = (prog: string[]): BarGen => (i) => {
  const d = rootOf(prog[i % prog.length], nm('F#1')) - nm('B1');
  return BOSS_OSTINATO.map((e) => ({ ...e, midi: e.midi.map((m) => {
    let x = m + d;
    while (!inScale(x)) x--;
    return x;
  }) }));
};

const isPadLike = (i: InstName) => i === 'pad' || i === 'warmpad' || i === 'darkpad' || i === 'drone' || i === 'swell' || i === 'choir';

// ---- the voicings ----------------------------------------------------------------

/** level trims per region and mode, measured offline (harness: regionStats) so every region
 *  sits at the loudness of the state it replaces */
export const REGION_TRIM: Record<RegionId, Record<RegionMode, number>> = {
  driftwood: { day: 1.10, night: 1.23, under: 1.39, combat: 0.94, boss: 0.52 },
  port: { day: 1.17, night: 1.89, under: 1.35, combat: 0.96, boss: 0.70 },
  sea: { day: 0.98, night: 1.23, under: 1.48, combat: 0.97, boss: 0.71 },
  lighthouse: { day: 0.80, night: 0.95, under: 1.51, combat: 0.99, boss: 0.71 },
  falls: { day: 1.64, night: 1.95, under: 1.75, combat: 0.99, boss: 0.74 },
  coral: { day: 1.10, night: 1.15, under: 1.66, combat: 0.94, boss: 0.71 },
  dunes: { day: 1.16, night: 1.40, under: 1.48, combat: 0.87, boss: 0.70 },
  ember: { day: 1.05, night: 1.43, under: 1.75, combat: 0.84, boss: 0.68 },
  deep: { day: 1.23, night: 1.6, under: 2.13, combat: 1.01, boss: 0.74 },
  throne: { day: 0.91, night: 0.77, under: 1.88, combat: 0.98, boss: 0.74 },
  storm: { day: 1.06, night: 1.29, under: 1.58, combat: 0.98, boss: 0.52 },
};

/** the loudest a track's bus is ever set; quieter arrangements make up the rest in their part gains */
const LEVEL_MAX = 1.5;

/** no music track's bus is ever louder than this; crossfades keep the sum of tracks under it */
export const MUSIC_CEILING = 1.6;

function dayDef(r: RegionTheme): StateDef {
  const [steps, perBeat] = STEPS[r.meter];
  const prog = progOf(r);
  const theme = themeBars(r, r.meter);
  const motif = motifBars(r);
  const ans = answer(motif);
  const s = r.semis;
  const parts: PartDef[] = [];
  // the tune: bars 0-7 of every 16, the second half again at 12-15; sparse regions rest every other cycle
  parts.push({ inst: r.lead, gain: 0.4, pan: -0.1, verb: 0.35, bar: tr((i) => {
    const c = i % 16;
    if (r.sparse && Math.floor(i / 16) % 2 === 1 && c < 8) return [];
    return c < 8 ? at(theme, c) : c >= 12 ? at(theme, c - 8) : [];
  }, s) });
  // the motif answers in the gap
  parts.push({ inst: r.motifInst, gain: r.motifInst === 'lowbrass' ? 0.32 : 0.34, pan: 0.2, verb: 0.45, bar: tr((i) => {
    const c = i % 16;
    if (r.sparse && Math.floor(i / 16) % 2 === 1 && c < 8) return c % 4 === 1 ? at(motif, 0) : [];
    return c === 8 || c === 10 ? at(motif, 0) : c === 9 ? at(ans, 0) : [];
  }, s) });
  parts.push({ inst: r.comp.inst, gain: isPadLike(r.comp.inst) ? 0.2 : 0.3, pan: 0.25, verb: 0.4, bar: tr(compGen(r, prog, steps), s) });
  if (r.pad) parts.push({ inst: r.pad, gain: 0.18, verb: 0.6, bar: tr(padChords(prog, nm('F#3'), 3, steps), s) });
  parts.push({ inst: r.low.inst, gain: r.low.kind === 'drone' ? 0.26 : r.low.inst === 'lowbrass' ? 0.3 : 0.48, verb: 0.2, bar: tr(lowGen(r, prog, steps), s) });
  if (r.kit) parts.push({ inst: 'kit', gain: 0.3, bar: (i, rnd) => thin(0.92, drumLoop(r.kit!, steps))(i, rnd) });
  return { bpm: r.bpm, stepsPerBar: steps, stepsPerBeat: perBeat, swing: r.swing, fade: r.fade, verb: r.verb, level: REGION_TRIM[r.id].day, parts };
}

/** night: slower, softer, fewer parts, no drums */
function nightDef(r: RegionTheme): StateDef {
  const [steps, perBeat] = STEPS[r.meter];
  const prog = progOf(r);
  const theme = themeBars(r, r.meter);
  const motif = motifBars(r);
  const s = r.semis;
  const pad = r.pad ?? 'warmpad';
  const parts: PartDef[] = [
    { inst: r.lead, gain: 0.34, pan: -0.1, verb: 0.6, bar: tr(scaleVel((i) => (Math.floor(i / 8) % 2 === 0 ? at(theme, i % 8) : []), 0.75), s) },
    { inst: r.motifInst, gain: 0.3, pan: 0.25, verb: 0.7, bar: tr(scaleVel((i) => (i % 16 === 9 || i % 16 === 13 ? at(motif, 0) : []), 0.65), s) },
    { inst: pad, gain: 0.2, verb: 0.7, bar: tr(padChords(prog, nm('F#3'), 3, steps), s) },
    { inst: r.comp.inst, gain: isPadLike(r.comp.inst) ? 0.16 : 0.24, pan: 0.3, verb: 0.6, bar: tr(scaleVel(thin(0.55, compGen(r, prog, steps)), 0.7), s) },
    { inst: r.low.inst, gain: r.low.kind === 'drone' ? 0.22 : 0.3, verb: 0.3, bar: tr(thin(0.6, lowGen(r, prog, steps)), s) },
  ];
  return { bpm: Math.round(r.bpm * 0.85), stepsPerBar: steps, stepsPerBeat: perBeat, fade: Math.max(3, r.fade), verb: Math.min(1, r.verb + 0.25), level: REGION_TRIM[r.id].night, parts };
}

/** under water: the pad and the arpeggio, the tune far off, no drums */
function underDef(r: RegionTheme): StateDef {
  const [steps, perBeat] = STEPS[r.meter];
  const prog = progOf(r);
  const theme = themeBars(r, r.meter);
  const motif = motifBars(r);
  const s = r.semis;
  const pluck: InstName = r.comp.kind === 'arp' || r.comp.kind === 'strum' ? (r.comp.inst === 'uke' ? 'harp' : r.comp.inst) : 'harp';
  const parts: PartDef[] = [
    { inst: r.pad ?? 'warmpad', gain: 0.24, verb: 0.8, bar: tr(padChords(prog, nm('F#3'), 3, steps, 2), s) },
    { inst: pluck, gain: 0.32, pan: -0.2, verb: 0.8, bar: tr(arpeggio(prog, steps === 8 ? '0 1 2 3 4 3 2 1' : '0 1 2 3 2 1', nm('D4'), 3), s) },
    { inst: r.lead, gain: 0.28, pan: 0.3, verb: 0.9, bar: tr(scaleVel((i) => (i % 16 >= 8 && i % 2 === 0 ? at(theme, i % 8) : []), 0.7), s) },
    { inst: r.motifInst, gain: 0.26, pan: -0.3, verb: 0.9, bar: tr(scaleVel((i) => (i % 8 === 3 ? at(motif, 0) : []), 0.6), s) },
    { inst: 'bass', gain: 0.3, verb: 0.4, bar: tr(onlyBars((i) => i % 2 === 0, bassline(prog, steps === 8 ? 'R - - - 5 - - -' : 'R - - 5 - -', nm('D2'))), s) },
  ];
  return { bpm: Math.round(r.bpm * 0.8), stepsPerBar: steps, stepsPerBeat: perBeat, fade: 3, verb: Math.max(0.8, r.verb), level: REGION_TRIM[r.id].under, parts };
}

/** the region's fight: its theme and motif over a driving rhythm section (16-step bars) */
function combatDef(r: RegionTheme): StateDef {
  const steps = 16;
  const prog = fightProgOf(r);
  const theme16 = restep(themeBars(r, '4/4', r.leadAt), 8, 16);
  const motif16 = restep(motifBars(r), STEPS[r.meter][0], 16);
  const s = r.semis;
  const comp: InstName = isPadLike(r.comp.inst) || r.comp.inst === 'concertina' ? 'koto' : r.comp.inst === 'uke' ? 'koto' : r.comp.inst;
  const parts: PartDef[] = [
    { inst: comp, gain: 0.28, pan: 0.25, bar: tr(arpeggio(prog, '0 0 2 0 3 0 2 0 0 0 2 0 3 2 3 4', nm('B3'), 1, 1, 0.6), s) },
    { inst: r.low.inst === 'lowbrass' ? 'lowbrass' : 'bass', gain: r.low.inst === 'lowbrass' ? 0.32 : 0.52, bar: tr(bassline(prog, 'R . R . R . R . R . R . 5 . R .', nm('A1')), s) },
    { inst: r.stab, gain: r.stab === 'lowbrass' ? 0.26 : 0.3, pan: -0.15, bar: tr((i) => {
      const v = voicing(prog[i % 8], nm('D4'), 3);
      return [{ step: 0, len: 3, midi: v, vel: 0.85 }, { step: 6, len: 2, midi: v, vel: 0.6 }];
    }, s) },
    // the region's tune fights through on bars 8-11, its motif calls every fourth bar
    { inst: r.lead, gain: r.lead === 'lowbrass' ? 0.3 : 0.32, pan: 0.05, verb: 0.3, bar: tr(onlyBars((i) => i % 16 >= 8 && i % 16 < 12, (i) => at(theme16, i % 8)), s) },
    { inst: r.motifInst, gain: 0.3, pan: 0.2, verb: 0.3, bar: tr(onlyBars((i) => i % 4 === 1 && !(i % 16 >= 8 && i % 16 < 12), () => at(motif16, 0)), s) },
    { inst: 'kit', gain: 0.42, bar: kitGen([FIGHT_KIT, r.fightKit ?? { G: '..o..o.o..o.o.oo | ..o..o.o..o.....' }], steps) },
  ];
  return { bpm: r.fightBpm, stepsPerBar: steps, stepsPerBeat: 4, fade: 2, verb: Math.min(0.35, r.verb), level: REGION_TRIM[r.id].combat, parts };
}

/** the region's boss: the low ostinato and boss drums under the region's motif */
function bossDef(r: RegionTheme): StateDef {
  const steps = 16;
  const prog = bossProgOf(r);
  const motif16 = restep(motifBars(r), STEPS[r.meter][0], 16);
  const s = r.semis;
  const onD = (((SCALE_PCS[r.deg] + s) % 12) + 12) % 12 === 2;
  const comp: InstName = isPadLike(r.comp.inst) || r.comp.inst === 'concertina' || r.comp.inst === 'uke' ? 'koto' : r.comp.inst;
  const parts: PartDef[] = [
    { inst: 'lowbrass', gain: 0.42, bar: tr(ostinato(prog), s) },
    { inst: comp, gain: 0.24, pan: 0.3, bar: tr(arpeggio(prog, '0 2 4 2 3 2 4 2 0 2 4 2 3 2 5 4', nm('F#4'), 1, 1, 0.6), s) },
    { inst: r.id === 'throne' ? 'choir' : 'darkpad', gain: r.id === 'throne' ? 0.28 : 0.2, verb: 0.5, bar: tr(padChords(prog, nm('F#3'), 3, steps), s) },
    { inst: r.stab === 'lowbrass' ? 'brass' : r.stab, gain: 0.3, pan: -0.2, bar: tr(onlyBars((i) => i % 2 === 1, (i) => [{ step: 12, len: 4, midi: voicing(prog[i % 8], nm('D4'), 3), vel: 0.9 }]), s) },
    { inst: r.motifInst, gain: 0.3, pan: 0.15, verb: 0.4, bar: tr(onlyBars((i) => i % 4 === 2, () => at(motif16, 0)), s) },
    { inst: 'kit', gain: 0.45, bar: kitGen(onD ? [BOSS_KIT, BOSS_TIMP] : [BOSS_KIT], steps) },
  ];
  return { bpm: r.fightBpm - 12, stepsPerBar: steps, stepsPerBeat: 4, fade: 2, verb: 0.35, level: REGION_TRIM[r.id].boss, parts };
}

const BUILD: Record<RegionMode, (r: RegionTheme) => StateDef> = { day: dayDef, night: nightDef, under: underDef, combat: combatDef, boss: bossDef };
const cache = new Map<string, StateDef>();

/** the arrangement for a region in a mode (built once) */
export function regionDef(region: RegionId, mode: RegionMode): StateDef {
  const k = `${region}/${mode}`;
  let d = cache.get(k);
  if (!d) {
    d = BUILD[mode](REGIONS[region]);
    const trim = d.level ?? 1;
    if (trim > LEVEL_MAX) d = { ...d, level: LEVEL_MAX, parts: d.parts.map((p) => ({ ...p, gain: (p.gain * trim) / LEVEL_MAX })) };
    cache.set(k, d);
  }
  return d;
}

/** how a music state voices a region; null for the global cues (title, victory, finale) */
export function modeOf(state: MusicState, night = false): RegionMode | null {
  switch (state) {
    case 'explore_day': case 'sail': case 'deep': return 'day';
    case 'town': return night ? 'night' : 'day';
    case 'explore_night': return 'night';
    case 'underwater': return 'under';
    case 'combat': return 'combat';
    case 'boss': return 'boss';
    default: return null;
  }
}

/** the definition the music plays for a state in a region, and its identity (same key = keep playing) */
export function musicFor(state: MusicState, region: RegionId | null, night = false): { key: string; def: StateDef | null } {
  if (state === 'silence') return { key: 'silence', def: null };
  const mode = modeOf(state, night);
  if (!mode || !region) return { key: state, def: MUSIC[state] };
  return { key: `${region}/${mode}`, def: regionDef(region, mode) };
}

/** instruments a region's daytime arrangement uses */
export const instrumentsOf = (region: RegionId, mode: RegionMode = 'day'): string[] =>
  [...new Set(regionDef(region, mode).parts.map((p) => p.inst))].sort();

// -----------------------------------------------------------------------------
// ambience beds by region
// -----------------------------------------------------------------------------

/** beds that belong above water (they drop away when you dive) */
const SURFACE_BEDS: ReadonlySet<RegionBed> = new Set(['palms', 'harbour', 'rigging', 'lamp', 'gale', 'magma']);
const BED_LEVEL: Record<RegionBed, number> = {
  palms: 0.7, harbour: 0.8, rigging: 0.7, lamp: 0.8, falls: 0.85, reef: 0.8, sand: 0.8, magma: 0.75, lantern: 0.75, throne: 0.85, gale: 0.85,
};

/** the level of every region bed for a region in a context: its own bed up, every other bed down */
export function regionBedLevels(region: RegionId | null, ctx: Partial<Pick<AmbienceParams, 'underwater' | 'night' | 'deep'>> = {}): Record<RegionBed, number> {
  const out = Object.fromEntries(REGION_BEDS.map((b) => [b, 0])) as Record<RegionBed, number>;
  if (!region) return out;
  const bed = REGIONS[region].bed;
  let lv = BED_LEVEL[bed];
  if ((ctx.underwater ?? 0) >= 0.5 && SURFACE_BEDS.has(bed)) lv *= 0.15;
  if ((ctx.night ?? 0) >= 0.5 && (bed === 'palms' || bed === 'harbour')) lv *= 0.55;
  out[bed] = lv;
  return out;
}

// sanity: every chord name used exists (caught at import, not at the first fight)
for (const r of Object.values(REGIONS)) for (const c of [...progOf(r), ...fightProgOf(r), ...bossProgOf(r)]) if (!CHORDS[c]) throw new Error(`region ${r.id}: bad chord ${c}`);

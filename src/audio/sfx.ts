// Every one-shot sound, as a layered synthesis recipe.
// A recipe builds its layers into v.out starting at v.t and returns its end time.
// `vol` is the mix level of the whole recipe (tuned by measurement in the harness).

import type { SfxName } from '../sim/api';
import { type Voice, SCALE_HZ as N, echo, filt, fm, noise, pluck, sub, thump, tone } from './dsp';

export type SfxCategory = 'ui' | 'foley' | 'combat' | 'impact' | 'water' | 'world' | 'enemy' | 'stinger';

export interface Recipe {
  /** recipe master gain */
  vol: number;
  cat: SfxCategory;
  /** reverb send 0..1 (scaled by the environment) */
  verb?: number;
  /** random pitch range (fraction); default 0.04 */
  jitter?: number;
  play: (v: Voice) => number;
}

/** sounds the bindings use that are not in the sim contract */
export type ExtraSfx = 'telegraph' | 'hit_weak' | 'loot_spill';
export type SoundName = SfxName | ExtraSfx;

// ---------------------------------------------------------------------------
// building blocks
// ---------------------------------------------------------------------------

const pick = <T,>(v: Voice, arr: readonly T[]): T => arr[Math.floor(v.rnd() * arr.length) % arr.length];
const rr = (v: Voice, a: number, b: number) => a + (b - a) * v.rnd();

function whoosh(v: Voice, f0: number, f1: number, dur: number, g: number, q = 1.2, at = 0, c: 'white' | 'pink' = 'pink'): number {
  return noise(v, { c, type: 'bandpass', f: f0, f1, glide: dur * 0.8, q, a: dur * 0.35, d: dur * 0.75, g, at });
}

/** Minnaert bubble: a sine that chirps upward as it rises */
function bubble(v: Voice, at: number, f: number, g: number, d = 0.06): number {
  return tone(v, { f, f1: f * 1.7, glide: d, a: 0.002, d, g, at });
}

function bubbles(v: Voice, n: number, spread: number, lo: number, hi: number, g: number, at = 0): number {
  let end = v.t;
  for (let i = 0; i < n; i++) end = Math.max(end, bubble(v, at + v.rnd() * spread, rr(v, lo, hi), g * rr(v, 0.5, 1), rr(v, 0.03, 0.08)));
  return end;
}

function droplets(v: Voice, n: number, spread: number, at: number, g: number): number {
  let end = v.t;
  for (let i = 0; i < n; i++) {
    const t = at + Math.pow(v.rnd(), 0.7) * spread;
    end = Math.max(end, tone(v, { f: rr(v, 900, 1800), f1: rr(v, 1900, 2600), glide: 0.02, a: 0.001, d: 0.04, g: g * rr(v, 0.4, 1), at: t }));
  }
  return end;
}

/** soft bell/chime note (sine carrier, FM shimmer) */
function chime(v: Voice, f: number, at: number, g: number, d = 1.0, ratio = 3.0, index = 1.2): number {
  return fm(v, { f, ratio, index, index1: 0, a: 0.004, d, g, at });
}

/** plucked arpeggio: [freq...] spaced by dt */
function arp(v: Voice, fs: number[], dt: number, g: number, d: number, timbre: 'uke' | 'harp' | 'koto' = 'harp', at = 0): number {
  let end = v.t;
  fs.forEach((f, i) => (end = Math.max(end, pluck(v, { f, timbre, d, g, at: at + i * dt }))));
  return end;
}

/** brassy saw note through a closing lowpass (fanfares) */
function brass(v: Voice, f: number, at: number, dur: number, g: number): number {
  const lp = v.ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 1.5;
  const t0 = v.t + at;
  lp.frequency.setValueAtTime(f * 1.2 * v.p, t0);
  lp.frequency.linearRampToValueAtTime(f * 5 * v.p, t0 + 0.05);
  lp.frequency.setTargetAtTime(f * 2.2 * v.p, t0 + 0.06, 0.15);
  lp.connect(v.out);
  const w = sub(v, lp);
  tone(w, { type: 'sawtooth', f, a: 0.03, hold: dur * 0.6, d: dur * 0.6, g: g * 0.5, at, detune: -6 });
  return tone(w, { type: 'sawtooth', f, a: 0.03, hold: dur * 0.6, d: dur * 0.6, g: g * 0.5, at, detune: 6 });
}

/** woody creak: buzzy saw with jittery pitch through a resonant band */
function creak(v: Voice, f: number, dur: number, g: number, at = 0): number {
  const bp = filt(v, 'bandpass', rr(v, 500, 800) * v.p, 5);
  const w = sub(v, bp);
  return tone(w, { type: 'sawtooth', f, f1: f * rr(v, 0.7, 1.3), glide: dur, a: dur * 0.2, d: dur * 0.8, g, at, vib: [rr(v, 11, 19), 120] });
}

function clicks(v: Voice, n: number, spread: number, f: number, g: number, at = 0, accel = 1): number {
  let end = v.t, t = at;
  const base = spread / n;
  for (let i = 0; i < n; i++) {
    end = Math.max(end, noise(v, { type: 'bandpass', f: f * rr(v, 0.85, 1.15), q: 4, a: 0.001, d: 0.018, g, at: t }));
    t += base * Math.pow(accel, i);
  }
  return end;
}

/** generic impact: sub thump + body + crack */
function impact(v: Voice, o: { sub: number; subG: number; body: number; bodyG: number; crack: number; crackG: number; d?: number }): number {
  const d = o.d ?? 0.14;
  const a = thump(v, { f0: o.sub * 2.4, f1: o.sub, d, g: o.subG });
  const b = noise(v, { c: 'pink', type: 'bandpass', f: o.body, q: 1.4, a: 0.001, d: d * 0.5, g: o.bodyG });
  const c = noise(v, { type: 'bandpass', f: o.crack, q: 1.2, a: 0.0005, d: 0.03, g: o.crackG });
  return Math.max(a, b, c);
}

function step(v: Voice, kind: 'sand' | 'grass' | 'wood' | 'stone' | 'water'): number {
  const var4 = Math.floor(v.rnd() * 4); // 4 variations per material, plus pitch jitter
  const k = [0.85, 1, 1.12, 0.94][var4];
  switch (kind) {
    case 'sand': {
      const a = noise(v, { c: 'pink', type: 'bandpass', f: 1100 * k, q: 0.9, a: 0.008, d: 0.11, g: 0.6 });
      const b = noise(v, { type: 'bandpass', f: 2200 * k, q: 1.5, a: 0.004, d: 0.06, g: 0.18, at: 0.025 + var4 * 0.006 });
      const c = thump(v, { f0: 140, f1: 70, d: 0.06, g: 0.25 });
      return Math.max(a, b, c);
    }
    case 'grass': {
      const a = noise(v, { type: 'bandpass', f: 2400 * k, q: 0.8, a: 0.012, d: 0.12, g: 0.32 });
      const b = noise(v, { type: 'bandpass', f: 1500 * k, q: 1.2, a: 0.006, d: 0.08, g: 0.22, at: 0.03 + var4 * 0.008 });
      const c = thump(v, { f0: 120, f1: 60, d: 0.06, g: 0.25 });
      return Math.max(a, b, c);
    }
    case 'wood': {
      const f = [190, 215, 240, 175][var4];
      const a = tone(v, { type: 'triangle', f, f1: f * 0.8, glide: 0.08, a: 0.001, d: 0.14, g: 0.45 });
      const b = tone(v, { f: f * 2.3, a: 0.001, d: 0.05, g: 0.15 });
      const c = noise(v, { type: 'bandpass', f: 1500 * k, q: 2, a: 0.001, d: 0.025, g: 0.3 });
      return Math.max(a, b, c);
    }
    case 'stone': {
      const a = noise(v, { type: 'bandpass', f: 2600 * k, q: 2.2, a: 0.0008, d: 0.03, g: 0.45 });
      const b = thump(v, { f0: 220, f1: 110, d: 0.05, g: 0.35 });
      const c = noise(v, { c: 'pink', type: 'bandpass', f: 900 * k, q: 1.5, a: 0.002, d: 0.06, g: 0.25, at: 0.012 });
      return Math.max(a, b, c);
    }
    case 'water': {
      const a = noise(v, { type: 'bandpass', f: 700 * k, f1: 1800 * k, glide: 0.1, q: 1.4, a: 0.01, d: 0.16, g: 0.45 });
      const b = bubble(v, 0.02, 450 * k, 0.18, 0.05);
      const c = thump(v, { f0: 160, f1: 90, d: 0.06, g: 0.18 });
      return Math.max(a, b, c);
    }
  }
}

function fanfare(v: Voice, notes: [number, number, number][], g: number): number {
  // notes: [freq, at, dur]
  let end = v.t;
  for (const [f, at, dur] of notes) {
    end = Math.max(end, brass(v, f, at, dur, g * 0.55));
    end = Math.max(end, pluck(v, { f: f * 2, timbre: 'koto', d: dur + 0.4, g: g * 0.35, at }));
  }
  return end;
}

// ---------------------------------------------------------------------------
// the recipe book
// ---------------------------------------------------------------------------

export const SFX: Record<SfxName, Recipe> = {
  // ---- footsteps: quiet, 4 variations each, pitch jittered
  step_sand: { vol: 0.57, cat: 'foley', jitter: 0.08, play: (v) => step(v, 'sand') },
  step_grass: { vol: 0.57, cat: 'foley', jitter: 0.08, play: (v) => step(v, 'grass') },
  step_wood: { vol: 0.4, cat: 'foley', jitter: 0.08, play: (v) => step(v, 'wood') },
  step_stone: { vol: 0.54, cat: 'foley', jitter: 0.08, play: (v) => step(v, 'stone') },
  step_water: { vol: 0.57, cat: 'foley', jitter: 0.08, play: (v) => step(v, 'water') },

  jump: {
    vol: 1.0, cat: 'foley',
    play: (v) => Math.max(
      whoosh(v, 500, 1400, 0.2, 0.5, 1.0),
      tone(v, { type: 'triangle', f: 330, f1: 560, glide: 0.08, a: 0.004, d: 0.1, g: 0.08 }),
      noise(v, { c: 'pink', type: 'lowpass', f: 900, a: 0.001, d: 0.05, g: 0.25 }),
    ),
  },
  land: {
    vol: 0.35, cat: 'foley',
    play: (v) => Math.max(
      thump(v, { f0: 130, f1: 48, d: 0.18, g: 0.9 }),
      noise(v, { c: 'pink', type: 'lowpass', f: 1200, f1: 300, a: 0.002, d: 0.16, g: 0.4 }),
      noise(v, { type: 'bandpass', f: 1800, q: 1, a: 0.01, d: 0.12, g: 0.12, at: 0.02 }),
    ),
  },
  roll: {
    vol: 0.45, cat: 'foley',
    play: (v) => Math.max(
      whoosh(v, 300, 900, 0.32, 0.5, 0.8),
      thump(v, { f0: 120, f1: 60, d: 0.12, g: 0.4, at: 0.05 }),
      thump(v, { f0: 110, f1: 55, d: 0.1, g: 0.3, at: 0.2 }),
      noise(v, { c: 'pink', type: 'bandpass', f: 1300, q: 0.8, a: 0.05, d: 0.25, g: 0.2, at: 0.08 }),
    ),
  },

  // ---- melee: light/heavy/anchor have clearly different weight
  swing_light: {
    vol: 1.0, cat: 'combat', jitter: 0.07,
    play: (v) => Math.max(
      whoosh(v, 800, 2600, 0.15, 1.9, 1.6),
      whoosh(v, 400, 1100, 0.13, 0.85, 0.9, 0.01),
    ),
  },
  swing_heavy: {
    vol: 0.6, cat: 'combat', jitter: 0.05,
    play: (v) => Math.max(
      whoosh(v, 300, 1700, 0.3, 0.75, 1.3),
      whoosh(v, 180, 600, 0.32, 0.45, 0.8, 0.03),
      tone(v, { f: 70, f1: 110, glide: 0.2, a: 0.08, d: 0.25, g: 0.35 }),
    ),
  },
  swing_anchor: {
    vol: 0.47, cat: 'combat', jitter: 0.04,
    play: (v) => {
      let end = Math.max(
        whoosh(v, 160, 950, 0.5, 0.8, 1.1),
        whoosh(v, 90, 300, 0.5, 0.6, 0.7, 0.05, 'pink'),
        tone(v, { f: 48, f1: 70, glide: 0.3, a: 0.15, d: 0.4, g: 0.5 }),
      );
      // chain rattle
      for (let i = 0; i < 5; i++) end = Math.max(end, fm(v, { f: rr(v, 1400, 2200), ratio: 1.41, index: 2, d: 0.06, g: 0.05, at: 0.05 + i * 0.045 + v.rnd() * 0.02 }));
      return end;
    },
  },
  thrust: {
    vol: 1.0, cat: 'combat', jitter: 0.06,
    play: (v) => Math.max(
      whoosh(v, 1100, 2400, 0.11, 1.8, 2),
      fm(v, { f: 1650, ratio: 2.76, index: 1.5, d: 0.18, g: 0.07, at: 0.02 }),
      thump(v, { f0: 160, f1: 90, d: 0.06, g: 0.15 }),
    ),
  },
  wave_cast: {
    vol: 0.7, cat: 'combat', verb: 0.3,
    play: (v) => Math.max(
      noise(v, { c: 'pink', type: 'bandpass', f: 250, f1: 1100, glide: 0.35, q: 0.8, a: 0.15, d: 0.8, g: 0.8 }),
      noise(v, { type: 'highpass', f: 2500, a: 0.2, d: 0.6, g: 0.12, at: 0.12, type2: 'lowpass', f2: 6000 }),
      thump(v, { f0: 90, f1: 38, d: 0.5, g: 0.6, at: 0.15 }),
      noise(v, { c: 'brown', type: 'lowpass', f: 400, a: 0.2, d: 0.9, g: 0.6 }),
    ),
  },
  lightning: {
    vol: 1.0, cat: 'combat', verb: 0.35,
    play: (v) => {
      const bp = filt(v, 'bandpass', 1400, 1.2);
      const w = sub(v, bp);
      return Math.max(
        noise(v, { type: 'highpass', f: 1200, a: 0.0005, d: 0.08, g: 0.8, type2: 'lowpass', f2: 6500 }),
        tone(w, { type: 'sawtooth', f: 85, f1: 60, a: 0.002, d: 0.35, g: 1.3, vib: [37, 400] }),
        noise(v, { type: 'bandpass', f: 2600, q: 2, a: 0.001, d: 0.3, g: 0.2, am: [45, 0.9] }),
        noise(v, { c: 'brown', type: 'lowpass', f: 300, a: 0.02, d: 0.8, g: 0.6, at: 0.03 }),
      );
    },
  },

  // ---- hits: tight low thump + bright crack
  hit_flesh: {
    vol: 0.85, cat: 'impact', jitter: 0.07,
    play: (v) => Math.max(
      impact(v, { sub: 55, subG: 1, body: 1100, bodyG: 0.55, crack: 3200, crackG: 0.3 }),
      noise(v, { c: 'pink', type: 'lowpass', f: 700, a: 0.002, d: 0.08, g: 0.3 }),
      noise(v, { type: 'bandpass', f: 2300, q: 0.8, a: 0.0005, d: 0.018, g: 0.6 }),
    ),
  },
  hit_shell: {
    vol: 0.85, cat: 'impact', jitter: 0.06,
    play: (v) => Math.max(
      impact(v, { sub: 65, subG: 0.8, body: 1800, bodyG: 0.4, crack: 3400, crackG: 0.4 }),
      fm(v, { f: 850, ratio: 1.53, index: 2.5, d: 0.12, g: 0.22 }),
      clicks(v, 3, 0.05, 2700, 0.5, 0, 1.2),
    ),
  },
  hit_wood: {
    vol: 0.85, cat: 'impact', jitter: 0.06,
    play: (v) => Math.max(
      impact(v, { sub: 60, subG: 0.8, body: 900, bodyG: 0.4, crack: 2600, crackG: 0.25 }),
      tone(v, { type: 'triangle', f: 310, f1: 230, glide: 0.08, a: 0.001, d: 0.16, g: 0.35 }),
      noise(v, { type: 'bandpass', f: 1900, q: 1.1, a: 0.0005, d: 0.016, g: 0.6 }),
    ),
  },
  hit_ghost: {
    vol: 0.95, cat: 'impact', verb: 0.4,
    play: (v) => Math.max(
      thump(v, { f0: 180, f1: 60, d: 0.12, g: 0.8 }),
      noise(v, { type: 'bandpass', f: 1800, f1: 500, glide: 0.25, q: 2, a: 0.003, d: 0.3, g: 0.4 }),
      tone(v, { f: 740, f1: 410, glide: 0.3, a: 0.005, d: 0.35, g: 0.12, vib: [7, 40] }),
      tone(v, { f: 1110, f1: 620, glide: 0.3, a: 0.005, d: 0.3, g: 0.06 }),
    ),
  },
  hit_crit: {
    // layered on top of the material hit: an extra crack, a sub kick and a metallic ring
    vol: 0.7, cat: 'impact', jitter: 0.03, verb: 0.25,
    play: (v) => Math.max(
      noise(v, { type: 'bandpass', f: 3000, q: 0.9, a: 0.0005, d: 0.04, g: 0.5 }),
      thump(v, { f0: 120, f1: 42, d: 0.2, g: 0.7 }),
      fm(v, { f: N.A5, ratio: 2.0, index: 1.6, index1: 0.2, a: 0.002, d: 0.7, g: 0.22, at: 0.005 }),
      fm(v, { f: N.D6 * 1.005, ratio: 3.01, index: 0.8, a: 0.002, d: 0.5, g: 0.1, at: 0.005 }),
    ),
  },
  kill: {
    // pop + sparkle, layered over the final hit
    vol: 0.85, cat: 'impact', verb: 0.25, jitter: 0.02,
    play: (v) => {
      let end = Math.max(
        thump(v, { f0: 260, f1: 70, d: 0.16, g: 0.8 }),
        noise(v, { c: 'pink', type: 'bandpass', f: 600, f1: 2000, glide: 0.06, q: 1, a: 0.002, d: 0.1, g: 0.4 }),
      );
      [N.D6, N.Fs6, N.A6, N.D7].forEach((f, i) => (end = Math.max(end, chime(v, f, 0.05 + i * 0.035, 0.12 - i * 0.015, 0.4, 2.0, 0.6))));
      return end;
    },
  },
  block: {
    vol: 0.88, cat: 'impact', verb: 0.2,
    play: (v) => Math.max(
      fm(v, { f: 720, ratio: 1.41, index: 3, index1: 0.3, a: 0.001, d: 0.45, g: 0.3 }),
      fm(v, { f: 1130, ratio: 1.73, index: 1.5, a: 0.001, d: 0.3, g: 0.12 }),
      noise(v, { type: 'bandpass', f: 2200, q: 1.5, a: 0.0005, d: 0.04, g: 0.4 }),
      thump(v, { f0: 160, f1: 70, d: 0.1, g: 0.5 }),
    ),
  },
  perfect_dodge: {
    // a blade-thin whoosh that freezes into a glassy bell: time just slowed
    vol: 0.62, cat: 'combat', verb: 0.5, jitter: 0,
    play: (v) => Math.max(
      noise(v, { type: 'bandpass', f: 4200, f1: 900, glide: 0.22, q: 3, a: 0.004, d: 0.26, g: 0.35 }),
      fm(v, { f: N.E6, ratio: 2.01, index: 1.2, index1: 0.1, a: 0.003, d: 1.1, g: 0.2, at: 0.05 }),
      fm(v, { f: N.B6, ratio: 3.0, index: 0.6, a: 0.003, d: 0.8, g: 0.1, at: 0.08 }),
      thump(v, { f0: 70, f1: 40, d: 0.3, g: 0.35, at: 0.04 }),
    ),
  },
  // ---- the fight's big moves: each has a shape of its own (a counter rises, a swap scrapes, a break bursts and is left
  // ringing open, a finisher falls), all with a click of a millisecond in front and the weight under 90 Hz behind it
  counter: {
    vol: 0.62, cat: 'combat', verb: 0.2, jitter: 0.02,
    play: (v) => Math.max(
      noise(v, { type: 'bandpass', f: 900, f1: 5200, glide: 0.12, q: 2.2, a: 0.03, d: 0.13, g: 0.6 }),
      fm(v, { f: N.D5, f1: N.A5, glide: 0.07, ratio: 2.76, index: 2.4, index1: 0.3, a: 0.002, d: 0.42, g: 0.3 }),
      fm(v, { f: N.D6, ratio: 2.01, index: 1, a: 0.002, d: 0.5, g: 0.13, at: 0.07 }),
      thump(v, { f0: 150, f1: 60, d: 0.12, g: 0.55 }),
    ),
  },
  swap_strike: {
    vol: 0.55, cat: 'combat', jitter: 0.04,
    play: (v) => Math.max(
      noise(v, { type: 'bandpass', f: 1900, f1: 4300, glide: 0.09, q: 5, a: 0.004, d: 0.1, g: 0.7, am: [70, 0.6] }),
      fm(v, { f: 1180, ratio: 1.41, index: 2.6, index1: 0.3, a: 0.001, d: 0.22, g: 0.24, at: 0.06 }),
      thump(v, { f0: 190, f1: 80, d: 0.09, g: 0.5, at: 0.05 }),
      whoosh(v, 420, 1900, 0.2, 0.6, 1.2, 0.05),
    ),
  },
  break: {
    vol: 0.8, cat: 'impact', verb: 0.35, jitter: 0.02,
    play: (v) => Math.max(
      noise(v, { type: 'highpass', f: 3000, a: 0.0005, d: 0.035, g: 0.8 }),
      noise(v, { type: 'bandpass', f: 2400, f1: 700, glide: 0.2, q: 0.9, a: 0.001, d: 0.22, g: 0.55 }),
      thump(v, { f0: 190, f1: 42, d: 0.34, g: 1 }),
      clicks(v, 7, 0.2, 2900, 0.35, 0.03, 1.25),
      fm(v, { f: N.D5, ratio: 1.41, index: 3.4, index1: 0.2, a: 0.001, d: 0.5, g: 0.22 }),
      // left open: a bright fourth that hangs, the ear's "now"
      chime(v, N.D6, 0.14, 0.15, 0.9), chime(v, N.A6, 0.22, 0.11, 0.9),
    ),
  },
  finisher: {
    vol: 0.66, cat: 'impact', verb: 0.3, jitter: 0.02,
    play: (v) => Math.max(
      noise(v, { type: 'highpass', f: 2200, a: 0.0005, d: 0.03, g: 1.3 }),
      noise(v, { c: 'pink', type: 'lowpass', f: 2600, f1: 260, glide: 0.16, a: 0.001, d: 0.2, g: 0.9 }),
      thump(v, { f0: 230, f1: 42, d: 0.36, g: 1 }),
      thump(v, { f0: 120, f1: 48, d: 0.2, g: 0.6, at: 0.03 }),
      brass(v, N.D3, 0.03, 0.4, 0.2), brass(v, N.A3, 0.03, 0.4, 0.16),
      fm(v, { f: 620, ratio: 1.73, index: 3, index1: 0.2, a: 0.001, d: 0.4, g: 0.16 }),
    ),
  },
  // ---- how each kind goes, over the kill's own pop and quieter than it: played as the body lands or bursts (deaths.ts)
  kill_body: { vol: 0.55, cat: 'foley', jitter: 0.08, play: (v) => Math.max(thump(v, { f0: 130, f1: 46, d: 0.16, g: 0.9 }), noise(v, { c: 'pink', type: 'bandpass', f: 700, q: 0.8, a: 0.002, d: 0.13, g: 0.5 }), thump(v, { f0: 110, f1: 55, d: 0.09, g: 0.4, at: 0.12 })) },
  kill_shell: { vol: 0.5, cat: 'foley', jitter: 0.08, play: (v) => Math.max(clicks(v, 6, 0.16, 2100, 0.8, 0, 1.2), fm(v, { f: 640, ratio: 1.53, index: 2.2, d: 0.12, g: 0.3 }), thump(v, { f0: 170, f1: 70, d: 0.1, g: 0.7 })) },
  kill_feather: { vol: 0.6, cat: 'foley', jitter: 0.08, play: (v) => Math.max(noise(v, { c: 'pink', type: 'bandpass', f: 1500, f1: 800, glide: 0.3, q: 0.9, a: 0.004, d: 0.34, g: 0.9, am: [24, 0.9] }), thump(v, { f0: 150, f1: 70, d: 0.09, g: 0.5 })) },
  kill_pop: { vol: 0.55, cat: 'foley', jitter: 0.08, play: (v) => Math.max(tone(v, { f: 240, f1: 980, glide: 0.05, a: 0.001, d: 0.07, g: 0.7 }), noise(v, { type: 'bandpass', f: 1300, f1: 500, glide: 0.1, q: 1, a: 0.001, d: 0.12, g: 0.6 }), droplets(v, 7, 0.3, 0.05, 0.16)) },
  kill_ghost: { vol: 0.5, cat: 'foley', verb: 0.5, jitter: 0.05, play: (v) => Math.max(tone(v, { f: 420, f1: 1050, glide: 0.7, a: 0.08, d: 0.7, g: 0.35, vib: [6, 45] }), noise(v, { type: 'bandpass', f: 700, f1: 2600, glide: 0.6, q: 3, a: 0.1, d: 0.6, g: 0.45 })) },
  kill_stone: { vol: 0.55, cat: 'foley', jitter: 0.08, play: (v) => Math.max(clicks(v, 9, 0.42, 950, 0.9, 0, 1.12), thump(v, { f0: 120, f1: 40, d: 0.3, g: 0.8 }), noise(v, { c: 'brown', type: 'lowpass', f: 600, a: 0.02, d: 0.45, g: 0.7 })) },
  kill_bone: { vol: 0.5, cat: 'foley', jitter: 0.1, play: (v) => { let end = v.t; for (let i = 0; i < 6; i++) end = Math.max(end, tone(v, { type: 'triangle', f: rr(v, 620, 1250), a: 0.001, d: 0.05, g: 0.45 - i * 0.05, at: i * 0.045 + v.rnd() * 0.02 })); return Math.max(end, thump(v, { f0: 140, f1: 60, d: 0.1, g: 0.5 })); } },
  kill_leaf: { vol: 0.95, cat: 'foley', jitter: 0.08, play: (v) => Math.max(noise(v, { type: 'bandpass', f: 2600, f1: 1400, glide: 0.4, q: 0.8, a: 0.02, d: 0.45, g: 0.5, am: [17, 0.7] }), creak(v, 150, 0.35, 0.35)) },
  kill_glass: { vol: 0.45, cat: 'foley', verb: 0.3, jitter: 0.06, play: (v) => Math.max(noise(v, { type: 'highpass', f: 3600, a: 0.0005, d: 0.08, g: 0.5 }), chime(v, N.A6, 0, 0.2, 0.4), chime(v, N.D7, 0.04, 0.16, 0.4), chime(v, N.Fs6, 0.09, 0.14, 0.4)) },
  ward_break: {
    // a shell of ward-light cracks open
    vol: 0.75, cat: 'impact', verb: 0.35, jitter: 0.03,
    play: (v) => Math.max(
      noise(v, { type: 'highpass', f: 2600, a: 0.0005, d: 0.18, g: 0.5 }),
      fm(v, { f: 880, ratio: 1.41, index: 4, index1: 0.2, a: 0.001, d: 0.6, g: 0.25 }),
      fm(v, { f: 1320, ratio: 2.76, index: 2, a: 0.001, d: 0.4, g: 0.12, at: 0.03 }),
      thump(v, { f0: 140, f1: 45, d: 0.25, g: 0.7 }),
    ),
  },
  hurt: {
    vol: 0.6, cat: 'combat',
    play: (v) => {
      const bp = filt(v, 'bandpass', 750, 2.5);
      return Math.max(
        thump(v, { f0: 150, f1: 55, d: 0.15, g: 0.8 }),
        noise(v, { c: 'pink', type: 'bandpass', f: 900, q: 1, a: 0.002, d: 0.08, g: 0.4 }),
        tone(sub(v, bp), { type: 'sawtooth', f: 260, f1: 170, glide: 0.14, a: 0.01, d: 0.18, g: 0.3, at: 0.01 }),
      );
    },
  },
  death: {
    vol: 0.46, cat: 'stinger', verb: 0.4,
    play: (v) => Math.max(
      thump(v, { f0: 120, f1: 40, d: 0.35, g: 0.7 }),
      whoosh(v, 1200, 200, 0.8, 0.3, 0.8),
      arp(v, [N.A4, N.Fs4, N.D4, N.B3], 0.22, 0.4, 1.4, 'harp', 0.1),
      tone(v, { type: 'triangle', f: N.Fs3, a: 0.4, hold: 0.4, d: 1.2, g: 0.12, at: 0.6 }),
    ),
  },
  heal: {
    vol: 0.47, cat: 'stinger', verb: 0.4,
    play: (v) => {
      let end = noise(v, { type: 'bandpass', f: 3000, q: 1.5, a: 0.2, d: 0.6, g: 0.06 });
      [N.D5, N.Fs5, N.A5, N.D6].forEach((f, i) => (end = Math.max(end, chime(v, f, i * 0.07, 0.22, 0.9, 1.0, 0.5))));
      return end;
    },
  },
  levelup: {
    vol: 0.61, cat: 'stinger', verb: 0.45, jitter: 0,
    play: (v) => {
      let end = fanfare(v, [[N.D5, 0, 0.12], [N.Fs5, 0.11, 0.12], [N.A5, 0.22, 0.12], [N.D6, 0.34, 0.9]], 0.8);
      end = Math.max(end, brass(v, N.Fs5, 0.34, 0.9, 0.25), brass(v, N.A4, 0.34, 0.9, 0.25));
      end = Math.max(end, thump(v, { f0: 110, f1: 55, d: 0.4, g: 0.4, at: 0.34 }));
      [N.A6, N.D7, N.Fs6, N.A6].forEach((f, i) => (end = Math.max(end, chime(v, f, 0.45 + i * 0.09, 0.07, 0.8))));
      return end;
    },
  },
  equip: {
    vol: 0.57, cat: 'foley',
    play: (v) => Math.max(
      fm(v, { f: 1250, ratio: 3.0, index: 1.2, a: 0.01, d: 0.35, g: 0.18, f1: 1400, glide: 0.1 }),
      noise(v, { type: 'bandpass', f: 2600, f1: 4000, glide: 0.12, q: 2, a: 0.03, d: 0.15, g: 0.2 }),
      thump(v, { f0: 200, f1: 100, d: 0.05, g: 0.3 }),
    ),
  },
  holster: {
    vol: 0.63, cat: 'foley',
    play: (v) => Math.max(
      noise(v, { type: 'bandpass', f: 2200, f1: 900, glide: 0.12, q: 1.5, a: 0.02, d: 0.14, g: 0.3 }),
      thump(v, { f0: 180, f1: 90, d: 0.06, g: 0.4, at: 0.12 }),
      noise(v, { type: 'bandpass', f: 1800, q: 3, a: 0.001, d: 0.02, g: 0.25, at: 0.12 }),
    ),
  },

  // ---- ranged
  harpoon_fire: {
    vol: 0.7, cat: 'combat', verb: 0.15,
    play: (v) => Math.max(
      // twang: a low string bent down + a vibrating overtone
      pluck(v, { f: 98, timbre: 'bass', d: 0.6, g: 0.9 }),
      tone(v, { type: 'triangle', f: 196, f1: 150, glide: 0.3, a: 0.001, d: 0.45, g: 0.25, vib: [9, 60] }),
      // compressed-air thump
      thump(v, { f0: 140, f1: 55, d: 0.12, g: 0.6 }),
      noise(v, { c: 'pink', type: 'lowpass', f: 2000, a: 0.001, d: 0.06, g: 0.4 }),
      // rope whirr paying out, slowing down
      noise(v, { type: 'bandpass', f: 1300, f1: 700, glide: 0.5, q: 3, a: 0.03, d: 0.55, g: 0.2, am: [38, 0.8], at: 0.03 }),
    ),
  },
  harpoon_hit: {
    vol: 0.95, cat: 'impact',
    play: (v) => Math.max(
      impact(v, { sub: 60, subG: 0.8, body: 800, bodyG: 0.5, crack: 2400, crackG: 0.3 }),
      tone(v, { type: 'triangle', f: 230, f1: 180, glide: 0.1, a: 0.001, d: 0.2, g: 0.25, vib: [14, 50] }),
    ),
  },
  harpoon_reel: {
    vol: 1.0, cat: 'combat',
    play: (v) => Math.max(
      clicks(v, 12, 0.45, 2200, 1.2, 0, 0.92),
      noise(v, { type: 'bandpass', f: 600, f1: 1100, glide: 0.4, q: 2.5, a: 0.05, d: 0.45, g: 1.2, am: [30, 0.7] }),
    ),
  },
  gun_fire: {
    vol: 0.9, cat: 'combat', verb: 0.3,
    play: (v) => {
      const tail = echo(v, 0.13, 0.35, 1400, 0.5);
      const w = sub(v, tail);
      return Math.max(
        noise(v, { type: 'highpass', f: 1500, a: 0.0003, d: 0.025, g: 0.45, type2: 'lowpass', f2: 6000 }),
        noise(v, { c: 'pink', type: 'lowpass', f: 3200, f1: 500, glide: 0.08, a: 0.001, d: 0.1, g: 1.0 }),
        thump(v, { f0: 160, f1: 42, d: 0.16, g: 1.0 }),
        noise(w, { c: 'pink', type: 'bandpass', f: 700, q: 0.8, a: 0.004, d: 0.18, g: 0.3, at: 0.02 }),
        noise(v, { c: 'brown', type: 'lowpass', f: 500, a: 0.02, d: 0.6, g: 0.4, at: 0.03 }),
      );
    },
  },
  bolt_fire: {
    vol: 0.7, cat: 'combat', verb: 0.25,
    play: (v) => Math.max(
      thump(v, { f0: 120, f1: 50, d: 0.2, g: 0.8 }),
      noise(v, { c: 'pink', type: 'lowpass', f: 900, f1: 300, a: 0.002, d: 0.15, g: 0.6 }),
      tone(v, { type: 'triangle', f: 420, f1: 180, glide: 0.45, a: 0.005, d: 0.5, g: 0.2, vib: [32, 300] }),
      bubbles(v, 6, 0.35, 300, 900, 0.12, 0.05),
    ),
  },
  blunderbuss_fire: {
    vol: 0.95, cat: 'combat', verb: 0.35,
    play: (v) => {
      const tail = echo(v, 0.17, 0.4, 1100, 0.7);
      const w = sub(v, tail);
      let end = Math.max(
        noise(v, { c: 'pink', type: 'lowpass', f: 2400, f1: 300, glide: 0.15, a: 0.001, d: 0.18, g: 1.0 }),
        thump(v, { f0: 130, f1: 32, d: 0.32, g: 1.1 }),
        noise(v, { type: 'highpass', f: 1200, a: 0.0003, d: 0.03, g: 0.4, type2: 'lowpass', f2: 5000 }),
        noise(w, { c: 'pink', type: 'bandpass', f: 500, q: 0.7, a: 0.005, d: 0.25, g: 0.35, at: 0.02 }),
        noise(v, { c: 'brown', type: 'lowpass', f: 400, a: 0.03, d: 0.9, g: 0.5, at: 0.03 }),
      );
      end = Math.max(end, clicks(v, 7, 0.12, 2400, 0.12, 0.04));
      return end;
    },
  },
  gun_dry: {
    vol: 1.0, cat: 'foley',
    play: (v) => Math.max(
      noise(v, { type: 'bandpass', f: 2800, q: 4, a: 0.0005, d: 0.015, g: 0.9 }),
      fm(v, { f: 1900, ratio: 1.5, index: 1, d: 0.04, g: 0.18 }),
      noise(v, { type: 'bandpass', f: 2200, q: 4, a: 0.0005, d: 0.02, g: 0.6, at: 0.07 }),
    ),
  },
  bullet_hit: {
    vol: 1.0, cat: 'impact', jitter: 0.08,
    play: (v) => {
      let end = Math.max(
        noise(v, { type: 'bandpass', f: 2400, q: 1.5, a: 0.0005, d: 0.035, g: 0.6 }),
        thump(v, { f0: 220, f1: 80, d: 0.07, g: 0.55 }),
        noise(v, { c: 'pink', type: 'lowpass', f: 1500, a: 0.001, d: 0.09, g: 0.3 }),
      );
      if (v.rnd() < 0.3) end = Math.max(end, tone(v, { f: rr(v, 2000, 2600), f1: rr(v, 1300, 1700), glide: 0.2, a: 0.01, d: 0.22, g: 0.05, at: 0.02 }));
      return end;
    },
  },

  // ---- water and travel
  splash_small: {
    vol: 0.9, cat: 'water',
    play: (v) => Math.max(
      tone(v, { f: 320, f1: 160, glide: 0.06, a: 0.002, d: 0.08, g: 0.35 }),
      noise(v, { type: 'bandpass', f: 1600, f1: 700, glide: 0.2, q: 1, a: 0.004, d: 0.28, g: 0.45 }),
      droplets(v, 4, 0.3, 0.06, 0.06),
    ),
  },
  splash_big: {
    vol: 0.63, cat: 'water', verb: 0.2,
    play: (v) => Math.max(
      thump(v, { f0: 160, f1: 50, d: 0.3, g: 0.8 }),
      noise(v, { c: 'pink', type: 'lowpass', f: 3500, f1: 500, glide: 0.6, a: 0.005, d: 0.9, g: 0.7 }),
      noise(v, { type: 'highpass', f: 2500, a: 0.02, d: 0.5, g: 0.12, at: 0.03, type2: 'lowpass', f2: 6000 }),
      droplets(v, 8, 0.7, 0.2, 0.06),
      bubbles(v, 5, 0.4, 250, 700, 0.12, 0.1),
    ),
  },
  dive: {
    vol: 0.6, cat: 'water', verb: 0.2,
    play: (v) => Math.max(
      thump(v, { f0: 200, f1: 70, d: 0.15, g: 0.5 }),
      noise(v, { type: 'bandpass', f: 2000, f1: 400, glide: 0.25, q: 0.9, a: 0.004, d: 0.35, g: 0.5 }),
      noise(v, { c: 'brown', type: 'lowpass', f: 600, f1: 250, a: 0.05, d: 0.9, g: 0.5, at: 0.08 }),
      bubbles(v, 12, 0.8, 200, 800, 0.16, 0.1),
    ),
  },
  surface: {
    vol: 1.0, cat: 'water',
    play: (v) => Math.max(
      noise(v, { c: 'pink', type: 'bandpass', f: 500, f1: 1800, glide: 0.15, q: 0.9, a: 0.02, d: 0.35, g: 1.5 }),
      noise(v, { type: 'bandpass', f: 1400, q: 1, a: 0.1, d: 0.6, g: 0.55, at: 0.1 }),
      droplets(v, 7, 0.9, 0.15, 0.05),
    ),
  },
  bubbles: {
    vol: 0.57, cat: 'water', jitter: 0.1,
    play: (v) => bubbles(v, 9, 0.6, 300, 1100, 0.3),
  },
  gasp: {
    vol: 1.0, cat: 'water',
    play: (v) => {
      const bp = filt(v, 'bandpass', 1300, 3);
      return Math.max(
        noise(sub(v, bp), { c: 'pink', type: 'highpass', f: 400, f1: 800, glide: 0.2, a: 0.12, d: 0.25, g: 0.8 }),
        noise(v, { type: 'bandpass', f: 2500, q: 2, a: 0.1, d: 0.2, g: 0.08 }),
      );
    },
  },
  swim_stroke: {
    vol: 1.0, cat: 'water', jitter: 0.08,
    play: (v) => Math.max(
      noise(v, { c: 'pink', type: 'bandpass', f: 450, f1: 1100, glide: 0.25, q: 1.2, a: 0.1, d: 0.3, g: 0.6 }),
      bubble(v, 0.1, rr(v, 400, 700), 0.12),
      bubble(v, 0.18, rr(v, 500, 900), 0.08),
    ),
  },
  sail_catch: {
    vol: 0.6, cat: 'world',
    play: (v) => Math.max(
      noise(v, { c: 'pink', type: 'lowpass', f: 300, f1: 900, glide: 0.06, a: 0.01, d: 0.35, g: 0.9 }),
      thump(v, { f0: 90, f1: 50, d: 0.25, g: 0.5 }),
      noise(v, { type: 'bandpass', f: 900, q: 1.5, a: 0.02, d: 0.4, g: 0.2, am: [14, 0.7], at: 0.05 }),
      creak(v, 110, 0.5, 0.15, 0.1),
    ),
  },
  boat_creak: { vol: 1.0, cat: 'world', jitter: 0.12, play: (v) => Math.max(creak(v, rr(v, 85, 130), 0.7, 0.8), creak(v, rr(v, 140, 180), 0.4, 0.3, 0.3)) },
  boat_beach: {
    vol: 0.42, cat: 'world',
    play: (v) => Math.max(
      thump(v, { f0: 100, f1: 45, d: 0.3, g: 0.7 }),
      noise(v, { c: 'brown', type: 'bandpass', f: 400, f1: 250, q: 0.8, a: 0.03, d: 0.9, g: 1.0 }),
      noise(v, { type: 'bandpass', f: 1600, q: 1.2, a: 0.05, d: 0.7, g: 0.15, am: [23, 0.8] }),
      creak(v, 95, 0.6, 0.2, 0.15),
    ),
  },
  whistle: {
    vol: 0.33, cat: 'world', verb: 0.3, jitter: 0.01,
    play: (v) => Math.max(
      tone(v, { f: N.A5, f1: N.A5, a: 0.03, hold: 0.12, d: 0.12, g: 0.4, vib: [6, 15] }),
      tone(v, { f: N.A5, f1: N.D6, glide: 0.06, a: 0.02, hold: 0.32, d: 0.3, g: 0.4, at: 0.22, vib: [6, 20] }),
      noise(v, { type: 'bandpass', f: 1800, q: 4, a: 0.03, hold: 0.45, d: 0.2, g: 0.06 }),
    ),
  },
  manta_call: {
    vol: 0.35, cat: 'world', verb: 0.6,
    play: (v) => Math.max(
      tone(v, { f: 380, f1: 900, glide: 0.35, a: 0.08, hold: 0.25, d: 0.5, g: 0.35, vib: [5, 30] }),
      tone(v, { f: 760, f1: 1800, glide: 0.35, a: 0.08, hold: 0.2, d: 0.4, g: 0.06 }),
      tone(v, { f: 900, f1: 560, glide: 0.4, a: 0.05, hold: 0.1, d: 0.5, g: 0.25, at: 0.55, vib: [5, 25] }),
    ),
  },
  zipline: {
    vol: 0.75, cat: 'world',
    play: (v) => Math.max(
      fm(v, { f: 900, ratio: 2.4, index: 2, d: 0.3, g: 0.2 }),
      noise(v, { type: 'bandpass', f: 2000, f1: 3200, glide: 0.4, q: 8, a: 0.05, d: 0.6, g: 0.3 }),
      thump(v, { f0: 160, f1: 80, d: 0.08, g: 0.3 }),
    ),
  },
  bell: {
    vol: 0.47, cat: 'world', verb: 0.4, jitter: 0.01,
    play: (v) => Math.max(
      fm(v, { f: N.D5, ratio: 3.5, index: 2, index1: 0.1, a: 0.002, d: 2.2, g: 0.35 }),
      fm(v, { f: N.D5 * 2.01, ratio: 1.0, index: 0.5, a: 0.002, d: 1.2, g: 0.1 }),
      noise(v, { type: 'bandpass', f: 2500, q: 2, a: 0.0005, d: 0.02, g: 0.2 }),
    ),
  },
  geyser: {
    vol: 0.58, cat: 'world', verb: 0.2,
    play: (v) => Math.max(
      noise(v, { c: 'pink', type: 'bandpass', f: 300, f1: 1500, glide: 0.4, q: 0.7, a: 0.12, hold: 0.6, d: 1.2, g: 0.8 }),
      noise(v, { type: 'highpass', f: 2500, a: 0.2, hold: 0.5, d: 1.0, g: 0.1, type2: 'lowpass', f2: 6000 }),
      noise(v, { c: 'brown', type: 'lowpass', f: 200, a: 0.1, hold: 0.6, d: 1.2, g: 0.7 }),
      droplets(v, 10, 1.6, 0.6, 0.04),
    ),
  },

  // ---- world
  chest_open: {
    vol: 0.64, cat: 'world', verb: 0.3,
    play: (v) => {
      let end = Math.max(creak(v, 120, 0.45, 0.4), thump(v, { f0: 150, f1: 70, d: 0.15, g: 0.6, at: 0.4 }));
      end = Math.max(end, arp(v, [N.A5, N.D6, N.Fs6, N.A6], 0.07, 0.3, 0.9, 'koto', 0.48));
      [N.D7, N.A6].forEach((f, i) => (end = Math.max(end, chime(v, f, 0.8 + i * 0.1, 0.06, 0.8))));
      return end;
    },
  },
  pickup: {
    vol: 0.7, cat: 'world', jitter: 0.01,
    play: (v) => Math.max(pluck(v, { f: N.A5, timbre: 'koto', d: 0.4, g: 0.6, lp: 3200 }), pluck(v, { f: N.D6, timbre: 'koto', d: 0.5, g: 0.6, at: 0.06, lp: 3200 })),
  },
  coin: {
    vol: 0.52, cat: 'world', jitter: 0.015,
    play: (v) => Math.max(
      fm(v, { type: 'triangle', f: N.A6, ratio: 2, index: 0.5, d: 0.08, g: 0.35 }),
      fm(v, { type: 'triangle', f: N.D7, ratio: 2, index: 0.4, d: 0.35, g: 0.35, at: 0.06 }),
    ),
  },
  collect: {
    vol: 0.8, cat: 'stinger', verb: 0.45, jitter: 0,
    play: (v) => {
      let end = tone(v, { type: 'triangle', f: N.D4, a: 0.1, hold: 0.4, d: 0.8, g: 0.12 });
      [N.D6, N.Fs6, N.A6, N.D7].forEach((f, i) => (end = Math.max(end, chime(v, f, i * 0.09, 0.2, 1.1, 2.0, 0.8))));
      end = Math.max(end, arp(v, [N.D5, N.A5, N.D6], 0.09, 0.3, 1.0, 'harp'));
      return end;
    },
  },
  discover: {
    vol: 0.46, cat: 'stinger', verb: 0.6, jitter: 0,
    play: (v) => {
      let end = tone(v, { type: 'triangle', f: N.D3, a: 0.5, hold: 0.8, d: 1.5, g: 0.18 });
      end = Math.max(end, tone(v, { type: 'triangle', f: N.A3, a: 0.6, hold: 0.6, d: 1.5, g: 0.12 }));
      [N.D5, N.A5, N.E6, N.Fs6].forEach((f, i) => (end = Math.max(end, chime(v, f, 0.15 + i * 0.28, 0.22, 2.0, 1.0, 0.7))));
      return end;
    },
  },
  quest_start: {
    vol: 0.53, cat: 'stinger', verb: 0.35, jitter: 0,
    play: (v) => Math.max(
      fanfare(v, [[N.A4, 0, 0.15], [N.D5, 0.16, 0.5]], 0.7),
      arp(v, [N.D5, N.Fs5, N.A5], 0.05, 0.25, 0.8, 'harp', 0.16),
    ),
  },
  quest_step: {
    vol: 0.56, cat: 'stinger', verb: 0.3, jitter: 0,
    play: (v) => Math.max(pluck(v, { f: N.E6, timbre: 'koto', d: 0.5, g: 0.5, lp: 3500 }), chime(v, N.A6, 0.08, 0.2, 0.8, 2.0, 0.6)),
  },
  quest_done: {
    vol: 0.53, cat: 'stinger', verb: 0.45, jitter: 0,
    play: (v) => {
      let end = fanfare(v, [[N.D5, 0, 0.14], [N.Fs5, 0.15, 0.14], [N.A5, 0.3, 0.28], [N.B5, 0.6, 0.14], [N.A5, 0.75, 0.14], [N.D6, 0.9, 1.0]], 0.75);
      end = Math.max(end, brass(v, N.Fs5, 0.9, 1.0, 0.25), brass(v, N.A4, 0.9, 1.0, 0.25), brass(v, N.D4, 0.9, 1.0, 0.22));
      end = Math.max(end, thump(v, { f0: 100, f1: 50, d: 0.5, g: 0.45, at: 0.9 }));
      [N.D7, N.A6, N.Fs6].forEach((f, i) => (end = Math.max(end, chime(v, f, 1.0 + i * 0.1, 0.06, 0.9))));
      return end;
    },
  },
  thunder: {
    vol: 0.85, cat: 'world', verb: 0.5, jitter: 0.1,
    play: (v) => {
      let end = 0;
      // crack: a few closely spaced bursts
      for (let i = 0; i < 3; i++) end = Math.max(end, noise(v, { type: 'highpass', f: 900, a: 0.001, d: 0.12, g: 0.45 - i * 0.1, at: i * rr(v, 0.03, 0.07), type2: 'lowpass', f2: 5000 }));
      end = Math.max(end, noise(v, { c: 'brown', type: 'lowpass', f: 260, f1: 90, glide: 2.5, a: 0.25, hold: 0.6, d: 3.0, g: 1.2, am: [rr(v, 5, 9), 0.4] }));
      end = Math.max(end, noise(v, { c: 'pink', type: 'lowpass', f: 600, f1: 150, glide: 1.5, a: 0.05, d: 1.8, g: 0.4 }));
      return end;
    },
  },
  tide_bell: {
    vol: 0.95, cat: 'world', verb: 0.6, jitter: 0.005,
    play: (v) => {
      // a real bell: hum, prime, minor third, fifth, nominal and upper partials, each decaying at its own rate
      const f = N.D4;
      const partials: [number, number, number][] = [
        [0.5, 0.5, 6.5], [1.0, 0.45, 5.0], [1.183, 0.35, 4.0], [1.506, 0.22, 3.2], [2.0, 0.4, 3.0],
        [2.514, 0.16, 2.2], [2.662, 0.14, 2.0], [3.011, 0.12, 1.6], [4.166, 0.07, 1.1], [5.433, 0.04, 0.8],
      ];
      let end = 0;
      for (const [r, g, d] of partials) end = Math.max(end, tone(v, { f: f * r * rr(v, 0.998, 1.002), a: 0.002, d, g: g * 0.3, detune: rr(v, -3, 3) }));
      end = Math.max(end, noise(v, { type: 'bandpass', f: 1800, q: 1.5, a: 0.0005, d: 0.04, g: 0.35 }));
      end = Math.max(end, thump(v, { f0: 120, f1: 70, d: 0.2, g: 0.3 }));
      return end;
    },
  },
  tide_rush: {
    vol: 0.75, cat: 'world', verb: 0.3,
    play: (v) => Math.max(
      noise(v, { c: 'pink', type: 'bandpass', f: 300, f1: 900, glide: 2.5, q: 0.6, a: 1.2, hold: 1.5, d: 2.0, g: 0.8 }),
      noise(v, { c: 'brown', type: 'lowpass', f: 250, a: 1.0, hold: 1.8, d: 2.0, g: 0.9 }),
      noise(v, { type: 'bandpass', f: 1600, q: 0.8, a: 1.5, hold: 1.0, d: 1.5, g: 0.12, am: [3, 0.6] }),
    ),
  },
  door: {
    vol: 0.5, cat: 'world', verb: 0.3,
    play: (v) => Math.max(creak(v, 100, 0.6, 0.45), creak(v, 150, 0.4, 0.2, 0.2), thump(v, { f0: 120, f1: 55, d: 0.2, g: 0.7, at: 0.6 }), noise(v, { c: 'pink', type: 'bandpass', f: 600, q: 1.2, a: 0.001, d: 0.12, g: 0.35, at: 0.6 })),
  },
  lever: {
    vol: 0.5, cat: 'world', verb: 0.3,
    play: (v) => Math.max(
      clicks(v, 4, 0.25, 2200, 0.35),
      fm(v, { f: 600, ratio: 1.41, index: 2.5, d: 0.35, g: 0.2, at: 0.3 }),
      thump(v, { f0: 140, f1: 60, d: 0.2, g: 0.7, at: 0.3 }),
      noise(v, { c: 'brown', type: 'lowpass', f: 300, a: 0.1, d: 0.6, g: 0.3, at: 0.35 }),
    ),
  },
  explosion: {
    vol: 0.6, cat: 'impact', verb: 0.45,
    play: (v) => Math.max(
      thump(v, { f0: 110, f1: 28, d: 0.9, g: 1.1 }),
      noise(v, { c: 'pink', type: 'lowpass', f: 4000, f1: 250, glide: 0.6, a: 0.001, d: 1.3, g: 0.9 }),
      noise(v, { c: 'brown', type: 'lowpass', f: 300, a: 0.03, hold: 0.2, d: 1.6, g: 0.9 }),
      clicks(v, 10, 0.6, 1800, 0.12, 0.08, 1.15),
    ),
  },
  cannon: {
    vol: 0.56, cat: 'impact', verb: 0.5,
    play: (v) => {
      const tail = echo(v, 0.21, 0.4, 900, 0.9);
      const w = sub(v, tail);
      return Math.max(
        thump(v, { f0: 90, f1: 30, d: 0.6, g: 1.1 }),
        noise(v, { c: 'pink', type: 'lowpass', f: 2200, f1: 300, glide: 0.3, a: 0.001, d: 0.5, g: 0.9 }),
        noise(w, { c: 'pink', type: 'lowpass', f: 900, a: 0.005, d: 0.3, g: 0.5, at: 0.02 }),
        noise(v, { c: 'brown', type: 'lowpass', f: 250, a: 0.05, d: 1.4, g: 0.7 }),
      );
    },
  },

  // ---- enemies
  enemy_alert: {
    vol: 0.63, cat: 'enemy', jitter: 0.08,
    play: (v) => Math.max(
      fm(v, { f: 520, f1: 980, glide: 0.08, ratio: 1.5, index: 1.2, a: 0.005, d: 0.18, g: 0.35 }),
      tone(v, { type: 'triangle', f: 1300, a: 0.002, d: 0.08, g: 0.12, at: 0.09 }),
    ),
  },
  enemy_swing: { vol: 0.94, cat: 'enemy', jitter: 0.08, play: (v) => Math.max(whoosh(v, 450, 1500, 0.2, 1.4, 1.2), whoosh(v, 250, 600, 0.2, 0.6, 0.8, 0.02)) },
  enemy_slam: {
    vol: 0.55, cat: 'enemy', verb: 0.3,
    play: (v) => Math.max(
      thump(v, { f0: 110, f1: 32, d: 0.45, g: 1.0 }),
      noise(v, { c: 'pink', type: 'lowpass', f: 1600, f1: 250, glide: 0.3, a: 0.002, d: 0.5, g: 0.7 }),
      clicks(v, 6, 0.4, 1500, 0.1, 0.05, 1.2),
    ),
  },
  enemy_spit: {
    vol: 0.7, cat: 'enemy', jitter: 0.1,
    play: (v) => Math.max(
      noise(v, { type: 'bandpass', f: 1500, q: 3, a: 0.003, d: 0.1, g: 0.5 }),
      tone(v, { f: 480, f1: 200, glide: 0.08, a: 0.003, d: 0.12, g: 0.4 }),
      noise(v, { c: 'pink', type: 'bandpass', f: 700, q: 2, a: 0.02, d: 0.2, g: 0.25, am: [28, 0.8], at: 0.03 }),
    ),
  },
  enemy_zap: {
    vol: 1.0, cat: 'enemy', verb: 0.2,
    play: (v) => {
      const bp = filt(v, 'bandpass', 1500, 1.5);
      return Math.max(
        tone(sub(v, bp), { type: 'sawtooth', f: 62, a: 0.002, d: 0.35, g: 1.4, vib: [41, 250] }),
        tone(v, { f: 2000, f1: 700, glide: 0.15, a: 0.001, d: 0.18, g: 0.12 }),
        noise(v, { type: 'bandpass', f: 3000, q: 2, a: 0.001, d: 0.25, g: 0.15, am: [55, 0.9] }),
      );
    },
  },
  enemy_bite: {
    vol: 0.65, cat: 'enemy', jitter: 0.08,
    play: (v) => Math.max(
      noise(v, { type: 'bandpass', f: 2000, q: 2, a: 0.0005, d: 0.03, g: 0.6 }),
      thump(v, { f0: 200, f1: 80, d: 0.09, g: 0.7 }),
      noise(v, { type: 'bandpass', f: 1600, q: 2, a: 0.0005, d: 0.03, g: 0.4, at: 0.06 }),
      thump(v, { f0: 180, f1: 70, d: 0.07, g: 0.4, at: 0.06 }),
    ),
  },
  enemy_screech: {
    vol: 0.45, cat: 'enemy', verb: 0.3, jitter: 0.1,
    play: (v) => {
      const bp = filt(v, 'bandpass', 1500, 1.5);
      const w = sub(v, bp);
      return Math.max(
        tone(w, { type: 'sawtooth', f: 900, f1: 1250, glide: 0.2, a: 0.03, hold: 0.15, d: 0.35, g: 0.5, vib: [17, 60] }),
        tone(w, { type: 'sawtooth', f: 905, f1: 1180, glide: 0.25, a: 0.03, hold: 0.15, d: 0.35, g: 0.4, vib: [13, 80] }),
        noise(v, { type: 'bandpass', f: 2200, q: 2, a: 0.03, d: 0.35, g: 0.12 }),
      );
    },
  },
  boss_roar: {
    vol: 0.64, cat: 'enemy', verb: 0.5, jitter: 0.04,
    play: (v) => {
      const lp = filt(v, 'lowpass', 650, 2);
      const am = v.ctx.createGain();
      am.gain.value = 0.7;
      am.connect(lp);
      const w = sub(v, am);
      const t0 = v.t;
      // growl tremolo
      const o = v.ctx.createOscillator();
      o.frequency.value = 26;
      const og = v.ctx.createGain();
      og.gain.value = 0.3;
      o.connect(og);
      og.connect(am.gain);
      o.start(t0);
      o.stop(t0 + 2.6);
      let end = 0;
      for (const [f, dt] of [[72, -9], [73, 7], [108, 3]] as const) end = Math.max(end, tone(w, { type: 'sawtooth', f, f1: f * 0.75, glide: 1.8, a: 0.25, hold: 0.6, d: 1.6, g: 0.45, detune: dt }));
      end = Math.max(end, noise(v, { c: 'pink', type: 'bandpass', f: 350, f1: 220, glide: 1.5, q: 1.2, a: 0.2, hold: 0.5, d: 1.5, g: 0.6 }));
      end = Math.max(end, tone(v, { f: 42, f1: 34, glide: 2, a: 0.3, hold: 0.6, d: 1.5, g: 0.6 }));
      return end;
    },
  },
  boss_phase: {
    vol: 0.57, cat: 'enemy', verb: 0.6,
    play: (v) => Math.max(
      thump(v, { f0: 90, f1: 30, d: 0.8, g: 1.0 }),
      fm(v, { f: 110, ratio: 1.41, index: 4, index1: 0.5, a: 0.002, d: 2.5, g: 0.35 }),
      noise(v, { type: 'bandpass', f: 400, f1: 3000, glide: 1.2, q: 2, a: 0.6, d: 0.8, g: 0.2 }),
      noise(v, { c: 'brown', type: 'lowpass', f: 250, a: 0.05, d: 1.5, g: 0.6 }),
    ),
  },
  boss_down: {
    vol: 0.6, cat: 'enemy', verb: 0.6,
    play: (v) => {
      let end = Math.max(
        thump(v, { f0: 100, f1: 25, d: 1.2, g: 1.1 }),
        noise(v, { c: 'pink', type: 'lowpass', f: 3000, f1: 200, glide: 0.8, a: 0.002, d: 1.6, g: 0.8 }),
        tone(v, { type: 'sawtooth', f: 90, f1: 40, glide: 1.5, a: 0.1, d: 1.8, g: 0.12 }),
      );
      [N.D6, N.Fs6, N.A6, N.D7, N.Fs6, N.A6, N.D7].forEach((f, i) => (end = Math.max(end, chime(v, f, 0.6 + i * 0.08, 0.08, 1.0))));
      return end;
    },
  },

  // ---- ui: quiet, never muffled
  ui_tap: { vol: 0.39, cat: 'ui', jitter: 0.02, play: (v) => Math.max(tone(v, { type: 'triangle', f: 880, a: 0.001, d: 0.05, g: 0.5 }), noise(v, { type: 'bandpass', f: 2000, q: 3, a: 0.0005, d: 0.01, g: 0.15 })) },
  ui_open: { vol: 0.31, cat: 'ui', jitter: 0, play: (v) => Math.max(pluck(v, { f: N.A5, timbre: 'koto', d: 0.3, g: 0.5, lp: 3000 }), pluck(v, { f: N.D6, timbre: 'koto', d: 0.4, g: 0.5, at: 0.05, lp: 3000 }), whoosh(v, 600, 1500, 0.12, 0.12)) },
  ui_close: { vol: 0.27, cat: 'ui', jitter: 0, play: (v) => Math.max(pluck(v, { f: N.D6, timbre: 'koto', d: 0.3, g: 0.5, lp: 3000 }), pluck(v, { f: N.A5, timbre: 'koto', d: 0.35, g: 0.5, at: 0.05, lp: 3000 }), whoosh(v, 1100, 500, 0.12, 0.1)) },
  ui_deny: {
    vol: 0.07, cat: 'ui', jitter: 0,
    play: (v) => {
      const lp = filt(v, 'lowpass', 900, 1);
      const w = sub(v, lp);
      return Math.max(tone(w, { type: 'square', f: 196, a: 0.003, hold: 0.05, d: 0.06, g: 0.4 }), tone(w, { type: 'square', f: 185, a: 0.003, hold: 0.07, d: 0.08, g: 0.4, at: 0.11 }));
    },
  },
  ui_confirm: { vol: 0.29, cat: 'ui', jitter: 0, play: (v) => Math.max(pluck(v, { f: N.A5, timbre: 'koto', d: 0.5, g: 0.45, lp: 3000 }), pluck(v, { f: N.D6, timbre: 'koto', d: 0.6, g: 0.45, at: 0.04, lp: 3000 }), chime(v, N.A6, 0.06, 0.1, 0.5, 2, 0.5)) },
  dialog_blip: {
    vol: 0.21, cat: 'ui', jitter: 0,
    play: (v) => tone(v, { type: 'triangle', f: pick(v, [N.D5, N.E5, N.Fs5, N.A5, N.B5]), a: 0.003, d: 0.06, g: 0.5 }),
  },
};

export const EXTRA: Record<ExtraSfx, Recipe> = {
  telegraph: {
    // a soft rising warning swell: readable, never alarming
    vol: 0.55, cat: 'enemy', jitter: 0.03,
    play: (v) => Math.max(
      noise(v, { c: 'pink', type: 'bandpass', f: 300, f1: 1400, glide: 0.4, q: 3, a: 0.35, d: 0.15, g: 0.6 }),
      tone(v, { type: 'triangle', f: 220, f1: 440, glide: 0.4, a: 0.3, d: 0.15, g: 0.15 }),
    ),
  },
  hit_weak: {
    // weak-point hit: a bright glassy tick layered on the material hit
    vol: 0.63, cat: 'impact', jitter: 0.03,
    play: (v) => Math.max(fm(v, { f: N.E6, ratio: 2.0, index: 1, d: 0.25, g: 0.3 }), noise(v, { type: 'bandpass', f: 3000, q: 2, a: 0.0005, d: 0.02, g: 0.3 })),
  },
  loot_spill: {
    vol: 0.47, cat: 'world', jitter: 0.03,
    play: (v) => {
      let end = 0;
      for (let i = 0; i < 4; i++) end = Math.max(end, fm(v, { type: 'triangle', f: pick(v, [N.A6, N.D7, N.Fs6, N.B6]), ratio: 2, index: 0.4, d: 0.12, g: 0.25, at: i * rr(v, 0.04, 0.07) }));
      return end;
    },
  },
};

export const ALL_SOUNDS: Record<SoundName, Recipe> = { ...SFX, ...EXTRA };

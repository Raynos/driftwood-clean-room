// Music instruments, built from oscillators, noise, filters and pre-rendered plucks.
// Each returns the number of oscillators it started (for the music voice budget).

import { type Ctx, type Res, type Voice, fm, lfo, mtof, noise, pluck, thump, tone } from './dsp';
import type { InstName, NoteEv } from './patterns';
import { DRUM } from './patterns';

export interface InstCtx {
  ctx: Ctx;
  res: Res;
  out: AudioNode;
  /** pitch multiplier (underwater detune) */
  p: number;
  rnd: () => number;
}

type Play = (c: InstCtx, t: number, ev: NoteEv, dur: number, vel: number) => number;

const voice = (c: InstCtx, t: number, out?: AudioNode): Voice => ({ ctx: c.ctx, res: c.res, t, out: out ?? c.out, p: c.p, rnd: c.rnd });

function lowpass(c: InstCtx, f: number, q = 0.7, out?: AudioNode): BiquadFilterNode {
  const n = c.ctx.createBiquadFilter();
  n.type = 'lowpass';
  n.frequency.value = f;
  n.Q.value = q;
  n.connect(out ?? c.out);
  return n;
}

function plucked(timbre: 'uke' | 'harp' | 'koto' | 'bass', level: number, ring: number): Play {
  return (c, t, ev, dur, vel) => {
    const n = ev.midi.length;
    const order = ev.strum && ev.strum < 0 ? [...ev.midi].reverse() : ev.midi;
    const per = level * vel / Math.sqrt(n);
    order.forEach((m, i) => {
      const at = Math.abs(ev.strum ?? 0) * i;
      pluck(voice(c, t), { f: mtof(m), timbre, a: 0.001, hold: Math.max(0, dur - at), d: ring, g: per * (1 - i * 0.05), at });
    });
    return 0;
  };
}

/** saw/square/triangle pair through a per-note filter with an attack/release envelope */
function synthPad(type: OscillatorType, level: number, cutoff: (f: number) => number, a: number, r: number, detune = 7, q = 0.7): Play {
  return (c, t, ev, dur, vel) => {
    const per = level * vel / Math.sqrt(ev.midi.length);
    for (const m of ev.midi) {
      const f = mtof(m);
      const lp = lowpass(c, Math.min(9000, cutoff(f)) * c.p, q);
      const v = voice(c, t, lp);
      const hold = Math.max(0.01, dur - a);
      tone(v, { type, f, a, hold, d: r, g: per * 0.5, detune: -detune });
      tone(v, { type, f, a, hold, d: r, g: per * 0.5, detune });
    }
    return ev.midi.length * 2;
  };
}

const INST: Record<InstName, Play> = {
  uke: plucked('uke', 0.55, 0.25),
  harp: plucked('harp', 0.55, 0.9),
  koto: plucked('koto', 0.5, 0.2),
  bass: (c, t, ev, dur, vel) => {
    for (const m of ev.midi) {
      const f = mtof(m);
      pluck(voice(c, t), { f, timbre: 'bass', a: 0.002, hold: dur * 0.8, d: 0.25, g: 0.7 * vel });
      // a soft second harmonic so it reads on phone speakers
      tone(voice(c, t), { type: 'triangle', f: f * 2, a: 0.005, hold: dur * 0.5, d: 0.2, g: 0.12 * vel });
    }
    return ev.midi.length;
  },
  marimba: (c, t, ev, dur, vel) => {
    for (const m of ev.midi) {
      const f = mtof(m);
      const v = voice(c, t);
      tone(v, { f, a: 0.002, d: 0.7, g: 0.5 * vel });
      tone(v, { f: f * 4, a: 0.001, d: 0.09, g: 0.16 * vel });
      noise(v, { type: 'bandpass', f: Math.min(6000, f * 6), q: 3, a: 0.0005, d: 0.012, g: 0.05 * vel, fixed: true });
    }
    return ev.midi.length * 2;
  },
  celesta: (c, t, ev, dur, vel) => {
    for (const m of ev.midi) {
      const v = voice(c, t);
      fm(v, { f: mtof(m), ratio: 4, index: 1.1, index1: 0, a: 0.002, d: 1.3 + dur * 0.3, g: 0.38 * vel });
    }
    return ev.midi.length * 2;
  },
  glass: (c, t, ev, dur, vel) => {
    for (const m of ev.midi) {
      const f = mtof(m);
      const v = voice(c, t);
      tone(v, { f, a: 0.004, d: 3.0, g: 0.32 * vel });
      tone(v, { f: f * 2.756, a: 0.002, d: 1.0, g: 0.08 * vel });
      tone(v, { f: f * 5.404, a: 0.001, d: 0.4, g: 0.03 * vel });
    }
    return ev.midi.length * 3;
  },
  pad: synthPad('sawtooth', 0.22, (f) => f * 3.5, 0.5, 0.9),
  warmpad: synthPad('triangle', 0.36, (f) => f * 4, 0.6, 1.2, 9),
  darkpad: synthPad('sawtooth', 0.2, () => 650, 0.9, 1.5, 6),
  drone: (c, t, ev, dur, vel) => {
    const lp = lowpass(c, 420 * c.p, 1.5);
    // slow filter breathing
    lfo(voice(c, t), lp.frequency, 0.07, 160, t, t + dur + 2);
    const v = voice(c, t, lp);
    for (const m of ev.midi) {
      tone(v, { type: 'sawtooth', f: mtof(m), a: 2.5, hold: Math.max(0, dur - 2.5), d: 2.5, g: 0.22 * vel, detune: -5 });
      tone(v, { type: 'triangle', f: mtof(m), a: 2.5, hold: Math.max(0, dur - 2.5), d: 2.5, g: 0.3 * vel, detune: 5 });
    }
    return ev.midi.length * 2 + 1;
  },
  whistle: (c, t, ev, dur, vel) => {
    const m = ev.midi[ev.midi.length - 1];
    const f = mtof(m);
    const v = voice(c, t);
    const hold = Math.max(0.02, dur - 0.06);
    // slight scoop into the note, vibrato that blooms on longer notes
    const end = tone(v, { f: f * 0.985, f1: f, glide: 0.04, a: 0.025, hold, d: 0.12, g: 0.36 * vel, vib: dur > 0.3 ? [5.5, 14] : undefined });
    tone(v, { f: f * 2, a: 0.03, hold, d: 0.08, g: 0.025 * vel });
    noise(v, { type: 'bandpass', f: f * 1.02, q: 8, a: 0.02, hold, d: 0.08, g: 0.07 * vel });
    void end;
    return dur > 0.3 ? 3 : 2;
  },
  concertina: (c, t, ev, dur, vel) => {
    const per = 0.32 * vel / Math.sqrt(ev.midi.length);
    for (const m of ev.midi) {
      const f = mtof(m);
      const lp = lowpass(c, Math.min(4000, f * 5) * c.p, 1.2);
      const v = voice(c, t, lp);
      const hold = Math.max(0.01, dur - 0.04);
      tone(v, { type: 'square', f, a: 0.025, hold, d: 0.1, g: per * 0.45, detune: -9 });
      tone(v, { type: 'sawtooth', f, a: 0.025, hold, d: 0.1, g: per * 0.35, detune: 8 });
    }
    return ev.midi.length * 2;
  },
  brass: (c, t, ev, dur, vel) => {
    const per = 0.4 * vel / Math.sqrt(ev.midi.length);
    for (const m of ev.midi) {
      const f = mtof(m) * c.p;
      const lp = c.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 1.2;
      lp.frequency.setValueAtTime(f * 1.2, t);
      lp.frequency.linearRampToValueAtTime(Math.min(7000, f * (3 + 3 * vel)), t + 0.06);
      lp.frequency.setTargetAtTime(Math.min(5000, f * 2.4), t + 0.08, 0.2);
      lp.connect(c.out);
      const v = { ...voice(c, t, lp), p: 1 };
      const hold = Math.max(0.01, dur - 0.05);
      tone(v, { type: 'sawtooth', f, a: 0.04, hold, d: 0.18, g: per * 0.5, detune: -6 });
      tone(v, { type: 'sawtooth', f, a: 0.04, hold, d: 0.18, g: per * 0.5, detune: 6 });
    }
    return ev.midi.length * 2;
  },
  lowbrass: (c, t, ev, dur, vel) => {
    for (const m of ev.midi) {
      const f = mtof(m) * c.p;
      const lp = c.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 2;
      lp.frequency.setValueAtTime(f * 2, t);
      lp.frequency.linearRampToValueAtTime(Math.min(2400, f * 9 * vel), t + 0.04);
      lp.frequency.setTargetAtTime(f * 4, t + 0.05, 0.15);
      lp.connect(c.out);
      const v = { ...voice(c, t, lp), p: 1 };
      const hold = Math.max(0.01, dur * 0.85 - 0.04);
      tone(v, { type: 'sawtooth', f, a: 0.02, hold, d: 0.15, g: 0.32 * vel, detune: -8 });
      tone(v, { type: 'sawtooth', f: f * 2, a: 0.02, hold, d: 0.15, g: 0.16 * vel, detune: 5 });
      tone(v, { type: 'square', f: f / 2 < 30 ? f : f / 2, a: 0.02, hold, d: 0.15, g: 0.12 * vel });
    }
    return ev.midi.length * 3;
  },
  choir: (c, t, ev, dur, vel) => {
    // "ah": two formant bands fed by a pair of detuned saws per note, with gentle vibrato
    const sum = c.ctx.createGain();
    sum.gain.value = 1;
    const f1 = c.ctx.createBiquadFilter();
    f1.type = 'bandpass'; f1.frequency.value = 720; f1.Q.value = 5;
    const f2 = c.ctx.createBiquadFilter();
    f2.type = 'bandpass'; f2.frequency.value = 1150; f2.Q.value = 6;
    const g2 = c.ctx.createGain();
    g2.gain.value = 0.6;
    const lp = lowpass(c, 2600, 0.7);
    sum.connect(f1); sum.connect(f2); f2.connect(g2); f1.connect(lp); g2.connect(lp);
    const body = lowpass(c, 500, 0.7);
    sum.connect(body);
    const per = 0.9 * vel / Math.sqrt(ev.midi.length);
    const v = voice(c, t, sum);
    for (const m of ev.midi) {
      const hold = Math.max(0.01, dur - 0.6);
      tone(v, { type: 'sawtooth', f: mtof(m), a: 0.6, hold, d: 1.0, g: per * 0.5, detune: -10, vib: [4.8, 12] });
      tone(v, { type: 'sawtooth', f: mtof(m), a: 0.7, hold, d: 1.0, g: per * 0.5, detune: 11, vib: [5.3, 10] });
    }
    return ev.midi.length * 4;
  },
  swell: (c, t, ev, dur, vel) => {
    const f = mtof(ev.midi[0]);
    const f1 = ev.glideTo !== undefined ? mtof(ev.glideTo) : f;
    const lp = lowpass(c, 1200 * c.p, 0.7);
    const v = voice(c, t, lp);
    tone(v, { f, f1, glide: dur * 0.8, a: dur * 0.3, hold: dur * 0.3, d: dur * 0.5, g: 0.4 * vel, vib: [4, 25] });
    tone(v, { type: 'triangle', f: f * 2, f1: f1 * 2, glide: dur * 0.8, a: dur * 0.35, hold: dur * 0.2, d: dur * 0.5, g: 0.06 * vel });
    return 3;
  },
  kit: (c, t, ev, _dur, vel) => {
    const v = voice(c, t);
    const g = vel;
    const fixed = { ...v, p: 1 };
    switch (ev.midi[0]) {
      case DRUM.K: thump(fixed, { f0: 140, f1: 48, d: 0.28, g: 0.9 * g }); noise(fixed, { c: 'pink', type: 'lowpass', f: 1500, a: 0.001, d: 0.02, g: 0.2 * g }); return 1;
      case DRUM.B: thump(fixed, { f0: 110, f1: 38, d: 0.6, g: 1.0 * g }); noise(fixed, { c: 'pink', type: 'lowpass', f: 600, a: 0.002, d: 0.25, g: 0.4 * g }); return 1;
      case DRUM.S: noise(fixed, { type: 'bandpass', f: 1900, q: 0.8, a: 0.001, d: 0.16, g: 0.45 * g }); tone(fixed, { type: 'triangle', f: 190, f1: 160, a: 0.001, d: 0.08, g: 0.35 * g }); return 1;
      case DRUM.C: for (let i = 0; i < 3; i++) noise(fixed, { type: 'bandpass', f: 1300, q: 1.2, a: 0.001, d: i === 2 ? 0.12 : 0.02, g: 0.4 * g, at: i * 0.011 }); return 0;
      case DRUM.R: tone(fixed, { type: 'triangle', f: 1700, a: 0.0005, d: 0.035, g: 0.3 * g }); return 1;
      case DRUM.W: tone(fixed, { f: 1050, a: 0.0005, d: 0.06, g: 0.35 * g }); tone(fixed, { f: 2600, a: 0.0005, d: 0.015, g: 0.08 * g }); return 2;
      case DRUM.H: noise(fixed, { type: 'bandpass', f: 5200, q: 1.2, a: 0.004, d: 0.05, g: 0.16 * g }); return 0;
      case DRUM.J: noise(fixed, { type: 'bandpass', f: 6000, q: 2, a: 0.002, d: 0.09, g: 0.12 * g, am: [60, 0.6] }); return 1;
      case DRUM.G: tone(fixed, { f: 340, f1: 310, glide: 0.05, a: 0.001, d: 0.16, g: 0.45 * g }); noise(fixed, { type: 'bandpass', f: 2200, q: 2, a: 0.0005, d: 0.01, g: 0.1 * g }); return 1;
      case DRUM.M: tone(fixed, { f: 210, f1: 190, glide: 0.05, a: 0.001, d: 0.22, g: 0.5 * g }); noise(fixed, { type: 'bandpass', f: 1600, q: 2, a: 0.0005, d: 0.01, g: 0.08 * g }); return 1;
      case DRUM.T: tone(fixed, { f: 95, f1: 80, glide: 0.1, a: 0.002, d: 0.5, g: 0.6 * g }); return 1;
      case DRUM.I: // timpani: tuned low D with a skin noise
        tone(fixed, { f: 73.4, f1: 72.5, glide: 0.3, a: 0.003, d: 1.4, g: 0.7 * g });
        tone(fixed, { f: 73.4 * 1.5, a: 0.003, d: 0.7, g: 0.2 * g });
        tone(fixed, { f: 73.4 * 1.98, a: 0.003, d: 0.5, g: 0.1 * g });
        noise(fixed, { c: 'pink', type: 'lowpass', f: 900, a: 0.001, d: 0.12, g: 0.25 * g });
        return 3;
      case DRUM.Y: noise(fixed, { type: 'highpass', f: 3500, a: 0.4, d: 1.2, g: 0.1 * g, type2: 'lowpass', f2: 9000 }); return 0;
      default: return 0;
    }
  },
};

export function playNote(inst: InstName, c: InstCtx, t: number, ev: NoteEv, dur: number, vel: number): number {
  return INST[inst](c, t, ev, dur, vel);
}


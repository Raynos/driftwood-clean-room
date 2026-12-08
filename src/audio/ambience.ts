// Continuous ambience beds (crossfaded by AmbienceParams) and the gameplay loops.
// Beds are built lazily the first time their level rises above zero and torn down after
// they have been silent for a while, so idle beds cost nothing.

import type { AmbienceParams } from '../sim/api';
import { type Ctx, type Res, type Voice, filt, noise, sub, thump, tone } from './dsp';
import { REGION_BEDS, type RegionBed } from './regions';

/** beds the game mixes through AmbienceParams */
export type ParamBed = keyof AmbienceParams;
/** every bed: the game's, and one per region (set by the region the listener is in) */
export type BedName = ParamBed | RegionBed;
export const BED_NAMES: readonly ParamBed[] = ['surf', 'openSea', 'wind', 'birds', 'jungle', 'night', 'underwater', 'deep', 'storm', 'fire', 'maelstrom'];
export const ALL_BEDS: readonly BedName[] = [...BED_NAMES, ...REGION_BEDS];

/** relative bed loudness at level 1 (tuned by measurement) */
const BED_VOL: Record<BedName, number> = {
  surf: 0.24, openSea: 0.17, wind: 0.5, birds: 1.0, jungle: 0.93, night: 0.42,
  underwater: 0.25, deep: 0.22, storm: 0.25, fire: 0.17, maelstrom: 0.2,
  palms: 0.79, harbour: 0.49, rigging: 0.51, lamp: 0.99, falls: 0.41, reef: 0.45, sand: 0.61, magma: 0.2, lantern: 0.57, throne: 0.24, gale: 1.55,
};

interface Built {
  out: GainNode;
  /** reverb send that follows the bed level */
  wet: GainNode;
  srcs: AudioScheduledSourceNode[];
  /** stochastic events: return seconds until the next event */
  event?: (v: Voice, level: number) => number;
  nextT: number;
}

const rr = (a: number, b: number) => a + (b - a) * Math.random();

class Kit {
  srcs: AudioScheduledSourceNode[] = [];
  constructor(public ctx: Ctx, public res: Res) {}
  noise(color: 'white' | 'pink' | 'brown', to: AudioNode): AudioBufferSourceNode {
    const s = this.res.noise(color);
    s.connect(to);
    s.start(this.ctx.currentTime, Math.random() * 2);
    this.srcs.push(s);
    return s;
  }
  filter(type: BiquadFilterType, f: number, q: number, to: AudioNode): BiquadFilterNode {
    const n = this.ctx.createBiquadFilter();
    n.type = type;
    n.frequency.value = f;
    n.Q.value = q;
    n.connect(to);
    return n;
  }
  gain(g: number, to: AudioNode | AudioParam): GainNode {
    const n = this.ctx.createGain();
    n.gain.value = g;
    n.connect(to as AudioNode);
    return n;
  }
  osc(type: OscillatorType, f: number, to: AudioNode | AudioParam): OscillatorNode {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.connect(to as AudioNode);
    o.start(this.ctx.currentTime);
    this.srcs.push(o);
    return o;
  }
  /** slow modulator added to a param */
  mod(param: AudioParam, rate: number, depth: number, type: OscillatorType = 'sine') {
    const g = this.ctx.createGain();
    g.gain.value = depth;
    g.connect(param);
    this.osc(type, rate, g);
  }
  /** noise -> filter -> gain chain */
  band(color: 'white' | 'pink' | 'brown', type: BiquadFilterType, f: number, q: number, g: number, to: AudioNode) {
    const gn = this.gain(g, to);
    const fl = this.filter(type, f, q, gn);
    this.noise(color, fl);
    return { g: gn, f: fl };
  }
}

/** a panned one-shot voice into the bed */
function panned(ctx: Ctx, res: Res, out: AudioNode, t: number, pan: number): Voice {
  let dest: AudioNode = out;
  if ('createStereoPanner' in ctx) {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    p.connect(out);
    dest = p;
  }
  return { ctx, res, t, out: dest, p: 1, rnd: Math.random };
}

type Builder = (k: Kit, out: GainNode, wet: AudioNode) => Pick<Built, 'event'>;

/** a gull: two or three nasal descending cries */
function gull(v: Voice, g = 0.3) {
  const n = 1 + Math.floor(Math.random() * 3);
  const f = rr(1100, 1500);
  const w = sub(v, filt(v, 'bandpass', 1800, 1.5));
  for (let i = 0; i < n; i++) tone(w, { type: 'sawtooth', f: f * 1.25, f1: f * 0.8, glide: 0.22, a: 0.03, d: 0.3, g, at: i * 0.3, vib: [24, 30] });
}

/** a struck bell: a few inharmonic partials */
function bell(v: Voice, f: number, g: number, d: number, at = 0) {
  tone(v, { f, a: 0.002, d, g, at });
  tone(v, { f: f * 2.41, a: 0.002, d: d * 0.4, g: g * 0.35, at });
  tone(v, { f: f * 3.92, a: 0.001, d: d * 0.18, g: g * 0.15, at });
}

/** timber or rope under load: a buzzy glide through a resonance */
function creak(v: Voice, f: number, g: number, len: number) {
  const w = sub(v, filt(v, 'bandpass', rr(600, 1100), 4));
  tone(w, { type: 'sawtooth', f, f1: f * rr(1.15, 1.5), glide: len, a: 0.05, hold: len * 0.4, d: len * 0.6, g, vib: [rr(18, 30), 40] });
}

/** one bed per region: what the place itself sounds like, on top of the game's weather and water */
const REGION_BED_BUILDERS: Record<RegionBed, Builder> = {
  // Driftwood: palms rustling, the camp's wind chime, fronds knocking
  palms: (k, out) => {
    const rustle = k.band('pink', 'bandpass', 2400, 0.7, 0.22, out);
    k.mod(rustle.g.gain, 0.17, 0.14);
    k.mod(rustle.f.frequency, 0.11, 600);
    const hiss = k.band('white', 'highpass', 5000, 0.7, 0.03, out);
    k.mod(hiss.g.gain, 0.23, 0.025);
    return {
      event: (v) => {
        if (Math.random() < 0.6) {
          const notes = [1175, 1319, 1480, 1760, 1976];
          const n = 2 + Math.floor(Math.random() * 4);
          let t = 0;
          for (let i = 0; i < n; i++) {
            bell(v, notes[Math.floor(Math.random() * notes.length)] * rr(0.997, 1.003), 0.05, rr(1.2, 2.2), t);
            t += rr(0.08, 0.3);
          }
        } else {
          const n = 2 + Math.floor(Math.random() * 2);
          for (let i = 0; i < n; i++) noise(v, { type: 'bandpass', f: rr(500, 900), q: 4, a: 0.001, d: 0.05, g: 0.14, at: i * rr(0.08, 0.18) });
        }
        return rr(4, 10);
      },
    };
  },
  // Port Barnacle: a crowd's murmur, water slapping the quay, creaking hulls, the harbour bell, a mallet
  harbour: (k, out) => {
    const crowd = k.band('pink', 'bandpass', 520, 1.4, 0.16, out);
    k.mod(crowd.g.gain, 3.3, 0.06);
    k.mod(crowd.f.frequency, 0.4, 120);
    const chatter = k.band('pink', 'bandpass', 1250, 2, 0.06, out);
    k.mod(chatter.g.gain, 4.1, 0.03);
    const lap = k.band('brown', 'lowpass', 320, 0.7, 0.25, out);
    k.mod(lap.g.gain, 0.45, 0.15);
    return {
      event: (v) => {
        const r = Math.random();
        if (r < 0.4) creak(v, rr(140, 260), 0.45, rr(0.3, 0.7));
        else if (r < 0.55) { const f = rr(580, 640); bell(v, f, 0.09, 2.5); bell(v, f, 0.08, 2.5, 0.9); }
        else if (r < 0.8) {
          const n = 3 + Math.floor(Math.random() * 3);
          for (let i = 0; i < n; i++) {
            noise(v, { type: 'bandpass', f: rr(800, 1100), q: 5, a: 0.001, d: 0.05, g: 0.2, at: i * 0.42 });
            tone(v, { f: 180, a: 0.001, d: 0.06, g: 0.1, at: i * 0.42 });
          }
        } else gull(v, 0.2);
        return rr(2.5, 6);
      },
    };
  },
  // the open sea: wind singing in the rigging, the hull slapping, a mast creak, a far bell buoy
  rigging: (k, out) => {
    const sing = k.band('pink', 'bandpass', 900, 6, 0.06, out);
    k.mod(sing.f.frequency, 0.07, 150);
    k.mod(sing.g.gain, 0.13, 0.04);
    const slap = k.band('brown', 'lowpass', 250, 0.7, 0.2, out);
    k.mod(slap.g.gain, 0.3, 0.12);
    return {
      event: (v) => {
        const r = Math.random();
        if (r < 0.5) creak(v, rr(90, 160), 0.5, rr(0.6, 1.2));
        else if (r < 0.8) noise(v, { c: 'pink', type: 'bandpass', f: rr(300, 600), q: 1.2, a: 0.01, d: 0.35, g: 0.3, am: [rr(9, 14), 0.7] });
        else bell(v, rr(420, 470), 0.05, 3);
        return rr(3, 7);
      },
    };
  },
  // Lighthouse Rock: wind whistling in the rocks, the bell buoy, a foghorn far off, gulls
  lamp: (k, out) => {
    const whistle = k.band('white', 'bandpass', 1600, 12, 0.16, out);
    k.mod(whistle.f.frequency, 0.06, 300);
    k.mod(whistle.g.gain, 0.09, 0.1);
    k.band('pink', 'lowpass', 600, 0.7, 0.12, out);
    return {
      event: (v) => {
        const r = Math.random();
        if (r < 0.5) { const f = rr(500, 540); bell(v, f, 0.1, 3.5); if (Math.random() < 0.6) bell(v, f * 1.19, 0.07, 3, rr(0.8, 1.4)); }
        else if (r < 0.65) {
          const w = sub(v, filt(v, 'lowpass', 420, 0.8));
          tone(w, { type: 'sawtooth', f: 98, a: 0.4, hold: 1.6, d: 1.2, g: 0.22 });
          tone(w, { type: 'sawtooth', f: 98.6, a: 0.4, hold: 1.6, d: 1.2, g: 0.18 });
        } else gull(v, 0.25);
        return rr(5, 11);
      },
    };
  },
  // Glasswater Falls: the roar of falling water, spray, drops plinking into pools
  falls: (k, out, wet) => {
    k.band('white', 'lowpass', 2800, 0.7, 0.12, out);
    const body = k.band('pink', 'bandpass', 650, 0.7, 0.28, out);
    k.mod(body.g.gain, 0.21, 0.06);
    k.band('brown', 'lowpass', 180, 0.7, 0.3, out);
    const spray = k.band('white', 'highpass', 6000, 0.7, 0.03, wet);
    k.mod(spray.g.gain, 0.4, 0.02);
    return {
      event: (v) => {
        const f = rr(900, 2000);
        tone(v, { f, f1: f * 1.4, glide: 0.04, a: 0.001, d: 0.12, g: 0.06 });
        return rr(0.4, 1.6);
      },
    };
  },
  // the Coral Gardens: a soft swell, streams of bubbles, fish nibbling at the reef
  reef: (k, out) => {
    const swell = k.band('brown', 'lowpass', 200, 0.8, 0.3, out);
    k.mod(swell.g.gain, 0.12, 0.15);
    return {
      event: (v) => {
        if (Math.random() < 0.7) {
          const n = 3 + Math.floor(Math.random() * 7);
          let t = 0;
          for (let i = 0; i < n; i++) {
            const f = rr(250, 700);
            tone(v, { f, f1: f * 1.8, glide: 0.06, a: 0.002, d: 0.07, g: 0.16 * rr(0.4, 1), at: t });
            t += rr(0.04, 0.12);
          }
        } else {
          const n = 4 + Math.floor(Math.random() * 6);
          for (let i = 0; i < n; i++) noise(v, { type: 'bandpass', f: rr(400, 900), q: 3, a: 0.001, d: 0.025, g: 0.2, at: i * rr(0.05, 0.09) });
        }
        return rr(0.6, 2.2);
      },
    };
  },
  // the Shell Dunes: dry wind hissing over sand, grains trickling, a great shell humming in the wind
  sand: (k, out) => {
    const hiss = k.band('white', 'highpass', 3200, 0.7, 0.05, out);
    k.mod(hiss.g.gain, 0.08, 0.035);
    const gust = k.band('pink', 'bandpass', 800, 0.9, 0.2, out);
    k.mod(gust.g.gain, 0.11, 0.14);
    k.mod(gust.f.frequency, 0.05, 250);
    return {
      event: (v) => {
        if (Math.random() < 0.6) {
          const n = 14 + Math.floor(Math.random() * 16);
          const len = rr(0.8, 1.8);
          for (let i = 0; i < n; i++) noise(v, { type: 'highpass', f: rr(3000, 6000), a: 0.001, d: 0.015, g: 0.12 * rr(0.3, 1), at: (i / n) * len + rr(0, 0.03) });
        } else {
          const f = rr(650, 1100);
          noise(v, { c: 'pink', type: 'bandpass', f, f1: f * rr(0.94, 1.06), glide: 2.5, q: 18, a: 1.2, hold: 0.6, d: 1.6, g: 0.9 });
        }
        return rr(2.5, 6);
      },
    };
  },
  // Emberpeak: the mountain's rumble, lava blurping, a vent hissing, stone cracking in the heat
  magma: (k, out) => {
    const rum = k.band('brown', 'lowpass', 110, 0.8, 0.5, out);
    k.mod(rum.g.gain, 0.15, 0.2);
    const sb = k.gain(0.12, out);
    k.osc('sine', 41, sb);
    k.mod(sb.gain, 0.23, 0.06);
    return {
      event: (v) => {
        const r = Math.random();
        if (r < 0.55) {
          const f = rr(90, 150);
          tone(v, { f, f1: f * 0.55, glide: 0.12, a: 0.005, d: 0.22, g: 0.2 });
          noise(v, { c: 'brown', type: 'lowpass', f: 500, a: 0.002, d: 0.1, g: 0.15 });
        } else if (r < 0.8) noise(v, { type: 'bandpass', f: rr(2500, 3800), q: 1.2, a: 0.4, hold: rr(0.3, 0.8), d: 0.8, g: 0.12 });
        else for (let i = 0; i < 3; i++) noise(v, { type: 'bandpass', f: rr(1400, 2600), q: 2, a: 0.0005, d: 0.02, g: 0.3, at: i * rr(0.02, 0.07) });
        return rr(0.8, 3);
      },
    };
  },
  // Lanternroot and the Dry Deep: the glow's hum and lanterns chiming against each other
  lantern: (k, out, wet) => {
    const hum = k.gain(0.035, out);
    k.osc('sine', 220, hum);
    k.osc('sine', 330.7, k.gain(0.6, hum));
    k.mod(hum.gain, 0.09, 0.015);
    return {
      event: (v) => {
        const notes = [1480, 1661, 1865, 2217, 2489];
        const n = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) {
          const f = notes[Math.floor(Math.random() * notes.length)];
          const at = i * rr(0.15, 0.5);
          bell(v, f, 0.035, 1.8, at);
          bell({ ...v, out: wet }, f, 0.06, 1.8, at);
        }
        return rr(1.5, 5);
      },
    };
  },
  // the Throne of Tides: the sea breathing in and out, and something's heart, very slow
  throne: (k, out) => {
    const breath = k.band('brown', 'lowpass', 140, 0.8, 0.35, out);
    k.mod(breath.g.gain, 0.11, 0.3);
    const sb = k.gain(0.1, out);
    k.osc('sine', 36.7, sb);
    k.mod(sb.gain, 0.11, 0.08);
    return {
      event: (v) => {
        thump(v, { f0: 70, f1: 38, d: 0.45, g: 0.55 });
        thump(v, { f0: 62, f1: 34, d: 0.6, g: 0.4, at: 0.32 });
        return rr(3.4, 4.6);
      },
    };
  },
  // a storm: wind howling and gusting, the odd far rumble (the rain is the game's storm bed)
  gale: (k, out) => {
    const howl = k.band('pink', 'bandpass', 600, 3, 0.35, out);
    k.mod(howl.f.frequency, 0.13, 320);
    k.mod(howl.g.gain, 0.19, 0.2);
    const scream = k.band('white', 'bandpass', 1800, 10, 0.1, out);
    k.mod(scream.f.frequency, 0.09, 500);
    k.mod(scream.g.gain, 0.15, 0.08);
    return {
      event: (v) => {
        if (Math.random() < 0.75) noise(v, { c: 'pink', type: 'bandpass', f: rr(400, 700), f1: rr(900, 1400), glide: 1.5, q: 1.5, a: 0.8, hold: 0.4, d: 1.4, g: 0.3 });
        else noise(v, { c: 'brown', type: 'lowpass', f: 160, f1: 80, glide: 3, a: 0.6, hold: 0.6, d: 3, g: 0.45, am: [rr(4, 8), 0.3] });
        return rr(2, 5);
      },
    };
  },
};

const BEDS: Record<ParamBed, Builder> = {
  surf: (k, out) => {
    // constant low shore rumble; the waves themselves are events
    k.band('brown', 'lowpass', 380, 0.7, 0.5, out);
    const hiss = k.band('pink', 'bandpass', 1400, 0.6, 0.08, out);
    k.mod(hiss.g.gain, 0.09, 0.05);
    return {
      event: (v) => {
        // one wave: slow swell, crash, long hissy recede
        const swell = rr(1.6, 2.6);
        noise(v, { c: 'brown', type: 'lowpass', f: 300, f1: 900, glide: swell, a: swell, d: 3.5, g: 0.7 });
        noise(v, { c: 'pink', type: 'bandpass', f: 500, f1: 1500, glide: swell, q: 0.6, a: swell, d: 2.5, g: 0.35 });
        noise(v, { c: 'white', type: 'bandpass', f: 3000, f1: 2000, glide: 3, q: 0.5, a: 0.3, d: 3.5, g: 0.07, at: swell * 0.9 });
        return rr(4.5, 8);
      },
    };
  },
  openSea: (k, out) => {
    const low = k.band('brown', 'lowpass', 320, 0.7, 0.6, out);
    k.mod(low.g.gain, 0.06, 0.25);
    const roll = k.band('pink', 'bandpass', 650, 0.6, 0.22, out);
    k.mod(roll.g.gain, 0.085, 0.12);
    k.mod(roll.f.frequency, 0.05, 200);
    return {
      event: (v) => {
        noise(v, { c: 'pink', type: 'bandpass', f: 400, f1: 900, glide: 0.8, q: 0.8, a: 0.6, d: 1.4, g: 0.2 });
        return rr(2.5, 6);
      },
    };
  },
  wind: (k, out) => {
    const body = k.band('pink', 'bandpass', 520, 1.1, 0.7, out);
    k.mod(body.f.frequency, 0.09, 260);
    k.mod(body.g.gain, 0.13, 0.35);
    const whistle = k.band('white', 'bandpass', 1100, 14, 0.25, out);
    k.mod(whistle.f.frequency, 0.05, 250);
    k.mod(whistle.g.gain, 0.07, 0.2);
    return {};
  },
  birds: () => ({
    event: (v, level) => {
      if (Math.random() < 0.45) {
        // gull: two or three nasal descending cries
        const n = 1 + Math.floor(Math.random() * 3);
        const f = rr(1100, 1500);
        const bp = filt(v, 'bandpass', 1800, 1.5);
        const w = sub(v, bp);
        for (let i = 0; i < n; i++) {
          tone(w, { type: 'sawtooth', f: f * 1.25, f1: f * 0.8, glide: 0.22, a: 0.03, d: 0.3, g: 0.3, at: i * 0.3, vib: [24, 30] });
        }
      } else {
        // songbird chirps
        const n = 3 + Math.floor(Math.random() * 4);
        const f = rr(2600, 3600);
        for (let i = 0; i < n; i++) tone(v, { f: f * rr(0.9, 1.1), f1: f * rr(1.2, 1.5), glide: 0.04, a: 0.004, d: 0.06, g: 0.17, at: i * rr(0.07, 0.11) });
      }
      return rr(1.5, 6) / Math.max(0.3, level);
    },
  }),
  jungle: (k, out) => {
    // two insect trills
    const a = k.band('white', 'bandpass', 3600, 7, 0.1, out);
    k.mod(a.g.gain, 27, 0.09, 'square');
    const b = k.band('white', 'bandpass', 2900, 10, 0.12, out);
    k.mod(b.g.gain, 17, 0.1, 'square');
    k.mod(b.f.frequency, 0.2, 120);
    // humid low bed
    k.band('pink', 'lowpass', 500, 0.7, 0.15, out);
    return {
      event: (v) => {
        if (Math.random() < 0.6) {
          // frog: ribbit pulses
          const f = rr(260, 380);
          const bp = filt(v, 'bandpass', rr(700, 1000), 3);
          const w = sub(v, bp);
          const n = 2 + Math.floor(Math.random() * 2);
          for (let i = 0; i < n; i++) tone(w, { type: 'sawtooth', f, f1: f * 0.85, glide: 0.04, a: 0.004, d: 0.05, g: 0.35, at: i * 0.07 });
        } else {
          // distant hooting bird
          tone(v, { f: rr(550, 700), f1: rr(420, 500), glide: 0.25, a: 0.05, d: 0.35, g: 0.12 });
          tone(v, { f: rr(550, 700), f1: rr(420, 500), glide: 0.25, a: 0.05, d: 0.35, g: 0.1, at: 0.45 });
        }
        return rr(1.2, 4);
      },
    };
  },
  night: (k, out) => {
    // crickets: a sine carrier gated by a fast pulse and a slow chirp rhythm (one left, one right)
    for (const [f, fast, slow, pan] of [[4400, 31, 1.3, -0.6], [4700, 27, 1.05, 0.55]] as const) {
      let dest: AudioNode = out;
      if ('createStereoPanner' in k.ctx) {
        const p = k.ctx.createStereoPanner();
        p.pan.value = pan;
        p.connect(out);
        dest = p;
      }
      const g2 = k.gain(0, dest);
      k.mod(g2.gain, slow, 0.5, 'square');
      const g1 = k.gain(0, g2);
      k.mod(g1.gain, fast, 0.1, 'square');
      k.osc('sine', f, g1);
      // the square LFOs swing +/-depth around 0; offset them so the gate opens 0..2*depth
      const dc = k.ctx.createConstantSource?.();
      if (dc) {
        const d1 = k.gain(0.1, g1.gain);
        const d2 = k.gain(0.5, g2.gain);
        dc.connect(d1);
        dc.connect(d2);
        dc.start();
        k.srcs.push(dc);
      }
    }
    // soft low hum
    const hum = k.gain(0.05, out);
    k.osc('sine', 98, hum);
    k.osc('sine', 147.3, hum);
    k.band('brown', 'lowpass', 250, 0.7, 0.18, out);
    return {
      event: (v) => {
        // an owl, far away
        tone(v, { f: 420, f1: 380, glide: 0.2, a: 0.05, d: 0.35, g: 0.12 });
        tone(v, { f: 400, f1: 350, glide: 0.4, a: 0.08, d: 0.6, g: 0.12, at: 0.5 });
        return rr(9, 20);
      },
    };
  },
  underwater: (k, out) => {
    const r = k.band('brown', 'lowpass', 220, 0.8, 0.4, out);
    k.mod(r.g.gain, 0.08, 0.3);
    k.band('pink', 'lowpass', 500, 0.7, 0.1, out);
    return {
      event: (v) => {
        const n = 2 + Math.floor(Math.random() * 6);
        let t = 0;
        for (let i = 0; i < n; i++) {
          const f = rr(300, 900);
          tone(v, { f, f1: f * 1.7, glide: 0.05, a: 0.002, d: 0.06, g: 0.18 * rr(0.4, 1), at: t });
          t += rr(0.03, 0.15);
        }
        return rr(0.8, 3);
      },
    };
  },
  deep: (k, out, wet) => {
    // glow hum: two close sines beating, a fifth above, and a faint shimmer
    const hum = k.gain(0.06, out);
    k.osc('sine', 110, hum);
    k.osc('sine', 110.6, hum);
    k.osc('sine', 165.2, k.gain(0.5, hum));
    const sh = k.gain(0.008, out);
    k.osc('sine', 1760, sh);
    k.mod(sh.gain, 0.3, 0.006);
    k.band('brown', 'lowpass', 160, 0.7, 0.06, out);
    return {
      event: (v) => {
        const vw = { ...v, out: wet };
        if (Math.random() < 0.85) {
          // drip: a high plink, mostly into the reverb
          const f = rr(1500, 2600);
          tone(v, { f, f1: f * 0.6, glide: 0.05, a: 0.001, d: 0.08, g: 0.05 });
          tone(vw, { f, f1: f * 0.6, glide: 0.05, a: 0.001, d: 0.08, g: 0.15 });
          return rr(0.6, 2.5);
        }
        // whale song: slow glissandi with a harmonic, through the reverb
        const f0 = rr(160, 220);
        const lp = filt(vw, 'lowpass', 900, 0.7);
        const w = sub(vw, lp);
        tone(w, { f: f0, f1: f0 * rr(1.8, 2.4), glide: 1.6, a: 0.8, hold: 0.6, d: 2.2, g: 0.25, vib: [3, 20] });
        tone(w, { f: f0 * 2, f1: f0 * 3.6, glide: 1.6, a: 0.8, hold: 0.5, d: 1.8, g: 0.05 });
        tone(w, { f: f0 * 2.2, f1: f0 * 1.3, glide: 1.8, a: 0.6, hold: 0.4, d: 2.0, g: 0.18, at: 2.4, vib: [3.5, 25] });
        return rr(4, 9);
      },
    };
  },
  storm: (k, out) => {
    k.band('white', 'highpass', 900, 0.7, 0.18, k.filter('lowpass', 4500, 0.7, out));
    const drops = k.band('pink', 'bandpass', 1500, 0.8, 0.35, out);
    k.mod(drops.g.gain, 0.15, 0.1);
    k.band('brown', 'lowpass', 300, 0.7, 0.3, out);
    return {
      event: (v) => {
        noise(v, { c: 'brown', type: 'lowpass', f: 180, f1: 90, glide: 3, a: 0.8, hold: 0.5, d: 3.5, g: 0.9, am: [rr(4, 8), 0.3] });
        return rr(6, 16);
      },
    };
  },
  fire: (k, out) => {
    const roar = k.band('brown', 'lowpass', 380, 0.8, 0.7, out);
    k.mod(roar.g.gain, 0.7, 0.2);
    k.mod(roar.f.frequency, 0.4, 120);
    return {
      event: (v) => {
        noise(v, { type: 'bandpass', f: rr(1200, 3500), q: 3, a: 0.0005, d: rr(0.01, 0.04), g: rr(0.1, 0.45) });
        if (Math.random() < 0.1) noise(v, { c: 'pink', type: 'lowpass', f: 900, a: 0.001, d: 0.12, g: 0.4 });
        return rr(0.03, 0.3);
      },
    };
  },
  maelstrom: (k, out) => {
    k.band('brown', 'lowpass', 170, 0.8, 0.5, out);
    const mid = k.band('pink', 'bandpass', 380, 0.8, 0.45, out);
    k.mod(mid.g.gain, 0.2, 0.2);
    k.mod(mid.f.frequency, 0.13, 120);
    const sb = k.gain(0.25, out);
    k.osc('sine', 38, sb);
    k.mod(sb.gain, 0.3, 0.12);
    k.band('white', 'bandpass', 1000, 0.5, 0.06, out);
    return {};
  },
};

export class Ambience {
  private beds = new Map<BedName, Built>();
  readonly target = Object.fromEntries(ALL_BEDS.map((b) => [b, 0])) as Record<BedName, number>;
  private silentFor = new Map<BedName, number>();

  constructor(private ctx: Ctx, private res: Res, private out: AudioNode, private verbIn: AudioNode) {}

  set(p: Partial<AmbienceParams>, instant = false) {
    for (const k of BED_NAMES) this.level(k, p[k], instant, 0.7);
  }

  /** the region beds: the region's own comes up, the one before goes down (a few seconds' crossfade) */
  setRegion(levels: Partial<Record<RegionBed, number>>, instant = false) {
    for (const k of REGION_BEDS) this.level(k, levels[k], instant, 1.2);
  }

  private level(k: BedName, v: number | undefined, instant: boolean, tc: number) {
    if (v === undefined || !Number.isFinite(v)) return;
    const now = this.ctx.currentTime;
    const lv = Math.max(0, Math.min(1, v));
    // called every frame by the game: only touch the graph when the value really moves
    if (!instant && Math.abs(lv - this.target[k]) < 0.004) return;
    this.target[k] = lv;
    let b = this.beds.get(k);
    if (!b && lv > 0.001) b = this.build(k);
    if (!b) return;
    const g = Math.pow(lv, 1.3) * BED_VOL[k];
    for (const node of [b.out, b.wet]) {
      node.gain.cancelScheduledValues(now);
      if (instant) node.gain.setValueAtTime(g, now);
      else {
        node.gain.setValueAtTime(node.gain.value, now);
        node.gain.setTargetAtTime(g, now, tc);
      }
    }
  }

  private build(k: BedName): Built {
    const out = this.ctx.createGain();
    out.gain.value = 0;
    out.connect(this.out);
    const wet = this.ctx.createGain();
    wet.gain.value = 0;
    wet.connect(this.verbIn);
    const kit = new Kit(this.ctx, this.res);
    const r = (k in BEDS ? BEDS[k as ParamBed] : REGION_BED_BUILDERS[k as RegionBed])(kit, out, wet);
    const b: Built = { out, wet, srcs: kit.srcs, event: r.event, nextT: this.ctx.currentTime + Math.random() * 0.5 };
    this.beds.set(k, b);
    return b;
  }

  pump(until: number) {
    for (const [k, b] of this.beds) {
      if (!b.event) continue;
      const lv = this.target[k];
      while (b.nextT < until) {
        const t = Math.max(b.nextT, this.ctx.currentTime);
        if (lv > 0.02) {
          const v = panned(this.ctx, this.res, b.out, t, (Math.random() * 2 - 1) * 0.7);
          b.nextT = t + b.event(v, lv);
        } else b.nextT = t + 1;
      }
    }
  }

  /** tear down beds that have been silent for a while */
  step(dt: number) {
    for (const [k, b] of this.beds) {
      if (this.target[k] <= 0.001) {
        const s = (this.silentFor.get(k) ?? 0) + dt;
        this.silentFor.set(k, s);
        if (s > 6) {
          for (const src of b.srcs) try { src.stop(); } catch { /* already stopped */ }
          b.out.disconnect();
          b.wet.disconnect();
          this.beds.delete(k);
          this.silentFor.delete(k);
        }
      } else this.silentFor.set(k, 0);
    }
  }

  get activeBeds() {
    return this.beds.size;
  }
}

// =============================================================================
// Loops
// =============================================================================

interface LoopImpl {
  out: GainNode;
  srcs: AudioScheduledSourceNode[];
  set: (i: number, t: number) => void;
  vol: number;
  offAt: number;
  last: number;
}

type LoopBuilder = (k: Kit, out: GainNode) => { set: (i: number, t: number) => void; vol: number };

const tc = 0.15;
const LOOPS: Record<string, LoopBuilder> = {
  sail: (k, out) => {
    // canvas flutter + hull wash, both scaled by speed
    const flutter = k.band('pink', 'bandpass', 700, 1.2, 0.2, out);
    const amG = k.gain(1, out);
    flutter.g.disconnect();
    flutter.g.connect(amG);
    k.mod(amG.gain, 9, 0.4, 'triangle');
    const wash = k.band('pink', 'lowpass', 500, 0.7, 0.5, out);
    const hiss = k.band('white', 'bandpass', 2000, 0.6, 0.05, out);
    return {
      vol: 0.46,
      set: (i, t) => {
        flutter.g.gain.setTargetAtTime(0.1 + 0.25 * i, t, tc);
        flutter.f.frequency.setTargetAtTime(500 + 600 * i, t, tc);
        wash.g.gain.setTargetAtTime(0.25 + 0.6 * i, t, tc);
        wash.f.frequency.setTargetAtTime(350 + 900 * i, t, tc);
        hiss.g.gain.setTargetAtTime(0.02 + 0.08 * i, t, tc);
      },
    };
  },
  reel: (k, out) => {
    const whirr = k.band('pink', 'bandpass', 600, 3, 1.1, out);
    const am = k.gain(0.6, out);
    whirr.g.disconnect();
    whirr.g.connect(am);
    const rate = k.osc('square', 20, k.gain(0.4, am.gain));
    return {
      vol: 1.0,
      set: (i, t) => {
        rate.frequency.setTargetAtTime(12 + 40 * i, t, tc);
        whirr.f.frequency.setTargetAtTime(500 + 700 * i, t, tc);
      },
    };
  },
  charge: (k, out) => {
    const lp = k.filter('lowpass', 900, 2, out);
    const g = k.gain(0.3, lp);
    const a = k.osc('sawtooth', 110, g);
    const b = k.osc('sawtooth', 110, g);
    b.detune.value = 9;
    k.mod(g.gain, 7, 0.1);
    return {
      vol: 0.2,
      set: (i, t) => {
        const f = 110 * Math.pow(2, i * 1.5);
        a.frequency.setTargetAtTime(f, t, 0.08);
        b.frequency.setTargetAtTime(f, t, 0.08);
        lp.frequency.setTargetAtTime(500 + 2500 * i, t, 0.08);
      },
    };
  },
  zipline: (k, out) => {
    const whine = k.band('white', 'bandpass', 2000, 12, 0.35, out);
    const rumble = k.band('brown', 'lowpass', 300, 0.7, 0.5, out);
    return {
      vol: 0.3,
      set: (i, t) => {
        whine.f.frequency.setTargetAtTime(1400 + 1600 * i, t, tc);
        whine.g.gain.setTargetAtTime(0.15 + 0.3 * i, t, tc);
        rumble.g.gain.setTargetAtTime(0.3 + 0.5 * i, t, tc);
      },
    };
  },
  ride: (k, out) => {
    const whoosh = k.band('pink', 'bandpass', 400, 0.8, 0.5, out);
    k.mod(whoosh.g.gain, 0.6, 0.15);
    const low = k.band('brown', 'lowpass', 200, 0.7, 0.5, out);
    return {
      vol: 0.33,
      set: (i, t) => {
        whoosh.f.frequency.setTargetAtTime(300 + 700 * i, t, tc);
        whoosh.g.gain.setTargetAtTime(0.2 + 0.5 * i, t, tc);
        low.g.gain.setTargetAtTime(0.3 + 0.5 * i, t, tc);
      },
    };
  },
  geyser: (k, out) => {
    const roar = k.band('pink', 'bandpass', 900, 0.6, 0.5, out);
    const low = k.band('brown', 'lowpass', 220, 0.7, 0.6, out);
    k.band('white', 'highpass', 3000, 0.7, 0.012, out);
    return {
      vol: 0.3,
      set: (i, t) => {
        roar.g.gain.setTargetAtTime(0.2 + 0.6 * i, t, tc);
        roar.f.frequency.setTargetAtTime(600 + 800 * i, t, tc);
        low.g.gain.setTargetAtTime(0.3 + 0.5 * i, t, tc);
      },
    };
  },
  fire: (k, out) => {
    const roar = k.band('brown', 'lowpass', 400, 0.8, 0.7, out);
    k.mod(roar.g.gain, 0.8, 0.25);
    const crackle = k.band('white', 'bandpass', 2500, 2, 0.08, out);
    k.mod(crackle.g.gain, 13, 0.08, 'square');
    return {
      vol: 0.22,
      set: (i, t) => {
        roar.f.frequency.setTargetAtTime(300 + 300 * i, t, tc);
        roar.g.gain.setTargetAtTime(0.4 + 0.5 * i, t, tc);
      },
    };
  },
};

export const LOOP_IDS = Object.keys(LOOPS);

export class Loops {
  private loops = new Map<string, LoopImpl>();
  constructor(private ctx: Ctx, private res: Res, private out: AudioNode) {}

  set(id: string, on: boolean, intensity = 1) {
    const now = this.ctx.currentTime;
    const i = Math.max(0, Math.min(1, Number.isFinite(intensity) ? intensity : 1));
    let l = this.loops.get(id);
    if (on) {
      if (!l) {
        const b = LOOPS[id];
        if (!b) return;
        const out = this.ctx.createGain();
        out.gain.value = 0;
        out.connect(this.out);
        const kit = new Kit(this.ctx, this.res);
        const r = b(kit, out);
        l = { out, srcs: kit.srcs, set: r.set, vol: r.vol, offAt: Infinity, last: -1 };
        this.loops.set(id, l);
        r.set(i, now);
      }
      // called every frame by the game: only update when the intensity moves
      if (l.offAt === Infinity && Math.abs(i - l.last) < 0.01) return;
      l.offAt = Infinity;
      l.last = i;
      l.out.gain.setTargetAtTime(l.vol * (0.4 + 0.6 * i), now, 0.08);
      l.set(i, now);
    } else if (l && l.offAt === Infinity) {
      l.out.gain.setTargetAtTime(0, now, 0.1);
      l.offAt = now + 0.8;
      l.last = -1;
    }
  }

  step() {
    const now = this.ctx.currentTime;
    for (const [id, l] of this.loops) {
      if (now > l.offAt) {
        for (const s of l.srcs) try { s.stop(); } catch { /* */ }
        l.out.disconnect();
        this.loops.delete(id);
      }
    }
  }

  get active() {
    return this.loops.size;
  }
}


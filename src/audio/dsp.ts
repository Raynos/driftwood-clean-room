// Shared synthesis resources and tiny voice-building helpers.
// Everything here works on any BaseAudioContext (realtime or offline).

export type Ctx = BaseAudioContext;

/** Pre-rendered buffers shared by sfx, ambience and music. Built once per context. */
export class Res {
  readonly white: AudioBuffer;
  readonly pink: AudioBuffer;
  readonly brown: AudioBuffer;
  private plucks = new Map<string, { buf: AudioBuffer; f0: number }>();
  constructor(readonly ctx: Ctx) {
    const sr = ctx.sampleRate;
    const n = Math.floor(sr * 2.5);
    this.white = mkBuf(ctx, n, (d) => {
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    });
    this.pink = mkBuf(ctx, n, (d) => {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < d.length; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
        b6 = w * 0.115926;
      }
    });
    this.brown = mkBuf(ctx, n, (d) => {
      let last = 0;
      for (let i = 0; i < d.length; i++) {
        last = (last + 0.02 * (Math.random() * 2 - 1)) * 0.995;
        d[i] = last;
      }
    });
  }

  /** looping noise source starting at a random offset */
  noise(color: 'white' | 'pink' | 'brown' = 'white'): AudioBufferSourceNode {
    const s = this.ctx.createBufferSource();
    s.buffer = color === 'white' ? this.white : color === 'pink' ? this.pink : this.brown;
    s.loop = true;
    return s;
  }

  /**
   * Karplus-Strong pluck sample bank. Renders a base note per 3 semitones per timbre
   * once and returns it with the playbackRate needed for the requested frequency.
   */
  pluck(freq: number, timbre: PluckTimbre): { buf: AudioBuffer; rate: number } {
    const spec = PLUCK_TIMBRES[timbre];
    const midi = 69 + 12 * Math.log2(freq / 440);
    const base = Math.round(midi / 3) * 3;
    const key = timbre + base;
    let e = this.plucks.get(key);
    if (!e) {
      e = renderPluck(this.ctx, 440 * Math.pow(2, (base - 69) / 12), spec);
      this.plucks.set(key, e);
    }
    return { buf: e.buf, rate: freq / e.f0 };
  }

  /** procedural stereo room impulse: decaying, darkening noise with early reflections */
  impulse(seconds: number, decay: number, bright = 0.5): AudioBuffer {
    const ctx = this.ctx;
    const sr = ctx.sampleRate;
    const n = Math.floor(sr * seconds);
    const buf = ctx.createBuffer(2, n, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        // one-pole lowpass whose cutoff falls over time (air absorption)
        const a = bright * (1 - t) * 0.9 + 0.05;
        lp += a * ((Math.random() * 2 - 1) - lp);
        const envl = Math.pow(1 - t, decay) * (i < sr * 0.004 ? i / (sr * 0.004) : 1);
        d[i] = lp * envl;
      }
      // a few early reflections
      for (let k = 0; k < 6; k++) {
        const at = Math.floor(sr * (0.007 + 0.011 * k + Math.random() * 0.006));
        if (at < n) d[at] += (Math.random() < 0.5 ? -1 : 1) * 0.5 * (1 - k / 7);
      }
    }
    // unit energy per channel, so a reverb send of 1 returns roughly the dry level
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let e = 0;
      for (let i = 0; i < n; i++) e += d[i] * d[i];
      const k = e > 0 ? 1 / Math.sqrt(e) : 0;
      for (let i = 0; i < n; i++) d[i] *= k;
    }
    return buf;
  }
}

export type PluckTimbre = 'uke' | 'harp' | 'guitar' | 'bass' | 'koto';
interface PluckSpec { dur: number; bright: number; loss: number; body: number }
const PLUCK_TIMBRES: Record<PluckTimbre, PluckSpec> = {
  uke: { dur: 1.2, bright: 0.55, loss: 0.994, body: 0.3 },
  harp: { dur: 2.4, bright: 0.35, loss: 0.998, body: 0.15 },
  guitar: { dur: 1.8, bright: 0.45, loss: 0.996, body: 0.25 },
  bass: { dur: 1.4, bright: 0.25, loss: 0.997, body: 0.1 },
  koto: { dur: 1.5, bright: 0.75, loss: 0.995, body: 0.35 },
};

function renderPluck(ctx: Ctx, freq: number, s: PluckSpec): { buf: AudioBuffer; f0: number } {
  const sr = ctx.sampleRate;
  const N = Math.max(2, Math.round(sr / freq - 0.5));
  const f0 = sr / (N + 0.5); // two-point average adds half a sample of delay
  const len = Math.floor(sr * s.dur);
  const buf = ctx.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  const line = new Float32Array(N);
  // excitation: noise smoothed by brightness, plus a little pick position comb
  let lp = 0;
  for (let i = 0; i < N; i++) {
    lp += s.bright * ((Math.random() * 2 - 1) - lp);
    line[i] = lp;
  }
  let mean = 0;
  for (let i = 0; i < N; i++) mean += line[i];
  mean /= N;
  for (let i = 0; i < N; i++) line[i] -= mean;
  let idx = 0, prev = 0, bodyLp = 0;
  for (let i = 0; i < len; i++) {
    const cur = line[idx];
    const out = s.loss * 0.5 * (cur + prev);
    prev = cur;
    line[idx] = out;
    idx = (idx + 1) % N;
    bodyLp += 0.08 * (out - bodyLp);
    d[i] = out + s.body * bodyLp;
  }
  // fade the last 10% so it never clicks off
  const fadeN = Math.floor(len * 0.1);
  for (let i = 0; i < fadeN; i++) d[len - 1 - i] *= i / fadeN;
  normalise(buf, 0.8);
  return { buf, f0 };
}

function mkBuf(ctx: Ctx, n: number, fill: (d: Float32Array) => void): AudioBuffer {
  // render n + x samples, then fold the extra x into the head so the loop is seamless
  const x = Math.floor(ctx.sampleRate * 0.05);
  const raw = new Float32Array(n + x);
  fill(raw);
  let m = 0;
  for (let i = 0; i < raw.length; i++) m += raw[i];
  m /= raw.length;
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = raw[i] - m;
  for (let i = 0; i < x; i++) {
    const a = i / x;
    d[i] = (raw[i] - m) * a + (raw[n + i] - m) * (1 - a);
  }
  normaliseData(d, 0.9);
  return buf;
}

function normaliseData(d: Float32Array, peak: number) {
  let p = 0;
  for (let i = 0; i < d.length; i++) p = Math.max(p, Math.abs(d[i]));
  if (p > 0) for (let i = 0; i < d.length; i++) d[i] *= peak / p;
}
function normalise(buf: AudioBuffer, peak: number) {
  let p = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) p = Math.max(p, Math.abs(d[i]));
  }
  if (p > 0) for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] *= peak / p;
  }
}

export const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

// =============================================================================
// Voice helpers. A Voice is "where and when to build a sound".
// =============================================================================

export interface Voice {
  ctx: Ctx;
  res: Res;
  /** start time on the context clock */
  t: number;
  /** destination for the dry signal */
  out: AudioNode;
  /** pitch multiplier (randomisation, opts.pitch, underwater) */
  p: number;
  rnd: () => number;
}

type Env = { a?: number; d: number; g: number; at?: number; hold?: number; to?: AudioNode };

/** Attack / hold / exponential decay on a fresh gain node. d = time to roughly -60 dB. Returns end time. */
export function envGain(v: Voice, e: Env): { g: GainNode; t0: number; end: number } {
  const g = v.ctx.createGain();
  const t0 = v.t + (e.at ?? 0);
  const a = Math.max(0.001, e.a ?? 0.003);
  const hold = e.hold ?? 0;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(e.g, t0 + a);
  if (hold > 0) g.gain.setValueAtTime(e.g, t0 + a + hold);
  g.gain.setTargetAtTime(0, t0 + a + hold, e.d / 6.5);
  const end = t0 + a + hold + e.d;
  g.connect(e.to ?? v.out);
  return { g, t0, end };
}

export interface ToneOpts extends Env {
  type?: OscillatorType;
  f: number;
  /** glide target and time */
  f1?: number;
  glide?: number;
  /** vibrato: [rate Hz, depth cents] */
  vib?: [number, number];
  detune?: number;
  /** ignore voice pitch (fixed-pitch layers) */
  fixed?: boolean;
}

export function tone(v: Voice, o: ToneOpts): number {
  const { g, t0, end } = envGain(v, o);
  const osc = v.ctx.createOscillator();
  osc.type = o.type ?? 'sine';
  const pm = o.fixed ? 1 : v.p;
  osc.frequency.setValueAtTime(o.f * pm, t0);
  if (o.f1 !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1 * pm), t0 + (o.glide ?? (o.d * 0.7)));
  if (o.detune) osc.detune.value = o.detune;
  if (o.vib) lfo(v, osc.detune, o.vib[0], o.vib[1], t0, end);
  osc.connect(g);
  osc.start(t0);
  osc.stop(end + 0.05);
  return end;
}

export interface NoiseOpts extends Env {
  c?: 'white' | 'pink' | 'brown';
  type?: BiquadFilterType;
  f: number;
  f1?: number;
  glide?: number;
  q?: number;
  /** second filter in series (e.g. highpass + lowpass band) */
  type2?: BiquadFilterType;
  f2?: number;
  /** amplitude modulation [rate Hz, depth 0..1] */
  am?: [number, number];
  fixed?: boolean;
}

export function noise(v: Voice, o: NoiseOpts): number {
  const { g, t0, end } = envGain(v, o);
  const src = v.res.noise(o.c ?? 'white');
  const f = v.ctx.createBiquadFilter();
  f.type = o.type ?? 'bandpass';
  const pm = o.fixed ? 1 : v.p;
  f.frequency.setValueAtTime(o.f * pm, t0);
  if (o.f1 !== undefined) f.frequency.exponentialRampToValueAtTime(Math.max(10, o.f1 * pm), t0 + (o.glide ?? (o.d * 0.7)));
  f.Q.value = o.q ?? 1;
  src.connect(f);
  let last: AudioNode = f;
  if (o.type2) {
    const f2 = v.ctx.createBiquadFilter();
    f2.type = o.type2;
    f2.frequency.value = (o.f2 ?? 1000) * pm;
    last.connect(f2);
    last = f2;
  }
  if (o.am) {
    const amg = v.ctx.createGain();
    amg.gain.value = 1 - o.am[1] * 0.5;
    lfo(v, amg.gain, o.am[0], o.am[1] * 0.5, t0, end, 'square');
    last.connect(amg);
    last = amg;
  }
  last.connect(g);
  src.start(t0, Math.random() * 2);
  src.stop(end + 0.05);
  return end;
}

export interface FmOpts extends Env {
  f: number;
  ratio: number;
  /** modulation index at onset and at the end */
  index: number;
  index1?: number;
  type?: OscillatorType;
  f1?: number;
  glide?: number;
  fixed?: boolean;
}

/** two-operator FM: bells, clangs, plinks */
export function fm(v: Voice, o: FmOpts): number {
  const { g, t0, end } = envGain(v, o);
  const ctx = v.ctx;
  const pm = o.fixed ? 1 : v.p;
  const f = o.f * pm;
  const car = ctx.createOscillator();
  car.type = o.type ?? 'sine';
  const mod = ctx.createOscillator();
  const mg = ctx.createGain();
  car.frequency.setValueAtTime(f, t0);
  mod.frequency.setValueAtTime(f * o.ratio, t0);
  if (o.f1 !== undefined) {
    const tt = t0 + (o.glide ?? o.d * 0.7);
    car.frequency.exponentialRampToValueAtTime(o.f1 * pm, tt);
    mod.frequency.exponentialRampToValueAtTime(o.f1 * pm * o.ratio, tt);
  }
  mg.gain.setValueAtTime(o.index * f, t0);
  mg.gain.setTargetAtTime((o.index1 ?? 0) * f, t0 + (o.a ?? 0.003), o.d / 4);
  mod.connect(mg);
  mg.connect(car.frequency);
  car.connect(g);
  car.start(t0);
  mod.start(t0);
  car.stop(end + 0.05);
  mod.stop(end + 0.05);
  return end;
}

export interface PluckOpts extends Env {
  f: number;
  timbre?: PluckTimbre;
  /** optional lowpass on the pluck */
  lp?: number;
  fixed?: boolean;
}

export function pluck(v: Voice, o: PluckOpts): number {
  const pm = o.fixed ? 1 : v.p;
  const { buf, rate } = v.res.pluck(o.f * pm, o.timbre ?? 'uke');
  const { g, t0, end } = envGain(v, { ...o, a: o.a ?? 0.001, d: Math.min(o.d, buf.duration / rate) });
  const src = v.ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = rate;
  if (o.lp) {
    const f = v.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.lp;
    src.connect(f);
    f.connect(g);
  } else src.connect(g);
  src.start(t0);
  src.stop(end + 0.05);
  return end;
}

/** low sine with a fast pitch drop: the body of every impact */
export function thump(v: Voice, o: { f0: number; f1: number; d: number; g: number; at?: number; to?: AudioNode }): number {
  return tone(v, { type: 'sine', f: o.f0, f1: o.f1, glide: o.d * 0.5, a: 0.002, d: o.d, g: o.g, at: o.at, to: o.to });
}

/** attach a periodic modulator to an AudioParam for [t0, t1] */
export function lfo(v: Voice, param: AudioParam, rate: number, depth: number, t0: number, t1: number, type: OscillatorType = 'sine') {
  const o = v.ctx.createOscillator();
  o.type = type;
  o.frequency.value = rate;
  const g = v.ctx.createGain();
  g.gain.value = depth;
  o.connect(g);
  g.connect(param);
  o.start(t0);
  o.stop(t1 + 0.05);
}

/** a filter node inserted before `to` (returned node is the input) */
export function filt(v: Voice, type: BiquadFilterType, f: number, q = 0.7, to?: AudioNode): BiquadFilterNode {
  const n = v.ctx.createBiquadFilter();
  n.type = type;
  n.frequency.value = f;
  n.Q.value = q;
  n.connect(to ?? v.out);
  return n;
}

/** a voice whose output is routed through `out` (used to filter a whole group of layers) */
export function sub(v: Voice, out: AudioNode, dt = 0): Voice {
  return { ...v, out, t: v.t + dt };
}

/** feedback echo (a short delay line) inserted before v.out; returns its input */
export function echo(v: Voice, time: number, fb: number, lp: number, dur: number): AudioNode {
  const ctx = v.ctx;
  const input = ctx.createGain();
  const d = ctx.createDelay(1);
  d.delayTime.value = time;
  const g = ctx.createGain();
  g.gain.value = fb;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = lp;
  input.connect(d);
  d.connect(f);
  f.connect(g);
  g.connect(d);
  f.connect(v.out);
  // cut the feedback after `dur` so the loop dies and can be collected
  g.gain.setValueAtTime(fb, v.t + dur);
  g.gain.linearRampToValueAtTime(0, v.t + dur + 0.1);
  return input;
}

export const SCALE_HZ = {
  D4: 293.66, E4: 329.63, Fs4: 369.99, G4: 392.0, A4: 440.0, B4: 493.88, Cs5: 554.37,
  D5: 587.33, E5: 659.25, Fs5: 739.99, G5: 783.99, A5: 880.0, B5: 987.77, Cs6: 1108.73,
  D6: 1174.66, E6: 1318.51, Fs6: 1479.98, G6: 1567.98, A6: 1760.0, B6: 1975.53, D7: 2349.32,
  D3: 146.83, A3: 220.0, Fs3: 185.0, B3: 246.94, G3: 196.0, D2: 73.42, A2: 110.0,
};

// The audio graph and everything that plays into it. Works on any BaseAudioContext, so the
// harness can render the exact same recipes on an OfflineAudioContext.
//
//   music ─┐
//   sfx   ─┼─> mix ─> muffle(lowpass) ─> post ─> master ─> comp ─> limiter ─> softclip ─> out
//   amb   ─┤                              ↑
//   reverb ┘ (verbIn -> convolver -> ret) ui (bypasses the underwater muffle)

import type { AmbienceParams, MusicState } from '../sim/api';
import { Ambience, Loops } from './ambience';
import { type Ctx, Res, type Voice } from './dsp';
import { Music } from './music';
import { type RegionId, regionBedLevels } from './regions';
import { ALL_SOUNDS, type SoundName } from './sfx';

export const MAX_VOICES = 24;
export const RATE_LIMIT = 0.04;
export const REF_DIST = 6;
export const MAX_DIST = 70;
const LOOKAHEAD = 0.35;

export interface SfxOpts { x?: number; y?: number; z?: number; vol?: number; pitch?: number }

interface ActiveVoice { name: SoundName; t0: number; end: number; out: GainNode; tail: AudioNode[]; level: number }

/** mix levels of the three buses before the user volume */
export const MASTER_LEVEL = 0.75;
export const MUSIC_LEVEL = 0.5;
/** recorded voices, over everything; the music and the sea step back while one is going */
export const VOICE_LEVEL = 1.15;
const DUCK = { music: 0.42, amb: 0.6, sfx: 0.5, in: 0.12, out: 0.5 };
const SFX_LEVEL = 1.0;
const AMB_LEVEL = 0.55;

export class Engine {
  readonly res: Res;
  readonly music: Music;
  readonly amb: Ambience;
  readonly loops: Loops;

  /** recorded voices go in here (speech.ts): dry, and never muffled, so they stay clear under water */
  readonly voiceBus: GainNode;
  private ducked = false;
  private mix: GainNode;
  private muffle: BiquadFilterNode;
  private post: GainNode;
  private master: GainNode;
  readonly musicBus: GainNode;
  private sfxBus: GainNode;
  private uiBus: GainNode;
  private ambBus: GainNode;
  private verbIn: GainNode;
  /** per-bus reverb sends, so volumes scale the reverb tails too */
  private sfxVerb: GainNode;
  private musicVerb: GainNode;
  private ambVerb: GainNode;
  private verbRet: GainNode;

  private voices: ActiveVoice[] = [];
  private lastPlay = new Map<SoundName, number>();
  private lx = 0; private ly = 0; private lz = 0; private lyaw = 0;
  private underwater = 0;
  private lastDeep = 0;
  private extraVerb = 0;
  private vol = { master: 1, music: 1, sfx: 1, amb: 1 };

  constructor(readonly ctx: Ctx, readonly output: AudioNode = ctx.destination) {
    this.res = new Res(ctx);
    const g = (v: number) => {
      const n = ctx.createGain();
      n.gain.value = v;
      return n;
    };
    this.mix = g(1);
    this.muffle = ctx.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = 20000;
    this.muffle.Q.value = 0.9;
    this.post = g(1);
    this.master = g(MASTER_LEVEL);

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 12;
    comp.ratio.value = 2;
    comp.attack.value = 0.004;
    comp.release.value = 0.25;
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -2;
    lim.knee.value = 0;
    lim.ratio.value = 20;
    lim.attack.value = 0.001;
    lim.release.value = 0.1;
    // soft clip: transparent below ~0.6, rounds off toward a 0.95 ceiling
    const pre = g(0.5);
    const clip = ctx.createWaveShaper();
    clip.curve = softClipCurve();
    clip.oversample = 'none';

    this.musicBus = g(MUSIC_LEVEL);
    this.sfxBus = g(SFX_LEVEL);
    this.uiBus = g(SFX_LEVEL);
    this.ambBus = g(AMB_LEVEL);
    this.verbIn = g(1);
    this.sfxVerb = g(SFX_LEVEL);
    this.musicVerb = g(MUSIC_LEVEL);
    this.ambVerb = g(AMB_LEVEL);
    this.sfxVerb.connect(this.verbIn);
    this.musicVerb.connect(this.verbIn);
    this.ambVerb.connect(this.verbIn);
    this.verbRet = g(0.3);
    const conv = ctx.createConvolver();
    conv.normalize = false;
    conv.buffer = this.res.impulse(1.8, 3.0, 0.55);
    // keep lows out of the reverb so it never muddies
    const verbHp = ctx.createBiquadFilter();
    verbHp.type = 'highpass';
    verbHp.frequency.value = 220;

    this.musicBus.connect(this.mix);
    this.sfxBus.connect(this.mix);
    this.ambBus.connect(this.mix);
    this.verbIn.connect(verbHp);
    verbHp.connect(conv);
    conv.connect(this.verbRet);
    this.verbRet.connect(this.mix);
    this.mix.connect(this.muffle);
    this.muffle.connect(this.post);
    this.uiBus.connect(this.post);
    this.voiceBus = g(VOICE_LEVEL);
    this.voiceBus.connect(this.post);
    // DC / subsonic blocker: phone speakers cannot use it and it only eats headroom
    const dcBlock = ctx.createBiquadFilter();
    dcBlock.type = 'highpass';
    dcBlock.frequency.value = 25;
    dcBlock.Q.value = 0.6;
    this.post.connect(dcBlock);
    dcBlock.connect(this.master);
    this.master.connect(comp);
    comp.connect(lim);
    lim.connect(pre);
    pre.connect(clip);
    clip.connect(output);

    this.music = new Music(ctx, this.res, this.musicBus, this.musicVerb);
    this.amb = new Ambience(ctx, this.res, this.ambBus, this.ambVerb);
    this.loops = new Loops(ctx, this.res, this.sfxBus);
  }

  // ---------------------------------------------------------------- listener
  setListener(x: number, y: number, z: number, yaw: number) {
    this.lx = x; this.ly = y; this.lz = z; this.lyaw = yaw;
  }

  /** distance gain and pan for a world position (three.js yaw: forward = (-sin, 0, -cos)) */
  spatial(x: number, y: number, z: number): { gain: number; pan: number } {
    const dx = x - this.lx, dy = y - this.ly, dz = z - this.lz;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d >= MAX_DIST) return { gain: 0, pan: 0 };
    let gain = d <= REF_DIST ? 1 : REF_DIST / d;
    const fadeStart = MAX_DIST * 0.6;
    if (d > fadeStart) gain *= 1 - (d - fadeStart) / (MAX_DIST - fadeStart);
    const hd = Math.sqrt(dx * dx + dz * dz);
    let pan = 0;
    if (hd > 0.01) {
      const rx = Math.cos(this.lyaw), rz = -Math.sin(this.lyaw);
      pan = ((dx * rx + dz * rz) / hd) * 0.85 * Math.min(1, hd / 2);
    }
    return { gain, pan };
  }

  // ---------------------------------------------------------------- sfx
  sfx(name: SoundName, o: SfxOpts = {}) {
    const r = ALL_SOUNDS[name];
    if (!r) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const last = this.lastPlay.get(name);
    if (last !== undefined && now - last < RATE_LIMIT) return;

    let gain = r.vol * (o.vol ?? 1) * (1 + (Math.random() * 2 - 1) * 0.08);
    let pan = 0;
    if (o.x !== undefined && o.z !== undefined) {
      const s = this.spatial(o.x, o.y ?? this.ly, o.z);
      gain *= s.gain;
      pan = s.pan;
    }
    if (gain < 0.004) return;
    this.lastPlay.set(name, now);
    this.reap(now);
    if (this.voices.length >= MAX_VOICES) this.steal(now);

    const ui = r.cat === 'ui';
    const out = ctx.createGain();
    out.gain.value = gain;
    const tail: AudioNode[] = [];
    let dest: AudioNode = ui ? this.uiBus : this.sfxBus;
    if (pan !== 0 && 'createStereoPanner' in ctx) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      p.connect(dest);
      dest = p;
      tail.push(p);
    }
    out.connect(dest);
    if (!ui && r.verb) {
      const s = ctx.createGain();
      s.gain.value = r.verb;
      out.connect(s);
      s.connect(this.sfxVerb);
      tail.push(s);
    }
    const jit = r.jitter ?? 0.04;
    const p = (o.pitch ?? 1) * (1 + (Math.random() * 2 - 1) * jit) * (ui ? 1 : 1 - 0.06 * this.underwater);
    const v: Voice = { ctx, res: this.res, t: now + 0.005, out, p, rnd: Math.random };
    const end = r.play(v);
    this.voices.push({ name, t0: now, end: end + 0.1, out, tail, level: gain });
  }

  private reap(now: number) {
    if (!this.voices.length) return;
    this.voices = this.voices.filter((v) => {
      if (now < v.end) return true;
      v.out.disconnect();
      for (const n of v.tail) n.disconnect();
      return false;
    });
  }

  /** steal the voice with the lowest "level x youth" score: quiet and old voices go first */
  private steal(now: number) {
    let best = -1, bestScore = Infinity;
    this.voices.forEach((v, i) => {
      const age = now - v.t0;
      const score = v.level / (1 + 4 * age);
      if (score < bestScore) { bestScore = score; best = i; }
    });
    if (best < 0) return;
    const [v] = this.voices.splice(best, 1);
    v.out.gain.cancelScheduledValues(now);
    v.out.gain.setValueAtTime(v.out.gain.value, now);
    v.out.gain.linearRampToValueAtTime(0, now + 0.02);
    // disconnected in step() once the fade is done
    this.zombies.push({ end: now + 0.05, out: v.out, tail: v.tail });
  }
  private zombies: { end: number; out: GainNode; tail: AudioNode[] }[] = [];

  get voiceCount() {
    return this.voices.length;
  }

  // ---------------------------------------------------------------- music / ambience / loops
  setMusic(state: MusicState, instant = false) {
    this.music.set(state, instant);
    this.updateVerb();
  }

  /** the region the listener is in: its theme (crossfading if it changes) and its ambience bed */
  region: RegionId | null = null;
  setRegion(region: RegionId | null, instant = false) {
    this.region = region;
    this.music.setRegion(region, this.amb.target.night >= 0.5);
    this.amb.setRegion(regionBedLevels(region, this.amb.target), instant);
  }

  setAmbience(p: Partial<AmbienceParams>, instant = false) {
    this.amb.set(p, instant);
    // night and diving change how a region sounds
    if (this.region) {
      this.amb.setRegion(regionBedLevels(this.region, this.amb.target), instant);
      const night = this.amb.target.night >= 0.5;
      if (night !== this.music.night) this.music.setRegion(this.region, night);
    }
    const u = Math.max(0, Math.min(1, this.amb.target.underwater));
    if (instant || Math.abs(u - this.underwater) > 0.004 || this.amb.target.deep !== this.lastDeep) {
      this.lastDeep = this.amb.target.deep;
      this.underwater = u;
      const now = this.ctx.currentTime;
      const f = Math.exp(Math.log(20000) * (1 - u) + Math.log(480) * u);
      if (instant) this.muffle.frequency.setValueAtTime(f, now);
      else this.muffle.frequency.setTargetAtTime(f, now, 0.12);
      this.music.p = Math.pow(2, (-35 * u) / 1200);
      this.updateVerb(instant);
    }
  }

  /** extra reverb for caves and halls, 0..1 */
  setReverb(amount: number) {
    this.extraVerb = Math.max(0, Math.min(1, amount));
    this.updateVerb();
  }

  private updateVerb(instant = false) {
    const a = this.amb.target;
    const v = 0.3 + 0.7 * a.deep + 0.35 * a.underwater + 0.7 * this.extraVerb;
    const now = this.ctx.currentTime;
    if (instant) this.verbRet.gain.setValueAtTime(Math.min(1.2, v), now);
    else this.verbRet.gain.setTargetAtTime(Math.min(1.2, v), now, 0.5);
  }

  loop(id: string, on: boolean, intensity?: number) {
    this.loops.set(id, on, intensity);
  }

  setVolume(master: number, music: number, sfx: number, amb = this.vol.amb) {
    const c = (x: number) => (Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 1);
    this.vol = { master: c(master), music: c(music), sfx: c(sfx), amb: c(amb) };
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(MASTER_LEVEL * this.vol.master, now, 0.05);
    this.voiceBus.gain.setTargetAtTime(VOICE_LEVEL, now, 0.05); // (its own slider: Speech.volume)
    this.musicBus.gain.setTargetAtTime(MUSIC_LEVEL * this.vol.music * (this.ducked ? DUCK.music : 1), now, 0.05);
    this.sfxBus.gain.setTargetAtTime(SFX_LEVEL * this.vol.sfx * (this.ducked ? DUCK.sfx : 1), now, 0.05);
    this.uiBus.gain.setTargetAtTime(SFX_LEVEL * this.vol.sfx, now, 0.05);
    this.ambBus.gain.setTargetAtTime(AMB_LEVEL * this.vol.sfx * this.vol.amb * (this.ducked ? DUCK.amb : 1), now, 0.05);
    this.sfxVerb.gain.setTargetAtTime(SFX_LEVEL * this.vol.sfx, now, 0.05);
    this.musicVerb.gain.setTargetAtTime(MUSIC_LEVEL * this.vol.music * (this.ducked ? DUCK.music : 1), now, 0.05);
    this.ambVerb.gain.setTargetAtTime(AMB_LEVEL * this.vol.sfx * this.vol.amb, now, 0.05);
  }

  /** somebody is speaking: the music, the ambience and (less) the blows step back, and come up again after */
  duck(on: boolean) {
    if (on === this.ducked) return;
    this.ducked = on;
    const now = this.ctx.currentTime, tc = on ? DUCK.in : DUCK.out;
    this.musicBus.gain.setTargetAtTime(MUSIC_LEVEL * this.vol.music * (on ? DUCK.music : 1), now, tc);
    this.musicVerb.gain.setTargetAtTime(MUSIC_LEVEL * this.vol.music * (on ? DUCK.music : 1), now, tc); // (its echo as well: it filled the gap)
    this.ambBus.gain.setTargetAtTime(AMB_LEVEL * this.vol.sfx * this.vol.amb * (on ? DUCK.amb : 1), now, tc);
    this.sfxBus.gain.setTargetAtTime(SFX_LEVEL * this.vol.sfx * (on ? DUCK.sfx : 1), now, tc); // (a fight goes on under a line, and the line is heard)
  }

  /** schedule music and ambience events up to `until` (context time) */
  pump(until = this.ctx.currentTime + LOOKAHEAD) {
    this.music.pump(until);
    this.amb.pump(until);
  }

  step(dt: number) {
    const now = this.ctx.currentTime;
    this.pump(now + LOOKAHEAD);
    this.amb.step(dt);
    this.loops.step();
    this.reap(now);
    if (this.zombies.length) {
      this.zombies = this.zombies.filter((z) => {
        if (now < z.end) return true;
        z.out.disconnect();
        for (const n of z.tail) n.disconnect();
        return false;
      });
    }
  }
}

function softClipCurve(): Float32Array<ArrayBuffer> {
  // input spans [-1, 1] = signal [-2, 2] (a 0.5 pre-gain); output is the real signal level
  const n = 2048;
  const c = new Float32Array(n);
  const knee = 0.6, ceil = 0.95;
  for (let i = 0; i < n; i++) {
    const x = ((i / (n - 1)) * 2 - 1) * 2;
    const ax = Math.abs(x);
    const y = ax < knee ? ax : knee + (ceil - knee) * Math.tanh((ax - knee) / (ceil - knee));
    c[i] = Math.sign(x) * y;
  }
  return c;
}

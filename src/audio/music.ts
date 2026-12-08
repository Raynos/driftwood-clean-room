// Generative music: a bar-level lookahead scheduler on the AudioContext clock.
// pump(until) schedules every bar that starts before `until`; it is driven by the engine's
// step() (and a coarse fallback timer). Notes are always timed on the audio clock.

import type { MusicState } from '../sim/api';
import type { Ctx, Res } from './dsp';
import { playNote } from './instruments';
import { CALM_STATES, type StateDef } from './patterns';
import { type RegionId, musicFor } from './regions';

/** max oscillators the music may have sounding at once */
export const MUSIC_OSC_CAP = 64;

interface Track {
  state: MusicState;
  /** what is playing: a region and mode ('port/day') or a global cue ('victory') */
  key: string;
  def: StateDef;
  bus: GainNode;
  send: GainNode;
  parts: { gain: GainNode; send: GainNode }[];
  bar: number;
  nextBarT: number;
  stopping: boolean;
  killAt: number;
  rnd: () => number;
  /** the fade now scheduled on the bus, as a fraction of the track's level: linear f0 -> f1 over t0..t1 */
  seg: { t0: number; f0: number; t1: number; f1: number };
}

/** the fraction of a track's level its bus is at, at time t (the scheduled linear segment) */
export function fadeAt(seg: Track['seg'], t: number): number {
  if (t <= seg.t0) return seg.f0;
  if (t >= seg.t1) return seg.f1;
  return seg.f0 + ((seg.f1 - seg.f0) * (t - seg.t0)) / (seg.t1 - seg.t0);
}

/** the outgoing track fades a little faster than the incoming one rises */
export const FADE_OUT_SHARE = 0.75;

export class Music {
  private tracks: Track[] = [];
  private active: { end: number; osc: number }[] = [];
  private oscNow = 0;
  current: MusicState = 'silence';
  calm: MusicState = 'explore_day';
  /** the region the music is voicing (null = the original state cues) */
  region: RegionId | null = null;
  night = false;
  /** identity of what is playing now */
  key = 'silence';
  /** pitch multiplier for new notes (underwater) */
  p = 1;

  constructor(private ctx: Ctx, private res: Res, private out: AudioNode, private verbIn: AudioNode) {}

  set(state: MusicState, instant = false, at?: number) {
    this.current = state;
    if (CALM_STATES.includes(state)) this.calm = state;
    this.go(instant, at);
  }

  /** follow the player into a region (and day/night); crossfades only if the music changes */
  setRegion(region: RegionId | null, night = this.night) {
    this.region = region;
    this.night = night;
    if (this.current !== 'silence') this.go(false);
  }

  private go(instant: boolean, at?: number) {
    const { key, def } = musicFor(this.current, this.region, this.night);
    if (key === this.key && !instant) return;
    this.key = key;
    this.start(key, def, instant, at);
  }

  /**
   * Crossfade to `def`. Every bus moves along straight lines: each playing track ramps from
   * where it is now to 0, the new one from 0 to its level. A sum of straight lines peaks at
   * its ends, so the sum of all buses never exceeds max(what was playing, the new level),
   * however fast the changes come.
   */
  private start(key: string, def: StateDef | null, instant: boolean, at?: number) {
    const now = this.ctx.currentTime;
    const tg = Math.max(now, at ?? now);
    const fade = def?.fade ?? 2.5;
    const out = instant ? 0 : fade * FADE_OUT_SHARE;
    for (const tr of this.tracks) {
      const f = fadeAt(tr.seg, tg);
      const end = Math.max(tg, tr.stopping ? Math.min(tr.seg.t1, tg + out) : tg + out);
      this.ramp(tr, tg, f, end, 0);
      tr.killAt = Math.min(tr.killAt, end + 4);
      tr.stopping = true;
    }
    if (!def) return;
    const bus = this.ctx.createGain();
    const send = this.ctx.createGain();
    bus.connect(this.out);
    send.connect(this.verbIn);
    const parts = def.parts.map((p) => {
      const gain = this.ctx.createGain();
      gain.gain.value = p.gain;
      let last: AudioNode = gain;
      if (p.pan && 'createStereoPanner' in this.ctx) {
        const pan = this.ctx.createStereoPanner();
        pan.pan.value = p.pan;
        gain.connect(pan);
        last = pan;
      }
      last.connect(bus);
      const ps = this.ctx.createGain();
      ps.gain.value = p.verb ?? 0.3;
      last.connect(ps);
      ps.connect(send);
      return { gain, send: ps };
    });
    let seed = Math.floor(Math.random() * 1e9);
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const tr: Track = {
      state: this.current, key, def, bus, send, parts, bar: 0, nextBarT: tg + 0.08, stopping: false, killAt: Infinity, rnd,
      seg: { t0: tg, f0: 0, t1: tg, f1: 0 },
    };
    this.ramp(tr, tg, instant ? 1 : 0, tg + (instant ? 0 : fade), 1);
    this.tracks.push(tr);
  }

  /** schedule a straight line on a track's bus and reverb send (fractions of its level) */
  private ramp(tr: Track, t0: number, f0: number, t1: number, f1: number) {
    const lv = tr.def.level ?? 1;
    for (const [param, k] of [[tr.bus.gain, lv], [tr.send.gain, tr.def.verb * lv]] as const) {
      const p = param as AudioParam & { cancelAndHoldAtTime?: (t: number) => AudioParam };
      if (typeof p.cancelAndHoldAtTime === 'function') p.cancelAndHoldAtTime(t0);
      else p.cancelScheduledValues(t0);
      p.setValueAtTime(f0 * k, t0);
      if (t1 > t0) p.linearRampToValueAtTime(f1 * k, t1);
      else p.setValueAtTime(f1 * k, t0);
    }
    tr.seg = { t0, f0: t1 > t0 ? f0 : f1, t1, f1 };
  }

  /** the playing tracks' bus levels at time t (for tests and the harness) */
  busLevels(t = this.ctx.currentTime): { key: string; gain: number }[] {
    return this.tracks.map((tr) => ({ key: tr.key, gain: fadeAt(tr.seg, t) * (tr.def.level ?? 1) }));
  }

  /** schedule everything that starts before `until` (context time) */
  pump(until: number) {
    const now = this.ctx.currentTime;
    // retire finished voices from the budget
    if (this.active.length) {
      let osc = 0;
      this.active = this.active.filter((a) => a.end > now && ((osc += a.osc), true));
      this.oscNow = osc;
    }
    for (const tr of this.tracks) {
      if (tr.stopping) continue;
      while (tr.nextBarT < until) {
        const d = tr.def;
        if (d.thenCalmAfter !== undefined && tr.bar >= d.thenCalmAfter) {
          this.set(this.calm, false, tr.nextBarT);
          break;
        }
        this.scheduleBar(tr, tr.nextBarT);
        tr.bar++;
        tr.nextBarT += this.barDur(d);
      }
    }
    // drop faded tracks
    for (const tr of this.tracks) {
      if (tr.stopping && now > tr.killAt) {
        tr.bus.disconnect();
        tr.send.disconnect();
      }
    }
    this.tracks = this.tracks.filter((tr) => !(tr.stopping && now > tr.killAt));
  }

  barDur(d: StateDef) {
    return (60 / d.bpm / d.stepsPerBeat) * d.stepsPerBar;
  }

  get oscillators() {
    return this.oscNow;
  }

  private scheduleBar(tr: Track, t: number) {
    const d = tr.def;
    const stepDur = 60 / d.bpm / d.stepsPerBeat;
    d.parts.forEach((part, pi) => {
      const evs = part.bar(tr.bar, tr.rnd);
      const out = tr.parts[pi].gain;
      for (const ev of evs) {
        const swing = d.swing && ev.step % 2 === 1 ? d.swing * stepDur : 0;
        const nt = t + ev.step * stepDur + swing + (tr.rnd() - 0.5) * 0.006;
        const dur = ev.len * stepDur;
        const vel = Math.min(1, ev.vel * (0.93 + tr.rnd() * 0.14));
        // voice budget: under pressure drop soft, non-drum notes first
        if (this.oscNow > MUSIC_OSC_CAP && part.inst !== 'kit' && vel < 0.9) continue;
        const osc = playNote(part.inst, { ctx: this.ctx, res: this.res, out, p: this.p, rnd: tr.rnd }, Math.max(nt, this.ctx.currentTime), ev, dur, vel);
        if (osc > 0) {
          this.active.push({ end: nt + dur + 1.5, osc });
          this.oscNow += osc;
        }
      }
    });
  }
}

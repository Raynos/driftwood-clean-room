// Generative music: a bar-level lookahead scheduler on the AudioContext clock.
// pump(until) schedules every bar that starts before `until`; it is driven by the engine's
// step() (and a coarse fallback timer). Notes are always timed on the audio clock.

import type { MusicState } from '../sim/api';
import type { Ctx, Res } from './dsp';
import { playNote } from './instruments';
import { CALM_STATES, MUSIC, type StateDef } from './patterns';

/** max oscillators the music may have sounding at once */
export const MUSIC_OSC_CAP = 64;

interface Track {
  state: MusicState;
  def: StateDef;
  bus: GainNode;
  send: GainNode;
  parts: { gain: GainNode; send: GainNode }[];
  bar: number;
  nextBarT: number;
  stopping: boolean;
  killAt: number;
  rnd: () => number;
}

export class Music {
  private tracks: Track[] = [];
  private active: { end: number; osc: number }[] = [];
  private oscNow = 0;
  current: MusicState = 'silence';
  calm: MusicState = 'explore_day';
  /** pitch multiplier for new notes (underwater) */
  p = 1;

  constructor(private ctx: Ctx, private res: Res, private out: AudioNode, private verbIn: AudioNode) {}

  set(state: MusicState, instant = false, at?: number) {
    if (state === this.current && !instant) return;
    this.current = state;
    if (CALM_STATES.includes(state)) this.calm = state;
    const now = this.ctx.currentTime;
    const t0 = Math.max(now + 0.06, at ?? 0);
    const def = state === 'silence' ? null : MUSIC[state];
    const fade = def?.fade ?? 2.5;
    for (const tr of this.tracks) {
      if (tr.stopping) continue;
      tr.stopping = true;
      tr.bus.gain.cancelScheduledValues(t0);
      tr.bus.gain.setValueAtTime(tr.bus.gain.value, t0);
      if (instant) tr.bus.gain.setValueAtTime(0, t0);
      else tr.bus.gain.setTargetAtTime(0, t0, fade / 4);
      tr.send.gain.setTargetAtTime(0, t0, instant ? 0.01 : fade / 4);
      tr.killAt = t0 + fade + 4;
    }
    if (!def) return;
    const bus = this.ctx.createGain();
    const send = this.ctx.createGain();
    const lv = def.level ?? 1;
    bus.gain.setValueAtTime(instant ? lv : 0.0001, t0);
    if (!instant) bus.gain.linearRampToValueAtTime(lv, t0 + fade * 0.6);
    send.gain.value = def.verb * lv;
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
    this.tracks.push({ state, def, bus, send, parts, bar: 0, nextBarT: t0 + 0.02, stopping: false, killAt: Infinity, rnd });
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

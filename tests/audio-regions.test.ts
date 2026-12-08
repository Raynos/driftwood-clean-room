// Music by place: every region has its own theme (key, tempo, instruments, motif) and bed, all
// grown from the one main theme, and crossfades never push the music past its ceiling.
// No Web Audio in node: the crossfade test drives the real Music class on a fake context that
// records every gain automation call and evaluates it the way Web Audio does.

import { describe, expect, it } from 'vitest';
import type { MusicState } from '../src/sim/api';
import { EventBus } from '../src/sim/bus';
import { PLACES } from '../src/world/layout';
import { bindAudio, createAudio } from '../src/audio/index';
import { Music } from '../src/audio/music';
import { DRUM, SCALE_PCS, THEME, THEME_34, THEME_68, parseLine, seeded } from '../src/audio/patterns';
import {
  MUSIC_CEILING, PLACE_REGION, REGIONS, REGION_BEDS, REGION_IDS, REGION_MODES, type RegionId, fightProgOf, instrumentsOf,
  keyName, musicFor, progOf, regionBedLevels, regionDef, regionOf, regionScale,
} from '../src/audio/regions';

describe('regions', () => {
  it('covers every region the zone needs', () => {
    expect([...REGION_IDS].sort()).toEqual(['coral', 'deep', 'driftwood', 'dunes', 'ember', 'falls', 'lighthouse', 'port', 'sea', 'storm', 'throne']);
  });

  it('every place belongs to a region', () => {
    for (const p of PLACES) expect(REGION_IDS, p.id).toContain(PLACE_REGION[p.id]);
    expect(PLACE_REGION.camp).toBe('driftwood');
    expect(PLACE_REGION.stiltwick).toBe('port');
    expect(PLACE_REGION.forge).toBe('ember');
    expect(PLACE_REGION.lanternroot).toBe('deep');
    expect(PLACE_REGION.keep).toBe('storm');
    expect(PLACE_REGION.crown).toBe('throne');
  });

  it('every region resolves to a distinct theme: key, tempo, instrument set, motif and bed', () => {
    const distinct = (f: (r: RegionId) => string) => new Set(REGION_IDS.map(f)).size;
    expect(distinct((r) => keyName(REGIONS[r]))).toBe(REGION_IDS.length);
    expect(distinct((r) => String(REGIONS[r].bpm))).toBe(REGION_IDS.length);
    expect(distinct((r) => instrumentsOf(r).join(','))).toBe(REGION_IDS.length);
    expect(distinct((r) => REGIONS[r].motif)).toBe(REGION_IDS.length);
    expect(distinct((r) => REGIONS[r].bed)).toBe(REGION_IDS.length);
    // and the fights differ too: each region fights in its own key at its own pace
    expect(distinct((r) => `${keyName(REGIONS[r])} ${regionDef(r, 'combat').bpm}`)).toBe(REGION_IDS.length);
    expect(keyName(REGIONS.driftwood)).toBe('D major');
    expect(keyName(REGIONS.lighthouse)).toBe('E dorian');
    expect(keyName(REGIONS.dunes)).toBe('F# phrygian');
    expect(keyName(REGIONS.deep)).toBe('B minor');
  });

  it('every region plays the main theme: the same contour, re-harmonised and transposed', () => {
    // scale-step number of a note in a region's scale
    const stepNo = (m: number, pcs: number[]) => {
      let n = 0;
      for (let x = 0; x < m; x++) if (pcs.includes(x % 12)) n++;
      return n;
    };
    const contour = (bars: { midi: number[] }[][], pcs: number[]) => {
      const n = bars.flat().map((e) => stepNo(e.midi[0], pcs));
      return n.slice(1).map((v, i) => v - n[i]);
    };
    const base = { '4/4': THEME, '6/8': THEME_68, '3/4': THEME_34 };
    for (const r of REGION_IDS) {
      const day = regionDef(r, 'day');
      const lead = day.parts[0];
      expect(lead.inst).toBe(REGIONS[r].lead);
      const rnd = seeded(1);
      const bars = Array.from({ length: 8 }, (_, i) => lead.bar(i, rnd));
      expect(bars.flat().length, r).toBeGreaterThan(20);
      expect(contour(bars, regionScale(REGIONS[r])), r).toEqual(contour(base[REGIONS[r].meter], [...SCALE_PCS]));
    }
  });

  it("each region's motif is heard in its day arrangement, in its key", () => {
    for (const r of REGION_IDS) {
      const t = REGIONS[r];
      const steps = regionDef(r, 'day').stepsPerBar;
      const want = parseLine(t.motif, steps)[0].map((e) => e.midi[0] + t.semis);
      const motifPart = regionDef(r, 'day').parts[1];
      expect(motifPart.inst).toBe(t.motifInst);
      expect(motifPart.bar(8, seeded(2)).map((e) => e.midi[0]), r).toEqual(want);
    }
  });

  it('every region and mode generates well-formed bars in its own scale', () => {
    const drumCodes = new Set<number>(Object.values(DRUM));
    for (const r of REGION_IDS) {
      const pcs = regionScale(REGIONS[r]);
      for (const mode of REGION_MODES) {
        const def = regionDef(r, mode);
        const id = `${r}/${mode}`;
        expect(def.stepsPerBar % def.stepsPerBeat, id).toBe(0);
        expect(def.fade).toBeGreaterThanOrEqual(1);
        expect(def.fade).toBeLessThanOrEqual(4);
        expect(def.level ?? 1).toBeLessThanOrEqual(MUSIC_CEILING);
        const rnd = seeded(11);
        let notes = 0;
        for (let bar = 0; bar < 48; bar++) {
          for (const part of def.parts) {
            for (const e of part.bar(bar, rnd)) {
              notes++;
              expect(Number.isInteger(e.step), `${id} ${part.inst}`).toBe(true);
              expect(e.step).toBeGreaterThanOrEqual(0);
              expect(e.step, `${id} ${part.inst}`).toBeLessThan(def.stepsPerBar);
              expect(e.len).toBeGreaterThan(0);
              expect(e.vel).toBeGreaterThan(0);
              expect(e.vel).toBeLessThanOrEqual(1);
              for (const m of e.midi) {
                if (part.inst === 'kit') expect(drumCodes.has(m), id).toBe(true);
                else {
                  expect(pcs.includes(((m % 12) + 12) % 12), `${id} ${part.inst} note ${m}`).toBe(true);
                  expect(m, `${id} ${part.inst}`).toBeGreaterThanOrEqual(24);
                  expect(m, `${id} ${part.inst}`).toBeLessThanOrEqual(100);
                }
              }
              if (e.glideTo !== undefined) expect(pcs.includes(e.glideTo % 12), id).toBe(true);
            }
          }
        }
        expect(notes, id).toBeGreaterThan(20);
      }
      expect(progOf(REGIONS[r]).length).toBe(8);
      expect(fightProgOf(REGIONS[r]).length).toBe(8);
    }
  });

  it('night is softer and thinner, fights are faster, and the global cues stay global', () => {
    for (const r of REGION_IDS) {
      const day = regionDef(r, 'day'), night = regionDef(r, 'night'), combat = regionDef(r, 'combat');
      expect(night.bpm).toBeLessThan(day.bpm);
      expect(night.parts.some((p) => p.inst === 'kit')).toBe(false);
      expect(combat.bpm).toBeGreaterThanOrEqual(day.bpm);
      expect(combat.parts.some((p) => p.inst === 'kit')).toBe(true);
      // the fight keeps the region's voice: its lead and its motif instrument
      expect(combat.parts.map((p) => p.inst)).toEqual(expect.arrayContaining([REGIONS[r].lead, REGIONS[r].motifInst]));
      expect(regionDef(r, 'boss').parts.map((p) => p.inst)).toContain(REGIONS[r].motifInst);
    }
    for (const s of ['title', 'victory', 'finale'] as MusicState[]) expect(musicFor(s, 'port').key).toBe(s);
    expect(musicFor('town', 'port').key).toBe('port/day');
    expect(musicFor('explore_day', 'port').key).toBe('port/day');
    expect(musicFor('town', 'port', true).key).toBe('port/night');
    expect(musicFor('combat', 'dunes').key).toBe('dunes/combat');
    expect(musicFor('silence', 'dunes').def).toBeNull();
  });
});

describe('regionOf', () => {
  it('follows the place, the layer, sailing, storms and the finale', () => {
    expect(regionOf({ place: 'camp', state: 'explore_day' })).toBe('driftwood');
    expect(regionOf({ place: 'port', state: 'town' })).toBe('port');
    expect(regionOf({ place: 'port', state: 'sail' })).toBe('sea');
    expect(regionOf({ place: 'lighthouse', state: 'combat' })).toBe('lighthouse');
    expect(regionOf({ place: 'lighthouse', state: 'explore_day', storm: 0.8 })).toBe('storm');
    expect(regionOf({ place: 'coral', layer: 'sea', state: 'underwater', storm: 0.8 })).toBe('coral');
    expect(regionOf({ place: 'falls', layer: 'deep', state: 'deep' })).toBe('falls');
    expect(regionOf({ place: 'forge', layer: 'deep', state: 'deep' })).toBe('ember');
    expect(regionOf({ place: 'dunes', layer: 'deep', state: 'boss' })).toBe('dunes');
    expect(regionOf({ place: 'throne', layer: 'deep', state: 'deep' })).toBe('throne');
    expect(regionOf({ place: 'driftwood', state: 'finale' })).toBe('throne');
  });

  it('a place left behind stops counting', () => {
    // fell into the Dry Deep with the surface place still remembered
    expect(regionOf({ place: 'driftwood', layer: 'deep', state: 'deep' })).toBe('deep');
    // swam far out from Port Barnacle: nothing around, the open sea
    expect(regionOf({ place: 'port', layer: 'surface', state: 'explore_day', pos: { x: 120, z: -40 } })).toBe('sea');
    // still near the port's edge: still the port
    expect(regionOf({ place: 'port', layer: 'surface', state: 'explore_day', pos: { x: 0, z: -214 + 50 } })).toBe('port');
    // no place heard at all, standing in Lighthouse Rock
    expect(regionOf({ state: 'explore_day', pos: { x: -125, z: -115 } })).toBe('lighthouse');
    expect(regionOf({ state: 'deep' })).toBe('deep');
  });

  it('the audio module tracks the region from bus events, with no change to the game driver', async () => {
    const bus = new EventBus();
    const a = createAudio();
    bindAudio(a, bus);
    a.music('explore_day');
    expect(a.region).toBeNull();
    bus.emit('place:enter', { id: 'port' });
    expect(a.region).toBe('port');
    a.setListener(130, 2, 60, 0);
    a.ambience({ storm: 0 });
    expect(a.region).toBe('sea');
    a.ambience({ storm: 1 });
    expect(a.region).toBe('storm');
    a.ambience({ storm: 0 });
    // dropped into the Dry Deep right under Emberpeak: the forge, before the sim even names it
    bus.emit('layer:change', { from: 'surface', to: 'deep' });
    expect(a.region).toBe('ember');
    a.setListener(-80, -100, 95, 0);
    bus.emit('place:enter', { id: 'lanternroot' });
    expect(a.region).toBe('deep');
    a.setListener(-150, -100, -20, 0);
    bus.emit('place:enter', { id: 'falls' });
    expect(a.region).toBe('falls');
    await Promise.resolve();
  });
});

describe('region beds', () => {
  it("each region brings up its own bed and only that one; diving drops the surface ones", () => {
    const seen = new Set<string>();
    for (const r of REGION_IDS) {
      const lv = regionBedLevels(r);
      const on = REGION_BEDS.filter((b) => lv[b] > 0);
      expect(on, r).toEqual([REGIONS[r].bed]);
      expect(lv[REGIONS[r].bed]).toBeLessThanOrEqual(1);
      seen.add(on[0]);
    }
    expect(seen.size).toBe(REGION_IDS.length);
    expect(regionBedLevels('driftwood', { underwater: 1 }).palms).toBeLessThan(regionBedLevels('driftwood').palms * 0.3);
    expect(regionBedLevels('coral', { underwater: 1 }).reef).toBe(regionBedLevels('coral').reef);
    expect(regionBedLevels('port', { night: 1 }).harbour).toBeLessThan(regionBedLevels('port').harbour);
    expect(Object.values(regionBedLevels(null)).every((v) => v === 0)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// crossfade headroom: a fake context that keeps every automation call
// ---------------------------------------------------------------------------

type Ev = { kind: 'set' | 'ramp'; t: number; v: number };

class FakeParam {
  evs: Ev[] = [];
  constructor(private init: number, private hold: boolean) {}
  get value() { return this.init; }
  set value(v: number) { this.init = v; }
  setValueAtTime(v: number, t: number) { this.insert({ kind: 'set', t, v }); return this; }
  linearRampToValueAtTime(v: number, t: number) { this.insert({ kind: 'ramp', t, v }); return this; }
  setTargetAtTime() { throw new Error('music bus fades must be straight lines'); }
  cancelScheduledValues(t: number) { this.evs = this.evs.filter((e) => e.t < t); return this; }
  // only offered when the fake models a browser that has it
  get cancelAndHoldAtTime() {
    if (!this.hold) return undefined;
    return (t: number) => {
      const v = this.at(t);
      this.evs = this.evs.filter((e) => e.t < t);
      this.insert({ kind: 'set', t, v });
      return this;
    };
  }
  private insert(e: Ev) {
    let i = this.evs.length;
    while (i > 0 && this.evs[i - 1].t > e.t) i--;
    this.evs.splice(i, 0, e);
  }
  /** Web Audio's value at t: the last event at or before t, or a ramp in progress toward the next */
  at(t: number): number {
    let v = this.init, vt = 0;
    for (const e of this.evs) {
      if (e.t <= t) { v = e.v; vt = e.t; continue; }
      if (e.kind === 'ramp') return v + ((e.v - v) * (t - vt)) / (e.t - vt);
      break;
    }
    return v;
  }
}

class FakeNode {
  inputs = new Set<FakeNode>();
  outs = new Set<FakeNode>();
  gain: FakeParam;
  pan: FakeParam;
  constructor(hold: boolean) {
    this.gain = new FakeParam(1, hold);
    this.pan = new FakeParam(0, hold);
  }
  connect(n: FakeNode) { this.outs.add(n); n.inputs?.add(this); return n; }
  disconnect() { for (const o of this.outs) o.inputs?.delete(this); this.outs.clear(); }
}

function fakeCtx(hold: boolean) {
  const ctx = {
    currentTime: 0,
    createGain: () => new FakeNode(hold),
    createStereoPanner: () => new FakeNode(hold),
  };
  return ctx;
}

/** drive Music through a script; return the loudest sum of bus gains seen and the levels involved */
function run(hold: boolean, steps: (m: Music, t: number) => void, dur: number, dt = 0.01) {
  const ctx = fakeCtx(hold);
  const out = new FakeNode(hold);
  const m = new Music(ctx as unknown as BaseAudioContext, {} as never, out as unknown as AudioNode, new FakeNode(hold) as unknown as AudioNode);
  let worst = 0;
  for (let t = 0; t <= dur; t += dt) {
    ctx.currentTime = t;
    steps(m, t);
    let sum = 0;
    for (const bus of out.inputs) sum += bus.gain.at(t);
    worst = Math.max(worst, sum);
  }
  return worst;
}

describe('crossfades', () => {
  it('a region change crossfades: never louder than the louder of the two', () => {
    for (const hold of [true, false]) {
      for (let i = 0; i < REGION_IDS.length; i++) {
        const a = REGION_IDS[i], b = REGION_IDS[(i + 3) % REGION_IDS.length];
        const worst = run(hold, (m, t) => {
          if (t === 0) { m.setRegion(a); m.set('explore_day'); }
          if (Math.abs(t - 5) < 1e-6) m.setRegion(b);
        }, 12, 0.25);
        const ceiling = Math.max(regionDef(a, 'day').level ?? 1, regionDef(b, 'day').level ?? 1);
        expect(worst, `${a} to ${b}`).toBeLessThanOrEqual(ceiling + 1e-9);
      }
    }
  });

  it('the sum of scheduled bus gains stays under the ceiling through any storm of changes', () => {
    const states: MusicState[] = ['explore_day', 'explore_night', 'town', 'sail', 'underwater', 'deep', 'combat', 'boss', 'finale', 'victory', 'title', 'silence'];
    for (const hold of [true, false]) {
      for (let seed = 1; seed <= 25; seed++) {
        const rnd = seeded(seed);
        let next = 0;
        const worst = run(hold, (m, t) => {
          if (t < next) return;
          if (rnd() < 0.5) m.set(states[Math.floor(rnd() * states.length)]);
          else m.setRegion(REGION_IDS[Math.floor(rnd() * REGION_IDS.length)], rnd() < 0.3);
          // changes come faster than fades finish
          next = t + 0.05 + rnd() * 2.5;
        }, 40);
        expect(worst, `seed ${seed} hold ${hold}`).toBeLessThanOrEqual(MUSIC_CEILING + 1e-9);
      }
    }
  });

  it('moving within a region keeps the music playing (no restart)', () => {
    const ctx = fakeCtx(true);
    const out = new FakeNode(true);
    const m = new Music(ctx as unknown as BaseAudioContext, {} as never, out as unknown as AudioNode, new FakeNode(true) as unknown as AudioNode);
    m.setRegion('port');
    m.set('town');
    ctx.currentTime = 5;
    m.set('explore_day');
    expect(m.busLevels().length).toBe(1);
    expect(m.key).toBe('port/day');
    m.set('combat');
    expect(m.key).toBe('port/combat');
    expect(m.busLevels().length).toBe(2);
  });
});

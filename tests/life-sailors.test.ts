// The other sailors (src/game/life/sailors.ts): where they go, what they do, and that a new
// player meets them.

import { describe, expect, it } from 'vitest';
import { clearWater, moorFor, Sailors, STOPS, type Facts } from '../src/game/life/sailors';
import { SAILORS } from '../src/game/life/people';
import { getTerrain } from '../src/world/terrain';

const T = getTerrain();
const H = (x: number, z: number) => T.upperAt(x, z);
const CAMP = { x: -70, z: 103 };

function run(s: Sailors, secs: number, facts: (t: number) => Facts, each?: (t: number) => void, dt = 0.25) {
  for (let t = 0; t < secs; t += dt) { s.step(dt, facts(t)); each?.(t); }
}

describe('the sailors', () => {
  it('are six to eight, each with a class, a level, a weapon and a boat of their own', () => {
    expect(SAILORS.length).toBeGreaterThanOrEqual(6);
    expect(SAILORS.length).toBeLessThanOrEqual(8);
    expect(new Set(SAILORS.map((s) => s.boat)).size).toBe(SAILORS.length);
    for (const s of SAILORS) { expect(s.cls).toBeTruthy(); expect(s.level).toBeGreaterThan(0); expect(s.weapon).toBeTruthy(); }
  });

  it('every stop has open water to moor in, and land to stand on', () => {
    for (const st of STOPS) {
      const m = moorFor(H, st.landing);
      expect(m, st.id).not.toBeNull();
      expect(Math.hypot(m![0] - st.landing[0], m![1] - st.landing[1]), st.id).toBeLessThanOrEqual(16);
      const spot = st.walk[st.walk.length - 1];
      // the spot is on land or on a dock (docks stand over water; their walks name a dock end first)
      if (st.walk.length > 1) expect(H(spot[0], spot[1]), st.id).toBeGreaterThan(-0.5);
    }
  });

  it('sails only over open water', () => {
    const s = new Sailors(H, 3);
    run(s, 900, (t) => ({ hx: CAMP.x, hz: CAMP.z, night: false, time: t }), () => {
      for (const p of s.list) if (p.mode === 'sail') expect(H(p.boat.x, p.boat.z), p.def.id).toBeLessThan(0.6);
    });
    // and every leg they planned was open water from node to node
    for (const p of s.list) if (p.mode === 'sail') for (let i = 0; i + 1 < p.way.length; i++) expect(clearWater(H, p.way[i], p.way[i + 1]) || i === 0 || i + 2 === p.way.length).toBe(true);
  });

  it('a new player at camp sees at least two sailors in the first five minutes', () => {
    const s = new Sailors(H);
    const seen = new Set<string>();
    run(s, 300, (t) => ({ hx: CAMP.x, hz: CAMP.z, night: false, time: t }), () => {
      for (const p of s.list) if (Math.hypot(p.x - CAMP.x, p.z - CAMP.z) < 70) seen.add(p.def.id);
    });
    expect(seen.size).toBeGreaterThanOrEqual(2);
  });

  it('a new player who leaves camp at once for the west beach still meets two', () => {
    const s = new Sailors(H, 77);
    const seen = new Set<string>();
    const hero = (t: number) => (t < 120 ? { x: CAMP.x - (t / 120) * 40, z: CAMP.z } : { x: -110, z: 100 });
    run(s, 300, (t) => { const h = hero(t); return { hx: h.x, hz: h.z, night: false, time: t }; }, (t) => {
      const h = hero(t);
      for (const p of s.list) if (Math.hypot(p.x - h.x, p.z - h.z) < 90) seen.add(p.def.id);
    });
    expect(seen.size).toBeGreaterThanOrEqual(2);
  });

  it('they move on: over an hour every sailor visits several stops and does several things', () => {
    const s = new Sailors(H, 5);
    const stops = new Map<string, Set<string>>(), doing = new Map<string, Set<string>>();
    run(s, 3600, (t) => ({ hx: 0, hz: 0, night: t > 2400, time: t }), () => {
      for (const p of s.list) {
        if (p.stop) (stops.get(p.def.id) ?? stops.set(p.def.id, new Set()).get(p.def.id)!).add(p.stop.id);
        (doing.get(p.def.id) ?? doing.set(p.def.id, new Set()).get(p.def.id)!).add(p.doing);
      }
    });
    for (const p of s.list) {
      expect(stops.get(p.def.id)!.size, p.def.id).toBeGreaterThanOrEqual(3);
      expect(doing.get(p.def.id)!.has('sail'), p.def.id).toBe(true);
    }
  });

  it('greet a hero who comes close, then not again for a while', () => {
    const s = new Sailors(H);
    const marlo = s.list.find((p) => p.def.id === 'marlo')!;
    const greets: number[] = [];
    run(s, 60, (t) => ({ hx: marlo.x + 3, hz: marlo.z, night: false, time: t }), (t) => { for (const e of s.events.splice(0)) if (e.kind === 'greet' && e.who === marlo) greets.push(t); });
    expect(greets.length).toBe(1);
    expect(marlo.wave).toBeGreaterThanOrEqual(0);
  });

  it('fight staged foes, win, and level up now and then', () => {
    const s = new Sailors(H, 9);
    let won = 0, dings = 0;
    run(s, 3600, (t) => ({ hx: 0, hz: 0, night: false, time: t }), () => { for (const e of s.events.splice(0)) { if (e.kind === 'won') won++; if (e.kind === 'ding') dings++; } });
    expect(won).toBeGreaterThan(4);
    expect(dings).toBeGreaterThanOrEqual(1);
  });

  it('a happening calls the nearest one or two, who come to it', () => {
    const s = new Sailors(H, 2);
    run(s, 10, (t) => ({ hx: CAMP.x, hz: CAMP.z, night: false, time: t }));
    const at = { x: -110, z: 97 };
    const came = s.summon(at.x, at.z, 120, 'Ghost Tide');
    expect(came.length).toBe(2);
    run(s, 110, (t) => ({ hx: CAMP.x, hz: CAMP.z, night: true, time: 10 + t }));
    for (const p of came) expect(Math.hypot(p.x - at.x, p.z - at.z), p.def.id).toBeLessThan(18);
    s.release();
    run(s, 60, (t) => ({ hx: CAMP.x, hz: CAMP.z, night: true, time: 120 + t }));
    for (const p of came) expect(p.called).toBeNull();
  });
});

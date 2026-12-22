// The folk's rounds (src/game/life/rounds.ts): each keeps a little round of work, lights the
// lanterns at dusk, goes under cover in a storm, backs away from a fight, and stays put for
// the hero.

import { describe, expect, it } from 'vitest';
import { Folk, ROAM, ROUNDS, FIGHT_R, type FolkFacts } from '../src/game/life/rounds';
import { NPCS } from '../src/sim/quests/content/npcs';

const ids = Object.keys(ROUNDS);
const calm = (o: Partial<FolkFacts> = {}): FolkFacts => ({
  hx: 1000, hz: 1000, talking: null, waiting: () => false, dusk: false, night: false, storm: () => 0, foeNear: () => null, ...o,
});
const fresh = () => new Folk(structuredClone(ROUNDS), ids);
function run(f: Folk, secs: number, facts: (t: number) => FolkFacts, each?: (t: number) => void, dt = 0.1) {
  for (let t = 0; t < secs; t += dt) { f.step(dt, facts(t)); each?.(t); }
}

describe('folk rounds', () => {
  it('every named NPC keeps a round of two to four stops, starting at their post', () => {
    for (const n of NPCS) {
      const r = ROUNDS[n.id];
      // somebody who has come for one step of a quest stands and waits for you
      if (n.visibleWhen?.step) { expect(r, n.id).toBeUndefined(); continue; }
      expect(r, n.id).toBeTruthy();
      expect(r.stops.length, n.id).toBeGreaterThanOrEqual(2);
      expect(r.stops.length, n.id).toBeLessThanOrEqual(4);
      expect(Math.hypot(r.stops[0].x - n.at[0], r.stops[0].z - n.at[1]), n.id).toBeLessThan(0.01);
      for (const s of r.stops) { expect(s.prop, n.id).toBeTruthy(); expect(Math.hypot(s.x - n.at[0], s.z - n.at[1]), n.id).toBeLessThanOrEqual(ROAM); }
    }
  });

  it('they walk their round: over ten minutes each visits every stop and strikes the pose there', () => {
    const f = fresh(), seen = new Map<string, Set<string>>();
    run(f, 600, () => calm(), () => { for (const s of f.list) if (s.speed === 0) (seen.get(s.id) ?? seen.set(s.id, new Set()).get(s.id)!).add(s.prop + ':' + s.pose); });
    for (const s of f.list) for (const st of ROUNDS[s.id].stops) expect(seen.get(s.id)!.has(st.prop + ':' + st.pose), `${s.id} at ${st.prop}`).toBe(true);
  });

  it('never stray more than ROAM metres from their post', () => {
    const f = fresh();
    run(f, 900, (t) => calm({ dusk: t > 300 && t < 500, night: t >= 500, storm: () => (t > 600 && t < 700 ? 1 : 0), foeNear: (x, z) => (t > 750 && t < 780 ? { x: x + 2, z } : null) }), () => {
      for (const s of f.list) { const p = ROUNDS[s.id].stops[0]; expect(Math.hypot(s.x - p.x, s.z - p.z), s.id).toBeLessThanOrEqual(ROAM + 0.01); }
    });
  });

  it('at dusk someone lights every lantern in town, once a night', () => {
    const f = fresh(), lit: string[] = [];
    run(f, 240, () => calm({ dusk: true }), () => { for (const e of f.events.splice(0)) lit.push(e.id); });
    for (const id of ids) {
      const n = ROUNDS[id].lamps?.length ?? 0;
      expect(lit.filter((x) => x === id).length, id).toBe(n);
    }
    // the camp, the quay, the town, the lighthouse and Stiltwick each have a lamplighter
    for (const id of ['pip', 'rook', 'barnaby', 'fitch', 'teo']) expect(lit, id).toContain(id);
  });

  it('a storm sends them under cover, and they go back after', () => {
    const f = fresh(), nana = f.get('nana')!;
    run(f, 40, () => calm({ storm: () => 1 }));
    expect(nana.why).toBe('storm');
    expect(Math.hypot(nana.x - ROUNDS.nana.shelter![0], nana.z - ROUNDS.nana.shelter![1])).toBeLessThan(0.2);
    run(f, 40, () => calm());
    expect(nana.why).toBe('round');
  });

  it('a fight nearby: a flinch, then they back away from it', () => {
    const f = fresh(), m = f.get('marisol')!;
    const foe = { x: m.x + 3, z: m.z };
    const poses: string[] = [];
    run(f, 4, () => calm({ foeNear: (x, z, r) => (Math.hypot(foe.x - x, foe.z - z) < r ? foe : null) }), () => poses.push(m.pose), 0.05);
    expect(poses[0]).toBe('hurt');
    expect(poses).toContain('run');
    expect(Math.hypot(m.x - foe.x, m.z - foe.z)).toBeGreaterThan(5);
    expect(FIGHT_R).toBeGreaterThan(5);
  });

  it('turn to face the hero and stay while talking', () => {
    const f = fresh(), n = f.get('nana')!;
    run(f, 120, () => calm({ talking: 'nana' }));
    expect(n.why).toBe('talk');
    expect(n.pose).toBe('talk');
    expect(n.speed).toBe(0);
  });

  it('someone with a quest for the hero goes back to their post and waits there', () => {
    const f = fresh(), t = f.get('tully')!;
    run(f, 200, () => calm());
    run(f, 60, () => calm({ waiting: (id) => id === 'tully' }));
    const p = ROUNDS.tully.stops[0];
    expect(Math.hypot(t.x - p.x, t.z - p.z)).toBeLessThan(0.05);
    expect(t.why).toBe('quest');
  });
});

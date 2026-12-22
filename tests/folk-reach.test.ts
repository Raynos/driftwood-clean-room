// Everyone can be talked to, wherever the weather, a fight or the hour has sent them (V3 fix-first 3; the real
// walk up to them is measured by tools/polish, part `people`). In the real solid world: they stand on ground
// they could walk to, a hero has open ground within talking range, and nobody stands on top of anybody else.
import { beforeAll, describe, expect, it } from 'vitest';
import type { Physics } from '../src/game/physics';
import { PlayerController } from '../src/game/player';
import { groundBy, wayBlocked, wayRound } from '../src/game/life/footing';
import { Folk, ROUNDS, type FolkFacts } from '../src/game/life/rounds';
import { NPCS } from '../src/sim/quests/content/npcs';
import { harness } from '../src/sim/quests/testkit';
import { Env } from '../src/world/env';
import { getTerrain } from '../src/world/terrain';
import { WalkMap } from '../src/world/walkmap';
import { GameWorld } from '../src/world/world';
import { browserSolids } from './world-solids';

const T = getTerrain();
let M: WalkMap, W: GameWorld, physics: Physics, hero: PlayerController, posts: Map<string, { x: number; y: number; z: number }>;

beforeAll(async () => {
  ({ physics } = await browserSolids(T));
  W = new GameWorld(new Env(), T); W.solids = physics;
  M = new WalkMap(T, physics.walkProbe()).bakeAll();
  const h = harness(W);
  hero = new PlayerController({ world: W, physics, bus: h.bus, progress: h.ctx.progress });
  posts = new Map(h.q.npcs.map((n) => [n.id, { x: n.pos.x, y: n.pos.y, z: n.pos.z }]));
}, 120000);

const facts = (o: Partial<FolkFacts> = {}): FolkFacts => ({ hx: 1000, hz: 1000, talking: null, waiting: () => false, dusk: false, night: false, storm: () => 0, foeNear: () => null, ...o });
const fight = (dx: number, dz: number) => (x: number, z: number, r: number) => {
  let b: { x: number; z: number } | null = null, bd = r;
  for (const p of posts.values()) { const d = Math.hypot(p.x + dx - x, p.z + dz - z); if (d < bd) { bd = d; b = { x: p.x + dx, z: p.z + dz }; } }
  return b;
};
const STATES: [string, Partial<FolkFacts>][] = [
  ['a clear day', {}], ['dusk', { dusk: true }], ['night', { night: true }],
  ['a storm', { storm: () => 1 }], ['a storm, with a quest', { storm: () => 1, waiting: () => true }],
  ...([[6, 0], [-6, 0], [0, 6], [0, -6]] as const).flatMap(([dx, dz]): [string, Partial<FolkFacts>][] => [
    [`a foe at ${dx},${dz}`, { foeNear: fight(dx, dz) }],
    [`a foe at ${dx},${dz} in a storm, with a quest`, { foeNear: fight(dx, dz), storm: () => 1, waiting: () => true }]]),
];

describe('everyone can be talked to', () => {
  it('one who lives on a built floor stands on it, over the ground', () => {
    for (const n of NPCS) if (n.raised !== undefined) {
      const y = posts.get(n.id)!.y;
      expect(y, n.id).toBeGreaterThan(n.raised - 2); expect(y, n.id).toBeLessThanOrEqual(n.raised);
      expect(y - T.upperAt(n.at[0], n.at[1]), n.id).toBeGreaterThan(2);
    }
  });

  it.each(STATES)('in %s', (_name, o) => {
    const yOf = new Map([...posts].map(([id, p]) => [id, p.y]));
    const near = (a: readonly [number, number]) => { let y = 0, bd = 1e9; for (const p of posts.values()) { const d = Math.hypot(p.x - a[0], p.z - a[1]); if (d < bd) { bd = d; y = p.y; } } return y; };
    const f = new Folk(structuredClone(ROUNDS), NPCS.map((n) => n.id), (a, b) => wayBlocked(W, a, b, near(a)));
    f.path = (a, b) => wayRound(M, a, b, near(a));
    const bad = new Set<string>();
    for (let t = 0; t < 90; t += 0.1) {
      f.step(0.1, facts(o));
      for (const s of f.list) yOf.set(s.id, groundBy(W, s.x, s.z, yOf.get(s.id)!));
      if (Math.round(t * 10) % 50) continue;
      for (const s of f.list) {
        const y = yOf.get(s.id)!, at = `${s.id} at ${s.x.toFixed(1)}, ${y.toFixed(1)}, ${s.z.toFixed(1)} (${s.why})`;
        if (Math.abs(y - posts.get(s.id)!.y) > 3) bad.add(`${at}: ${(y - posts.get(s.id)!.y).toFixed(1)} m off their own floor`);
        // somewhere to stand within talking range, on their level, where they are the nearest one
        let ok = false;
        for (let k = 0; k < 16 && !ok; k++) for (const r of [1, 1.8, 2.5]) {
          const x = s.x + Math.sin((k * Math.PI) / 8) * r, z = s.z + Math.cos((k * Math.PI) / 8) * r, q = hero.findOpenGround(x, y + 0.2, z);
          if (!q || Math.hypot(q.x - x, q.z - z) > 0.4 || Math.abs(q.y - y) > 1.5) continue;
          const d = Math.hypot(q.x - s.x, q.z - s.z);
          if (f.list.every((n) => n === s || Math.abs(yOf.get(n.id)! - y) > 2.5 || Math.hypot(q.x - n.x, q.z - n.z) > d + 0.3)) { ok = true; break; }
        }
        if (!ok) bad.add(`${at}: nowhere to talk to them from`);
      }
    }
    expect([...bad]).toEqual([]);
  });

  // their walks were straight lines between hand-made points, and went through what stood between
  it('on their rounds they go round what stands in the way', () => {
    const near = (a: readonly [number, number]) => { let y = 0, bd = 1e9; for (const p of posts.values()) { const d = Math.hypot(p.x - a[0], p.z - a[1]); if (d < bd) { bd = d; y = p.y; } } return y; };
    const through = (round: boolean) => {
      const f = new Folk(structuredClone(ROUNDS), NPCS.map((n) => n.id), (a, b) => wayBlocked(W, a, b, near(a))), yOf = new Map([...posts].map(([id, p]) => [id, p.y])), hit = new Map<string, number>();
      if (round) f.path = (a, b) => wayRound(M, a, b, near(a));
      let steps = 0;
      // three days: out and back, a storm, the lamps
      for (let t = 0; t < 600; t += 0.1) {
        const k = t % 200;
        f.step(0.1, facts({ dusk: k > 150 && k < 175, night: k >= 175, storm: () => (k > 80 && k < 120 ? 1 : 0) }));
        for (const s of f.list) if (s.speed > 0) {
          const y = groundBy(W, s.x, s.z, yOf.get(s.id)!); yOf.set(s.id, y); steps++;
          if (physics.overlapSphere(s.x, y + 1.05, s.z, 0.18)) hit.set(s.id, (hit.get(s.id) ?? 0) + 1);
        }
      }
      return { steps, hits: [...hit.values()].reduce((n, v) => n + v, 0), who: [...hit].map(([k, v]) => `${k} ${v}`) };
    };
    const was = through(false), now = through(true);
    expect(now.steps).toBeGreaterThan(1000);
    // (what is left is one who squeezes out from a post hard by a stall)
    expect(now.hits, now.who.join()).toBeLessThan(was.hits / 4);
  });
});

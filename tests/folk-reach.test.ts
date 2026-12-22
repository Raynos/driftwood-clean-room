// Everyone can be talked to, wherever the weather, a fight or the hour has sent them (V3 fix-first 3; the real
// walk up to them is measured by tools/polish, part `people`). In the real solid world: they stand on ground
// they could walk to, a hero has open ground within talking range, and nobody stands on top of anybody else.
import { beforeAll, describe, expect, it } from 'vitest';
import type { Physics } from '../src/game/physics';
import { PlayerController } from '../src/game/player';
import { groundBy, wayBlocked } from '../src/game/life/footing';
import { Folk, ROUNDS, type FolkFacts } from '../src/game/life/rounds';
import { NPCS } from '../src/sim/quests/content/npcs';
import { harness } from '../src/sim/quests/testkit';
import { Env } from '../src/world/env';
import { getTerrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';
import { browserSolids } from './world-solids';

const T = getTerrain();
let W: GameWorld, physics: Physics, hero: PlayerController, posts: Map<string, { x: number; y: number; z: number }>;

beforeAll(async () => {
  ({ physics } = await browserSolids(T));
  W = new GameWorld(new Env(), T); W.solids = physics;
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
  it.each(STATES)('in %s', (_name, o) => {
    const yOf = new Map([...posts].map(([id, p]) => [id, p.y]));
    const near = (a: readonly [number, number]) => { let y = 0, bd = 1e9; for (const p of posts.values()) { const d = Math.hypot(p.x - a[0], p.z - a[1]); if (d < bd) { bd = d; y = p.y; } } return y; };
    const f = new Folk(structuredClone(ROUNDS), NPCS.map((n) => n.id), (a, b) => wayBlocked(W, a, b, near(a)));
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
});

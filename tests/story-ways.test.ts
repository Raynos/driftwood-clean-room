// The second half of the story on foot: from every place it sets the hero down on the Deep's floor there is a walk to
// the next thing it asks for. (The Throne's bowl was a pit: walls of 3.5 m all round and a jump of 2.8. The first sight
// of the Deep, the wall of water and Lumen beside it are all inside; nobody could walk out to Lanternroot again.)
import { beforeAll, describe, expect, it } from 'vitest';
import { buildSnagWorld, walkLine, type SnagWorld } from '../tools/bots/snagwalk';
import { THRONE, THRONE_RAMPS } from '../src/world/layout';
import { Vector3 } from 'three';
import { buildSites } from '../src/render/sites';
import { THRONE_WALL } from '../src/game/throneWall';
import { buildWays } from '../src/world/ways';
import { WalkMap, type P3 } from '../src/world/walkmap';
import { FIRST_SIGHT } from '../src/sim/quests/content/world';
import { NPCS } from '../src/sim/quests/content/npcs';
import { INTERACTABLES } from '../src/sim/quests/content/interactables';

let w: SnagWorld, M: WalkMap;
beforeAll(async () => { w = await buildSnagWorld(); M = new WalkMap(w.T, w.physics.walkProbe()).bakeAll(); }, 120000);
const deep = (x: number, z: number): P3 => ({ x, y: w.T.lowerAt(x, z), z });
const who = (id: string): P3 => { const a = (NPCS.find((n) => n.id === id) ?? INTERACTABLES.find((n) => n.id === id))!.at as unknown as readonly [number, number]; return deep(a[0], a[1]); };
/** beside it, where the hero stands to use it */
const by = (id: string): P3 => { const p = who(id); for (const [x, z] of [[0, 0], [0, 4], [4, 0], [-4, 0], [0, -4]]) { const q = deep(p.x + x, p.z + z); if (M.stand(q, 0.3) !== null && (M.pieceOf(q)?.area ?? 0) > 1000) return q; } return p; };

describe('the story on the floor of the Deep', () => {
  it('from every first sight of it there is a walk to Lumen', () => {
    expect(FIRST_SIGHT.filter(([x, z]) => !M.path(deep(x, z), who('lumen'), 900)).map(String)).toEqual([]);
  });

  it('lantern to lantern, to the wall of water, and away from it again (a hop up a ledge is a way too)', () => {
    const WAYS = [['lumen', 'beacon_falls'], ['beacon_falls', 'beacon_kelp'], ['beacon_kelp', 'beacon_falls'], ['lumen', 'beacon_dunes'], ['beacon_dunes', 'lumen_wall'], ['lumen_wall', 'lumen'], ['lumen_wall', 'brakka'], ['brakka', 'lumen']];
    expect(WAYS.filter(([a, b]) => !M.path(by(a), by(b), 3000, true)).map((q) => q.join(' > '))).toEqual([]);
  });

  it('while the wall of water stands no way is shown through it, and once it opens there is one', () => {
    const W = buildWays(w.T, buildSites(w.T).flatMap((s) => s.flights), M), o = { boat: true, flag: () => true };
    const v = (p: P3) => new Vector3(p.x, p.y, p.z), r = (p: P3) => Math.hypot(p.x - THRONE.x, p.z - THRONE.z);
    const [r0, r1] = THRONE_WALL.shut, nearest = (l: readonly P3[]) => { let m = Infinity; for (let i = 1; i < l.length; i++) for (let t = 0; t <= 1; t += 0.05) m = Math.min(m, r({ x: l[i - 1].x + (l[i].x - l[i - 1].x) * t, y: 0, z: l[i - 1].z + (l[i].z - l[i - 1].z) * t })); return m; };
    try {
      M.gate(true, THRONE.x, THRONE.z, r0, r1);
      for (const from of [deep(20, 24), deep(8, 9), deep(18, -4), deep(14, 45), by('lumen_wall')]) {
        const legs = W.route(v(from), v(who('lumen')), o)!;
        expect(legs.length, String([from.x, from.z])).toBeGreaterThan(0);
        expect(nearest(legs.flatMap((l) => l.path)), `from ${from.x},${from.z} by ${legs.map((l) => l.way.id)}`).toBeGreaterThan(Math.min(r1, r(from)) - 0.8);
      }
      expect(M.path(deep(0, 30), deep(0, 0), 200)).toBeNull();
    } finally { M.gate(false, THRONE.x, THRONE.z, r0, r1); }
    expect(M.path(deep(0, 30), deep(0, 0), 200)).not.toBeNull();
    expect(W.route(v(deep(0, 30)), v(deep(0, 0)), o)).not.toBeNull();
  });

  it('the ramps into the bowl are walked down and up, stick only', () => {
    for (const a of THRONE_RAMPS) {
      const P = (r: number): [number, number] => [THRONE.x + Math.sin(a) * r, THRONE.z + Math.cos(a) * r], line = [38, 46, 54, 62, 70].map(P);
      for (const way of [line, [...line].reverse()]) { const got = walkLine(w, 'deep', way, { skip: 0, startY: w.T.lowerAt(...way[0]) + 0.5, arrive: 1, lead: 1 }); expect(got.arrived, `bearing ${a.toFixed(2)}: ${JSON.stringify(got.snags)}`).toBe(true); }
    }
  }, 60000);
});

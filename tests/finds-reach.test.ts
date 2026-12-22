// Every find and every thing a quest sends a player to stands where a hero gets to it, in the world as it is
// built (roofs, rails, decks and all): authored spots snap to the topmost floor there, and two of Juno's three
// views once stood on a railing and on the lighthouse roof.
import { beforeAll, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { harness } from '../src/sim/quests/testkit';
import { getTerrain } from '../src/world/terrain';
import { WalkMap } from '../src/world/walkmap';
import { buildWays, type Ways } from '../src/world/ways';
import { GameWorld } from '../src/world/world';
import { browserSolids } from './world-solids';

const T = getTerrain();
let W: Ways, M: WalkMap, world: GameWorld;
beforeAll(async () => {
  const { physics, sites } = await browserSolids(T);
  world = new GameWorld(); world.solids = physics;
  M = new WalkMap(T, physics.walkProbe()).bakeAll();
  W = buildWays(T, sites.flatMap((s) => s.flights), M);
}, 120000);

/** a ray's direction and length, a little short of its end */
const toward = (x: number, y: number, z: number, a: number, b: number, c: number): [number, number, number, number] => {
  const d = Math.hypot(a - x, b - y, c - z) || 1; return [(a - x) / d, (b - y) / d, (c - z) / d, d - 0.5];
};

it('every find can be stood beside, and there is a way there', () => {
  const h = harness(world), bad: string[] = [];
  for (const it of h.q.interactables) {
    const { x, y, z } = it.pos, wet = world.sea.inWater(x, y + 0.6, z);
    if (wet) continue; // swum to
    const layer = y < -90 ? 'deep' : 'surface', bare = layer === 'deep' ? T.lowerAt(x, z) : T.upperAt(x, z);
    // where feet get to from: the spots the ways lead to, and the shores a swimmer climbs out on
    const from = new Set(W.spots.filter((s) => !s.water && s.layer === layer).map((s) => M.pieceOf(s.pos).id));
    if (layer === 'surface') for (let r = 2; r <= 70; r += 2) for (let k = 0; k < 32; k++) {
      const px = x + Math.sin(k * 0.19635) * r, pz = z + Math.cos(k * 0.19635) * r, u = T.upperAt(px, pz);
      if (u > -1.5 && u < 0.9) { const id = M.pieceOf({ x: px, y: u, z: pz }, 0.8).id; if (id >= 0) from.add(id); }
    }
    // the floors within reach of it, as the prompt measures reach (systems.ts)
    const R = it.radius - 0.1, on = new Map<number, number>();
    for (let r = 0; r <= R; r += 0.4) for (let k = 0; k < 16; k++) for (let dy = -2.1; dy <= 2.2; dy += 0.7) {
      const px = x + Math.sin(k * 0.3927) * r, pz = z + Math.cos(k * 0.3927) * r, q = { x: px, y: y + dy, z: pz }, s = M.stand(q, 0.3);
      if (s !== null && Math.abs(s - y) <= 2.4) { const id = M.pieceOf({ x: px, y: s, z: pz }, 0.3); if (id.id >= 0) on.set(id.id, id.area); }
    }
    // or it is hauled up to: the harpoon bites any wall within 46 m of ground feet do get to, in plain sight
    const hauled = () => { for (let r = 6; r <= 40; r += 4) for (let k = 0; k < 24; k++) for (const h of [0, 8, 16, 24, 32]) {
      const q = { x: x + Math.sin(k * 0.2618) * r, y: y - h, z: z + Math.cos(k * 0.2618) * r }, s = Math.hypot(r, h) < 44 ? M.stand(q, 0.6) ?? (layer === 'surface' && T.upperAt(q.x, q.z) < -1.5 && h === Math.max(0, Math.round(y / 8) * 8) ? 0 : null) : null;
      if (s !== null && world.solids!.raycast(q.x, s + 1.5, q.z, ...toward(q.x, s + 1.5, q.z, x, y + 0.7, z)) === null) return true;
    } return false; };
    if (on.size && hauled()) continue;
    if (![...on.keys()].some((id) => [...from].some((f) => M.reaches(f, id)))) bad.push(`${it.id} (${it.kind}) ${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)}: ${on.size ? 'nothing leads there' : 'nowhere to stand'} (${[...on.values()].map(Math.round).join('/')} m2, bare ground ${bare.toFixed(1)})`);
  }
  // (the spire takes two hauls: the shelf over the peak path first, at 48 m, then its brow)
  expect(bad.filter((b) => !b.startsWith('vista_mossback '))).toEqual([]);
}, 120000);

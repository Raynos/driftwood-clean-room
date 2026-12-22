// The meadow ambush is quest 1's event: it springs on every way home from the crabs (halfway review #15).
import { beforeAll, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import type { Game } from '../src/game/game';
import { MeadowAmbush } from '../src/game/combat/ambush';
import { WayTracker, buildWays, type Ways } from '../src/world/ways';
import { WalkMap } from '../src/world/walkmap';
import { safeZoneAt } from '../src/sim/combat/safe';
import { getTerrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';
import { Env } from '../src/world/env';
import { browserSolids } from './world-solids';

const T = getTerrain(), NANA = new Vector3(-71, 2.4, 101);
let w: GameWorld, W: Ways;
beforeAll(async () => {
  const { physics, sites } = await browserSolids(T); physics.update(1 / 60);
  w = new GameWorld(new Env(), T); w.solids = physics;
  W = buildWays(T, sites.flatMap((s) => s.flights), new WalkMap(T, physics.walkProbe()).bakeAll());
}, 120_000);

/** walk home from (x, z), by the tracker's arrow or straight; where the ambush sprang, or null */
function home(x: number, z: number, arrow: boolean): Vector3 | null {
  const pos = new Vector3(x, w.groundAt(x, z, 60), z), tr = new WayTracker(W);
  let sprung: Vector3 | null = null;
  const g = {
    world: w, player: { pos, mode: 'ground', alive: true }, progress: { sheet: { level: 2 } }, combat: { inCombat: false, get: () => undefined, spawn: () => ({ id: 1 }), clearTag() {} },
    quests: { flag: () => false, setFlag: () => { sprung = pos.clone(); }, quests: () => [{ id: 'mq01_ashore', state: 'ready' }] },
    bus: { emit() {} }, cam: { shake() {} }, vfx: { p() {}, dust() {}, burst() {} },
  } as unknown as Game;
  const a = new MeadowAmbush(g);
  if (arrow) for (let i = 0; i < 300 && !tr.legs; i++) tr.update(pos, NANA, { boat: false }, 0.1, 'Nana Koa');
  for (let t = 0; t < 40 && !sprung && pos.distanceTo(NANA) > 3; t += 0.05) {
    if (arrow) tr.update(pos, NANA, { boat: false }, 0.05, 'Nana Koa');
    const to = arrow ? tr.aim : NANA, dx = to.x - pos.x, dz = to.z - pos.z, d = Math.hypot(dx, dz) || 1;
    pos.x += (dx / d) * 0.35; pos.z += (dz / d) * 0.35; pos.y = w.groundAt(pos.x, pos.z, pos.y + 1);
    a.update(0.05);
  }
  return sprung;
}

describe('quest 1 has its event', () => {
  for (const arrow of [true, false]) it(`on the way home from anywhere on the crab meadow, ${arrow ? "by the tracker's arrow" : 'straight down the bank'}`, () => {
    const missed: string[] = [];
    for (let k = 0; k < 16; k++) for (const r of [2, 7, 12]) {
      const x = -80 + Math.sin(k * 0.393) * r, z = 83 + Math.cos(k * 0.393) * r, y = w.groundAt(x, z, 60);
      if (y < 8) continue; // (off the meadow)
      const at = home(x, z, arrow);
      if (!at) missed.push(`${x.toFixed(0)},${z.toFixed(0)}`); else expect(safeZoneAt(at.x, at.y, at.z)).toBeNull();
    }
    expect(missed.join(' ')).toBe('');
  });
});

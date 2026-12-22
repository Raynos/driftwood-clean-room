// The Sandpiper is never stuck (LANES.md, fix-first 9): round every island at low tide she is driven aground the
// way a player does it, stick to the beach, then the stick is pushed to each of five headings off seaward,
// through the game's own steering. Where the way she is pointed is clear water, she must be making way within 2 s
// and 8 m off within 8. (Pushed on at a beach she is beached, and stays: that is not counted.)
//   BOATCOAST=1 npx vitest run tests/game-boat-coast.test.ts    every bearing, each run printed that is over
import { expect, it } from 'vitest';
import { Boat } from '../src/game/boat';
import { Systems } from '../src/game/systems';
import { EventBus } from '../src/sim/bus';
import { Env } from '../src/world/env';
import { ISLE_LIST } from '../src/world/layout';
import { getTerrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';
import { browserSolids } from './world-solids';

const full = !!(import.meta as unknown as { env: Record<string, string> }).env.BOATCOAST || !!(globalThis as unknown as { process: { env: Record<string, string> } }).process.env.BOATCOAST;
const DT = 1 / 60, CLEAR = 20, OFF = 8;

it('off every coast at low tide, she is under way within 2 s of being asked', async () => {
  const T = getTerrain(), { physics } = await browserSolids(T);
  const env = new Env(); env.tidePhase = 0.5;
  const world = new GameWorld(env, T); world.solids = physics; env.step(0);
  const boat = new Boat({ world, physics, bus: new EventBus() });
  const helm = { boatInput: { throttle: 0, steer: 0, boost: false, pivot: false }, boat, stuckT: 0, pivoting: false };
  const steer = (Systems.prototype as unknown as { steerToward(x: number, z: number, b: boolean): void }).steerToward;
  const tick = (a: number) => { env.tidePhase = 0.5; env.step(DT); physics.update(DT); steer.call(helm, Math.sin(a), Math.cos(a), false); boat.step(DT, helm.boatInput); };
  // clear water for the whole hull all the way along a heading
  const clear = (x: number, z: number, a: number) => {
    const s = Math.sin(a), c = Math.cos(a);
    for (let d = 3; d <= CLEAR; d += 1) for (const w of [-1.4, 0, 1.4]) {
      const px = x + s * d - c * w, pz = z + c * d + s * w;
      if (boat.depthAt(px, pz) < 1 || physics.overlapSphere(px, boat.pos.y + 0.75, pz, 0.8)) return false;
    }
    return true;
  };
  let runs = 0, worst = 0, slowest = 0;
  const bad: string[] = [];
  for (const isle of ISLE_LIST) for (let k = 0; k < 32; k += full ? 1 : 4) {
    const a = (k / 32) * Math.PI * 2;
    let r0 = -1;
    for (let r = isle.r * 1.7 + 20; r > 4; r -= 1) if (boat.depthAt(isle.x + Math.sin(a) * r, isle.z + Math.cos(a) * r) < 0.5) { r0 = r + 14; break; }
    const x = isle.x + Math.sin(a) * r0, z = isle.z + Math.cos(a) * r0;
    if (r0 < 0 || boat.depthAt(x, z) < 1.5) continue;
    for (const off of [0, 0.8, -0.8, 1.5, -1.5]) for (const run of full ? [4, 8] : [5]) {
      boat.place(x, z, a + Math.PI); helm.stuckT = 0; helm.pivoting = false;
      for (let i = 0; i < run / DT; i++) tick(a + Math.PI);
      const sx = boat.pos.x, sz = boat.pos.z;
      if (!clear(sx, sz, a + off)) continue;
      runs++;
      // the longest she goes without a metre of way, until she is off
      let still = 0, most = 0, t = 0, px = sx, pz = sz;
      for (; t < 8 && Math.hypot(boat.pos.x - sx, boat.pos.z - sz) < OFF; t += DT) {
        tick(a + off);
        if (Math.hypot(boat.pos.x - px, boat.pos.z - pz) > 1) { still = 0; px = boat.pos.x; pz = boat.pos.z; } else still += DT;
        most = Math.max(most, still);
      }
      worst = Math.max(worst, most); slowest = Math.max(slowest, t);
      if (most > 2 || t >= 8) bad.push(`${isle.id} ${sx.toFixed(0)},${sz.toFixed(0)} off ${off}: still ${most.toFixed(1)} s, off in ${t.toFixed(1)} s`);
    }
  }
  if (full) console.log(`BOAT| ${runs} runs, ${bad.length} bad, longest still ${worst.toFixed(2)} s, slowest off ${slowest.toFixed(2)} s\n` + bad.slice(0, 30).map((b) => 'BOAT| ' + b).join('\n'));
  expect(runs).toBeGreaterThan(full ? 400 : 50);
  expect(bad).toEqual([]);
}, 900000);

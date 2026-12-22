// A bad state never lasts: whatever is thrown together (a death in a lift, a scene on the boat, Unstuck in the
// Maelstrom, a talk on a zipline), the hero is alive, free and moving again soon after it stops.
import { beforeAll, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import type { Physics } from '../src/game/physics';
import { emptyIntent, PlayerController } from '../src/game/player';
import { SetPieces } from '../src/game/setpieces';
import { Director, type Stage } from '../src/game/shots/director';
import type { SceneDef } from '../src/game/shots/data';
import { Systems, type SaveStorage } from '../src/game/systems';
import { Traversal } from '../src/game/traversal';
import { ThroneWall } from '../src/game/throneWall';
import { WreckTide } from '../src/game/wreckTide';
import type { SimContext } from '../src/sim/api';
import { EventBus } from '../src/sim/bus';
import { createCombat, type Combat } from '../src/sim/combat';
import { createProgress } from '../src/sim/progress';
import { createQuests } from '../src/sim/quests';
import { Env } from '../src/world/env';
import { CEIL, MAELSTROM, PLACES } from '../src/world/layout';
import { getTerrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';
import { browserSolids } from './world-solids';

// (`CONTROL=200` runs more nights of it)
const env0 = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const RUNS = Number(env0.CONTROL ?? 24), FROM = Number(env0.FROM ?? 1);
const DT = 1 / 60, T = getTerrain();
let physics: Physics;
beforeAll(async () => { ({ physics } = await browserSolids(T)); }, 240_000);

const SCENE: SceneDef = { id: 'odd', length: 5, always: true, shots: [{ t: 0, name: 'a', frame: ['hero', 'hero+1.8'], az: 0, el: 10, fov: 50 }] };

function rig(seed: number) {
  const env = new Env(), world = new GameWorld(env, T), bus = new EventBus();
  world.solids = physics; env.dayPhase = 0.3;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const ctx = { bus, world, rand } as unknown as SimContext;
  const progress = createProgress(ctx); ctx.progress = progress;
  const p = new PlayerController({ world, physics, bus, progress }); ctx.player = p; p.emitSfx = false;
  const quests = createQuests(ctx); ctx.quests = quests;
  const combat = createCombat(ctx) as Combat; ctx.combat = combat;
  combat.naturalSpawns = false;
  const mem = new Map<string, string>(), storage: SaveStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => { mem.set(k, v); }, removeItem: (k) => { mem.delete(k); } };
  const deps = { world, physics, bus, player: p, progress, combat, quests, storage, stamp: 'here' };
  const sys = new Systems(deps), sp = new SetPieces({ ...deps, systems: sys }), tr = new Traversal({ ...deps, systems: sys });
  const wall = new ThroneWall(physics, p), tide = new WreckTide({ env, bus, combat, quests, player: p });
  const stage: Stage = { clear: () => true, solid: () => false, hero: (on) => { p.held = on; }, world: (on) => { env.held = on; }, seen: () => false, see: () => {}, dead: () => sys.dead || !p.alive };
  const director = new Director(stage), I = emptyIntent();
  for (const k of ['boat', 'mantaWhistle', 'divingBell', 'maelstromChart', 'pressureLamp'] as const) progress.give(k);
  const run = (s: number, each?: () => void) => {
    for (let i = 0; i < s * 60; i++) {
      each?.();
      tide.step(); env.step(DT); physics.update(DT);
      if (p.mode === 'sail') sys.steerToward(I.moveX, I.moveZ, false);
      sys.preStep(DT); sp.preStep(DT); tr.preStep(DT, I); wall.step(true);
      p.step(DT, I); progress.step(DT); combat.step(DT); quests.step(DT); sys.step(DT); sp.step(DT); tr.step(DT);
      director.step(DT, 1.7);
    }
  };
  const c = { p, sys, sp, tr, quests, env, world, director, rand, I, run, bus, combat };
  const pick = <A,>(l: readonly A[]): A => l[Math.floor(rand() * l.length)];
  const put = (x: number, z: number, deep = false) => { const g = physics.groundAt(x, z, deep ? CEIL - 3 : 300); p.teleport(x, Math.max(g ?? 0, deep ? -300 : env.tide - 1.2) + 0.05, z); };
  const acts: Record<string, () => void> = {
    walk: () => { const a = rand() * 6.28; I.moveX = Math.sin(a); I.moveZ = Math.cos(a); },
    jump: () => { I.jumpPressed = true; },
    die: () => { p.takeDamage(1e6, 'physical' as never); },
    respawn: () => { sys.respawn(); },
    unstuck: () => { sys.unstuck(); },
    use: () => { if (!sp.interact() && !tr.interact()) sys.interact(); },
    board: () => { if (sys.boat) { p.teleport(sys.boat.pos.x, sys.boat.pos.y + 0.6, sys.boat.pos.z); sys.interact(); } },
    whistle: () => { tr.whistle(); },
    bell: () => { tr.dive(); },
    lift: () => { const l = pick(tr.lifts); tr.startLift(l.id, rand() < 0.5 ? 1 : -1); },
    zip: () => { const z = pick(tr.zips); if (p.mounted) return; p.teleport(z.start.x, z.start.y + 0.1, z.start.z); tr.startZipline(z.id); },
    whirl: () => { const b = sys.boat; if (b) { b.place(MAELSTROM.x - 34, MAELSTROM.z, 0); p.mount(b); } },
    scene: () => { director.play(SCENE, { origin: { x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: 0 }, points: { hero: (_t: number, o: Vector3) => o.copy(p.pos) }, do: () => {} }); },
    skip: () => { for (let i = 0; i < 90; i++) director.hold(true, DT); },
    talk: () => { const n = pick(quests.npcs.filter((q) => q.visible)); if (n) { p.teleport(n.pos.x + 1, n.pos.y + 0.1, n.pos.z); quests.talk(n.id); } },
    place: () => { const q = pick(PLACES); put(q.x + (rand() - 0.5) * 20, q.z + (rand() - 0.5) * 20, q.layer === 'deep'); },
    save: () => { sys.save(); },
    load: () => { sys.load(); },
    tide: () => { env.tidePhase = rand(); },
  };
  return { ...c, acts, done: () => { sp.dispose(); tr.dispose(); p.teleport(60, -200, 60); wall.step(false); } };
}

describe('control always comes back', () => {
  for (let n = FROM; n < FROM + RUNS; n++) it(`night ${n}`, () => {
    const g = rig(n * 7919), names = Object.keys(g.acts), did: string[] = [];
    try {
      for (let round = 0; round < 6; round++) {
        did.length = 0;
        for (let k = 0; k < 7; k++) {
          const a = names[Math.floor(g.rand() * names.length)];
          did.push(a); g.acts[a]();
          g.run(g.rand() * 2.5, () => { g.I.jumpPressed = false; });
        }
        // hands off, but for the page of a talk: the longest ride is the Maelstrom's, 14 s
        Object.assign(g.I, emptyIntent());
        g.run(30);
        // (a boat left drifting may only now have come to the whirlpool: the ride down is let finish)
        for (let k = 0; k < 20 && g.sp.maelstrom.phase !== 'idle'; k++) g.run(1);
        const say = `${did.join(' ')} -> ${g.p.mode} at ${g.p.pos.toArray().map((v) => v.toFixed(1))}`;
        expect(g.p.alive, say).toBe(true);
        expect(['ground', 'air', 'swim', 'sail', 'ride'], say).toContain(g.p.mode);
        expect(g.p.held || g.env.held || g.director.holds, say).toBe(false);
        g.quests.endTalk();
        expect(g.quests.dialog, say).toBeNull();
        const b = g.sys.boat;
        if (b && b.held) expect(g.sp.maelstrom.docked || g.tr.bell.phase === 'parked', `the boat is held: ${say}`).toBe(true);
        // and the body answers the stick, one way or another
        let far = 0;
        for (let k = 0; k < 6 && far < 1.5; k++) {
          const at = g.p.pos.clone();
          g.I.moveX = Math.sin(k * 1.05); g.I.moveZ = Math.cos(k * 1.05);
          g.run(2.5); far = Math.max(far, at.distanceTo(g.p.pos));
        }
        Object.assign(g.I, emptyIntent());
        expect(far, `held fast: ${say}`).toBeGreaterThan(1.5);
      }
    } finally { g.done(); }
  }, 240_000);
});

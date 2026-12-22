// Saves never strand the hero (docs/SAVES.md). Jake, iPhone Safari, 2026-12-08: after V1 -> V2 his old
// save stood the hero where V2 had grown rock, and the stick walked him nowhere. These hold the fix:
// the world stamp, the load-time check of the saved spot, the nuke of the saves from before it, the
// runtime UNSTICK cases (buried, boxed) and the menu's Unstuck.
import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { initPhysics, Physics } from '../src/game/physics';
import { emptyIntent, PlayerController, UNSTICK, type PlayerIntent } from '../src/game/player';
import { LEGACY_KEYS, notWorld, SAVE_KEY, SAVE_VERSION, Systems, type SaveStorage } from '../src/game/systems';
import { findSafeFloor } from '../src/game/safe-floor';
import { worldStamp } from '../src/game/world-stamp';
import { EventBus } from '../src/sim/bus';
import type { CombatApi, SimContext } from '../src/sim/api';
import { createProgress } from '../src/sim/progress';
import { createQuests } from '../src/sim/quests';
import { SAFE_SPOTS } from '../src/sim/quests/content/world';
import { Env } from '../src/world/env';
import { getTerrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';
import { Scatter } from '../src/render/scatter';
import { LIFTS } from '../src/game/traversal';
import { browserSolids } from './world-solids';

const DT = 1 / 60;
const T = getTerrain();
/** every static solid, placed the way Game.create places them (tests/world-solids.ts: the kit's colliders too) */
async function buildSolids(): Promise<Physics> { return (await browserSolids(T)).physics; }
let physics: Physics;
let STAMP: string;

beforeAll(async () => {
  await initPhysics();
  physics = await buildSolids();
  STAMP = worldStamp(physics.world, { skip: notWorld });
}, 120000);

class MemStorage implements SaveStorage {
  map = new Map<string, string>();
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}

function rig(storage = new MemStorage(), phys = physics) {
  const env = new Env();
  env.tidePhase = 0; env.dayPhase = 0.3;
  const world = new GameWorld(env, T);
  world.solids = phys;
  const bus = new EventBus();
  const combat = { inCombat: false, setPeace() {} };
  const ctx = { bus, world, combat, rand: Math.random } as unknown as SimContext;
  const progress = createProgress(ctx); ctx.progress = progress;
  const p = new PlayerController({ world, physics: phys, bus, progress }); ctx.player = p;
  const quests = createQuests(ctx); ctx.quests = quests;
  const sys = new Systems({ world, physics: phys, bus, player: p, progress, combat: combat as unknown as CombatApi, quests, storage, stamp: phys === physics ? STAMP : undefined });
  const resets: number[] = [];
  p.onEvent.push((e) => { if (e.type === 'fallReset') resets.push(e.strength); });
  const run = (seconds: number, intent: Partial<PlayerIntent> = {}, until?: () => boolean): number => {
    const I = { ...emptyIntent(), ...intent };
    const n = Math.round(seconds / DT);
    for (let i = 0; i < n; i++) {
      env.step(DT); phys.update(DT); sys.preStep(DT); p.step(DT, I); progress.step(DT); quests.step(DT); sys.step(DT);
      if (until?.()) return (i + 1) * DT;
    }
    return seconds;
  };
  return { sys, p, progress, quests, storage, env, run, resets };
}

/** a body inside a scatter rock on dry land: both of its probes in the rock */
function buriedSpot(): { x: number; y: number; z: number } {
  for (const c of new Scatter(T).colliders) {
    if (c.r < 1.1 || c.h < 2.2 || c.y < 2) continue;
    const g = T.groundAt(c.x, c.z, c.y + 1);
    if (Math.abs(g - c.y) > 0.6) continue;
    const r = 0.35;
    if (physics.overlapSphere(c.x, g + 0.53, c.z, r) && physics.overlapSphere(c.x, g + 1.4, c.z, r)) return { x: c.x, y: g + 0.05, z: c.z };
  }
  throw new Error('no buried spot found');
}

const buried = (p: PlayerController) => physics.overlapSphere(p.pos.x, p.pos.y + 0.53, p.pos.z, 0.35) && physics.overlapSphere(p.pos.x, p.pos.y + 1.4, p.pos.z, 0.35);

function blob(over: Record<string, unknown> = {}): string {
  const r = rig();
  r.progress.give('pearl', 7);
  r.progress.addDollars(250);
  return JSON.stringify({
    v: SAVE_VERSION, world: STAMP, savedAt: 1,
    progress: r.progress.serialize(), quests: r.quests.serialize(),
    player: { x: -90, y: 0, z: 110, yaw: 1 }, env: { time: 10, dayPhase: 0.5, tidePhase: 0 }, boat: null, milestones: { tideLow: false },
    ...over,
  });
}

describe('the world stamp', () => {
  it('is the same for the same world, built twice, and changes when a static solid is added or moved', async () => {
    expect(STAMP).toMatch(/^[0-9a-f]{16}$/);
    const again = await buildSolids();
    expect(worldStamp(again.world, { skip: notWorld })).toBe(STAMP);
    const h = again.addBox(10, 5, 10, 1, 1, 1);
    const moved = worldStamp(again.world, { skip: notWorld });
    expect(moved).not.toBe(STAMP);
    again.remove(h);
    again.addBox(10.5, 5, 10, 1, 1, 1);
    expect(worldStamp(again.world, { skip: notWorld })).not.toBe(STAMP);
    expect(worldStamp(again.world, { skip: notWorld })).not.toBe(moved);
  });

  it('ignores what moves (a platform, the hero) and sensors', async () => {
    const again = await buildSolids();
    again.addPlatform({ boxes: [{ hx: 2, hy: 0.2, hz: 2 }], hulls: [] } as never);
    new PlayerController({ world: new GameWorld(new Env(), T), physics: again, bus: new EventBus(), progress: createProgress({ bus: new EventBus() } as unknown as SimContext) });
    again.world.createCollider(RAPIER.ColliderDesc.ball(3).setSensor(true).setTranslation(0, 10, 0));
    expect(worldStamp(again.world, { skip: notWorld })).toBe(STAMP);
    // a solid left on default collision groups (a member of every group, G_CHAR too) is still the world
    again.world.createCollider(RAPIER.ColliderDesc.cuboid(1, 1, 1).setTranslation(30, 5, 30));
    expect(worldStamp(again.world, { skip: notWorld })).not.toBe(STAMP);
  });
});

describe('every designed spot is open ground in this world, at the exact height the hero is put there', () => {
  // a remaster that drops a rock on a camp, or raises the land over a spot, fails here before any player meets it.
  // The hero is put at the spot's own y (no settling), as respawnPoint() and the lifts put it.
  const spots: [string, { x: number; y: number; z: number }][] = [
    ...(['camp', 'stiltwick', 'port', 'lanternroot'] as const).map((id) => [`respawn ${id}`, SAFE_SPOTS[id]!] as [string, { x: number; y: number; z: number }]),
    ...LIFTS.flatMap((l) => [[`lift ${l.id} bottom`, l.path[0]], [`lift ${l.id} top`, l.path[l.path.length - 1]]] as [string, { x: number; y: number; z: number }][]),
  ];
  for (const [id, s] of spots) {
    it(id, () => {
      const r = rig();
      expect(r.p.embeddedAt(s.x, s.y, s.z), `${id}: the body at its y is in no solid`).toBe(false);
      const g = physics.groundAt(s.x, s.z, s.y + 0.3);
      expect(g, `${id}: ground under the spot`).not.toBeNull();
      expect(s.y - g!, `${id}: the feet no more than 5 cm under the ground, and no more than 1.5 m over it`).toBeGreaterThan(-0.05);
      expect(s.y - g!).toBeLessThan(1.5);
      // and the hero set down there exactly stands, never needs freeing, and walks off
      r.p.placeUnchecked(s.x, s.y, s.z);
      r.run(0.6);
      expect(r.p.embeddedAt(r.p.pos.x, r.p.pos.y, r.p.pos.z)).toBe(false);
      expect(r.resets, `${id}: no UNSTICK`).toEqual([]);
      const at = r.p.pos.clone();
      let best = 0;
      for (const [mx, mz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        r.p.placeUnchecked(at.x, at.y, at.z); r.run(1, { moveX: mx, moveZ: mz });
        best = Math.max(best, Math.hypot(r.p.pos.x - at.x, r.p.pos.z - at.z));
      }
      expect(best, `${id}: walks off`).toBeGreaterThan(1.5);
    });
  }
  it('the Throne rim: open ground within 2 m of the spot', () => {
    const s = { x: 0, y: -204.4, z: 56 }, r = rig();
    const o = r.p.findOpenGround(s.x, s.y, s.z);
    expect(o && Math.hypot(o.x - s.x, o.z - s.z)).toBeLessThan(2);
    expect(r.p.embeddedAt(s.x, s.y, s.z)).toBe(false);
  });
});

describe('load', () => {
  it('a save standing the hero inside a solid loads onto open ground near it, and the hero walks', () => {
    const s = buriedSpot();
    const r = rig();
    r.storage.setItem(SAVE_KEY, blob({ player: { ...s, yaw: 0 } }));
    expect(r.sys.load()).toBe(true);
    expect(r.sys.loadedAt).toBe('near');
    expect(r.progress.count('pearl')).toBe(7);
    expect(buried(r.p)).toBe(false);
    expect(Math.hypot(r.p.pos.x - s.x, r.p.pos.z - s.z)).toBeLessThan(2 * UNSTICK.reach);
    r.run(0.4);
    const at = r.p.pos.clone();
    let best = 0;
    for (const [mx, mz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      r.p.teleport(at.x, at.y, at.z, 0); r.run(1.5, { moveX: mx, moveZ: mz });
      best = Math.max(best, Math.hypot(r.p.pos.x - at.x, r.p.pos.z - at.z));
    }
    expect(best).toBeGreaterThan(3);
  });

  // a world that has changed since the save: the nearest safe floor, not all the way back at camp
  const OTHER = '0123456789abcdef';
  const walks = (r: ReturnType<typeof rig>): number => {
    r.run(0.3);
    const at = r.p.pos.clone();
    let best = 0;
    for (const [mx, mz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      r.p.placeUnchecked(at.x, at.y, at.z); r.run(1.2, { moveX: mx, moveZ: mz });
      best = Math.max(best, Math.hypot(r.p.pos.x - at.x, r.p.pos.z - at.z));
    }
    r.p.placeUnchecked(at.x, at.y, at.z);
    return best;
  };
  const wake = (player: { x: number; y: number; z: number }, over: Record<string, unknown> = {}) => {
    const r = rig(), notes: string[] = [];
    r.storage.setItem(SAVE_KEY, blob({ world: OTHER, player: { ...player, yaw: 1 }, ...over }));
    r.sys['bus'].on('toast', (e) => notes.push(e.text));
    expect(r.sys.load()).toBe(true);
    return { r, notes };
  };

  it('the world changed but the spot is as it was: the hero is on it, on foot, and is told once', () => {
    const g = physics.groundAt(-90, 110, 300)!;
    const { r, notes } = wake({ x: -90, y: g + 0.05, z: 110 });
    expect(r.sys.loadedAt).toBe('moved');
    expect(r.progress.count('pearl')).toBe(7);
    expect(Math.hypot(r.p.pos.x + 90, r.p.pos.z - 110)).toBeLessThan(0.05);
    expect(r.p.mounted).toBeNull();
    r.run(1);
    expect(notes.filter((n) => n.includes('islands have changed'))).toHaveLength(1);
  });

  it('a rock grew over the spot: the hero wakes beside it and walks', () => {
    const s = buriedSpot(), { r } = wake(s);
    expect(r.sys.loadedAt).toBe('moved');
    expect(buried(r.p)).toBe(false);
    expect(Math.hypot(r.p.pos.x - s.x, r.p.pos.z - s.z)).toBeLessThan(15);
    expect(walks(r)).toBeGreaterThan(2);
  });

  it('the land rose over the spot, or fell away from under it: the floor that is there now', () => {
    const g = physics.groundAt(-90, 110, 300)!;
    for (const dy of [-9, 14]) {
      const { r } = wake({ x: -90, y: g + dy, z: 110 });
      expect(r.sys.loadedAt).toBe('moved');
      expect(Math.hypot(r.p.pos.x + 90, r.p.pos.z - 110)).toBeLessThan(3);
      expect(walks(r)).toBeGreaterThan(2);
    }
  });

  it('the spot is open water now: the nearest shore, dry at high tide; far out at sea, the respawn', () => {
    const { r } = wake({ x: -70, y: 2, z: 143 });
    expect(r.sys.loadedAt).toBe('moved');
    expect(r.p.pos.y).toBeGreaterThan(1);
    expect(Math.hypot(r.p.pos.x + 70, r.p.pos.z - 143)).toBeLessThan(40);
    expect(walks(r)).toBeGreaterThan(2);
    const far = wake({ x: 238, y: 2, z: 238 }).r, sp = far.quests.respawnPoint();
    expect(far.sys.loadedAt).toBe('respawn');
    expect(Math.hypot(far.p.pos.x - sp.x, far.p.pos.z - sp.z)).toBeLessThan(0.1);
  });

  it('never the top of a post: a floor has to lead somewhere', () => {
    const P = new Physics(T), r = rig(new MemStorage(), P);
    const x = -90, z = 110, g = P.groundAt(x, z, 300)!;
    P.addBox(x, g + 2, z, 1.6, 2, 1.6); P.sync();
    expect(r.p.isOpenAt(x, z, g + 4)).toBe(true);
    const at = findSafeFloor(r.p, P, r.sys['world'], x, g + 4.05, z)!;
    expect(at.y).toBeLessThan(g + 2);
    expect(Math.hypot(at.x - x, at.z - z)).toBeLessThan(8);
  });

  it('the island itself moved: the hero moved with it', () => {
    const g = physics.groundAt(-90, 110, 300)!;
    const { r } = wake({ x: -100, y: g + 0.05, z: 114 }, { isle: { id: 'driftwood', move: [-10, 4] } });
    expect(Math.hypot(r.p.pos.x + 90, r.p.pos.z - 110)).toBeLessThan(0.05);
  });

  it('the Sandpiper stays where she floats, and goes home when her spot is land now', () => {
    const boatAt = (x: number, z: number) => {
      const r = rig(); r.progress.give('boat');
      const b = JSON.parse(blob({ world: OTHER, boat: { x, z, yaw: 0.5, mounted: true } }));
      b.progress = r.progress.serialize();
      r.storage.setItem(SAVE_KEY, JSON.stringify(b));
      expect(r.sys.load()).toBe(true);
      expect(r.sys.sailing).toBe(false);
      return r.sys.boat!.pos;
    };
    const sea = boatAt(-10, 80), land = boatAt(-90, 110);
    expect(Math.hypot(sea.x + 10, sea.z - 80)).toBeLessThan(0.1);
    expect(Math.hypot(land.x + 90, land.z - 110)).toBeGreaterThan(5);
  });

  it('from two hundred spots all over the zone, up here and below: always a floor that can be walked', () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const r = rig(), bad: string[] = [];
    let n = 0, found = 0;
    while (n < 200) {
      const deep = n % 2 === 1, x = (rnd() - 0.5) * 440, z = (rnd() - 0.5) * 440;
      const y = (deep ? T.lowerAt(x, z) : T.upperAt(x, z)) + (rnd() - 0.5) * 16;
      if (!deep && T.upperAt(x, z) < 1.5) continue;
      n++;
      const at = findSafeFloor(r.p, physics, r.sys['world'], x, y, z);
      if (!at) continue;
      found++;
      if (r.p.embeddedAt(at.x, at.y, at.z) || (at.y < -80) !== (y < -80)) bad.push(`${x}, ${y}, ${z}`);
    }
    expect(bad).toEqual([]);
    expect(found).toBeGreaterThan(190);
  });

  it('a save with no stamp at all (a hand-made one) goes to the respawn too', () => {
    const r = rig();
    const b = JSON.parse(blob()); delete b.world;
    r.storage.setItem(SAVE_KEY, JSON.stringify(b));
    expect(r.sys.load()).toBe(true);
    expect(r.sys.loadedAt).toBe('respawn');
  });

  it('the same world and open ground: the hero is back on the saved spot', () => {
    const r = rig();
    const g = physics.groundAt(-90, 110, 300)!;
    r.storage.setItem(SAVE_KEY, blob({ player: { x: -90, y: g + 0.05, z: 110, yaw: 1 } }));
    expect(r.sys.load()).toBe(true);
    expect(r.sys.loadedAt).toBe('saved');
    expect(Math.hypot(r.p.pos.x + 90, r.p.pos.z - 110)).toBeLessThan(0.05);
  });

  it('a save in another schema is dropped whole, its key removed', () => {
    const r = rig();
    r.storage.setItem(SAVE_KEY, JSON.stringify({ ...JSON.parse(blob()), v: 2 }));
    expect(r.sys.load()).toBe(false);
    expect(r.storage.getItem(SAVE_KEY)).toBeNull();
    r.storage.setItem(SAVE_KEY, '{not json');
    expect(r.sys.load()).toBe(false);
    expect(r.sys.hasSave()).toBe(false);
  });

  it('the saves from the older isles are forgotten on boot, and the title is told; preferences stay', () => {
    const st = new MemStorage();
    const old = JSON.parse(blob()); old.v = 1; delete old.world;
    st.setItem('driftwood-save-v1', JSON.stringify(old));
    st.setItem('driftwood-fog-v1', 'x');
    st.setItem('driftwood-front-v1', '{"play":999}');
    st.setItem('driftwood-save-v2', JSON.stringify({ ...old, v: 2 }));
    st.setItem('driftwood-fog-v2', 'x');
    st.setItem('driftwood-settings-v1', '{"sens":2}');
    st.setItem('driftwood-tips-v1', '[]');
    const r = rig(st);
    for (const k of LEGACY_KEYS) expect(st.getItem(k), k).toBeNull();
    expect(st.getItem('driftwood-settings-v1')).not.toBeNull();
    expect(st.getItem('driftwood-tips-v1')).not.toBeNull();
    expect(r.sys.hasSave()).toBe(false);
    expect(r.sys.load()).toBe(false);
    expect(r.sys.oldSaveGone).toBe(true);
    expect(rig(st).sys.oldSaveGone).toBe(false);
  });
});

describe('save', () => {
  it('never writes a spot inside a solid: the last safe spot instead', () => {
    const r = rig();
    const g = physics.groundAt(-90, 110, 300)!;
    r.p.teleport(-90, g + 0.05, 110, 0);
    r.run(0.5, { moveX: 1 });
    const safe = r.p.safeSpot!.clone();
    const s = buriedSpot();
    r.p.placeUnchecked(s.x, s.y, s.z);
    expect(r.sys.save()).toBe(true);
    const b = JSON.parse(r.storage.getItem(SAVE_KEY)!);
    expect(b.v).toBe(SAVE_VERSION);
    expect(b.world).toBe(STAMP);
    expect(Math.hypot(b.player.x - s.x, b.player.z - s.z)).toBeGreaterThan(0.5);
    expect(Math.hypot(b.player.x - safe.x, b.player.z - safe.z)).toBeLessThan(0.05);
  });
});

describe('runtime UNSTICK', () => {
  it('buried, with no stick at all: set free within UNSTICK.buried and a little', () => {
    const r = rig();
    const s = buriedSpot();
    r.p.placeUnchecked(s.x, s.y, s.z);
    const t = r.run(2, {}, () => r.resets.length > 0);
    expect(t).toBeLessThan(UNSTICK.buried + 0.6);
    expect(buried(r.p)).toBe(false);
  });

  it('boxed: pushed against a ring of pillars on every side, set free after UNSTICK.boxed; a wall on one side is not boxed', () => {
    const P = new Physics(T);
    const r = rig(new MemStorage(), P);
    const x = -90, z = 110, g = P.groundAt(x, z, 300)!;
    // eight posts 0.8 m out, the gaps between them too narrow for the body
    const hs: number[] = [];
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; hs.push(P.addBox(x + 0.8 * Math.sin(a), g + 1, z + 0.8 * Math.cos(a), 0.25, 2, 0.25, a)); }
    P.sync();
    r.p.teleport(x, g + 0.05, z, 0);
    r.run(0.3);
    expect(r.resets).toEqual([]);
    const t = r.run(UNSTICK.boxed + 2, { moveZ: 1 }, () => r.resets.length > 0);
    expect(r.resets.length).toBe(1);
    expect(t).toBeGreaterThan(UNSTICK.boxed - 0.1);
    expect(Math.hypot(r.p.pos.x - x, r.p.pos.z - z)).toBeGreaterThan(1);
    // walk into a single wall for 4 s: no reset
    for (const h of hs) P.remove(h);
    P.addBox(x, g + 1, z + 1.2, 3, 2, 0.3);
    P.sync();
    r.resets.length = 0;
    r.p.teleport(x, g + 0.05, z, 0);
    r.run(4, { moveZ: 1 });
    expect(r.resets).toEqual([]);
  });

  it('buried while swimming is set free the same way', () => {
    const P = new Physics(T);
    const r = rig(new MemStorage(), P);
    // open sea west of the camp: a slab of rock round a swimmer
    const x = -150, z = 160, sea = 0;
    r.p.teleport(x, sea - 1.4, z, 0);
    r.run(0.3);
    expect(r.p.mode).toBe('swim');
    P.addBox(x, r.p.pos.y + 1, z, 1.5, 2.5, 1.5);
    P.sync();
    const t = r.run(3, {}, () => r.resets.length > 0);
    expect(r.resets.length).toBe(1);
    expect(t).toBeLessThan(UNSTICK.buried + 0.6);
  });
});

describe('the menu\'s Unstuck', () => {
  it('first the nearest open ground, pressed again soon after the respawn', () => {
    const r = rig();
    const s = buriedSpot();
    r.p.placeUnchecked(s.x, s.y, s.z);
    expect(r.sys.unstuck()).toBe('near');
    expect(buried(r.p)).toBe(false);
    expect(r.sys.unstuck()).toBe('respawn');
    const sp = r.quests.respawnPoint();
    expect(Math.hypot(r.p.pos.x - sp.x, r.p.pos.z - sp.z)).toBeLessThan(0.1);
  });

  it('aboard the Sandpiper it puts the hero ashore, off the boat', () => {
    const r = rig();
    r.progress.give('boat');
    (r.sys as unknown as { ensureBoat(): void }).ensureBoat();
    const b = r.sys.boat!;
    b.place(-49, 121, 0);
    r.p.mount(b);
    (r.sys as unknown as { sailing_: boolean }).sailing_ = true;
    expect(r.sys.unstuck()).not.toBeNull();
    expect(r.p.mounted).toBeNull();
    expect(r.sys.sailing).toBe(false);
    expect(r.p.mode === 'ground' || r.p.mode === 'air').toBe(true);
  });
});

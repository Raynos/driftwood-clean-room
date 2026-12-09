// Never stuck (docs/SAVES.md, Jake 2026-12-08: "we should never be stuck in the terrain ... find a permanent
// fix"). The holes an adversarial review found in the first fix, each held here:
//  - the sites' merged hollow meshes read as open ground inside (Rapier sees a trimesh's skin only): every
//    site's box and column is a convex hull now, and a closed mesh is caught by the inside test;
//  - feet sunk with the chest clear (the camp dock steps, the lookout stair, a hill 0.42 m under the land);
//  - the no-progress watch: a trap no geometric test sees is freed once the stick tries another way, and a
//    push into a wall never moves the hero;
//  - a rescue never crosses a wall or a gate; lastSafe is reset by a teleport and never (0, 0, 0);
//  - every teleport, dismount, lift and zip end goes through open ground;
//  - a newer build's save is left alone.
import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { Vector3 } from 'three';
import type { Physics } from '../src/game/physics';
import { emptyIntent, PlayerController, UNSTICK, type PlayerIntent } from '../src/game/player';
import { notWorld, SAVE_KEY, SAVE_VERSION, Systems, type SaveStorage } from '../src/game/systems';
import { LIFTS, Traversal, ZIPLINES } from '../src/game/traversal';
import { NO_PROGRESS } from '../src/game/unstuck';
import { worldStamp } from '../src/game/world-stamp';
import { THRONE } from '../src/world/layout';
import { EventBus } from '../src/sim/bus';
import type { CombatApi, SimContext } from '../src/sim/api';
import { createProgress } from '../src/sim/progress';
import { createQuests } from '../src/sim/quests';
import { Env } from '../src/world/env';
import { getTerrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';
import type { BuiltSite } from '../src/render/sites';
import { browserSolids } from './world-solids';

const DT = 1 / 60;
const T = getTerrain();
let physics: Physics;
let sites: BuiltSite[];
let STAMP: string;

beforeAll(async () => {
  ({ physics, sites } = await browserSolids(T));
  STAMP = worldStamp(physics.world, { skip: notWorld });
}, 120000);

class MemStorage implements SaveStorage {
  map = new Map<string, string>();
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}

function rig(storage: SaveStorage = new MemStorage()) {
  const env = new Env();
  env.tidePhase = 0; env.dayPhase = 0.3;
  const world = new GameWorld(env, T);
  world.solids = physics;
  const bus = new EventBus();
  const combat = { inCombat: false, setPeace() {} };
  const ctx = { bus, world, combat, rand: Math.random } as unknown as SimContext;
  const progress = createProgress(ctx); ctx.progress = progress;
  const p = new PlayerController({ world, physics, bus, progress }); ctx.player = p;
  const quests = createQuests(ctx); ctx.quests = quests;
  const deps = { world, physics, bus, player: p, progress, combat: combat as unknown as CombatApi, quests, storage, stamp: STAMP };
  const sys = new Systems(deps);
  const tr = new Traversal({ ...deps, systems: sys });
  const resets: number[] = [];
  p.onEvent.push((e) => { if (e.type === 'fallReset') resets.push(e.strength); });
  const run = (seconds: number, intent: Partial<PlayerIntent> = {}, until?: () => boolean): number => {
    const n = Math.round(seconds / DT);
    for (let i = 0; i < n; i++) {
      const I = { ...emptyIntent(), ...intent };
      env.step(DT); physics.update(DT); sys.preStep(DT); tr.preStep(DT, I); p.step(DT, I); progress.step(DT); quests.step(DT); sys.step(DT); tr.step(DT);
      if (until?.()) return (i + 1) * DT;
    }
    return seconds;
  };
  return { sys, tr, p, progress, quests, storage, run, resets };
}
type Rig = ReturnType<typeof rig>;

const embedded = (r: Rig) => r.p.embeddedAt(r.p.pos.x, r.p.pos.y, r.p.pos.z);
/** the farthest the hero gets in 1.2 s pushed each of four ways from where it stands */
function walks(r: Rig): number {
  const at = r.p.pos.clone();
  let best = 0;
  for (const [mx, mz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    r.p.placeUnchecked(at.x, at.y, at.z); r.run(1.2, { moveX: mx, moveZ: mz });
    best = Math.max(best, Math.hypot(r.p.pos.x - at.x, r.p.pos.z - at.z));
  }
  r.p.placeUnchecked(at.x, at.y, at.z);
  return best;
}
/** a closed trimesh box (12 triangles), centre (x, y, z), half sizes (a, b, c) */
function shell(x: number, y: number, z: number, a: number, b: number, c: number): Float32Array {
  const v = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map(([i, j, k]) => [x + i * a, y + j * b, z + k * c]);
  const f = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5];
  return new Float32Array(f.flatMap((i) => v[i]));
}
const ground = (x: number, z: number) => physics.groundAt(x, z, 300)!;

// the RCA's spots (driftwood tmp/stuck-rca/repro-spots.json): saves the review loaded that stood the hero stuck
const RCA = {
  R1: { x: -55.49975887274013, y: 0.6962668947096973, z: 99.50024512987875, what: 'inside a shore boulder' },
  R2: { x: -59.99969390912156, y: 1.0067059047985822, z: 109.49954590120615, what: 'feet in the camp dock steps' },
  R3: { x: -93.00023469078951, y: 14.06626956628752, z: 87.50117522072105, what: 'feet in the lookout stair' },
  R4: { x: -69.99833053178736, y: 9.24488807227026, z: 76.00000167808471, what: 'a hill, 0.42 m under the land' },
  R5: { x: -66.99957109012576, y: 1.7004202134674415, z: 114.00091579242144, what: 'inside shore boulder a' },
  R6: { x: -90.00157022149688, y: 4.387851496333314, z: 111.4996983939509, what: 'inside a scatter rock' },
  S7: { x: 178.0, y: 73.5217, z: 12.0, what: 'the RCA\'s seventh spot' },
} as const;

describe('the sites are solid all through', () => {
  it('no spot inside a site\'s box or column reads as open ground (the review found 5,201)', () => {
    const r = rig(), W = physics.world;
    let inside = 0, open = 0;
    const box = new Vector3(), lo = new Vector3(), hi = new Vector3();
    for (const s of sites) {
      for (const h of s.solids.hulls) {
        lo.set(Infinity, Infinity, Infinity); hi.set(-Infinity, -Infinity, -Infinity);
        for (let i = 0; i < h.length; i += 3) { box.set(h[i], h[i + 1], h[i + 2]); lo.min(box); hi.max(box); }
        if (hi.x - lo.x < 0.9 || hi.z - lo.z < 0.9 || hi.y - lo.y < 1.2) continue;
        // a few columns through the hull: every floor in the column whose body's middle is inside a solid
        for (const [u, v] of [[0.5, 0.5], [0.3, 0.3], [0.7, 0.6]]) {
          const x = lo.x + (hi.x - lo.x) * u, z = lo.z + (hi.z - lo.z) * v;
          let top = hi.y + 2;
          for (let k = 0; k < 4; k++) {
            const g = physics.groundAt(x, z, top - 1.5);
            if (g === null || g < lo.y - 2) break;
            let solid = false;
            W.intersectionsWithPoint({ x, y: g + 0.9, z }, (c) => { if (c.shapeType() !== RAPIER.ShapeType.TriMesh) solid = true; return !solid; });
            if (solid) { inside++; if (r.p.isOpenAt(x, z, g)) open++; }
            top = g - 0.05;
          }
        }
      }
    }
    expect(inside).toBeGreaterThan(100);
    expect(open).toBe(0);
  });

  it('a closed mesh (a hollow shell) is seen from inside: not open ground, a body in it is set free outside it', () => {
    const r = rig();
    const x = -100, z = 118, g = ground(x, z);
    const h = physics.addMesh(shell(x, g + 1.4, z, 2, 2, 2));
    physics.sync();
    try {
      expect(physics.insideMesh(x, g + 1, z)).toBe(h);
      expect(physics.insideMesh(x + 5, g + 1, z)).toBeNull();
      expect(r.p.isOpenAt(x, z, g)).toBe(false);
      r.p.placeUnchecked(x, g + 0.05, z);
      const t = r.run(2, {}, () => r.resets.length > 0);
      expect(t).toBeLessThan(UNSTICK.buried + 0.3);
      // out of it (beside it, or on its roof: open ground either way)
      expect(physics.insideMesh(r.p.pos.x, r.p.pos.y + 1, r.p.pos.z)).toBeNull();
      expect(embedded(r)).toBe(false);
    } finally { physics.remove(h); physics.sync(); }
  });
});

describe('the RCA\'s stuck spots', () => {
  for (const [id, s] of Object.entries(RCA)) {
    it(`${id} (${s.what}): a save there loads onto open ground; a body put there is freed within 2 s and walks`, () => {
      const r = rig();
      // a save of that spot, in this very world (the stamp matches): the spot itself must not be trusted
      r.progress.give('pearl', 3);
      r.storage.setItem(SAVE_KEY, JSON.stringify({ v: SAVE_VERSION, world: STAMP, savedAt: 1, progress: r.progress.serialize(), quests: r.quests.serialize(), player: { x: s.x, y: s.y, z: s.z, yaw: 0 }, env: { time: 10, dayPhase: 0.5, tidePhase: 0 }, boat: null, milestones: { tideLow: false } }));
      expect(r.sys.load()).toBe(true);
      expect(embedded(r), `${id}: loaded in a solid`).toBe(false);
      r.run(0.5);
      expect(walks(r), `${id}: walks after the load`).toBeGreaterThan(2);
      // the runtime: a body there with no stick, and one pushing
      for (const push of [{}, { moveX: 1 }]) {
        const q = rig();
        q.p.placeUnchecked(s.x, s.y, s.z);
        q.run(2, push);
        expect(embedded(q), `${id}: still in a solid after 2 s`).toBe(false);
        expect(walks(q), `${id}: walks`).toBeGreaterThan(2);
      }
    });
  }
});

describe('the no-progress watch', () => {
  // a cage of thin posts the geometric tests do not see: the 8 boxed() rays pass between them, the body does not
  function cage(x: number, z: number, g: number): number[] {
    const hs: number[] = [];
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6 + 0.26; hs.push(physics.addBox(x + 0.55 * Math.sin(a), g + 2, z + 0.55 * Math.cos(a), 0.08, 2.5, 0.08)); }
    physics.sync();
    return hs;
  }
  const X = -95, Z = 112;

  it('a trap no test sees: pushed one way it waits, pushed back the other way (jumping under its lid or not) it is freed', () => {
    const g = ground(X, Z);
    const hs = cage(X, Z, g);
    try {
      for (const second of [{ moveZ: -1 }, { moveZ: -1, jumpPressed: true, jumpHeld: true }] as Partial<PlayerIntent>[]) {
        // (with a lid just over the head: a dead jump alone is no proof of a trap, the opposite dead push is)
        if (second.jumpPressed) {
          hs.push(physics.addBox(X, g + 1.9 + 0.2, Z, 0.7, 0.2, 0.7)); physics.sync();
          // under the lid, pushed one way and jumping: a wall and a ceiling, never a trap
          const q = rig();
          q.p.teleport(X, g + 0.05, Z, 0);
          q.run(0.5);
          q.run(4, { moveZ: 1, jumpPressed: true, jumpHeld: true });
          expect(q.resets).toEqual([]);
        }
        const r = rig();
        r.p.teleport(X, g + 0.05, Z, 0);
        r.run(0.5);
        expect(embedded(r)).toBe(false);
        // one way only, 4 s: that is a wall to the watch, so nothing yet
        r.run(4, { moveZ: 1 });
        expect(Math.hypot(r.p.pos.x - X, r.p.pos.z - Z)).toBeLessThan(0.3);
        expect(r.resets).toEqual([]);
        const t = r.run(2, second, () => r.resets.length > 0);
        expect(r.resets.length).toBe(1);
        expect(t).toBeLessThan(0.5);
        expect(Math.hypot(r.p.pos.x - X, r.p.pos.z - Z)).toBeGreaterThan(0.6);
      }
    } finally { for (const h of hs) physics.remove(h); physics.sync(); }
  });

  it('pushing into a wall for 10 s never moves the hero; nor into a corner, both walls in turn; nor along it', () => {
    const g = ground(X, Z);
    const wall = physics.addBox(X, g + 1.5, Z + 1, 3, 1.5, 0.3), side = physics.addBox(X + 1, g + 1.5, Z, 0.3, 1.5, 3);
    physics.sync();
    try {
      const r = rig();
      r.p.teleport(X - 1, g + 0.05, Z - 1, 0);
      r.run(0.5);
      r.run(10, { moveZ: 1 });
      expect(r.resets).toEqual([]);
      // into the corner: straight at one wall, then the other (90 degrees apart), then into the corner
      r.run(3, { moveX: 1 });
      r.run(4, { moveZ: 1 });
      r.run(4, { moveX: 0.7, moveZ: 0.7 });
      r.run(4, { moveX: 1 });
      expect(r.resets).toEqual([]);
      // the stick swung away from the wall: it walks off, never reset
      const at = r.p.pos.clone();
      r.run(1, { moveX: -1 });
      expect(Math.hypot(r.p.pos.x - at.x, r.p.pos.z - at.z)).toBeGreaterThan(2);
      expect(r.resets).toEqual([]);
      // a jump at the wall goes up and comes down: the hero moved, so it was never going nowhere
      r.run(1, { moveZ: 1 });
      r.run(3, { moveZ: 1, jumpPressed: true, jumpHeld: true });
      expect(r.resets).toEqual([]);
    } finally { physics.remove(wall); physics.remove(side); physics.sync(); }
  });

  it('a spot the hero goes nowhere on is never kept as safe nor saved, even one no test sees as a trap', () => {
    const g = ground(X, Z);
    const hs = cage(X, Z, g);
    try {
      const r = rig();
      // into the cage by a teleport (it is open ground to every test), then walking into its posts
      r.p.teleport(X, g + 0.05, Z, 0);
      r.run(1.2, { moveZ: 1 });
      expect(r.p.suspect).toBe(true);
      expect(r.p.safeSpot).toBeNull();
      expect(r.sys.save()).toBe(true);
      let b = JSON.parse(r.storage.getItem(SAVE_KEY)!);
      expect(Math.hypot(b.player.x - X, b.player.z - Z), 'saved in the cage').toBeGreaterThan(1);
      // freed (the stick swung back), walked about: the cage spot never becomes the safe one
      r.run(2, { moveZ: -1 });
      r.run(1.5, { moveX: 1 });
      expect(r.p.safeSpot).not.toBeNull();
      expect(Math.hypot(r.p.safeSpot!.x - X, r.p.safeSpot!.z - Z)).toBeGreaterThan(1);
      r.run(1, { moveZ: 1 });
      expect(r.sys.save()).toBe(true);
      b = JSON.parse(r.storage.getItem(SAVE_KEY)!);
      expect(Math.hypot(b.player.x - X, b.player.z - Z)).toBeGreaterThan(1);
    } finally { for (const h of hs) physics.remove(h); physics.sync(); }
  });
});

describe('rescues', () => {
  it('never cross a wall or a gate: a body buried in a walled yard goes to the quest\'s respawn, not over the wall', () => {
    const x = -100, z = 125, g = ground(x, z);
    // a closed yard 5 m across, walls 3 m tall; the yard filled with rock round the hero
    const hs = [
      physics.addBox(x, g + 1.5, z + 2.6, 2.9, 1.5, 0.3), physics.addBox(x, g + 1.5, z - 2.6, 2.9, 1.5, 0.3),
      physics.addBox(x + 2.6, g + 1.5, z, 0.3, 1.5, 2.9), physics.addBox(x - 2.6, g + 1.5, z, 0.3, 1.5, 2.9),
      // (the rock rises 14 m: its top is out of a rescue's reach, so the only open ground near is over the wall)
      physics.addBox(x, g + 7, z, 2.3, 7, 2.3),
    ];
    physics.sync();
    try {
      const r = rig();
      r.p.placeUnchecked(x, g + 0.05, z);
      r.run(1.5, {}, () => r.resets.length > 0);
      expect(r.resets.length).toBe(1);
      // not just outside the yard (a rescue through the wall): at the quest's respawn
      const sp = r.quests.respawnPoint();
      expect(Math.hypot(r.p.pos.x - sp.x, r.p.pos.z - sp.z)).toBeLessThan(3);
      // the menu's Unstuck the same: never over the wall
      r.p.placeUnchecked(x, g + 0.05, z);
      expect(r.sys.unstuck()).toBe('respawn');
    } finally { for (const h of hs) physics.remove(h); physics.sync(); }
  });

  it('lastSafe is never (0, 0, 0): a fresh hero trapped with nothing near goes to the respawn', () => {
    const r = rig();
    const x = -100, z = 125, g = ground(x, z);
    // (a rock wider than a rescue's reach, 20 m, and taller than its climb)
    const hs = [physics.addBox(x, g + 9, z, 24, 10, 24)];
    physics.sync();
    try {
      r.p.placeUnchecked(x, g + 0.05, z);
      r.run(1.5, {}, () => r.resets.length > 0);
      const sp = r.quests.respawnPoint();
      expect(Math.hypot(r.p.pos.x - sp.x, r.p.pos.z - sp.z)).toBeLessThan(3);
      expect(r.p.pos.length()).toBeGreaterThan(10);
    } finally { for (const h of hs) physics.remove(h); physics.sync(); }
  });

  it('a teleport clears lastSafe; walked off, the open ground it landed on becomes it', () => {
    const r = rig();
    const x = -90, z = 110, g = ground(x, z);
    r.p.teleport(x, g + 0.05, z, 0);
    expect(r.p.safeSpot).toBeNull();
    r.run(0.6, { moveX: 1 });
    expect(r.p.safeSpot).not.toBeNull();
    expect(r.p.safeSpot!.distanceTo(new Vector3(x, g + 0.05, z))).toBeLessThan(4);
    // a teleport into the air clears it: trapped there with nothing near, not back to the spot by the camp
    r.p.teleport(x + 40, g + 60, z, 0);
    expect(r.p.safeSpot).toBeNull();
    const hs = [physics.addBox(x + 40, g + 60, z, 24, 12, 24)];
    physics.sync();
    try {
      r.p.placeUnchecked(x + 40, g + 60, z);
      r.run(1.5, {}, () => r.resets.length > 0);
      const sp = r.quests.respawnPoint();
      expect(Math.hypot(r.p.pos.x - sp.x, r.p.pos.z - sp.z)).toBeLessThan(3);
    } finally { for (const h of hs) physics.remove(h); physics.sync(); }
  });
});

describe('every teleport and exit goes through open ground', () => {
  it('a teleport into a solid lands on open ground near it', () => {
    const r = rig();
    const s = RCA.R6;
    r.p.teleport(s.x, s.y, s.z, 0);
    expect(embedded(r)).toBe(false);
    expect(Math.hypot(r.p.pos.x - s.x, r.p.pos.z - s.z)).toBeLessThan(2 * UNSTICK.reach);
  });

  it('a respawn whose designed height sinks under the land (a remaster raised it) stands on top and walks', () => {
    // the review: designed y 0.45-0.9 m under the ground trapped 1 spot in 10, with no rescue
    for (const [x, z] of [[-70, 103], [-224, -4], [0, -196], [-60, 110], [-75, 98], [-85, 100], [-65, 90], [-200, 0], [10, -190]]) {
      for (const d of [0.15, 0.45, 0.9]) {
        const r = rig(), g = ground(x, z);
        r.p.respawn(x, g - d, z, 0);
        r.run(0.5);
        expect(embedded(r), `${x},${z} ${d} m under`).toBe(false);
        expect(walks(r), `${x},${z} ${d} m under`).toBeGreaterThan(1.5);
      }
    }
  });

  for (const l of LIFTS) {
    it(`lift ${l.id}: up and down, the hero steps off onto open ground and walks`, () => {
      for (const dir of [1, -1] as const) {
        const r = rig();
        const from = dir > 0 ? l.path[0] : l.path[l.path.length - 1];
        r.p.teleport(from.x, from.y, from.z, 0);
        expect(r.tr.startLift(l.id, dir)).toBe(true);
        r.run(l.seconds + 1, {}, () => !r.tr.lift.active);
        r.run(0.5);
        expect(embedded(r), `lift ${l.id} ${dir}`).toBe(false);
        expect(r.resets).toEqual([]);
        expect(walks(r)).toBeGreaterThan(1.5);
      }
    });
  }

  for (const z of ZIPLINES) {
    it(`zipline ${z.id}: the ride ends on open ground and the hero walks`, () => {
      const r = rig();
      r.p.teleport(z.start.x, ground(z.start.x, z.start.z) + 0.05, z.start.z, 0);
      expect(r.tr.startZipline(z.id)).toBe(true);
      r.run(60, {}, () => !r.tr.zip.active && r.p.grounded);
      r.run(1);
      expect(embedded(r), `zip ${z.id}`).toBe(false);
      expect(walks(r)).toBeGreaterThan(1.5);
    });
  }

  it('off the Sandpiper at its mooring: open ground, and the hero walks', () => {
    const r = rig();
    r.progress.give('boat');
    (r.sys as unknown as { ensureBoat(): void }).ensureBoat();
    const b = r.sys.boat!;
    r.p.mount(b);
    (r.sys as unknown as { sailing_: boolean }).sailing_ = true;
    expect((r.sys as unknown as { disembark(): boolean }).disembark()).toBe(true);
    r.run(0.6);
    expect(r.p.mounted).toBeNull();
    expect(embedded(r)).toBe(false);
    expect(walks(r)).toBeGreaterThan(1.5);
  });
});

describe('several builds share one origin: saves', () => {
  it('a newer build\'s save is left alone: not loaded, not removed, never written over', () => {
    const r = rig();
    const newer = JSON.stringify({ v: SAVE_VERSION + 1, world: 'from-the-future', progress: {}, quests: {}, player: { x: 0, y: 0, z: 0, yaw: 0 } });
    r.storage.setItem(SAVE_KEY, newer);
    expect(r.sys.hasSave()).toBe(false);
    expect(r.sys.load()).toBe(false);
    expect(r.storage.getItem(SAVE_KEY)).toBe(newer);
    expect(r.sys.save()).toBe(false);
    r.sys.reset();
    expect(r.storage.getItem(SAVE_KEY)).toBe(newer);
  });

  it('an older one is dropped', () => {
    const r = rig();
    r.storage.setItem(SAVE_KEY, JSON.stringify({ v: SAVE_VERSION - 1, progress: {}, quests: {} }));
    expect(r.sys.load()).toBe(false);
    expect(r.storage.getItem(SAVE_KEY)).toBeNull();
  });
});

it('NO_PROGRESS tells a trap from a wall by a push NO_PROGRESS.spread apart (more than a corner\'s 90 degrees)', () => {
  expect(NO_PROGRESS.spread).toBeGreaterThan(Math.PI / 2 + 0.3);
  expect(NO_PROGRESS.hold).toBeLessThanOrEqual(1.5);
});

// break-it round three (lane A): rescues of heroes who were not stuck
describe('no false rescues', () => {
  const X = -95, Z = 112;
  /** 6 s pushed +z at a wall, `each` run every 0.4 s (a press, its tick), the rest of the time just pushed */
  function pushed(r: Rig, each: (r: Rig) => Partial<PlayerIntent>): void {
    for (let t = 0; t < 6; t += 0.4) { r.run(DT, { moveZ: 1, ...each(r) }); r.run(0.4 - DT, { moveZ: 1, jumpHeld: true }); }
  }
  function walksAway(r: Rig): void {
    const at = r.p.pos.clone();
    r.run(1.2, { moveZ: -1 });
    expect(Math.hypot(r.p.pos.x - at.x, r.p.pos.z - at.z)).toBeGreaterThan(2);
    expect(r.resets).toEqual([]);
  }
  function atWall(test: (r: Rig, g: number) => void, solid?: (g: number) => number | null): void {
    const g = ground(X, Z);
    const h = solid ? solid(g) : physics.addBox(X, g + 1.5, Z + 1, 3, 1.5, 0.3);
    physics.sync();
    try {
      const r = rig();
      r.p.teleport(X, g + 0.05, Z, 0);
      r.run(0.5);
      test(r, g);
    } finally { if (h !== null) physics.remove(h); physics.sync(); }
  }

  it('dodge and jump pressed together into a wall: 0 rescues in 6 s, and the hero walks away', () => {
    atWall((r) => { pushed(r, () => ({ dodgePressed: true, jumpPressed: true, jumpHeld: true })); expect(r.resets).toEqual([]); walksAway(r); });
  });

  it('a swing and a jump into a wall: 0 rescues in 6 s, and the hero walks away', () => {
    atWall((r) => { pushed(r, (q) => { q.p.plant(0.35); return { jumpPressed: true, jumpHeld: true }; }); expect(r.resets).toEqual([]); walksAway(r); });
  });

  it('one jump at a leaning rock face (it overhangs the head): 0 rescues in 6 s, and the hero walks away', () => {
    // a slab 0.6 m thick whose face leans out over the hero: its foot 0.6 m ahead, its top 0.3 m behind the feet
    const lean = (g: number) => {
      const pts: number[] = [];
      for (const x of [X - 3, X + 3]) for (const [y, z] of [[g - 0.5, Z + 0.6], [g + 2.6, Z - 0.3]]) pts.push(x, y, z, x, y, z + 0.6);
      return physics.addHull(new Float32Array(pts));
    };
    atWall((r) => {
      r.run(1.5, { moveZ: 1 });
      r.run(DT, { moveZ: 1, jumpPressed: true, jumpHeld: true });
      r.run(6, { moveZ: 1 });
      expect(r.resets).toEqual([]);
      walksAway(r);
    }, lean);
  });

  describe('the Throne arena floor is open ground (its ring walls are open sheets, not a closed mesh)', () => {
    it('standing idle 20 s on its floor: 0 rescues', () => {
      const r = rig();
      r.p.teleport(5.14, -212 + 0.05, 9, 0);
      r.run(20);
      expect(r.resets).toEqual([]);
      expect(physics.insideMesh(5.14, -212 + 1.05, 9)).toBeNull();
    });
    it('walked at its centre from eight sides: 0 rescues', () => {
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4, sx = THRONE.x + Math.sin(a) * 30, sz = THRONE.z + Math.cos(a) * 30;
        const g = physics.groundAt(sx, sz, THRONE.floorY + 3);
        if (g === null) continue;
        const r = rig();
        r.p.teleport(sx, g + 0.05, sz, a + Math.PI);
        let closest = Infinity;
        r.run(12, { moveX: -Math.sin(a), moveZ: -Math.cos(a) }, () => { closest = Math.min(closest, Math.hypot(r.p.pos.x - THRONE.x, r.p.pos.z - THRONE.z)); return false; });
        expect(r.resets, `side ${k * 45} deg`).toEqual([]);
        // (round three found 9-13 rescues a side, and none got closer than 5.1-15.5 m; some sides meet a wall)
        expect(closest, `side ${k * 45} deg`).toBeLessThan(30);
      }
    });
  });
});

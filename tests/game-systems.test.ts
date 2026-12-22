import { beforeAll, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { initPhysics, Physics } from '../src/game/physics';
import { emptyIntent, PlayerController } from '../src/game/player';
import { SAVE_KEY, SAVE_VERSION, Systems, SYSTEMS_TUNING, type SaveStorage } from '../src/game/systems';
import { EventBus } from '../src/sim/bus';
import type { CombatApi, EventName, SimContext, SimEvents } from '../src/sim/api';
import { createProgress, type Progress } from '../src/sim/progress';
import { createQuests, type QuestSystem } from '../src/sim/quests';
import { Env } from '../src/world/env';
import { getTerrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';
import { buildSites } from '../src/render/sites';

const DT = 1 / 60;
const T = getTerrain();
let physics: Physics;

beforeAll(async () => {
  await initPhysics();
  physics = new Physics(T);
});

class MemStorage implements SaveStorage {
  map = new Map<string, string>();
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}

interface Rig {
  sys: Systems;
  p: PlayerController;
  world: GameWorld;
  env: Env;
  bus: EventBus;
  progress: Progress;
  quests: QuestSystem;
  combat: { inCombat: boolean; peace: number[] };
  storage: MemStorage;
  log: { name: EventName; e: unknown }[];
  of<K extends EventName>(name: K): SimEvents[K][];
  triggers(id: string): number;
  run(seconds: number, each?: () => void): void;
  stand(x: number, z: number, yaw?: number, hint?: number): void;
  float(x: number, z: number, depth?: number, yaw?: number): void;
}

function rig(): Rig {
  const env = new Env();
  env.tidePhase = 0;
  env.dayPhase = 0.3;
  const world = new GameWorld(env, T);
  world.solids = physics;
  const bus = new EventBus();
  const log: { name: EventName; e: unknown }[] = [];
  const emit = bus.emit.bind(bus);
  bus.emit = (name, e) => { log.push({ name, e }); emit(name, e); };
  const combat = { inCombat: false, peace: [] as number[], setPeace(s: number) { combat.peace.push(s); } };
  const ctx = { bus, world, combat, rand: Math.random } as unknown as SimContext;
  const progress = createProgress(ctx); ctx.progress = progress;
  const p = new PlayerController({ world, physics, bus, progress }); ctx.player = p;
  const quests = createQuests(ctx); ctx.quests = quests;
  const storage = new MemStorage();
  const sys = new Systems({ world, physics, bus, player: p, progress, combat: combat as unknown as CombatApi, quests, storage });
  const intent = emptyIntent();
  const r: Rig = {
    sys, p, world, env, bus, progress, quests, combat, storage, log,
    of: <K extends EventName>(name: K) => log.filter((l) => l.name === name).map((l) => l.e as SimEvents[K]),
    triggers: (id) => log.filter((l) => l.name === 'trigger' && (l.e as { id: string }).id === id).length,
    run(seconds, each) {
      const n = Math.round(seconds / DT);
      for (let i = 0; i < n; i++) {
        env.step(DT);
        physics.update(DT);
        sys.preStep(DT);
        p.step(DT, intent);
        progress.step(DT);
        quests.step(DT);
        sys.step(DT);
        each?.();
      }
    },
    stand(x, z, yaw = 0, hint = 300) {
      p.teleport(x, physics.groundAt(x, z, hint)! + 0.05, z, yaw);
      r.run(0.4);
      expect(p.mode, `stand ${x.toFixed(1)},${z.toFixed(1)}`).toBe('ground');
    },
    float(x, z, depth = 1.35, yaw = 0) {
      p.teleport(x, world.sea.surfaceAt(x, z) - depth, z, yaw);
      r.run(0.1);
      expect(p.mode).toBe('swim');
    },
  };
  return r;
}

const CAMP = { x: -70, z: 103 };

describe('places and layers', () => {
  it('announces places with border hysteresis', () => {
    const r = rig();
    r.stand(CAMP.x, CAMP.z);
    expect(r.sys.place?.id).toBe('camp');
    expect(r.of('place:enter').map((e) => e.id)).toEqual(['camp']);
    expect(r.of('place:discover').map((e) => e.id)).toContain('camp');
    // walk out along the beach (north-west): still camp until 13 + 4 m
    const dir = new Vector3(-1, 0, 1).normalize();
    const at = (d: number) => r.stand(CAMP.x + dir.x * d, CAMP.z + dir.z * d);
    at(15); at(14); at(16); at(15.5);
    expect(r.sys.place?.id).toBe('camp');
    at(19);
    expect(r.sys.place?.id).toBe('driftwood');
    at(16); // inside driftwood, outside camp: no flap back
    expect(r.sys.place?.id).toBe('driftwood');
    at(12); // into the smaller place
    expect(r.of('place:enter').map((e) => e.id)).toEqual(['camp', 'driftwood', 'camp']);
  });

  it('changes layer and fires deep:arrived on the Dry Deep floor', () => {
    const r = rig();
    r.stand(CAMP.x, CAMP.z);
    r.stand(-80, 95, 0, -100);
    expect(r.p.pos.y).toBeLessThan(-150);
    expect(r.of('layer:change')).toEqual([{ from: 'surface', to: 'deep' }]);
    expect(r.sys.layer).toBe('deep');
    expect(r.sys.place?.id).toBe('lanternroot');
    expect(r.triggers('deep:arrived')).toBe(1);
    r.p.teleport(r.p.pos.x + 1, r.p.pos.y + 3, r.p.pos.z); // hop around: no repeat
    r.run(1);
    expect(r.triggers('deep:arrived')).toBe(1);
  });

  it('tide:low once per low water', () => {
    const r = rig();
    r.stand(CAMP.x, CAMP.z);
    r.run(0.2);
    expect(r.triggers('tide:low')).toBe(0);
    r.env.tidePhase = 0.5;
    r.run(0.5);
    expect(r.triggers('tide:low')).toBe(1);
    r.run(0.5);
    expect(r.triggers('tide:low')).toBe(1);
    r.env.tidePhase = 0.05;
    r.run(0.1);
    r.env.tidePhase = 0.5;
    r.run(0.1);
    expect(r.triggers('tide:low')).toBe(2);
  });

  it('wreck:entered on foot at low tide, wreck:escaped once clear', () => {
    const r = rig();
    r.env.tidePhase = 0.5; r.env.rate = 0;
    r.stand(-172, 52);
    expect(r.triggers('wreck:entered')).toBe(1);
    expect(r.triggers('wreck:escaped')).toBe(0);
    r.stand(-131, 74);
    expect(r.triggers('wreck:escaped')).toBe(1);
  });

  it('summit:reached in the caldera, trench:entered under water', () => {
    const r = rig();
    r.stand(213, 5);
    expect(r.p.pos.y).toBeGreaterThan(195);
    expect(r.triggers('summit:reached')).toBe(1);
    r.p.teleport(160, -30, 165);
    r.run(0.3);
    expect(r.p.submerged).toBe(true);
    expect(r.triggers('trench:entered')).toBe(1);
  });
});

describe('breath', () => {
  it('drains under water, warns at 25%, drowns at zero, refills at the surface', () => {
    const r = rig();
    r.float(-14, 64, 7);
    expect(r.p.submerged).toBe(true);
    const max = r.sys.breathMax;
    const b0 = r.sys.breath;
    expect(b0).toBeGreaterThan(max - 0.3);
    r.run(5);
    expect(r.sys.breath).toBeCloseTo(b0 - 5, 3);
    const hp0 = r.progress.sheet.hp;
    r.run(max - 5 + 2.2);
    expect(r.of('toast').filter((t) => t.kind === 'warn').length).toBe(1);
    expect(r.sys.breath).toBe(0);
    const drown = r.of('player:damaged').filter((d) => d.kind === 'drown');
    expect(drown.length).toBe(2);
    expect(r.progress.sheet.hp).toBeLessThan(hp0);
    expect(r.of('sfx').filter((s) => s.name === 'gasp').length).toBeGreaterThanOrEqual(2);
    r.float(-14, 64);
    expect(r.p.submerged).toBe(false);
    r.run(SYSTEMS_TUNING.breathRefill + 0.1);
    expect(r.sys.breath).toBeCloseTo(max, 3);
  });

  it('bubbleweed refills, the breather removes the limit', () => {
    const r = rig();
    r.float(-14, 64, 7);
    r.run(6);
    r.progress.give('bubbleweed', 1);
    expect(r.sys.potionId).toBe('coconut');
    r.run(4);
    expect(r.sys.potionId).toBe('bubbleweed'); // low breath: the quick slot offers air
    expect(r.sys.potion()).toBe(true);
    expect(r.sys.breath).toBeCloseTo(r.sys.breathMax, 3);
    r.progress.give('breather');
    r.run(30);
    expect(r.sys.breath).toBe(r.sys.breathMax);
    expect(r.of('player:damaged').length).toBe(0);
  });

  it('the Trench crushes you deep down without the Pressure Lamp', () => {
    const r = rig();
    r.progress.give('breather');
    r.p.teleport(160, -60, 165);
    r.run(2);
    expect(r.sys.crushing).toBe(false);
    r.p.teleport(160, -120, 165);
    r.run(2.1);
    expect(r.sys.crushing).toBe(true);
    const crush = r.of('player:damaged').filter((d) => d.kind === 'crush');
    expect(crush.length).toBe(2);
    expect(r.of('toast').filter((t) => /Pressure Lamp/.test(t.text)).length).toBe(1);
    r.progress.give('pressureLamp');
    r.run(3);
    expect(r.sys.crushing).toBe(false);
    expect(r.of('player:damaged').filter((d) => d.kind === 'crush').length).toBe(2);
  });
});

describe('regen', () => {
  it('slow regen after 6 s of calm, none in combat, fast by the campfire', () => {
    const r = rig();
    r.stand(-77, 100);
    const s = r.progress.sheet;
    s.hp = s.maxHp * 0.5;
    r.run(5);
    expect(s.hp).toBeCloseTo(s.maxHp * 0.5, 3);
    r.run(2);
    expect(s.hp).toBeGreaterThan(s.maxHp * 0.505);
    // damage resets the clock
    r.p.takeDamage(1, 'slash');
    const hp1 = s.hp;
    r.run(5);
    expect(s.hp).toBeCloseTo(hp1, 3);
    // combat blocks it
    r.combat.inCombat = true;
    r.run(8);
    expect(s.hp).toBeCloseTo(hp1, 3);
    r.combat.inCombat = false;
    // the campfire
    r.stand(-70, 102);
    s.hp = s.maxHp * 0.2;
    r.run(1);
    expect(r.sys.resting).toBe(true);
    expect(s.hp).toBeGreaterThan(s.maxHp * 0.33);
  });
});

describe('death and respawn', () => {
  it('dies, waits, respawns at the safe place with full health and a peace window', () => {
    const r = rig();
    r.stand(-90, 110);
    r.p.takeDamage(1e6, 'slash');
    expect(r.sys.dead).toBe(true);
    expect(r.sys.prompt).toBe(null);
    r.run(3);
    expect(r.sys.deathT).toBeCloseTo(3, 1);
    expect(r.sys.respawnIn).toBeCloseTo(3, 1);
    expect(r.p.alive).toBe(false);
    r.run(3.1);
    expect(r.sys.dead).toBe(false);
    expect(r.p.alive).toBe(true);
    const sp = r.quests.respawnPoint();
    expect(Math.hypot(r.p.pos.x - sp.x, r.p.pos.z - sp.z)).toBeLessThan(1);
    expect(r.progress.sheet.hp).toBe(r.progress.sheet.maxHp);
    expect(r.combat.peace).toEqual([3]);
    expect(r.of('player:respawn').length).toBe(1);
  });

  it('coaches the roll: once at the first big wind-up, and again after falling to a boss', () => {
    const r = rig();
    r.stand(-90, 110);
    r.run(0.1);
    const tele = (dx: number, duration: number) => r.bus.emit('enemy:telegraph', { id: 1, attackId: 'pinch', shape: { kind: 'circle', r: 2 }, pos: r.p.pos.clone().setX(r.p.pos.x + dx), yaw: 0, duration, follow: false });
    const tips = () => r.of('toast').filter((t) => /Roll clear/.test(t.text)).length;
    tele(30, 0.8); // someone else's problem
    tele(1, 0.2);  // too quick to be worth words
    expect(tips()).toBe(0);
    tele(1, 0.8);
    tele(1, 0.8);
    expect(tips()).toBe(1);
    expect(r.quests.flag('tip_dodge')).toBe(true);
    // falling in a boss fight: the wake-up line is the tip
    r.bus.emit('boss:end', { defId: 'rustjaw', won: false });
    r.p.takeDamage(1e6, 'slash');
    r.sys.respawn();
    expect(r.of('toast').some((t) => /roll through the big swings/.test(t.text))).toBe(true);
    expect(r.of('toast').some((t) => /a little sore/.test(t.text))).toBe(false);
    // falling anywhere else: the usual line
    r.run(5);
    r.p.takeDamage(1e6, 'slash');
    expect(r.sys.dead).toBe(true);
    r.sys.respawn();
    expect(r.of('toast').some((t) => /a little sore/.test(t.text))).toBe(true);
  });

  it('death closes an open conversation (review P5)', () => {
    const r = rig();
    r.stand(-90, 110);
    expect(r.quests.talk('nana')).not.toBeNull();
    expect(r.quests.dialog).not.toBeNull();
    r.p.takeDamage(1e6, 'slash');
    expect(r.sys.dead).toBe(true);
    expect(r.quests.dialog).toBeNull();
    expect(r.of('dialog:close').length).toBe(1);
  });

  it('the HUD button respawns at once; respawn() is a no-op when alive', () => {
    const r = rig();
    r.stand(-90, 110);
    expect(r.sys.respawn()).toBe(false);
    r.p.takeDamage(1e6, 'slash');
    r.run(0.5);
    expect(r.sys.respawn()).toBe(true);
    expect(r.p.alive).toBe(true);
  });
});

describe('interaction', () => {
  it('talks to the NPC in reach, none while a dialog is open', () => {
    const r = rig();
    r.stand(-71, 98.6, 0);
    expect(r.sys.prompt).toMatchObject({ kind: 'talk', id: 'nana', verb: 'Talk', label: 'Nana Koa' });
    expect(r.sys.interact()).toBe(true);
    expect(r.quests.dialog?.npcId).toBe('nana');
    r.run(0.1);
    expect(r.sys.prompt).toBe(null);
  });

  it('prefers what the player faces', () => {
    const r = rig();
    r.stand(-68.5, 100, -Math.PI / 2);
    expect(r.sys.prompt?.id).toBe('nana');
    r.p.yaw = Math.PI / 2;
    r.run(DT);
    expect(r.sys.prompt?.id).toBe('pip');
  });

  it('uses interactables with their own prompt text', () => {
    const r = rig();
    r.stand(-64, 106.9, 0);
    expect(r.sys.prompt).toMatchObject({ kind: 'use', id: 'sign_camp', verb: 'Read', label: 'Sign' });
    expect(r.sys.interact()).toBe(true);
    expect(r.of('interact').map((e) => e.id)).toContain('sign_camp');
  });

  it('a bell with no clapper can be tried, and says why', () => {
    const r = rig();
    r.stand(71, 105, -Math.PI / 2);
    expect(r.sys.prompt).toMatchObject({ kind: 'use', id: 'bell_atoll', verb: 'Ring' });
    r.sys.interact();
    expect(r.of('toast').map((e) => e.text)).toContain('The bell has no clapper. Keeper Fitch might have one.');
    expect(r.of('interact').map((e) => e.id)).not.toContain('bell_atoll');
  });
});

describe('the boat', () => {
  it('appears at the camp dock with the boat item; board, sail (rider glued to the seat), disembark', () => {
    const r = rig();
    r.run(DT);
    expect(r.sys.boat).toBe(null);
    r.progress.give('boat');
    r.run(DT);
    const b = r.sys.boat!;
    expect(b).not.toBe(null);
    expect(Math.hypot(b.pos.x - SYSTEMS_TUNING.boatHome.x, b.pos.z - SYSTEMS_TUNING.boatHome.z)).toBeLessThan(3);
    r.run(1);
    r.float(b.pos.x - 2.2 * Math.cos(b.yaw), b.pos.z + 2.2 * Math.sin(b.yaw), 1.35, b.yaw - Math.PI / 2);
    expect(r.sys.prompt).toMatchObject({ kind: 'board', verb: 'Board' });
    expect(r.sys.interact()).toBe(true);
    expect(r.p.mode).toBe('sail');
    expect(r.sys.sailing).toBe(true);
    expect(r.triggers('boat:launched')).toBe(1);
    const start = b.pos.clone();
    const seat = new Vector3();
    let worst = 0;
    r.sys.boatInput.throttle = 1;
    r.run(3, () => { worst = Math.max(worst, b.seat(seat).distanceTo(r.p.pos)); });
    expect(worst).toBeLessThan(1e-6);
    expect(b.pos.distanceTo(start)).toBeGreaterThan(5);
    expect(r.sys.prompt?.kind).toBe('disembark');
    expect(r.sys.interact()).toBe(true);
    expect(r.p.mode).not.toBe('sail');
    expect(r.sys.sailing).toBe(false);
    expect(r.sys.boatInput.throttle).toBe(0);
  });

  // STORYRUN finding 2: at low water the end of Port Barnacle's pier stands 5.4 m over the sea, and the
  // whistle wanted you within 4 m of it, so a phone player at the quay had no way to call the boat
  it('whistles the Sandpiper to the end of Port Barnacle\'s pier at low water, and boards by dropping in', () => {
    const port = buildSites(T).find((s) => s.name === 'port')!;
    physics.addMesh(port.collision!.getAttribute('position').array as Float32Array, null);
    physics.sync();
    const r = rig();
    r.progress.give('boat');
    r.env.tidePhase = 0.5; r.env.rate = 0;
    r.run(DT);
    r.stand(9, -171.5, Math.PI, 4);
    expect(r.p.pos.y - r.world.sea.level).toBeGreaterThan(4.5);
    const b = r.sys.boat!;
    expect(r.sys.whistle()).toBe(true);
    expect(Math.hypot(b.pos.x - 9, b.pos.z + 171.5)).toBeLessThanOrEqual(SYSTEMS_TUNING.whistleRange);
    // walk the pier to where she lies alongside: she can be boarded from the planks above
    let near = Infinity;
    for (let z = -184; z <= -170; z += 0.5) near = Math.min(near, Math.hypot(b.pos.x - 9, b.pos.z - z));
    expect(near).toBeLessThan(3.6);
    expect(b.canBoardFrom(new Vector3(9, r.p.pos.y, Math.max(-184, Math.min(-170, b.pos.z))))).toBe(true);
    // the lookout is still too high, and says so
    r.stand(-93, 80);
    expect(r.sys.whistle()).toBe(false);
    expect(r.of('toast').some((t) => /Too high/.test(t.text))).toBe(true);
  });

  it('big sail, whistle, canDive, and re-summon after dying at sea', () => {
    const r = rig();
    expect(r.sys.whistle()).toBe(false);
    expect(r.of('toast').some((t) => /don't have a boat/.test(t.text))).toBe(true);
    r.progress.give('boat');
    r.progress.give('bigSail');
    r.run(DT);
    const b = r.sys.boat!;
    expect(b.bigSail).toBe(true);
    // whistle from open water, far from the dock
    r.float(-10, 80);
    expect(r.sys.whistle()).toBe(true);
    expect(Math.hypot(b.pos.x + 10, b.pos.z - 80)).toBeLessThanOrEqual(SYSTEMS_TUNING.whistleRange);
    expect(r.of('sfx').some((s) => s.name === 'whistle')).toBe(true);
    // not from the lookout
    r.stand(-93, 80);
    const before = b.pos.clone();
    expect(r.sys.whistle()).toBe(false);
    expect(b.pos.distanceTo(before)).toBeLessThan(0.01);
    // diving bell predicate
    b.place(-10, 80);
    r.p.mount(b);
    r.run(DT);
    expect(r.sys.sailing).toBe(true);
    expect(r.sys.canDive).toBe(false);
    r.progress.give('divingBell');
    expect(r.sys.canDive).toBe(true);
    b.place(-30, 60); // over the shelf
    expect(r.sys.canDive).toBe(false);
    // die at sea: the boat waits by the respawn point
    b.place(-10, 80);
    r.run(DT);
    r.p.takeDamage(1e6, 'slash');
    expect(r.sys.respawn()).toBe(true);
    const sp = r.quests.respawnPoint();
    expect(Math.hypot(b.pos.x - sp.x, b.pos.z - sp.z)).toBeLessThan(42);
  });

  it('steerToward turns the bow toward the stick', () => {
    const r = rig();
    r.progress.give('boat');
    r.run(DT);
    const b = r.sys.boat!;
    b.yaw = 0;
    r.sys.steerToward(1, 0, false); // stick east (+x): yaw should increase -> steer < 0
    expect(r.sys.boatInput.steer).toBeLessThan(0);
    expect(r.sys.boatInput.throttle).toBeGreaterThan(0.2);
    r.sys.steerToward(0, 1, true);
    expect(r.sys.boatInput.steer).toBeCloseTo(0, 5);
    expect(r.sys.boatInput.throttle).toBeCloseTo(1, 5);
    r.sys.steerToward(0, 0, false);
    expect(r.sys.boatInput.throttle).toBe(0);
  });
});

describe('quick potion', () => {
  it('never wastes at full hp, coconut when badly hurt, fish when scratched', () => {
    const r = rig();
    r.stand(-90, 110);
    const s = r.progress.sheet;
    expect(r.sys.potionId).toBe('coconut');
    expect(r.sys.potionCount).toBe(3);
    expect(r.sys.potion()).toBe(false);
    expect(r.progress.count('coconut')).toBe(3);
    s.hp = s.maxHp * 0.3;
    expect(r.sys.potion()).toBe(true);
    expect(r.progress.count('coconut')).toBe(2);
    r.run(1.5);
    r.progress.give('grilledFish', 2);
    s.hp = s.maxHp * 0.8;
    r.run(DT);
    expect(r.sys.potionId).toBe('grilledFish');
    // healing waits 4 s after the coconut
    expect(r.sys.potion()).toBe(false);
    r.run(2.8);
    s.hp = s.maxHp * 0.8;
    expect(r.sys.potion()).toBe(true);
    expect(r.progress.count('grilledFish')).toBe(1);
    expect(r.progress.count('coconut')).toBe(2);
  });
});

describe('save and load', () => {
  it('round-trips progress, quests, position, clock and boat', () => {
    const r = rig();
    r.progress.give('boat');
    r.progress.give('pearl', 5);
    r.progress.addDollars(123);
    r.stand(-90, 110, 1.2);
    r.env.tidePhase = 0.2; r.env.dayPhase = 0.6;
    r.sys.boat!.place(-10, 80, 0.5);
    expect(r.sys.save()).toBe(true);
    const blob = JSON.parse(r.storage.getItem(SAVE_KEY)!);
    expect(blob.v).toBe(SAVE_VERSION);
    expect(blob.world).toBe(r.sys.stamp);
    const disc = r.quests.discovered('driftwood');

    r.progress.take('pearl', 5);
    r.progress.give('mantaWhistle');
    r.env.tidePhase = 0.9;
    r.stand(CAMP.x, CAMP.z);
    r.sys.boat!.place(-40, 140);

    expect(r.sys.load()).toBe(true);
    expect(r.progress.count('pearl')).toBe(5);
    expect(r.progress.has('mantaWhistle')).toBe(false);
    expect(r.progress.sheet.dollars).toBe(123);
    expect(r.quests.discovered('driftwood')).toBe(disc);
    expect(r.env.tidePhase).toBeCloseTo(0.2, 5);
    expect(r.env.dayPhase).toBeCloseTo(0.6, 5);
    expect(Math.hypot(r.p.pos.x + 90, r.p.pos.z - 110)).toBeLessThan(0.1);
    expect(r.p.yaw).toBeCloseTo(1.2, 5);
    expect(Math.hypot(r.sys.boat!.pos.x + 10, r.sys.boat!.pos.z - 80)).toBeLessThan(0.01);
    r.run(0.5);
    expect(r.p.mode).toBe('ground');
  });

  it('rejects missing, corrupt and foreign saves; reset clears', () => {
    const r = rig();
    expect(r.sys.load()).toBe(false);
    r.storage.setItem(SAVE_KEY, '{not json');
    expect(r.sys.load()).toBe(false);
    r.storage.setItem(SAVE_KEY, JSON.stringify({ v: 99, progress: {}, quests: {} }));
    expect(r.sys.load()).toBe(false);
    r.storage.setItem(SAVE_KEY, 'null');
    expect(r.sys.load()).toBe(false);
    // garbage fields inside a blob fall back to safe defaults
    r.storage.setItem(SAVE_KEY, JSON.stringify({ v: SAVE_VERSION, progress: { junk: true }, quests: { quests: 5 }, player: { x: 'a' }, env: { tidePhase: NaN }, boat: 7 }));
    expect(r.sys.load()).toBe(true);
    const sp = r.quests.respawnPoint();
    expect(Math.hypot(r.p.pos.x - sp.x, r.p.pos.z - sp.z)).toBeLessThan(0.1);
    r.sys.reset();
    expect(r.sys.hasSave()).toBe(false);
    // throwing storage never escapes
    const bad = new Systems({ world: r.world, physics, bus: new EventBus(), player: r.p, progress: r.progress, combat: r.combat as unknown as CombatApi, quests: r.quests,
      storage: { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } } });
    expect(bad.save()).toBe(false);
    expect(bad.load()).toBe(false);
    expect(() => bad.reset()).not.toThrow();
  });

  it('autosaves on the save event and every 30 s out of combat', () => {
    const r = rig();
    r.stand(-90, 110);
    expect(r.sys.hasSave()).toBe(false);
    r.bus.emit('save', {});
    r.run(DT);
    expect(r.sys.hasSave()).toBe(true);
    r.sys.reset();
    r.combat.inCombat = true;
    r.run(31);
    expect(r.sys.hasSave()).toBe(false);
    r.combat.inCombat = false;
    r.run(DT);
    expect(r.sys.hasSave()).toBe(true);
  });
});

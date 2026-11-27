// Headless combat harness: a real GameWorld + EventBus with tiny mock player / progress / quests.
// Used by tests/combat*.test.ts; also handy for balance scripts (npx tsx).

import { Vector3 } from 'three';
import type { DamageKind, EventName, PlayerApi, PlayerMode, ProgressApi, QuestApi, SimContext, SimEvents } from '../api';
import { EventBus } from '../bus';
import { GameWorld } from '../../world/world';
import { playerAttack, playerMaxHp } from '../../data/balance';
import { rng } from '../../world/noise';
import { createCombat, type Combat } from './index';

export class MockPlayer implements PlayerApi {
  readonly pos = new Vector3();
  readonly vel = new Vector3();
  yaw = 0;
  radius = 0.4;
  height = 1.8;
  mode: PlayerMode = 'ground';
  alive = true;
  invulnerable = false;
  submerged = false;
  aiming = false;
  hp = 1e9;
  /** never dies when true (perf / boss bots) */
  immortal = true;
  taken: { amount: number; kind: DamageKind; id?: number; t: number }[] = [];
  pushes = 0;
  rooted = 0;
  clock = () => 0;

  aimPoint(out: Vector3): Vector3 { return out.set(this.pos.x, this.pos.y + 1.2, this.pos.z); }
  takeDamage(amount: number, kind: DamageKind, src?: { id?: number; pos?: Vector3; knockback?: number }): number {
    if (!this.alive) return 0;
    if (this.invulnerable) return 0;
    this.taken.push({ amount, kind, id: src?.id, t: this.clock() });
    this.hp -= amount;
    if (this.hp <= 0 && !this.immortal) { this.alive = false; this.mode = 'dead'; }
    return amount;
  }
  push(vx: number, vy: number, vz: number): void { this.pushes++; this.vel.x += vx; this.vel.y += vy; this.vel.z += vz; }
  root(seconds: number): void { this.rooted = Math.max(this.rooted, seconds); }
  teleport(x: number, y: number, z: number, yaw?: number): void { this.pos.set(x, y, z); if (yaw !== undefined) this.yaw = yaw; }
}

export function mockProgress(level: number, critChance = 0): ProgressApi {
  const sheet = {
    level, xp: 0, xpNext: 100, hp: playerMaxHp(level), maxHp: playerMaxHp(level), attack: playerAttack(level), armor: 0,
    critChance, critMult: 1.6, moveMult: 1, swimMult: 1, breathMax: 20, dollars: 0,
  };
  const p: Partial<ProgressApi> = {
    sheet, buffs: [], melee: 'driftSword', ranged: null, charms: [null, null], swordTier: 0,
    step() {}, count: () => 0, has: () => false, give() {}, take: () => false, addDollars() {}, spend: () => false, addXp() {},
    inventory: () => [], equip: () => false, ownedWeapons: () => [], weaponPower: () => 1, mitigate: (r) => r, heal() {}, consume: () => false,
    restore() {}, shop: () => [], buy: () => false, sellPrice: () => 0, sell: () => false, serialize: () => ({}), deserialize() {},
  };
  return p as ProgressApi;
}

export function mockQuests(): QuestApi {
  const q: Partial<QuestApi> = {
    step() {}, quests: () => [], tracked: () => null, track() {}, flag: () => false, setFlag() {}, npcs: [], talk: () => null, choose: () => null,
    dialog: null, interactables: [], use() {}, bounties: () => [], claimBounty: () => false, happening: null,
    collected: () => ({ found: 0, total: 0 }), discovered: () => false, respawnPoint: () => ({ x: 0, y: 0, z: 0, yaw: 0 }), serialize: () => ({}), deserialize() {},
  };
  return q as QuestApi;
}

export interface Logged { name: EventName; e: unknown; t: number }

export interface Sim {
  world: GameWorld;
  bus: EventBus;
  player: MockPlayer;
  progress: ProgressApi;
  combat: Combat;
  ctx: SimContext;
  log: Logged[];
  t: number;
  step(seconds: number, dt?: number, each?: () => void): void;
  events<K extends EventName>(name: K): SimEvents[K][];
}

const LOGGED: EventName[] = [
  'hit', 'enemy:spawn', 'enemy:aggro', 'enemy:telegraph', 'enemy:attack', 'enemy:death', 'enemy:remove',
  'boss:start', 'boss:phase', 'boss:end', 'projectile:spawn', 'projectile:hit', 'aoe', 'trigger',
];

export function makeSim(opts: { level?: number; seed?: number; log?: boolean; world?: GameWorld } = {}): Sim {
  const world = opts.world ?? new GameWorld();
  const bus = new EventBus();
  const player = new MockPlayer();
  const progress = mockProgress(opts.level ?? 5);
  const ctx = { bus, world, player, progress, quests: mockQuests(), combat: null as unknown, rand: rng(opts.seed ?? 1) } as SimContext;
  const combat = createCombat(ctx) as Combat;
  ctx.combat = combat;
  const sim: Sim = {
    world, bus, player, progress, combat, ctx, log: [], t: 0,
    step(seconds, dt = 1 / 60, each) {
      const n = Math.round(seconds / dt);
      for (let i = 0; i < n; i++) {
        world.env.step(dt);
        combat.step(dt);
        sim.t += dt;
        each?.();
      }
    },
    events(name) { return sim.log.filter((l) => l.name === name).map((l) => l.e) as never; },
  };
  player.clock = () => sim.t;
  if (opts.log !== false) for (const n of LOGGED) bus.on(n, (e) => sim.log.push({ name: n, e, t: sim.t }));
  return sim;
}

/** Freeze the world clock at a pleasant high-tide noon (no nocturnal spawns, no low tide). */
export function calmWorld(w: GameWorld): void {
  w.env.dayPhase = 0.3;
  w.env.tidePhase = 0.05;
  w.env.rate = 0;
}

/** Set the tide fully low and hold it. */
export function lowTide(w: GameWorld): void {
  w.env.tidePhase = 0.5;
  w.env.rate = 0;
}

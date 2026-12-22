// Test-only helpers: mocks for player/progress/combat and a conversation driver.
// Imported by tests/quests*.test.ts; nothing in the game imports this.

import { snap } from './positions';
import { Vector3 } from 'three';
import type { CombatApi, DialogView, EnemyState, PlayerApi, PlayerMode, ProgressApi, SimContext, SimEvents, EventName } from '../api';
import { EventBus } from '../bus';
import type { ItemId } from '../../data/items';
import type { EnemyId } from '../../data/roster';
import { PLACES, type PlaceId } from '../../world/layout';
import type { GameWorld } from '../../world/world';
import { ENCOUNTERS, encounterTag } from './encounters';
import { createQuests } from './index';
import type { QuestSystem } from './engine';

export interface MockProgress {
  level: number;
  dollars: number;
  xp: number;
  restored: number;
  inv: Map<string, number>;
}

export function mockProgress(bus: EventBus, start?: Partial<MockProgress>): ProgressApi & { m: MockProgress } {
  const m: MockProgress = { level: 1, dollars: 0, xp: 0, restored: 0, inv: new Map(), ...start };
  const sheet = {
    get level() { return m.level; }, xp: 0, xpNext: 100, hp: 100, maxHp: 100, attack: 10, armor: 0, critChance: 0, critMult: 1.5,
    moveMult: 1, swimMult: 1, breathMax: 20, get dollars() { return m.dollars; },
  };
  const api = {
    m, sheet, buffs: [],
    step() {},
    count: (id: ItemId) => m.inv.get(id) ?? 0,
    has: (id: ItemId) => (m.inv.get(id) ?? 0) > 0,
    give(id: ItemId, count = 1) { m.inv.set(id, (m.inv.get(id) ?? 0) + count); bus.emit('item:gain', { id, count }); },
    take(id: ItemId, count = 1) {
      const have = m.inv.get(id) ?? 0;
      if (have < count) return false;
      m.inv.set(id, have - count);
      bus.emit('item:lose', { id, count });
      return true;
    },
    addDollars(n: number) { m.dollars += n; },
    spend(n: number) { if (m.dollars < n) return false; m.dollars -= n; return true; },
    addXp(n: number) { m.xp += n; },
    inventory: () => [...m.inv].map(([id, count]) => ({ id: id as ItemId, count })),
    melee: 'driftSword', ranged: null, charms: [null, null], equip: () => true, ownedWeapons: () => [], swordTier: 0, weaponPower: () => 1,
    mitigate: (n: number) => n, heal() {}, consume: () => false, restore() { m.restored++; },
    shop: () => [], buy: () => false, sellPrice: () => 0, sell: () => false, serialize: () => ({}), deserialize() {},
  };
  return api as unknown as ProgressApi & { m: MockProgress };
}

export interface MockPlayer { pos: Vector3; mode: PlayerMode; alive: boolean }

export function mockPlayer(): PlayerApi & MockPlayer {
  const p = {
    pos: new Vector3(-70, 2.4, 103), vel: new Vector3(), yaw: 0, radius: 0.4, height: 1.8, mode: 'ground' as PlayerMode,
    alive: true, invulnerable: false, submerged: false, aiming: false,
    aimPoint: (out: Vector3) => out.copy(p.pos), takeDamage: () => 0, push() {}, root() {}, teleport(x: number, y: number, z: number) { p.pos.set(x, y, z); },
  };
  return p as unknown as PlayerApi & MockPlayer;
}

export interface Spawned { id: number; defId: EnemyId; x: number; y: number; z: number; tag?: string; level?: number; rare?: boolean }

export function mockCombat(): CombatApi & { spawned: Spawned[]; cleared: string[] } {
  let next = 1;
  const spawned: Spawned[] = [];
  const cleared: string[] = [];
  const c = {
    enemies: [], projectiles: [], inCombat: false, activeBoss: null, spawned, cleared,
    step() {}, get: () => undefined,
    spawn(defId: EnemyId, x: number, y: number, z: number, opts?: { tag?: string; level?: number; rare?: boolean }) {
      const s = { id: next++, defId, x, y, z, tag: opts?.tag, level: opts?.level, rare: opts?.rare };
      spawned.push(s);
      return { id: s.id, defId, pos: new Vector3(x, y, z) } as unknown as EnemyState;
    },
    clearTag(tag: string) { cleared.push(tag); },
    setPeace() {},
  };
  return c as unknown as CombatApi & { spawned: Spawned[]; cleared: string[] };
}

/** Simple seeded rng (mulberry32). */
export function rng(seed = 7): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Harness {
  ctx: SimContext;
  bus: EventBus;
  q: QuestSystem;
  progress: ProgressApi & { m: MockProgress };
  player: PlayerApi & MockPlayer;
  combat: CombatApi & { spawned: Spawned[]; cleared: string[] };
  events: { name: EventName; e: unknown }[];
  pages: DialogView[];
  /** events of one kind, in order */
  of<K extends EventName>(name: K): SimEvents[K][];
  kill(defId: EnemyId, opts?: { place?: PlaceId; rare?: boolean; id?: number; pos?: Vector3 }): void;
  converse(npcId: string, prefer?: string[]): DialogView[];
  /** walk up to one of the main quest's own fights and beat every wave of it; returns how many foes fell */
  win(id: string): number;
  step(seconds: number, dt?: number): void;
}

export function harness(world: GameWorld, start?: Partial<MockProgress>): Harness {
  const bus = new EventBus();
  const progress = mockProgress(bus, start);
  const player = mockPlayer();
  const combat = mockCombat();
  const ctx = { bus, world, player, progress, combat, quests: null as unknown, rand: rng(11) } as SimContext;
  const events: { name: EventName; e: unknown }[] = [];
  const origEmit = bus.emit.bind(bus);
  bus.emit = <K extends EventName>(name: K, e: SimEvents[K]) => { events.push({ name, e }); origEmit(name, e); };
  const q = createQuests(ctx);
  ctx.quests = q;
  const pages: DialogView[] = [];
  let killId = 100000;
  const h: Harness = {
    ctx, bus, q, progress, player, combat, events, pages,
    of: <K extends EventName>(name: K) => events.filter((x) => x.name === name).map((x) => x.e as SimEvents[K]),
    kill(defId, opts = {}) {
      let pos = opts.pos;
      if (!pos) {
        const pl = opts.place ? PLACES.find((p) => p.id === opts.place) : undefined;
        pos = pl ? new Vector3(pl.x, pl.layer === 'deep' ? -200 : pl.layer === 'sea' ? -30 : 5, pl.z) : new Vector3(0, 5, 0);
      }
      bus.emit('enemy:death', { id: opts.id ?? killId++, defId, pos, level: 5, rare: !!opts.rare, elite: false, boss: false });
    },
    converse(npcId, prefer = ['turnin', 'accept']) {
      const seen: DialogView[] = [];
      let v = q.talk(npcId);
      for (let n = 0; v && n < 60; n++) {
        seen.push(v);
        pages.push(v);
        let i = v.options.findIndex((o) => o.kind && prefer.includes(o.kind));
        if (i < 0) i = v.options.findIndex((o) => o.kind !== 'bye' && o.kind !== 'shop');
        if (i < 0) i = 0;
        v = q.choose(i);
      }
      return seen;
    },
    win(id) {
      const def = ENCOUNTERS.find((e) => e.id === id)!, tag = encounterTag(id), dead = new Set<number>();
      if (def.spot) snap(world, def.spot, player.pos);
      else if (def.at) player.pos.copy(q.interactables.find((i) => i.id === def.at)!.pos);
      const over = () => events.some((x) => x.name === 'trigger' && (x.e as { id: string }).id === `${id}:beaten`);
      for (let n = 0; n < 80 && !over(); n++) {
        q.step(0.25);
        for (const s of combat.spawned) if (s.tag === tag && !dead.has(s.id)) { dead.add(s.id); h.kill(s.defId, { id: s.id, pos: new Vector3(s.x, s.y, s.z) }); }
      }
      return dead.size;
    },
    step(seconds, dt = 0.25) { for (let t = 0; t < seconds; t += dt) q.step(dt); },
  };
  q.step(0.016);
  return h;
}

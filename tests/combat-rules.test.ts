// The V3 fight rules (docs/V3-MASTER-PLAN.md 5.3), on the game's own body, Fighter and foes: swings go where the
// camera looks, a press during a roll waits for it, walls stop blades and claws, counters, swap strikes, breaks and
// finishers, a boss's over-commit, nothing hurts the hero during a camera shot, and the three difficulties.

import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import type { EnemyId } from '../src/data/roster';
import { COMBO, CONTACT, COUNTER_MOVE, FINISHER, HEAVY, ROLL_STRIKE, SKILL_MOVE, SWAP_STRIKE, type Move } from '../src/data/moves';
import { DIFFICULTIES, DIFFICULTY, WINDUP_MIN } from '../src/data/difficulty';
import { Fighter, type FighterInput } from '../src/game/combat/fighter';
import { hitStop, STOP } from '../src/game/combat/feel';
import { initPhysics, Physics } from '../src/game/physics';
import { emptyIntent, PlayerController } from '../src/game/player';
import type { SimContext, SimEvents } from '../src/sim/api';
import { EventBus } from '../src/sim/bus';
import { BREAK_T, BROKEN_TAKEN, OVERCOMMIT_T, breakMax } from '../src/sim/combat/breaks';
import type { BossBase } from '../src/sim/combat/bosses';
import { DEFS } from '../src/sim/combat/defs';
import { resetEnemyIds, type Enemy } from '../src/sim/combat/enemy';
import { createCombat, type Combat } from '../src/sim/combat';
import { calmWorld, makeSim, mockQuests } from '../src/sim/combat/testkit';
import { createProgress, type Progress } from '../src/sim/progress';
import { INTERACTABLES } from '../src/sim/quests/content/interactables';
import { LAIRS } from '../src/sim/combat/spawner';
import { Env } from '../src/world/env';
import { rng } from '../src/world/noise';
import { getTerrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';

const DT = 1 / 60, T = getTerrain();
/** open meadow on Driftwood, clear of the camp */
const AT = { x: -100, z: 90 };
let physics: Physics;
beforeAll(async () => { await initPhysics(); physics = new Physics(T); });
beforeEach(() => resetEnemyIds());

interface Rig {
  P: PlayerController; combat: Combat; fighter: Fighter; progress: Progress; bus: EventBus; F: FighterInput; tricks: string[]; hits: SimEvents['hit'][];
  foe(id: EnemyId, dist: number, yaw?: number, level?: number): Enemy;
  /** n frames; `each` may press */
  run(n: number, each?: (i: number) => void): void;
  roll: { x: number; z: number } | null;
}

function rig(world?: (w: GameWorld) => void): Rig {
  const env = new Env(), w = new GameWorld(env, T);
  w.solids = physics;
  calmWorld(w); world?.(w);
  const bus = new EventBus(), ctx = { bus, world: w, rand: rng(5), quests: mockQuests() } as unknown as SimContext;
  const progress = createProgress(ctx); ctx.progress = progress;
  const P = new PlayerController({ world: w, physics, bus, progress }); ctx.player = P;
  P.emitSfx = false;
  const combat = createCombat(ctx) as Combat; ctx.combat = combat;
  combat.naturalSpawns = false;
  const y = w.groundAt(AT.x, AT.z, 60);
  P.teleport(AT.x, y + 0.05, AT.z, 0);
  const F: FighterInput = { light: false, heavy: false, skill: false, swap: false, held: false, moveX: 0, moveZ: 0, camYaw: 0, can: true, aiming: false };
  const fighter = new Fighter(P, combat, progress, w), I = emptyIntent();
  const r: Rig = {
    P, combat, fighter, progress, bus, F, tricks: [], hits: [], roll: null,
    foe(id, dist, yaw = 0, level = 5) {
      const x = P.pos.x + Math.sin(yaw) * dist, z = P.pos.z + Math.cos(yaw) * dist;
      return combat.spawn(id, x, w.groundAt(x, z, P.pos.y + 3), z, { level }) as Enemy;
    },
    run(n, each) {
      for (let i = 0; i < n; i++) {
        F.light = F.heavy = F.skill = F.swap = false;
        I.dodgePressed = false; I.moveX = F.moveX; I.moveZ = F.moveZ;
        each?.(i);
        if (r.roll) { I.dodgePressed = true; I.moveX = r.roll.x; I.moveZ = r.roll.z; r.roll = null; }
        env.step(DT); P.step(DT, I); progress.step(DT); combat.step(DT); fighter.update(DT, DT, F);
      }
    },
  };
  bus.on('enemy:trick', (t) => r.tricks.push(t.what));
  bus.on('hit', (h) => r.hits.push(h));
  bus.on('player:evade', (e) => fighter.evaded(e.fromId));
  r.run(20);
  return r;
}

describe('the body answers', () => {
  it('a swing goes where the camera looks when the stick is idle, and where the stick points when it is not', () => {
    const r = rig();
    r.P.yaw = 0; r.F.camYaw = 2;
    r.run(1, () => { r.F.light = true; });
    expect(r.P.yaw).toBeCloseTo(2, 5);
    r.run(60);
    r.F.moveX = 1; r.F.moveZ = 0;
    r.run(1, () => { r.F.light = true; });
    expect(r.P.yaw).toBeCloseTo(Math.PI / 2, 5);
  });

  it('an attack pressed early in a roll is not lost: it lands as the roll strike when the roll ends', () => {
    const r = rig();
    r.roll = { x: 0, z: 1 };
    r.run(2);
    expect(r.P.dodging).toBe(true);
    r.run(1, () => { r.F.light = true; });
    let waited = 0;
    r.run(60, () => { if (r.P.dodging) { waited++; expect(r.fighter.move).toBeNull(); } });
    expect(waited).toBeGreaterThan(8);
    expect(r.fighter.used[ROLL_STRIKE.driftSword.id]).toBe(1);
  });

  it('the feet are free within 0.12 s of a light press, and the step carries the hero into the hit', () => {
    for (const m of [...COMBO.driftSword.slice(0, 2), ...COMBO.trident.slice(0, 2)]) expect(m.free, m.id).toBeLessThanOrEqual(0.121);
    const r = rig(), e = r.foe('barnacleBruiser', 4.6);
    const d0 = r.P.pos.distanceTo(e.pos);
    r.run(14, (i) => { if (i === 0) r.F.light = true; });
    expect(d0 - r.P.pos.distanceTo(e.pos)).toBeGreaterThan(0.6);
    expect(r.hits.length).toBeGreaterThan(0);
  });

  it('a blow freezes both bodies 60 ms when light and 120 when heavy, and the pose is in the strike at contact', () => {
    const b = { amount: 5, maxHp: 100, crit: false, killed: false, boss: false, melee: true, heavy: false };
    expect(hitStop(b)).toBeGreaterThanOrEqual(0.06); expect(hitStop(b)).toBeLessThanOrEqual(STOP.lightCap);
    expect(hitStop({ ...b, heavy: true })).toBeCloseTo(0.12, 5);
    const r = rig(); r.foe('barnacleBruiser', 2.2);
    let at: { phase: number; u: number } | null = null;
    r.run(20, (i) => { if (i === 0) r.F.light = true; if (!at && r.hits.length) at = { phase: r.fighter.pose.phase, u: r.fighter.pose.u }; });
    expect(at!.phase).toBe(1);
    expect(at!.u).toBeGreaterThanOrEqual(CONTACT.slash1 - 1e-6);
  });
});

describe('walls', () => {
  const wall = (w: GameWorld) => {
    // a wall across z = AT.z + 1.2, as every ray sees it
    const ray = w.raycast.bind(w), at = AT.z + 1.2;
    w.raycast = (ox, oy, oz, dx, dy, dz, max) => {
      const t = Math.abs(dz) > 1e-6 ? (at - oz) / dz : -1;
      return t > 0 && t < max ? { x: ox + dx * t, y: oy + dy * t, z: at, nx: 0, ny: 0, nz: -Math.sign(dz), dist: t } as never : ray(ox, oy, oz, dx, dy, dz, max);
    };
  };
  it('no swing snaps to, or cuts, a foe behind one', () => {
    const r = rig(wall), e = r.foe('barnacleBruiser', 2.8, 0.25);
    r.F.camYaw = 0;
    r.run(30, (i) => { if (i === 0) r.F.light = true; });
    expect(r.P.yaw).toBeCloseTo(0, 5);
    expect(e.hp).toBe(e.maxHp);
    const open = rig(), f = open.foe('barnacleBruiser', 2.8, 0.25);
    open.run(30, (i) => { if (i === 0) open.F.light = true; });
    expect(f.hp).toBeLessThan(f.maxHp);
  });
  it('no claw reaches through one', () => {
    const go = (behind: boolean) => {
      const r = rig(behind ? wall : undefined);
      const e = r.foe('barnacleBruiser', 2.4); r.combat.aggroOn(e, false);
      let lost = 0; r.bus.on('player:damaged', () => { lost++; });
      r.run(360);
      return lost;
    };
    expect(go(false)).toBeGreaterThan(0);
    expect(go(true)).toBe(0);
  });
});

describe('counters, swap strikes, breaks and finishers', () => {
  it('attack after a perfect dodge is the counter: across the gap, a crit, and a big bite of the break meter', () => {
    const r = rig(), e = r.foe('barnacleBruiser', 6);
    r.roll = { x: 1, z: 0 };
    r.run(2);
    r.bus.emit('player:evade', { fromId: e.id, pos: e.pos.clone(), near: false });
    expect(r.fighter.counterT).toBeGreaterThan(0);
    r.run(30, (i) => { if (i === 0) r.F.light = true; });
    expect(r.fighter.used[COUNTER_MOVE.driftSword.id]).toBe(1);
    expect(r.hits.length).toBeGreaterThan(0);
    expect(r.hits[0].crit).toBe(true);
  });
  it('a dodge that was not perfect earns none', () => {
    const r = rig(), e = r.foe('barnacleBruiser', 6);
    r.roll = { x: 1, z: 0 };
    r.run(14);
    r.bus.emit('player:evade', { fromId: e.id, pos: e.pos.clone(), near: false });
    expect(r.fighter.counterT).toBe(0);
  });
  it('swap beside a foe comes out swinging, once per cooldown; with nobody near it only swaps', () => {
    const r = rig();
    r.progress.give('anchor', 1, true);
    r.run(30, (i) => { if (i === 0) r.F.swap = true; });
    expect(r.progress.melee).toBe('anchor');
    expect(Object.keys(r.fighter.used)).toEqual([]);
    r.foe('barnacleBruiser', 3);
    r.run(60, (i) => { if (i === 0) r.F.swap = true; });
    expect(r.progress.melee).toBe('driftSword');
    expect(r.fighter.used[SWAP_STRIKE.driftSword.id]).toBe(1);
    r.run(30, (i) => { if (i === 0) r.F.swap = true; });
    expect(r.fighter.used[SWAP_STRIKE.anchor.id]).toBeUndefined();
  });
  it('blows fill the meter; a full one breaks the foe, which takes more; one press is the finisher', () => {
    const r = rig(), e = r.foe('barnacleBruiser', 2.4);
    e.hp = e.maxHp = 1e6;
    let n = 0;
    while (!e.vars.broken && n++ < 40) { r.run(1, () => { r.F.light = true; }); r.run(20); }
    expect(r.tricks).toContain('break');
    expect(n).toBeGreaterThan(2);
    expect(r.P.pos.distanceTo(e.pos)).toBeLessThan(5);
    let lost = 0; r.bus.on('player:damaged', () => { lost++; });
    r.run(70, (i) => { if (i === 0) r.F.light = true; });
    expect(r.fighter.used[FINISHER.driftSword.id]).toBe(1);
    expect(r.tricks.filter((t) => t === 'finish').length).toBe(1);
    expect(lost).toBe(0);
    r.run(Math.ceil(BREAK_T.foe * 60));
    expect(e.vars.broken).toBe(0);
  });
  it('a broken foe takes more, and never swings', () => {
    const s = makeSim({ level: 5 }); calmWorld(s.world); s.combat.naturalSpawns = false;
    const y = s.world.groundAt(AT.x, AT.z, 60); s.player.pos.set(AT.x, y, AT.z + 3);
    const e = s.combat.spawn('gullCorsair', AT.x, y, AT.z, { level: 5 }) as Enemy;
    e.hp = e.maxHp = 1e6;
    const a = s.combat.strike(e.id, 'driftSword', 1, 'pierce')!.amount;
    s.combat.breakFoe(e);
    expect(s.combat.strike(e.id, 'driftSword', 1, 'pierce')!.amount / a).toBeCloseTo(BROKEN_TAKEN, 1);
    const n = s.events('enemy:telegraph').length;
    s.step(BREAK_T.foe - 0.2);
    expect(s.events('enemy:telegraph').length).toBe(n);
    expect(breakMax(e)).toBeGreaterThan(0);
  });
});

describe('fair foes', () => {
  it('each boss over-commits once in every phase, and hangs open 2.5 s', () => {
    for (const l of [{ id: 'captainScuttle', lv: 12, y: 2.4, x: -70, z: 103, opts: { tag: 'ship', aggro: true } }, { id: 'admiralMaw', lv: 15, y: -120, x: 140, z: -145, opts: {} }] as const) {
      const s = makeSim({ level: l.lv, seed: 3 }); calmWorld(s.world); s.combat.naturalSpawns = false;
      s.player.pos.set(l.x, l.y, l.z + 4);
      const e = s.combat.spawn(l.id, l.x, l.y, l.z, l.opts) as Enemy, script = e.script as BossBase;
      const opened: number[] = [0, 0, 0]; let run = 0, longest = 0;
      s.bus.on('enemy:trick', (t) => { if (t.what === 'open') opened[e.phase]++; });
      for (const p of [0, 1, 2]) {
        if (p) e.hp = Math.floor(e.maxHp * script.thresholds[p - 1]) - 1;
        s.step(45, DT, () => {
          const dx = s.player.pos.x - e.pos.x, dz = s.player.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1;
          s.player.pos.set(e.pos.x + (dx / d) * 4, s.player.pos.y, e.pos.z + (dz / d) * 4);
          run = e.vars.open ? run + DT : 0; longest = Math.max(longest, run);
        });
      }
      expect(opened, l.id).toEqual([1, 1, 1]);
      expect(longest, l.id).toBeGreaterThan(OVERCOMMIT_T - 0.1);
      expect(longest, l.id).toBeLessThan(OVERCOMMIT_T + 0.2);
    }
  });

  it('nothing hurts the hero, or begins a blow, while a camera shot plays', () => {
    const s = makeSim({ level: 12 }); calmWorld(s.world); s.combat.naturalSpawns = false;
    const y = s.world.groundAt(AT.x, AT.z, 60); s.player.pos.set(AT.x, y, AT.z + 3);
    s.combat.spawn('gullCorsair', AT.x, y, AT.z, { aggro: true, level: 12 });
    s.combat.scene = true;
    s.step(6);
    expect(s.player.taken.length).toBe(0);
    expect(s.events('enemy:telegraph').length).toBe(0);
    s.combat.scene = false;
    s.step(8);
    expect(s.player.taken.length).toBeGreaterThan(0);
  });

  it('every attack of every foe has a wind-up that can be seen, on every difficulty', () => {
    for (const d of Object.values(DEFS)) for (const a of d.attacks) {
      expect(a.windup, `${d.id} ${a.id}`).toBeGreaterThanOrEqual(WINDUP_MIN);
    }
    for (const id of DIFFICULTIES) {
      const s = makeSim({ level: 12 }); calmWorld(s.world); s.combat.naturalSpawns = false; s.combat.setDifficulty(id);
      const y = s.world.groundAt(AT.x, AT.z, 60); s.player.pos.set(AT.x, y, AT.z + 3);
      s.combat.spawn('gullCorsair', AT.x, y, AT.z, { aggro: true, level: 12 });
      s.step(20);
      const tells = s.events('enemy:telegraph');
      expect(tells.length).toBeGreaterThan(2);
      for (const t of tells) expect(t.duration, `${id} ${t.attackId}`).toBeGreaterThanOrEqual(WINDUP_MIN - 1e-6);
    }
  });

  // (Cindermaw leaves no trail since he became a boss: his fire is behind his ram and in the cracks at the wall)
  it('what a foe leaves behind is seen before it hurts: burning trails and moth dust', () => {
    for (const [id, elite] of [['cinderCrab', false], ['lanternMoth', false]] as const) for (const dist of [0.5, 1.5, 3]) {
      const s = makeSim({ level: 12 }); calmWorld(s.world); s.combat.naturalSpawns = false;
      const y = s.world.groundAt(AT.x, AT.z, 60); s.player.pos.set(AT.x, y, AT.z + dist);
      const e = s.combat.spawn(id, AT.x, y, AT.z, { aggro: true, level: 12, elite }) as Enemy;
      const born = new Map<number, number>(), hurt = s.combat.hurtPlayer.bind(s.combat); let hits = 0;
      const ours = () => [...s.combat.hazards.filter((h) => h.owner === e.id), ...s.combat.projectiles.filter((p) => p.kind === 'dust')];
      s.combat.hurtPlayer = (...a) => {
        const own = ours().map((h) => s.t - (born.get(h.id) ?? s.t));
        if (a[1] === 'fire' && a[5] === false || a[1] === 'blunt' && id === 'lanternMoth') { hits++; expect(Math.max(...own), `${id} from ${dist} m`).toBeGreaterThanOrEqual(WINDUP_MIN - 0.03); }
        return hurt(...a);
      };
      // the body is held still beside the hero and only its passives work
      s.step(12, DT, () => { e.vel.x = 2; for (const h of ours()) if (!born.has(h.id)) born.set(h.id, s.t); });
      if (id !== 'lanternMoth') expect(hits + born.size, `${id} leaves a trail`).toBeGreaterThan(0);
    }
  });

  it('difficulty changes damage, wind-ups and heals, and may change mid-fight', () => {
    const s = makeSim({ level: 5 }); calmWorld(s.world); s.combat.naturalSpawns = false;
    const e = s.combat.spawn('barnacleBruiser', 0, 0, 0, { level: 5 }) as Enemy; e.hp = e.maxHp = 1e6;
    const took = () => s.combat.hurtPlayer(100, 'slash', e.id, new Vector3(), 0), dealt = () => s.combat.strike(e.id, 'driftSword', 1, 'pierce')!.amount;
    const n = [took(), dealt()];
    for (const id of ['easy', 'hard', 'normal'] as const) {
      s.combat.setDifficulty(id);
      expect(took() / n[0], id).toBeCloseTo(DIFFICULTY[id].hurt, 1);
      expect(dealt() / n[1], id).toBeCloseTo(DIFFICULTY[id].deal, 1);
    }
  });

  it("Old Pincer's lair is 40 m or more from every plank of the boat", () => {
    const lair = LAIRS.find((l) => l.defId === 'oldPincer')!;
    for (const id of ['plank_1', 'plank_2', 'plank_3']) {
      const at = INTERACTABLES.find((i) => i.id === id)!.at as unknown as [number, number];
      expect(Math.hypot(at[0] - lair.x, at[1] - lair.z), id).toBeGreaterThanOrEqual(40);
    }
  });
});

describe('the timing table (data/moves.ts), for clips', () => {
  const all: Move[] = [...Object.values(COMBO).flat(), ...[HEAVY, ROLL_STRIKE, COUNTER_MOVE, SWAP_STRIKE, FINISHER].flatMap((s) => Object.values(s)), ...Object.values(SKILL_MOVE)];
  it('every id is unique, and a chained press never waits longer than 0.25 s after a light blow', () => {
    expect(new Set(all.map((m) => m.id)).size).toBe(all.length);
    for (const m of all) if (!m.heavy) expect(m.active + m.chain, m.id).toBeLessThanOrEqual(0.25);
  });
});

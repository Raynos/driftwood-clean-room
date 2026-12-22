import { beforeAll, describe, expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { initPhysics, Physics, STEP_UP } from '../src/game/physics';
import { emptyIntent, PlayerController, PLAYER_TUNING, UNSTICK, type PlayerEvent, type PlayerIntent } from '../src/game/player';
import { EventBus } from '../src/sim/bus';
import type { EventName, SimContext } from '../src/sim/api';
import { createProgress, type Progress } from '../src/sim/progress';
import { Env } from '../src/world/env';
import { CEIL } from '../src/world/layout';
import { getTerrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';

const DT = 1 / 60;
const T = getTerrain();
let physics: Physics;

beforeAll(async () => {
  await initPhysics();
  physics = new Physics(T);
});

interface Rig {
  p: PlayerController;
  world: GameWorld;
  env: Env;
  bus: EventBus;
  progress: Progress;
  events: PlayerEvent[];
  bus_log: { name: EventName; e: any }[];
  run(seconds: number, intent?: Partial<PlayerIntent> | ((t: number) => Partial<PlayerIntent>), until?: () => boolean): number;
  has(type: PlayerEvent['type']): boolean;
}

function rig(): Rig {
  const env = new Env();
  env.tidePhase = 0; // high tide (+1.0), fair weather
  const world = new GameWorld(env, T);
  world.solids = physics;
  const bus = new EventBus();
  const bus_log: { name: EventName; e: any }[] = [];
  const emit = bus.emit.bind(bus);
  bus.emit = (name, e) => { bus_log.push({ name, e }); emit(name, e); };
  const ctx = { bus, combat: { inCombat: false }, player: { submerged: false }, world, quests: {}, rand: Math.random } as unknown as SimContext;
  const progress = createProgress(ctx);
  ctx.progress = progress;
  const p = new PlayerController({ world, physics, bus, progress });
  const events: PlayerEvent[] = [];
  p.onEvent.push((e) => events.push(e));
  let t = 0;
  const r: Rig = {
    p, world, env, bus, progress, events, bus_log,
    run(seconds, intent = {}, until) {
      const n = Math.round(seconds / DT);
      for (let i = 0; i < n; i++) {
        const it = { ...emptyIntent(), ...(typeof intent === 'function' ? intent(t) : intent) };
        env.step(DT);
        physics.update(DT);
        p.step(DT, it);
        t += DT;
        if (until?.()) return (i + 1) * DT;
      }
      return n * DT;
    },
    has: (type) => events.some((e) => e.type === type),
  };
  return r;
}

const CAMP = { x: -70, z: 103 };
const campY = () => T.upperAt(CAMP.x, CAMP.z);

function standAt(r: Rig, x: number, z: number, yaw = 0) {
  r.p.teleport(x, physics.groundAt(x, z, 300)! + 0.05, z, yaw);
  r.run(0.5);
  expect(r.p.grounded).toBe(true);
}

describe('ground', () => {
  it('stands still on the camp beach for 5 s', () => {
    const r = rig();
    r.p.teleport(CAMP.x, campY() + 0.05, CAMP.z);
    r.run(0.3);
    const start = r.p.pos.clone();
    for (let i = 0; i < 50; i++) {
      r.run(0.1);
      expect(r.p.grounded).toBe(true);
    }
    expect(r.p.mode).toBe('ground');
    expect(Math.hypot(r.p.pos.x - start.x, r.p.pos.z - start.z)).toBeLessThan(0.005);
    expect(Math.abs(r.p.pos.y - campY())).toBeLessThan(0.06);
    expect(r.p.anim.state).toBe('idle');
  });

  it('runs at 6.5 m/s with snappy accel and a short stop', () => {
    const r = rig();
    standAt(r, -77, 103);
    // time to 95% of run speed
    const tAccel = r.run(1, { moveX: 1 }, () => r.p.anim.speed >= 6.5 * 0.95);
    expect(tAccel).toBeLessThan(0.15);
    r.run(0.4, { moveX: 1 });
    expect(r.p.anim.speed).toBeCloseTo(6.5, 1);
    expect(r.p.anim.state).toBe('run');
    expect(Math.abs(r.p.yaw - Math.PI / 2)).toBeLessThan(0.01);
    const x0 = r.p.pos.x;
    const tStop = r.run(1, {}, () => r.p.anim.speed < 0.01);
    expect(tStop).toBeLessThan(0.2);
    expect(r.p.pos.x - x0).toBeLessThan(0.6);
    expect(r.p.pos.x - x0).toBeGreaterThan(0.3);
    // sprint
    standAt(r, -78, 100);
    r.run(0.6, { moveZ: 1, sprint: true });
    expect(r.p.anim.speed).toBeCloseTo(9.5, 1);
    expect(r.p.anim.state).toBe('sprint');
  });

  it('turns facing toward the move direction at ~14 rad/s', () => {
    const r = rig();
    standAt(r, CAMP.x, CAMP.z, 0);
    r.run(DT * 6, { moveX: -0.001, moveZ: -1 }); // turn ~180 degrees
    const turned = Math.abs(r.p.yaw);
    expect(turned).toBeGreaterThan(14 * DT * 6 - 0.05);
    expect(turned).toBeLessThan(14 * DT * 6 + 0.05);
  });

  it('walking into a steep cliff does not climb it', () => {
    const r = rig();
    // Emberpeak's spiral trail: flat shelf with a ~50 m wall on the uphill side
    const x = 198.1, z = 27.8, a = 2.4;
    standAt(r, x, z);
    const y0 = r.p.pos.y;
    r.run(4, { moveX: Math.sin(a), moveZ: Math.cos(a), sprint: true });
    expect(r.p.pos.y).toBeLessThan(y0 + 2.5);
    r.run(2, { moveX: Math.sin(a), moveZ: Math.cos(a), jumpPressed: true, jumpHeld: true });
    expect(r.p.pos.y).toBeLessThan(y0 + 4);
  });
});

describe('air', () => {
  it('jumps to a ~1.6 m apex with ~0.61 s airtime; release cuts height', () => {
    const r = rig();
    standAt(r, CAMP.x, CAMP.z);
    const y0 = r.p.pos.y;
    let apex = y0, air = 0, left = false;
    r.run(0.02, { jumpPressed: true, jumpHeld: true });
    const t = r.run(2, { jumpHeld: true }, () => {
      apex = Math.max(apex, r.p.pos.y);
      if (!r.p.grounded) left = true;
      return left && r.p.grounded;
    });
    air = t + 0.02;
    expect(r.has('jump')).toBe(true);
    expect(apex - y0).toBeGreaterThan(1.5);
    expect(apex - y0).toBeLessThan(1.7);
    expect(air).toBeGreaterThan(0.55);
    expect(air).toBeLessThan(0.68);
    expect(r.has('land')).toBe(true);
  });

  it('a tapped jump is lower than a held one', () => {
    const r = rig();
    standAt(r, CAMP.x, CAMP.z);
    const y0 = r.p.pos.y;
    let apex = y0;
    r.run(DT, { jumpPressed: true, jumpHeld: true });
    r.run(1, {}, () => { apex = Math.max(apex, r.p.pos.y); return r.p.grounded; });
    expect(apex - y0).toBeLessThan(1.0);
    expect(apex - y0).toBeGreaterThan(0.5);
  });

  it('double jump adds ~1.2 m once', () => {
    const r = rig();
    standAt(r, CAMP.x, CAMP.z);
    const y0 = r.p.pos.y;
    r.run(DT, { jumpPressed: true, jumpHeld: true });
    r.run(1, { jumpHeld: true }, () => r.p.vel.y <= 0);
    const yA = r.p.pos.y;
    r.run(DT, { jumpPressed: true, jumpHeld: true });
    expect(r.has('doubleJump')).toBe(true);
    expect(r.p.anim.state).toBe('doubleJump');
    let apex = yA;
    r.run(1, { jumpHeld: true }, () => { apex = Math.max(apex, r.p.pos.y); return r.p.vel.y < 0; });
    expect(apex - yA).toBeGreaterThan(1.1);
    expect(apex - yA).toBeLessThan(1.3);
    expect(apex - y0).toBeGreaterThan(2.6);
    // no third jump
    const n = r.events.filter((e) => e.type === 'jump' || e.type === 'doubleJump').length;
    r.run(DT, { jumpPressed: true, jumpHeld: true });
    expect(r.events.filter((e) => e.type === 'jump' || e.type === 'doubleJump').length).toBe(n);
    r.run(2, {}, () => r.p.grounded);
    expect(r.has('land')).toBe(true);
  });

  it('coyote time lets you jump just after walking off a ledge', () => {
    const r = rig();
    const g = campY();
    const box = physics.addBox(-72, g + 1, 103, 2, 1, 2);
    const runOff = (delay: number) => {
      r.events.length = 0;
      r.p.teleport(-73, g + 2.1, 103, Math.PI / 2);
      r.run(0.3);
      expect(r.p.grounded).toBe(true);
      r.run(2, { moveX: 1 }, () => !r.p.grounded);
      r.run(delay, { moveX: 1 });
      r.run(DT, { moveX: 1, jumpPressed: true, jumpHeld: true });
      return r.events.find((e) => e.type === 'jump' || e.type === 'doubleJump')?.type;
    };
    expect(runOff(0.05)).toBe('jump');
    expect(runOff(0.2)).toBe('doubleJump');
    physics.remove(box);
  });

  it('jump buffer fires a jump on landing if pressed shortly before', () => {
    const r = rig();
    const buffered = (lead: number) => {
      standAt(r, CAMP.x, CAMP.z);
      r.events.length = 0;
      // jump + double jump, then press again `lead` seconds before touching down
      r.run(DT, { jumpPressed: true, jumpHeld: true });
      r.run(1, { jumpHeld: true }, () => r.p.vel.y <= 0);
      r.run(DT, { jumpPressed: true, jumpHeld: true });
      const y0 = campY();
      // predict touchdown: fall from current height at 42 m/s^2
      r.run(3, { jumpHeld: true }, () => {
        const v = -r.p.vel.y, h = r.p.pos.y - y0;
        if (v <= 0) return false;
        const tLand = (-v + Math.sqrt(v * v + 2 * 42 * h)) / 42;
        return tLand <= lead;
      });
      r.run(DT, { jumpPressed: true, jumpHeld: true });
      r.run(lead + 0.1, { jumpHeld: true });
      return r.events.filter((e) => e.type === 'jump').length;
    };
    expect(buffered(0.08)).toBe(2);
    expect(buffered(0.25)).toBe(1);
  });

  it('a 40 m/s fall onto terrain does not tunnel and lands softly (no damage)', () => {
    const r = rig();
    const hp = r.progress.sheet.hp;
    r.p.teleport(CAMP.x, 160, CAMP.z);
    r.run(8, {}, () => r.p.grounded);
    expect(r.p.grounded).toBe(true);
    expect(Math.abs(r.p.pos.y - campY())).toBeLessThan(0.1);
    expect(r.p.anim.landImpact).toBeGreaterThan(38);
    expect(r.progress.sheet.hp).toBe(hp);
    // the same onto a slope at an angle
    r.p.teleport(-96, 120, 71);
    r.p.push(8, -40, 3);
    r.run(6, {}, () => r.p.grounded);
    expect(r.p.pos.y).toBeGreaterThan(T.groundAt(r.p.pos.x, r.p.pos.z, r.p.pos.y) - 0.1);
  });

  it('dodge rolls 5.5 m in 0.42 s with 0.3 s of i-frames and a 0.7 s cooldown', () => {
    const r = rig();
    standAt(r, -75, 103, Math.PI / 2);
    const x0 = r.p.pos.x;
    r.run(DT, { moveX: 1, dodgePressed: true });
    expect(r.has('dodge')).toBe(true);
    expect(r.p.invulnerable).toBe(true);
    r.run(0.2 - DT, { moveX: 1 });
    expect(r.p.invulnerable).toBe(true);
    expect(r.p.takeDamage(10, 'slash', { pos: new Vector3(-80, 0, 103) })).toBe(0);
    r.run(0.15, { moveX: 1 });
    expect(r.p.invulnerable).toBe(false);
    expect(r.p.anim.state).toBe('roll');
    r.run(0.07, { moveX: 1 });
    const d = r.p.pos.x - x0;
    expect(d).toBeGreaterThan(5.2);
    expect(d).toBeLessThan(5.8);
    // cooldown: at 0.5 s nothing, after 0.7 s a new roll
    r.events.length = 0;
    r.run(0.08, {});
    r.run(DT, { dodgePressed: true });
    expect(r.has('dodge')).toBe(false);
    r.run(0.2, {});
    r.run(DT, { dodgePressed: true });
    expect(r.has('dodge')).toBe(true);
  });

  it('a roll down a steep hillside slows to keep the drop small, and stops at a ledge (ROLL_SLOPE)', () => {
    // the meadow's west face above camp falls 0.5 to 0.9 m per metre: a flat-ground roll would go 5.5 m and ~4 m down
    const r = rig();
    standAt(r, -98, 84, 0);
    let x0 = r.p.pos.x, z0 = r.p.pos.z, y0 = r.p.pos.y;
    r.run(DT, { moveZ: 1, dodgePressed: true });
    expect(r.has('dodge')).toBe(true);
    r.run(0.45, {});
    const run = Math.hypot(r.p.pos.x - x0, r.p.pos.z - z0);
    expect(run).toBeGreaterThan(1.5);
    expect(run).toBeLessThan(4);
    expect(y0 - r.p.pos.y).toBeLessThan(2.6);
    // Lighthouse Rock's rim: level for a metre, then 3 m down; the roll stops at the edge
    const q = rig();
    standAt(q, -130, -142, -Math.PI / 2);
    x0 = q.p.pos.x; z0 = q.p.pos.z; y0 = q.p.pos.y;
    q.run(DT, { moveX: -1, dodgePressed: true });
    expect(q.has('dodge')).toBe(true);
    q.run(0.45, {});
    expect(Math.hypot(q.p.pos.x - x0, q.p.pos.z - z0)).toBeLessThan(1.8);
    expect(y0 - q.p.pos.y).toBeLessThan(0.6);
    expect(q.p.grounded).toBe(true);
  });

  it('a swing plants the feet, but a roll or a jump still gets out of it; a web root holds', () => {
    const r = rig();
    standAt(r, -75, 103, Math.PI / 2);
    // planted: the stick does nothing...
    r.p.plant(0.4);
    const x0 = r.p.pos.x;
    r.run(0.1, { moveX: 1 });
    expect(Math.abs(r.p.pos.x - x0)).toBeLessThan(0.01);
    // ...a roll comes out at once, aimed by the stick
    r.run(DT, { moveX: 1, dodgePressed: true });
    expect(r.has('dodge')).toBe(true);
    expect(r.p.dodging).toBe(true);
    expect(r.p.invulnerable).toBe(true);
    r.run(0.5, { moveX: 1 });
    expect(r.p.pos.x - x0).toBeGreaterThan(5);
    // a jump cancels a swing too
    r.run(0.5, {});
    r.p.plant(0.4);
    r.run(DT, { jumpPressed: true, jumpHeld: true });
    r.run(0.1, { jumpHeld: true });
    expect(r.p.mode).toBe('air');
    r.run(1.2, {});
    // rooted (webs): no roll
    r.events.length = 0;
    r.p.root(0.4);
    r.run(DT, { moveX: 1, dodgePressed: true });
    r.run(0.1, { moveX: 1 });
    expect(r.has('dodge')).toBe(false);
  });

  it('a roll pressed just before the cooldown ends still comes out', () => {
    const r = rig();
    standAt(r, -75, 103, Math.PI / 2);
    r.run(DT, { moveX: 1, dodgePressed: true });
    r.run(0.6 - DT, { moveX: 1 });
    r.events.length = 0;
    r.run(DT, { moveX: 1, dodgePressed: true }); // 0.6 s in: 0.1 s early
    expect(r.has('dodge')).toBe(false);
    r.run(0.12, { moveX: 1 });
    expect(r.has('dodge')).toBe(true);
  });

  it('air dash works once per airtime', () => {
    const r = rig();
    standAt(r, -76, 103, Math.PI / 2);
    r.run(DT, { jumpPressed: true, jumpHeld: true });
    r.run(0.15, { jumpHeld: true });
    r.run(DT, { moveX: 1, dodgePressed: true });
    expect(r.has('airDash')).toBe(true);
    r.run(0.75, { moveX: 1 });
    r.events.length = 0;
    if (!r.p.grounded) {
      r.run(DT, { moveX: 1, dodgePressed: true });
      expect(r.has('airDash')).toBe(false);
    }
  });
});

describe('water', () => {
  it('walking from the camp into the sea wades, then swims and floats at the surface', () => {
    const r = rig();
    standAt(r, CAMP.x, CAMP.z);
    const states = new Set<string>();
    const dir = { moveX: Math.SQRT1_2, moveZ: Math.SQRT1_2 };
    r.run(12, dir, () => { states.add(r.p.anim.state); return r.p.mode === 'swim'; });
    expect(states.has('wade')).toBe(true);
    expect(r.p.mode).toBe('swim');
    expect(r.has('enterWater')).toBe(true);
    r.run(2, dir);
    expect(r.p.anim.state).toBe('swim');
    expect(r.p.anim.speed).toBeGreaterThan(3.8);
    expect(r.p.anim.speed).toBeLessThan(4.5);
    // float: the head rides the animated surface
    for (let i = 0; i < 30; i++) {
      r.run(0.1);
      const s = r.world.sea.surfaceAt(r.p.pos.x, r.p.pos.z);
      expect(Math.abs(r.p.pos.y - (s - PLAYER_TUNING.floatDepth))).toBeLessThan(0.3);
      expect(r.p.submerged).toBe(false);
    }
    expect(r.p.anim.state).toBe('swimIdle');
    // and back out onto the beach
    r.run(15, { moveX: -Math.SQRT1_2, moveZ: -Math.SQRT1_2 }, () => r.p.mode === 'ground' && r.p.anim.waterDepth <= 0);
    expect(r.p.mode).toBe('ground');
  });

  it('dives and resurfaces', () => {
    const r = rig();
    r.p.teleport(-40, 0, 140);
    r.run(1);
    expect(r.p.mode).toBe('swim');
    expect(r.p.underwater).toBe(false);
    r.run(1.5, { vertical: -1 });
    expect(r.p.underwater).toBe(true);
    expect(r.p.submerged).toBe(true);
    expect(r.has('dive')).toBe(true);
    const s = r.world.sea.surfaceAt(r.p.pos.x, r.p.pos.z);
    expect(r.p.pos.y).toBeLessThan(s - 5);
    expect(['dive', 'diveIdle']).toContain(r.p.anim.state);
    // swim along the camera: looking down and pushing forward goes deeper
    const y1 = r.p.pos.y;
    r.run(1, { moveZ: 1, camYaw: 0, camPitch: -0.8 });
    expect(r.p.pos.y).toBeLessThan(y1 - 2);
    r.run(10, { vertical: 1 }, () => !r.p.underwater);
    expect(r.p.underwater).toBe(false);
    expect(r.has('surface')).toBe(true);
    r.run(1.5);
    expect(r.p.submerged).toBe(false);
    // looking steeply down while swimming forward dives too
    r.run(0.5, { moveZ: 1, camPitch: -0.9 });
    expect(r.p.underwater).toBe(true);
  });

  it('dodge in water is a swim dash', () => {
    const r = rig();
    r.p.teleport(-40, 0, 140);
    r.run(1.5);
    const x0 = r.p.pos.x;
    r.run(DT, { moveX: 1, dodgePressed: true });
    expect(r.has('swimDash')).toBe(true);
    expect(r.p.invulnerable).toBe(true);
    r.run(0.42 - DT, { moveX: 1 });
    const d = r.p.pos.x - x0;
    expect(d).toBeGreaterThan(3.8);
    expect(d).toBeLessThan(4.6);
    expect(r.p.mode).toBe('swim');
    // under water it dashes in 3D along the swim direction
    r.run(1.5, { vertical: -1 });
    const y0 = r.p.pos.y;
    r.run(0.8);
    r.run(DT, { vertical: -1, dodgePressed: true });
    r.run(0.4, { vertical: -1 });
    expect(r.p.pos.y).toBeLessThan(y0 - 3);
  });

  it('breach hop jumps out of the water', () => {
    const r = rig();
    r.p.teleport(-40, 0, 140);
    r.run(1.5);
    r.run(DT, { jumpPressed: true, jumpHeld: true });
    expect(r.has('breach')).toBe(true);
    let apex = -99;
    r.run(1, {}, () => { apex = Math.max(apex, r.p.pos.y); return r.p.vel.y < 0; });
    expect(apex - r.world.sea.surfaceAt(r.p.pos.x, r.p.pos.z)).toBeGreaterThan(0.4);
    r.run(2);
    expect(r.p.mode).toBe('swim');
  });

  it('a high drop into the sea splashes and carries down a little', () => {
    const r = rig();
    r.p.teleport(-40, 25, 140);
    let minY = 99;
    r.run(2.5, {}, () => r.p.mode === 'swim');
    const splash = r.events.find((e) => e.type === 'splash');
    expect(splash).toBeDefined();
    expect(splash!.strength).toBeGreaterThan(15);
    expect(r.bus_log.some((l) => l.name === 'sfx' && l.e.name === 'splash_big')).toBe(true);
    r.run(4, {}, () => { minY = Math.min(minY, r.p.pos.y); return false; });
    expect(minY).toBeLessThan(-2.5);
    expect(minY).toBeGreaterThan(-8);
    expect(r.p.underwater).toBe(false);
  });
});

describe('the Dry Deep', () => {
  it('falling through the open-sea ceiling becomes a glide and lands softly', () => {
    const r = rig();
    const x = 40, z = 20;
    expect(T.upperAt(x, z)).toBe(-Infinity);
    r.p.teleport(x, CEIL + 3, z);
    r.run(0.2);
    expect(r.p.mode).toBe('swim');
    expect(r.p.underwater).toBe(true);
    r.run(5, { vertical: -1 }, () => r.p.gliding);
    expect(r.p.gliding).toBe(true);
    expect(r.has('glideStart')).toBe(true);
    let maxFall = 0, maxH = 0;
    r.run(30, (t) => ({ moveX: t % 6 < 3 ? 1 : 0 }), () => {
      maxFall = Math.max(maxFall, -r.p.vel.y);
      maxH = Math.max(maxH, r.p.anim.speed);
      if (r.p.gliding) expect(r.p.anim.state).toBe('glide');
      return r.p.grounded;
    });
    expect(r.p.grounded).toBe(true);
    expect(maxFall).toBeLessThan(9.6);
    expect(maxH).toBeGreaterThan(9.5);
    expect(maxH).toBeLessThan(10.5);
    expect(r.p.anim.landImpact).toBeLessThan(9.6);
    expect(r.p.gliding).toBe(false);
    expect(Math.abs(r.p.pos.y - T.lowerAt(r.p.pos.x, r.p.pos.z))).toBeLessThan(0.1);
  });

  it('dodge cancels the glide into a fast dive', () => {
    const r = rig();
    r.p.teleport(40, CEIL + 1, 20);
    r.run(5, { vertical: -1 }, () => r.p.gliding);
    r.run(0.5);
    r.run(DT, { dodgePressed: true });
    expect(r.p.glideDiving).toBe(true);
    expect(r.has('glideDive')).toBe(true);
    r.run(1);
    expect(r.p.vel.y).toBeLessThan(-29);
    r.run(10, {}, () => r.p.grounded);
    expect(r.p.grounded).toBe(true);
  });

  it('an updraft lifts the player from the floor back into the sea', () => {
    const r = rig();
    const x = 40, z = 20, floor = T.lowerAt(x, z);
    r.p.teleport(x, floor + 0.5, z);
    r.run(0.5);
    expect(r.p.grounded).toBe(true);
    const u1 = r.p.addUpdraft({ x, z, r: 4, y0: floor - 2, y1: CEIL + 6 });
    r.run(0.3);
    expect(r.p.inUpdraft).toBe(true);
    expect(r.has('updraftEnter')).toBe(true);
    expect(r.p.anim.state).toBe('updraft');
    r.run(15, {}, () => r.p.mode === 'swim');
    expect(r.p.mode).toBe('swim');
    expect(r.p.underwater).toBe(true);
    expect(r.p.pos.y).toBeGreaterThan(CEIL - 1);
    expect(r.p.vel.y).toBeGreaterThan(5);
    r.run(1);
    expect(r.p.pos.y).toBeGreaterThan(CEIL + 2);
    expect(r.p.mode).toBe('swim');
    // a riser that tops out in the air hands back to the glide
    r.p.teleport(x, floor + 0.5, z);
    r.p.removeUpdraft(u1);
    r.p.addUpdraft({ x, z, r: 4, y0: floor - 2, y1: floor + 30 });
    r.run(6, {}, () => r.p.gliding);
    expect(r.p.gliding).toBe(true);
  });
});

describe('wedged (UNSTICK)', () => {
  // A crevice of the Glasswater gorge narrower than the body (STORYRUN finding 1): the feet hang on two
  // faces too steep to stand on. Before UNSTICK nothing but a reload got the hero out; now the crease of
  // the two holds the feet as a floor (CREASE_FACING), and the hero walks on along it.
  it('a body dropped into a crevice narrower than itself stands in it and walks out along it', () => {
    const r = rig();
    const x = -117.5, z = -13.5;
    r.p.teleport(x, T.lowerAt(x, z) + 6, z, 0);
    r.run(1.5);
    expect(r.p.grounded).toBe(true);
    expect(r.p.pos.y).toBeLessThan(-224);
    const at = r.p.pos.clone();
    r.run(6, { moveZ: 1 });
    expect(Math.hypot(r.p.pos.x - at.x, r.p.pos.z - at.z)).toBeGreaterThan(10);
    expect(r.has('fallReset')).toBe(false);
  });

  // A save (or a teleport) inside what the world has since grown: V2's rocks and slabs stand where a V1
  // save left the hero. The touch stick showed and the hero walked nowhere (Jake, iPhone Safari,
  // 2026-12-08; a Private tab, with no save, walked).
  // Stick or no stick: a body inside a solid is never a place to stand (a save restored there and left
  // alone used to stay buried until the stick pushed: docs/SAVES.md).
  it('a body buried in a solid is set free after UNSTICK.buried, pushed or not', () => {
    const r = rig();
    standAt(r, CAMP.x, CAMP.z);
    const g = physics.groundAt(CAMP.x + 6, CAMP.z, 300)!;
    // a closed mesh pillar narrower than the body, from under the ground to over the head (rocks are meshes)
    const cx = CAMP.x + 6, cz = CAMP.z, a = 0.25, y0 = g - 1, y1 = g + 3;
    const c = [[cx - a, cz - a], [cx + a, cz - a], [cx + a, cz + a], [cx - a, cz + a]];
    const v: number[] = [];
    for (let i = 0; i < 4; i++) {
      const [x0, z0] = c[i], [x1, z1] = c[(i + 1) % 4];
      v.push(x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y0, z0, x1, y1, z1, x0, y1, z0);
    }
    for (const y of [y0, y1]) v.push(c[0][0], y, c[0][1], c[1][0], y, c[1][1], c[2][0], y, c[2][1], c[0][0], y, c[0][1], c[2][0], y, c[2][1], c[3][0], y, c[3][1]);
    const h = physics.addMesh(new Float32Array(v));
    physics.sync();
    try {
      // (a teleport goes through open ground now: the pillar grows round a body already standing there)
      r.p.placeUnchecked(CAMP.x + 6, g + 0.05, CAMP.z);
      const at = r.p.pos.clone();
      const t = r.run(UNSTICK.buried + 1.5, {}, () => r.has('fallReset'));
      expect(t).toBeGreaterThan(UNSTICK.buried - 0.1);
      expect(r.has('fallReset')).toBe(true);
      expect(Math.hypot(r.p.pos.x - at.x, r.p.pos.z - at.z)).toBeGreaterThan(0.5);
      // and pushed, the same
      r.events.length = 0; r.bus_log.length = 0;
      r.p.placeUnchecked(CAMP.x + 6, g + 0.05, CAMP.z);
      expect(r.run(UNSTICK.buried + 1.5, { moveZ: 1 }, () => r.has('fallReset'))).toBeLessThan(UNSTICK.buried + 1);
      // free again: it walks
      const out = r.p.pos.clone();
      r.run(1.5, { moveZ: 1 });
      expect(Math.hypot(r.p.pos.x - out.x, r.p.pos.z - out.z)).toBeGreaterThan(3);
    } finally { physics.remove(h); physics.sync(); }
  });

  // A crease that ends in a wall, too narrow to turn round in: the stick held into it moves nothing.
  it('a body stood in a crease the stick cannot move on is set free after UNSTICK.crease', () => {
    const r = rig();
    standAt(r, CAMP.x, CAMP.z);
    // a V trough at 80 m over the open sea, faces at 60 degrees, closed by a wall at x 206
    const X0 = 196, X1 = 206, Y = 80, Z = 200, w = 4 / Math.tan(Math.PI / 3);
    const v = [
      X0, Y, Z, X1, Y, Z, X1, Y + 4, Z - w, X0, Y, Z, X1, Y + 4, Z - w, X0, Y + 4, Z - w,
      X0, Y, Z, X0, Y + 4, Z + w, X1, Y + 4, Z + w, X0, Y, Z, X1, Y + 4, Z + w, X1, Y, Z,
      X1, Y, Z, X1, Y + 4, Z + w, X1, Y + 4, Z - w,
    ];
    const h = physics.addMesh(new Float32Array(v));
    physics.sync();
    // (the quest's respawn, which Systems gives the game's hero: here the camp)
    r.p.home = () => ({ x: CAMP.x, y: campY() + 0.05, z: CAMP.z });
    try {
      r.p.teleport(203, Y + 0.3, Z, 0);
      r.run(1);
      expect(r.p.grounded).toBe(true);
      expect(r.has('fallReset')).toBe(false);
      r.run(1, { moveX: 1 });   // walks to the end wall
      expect(r.p.grounded).toBe(true);
      const t = r.run(UNSTICK.crease + 1.5, { moveX: 1 }, () => r.has('fallReset'));
      expect(t).toBeGreaterThan(UNSTICK.crease - 1.1);
      expect(r.has('fallReset')).toBe(true);
      // nothing open round a trough in the sky, and the teleport cleared the last safe spot: the quest's respawn
      expect(Math.hypot(r.p.pos.x - CAMP.x, r.p.pos.z - CAMP.z)).toBeLessThan(2);
      // standing in it with the stick let go is no reason to move the body
      r.p.teleport(203, Y + 0.3, Z, 0);
      r.events.length = 0;
      r.run(4);
      expect(r.has('fallReset')).toBe(false);
    } finally {
      physics.world.removeCollider(physics.world.getCollider(h), false);
      physics.sync();
    }
  });

  // The pit by Brakka's forge (finding 9): walls the height map calls climbable (each 2 m edge under
  // 50 degrees) whose faces are steeper; the body stalls in a crease on the wall, touching down now and then.
  it('a body stalled on the wall of a pit it cannot climb is lifted out, and walks on', () => {
    const r = rig();
    r.p.teleport(152, T.lowerAt(152, 34) + 0.3, 34, 0);
    r.run(0.5);
    expect(r.p.grounded).toBe(true);
    r.run(6, { moveZ: 1 });
    expect(r.has('fallReset')).toBe(true);
    expect(Math.hypot(r.p.pos.x - 152, r.p.pos.z - 34)).toBeGreaterThan(10);
  });

  it('standing still, or walking into a wall on flat ground, never sets the body anywhere', () => {
    const r = rig();
    standAt(r, CAMP.x, CAMP.z);
    r.run(3);
    standAt(r, 152, 40 - 16);
    r.run(3, { moveZ: 1 });   // up into the foot of the spire by the pit
    standAt(r, -75, 103, Math.PI / 2);
    r.run(3, { moveX: 1 });
    expect(r.has('fallReset')).toBe(false);
  });
});

describe('vehicles, lines and scripted moves', () => {
  it('rides a moving platform', () => {
    const r = rig();
    const plat = physics.addPlatform({ boxes: [{ hx: 3, hy: 0.3, hz: 6 }] });
    const pp = new Vector3(40, 6, 20), q = new Quaternion();
    plat.setPose(pp, q);
    physics.update(DT);
    r.p.teleport(40, 6.35, 21);
    r.run(0.3, () => { plat.setPose(pp, q); return {}; });
    expect(r.p.grounded).toBe(true);
    expect(r.p.platform).toBe(plat);
    const start = r.p.pos.clone();
    let yaw = 0;
    r.run(2, () => { pp.x += 3 * DT; yaw += 0.2 * DT; plat.setPose(pp, q.setFromAxisAngle(new Vector3(0, 1, 0), yaw)); return {}; });
    expect(r.p.grounded).toBe(true);
    // carried ~6 m along x, plus the rotation about the deck centre
    const ex = pp.x + Math.sin(0.4) * 1, ez = 20 + Math.cos(0.4) * 1;
    expect(Math.abs(r.p.pos.x - ex)).toBeLessThan(0.1);
    expect(Math.abs(r.p.pos.z - ez)).toBeLessThan(0.1);
    expect(r.p.pos.x - start.x).toBeGreaterThan(5.5);
    // a jump goes on moving with the deck (it was carried twice over before: once by the jump, once by leaving the ground)
    const x0 = r.p.pos.x, d0 = pp.x;
    r.run(DT, () => { pp.x += 3 * DT; plat.setPose(pp, q); return { jumpPressed: true, jumpHeld: true }; });
    r.run(0.4, () => { pp.x += 3 * DT; plat.setPose(pp, q); return { jumpHeld: true }; });
    expect(r.p.grounded).toBe(false);
    expect(Math.abs((r.p.pos.x - x0) - (pp.x - d0))).toBeLessThan(0.15);
    physics.removePlatform(plat);
  });

  it('mounts follow the seat', () => {
    const r = rig();
    standAt(r, CAMP.x, CAMP.z);
    const seat = new Vector3(-60, 0.5, 120);
    const m = { kind: 'sail' as const, yaw: 1, seat: (o: Vector3) => o.copy(seat) };
    r.p.mount(m);
    r.run(0.5, () => { seat.x += 0.1; return { moveX: 1, jumpPressed: true }; });
    expect(r.p.mode).toBe('sail');
    expect(r.p.anim.state).toBe('sail');
    expect(r.p.pos.distanceTo(seat)).toBeLessThan(1e-6);
    expect(r.p.yaw).toBe(1);
    r.p.dismount(new Vector3(-70, campY() + 0.1, 103));
    r.run(0.3);
    expect(r.p.mode).toBe('ground');
  });

  it('zip line: rides, arrives with momentum, jump drops off', () => {
    const r = rig();
    const g = campY();
    const from = new Vector3(-76, g + 8, 103), to = new Vector3(-62, g + 4, 103);
    r.p.startZip(from, to, 10);
    expect(r.p.mode).toBe('zip');
    r.run(3, {}, () => r.p.mode !== 'zip');
    expect(r.p.mode).toBe('air');
    expect(r.p.vel.x).toBeGreaterThan(9);
    expect(r.has('zipEnd')).toBe(true);
    r.p.startZip(from, to, 10);
    r.run(0.3);
    r.run(DT, { jumpPressed: true });
    expect(r.p.mode).toBe('air');
  });

  it('grapple flies to the point then pops up; jump cancels', () => {
    const r = rig();
    standAt(r, -76, 103);
    const target = new Vector3(-66, campY() + 5, 103);
    r.p.grappleTo(target, 25);
    expect(r.p.mode).toBe('grapple');
    r.run(2, {}, () => r.p.mode !== 'grapple');
    expect(r.has('grappleEnd')).toBe(true);
    expect(r.p.pos.x).toBeGreaterThan(-67.5);
    expect(r.p.vel.y).toBeGreaterThan(5);
    standAt(r, -76, 103);
    r.p.grappleTo(target, 25);
    r.run(0.1);
    r.run(DT, { jumpPressed: true });
    expect(r.p.mode).toBe('air');
    expect(r.p.pos.x).toBeLessThan(-71);
  });

  it('lunge respects ledges', () => {
    const r = rig();
    const g = campY();
    const box = physics.addBox(-70, g + 1.5, 103, 2, 1.5, 2);
    r.p.teleport(-70, g + 3.1, 103, Math.PI / 2);
    r.run(0.3);
    r.p.lunge(1, 0, 4, 0.3);
    r.run(0.6);
    expect(r.p.grounded).toBe(true);
    expect(r.p.pos.x).toBeLessThan(-68);
    expect(r.p.pos.y).toBeGreaterThan(g + 2.9);
    physics.remove(box);
    // on open ground it travels the distance
    standAt(r, -76, 103);
    const x0 = r.p.pos.x;
    r.p.lunge(1, 0, 3, 0.25);
    r.run(0.5);
    expect(r.p.pos.x - x0).toBeGreaterThan(2.8);
    expect(r.p.pos.x - x0).toBeLessThan(3.6);
  });

  it('root, push, scripted, teleport', () => {
    const r = rig();
    standAt(r, CAMP.x, CAMP.z);
    r.p.root(0.5);
    const x0 = r.p.pos.x;
    r.run(0.4, { moveX: 1, jumpPressed: true });
    expect(Math.abs(r.p.pos.x - x0)).toBeLessThan(0.01);
    expect(r.p.grounded).toBe(true);
    r.run(0.3, { moveX: 1 });
    expect(r.p.pos.x - x0).toBeGreaterThan(0.3);
    r.p.push(0, 8, 0);
    r.run(DT);
    expect(r.p.mode).toBe('air');
    r.run(2, {}, () => r.p.grounded);
    r.p.setScripted(true);
    expect(r.p.invulnerable).toBe(true);
    expect(r.p.mode).toBe('scripted');
    const pos = r.p.pos.clone();
    r.run(0.5, { moveX: 1 });
    expect(r.p.pos.distanceTo(pos)).toBe(0);
    r.p.setScripted(false);
    r.run(0.5);
    expect(r.p.mode).toBe('ground');
  });
});

describe('damage', () => {
  it('routes damage through progress, knocks back, and dies', () => {
    const r = rig();
    standAt(r, CAMP.x, CAMP.z);
    r.run(2); // let the respawn grace from nothing expire
    const hp0 = r.progress.sheet.hp;
    const dealt = r.p.takeDamage(5, 'slash', { id: 7, pos: new Vector3(CAMP.x - 2, 0, CAMP.z), knockback: 6 });
    expect(dealt).toBeGreaterThan(0);
    expect(r.progress.sheet.hp).toBeCloseTo(hp0 - dealt, 5);
    const ev = r.bus_log.find((l) => l.name === 'player:damaged')!;
    expect(ev.e.fromId).toBe(7);
    expect(ev.e.dir.x).toBeGreaterThan(0.9);
    expect(r.p.vel.x).toBeGreaterThan(4);
    expect(r.p.anim.state === 'hurt' || r.p.mode === 'air').toBe(true);
    r.run(1);
    expect(r.p.takeDamage(1e6, 'blunt')).toBeGreaterThan(0);
    expect(r.p.alive).toBe(false);
    expect(r.p.mode).toBe('dead');
    expect(r.bus_log.some((l) => l.name === 'player:death')).toBe(true);
    expect(r.p.takeDamage(5, 'slash')).toBe(0);
    r.run(0.5);
    expect(r.p.anim.state).toBe('dead');
    r.p.respawn(CAMP.x, campY() + 0.1, CAMP.z, 0);
    expect(r.p.alive).toBe(true);
    expect(r.progress.sheet.hp).toBe(r.progress.sheet.maxHp);
    expect(r.p.invulnerable).toBe(true);
    expect(r.bus_log.some((l) => l.name === 'player:respawn')).toBe(true);
  });

  it('per-step cost stays small', () => {
    const r = rig();
    standAt(r, CAMP.x, CAMP.z);
    const t0 = performance.now();
    r.run(10, (t) => ({ moveX: Math.cos(t * 0.8), moveZ: Math.sin(t * 0.8), sprint: t % 3 < 1.5, jumpPressed: t % 1.3 < DT, jumpHeld: t % 1.3 < 0.3 }));
    const per = (performance.now() - t0) / 600;
    expect(per).toBeLessThan(1);
  });

  it('survives dt spikes and never leaves the world', () => {
    const r = rig();
    standAt(r, CAMP.x, CAMP.z);
    for (let i = 0; i < 20; i++) {
      r.p.step(0.5, { ...emptyIntent(), moveX: 1 });
      expect(Number.isFinite(r.p.pos.x + r.p.pos.y + r.p.pos.z)).toBe(true);
    }
    // below the floor snaps back up
    r.p.teleport(40, T.lowerAt(40, 20) - 5, 20);
    r.run(0.2);
    expect(r.p.pos.y).toBeGreaterThan(T.lowerAt(40, 20) - 0.2);
    // inside an island snaps out on top
    r.p.teleport(CAMP.x, campY() - 10, CAMP.z);
    r.run(0.2);
    expect(r.p.pos.y).toBeGreaterThan(campY() - 0.2);
  });
});

describe('a crease underfoot', () => {
  // STORYRUN 13: the Shell Dunes canyon's floor is a V about a body wide, every face of it too steep to
  // stand on; the capsule rode the two walls in place (UNSTICK set it down on the same floor again and
  // again). The crease of two such faces holds the feet as a floor does.
  it('walks the floor of the narrow Shell Dunes canyon to its mouth', () => {
    const r = rig();
    const WP: [number, number][] = [[24, 133], [26, 129], [30, 122], [34, 116], [40, 112], [48, 108], [58, 103]];
    r.p.teleport(22, physics.groundAt(22, 137, -200)! + 0.05, 137, 0);
    let w = 0, ground = 0, n = 0;
    const t = r.run(30, () => {
      const p = r.p.pos;
      while (w < WP.length - 1 && Math.hypot(WP[w][0] - p.x, WP[w][1] - p.z) < 1.5) w++;
      const dx = WP[w][0] - p.x, dz = WP[w][1] - p.z, l = Math.hypot(dx, dz) || 1;
      return { moveX: dx / l, moveZ: dz / l };
    }, () => { n++; if (r.p.grounded) ground++; return Math.hypot(r.p.pos.x - 58, r.p.pos.z - 103) < 2; });
    expect(t).toBeLessThan(15);
    expect(r.has('fallReset')).toBe(false);
    expect(ground / n).toBeGreaterThan(0.8);
  });

  // A gully whose floor climbs steeper than CREASE_SLOPE_DEG (an inside corner up Emberpeak's fins, the
  // Port's buttresses, the Throne's ring walls) stays a wall: the crease is a floor only where it is gentle.
  it('climbs a V gully at 30 degrees, never one at 45', () => {
    const top: Record<number, number> = {};
    for (const deg of [30, 45]) {
      const r = rig();
      standAt(r, CAMP.x, CAMP.z);
      // in the sky over the open sea: a floor, and from its edge a V gully 12 m long with faces at
      // 63 degrees across it, so each face is too steep to stand on and the V's mean is not
      const th = (deg * Math.PI) / 180, Y = 80, Z = deg === 30 ? 200 : 216, X = 190;
      const ax = [Math.cos(th), Math.sin(th), 0], up = [-Math.sin(th), Math.cos(th), 0];
      const O = [X, Y, Z], add = (p: number[], q: number[], k: number) => p.map((v, i) => v + q[i] * k);
      const side = (sz: number) => [2 * up[0] / Math.sqrt(5), 2 * up[1] / Math.sqrt(5), sz / Math.sqrt(5)];
      const tri: number[] = [];
      const quad = (p: number[], q: number[], s: number[], t: number[]) => tri.push(...p, ...q, ...s, ...p, ...s, ...t);
      for (const sz of [-1, 1]) {
        const sd = side(sz), E = add(O, ax, 12);
        quad(O, E, add(E, sd, 4), add(O, sd, 4));
      }
      quad([X - 8, Y, Z - 4], [X, Y, Z - 4], [X, Y, Z + 4], [X - 8, Y, Z + 4]);
      const h = physics.addMesh(new Float32Array(tri));
      physics.sync();
      try {
        r.p.teleport(X - 3, Y + 0.05, Z, 0);
        r.run(0.5);
        expect(r.p.grounded).toBe(true);
        let hi = -Infinity;
        r.run(6, { moveX: 1 }, () => { hi = Math.max(hi, r.p.pos.y); return false; });
        top[deg] = hi - Y;
      } finally {
        physics.world.removeCollider(physics.world.getCollider(h), false);
        physics.sync();
      }
    }
    expect(top[30]).toBeGreaterThan(4);
    expect(top[45]).toBeLessThan(STEP_UP + 0.6);
  });

});

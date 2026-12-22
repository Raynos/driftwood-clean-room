import { safeZoneAt } from '../src/sim/combat/safe';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { CameraRig, type CamTarget } from '../src/game/camera';
import { rand } from '../tools/bots/camwalk';
import { initPhysics, Physics } from '../src/game/physics';
import { emptyIntent, PlayerController } from '../src/game/player';
import { Systems, type SaveStorage } from '../src/game/systems';
import {
  BOAT_RESCUE, FLOOD_SWEEP_TO, GULL, GULL_ROUTE_LENGTH, gullBoxes, gullDeckW, gullHalfBeam, gullRouteAt, gullSpeedAt, KEEP_DOCK, KEEP_LANDING,
  KEEP_RISER, SETPIECE_TUNING, SetPieces, WRECK, type MaelstromEvent,
} from '../src/game/setpieces';
import { EventBus } from '../src/sim/bus';
import type { EventName, SimContext, SimEvents } from '../src/sim/api';
import { createCombat, type Combat } from '../src/sim/combat';
import { createProgress, type Progress } from '../src/sim/progress';
import { createQuests, type QuestSystem } from '../src/sim/quests';
import { Env } from '../src/world/env';
import { CEIL, MAELSTROM, THRONE, TIDE_LOW } from '../src/world/layout';
import { getTerrain } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';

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
  sp: SetPieces;
  sys: Systems;
  p: PlayerController;
  world: GameWorld;
  env: Env;
  bus: EventBus;
  progress: Progress;
  quests: QuestSystem;
  combat: Combat;
  log: { name: EventName; e: unknown }[];
  intent: ReturnType<typeof emptyIntent>;
  of<K extends EventName>(name: K): SimEvents[K][];
  triggers(id: string): number;
  run(seconds: number, each?: () => void | boolean): number;
  stand(x: number, z: number, yaw?: number, hint?: number): void;
}

const rigs: Rig[] = [];
afterEach(() => { for (const r of rigs) r.sp.dispose(); rigs.length = 0; });

function rig(opts: { tidePhase?: number; frozen?: boolean } = {}): Rig {
  const env = new Env();
  env.tidePhase = opts.tidePhase ?? 0;
  env.dayPhase = 0.3;
  if (opts.frozen) env.rate = 0;
  const world = new GameWorld(env, T);
  world.solids = physics;
  const bus = new EventBus();
  const log: { name: EventName; e: unknown }[] = [];
  const emit = bus.emit.bind(bus);
  bus.emit = (name, e) => { log.push({ name, e }); emit(name, e); };
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const ctx = { bus, world, rand } as unknown as SimContext;
  const progress = createProgress(ctx); ctx.progress = progress;
  const p = new PlayerController({ world, physics, bus, progress }); ctx.player = p;
  const quests = createQuests(ctx); ctx.quests = quests;
  const combat = createCombat(ctx) as Combat; ctx.combat = combat;
  combat.naturalSpawns = false;
  const sys = new Systems({ world, physics, bus, player: p, progress, combat, quests, storage: new MemStorage() });
  const sp = new SetPieces({ world, physics, bus, player: p, progress, combat, quests, systems: sys });
  const intent = emptyIntent();
  const r: Rig = {
    sp, sys, p, world, env, bus, progress, quests, combat, log, intent,
    of: <K extends EventName>(name: K) => log.filter((l) => l.name === name).map((l) => l.e as SimEvents[K]),
    triggers: (id) => log.filter((l) => l.name === 'trigger' && (l.e as { id: string }).id === id).length,
    run(seconds, each) {
      const n = Math.round(seconds / DT);
      for (let i = 0; i < n; i++) {
        env.step(DT);
        physics.update(DT);
        sys.preStep(DT);
        sp.preStep(DT);
        p.step(DT, intent);
        progress.step(DT);
        combat.step(DT);
        quests.step(DT);
        sys.step(DT);
        sp.step(DT);
        if (each?.() === true) return i + 1;
      }
      return n;
    },
    stand(x, z, yaw = 0, hint = 300) {
      p.teleport(x, physics.groundAt(x, z, hint)! + 0.05, z, yaw);
      r.run(0.4);
      expect(p.mode, `stand ${x.toFixed(1)},${z.toFixed(1)}`).toBe('ground');
    },
  };
  rigs.push(r);
  return r;
}

/** sea floor under (x, z): the shelf if there is one, else the deep floor */
const floorAt = (x: number, z: number) => { const u = T.upperAt(x, z); return u > -Infinity ? u : Math.max(CEIL, T.lowerAt(x, z)); };

function sail(r: Rig, x: number, z: number, yaw: number) {
  r.progress.give('boat');
  r.run(DT);
  const b = r.sys.boat!;
  b.place(x, z, yaw);
  r.p.mount(b);
  r.run(DT);
  expect(r.sys.sailing).toBe(true);
  return b;
}

// =============================================================================================

describe('the Grinning Gull', () => {
  it('route: a closed loop in deep open water, clear of land, stones and the Maelstrom', () => {
    const pt = { x: 0, z: 0, yaw: 0 };
    const end = { x: 0, z: 0, yaw: 0 };
    gullRouteAt(0, pt); gullRouteAt(GULL_ROUTE_LENGTH, end);
    expect(Math.hypot(pt.x - end.x, pt.z - end.z)).toBeLessThan(0.01);
    expect(GULL_ROUTE_LENGTH).toBeGreaterThan(400);
    let land = Infinity, depth = Infinity, stone = Infinity, mael = Infinity, turn = 0, prevYaw = NaN;
    for (let s = 0; s < GULL_ROUTE_LENGTH; s += 2) {
      gullRouteAt(s, pt);
      // terrain dry at low tide within 25 m (sampled every 2.5 m)
      for (let dz = -25; dz <= 25; dz += 2.5) for (let dx = -25; dx <= 25; dx += 2.5) {
        const d = Math.hypot(dx, dz);
        if (d <= 25 && d < land && T.upperAt(pt.x + dx, pt.z + dz) > TIDE_LOW) land = d;
      }
      // water under the whole hull footprint at low tide
      for (let f = -12; f <= 12; f += 3) for (let l = -3.5; l <= 3.5; l += 3.5) {
        const x = pt.x + Math.sin(pt.yaw) * f + Math.cos(pt.yaw) * l, z = pt.z + Math.cos(pt.yaw) * f - Math.sin(pt.yaw) * l;
        depth = Math.min(depth, TIDE_LOW - floorAt(x, z));
      }
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2;
        stone = Math.min(stone, Math.hypot(pt.x - Math.sin(a) * THRONE.rStones, pt.z - Math.cos(a) * THRONE.rStones) - 2);
      }
      mael = Math.min(mael, Math.hypot(pt.x - MAELSTROM.x, pt.z - MAELSTROM.z) - MAELSTROM.rOuter);
      if (Number.isFinite(prevYaw)) turn = Math.max(turn, Math.abs(Math.atan2(Math.sin(pt.yaw - prevYaw), Math.cos(pt.yaw - prevYaw))) / 2);
      prevYaw = pt.yaw;
    }
    console.log(`[gull] route ${GULL_ROUTE_LENGTH.toFixed(0)} m: land ${land === Infinity ? '>25' : land.toFixed(1)} m, depth ${depth.toFixed(1)} m, stones ${stone.toFixed(1)} m, maelstrom dish ${mael.toFixed(0)} m, max turn ${(turn * 180 / Math.PI).toFixed(1)} deg/m`);
    expect(land).toBe(Infinity);
    expect(depth).toBeGreaterThanOrEqual(6);
    expect(stone).toBeGreaterThan(10);
    expect(mael).toBeGreaterThan(25);
  });

  it('sails a full lap (6 m/s on the straights, slower round the corners) at low tide with deep water under her the whole way', () => {
    const r = rig({ tidePhase: 0.5, frozen: true });
    r.stand(-70, 103); // camp, far from the route
    const G = r.sp.gull;
    r.run(DT);
    const s0 = G.s;
    let travelled = 0, prevS = G.s, minDepth = Infinity, maxHeave = 0, maxRoll = 0, maxPitch = 0;
    const want = { x: 0, z: 0, yaw: 0 };
    let worstOff = 0;
    const steps = r.run(90, () => {
      let ds = G.s - prevS; if (ds < 0) ds += GULL_ROUTE_LENGTH;
      travelled += ds; prevS = G.s;
      gullRouteAt(G.s, want);
      // the collider pose lags the queued one by one step (6 m/s / 60)
      worstOff = Math.max(worstOff, Math.hypot(G.pos.x - want.x, G.pos.z - want.z));
      minDepth = Math.min(minDepth, r.world.sea.level - floorAt(G.pos.x, G.pos.z));
      maxHeave = Math.max(maxHeave, Math.abs(G.pos.y - r.world.sea.level));
      maxRoll = Math.max(maxRoll, Math.abs(G.roll)); maxPitch = Math.max(maxPitch, Math.abs(G.pitch));
      return travelled >= GULL_ROUTE_LENGTH;
    });
    const lap = steps * DT;
    console.log(`[gull] lap ${lap.toFixed(1)} s from s=${s0.toFixed(0)}; min depth ${minDepth.toFixed(1)} m; heave ${maxHeave.toFixed(2)} m; roll ${maxRoll.toFixed(3)} pitch ${maxPitch.toFixed(3)}`);
    expect(travelled).toBeGreaterThanOrEqual(GULL_ROUTE_LENGTH);
    expect(lap).toBeGreaterThan(GULL_ROUTE_LENGTH / 6.5);
    expect(lap).toBeLessThan(100);
    expect(worstOff).toBeLessThan(0.3);
    expect(minDepth).toBeGreaterThan(6);
    expect(maxHeave).toBeLessThan(2.5);
    expect(maxRoll).toBeGreaterThan(0.001); // she does move with the swell
    expect(maxRoll).toBeLessThan(0.3);
    // the deck colliders are where the pose says: ground under the main deck amidships
    r.run(DT);
    const deck = r.sp.gullToWorld([0, GULL.deckY, 1], new Vector3());
    const g = physics.groundAt(deck.x, deck.z, deck.y + 1)!;
    expect(Math.abs(g - deck.y)).toBeLessThan(0.35);
  });

  it('collision boxes: decks, rails, masts; the main mast is tall enough to harpoon', () => {
    const boxes = gullBoxes();
    expect(boxes.length).toBeGreaterThan(30);
    const tall = boxes.filter((b) => b.hx < 0.5 && b.hz < 0.5 && b.hy > 4);
    expect(tall.length).toBe(3);
    expect(Math.max(...tall.map((b) => (b.y ?? 0) + b.hy))).toBeCloseTo(GULL.mastTop[1], 3);
    expect(gullHalfBeam(0)).toBeGreaterThan(3);
    expect(gullHalfBeam(GULL.bowZ + 1)).toBe(0);
  });

  it('board from the Sandpiper alongside: Board prompt, onto the deck, carried, ship:boarded once', () => {
    const r = rig({ frozen: true });
    r.run(DT);
    const G = r.sp.gull;
    const side = r.sp.gullToWorld([gullHalfBeam(0) + 2.6, 0, 0], new Vector3());
    const b = sail(r, side.x, side.z, G.yaw);
    expect(r.sp.prompt).toMatchObject({ kind: 'board', verb: 'Board', id: 'gull' });
    expect(r.sp.interact()).toBe(true);
    expect(r.p.mounted).toBe(null);
    r.run(1);
    expect(r.sys.sailing).toBe(false);
    expect(r.p.platform).toBe(r.sp.platform);
    expect(r.p.grounded).toBe(true);
    expect(r.sp.gull.aboard).toBe(true);
    expect(r.triggers('ship:boarded')).toBe(1);
    // she sails on with the player on her deck
    const local = r.sp.gullToLocal(r.p.pos, new Vector3());
    const start = r.p.pos.clone();
    r.run(5);
    const local2 = r.sp.gullToLocal(r.p.pos, new Vector3());
    expect(r.p.pos.distanceTo(start)).toBeGreaterThan(20);
    expect(Math.hypot(local2.x - local.x, local2.z - local.z)).toBeLessThan(0.6);
    expect(r.triggers('ship:boarded')).toBe(1);
    expect(r.sp.prompt).toBe(null);
    // the boat was left behind, outside her hull
    expect(Math.abs(r.sp.gullToLocal(b.pos, new Vector3()).x) > 3 || Math.hypot(b.pos.x - G.pos.x, b.pos.z - G.pos.z) > 12).toBe(true);
  });

  it('riders: 20 s on her sailing deck, idle and walking, stay put in deck space (the mover carries them)', () => {
    const r = rig({ frozen: true });
    r.progress.give('maelstromChart'); // friendly: no crew, no broadsides
    r.run(DT);
    const G = r.sp.gull;
    const loc = new Vector3(), w = new Vector3();
    const board = (lx: number, lz: number) => {
      r.sp.gullToWorld([lx, GULL.deckY + 0.15, lz], w);
      r.p.teleport(w.x, w.y, w.z, G.yaw);
      r.run(0.5);
      expect(r.p.platform).toBe(r.sp.platform);
    };
    // idle amidships
    board(1.5, 0.4);
    const start = r.sp.gullToLocal(r.p.pos, new Vector3());
    let worst = 0, off = 0;
    r.run(20, () => {
      r.sp.gullToLocal(r.p.pos, loc);
      worst = Math.max(worst, Math.hypot(loc.x - start.x, loc.z - start.z));
      if (r.p.platform !== r.sp.platform) off++;
    });
    console.log(`[gull ride] idle 20 s: worst deck drift ${worst.toFixed(3)} m, off-deck steps ${off}`);
    expect(off).toBe(0);
    expect(worst).toBeLessThan(0.15);
    // walking laps up and down the main deck (port side, clear of the masts and short of the quarterdeck stairs)
    const A = [1.6, -1.2] as const, B = [1.6, 4.6] as const;
    let target: readonly [number, number] = B, laps = 0, miss = 0;
    r.run(20, () => {
      r.sp.gullToLocal(r.p.pos, loc);
      const dl = Math.hypot(target[0] - loc.x, target[1] - loc.z);
      if (dl < 0.35) { target = target === B ? A : B; laps++; }
      // stick toward the target, in world space (the deck's frame turns as she sails)
      r.sp.gullToWorld([target[0], loc.y, target[1]], w);
      const dx = w.x - r.p.pos.x, dz = w.z - r.p.pos.z, d = Math.hypot(dx, dz) || 1, m = Math.min(1, d);
      r.intent.moveX = (dx / d) * m; r.intent.moveZ = (dz / d) * m;
      if (r.p.platform !== r.sp.platform) off++;
      if (Math.abs(loc.x - 1.6) > 0.6) miss = Math.max(miss, Math.abs(loc.x - 1.6));
    });
    r.intent.moveX = r.intent.moveZ = 0;
    console.log(`[gull ride] walking 20 s: ${laps} legs, worst sideways drift ${miss.toFixed(2)} m, off-deck steps ${off}`);
    expect(off).toBe(0);
    expect(laps).toBeGreaterThanOrEqual(15);
    expect(miss).toBeLessThan(0.6);
    expect(G.speed).toBeGreaterThan(1.5); // under way (she slows for corners)
  });

  it('stairs: up and down the quarterdeck and fo\'c\'sle flights, port and starboard, still and sailing', () => {
    // stair x as in ship.ts / gullStairHulls; walk from the main deck short of the foot to a spot on the raised deck and back
    const flights = ([1, -1] as const).flatMap((sx) => {
      const side = sx > 0 ? 'port' : 'stbd', xq = sx * (gullDeckW(GULL.zQ) / 2 - 0.8), xf = sx * (gullDeckW(GULL.zF) / 2 - 0.75);
      return [
        { name: `quarter ${side}`, foot: [xq, -1.0], top: [xq, GULL.zQ - 1.4], y: GULL.quarterY },
        { name: `fore ${side}`, foot: [xf, 3.4], top: [xf * 0.8, GULL.zF + 1.0], y: GULL.foreY },
      ] as const;
    });
    const fails: string[] = [];
    let hops = 0;
    for (const sailing of [false, true]) {
      const tune = SETPIECE_TUNING.gull as { speed: number }, speed0 = tune.speed;
      if (!sailing) tune.speed = 0; // she holds her spot on the route
      // one Gull at a time (both would start at the same spot on the route)
      for (const old of rigs.splice(0)) old.sp.dispose();
      try {
        const r = rig({ frozen: !sailing });
        r.progress.give('maelstromChart'); // friendly: no crew underfoot
        r.run(DT);
        const G = r.sp.gull;
        const loc = new Vector3(), w = new Vector3();
        /** walk toward ship-space (x, z) until within 0.3 m, then stand a moment; where the hero ends up in deck space */
        const walk = ([x, z]: readonly [number, number]) => {
          let air = 0, arrived = false;
          const t = r.run(6, () => {
            r.sp.gullToLocal(r.p.pos, loc);
            if (!r.p.grounded) air++;
            if (Math.hypot(x - loc.x, z - loc.z) < 0.3) return (arrived = true);
            // stick toward the target in world space (the deck's frame turns as she sails)
            r.sp.gullToWorld([x, loc.y, z], w);
            const dx = w.x - r.p.pos.x, dz = w.z - r.p.pos.z, d = Math.hypot(dx, dz) || 1, m = Math.min(1, d);
            r.intent.moveX = (dx / d) * m; r.intent.moveZ = (dz / d) * m;
          }) * DT;
          r.intent.moveX = r.intent.moveZ = 0;
          r.run(0.4);
          r.sp.gullToLocal(r.p.pos, loc);
          return { at: loc.clone(), t, air, arrived, onDeck: r.p.grounded && r.p.platform === r.sp.platform };
        };
        for (const f of flights) {
          const tag = `${sailing ? 'sailing' : 'still'} ${f.name}`;
          r.sp.gullToWorld([f.foot[0], GULL.deckY + 0.15, f.foot[1]], w);
          r.p.teleport(w.x, w.y, w.z, G.yaw);
          r.run(0.5);
          if (r.p.platform !== r.sp.platform) { fails.push(`${tag}: not on deck at the foot`); continue; }
          const up = walk(f.top);
          const upOk = up.arrived && up.onDeck && Math.abs(up.at.y - f.y) < 0.1;
          const down = walk(f.foot);
          const downOk = down.arrived && down.onDeck && Math.abs(down.at.y - GULL.deckY) < 0.1;
          const fmt = (m: typeof up, ok: boolean) => `(${m.at.x.toFixed(2)}, ${m.at.y.toFixed(2)}, ${m.at.z.toFixed(2)}) in ${m.t.toFixed(2)} s, ${m.air} airborne steps${ok ? '' : ' STUCK'}`;
          console.log(`[gull stairs] ${tag}: up ${fmt(up, upOk)}; down ${fmt(down, downOk)}`);
          if (!upOk) fails.push(`${tag}: up ended at y ${up.at.y.toFixed(2)} z ${up.at.z.toFixed(2)} (want y ${f.y}, z ${f.top[1].toFixed(2)})`);
          if (!downOk) fails.push(`${tag}: down ended at y ${down.at.y.toFixed(2)} z ${down.at.z.toFixed(2)}`);
          hops = Math.max(hops, up.air, down.air);
        }
        if (sailing) expect(G.speed).toBeGreaterThan(1.5);
        else expect(G.speed).toBe(0);
      } finally {
        tune.speed = speed0;
      }
    }
    expect(fails).toEqual([]);
    // no hopping off the top or the foot of a flight
    expect(hops).toBeLessThanOrEqual(2);
  });

  it('harpoon to the main mast from the boat: lands on deck, ship:boarded', () => {
    const r = rig({ frozen: true });
    r.run(DT);
    const G = r.sp.gull;
    const at = r.sp.gullToWorld([gullHalfBeam(0) + 12, 0, 4], new Vector3());
    sail(r, at.x, at.z, G.yaw);
    // what the harpoon hit (a point on the mast) counts as the Gull; aim at the predicted grab point
    expect(r.sp.onGull(G.mast)).toBe(true);
    expect(r.sp.onGull(r.p.pos)).toBe(false);
    const aim = r.sp.gullGrapplePoint(r.p.pos, 30, new Vector3());
    r.p.grappleTo(aim, 30);
    let boardedAt = -1, t = 0;
    r.run(4, () => { t += DT; if (boardedAt < 0 && r.triggers('ship:boarded')) boardedAt = t; });
    expect(boardedAt).toBeGreaterThan(0);
    expect(r.p.platform).toBe(r.sp.platform);
    expect(r.sp.onGull(r.p.pos)).toBe(true);
  });

  it('crew aboard and carried; the captain appears on the quarterdeck at the boss step; beaten, she turns friendly', () => {
    const r = rig({ frozen: true });
    r.quests.deserialize({ quests: { mq09_gull: { s: 'active', step: 0 } } });
    r.run(DT);
    const G = r.sp.gull;
    const side = r.sp.gullToWorld([gullHalfBeam(0) + 2.6, 0, 0], new Vector3());
    sail(r, side.x, side.z, G.yaw);
    expect(G.hostile).toBe(true);
    r.run(0.3);
    // step 0: the crew is aboard, the captain is not
    const crew = r.combat.enemies.filter((e) => e.alive && G.crew.includes(e.id));
    expect(crew.length).toBe(GULL.crew.length);
    expect(crew.every((e) => r.sp.onGull(e.pos))).toBe(true);
    expect(r.combat.enemies.some((e) => e.defId === 'captainScuttle')).toBe(false);
    expect(r.sp.interact()).toBe(true);
    r.run(0.5);
    // boarding completes mq09 step 0 -> step 1 (the captain)
    expect(r.triggers('ship:boarded')).toBe(1);
    r.run(0.2);
    expect(r.quests.questState('mq09_gull')).toMatchObject({ state: 'active', step: 1 });
    r.run(0.2);
    const cap = r.combat.enemies.find((e) => e.defId === 'captainScuttle' && e.alive)!;
    expect(cap).toBeDefined();
    expect(G.captainId).toBe(cap.id);
    const qd = r.sp.gullToWorld(GULL.captain, new Vector3());
    expect(Math.hypot(cap.pos.x - qd.x, cap.pos.z - qd.z)).toBeLessThan(1.5);
    // keep the player alive and still; everyone stays on deck while she sails 30 m
    const start = G.pos.clone();
    r.run(5, () => { r.progress.sheet.hp = r.progress.sheet.maxHp; });
    expect(G.pos.distanceTo(start)).toBeGreaterThan(25);
    for (const e of r.combat.enemies.filter((q) => q.alive && (G.crew.includes(q.id) || q.id === cap.id))) {
      expect(r.sp.onGull(e.pos), `${e.defId} at ${e.pos.x.toFixed(1)},${e.pos.y.toFixed(1)},${e.pos.z.toFixed(1)}`).toBe(true);
      expect(e.pos.y).toBeGreaterThan(G.pos.y + 1);
    }
    // beat the captain
    (r.combat as Combat).kill(cap as never);
    r.run(0.5);
    expect(G.friendly).toBe(true);
    expect(G.hostile).toBe(false);
    expect(r.combat.enemies.filter((e) => e.alive && e.defId === 'gullCorsair').length).toBe(0);
    expect(G.crew.length).toBe(0);
    expect(r.quests.questState('mq09_gull').state).not.toBe('active');
  });

  it('over the side in the captain\'s fight: she heaves to, and the net is climbed from the water (second review #7)', () => {
    const r = rig({ frozen: true });
    r.quests.deserialize({ quests: { mq09_gull: { s: 'active', step: 1 } } });
    r.run(DT);
    const G = r.sp.gull, deck = r.sp.gullToWorld([0, GULL.deckY + 0.1, 0], new Vector3()), well = () => { r.progress.sheet.hp = r.progress.sheet.maxHp; };
    r.p.teleport(deck.x, deck.y, deck.z, 0);
    r.run(1, well);
    expect(G.aboard).toBe(true);
    expect(G.speed).toBeGreaterThan(2);
    const off = r.sp.gullToWorld([gullHalfBeam(0) + 9, 0, 0], new Vector3());
    r.p.teleport(off.x, r.world.sea.surfaceAt(off.x, off.z) - 1, off.z, 0);
    r.run(3, well);
    expect(r.p.mode).toBe('swim');
    expect(G.speed).toBe(0);
    // swim back to her side
    for (let i = 0; i < 40 && !r.sp.prompt; i++) r.run(0.5, () => { well(); const d = Math.hypot(G.pos.x - r.p.pos.x, G.pos.z - r.p.pos.z); r.intent.moveX = (G.pos.x - r.p.pos.x) / d; r.intent.moveZ = (G.pos.z - r.p.pos.z) / d; });
    expect(r.sp.prompt).toMatchObject({ kind: 'board', id: 'gull' });
    expect(r.sp.interact()).toBe(true);
    r.run(4, well);
    expect(G.aboard).toBe(true);
    expect(G.speed).toBeGreaterThan(2);
  });

  it('she slows for her corners: the deck never comes round faster than 0.3 rad/s, a lap is still under 100 s', () => {
    const a = { x: 0, z: 0, yaw: 0 }, b = { x: 0, z: 0, yaw: 0 };
    let worst = 0, lap = 0;
    for (let s = 0; s < GULL_ROUTE_LENGTH; s += 0.25) {
      gullRouteAt(s, a); gullRouteAt(s + 0.25, b);
      const v = gullSpeedAt(s), d = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
      worst = Math.max(worst, Math.abs(d / 0.25) * v); lap += 0.25 / v;
    }
    expect(worst).toBeLessThan(0.3);
    expect(lap).toBeLessThan(100);
  });

  /** the hero on the sailing deck at ship-space (x, z); undefined when they are not standing there */
  const onDeck = (r: Rig, x: number, z: number, y: number) => {
    const w = r.sp.gullToWorld([x, y + 0.12, z], new Vector3());
    r.p.teleport(w.x, w.y, w.z, r.sp.gull.yaw);
    r.run(0.3);
    expect(r.p.grounded && r.p.platform === r.sp.platform, `stands at ${x}, ${z}`).toBe(true);
    return r.sp.gullToLocal(r.p.pos, new Vector3());
  };

  it('a jump on the sailing deck comes down where it went up; steered, it goes as far as on land', () => {
    const r = rig({ frozen: true });
    r.run(DT);
    for (const [mx, name] of [[0, 'still'], [1, 'steered to port']] as const) {
      const at = onDeck(r, -1.5, 2.6, GULL.deckY), l = new Vector3();
      let air = 0;
      r.run(1.4, () => {
        const y = r.sp.gull.yaw; // ship +x (port) in the world
        r.intent.moveX = mx * Math.cos(y) * 0.35; r.intent.moveZ = -mx * Math.sin(y) * 0.35;
        r.intent.jumpPressed = air === 0 && r.p.grounded; r.intent.jumpHeld = true;
        if (!r.p.grounded) air += DT;
        return air > 0.3 && r.p.grounded;
      });
      Object.assign(r.intent, emptyIntent());
      r.sp.gullToLocal(r.p.pos, l);
      expect(air, name).toBeGreaterThan(0.4);
      expect(r.p.platform, name).toBe(r.sp.platform);
      expect(Math.abs(l.z - at.z), `${name}: slid along the ship`).toBeLessThan(0.35);
      if (!mx) expect(Math.abs(l.x - at.x), name).toBeLessThan(0.35); else expect(l.x - at.x, name).toBeGreaterThan(0.4);
    }
  });

  it('no blow throws the hero over the side: every edge of the quarterdeck, standing and in mid-jump, the stick held or not', () => {
    const r = rig({ frozen: true });
    r.run(DT);
    r.progress.sheet.hp = 1e6;
    const over: string[] = [];
    for (const [x, z] of [[-1.8, -9.7], [1.8, -9.7], [0, -10.8], [-2.2, -7], [2.2, -7], [-2.4, 2.6], [2.4, 2.6]] as const) for (const jump of [false, true]) for (const push of [false, true]) {
      onDeck(r, x, z, z < GULL.zQ ? GULL.quarterY : GULL.deckY);
      if (jump) { r.intent.jumpPressed = true; r.intent.jumpHeld = true; r.run(DT); r.intent.jumpPressed = false; r.run(0.2); }
      // struck from the ship's middle line, outward, as hard as anything aboard strikes (sabreFlurry x 3, the lunge)
      for (let i = 0; i < 3; i++) {
        const from = r.sp.gullToWorld([x * 0.4, GULL.quarterY, z + (z < -10 ? 1.5 : 0)], new Vector3());
        r.progress.sheet.hp = 1e6;
        r.p.takeDamage(1, 'slash', { id: -1, pos: from, knockback: 8 });
        const y = r.sp.gull.yaw, out = Math.sign(x) || 1;
        if (push) { r.intent.moveX = out * Math.cos(y); r.intent.moveZ = -out * Math.sin(y); }
        r.run(0.3);
      }
      Object.assign(r.intent, emptyIntent());
      r.run(1.2);
      if (!(r.p.grounded && r.p.platform === r.sp.platform)) over.push(`${x},${z}${jump ? ' jumping' : ''}${push ? ' pushing out' : ''}: ${r.p.mode}`);
    }
    expect(over.join('; ')).toBe('');
  });

  it('in the captain\'s fight no roll, dash, hop or leaping blow carries the hero over the side, from any edge; a second jump still may', () => {
    const r = rig({ frozen: true });
    r.quests.deserialize({ quests: { mq09_gull: { s: 'active', step: 1 } } });
    r.run(DT);
    const over: string[] = [];
    let jumped = 0;
    for (const [x, z] of [[-1.8, -9.7], [1.8, -9.7], [-2.2, -7], [2.2, -7], [-2.4, 2.6], [2.4, 2.6], [-2.4, -1], [2.4, -1]] as const) for (const how of ['roll', 'jump', 'jump and dash', 'double jump and dash', 'lunge', 'jump and lunge', 'two jumps'] as const) {
      onDeck(r, x, z, z < GULL.zQ ? GULL.quarterY : GULL.deckY);
      r.progress.sheet.hp = 1e6;
      const y = r.sp.gull.yaw, out = Math.sign(x);
      const push = () => { r.intent.moveX = out * Math.cos(y); r.intent.moveZ = -out * Math.sin(y); };
      // (two jumps outward are past the rail before the dash begins: that is the hero's own leap)
      if (how !== 'double jump and dash') push();
      const jump = () => { r.intent.jumpPressed = true; r.intent.jumpHeld = true; r.run(DT); r.intent.jumpPressed = false; r.run(0.18); };
      if (how !== 'roll' && how !== 'lunge') jump();
      if (how === 'double jump and dash' || how === 'two jumps') jump();
      push();
      if (how.endsWith('lunge')) r.p.lunge(r.intent.moveX, r.intent.moveZ, 5, 0.35);
      if (how === 'roll' || how.endsWith('dash')) { r.intent.dodgePressed = true; r.run(DT); r.intent.dodgePressed = false; }
      r.run(0.5);
      if (how !== 'two jumps') Object.assign(r.intent, emptyIntent());
      r.run(1.4);
      Object.assign(r.intent, emptyIntent());
      const off = !(r.p.grounded && r.p.platform === r.sp.platform);
      if (how === 'two jumps') jumped += off ? 1 : 0; else if (off) over.push(`${x},${z} ${how}: ${r.p.mode}`);
    }
    expect(over.join('; ')).toBe('');
    expect(jumped, 'a hero who means to leave can').toBeGreaterThan(3);
  });

  it('what her captain marks, throws and sets alight sails with her: a spot on the deck stays that spot', () => {
    const r = rig({ frozen: true });
    r.quests.deserialize({ quests: { mq09_gull: { s: 'active', step: 1 } } });
    r.p.teleport(r.sp.gull.pos.x, r.sp.gull.pos.y + 40, r.sp.gull.pos.z, 0);
    r.run(DT * 2);
    const cap = r.combat.enemies.find((e) => e.defId === 'captainScuttle')! as Combat['enemies'][number], c = r.combat;
    const at = [1.5, GULL.deckY, 2] as const, w = r.sp.gullToWorld(at, new Vector3());
    const told = { id: cap.id, attackId: 'grapeshot', shape: { kind: 'circle' as const, r: 2.2 }, pos: w.clone(), yaw: 0, duration: 1.2, follow: false };
    c.emit('enemy:telegraph', told);
    cap.pts[0].copy(w); cap.npts = 1;
    const fire = c.proj.addHazard({ hk: 'burn', kind: 'fire', r: 1.2, life: 20, dmg: 0, tick: 9 }, w.x, w.y, w.z, 0, cap.id);
    const shot = c.proj.lobEnemy(cap, { kind: 'bomb', speed: 1, radius: 0.2, range: 30, lob: 60, gravity: 0 }, 0, 'fire', w.x, w.y, w.z, w.x, w.y, w.z);
    // (the ship and what is on her, without the fight: a shot with no speed of its own stays over its plank)
    for (let i = 0; i < 60; i++) { r.env.step(DT); physics.update(DT); r.sp.preStep(DT); r.sp.step(DT); }
    const now = r.sp.gullToWorld(at, new Vector3());
    expect(now.distanceTo(w)).toBeGreaterThan(2);
    for (const [name, p] of [['the mark', cap.pts[0]], ['the warning drawn', told.pos], ['the fire', fire.pos], ['the shot', shot.pos]] as const) expect(p.distanceTo(now), name).toBeLessThan(0.05);
  });

  it('the crew and the captain keep off the rail and the transom', () => {
    const r = rig({ frozen: true });
    r.quests.deserialize({ quests: { mq09_gull: { s: 'active', step: 1 } } });
    r.p.teleport(r.sp.gull.pos.x, r.sp.gull.pos.y + 40, r.sp.gull.pos.z, 0);
    r.run(DT * 2);
    const cap = r.combat.enemies.find((e) => e.defId === 'captainScuttle')!;
    for (const [x, z] of [[-2.4, -8.4], [2.6, -8.4], [0, -11.9], [-3.4, 1], [3.4, 1], [0, 11.5]] as const) {
      r.sp.gullToWorld([x, 4.6, z], cap.pos as Vector3);
      r.run(DT);
      const l = r.sp.gullToLocal(cap.pos, new Vector3());
      expect(Math.abs(l.x), `${x},${z}`).toBeLessThan(gullDeckW(l.z) / 2 - 0.4);
      expect(l.y, `${x},${z}`).toBeLessThan(GULL.quarterY + 0.4);
    }
  });

  it('broadsides at the Sandpiper abeam: telegraph, fire, splash, hits shove; none once friendly', () => {
    const r = rig({ frozen: true });
    r.quests.deserialize({ quests: { mq09_gull: { s: 'active', step: 0 } } });
    r.run(DT);
    const G = r.sp.gull;
    // a fixed spot 24 m off her starboard side, 12 m ahead: she sails past it
    const at = r.sp.gullToWorld([-24, 0, 12], new Vector3());
    const b = sail(r, at.x, at.z, G.yaw);
    let warned = 0, fired = 0, splashes = 0, hits = 0;
    r.sp.onCannonWarn.push(() => warned++);
    r.sp.onCannonFire.push(() => fired++);
    r.sp.onSplash.push((e) => { if (e.kind === 'cannon') { splashes++; if (e.hit) hits++; } });
    const hp0 = r.progress.sheet.hp;
    let flash = 0;
    r.run(7, () => {
      flash = Math.max(flash, G.cannonFlash.length);
      r.progress.sheet.hp = Math.max(r.progress.sheet.hp, 1);
    });
    expect(warned).toBeGreaterThanOrEqual(3);
    expect(fired).toBeGreaterThanOrEqual(3);
    expect(splashes).toBeGreaterThanOrEqual(3);
    expect(flash).toBeGreaterThan(0);
    expect(hits).toBeGreaterThan(0);
    expect(r.progress.sheet.hp).toBeLessThan(hp0);
    // friendly: no more shots
    r.progress.give('maelstromChart');
    r.run(0.5);
    const n = warned;
    r.run(8, () => { r.sp.gullToWorld([-24, 0, 0], at); b.pos.x = at.x; b.pos.z = at.z; });
    expect(G.friendly).toBe(true);
    expect(warned).toBe(n);
  });
});

// =============================================================================================

describe('the Maelstrom', () => {
  const M = MAELSTROM;
  const inbound = (r: Rig, rad: number, theta: number) => {
    const x = M.x + Math.sin(theta) * rad, z = M.z + Math.cos(theta) * rad;
    return sail(r, x, z, Math.atan2(M.x - x, M.z - z));
  };

  it('without the chart the current throws the Sandpiper back out', () => {
    const r = rig({ frozen: true });
    const events: MaelstromEvent[] = [];
    r.sp.onMaelstrom.push((e) => events.push(e));
    const b = inbound(r, 52, 2.4);
    r.sys.boatInput.throttle = 1;
    let minR = Infinity;
    r.run(8, () => { minR = Math.min(minR, Math.hypot(b.pos.x - M.x, b.pos.z - M.z)); });
    expect(minR).toBeGreaterThan(40);
    expect(Math.hypot(b.pos.x - M.x, b.pos.z - M.z)).toBeGreaterThan(50);
    expect(events).toContain('repelled');
    expect(r.of('toast').some((t) => /chart/.test(t.text))).toBe(true);
    expect(r.sp.maelstrom.phase).toBe('idle');
    expect(r.triggers('maelstrom:descended')).toBe(0);
  });

  it('swum into with the chart, the Sandpiper comes up under the hero and takes the ride', () => {
    const r = rig({ frozen: true });
    const b = inbound(r, 60, 2.4);
    r.p.dismount();
    const x = M.x + Math.sin(1) * 36, z = M.z + Math.cos(1) * 36;
    const swim = () => { r.p.teleport(x, r.world.sea.surfaceAt(x, z) - 1, z, 0); r.run(0.1); };
    swim();
    expect(r.sp.maelstrom.phase).toBe('idle'); // (no chart)
    r.progress.give('maelstromChart');
    swim();
    expect(r.sp.maelstrom.phase).toBe('captured');
    expect(r.p.mounted).toBe(b);
    r.run(20, () => r.sp.maelstrom.docked);
    expect(r.triggers('maelstrom:descended')).toBe(1);
  });

  it('up from the Keep and out through the wall of water, the whirl lets go; once clear, it takes you again', () => {
    const r = rig({ frozen: true });
    const b = inbound(r, 60, 2.4);
    r.p.dismount();
    r.progress.give('maelstromChart');
    b.place(M.x + 90, M.z, 0);
    r.p.teleport(M.x - 30, M.floorY + 1, M.z + 8, 0); r.run(0.2);
    // where the riser leaves a hero who drifted off its middle: 30 m from the axis, well inside the reach of the whirl
    r.p.teleport(M.x - 30, -40, M.z + 8, 0);
    let out = 0;
    r.run(12, () => { out = Math.hypot(r.p.pos.x - M.x, r.p.pos.z - M.z); return out > 49; });
    expect(r.sp.maelstrom.phase).toBe('idle');
    expect(out).toBeGreaterThan(48);
    r.run(0.1);
    const x = M.x + Math.sin(1) * 36, z = M.z + Math.cos(1) * 36;
    r.p.teleport(x, r.world.sea.surfaceAt(x, z) - 1, z, 0); r.run(0.1);
    expect(r.sp.maelstrom.phase).toBe('captured');
  });

  it('with the chart: captured, spirals down the wall in 12-14 s, lands at the Keep, trigger, player steps out; riser fling', () => {
    const r = rig({ frozen: true });
    r.progress.give('maelstromChart');
    const D = r.sp.maelstrom;
    const events: MaelstromEvent[] = [];
    r.sp.onMaelstrom.push((e) => events.push(e));
    const b = inbound(r, 50, 2.4);
    r.sys.boatInput.throttle = 1;
    let tCap = -1, tLand = -1, t = 0, prevY = Infinity, rising = 0, rMin = Infinity, rMax = 0, maxBank = 0, maxSpeed = 0;
    r.run(40, () => {
      t += DT;
      if (tCap < 0 && D.phase !== 'idle') tCap = t;
      if (D.phase === 'spiral') {
        rMin = Math.min(rMin, D.radius); rMax = Math.max(rMax, D.radius);
        maxBank = Math.max(maxBank, D.bank); maxSpeed = Math.max(maxSpeed, D.speed);
        if (b.pos.y > prevY + 1e-6) rising++;
        prevY = b.pos.y;
        // the rider is glued to the boat all the way down
        expect(r.p.mounted).toBe(b);
        // and cannot get out
        expect(r.sp.interact()).toBe(true);
      }
      if (tLand < 0 && D.docked) { tLand = t; return true; }
    });
    expect(tCap).toBeGreaterThan(0);
    expect(tLand).toBeGreaterThan(0);
    const ride = tLand - tCap;
    console.log(`[maelstrom] captured at ${tCap.toFixed(1)} s, ride ${ride.toFixed(1)} s, wall r ${rMin.toFixed(1)}..${rMax.toFixed(1)}, top speed ${maxSpeed.toFixed(1)} m/s, bank ${maxBank.toFixed(2)}`);
    expect(ride).toBeGreaterThanOrEqual(12 - 0.05);
    expect(ride).toBeLessThanOrEqual(14 + 0.05);
    expect(events).toEqual(['captured', 'spiral', 'landing', 'landed']);
    expect(rising).toBe(0);
    expect(rMin).toBeGreaterThan(23);
    expect(rMax).toBeLessThan(M.rHole);
    expect(maxBank).toBeGreaterThan(0.3);
    expect(r.triggers('maelstrom:descended')).toBe(1);
    // on the Dry Deep floor at the Keep
    expect(Math.hypot(b.pos.x - KEEP_DOCK.x, b.pos.z - KEEP_DOCK.z)).toBeLessThan(0.5);
    expect(r.p.mounted).toBe(null);
    r.run(1);
    expect(r.p.mode).toBe('ground');
    expect(r.p.pos.y).toBeLessThan(M.floorY + 2);
    expect(Math.hypot(r.p.pos.x - KEEP_LANDING.x, r.p.pos.z - KEEP_LANDING.z)).toBeLessThan(1.5);
    expect(r.world.layerAt(r.p.pos.x, r.p.pos.y, r.p.pos.z)).toBe('deep');
    // the boat stays put at the dock while the player explores
    r.run(3);
    expect(Math.hypot(b.pos.x - KEEP_DOCK.x, b.pos.z - KEEP_DOCK.z)).toBeLessThan(0.5);
    expect(b.pos.y).toBeGreaterThan(M.floorY - 1);
    // the way out: rising out of the top of the hole flings you over the wall; the boat waits outside
    r.p.teleport(KEEP_RISER.x, r.world.sea.level - 2, KEEP_RISER.z);
    r.p.push(0, 20, 0);
    r.run(DT * 2);
    expect(events).toContain('fling');
    let landed = false;
    r.run(6, () => { if (r.p.mode === 'swim' || r.p.mode === 'ground') { landed = true; return true; } });
    expect(landed).toBe(true);
    const rr = Math.hypot(r.p.pos.x - M.x, r.p.pos.z - M.z);
    expect(rr).toBeGreaterThan(M.rWall);
    expect(r.sp.maelstrom.docked).toBe(false);
    expect(Math.hypot(b.pos.x - BOAT_RESCUE.x, b.pos.z - BOAT_RESCUE.z)).toBeLessThan(6);
    // sailing straight back in right away does not capture again
    b.place(M.x + 45, M.z, -Math.PI / 2);
    r.p.mount(b);
    r.run(4);
    expect(r.sp.maelstrom.phase).toBe('idle');
  });
});

// =============================================================================================

describe('storms', () => {
  it('lightning: 0.9 s telegraph, then it hurts whoever is still on the mark', () => {
    const r = rig({ frozen: true });
    r.stand(-90, 110); // just outside Castaway Camp (in town, lightning never hurts)
    const warn: Vector3[] = [], hits: boolean[] = [];
    r.sp.onStrikeWarn.push((p) => warn.push(p.clone()));
    r.sp.onStrike.push((_p, hit) => hits.push(hit));
    const hp0 = r.progress.sheet.hp;
    r.sp.strikeAt(r.p.pos.x + 1, r.p.pos.z);
    expect(warn.length).toBe(1);
    r.run(0.8);
    expect(hits.length).toBe(0);
    expect(r.progress.sheet.hp).toBe(hp0);
    r.run(0.2);
    expect(hits).toEqual([true]);
    expect(r.progress.sheet.hp).toBeLessThan(hp0);
    // dodged: a strike 6 m away does nothing
    r.run(2);
    const hp1 = r.progress.sheet.hp;
    r.sp.strikeAt(r.p.pos.x + 6, r.p.pos.z);
    r.run(1.2);
    expect(hits).toEqual([true, false]);
    expect(r.progress.sheet.hp).toBe(hp1);
  });

  it('lightning at sea: two seconds to see it in, going under is an answer, and it never kills by itself (halfway review #7)', () => {
    const r = rig({ frozen: true }), at = { x: -195, z: 60 };
    const swim = (depth: number) => { const y = r.world.sea.surfaceAt(at.x, at.z); r.p.teleport(at.x, y - 1.5 - depth, at.z, 0); r.run(0.05); expect(r.p.mode).toBe('swim'); };
    const S = r.progress.sheet;
    swim(0);
    const warned: number[] = []; r.sp.onStrikeWarn.push((_p, secs) => warned.push(secs));
    r.sp.strikeAt(r.p.pos.x, r.p.pos.z);
    expect(warned[0]).toBeGreaterThanOrEqual(2);
    // seen, then half a second to think, then down
    let t = 0;
    r.run(2.2, () => { if ((t += DT) > 0.5) r.intent.vertical = -1; });
    expect(S.hp, 'dived under it').toBe(S.maxHp);
    // the reviewer's swim: across the storm, never dodging
    r.p.teleport(-193, r.world.sea.surfaceAt(-193, 79) - 1.2, 79, 0);
    r.sp.startFront(-195, 58, 0, 0, 1, 150, 60);
    for (let k = 0; k < 8; k++) r.sp.strikeAt(r.p.pos.x, r.p.pos.z), r.run(2.2, () => { r.intent.moveZ = -1; r.intent.camYaw = Math.PI; });
    r.run(60, () => { r.intent.moveZ = Math.sin(r.p.pos.z); });
    expect(r.p.alive).toBe(true);
    expect(S.hp).toBeGreaterThan(S.maxHp * 0.14);
  });

  it('lightning is never a third attacker: in a fight no bolt is aimed at the hero or falls beside them (halfway review M7)', () => {
    const near = (fight: boolean): { close: number; all: number } => {
      const r = rig({ frozen: true }), out = { close: 0, all: 0 };
      r.stand(-90, 110);
      r.sp.startFront(-90, 110, 0, 0, 1, 150, 40);
      if (fight) for (const dx of [6, 7]) (r.combat.spawn('barnacleBruiser', r.p.pos.x + dx, r.p.pos.y, r.p.pos.z, { level: 5, aggro: true, leash: 200 }) as { hp: number }).hp = 1e9;
      r.sp.onStrikeWarn.push((p) => { if (r.combat.inCombat !== fight) return; out.all++; if (Math.hypot(p.x - r.p.pos.x, p.z - r.p.pos.z) < 12) out.close++; });
      r.run(80, () => { r.progress.restore(); for (const e of r.combat.enemies) if (fight && !e.aggro) r.combat.aggroOn(e as never, false); });
      return out;
    };
    const calm = near(false), fight = near(true);
    expect(calm.close).toBeGreaterThan(2);
    expect(fight.all).toBeGreaterThan(5);
    expect(fight.close).toBe(0);
  });

  it('lightning over the hole in the sea, which has no surface, keeps to real places', () => {
    const r = rig({ frozen: true }), at: Vector3[] = [];
    r.sp.onStrikeWarn.push((p) => at.push(p.clone())); r.sp.onStrike.push((p) => at.push(p.clone()));
    expect(r.world.sea.surfaceAt(MAELSTROM.x, MAELSTROM.z)).toBe(-Infinity);
    r.sp.strikeAt(MAELSTROM.x, MAELSTROM.z);
    r.run(1.2);
    expect(at.length).toBe(2);
    for (const p of at) expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
  });

  it('a storm never strikes inside a settlement, nor hurts a hero standing in one (review W1)', () => {
    const r = rig({ frozen: true });
    r.stand(-70, 103); // Castaway Camp
    r.sp.startFront(-70, 103, 0, 0, 1, 150, 60);
    const at: Vector3[] = [];
    r.sp.onStrike.push((p) => at.push(p.clone()));
    const hp0 = r.progress.sheet.hp;
    r.run(40);
    expect(at.length).toBeGreaterThan(3);
    for (const p of at) expect(safeZoneAt(p.x, p.y, p.z, 2), `strike at ${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBeNull();
    expect(r.progress.sheet.hp).toBe(hp0);
    // even a scripted bolt on the hero's head does no harm in town
    r.sp.strikeAt(r.p.pos.x, r.p.pos.z);
    r.run(1.2);
    expect(r.progress.sheet.hp).toBe(hp0);
  });

  it('a front drives env.storm (stronger swell), brings waterspouts and lightning; a spout launches the boat', () => {
    const r = rig({ frozen: true });
    const b = sail(r, -10, 80, 0);
    r.sp.startFront(b.pos.x, b.pos.z, 0, 0, 1, 150, 30);
    r.run(0.2);
    const W = r.sp.storm;
    expect(W.source).toBe('front');
    expect(W.intensity).toBeGreaterThan(0.9);
    expect(r.world.env.storm.active).toBe(true);
    expect(r.world.env.storm.intensity).toBeGreaterThan(0.9);
    expect(W.spouts.length).toBeGreaterThanOrEqual(2);
    expect(W.spouts.length).toBeLessThanOrEqual(4);
    // drag the nearest spout onto the boat
    const s = W.spouts[0];
    s.x = b.pos.x; s.z = b.pos.z; s.cool = 0;
    const launched: boolean[] = [];
    r.sp.onSpoutLaunch.push((e) => launched.push(e.boat));
    let maxAir = 0;
    r.run(2, () => {
      const sy = r.world.sea.surfaceAt(b.pos.x, b.pos.z);
      maxAir = Math.max(maxAir, b.pos.y - sy);
      r.progress.sheet.hp = r.progress.sheet.maxHp;
    });
    expect(launched[0]).toBe(true);
    expect(maxAir).toBeGreaterThan(3);
    expect(r.p.mounted).toBe(b); // fun, not deadly
    // lightning falls inside the front
    let strikes = 0;
    r.sp.onStrike.push(() => strikes++);
    r.run(15, () => { r.progress.sheet.hp = r.progress.sheet.maxHp; });
    expect(strikes).toBeGreaterThan(1);
  });

  it('no storm rolls over the supper and the end card: a front goes when the story closes, and none comes till it is over', () => {
    const r = rig({ frozen: true });
    r.stand(-71, 107);
    r.sp.startFront(-71, 107, 0, 0, 1, 150, 30);
    r.run(3);
    const W = r.sp.storm;
    expect(W.spouts.length).toBeGreaterThan(1);
    r.sp.calm = true;
    W.nextFront = 1;
    r.run(10);
    expect(W.source).toBe('none');
    expect(W.spouts.length).toBe(0);
    expect(r.world.env.storm.active).toBe(false);
    r.sp.calm = false;
    W.nextFront = 1;
    r.run(2);
    expect(W.source).toBe('front');
  });

  it('the storm_front happening owns env.storm; SetPieces follows it', () => {
    const r = rig({ frozen: true });
    r.stand(-70, 103);
    r.sp.startFront(-70, 103, 0, 0, 1, 150, 30);
    r.run(0.2);
    expect(r.sp.storm.source).toBe('front');
    r.quests.startHappening('storm_front');
    r.run(1);
    expect(r.sp.storm.source).toBe('happening');
    const es = r.world.env.storm;
    expect(r.sp.storm.x).toBe(es.x);
    expect(r.sp.storm.z).toBe(es.z);
  });

  it('the Stormwatch spire and the Maelstrom are always a little stormy', () => {
    const r = rig({ frozen: true });
    r.sp.storm.nextFront = 1e9;
    r.stand(-70, 103);
    r.run(0.2);
    expect(r.sp.storm.source).toBe('none');
    expect(r.world.env.storm.active).toBe(false);
    sail(r, MAELSTROM.x - 80, MAELSTROM.z, 0);
    r.run(0.2);
    expect(r.sp.storm.source).toBe('local');
    expect(r.sp.storm.intensity).toBeGreaterThan(0.2);
    expect(r.sp.storm.intensity).toBeLessThan(0.45);
    expect(r.sp.storm.spouts.length).toBe(0);
  });
});

// =============================================================================================

describe('the Marigold flood', () => {
  it('the tide pours back ~15 s after the chest; anyone still inside is swept out to the Stepping Sands', () => {
    const r = rig({ tidePhase: 0.5 });
    r.quests.deserialize({ quests: { mq04_wreck: { s: 'active', step: 4 } }, kills: ['rustjaw'] });
    r.stand(WRECK.x, WRECK.z);
    r.run(0.5);
    expect(r.triggers('wreck:entered')).toBe(1);
    r.quests.use('chest_marigold');
    expect(r.of('interact').some((e) => e.id === 'chest_marigold')).toBe(true);
    const F = r.sp.flood;
    expect(F.active).toBe(true);
    const sweeps: string[] = [];
    r.sp.onFloodSweep.push((e) => sweeps.push(e));
    let tSweep = -1, t = 0;
    r.run(25, () => {
      t += DT;
      if (tSweep < 0 && F.sweep) tSweep = t;
      if (sweeps.includes('end')) return true;
    });
    console.log(`[flood] swept at ${tSweep.toFixed(1)} s after the chest; level ${F.level.toFixed(2)}`);
    expect(tSweep).toBeGreaterThan(12);
    expect(tSweep).toBeLessThan(19);
    expect(sweeps).toEqual(['start', 'end']);
    expect(r.p.alive).toBe(true);
    expect(r.p.mode).not.toBe('scripted');
    expect(Math.hypot(r.p.pos.x - FLOOD_SWEEP_TO.x, r.p.pos.z - FLOOD_SWEEP_TO.z)).toBeLessThan(1.5);
    expect(F.level).toBeGreaterThan(0.5);
    r.run(1);
    expect(r.triggers('wreck:escaped')).toBe(1);
    expect(r.quests.questState('mq04_wreck').state).not.toBe('active');
  });

  it('out in time: no sweep', () => {
    const r = rig({ tidePhase: 0.5 });
    r.quests.deserialize({ quests: { mq04_wreck: { s: 'active', step: 4 } }, kills: ['rustjaw'] });
    r.stand(WRECK.x, WRECK.z);
    r.quests.use('chest_marigold');
    r.run(1);
    r.stand(FLOOD_SWEEP_TO.x - 4, FLOOD_SWEEP_TO.z - 2);
    let swept = false;
    r.run(20, () => { if (r.sp.flood.sweep) swept = true; });
    expect(swept).toBe(false);
    expect(r.sp.flood.active).toBe(false);
  });
});

// =============================================================================================

describe('the finale', () => {
  it('crown:set: the column opens, phases follow the fight, the ending beat follows the kill', () => {
    const r = rig({ frozen: true });
    r.p.teleport(0, THRONE.floorY + 0.2, 12);
    r.run(0.2);
    const F = r.sp.finale;
    const ended: number[] = [];
    let t = 0;
    r.sp.onEnding.push(() => ended.push(t));
    r.bus.emit('trigger', { id: 'crown:set' });
    const keep = () => { t += DT; r.progress.sheet.hp = r.progress.sheet.maxHp; };
    r.run(0.1, keep);
    expect(F.active).toBe(true);
    expect(F.phase).toBe(0);
    r.run(4.5, keep);
    expect(F.columnR).toBeCloseTo(46, 0);
    expect(F.mode).toBe('hole');
    const e = r.combat.enemies.find((q) => q.defId === 'oldHunger')!;
    e.hp = e.maxHp * 0.6;
    r.run(0.5, keep);
    expect(F.phase).toBe(1);
    r.run(4, keep);
    expect(F.mode).toBe('flood');
    e.hp = e.maxHp * 0.3;
    r.run(0.5, keep);
    expect(F.phase).toBe(2);
    r.run(4, keep);
    expect(F.mode).toBe('hole');
    const tKill = t;
    r.combat.kill(e as never);
    r.run(0.2, keep);
    expect(F.victory).toBe(true);
    expect(F.columnR).toBe(0);
    r.run(5, keep);
    expect(ended.length).toBe(1);
    expect(ended[0] - tKill).toBeGreaterThan(3.9);
    expect(ended[0] - tKill).toBeLessThan(4.4);
    // combat fires 'ending' at the kill; SetPieces does not fire a second one
    expect(r.triggers('ending')).toBe(1);
    expect(F.active).toBe(false);
  });

  it('fires the ending itself, after the beat, if nothing else did', () => {
    const r = rig({ frozen: true });
    r.run(DT);
    r.bus.emit('boss:start', { id: 999, defId: 'oldHunger' });
    r.bus.emit('boss:phase', { id: 999, defId: 'oldHunger', phase: 1 });
    expect(r.sp.finale.phase).toBe(1);
    r.bus.emit('boss:end', { defId: 'oldHunger', won: true });
    r.run(3.5);
    expect(r.triggers('ending')).toBe(0);
    r.run(1);
    expect(r.triggers('ending')).toBe(1);
  });

  it('the Gull waits out the finale outside the column', () => {
    const r = rig({ frozen: true });
    r.run(DT);
    r.world.sea.throneMode = 'hole';
    r.world.sea.throneR = 46;
    r.run(1);
    const G = r.sp.gull;
    expect(G.parked).toBe(true);
    expect(G.speed).toBe(0);
    expect(Math.hypot(G.pos.x - THRONE.x, G.pos.z - THRONE.z)).toBeGreaterThan(THRONE.rArena + 15);
    r.world.sea.throneMode = 'none';
    r.run(0.5);
    expect(G.parked).toBe(false);
  });
});

describe('the lens on the Gull', () => {
  // the polish run's last 18 frames with a surface inside the near plane were all here; and as she sailed on, the cabin's wall swept over a hero in mid-jump and shut them in
  for (const screen of ['portrait', 'desktop'] as const) it(`${screen}: nothing of the ship inside the near plane, and the hero never in the cabin`, () => {
    const r = rig({ frozen: true }), R = rand(screen === 'portrait' ? 5 : 11), portrait = screen === 'portrait';
    r.run(DT);
    const G = r.sp.gull, side = r.sp.gullToWorld([gullHalfBeam(0) + 2.6, 0, 0], new Vector3());
    sail(r, side.x, side.z, G.yaw);
    r.sp.interact();
    const cam = new PerspectiveCamera(60, portrait ? 402 / 874 : 1440 / 900, 0.3, 1000), lens = new CameraRig(cam, r.world);
    lens.touch = portrait;
    const tg: CamTarget = { pos: new Vector3(), eye: 1.6, speed: 0, moveYaw: 0, lift: 0, air: false };
    lens.snapBehind(r.p.yaw);
    let hold = 0, sx = 0, sy = 1, look = 0, lv = 0, lp = 0, idle = 5, aboard = 0, on = 0, cabin = 0; const bad: string[] = [];
    r.run(120, () => {
      const it = r.intent, mv = { x: 0, z: 0 };
      if ((hold -= DT) <= 0) { hold = 0.4 + R() * 1.6; const a = R() < 0.5 ? (R() - 0.5) * 1.2 : R() * 6.28, m = R() < 0.12 ? 0 : 1; sx = Math.sin(a) * m; sy = Math.cos(a) * m; it.sprint = R() < 0.4; }
      if (look > 0) { look -= DT; idle = 0; lens.look(lv * DT, lp * DT); } else { idle += DT; if (R() < DT / 1.5) { look = 0.15 + R() * 0.6; lv = (R() - 0.5) * 9; lp = (R() - 0.5) * 2.4; } }
      lens.moveDir(sx, sy, mv);
      it.moveX = mv.x; it.moveZ = mv.z; it.camYaw = lens.yaw; it.camPitch = lens.pitch; it.jumpPressed = R() < DT / 2.5; it.dodgePressed = R() < DT / 6;
      if (G.aboard) aboard++;
      else if (r.p.mode !== 'air') { const d = r.sp.gullToWorld([1.2, 3, 0.8 + R() * 1.6], new Vector3()); r.p.teleport(d.x, physics.groundAt(d.x, d.z, d.y + 1)! + 0.05, d.z, r.p.yaw); lens.snapBehind(r.p.yaw); }
      tg.pos.copy(r.p.pos); tg.speed = r.p.anim.speed; tg.moveYaw = r.p.anim.moveYaw; tg.air = r.p.mode === 'air';
      lens.riding = r.p.mode === 'swim' && !r.p.submerged; tg.lift = r.p.mode === 'swim' ? -0.5 : 0;
      lens.update(DT, tg, idle, r.p.submerged);
      on = G.aboard ? on + 1 : 0;
      // the cabin under the quarterdeck is solid: jumping at it as she sails on never lets the hero in
      const l = r.sp.gullToLocal(r.p.pos, new Vector3());
      if (on && l.z < GULL.zQ - 0.3 && l.z > -9 && Math.abs(l.x) < 2 && l.y < GULL.quarterY - 0.4 && l.y > 1.5) cabin++;
      if (on > 30 && lens.solid.now && bad.push(`${lens.solid.now} lens ${r.sp.gullToLocal(cam.position, new Vector3()).toArray().map((v) => v.toFixed(2))} hero ${l.toArray().map((v) => v.toFixed(2))}`) > 20) return true;
    });
    expect(aboard).toBeGreaterThan(5000);
    expect(cabin).toBe(0);
    expect(bad, bad.join('\n')).toEqual([]);
  });
});

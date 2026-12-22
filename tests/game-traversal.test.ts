import { SKIMMER_AFTER, SKIMMER_HELD } from '../src/game/shots/story';
import { beforeAll, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { initPhysics, Physics } from '../src/game/physics';
import { emptyIntent, PlayerController, PLAYER_TUNING, type PlayerIntent } from '../src/game/player';
import { Systems } from '../src/game/systems';
import { bodyClear, LIFTS, RISERS, Traversal, VENTS, ZIPLINES } from '../src/game/traversal';
import { EMBER_LEDGES } from '../src/sim/quests/content/traversal';
import { EventBus } from '../src/sim/bus';
import type { CombatApi, EventName, SimContext, SimEvents } from '../src/sim/api';
import { createProgress, type Progress } from '../src/sim/progress';
import { createQuests, type QuestSystem } from '../src/sim/quests';
import { Env } from '../src/world/env';
import { CEIL, MAELSTROM, PLACES } from '../src/world/layout';
import { getTerrain, inTrenchMassif } from '../src/world/terrain';
import { GameWorld } from '../src/world/world';
import { buildSites } from '../src/render/sites';
import { FIRST_SIGHT } from '../src/sim/quests/content/world';

const DT = 1 / 60;
const T = getTerrain();
const HANG = PLAYER_TUNING.zipHang;
let physics: Physics;

beforeAll(async () => {
  await initPhysics();
  physics = new Physics(T);
});

interface Rig {
  tr: Traversal;
  sys: Systems;
  p: PlayerController;
  world: GameWorld;
  env: Env;
  bus: EventBus;
  progress: Progress;
  quests: QuestSystem;
  intent: PlayerIntent;
  log: { name: EventName; e: unknown }[];
  of<K extends EventName>(name: K): SimEvents[K][];
  triggers(id: string): number;
  /** run up to `seconds`; `each` sets the intent per step and may return true to stop. Returns seconds run. */
  run(seconds: number, each?: (t: number) => boolean | void): number;
  stand(x: number, z: number, hint?: number): void;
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
  const combat = { inCombat: false, setPeace() {} };
  const ctx = { bus, world, combat, rand: Math.random } as unknown as SimContext;
  const progress = createProgress(ctx); ctx.progress = progress;
  const p = new PlayerController({ world, physics, bus, progress }); ctx.player = p;
  const quests = createQuests(ctx); ctx.quests = quests;
  const sys = new Systems({ world, physics, bus, player: p, progress, combat: combat as unknown as CombatApi, quests, storage: null });
  const tr = new Traversal({ world, physics, bus, player: p, progress, combat: combat as unknown as CombatApi, quests, storage: null, systems: sys });
  const intent = emptyIntent();
  const r: Rig = {
    tr, sys, p, world, env, bus, progress, quests, intent, log,
    of: <K extends EventName>(name: K) => log.filter((l) => l.name === name).map((l) => l.e as SimEvents[K]),
    triggers: (id) => log.filter((l) => l.name === 'trigger' && (l.e as { id: string }).id === id).length,
    run(seconds, each) {
      const n = Math.round(seconds / DT);
      for (let i = 0; i < n; i++) {
        Object.assign(intent, emptyIntent());
        const stop = each?.(i * DT);
        env.step(DT);
        physics.update(DT);
        if (p.mode === 'sail') sys.steerToward(intent.moveX, intent.moveZ, intent.sprint);
        sys.preStep(DT);
        tr.preStep(DT, intent);
        p.step(DT, intent);
        progress.step(DT);
        quests.step(DT);
        sys.step(DT);
        tr.step(DT);
        if (stop) return (i + 1) * DT;
      }
      return n * DT;
    },
    stand(x, z, hint = 300) {
      p.teleport(x, physics.groundAt(x, z, hint)! + 0.05, z, 0);
      r.run(0.4);
      expect(p.mode, `stand ${x.toFixed(1)},${z.toFixed(1)}`).toBe('ground');
    },
  };
  r.run(DT);
  return r;
}

const deepPlaces = PLACES.filter((p) => p.layer === 'deep');
const dist2 = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);

// =================================================================================================
describe('placements against the terrain', () => {
  it('every Dry Deep place has a riser within 90 m; Lanternroot and Maelstrom Keep have their own', () => {
    for (const pl of deepPlaces) {
      const d = Math.min(...RISERS.map((r) => dist2(r.x, r.z, pl.x, pl.z)));
      expect(d, pl.id).toBeLessThan(90);
    }
    const lr = PLACES.find((p) => p.id === 'lanternroot')!;
    const near = Math.min(...RISERS.map((r) => dist2(r.x, r.z, lr.x, lr.z)));
    // the island and its shelves roof over everything closer (checked below: no open sea nearer)
    expect(near).toBeLessThan(76);
    const keep = RISERS.find((r) => r.id === 'riser_keep')!;
    expect(dist2(keep.x, keep.z, MAELSTROM.x, MAELSTROM.z)).toBeLessThan(40);
    expect(RISERS.length).toBeGreaterThanOrEqual(6);
  });

  it('there is no open-sea column nearer Lanternroot than its riser', () => {
    const lr = RISERS.find((r) => r.id === 'riser_lanternroot')!;
    const dR = dist2(lr.x, lr.z, -80, 95);
    for (let x = -80 - dR + 2; x <= -80 + dR - 2; x += 3) for (let z = 95 - dR + 2; z <= 95 + dR - 2; z += 3) {
      if (dist2(x, z, -80, 95) > dR - 3) continue;
      let open = true;
      for (let a = 0; a < 8 && open; a++) if (T.upperAt(x + Math.cos(a) * 2.5, z + Math.sin(a) * 2.5) > -Infinity) open = false;
      expect(open && T.lowerAt(x, z) < CEIL - 15, `open sea at ${x},${z}`).toBe(false);
    }
  });

  it('riser columns are open from the floor through the ceiling', () => {
    for (const r of RISERS) {
      expect(r.updraft.y0).toBeLessThan(r.floorY);
      for (let a = 0; a < 12; a++) for (const rr of [0, r.r * 0.5, r.r + 1]) {
        const x = r.x + Math.cos(a / 12 * Math.PI * 2) * rr, z = r.z + Math.sin(a / 12 * Math.PI * 2) * rr;
        expect(T.upperAt(x, z), `${r.id} roofed at ${x.toFixed(1)},${z.toFixed(1)}`).toBe(-Infinity);
        if (rr <= r.r) expect(dist2(x, z, MAELSTROM.x, MAELSTROM.z), r.id).toBeGreaterThan(MAELSTROM.rHole);
        if (!r.water) expect(inTrenchMassif(x, z), r.id).toBe(false);
      }
      if (r.water) {
        expect(inTrenchMassif(r.x, r.z)).toBe(true);
      } else {
        expect(r.floorY, r.id).toBeLessThan(CEIL - 15);
        expect(r.topY).toBeGreaterThan(CEIL + 5);
      }
    }
  });

  it('root lift paths never pass through rock (every 0.5 m), and end on the ground', () => {
    for (const l of LIFTS) {
      for (let i = 1; i < l.path.length; i++) {
        const a = l.path[i - 1], b = l.path[i], L = a.distanceTo(b);
        for (let s = 0; s <= L; s += 0.5) {
          const q = a.clone().lerp(b, s / L);
          expect(bodyClear(T, q.x, q.y, q.z), `${l.id} seg ${i} at ${q.x.toFixed(1)},${q.y.toFixed(1)},${q.z.toFixed(1)}`).toBe(true);
        }
      }
      const a = l.path[0], b = l.path[l.path.length - 1];
      expect(a.y).toBeLessThan(CEIL - 20);
      expect(b.y).toBeGreaterThan(1.5);
      expect(l.seconds).toBeGreaterThanOrEqual(6);
      expect(l.seconds).toBeLessThanOrEqual(8);
    }
    const near = (id: string, x: number, z: number, r: number, end: 0 | 1) => {
      const l = LIFTS.find((q) => q.id === id)!, p = end ? l.path[l.path.length - 1] : l.path[0];
      expect(dist2(p.x, p.z, x, z), `${id} ${end ? 'top' : 'bottom'}`).toBeLessThan(r);
    };
    near('driftwood', -80, 95, 34, 0); near('driftwood', -70, 103, 13, 1);
    near('ember', 165, 22, 15, 0); near('ember', 150, 22, 10, 1);
  });

  // STORYRUN finding 3: the spot stood 0.3 m off the deck's edge, so its prompt snapped to the ground 4 m
  // under the deck the cable leaves from, and nobody on the deck was offered the ride
  it('the Twin Palms zipline is taken from the lookout deck its cable leaves', () => {
    const P = new Physics(T);
    const site = buildSites(T).find((x) => x.name === 'lookout')!;
    P.addMesh(site.collision!.getAttribute('position').array as Float32Array, null);
    P.sync();
    const z = ZIPLINES.find((x) => x.id === 'zip_palms')!;
    const deck = P.groundAt(z.at[0], z.at[1], 400)!;
    expect(deck - T.upperAt(z.at[0], z.at[1])).toBeGreaterThan(3);
    expect(Math.abs(z.cable[0].y - PLAYER_TUNING.zipHang - deck)).toBeLessThan(0.6);
  });

  it('every zipline cable clears the terrain (and the sea) by 2.5 m at every metre', () => {
    for (const z of ZIPLINES) {
      expect(z.cable.length).toBeGreaterThanOrEqual(2);
      for (let i = 1; i < z.cable.length; i++) {
        const a = z.cable[i - 1], b = z.cable[i], L = a.distanceTo(b);
        expect(b.y, `${z.id} runs downhill`).toBeLessThan(a.y);
        for (let s = 0; s <= L; s += 1) {
          const q = a.clone().lerp(b, Math.min(1, s / L));
          const top = Math.max(T.upperAt(q.x, q.z), 1.0);
          expect(q.y - top, `${z.id} at ${s.toFixed(0)} m`).toBeGreaterThanOrEqual(2.5);
        }
      }
      // the launch is within reach of the interact spot (directly, or by the climb)
      const c0 = z.cable[0];
      if (z.climb) {
        const last = z.climb[z.climb.length - 1];
        expect(last.distanceTo(new Vector3(c0.x, c0.y - HANG, c0.z))).toBeLessThan(0.05);
        for (let i = 1; i < z.climb.length; i++) {
          const a = z.climb[i - 1], b = z.climb[i], L = a.distanceTo(b);
          for (let s = 0; s <= L; s += 0.5) { const q = a.clone().lerp(b, s / L); expect(bodyClear(T, q.x, q.y, q.z, 0.3), `${z.id} climb`).toBe(true); }
        }
      } else {
        expect(dist2(c0.x, c0.z, z.start.x, z.start.z)).toBeLessThan(2);
      }
    }
    expect(ZIPLINES.map((z) => z.id)).toEqual(expect.arrayContaining(['zip_lookout', 'zip_lighthouse', 'zip_ember', 'zip_stormwatch']));
    expect(ZIPLINES.length).toBeGreaterThanOrEqual(6);
  });

  it('Emberpeak vents stand on their ledges, open to the sky, and top out above the next ledge', () => {
    expect(VENTS.length).toBeGreaterThanOrEqual(5);
    VENTS.forEach((v, i) => {
      const ledge = EMBER_LEDGES[i], next = EMBER_LEDGES[i + 1];
      expect(Math.abs(T.upperAt(v.x, v.z) - ledge[1]), v.id).toBeLessThan(0.6);
      expect(v.y0).toBeLessThan(ledge[1]);
      expect(v.y1, v.id).toBeGreaterThan(next[1] + 5);
      for (let a = 0; a < 12; a++) for (const rr of [0, v.r * 0.5, v.r]) {
        const x = v.x + Math.cos(a / 12 * Math.PI * 2) * rr, z = v.z + Math.sin(a / 12 * Math.PI * 2) * rr;
        expect(T.upperAt(x, z), `${v.id} column`).toBeLessThan(ledge[1] + 1.5);
      }
    });
  });
});

// =================================================================================================
describe('bubble risers', () => {
  it('each dry-floor riser lifts the player from the floor into the sea above the ceiling', () => {
    const r = rig();
    r.progress.give('breather');
    for (const ri of RISERS.filter((q) => !q.water)) {
      r.p.teleport(ri.x + 0.3, ri.floorY + 0.1, ri.z);
      const t = r.run(20, () => r.p.mode === 'swim' && r.p.pos.y > CEIL + 1);
      expect(r.p.mode, ri.id).toBe('swim');
      expect(r.p.pos.y, ri.id).toBeGreaterThan(CEIL);
      expect(t, ri.id).toBeLessThan(16);
    }
    expect(r.quests.flag('riser_falls')).toBe(true);
  });

  it('a riser run into from any side, the stick let go, carries the hero up its middle to the top', () => {
    for (const id of ['riser_falls', 'riser_hollow', 'riser_quarry']) for (let k = 0; k < 6; k++) {
      const r = rig(), ri = RISERS.find((q) => q.id === id)!, a = (k / 6) * Math.PI * 2;
      r.p.teleport(ri.x + Math.sin(a) * 2, ri.floorY + 2, ri.z + Math.cos(a) * 2, 0);
      r.p.vel.set(-Math.sin(a) * 8.5, 0, -Math.cos(a) * 8.5);
      r.run(20, () => r.p.pos.y > CEIL);
      expect(r.p.pos.y, `${id} side ${k}`).toBeGreaterThan(CEIL);
    }
  });

  it('the palace riser lifts a swimmer out of the Trench', () => {
    const r = rig();
    r.progress.give('breather'); r.progress.give('pressureLamp');
    const ri = RISERS.find((q) => q.water)!;
    r.p.teleport(ri.x, ri.floorY + 0.5, ri.z);
    r.run(0.2);
    expect(r.p.mode).toBe('swim');
    const t = r.run(30, () => r.p.pos.y > -12);
    expect(r.p.pos.y).toBeGreaterThan(-12);
    expect(t).toBeLessThan(25);
  });
});

// =================================================================================================
describe('going down', () => {
  it('swimming down through the ceiling turns into a glide, lands, and fires deep:arrived', () => {
    const r = rig();
    r.progress.give('breather');
    const ri = RISERS.find((q) => q.id === 'riser_lanternroot')!;
    // a little off the riser column
    const x = ri.x + 6, z = ri.z;
    r.p.teleport(x, CEIL + 4, z);
    r.run(0.2);
    expect(r.p.mode).toBe('swim');
    r.run(8, () => { r.intent.vertical = -1; return r.p.gliding; });
    expect(r.p.gliding).toBe(true);
    r.run(30, () => r.p.grounded);
    expect(r.p.grounded).toBe(true);
    r.run(0.6);
    expect(r.sys.layer).toBe('deep');
    expect(r.triggers('deep:arrived')).toBe(1);
    // and the Driftwood lift wakes
    expect(r.quests.flag('lift_driftwood')).toBe(true);
    expect(r.quests.interactables.find((i) => i.id === 'lift_driftwood_top')!.enabled).toBe(true);
  });
});

// =================================================================================================
describe('root lifts', () => {
  for (const l of LIFTS) {
    it(`${l.id}: rides up and back down, ending on the ground at each end`, () => {
      const r = rig();
      const a = l.path[0], b = l.path[l.path.length - 1];
      r.stand(a.x, a.z, a.y + 2);
      // found from below / unlocked on arrival
      r.run(0.6);
      if (l.unlock === 'found') expect(r.quests.flag(l.flag)).toBe(true);
      else r.quests.setFlag(l.flag);
      // through the interactable, as the prompt would
      r.quests.use(`lift_${l.id}_bottom`);
      r.run(DT);
      expect(r.tr.lift.active).toBe(true);
      expect(r.p.mode).toBe('scripted');
      let maxBreak = 0;
      const prev = r.p.pos.clone();
      r.run(l.seconds + 0.2, () => { maxBreak = Math.max(maxBreak, prev.distanceTo(r.p.pos)); prev.copy(r.p.pos); });
      expect(r.tr.lift.active).toBe(false);
      r.run(0.5);
      expect(r.p.mode, `${l.id} top`).toBe('ground');
      expect(dist2(r.p.pos.x, r.p.pos.z, b.x, b.z)).toBeLessThan(0.6);
      expect(Math.abs(r.p.pos.y - b.y)).toBeLessThan(0.6);
      expect(maxBreak).toBeLessThan(2); // smooth: no teleport jumps
      // and down again
      r.quests.use(`lift_${l.id}_top`);
      r.run(l.seconds + 0.3);
      r.run(0.5);
      expect(r.p.mode, `${l.id} bottom`).toBe('ground');
      expect(dist2(r.p.pos.x, r.p.pos.z, a.x, a.z)).toBeLessThan(0.6);
      expect(Math.abs(r.p.pos.y - a.y)).toBeLessThan(0.6);
    });
  }

  it('a dormant lift does nothing until woken', () => {
    const r = rig();
    const l = LIFTS.find((q) => q.id === 'ember')!;
    const b = l.path[l.path.length - 1];
    r.stand(b.x, b.z);
    r.quests.use('lift_ember_top');
    r.run(0.2);
    expect(r.tr.lift.active).toBe(false);
    expect(r.of('toast').some((t) => /asleep/.test(t.text))).toBe(true);
  });
});

// =================================================================================================
describe('ziplines', () => {
  for (const z of ZIPLINES) {
    it(`${z.id}: climb (if any), ride the whole cable, let go at the far end`, () => {
      const r = rig();
      const s = z.start;
      r.p.teleport(s.x, s.y + 0.05, s.z);
      r.run(0.3);
      r.quests.use(z.id);
      r.run(DT);
      expect(r.tr.zip.active).toBe(true);
      let zipped = false, maxSpeed = 0;
      r.run(60, () => {
        if (r.p.mode === 'zip') {
          zipped = true;
          maxSpeed = Math.max(maxSpeed, r.p.vel.length());
          expect(bodyClear(T, r.p.pos.x, r.p.pos.y + 0.3, r.p.pos.z, 0.3), `${z.id} rider in rock`).toBe(true);
        }
        return zipped && !r.tr.zip.active;
      });
      expect(zipped).toBe(true);
      expect(r.tr.zip.active).toBe(false);
      expect(dist2(r.p.pos.x, r.p.pos.z, z.to.x, z.to.z), z.id).toBeLessThan(2);
      expect(maxSpeed).toBeLessThanOrEqual(z.maxSpeed + 0.5);
      r.run(3, () => r.p.mode === 'ground' || r.p.mode === 'swim');
      expect(['ground', 'swim']).toContain(r.p.mode);
    });
  }
});

// =================================================================================================
describe('the Emberpeak ascent', () => {
  it('a vent run into from any side carries the hero up its middle, and lets go only where a glide reaches the ledge', () => {
    // halfway review #14: at a run the column threw you out of its far side, back down on the landing
    for (const [vi, v] of VENTS.entries()) for (let k = 0; k < 6; k++) {
      const r = rig(), a = (k / 6) * Math.PI * 2, sx = Math.sin(a), cz = Math.cos(a);
      r.p.teleport(v.x + sx * 1.2, v.y0 + 1.5, v.z + cz * 1.2, 0);
      r.p.vel.set(-sx * 8.5, 0, -cz * 8.5);
      // the stick is held on, straight through, all the way
      r.intent.moveX = -sx; r.intent.moveZ = -cz; r.intent.sprint = true;
      let left = Infinity, wide = 0;
      r.run(14, () => {
        if (r.p.vent === 'up') wide = Math.max(wide, dist2(r.p.pos.x, r.p.pos.z, v.x, v.z));
        if (!r.p.inUpdraft && r.p.pos.y > v.y0 + 3) { left = r.p.pos.y; return true; }
        return false;
      });
      expect(left, `vent ${vi} side ${k}: left at ${left.toFixed(0)} of ${v.y1}`).toBeGreaterThan(v.y1 - 11);
      expect(wide).toBeLessThan(3.2);
    }
  });

  it('rides the vents from the landing to the caldera (no jumps: walk in, steer out, glide) and reaches the summit', () => {
    const r = rig();
    const L = EMBER_LEDGES;
    r.stand(L[0][0], L[0][2]);
    // land a little away from the next vent so we don't step straight into it
    const landing = (i: number): [number, number] => {
      const l = L[i];
      if (i >= VENTS.length) return [207, 4];
      const v = VENTS[i], dx = l[0] - v.x, dz = l[2] - v.z, d = Math.hypot(dx, dz) || 1;
      return [l[0] + (dx / d) * 2.3, l[2] + (dz / d) * 2.3];
    };
    let hop = 0, out = false, glides = 0;
    const log: string[] = [];
    const t = r.run(150, () => {
      const p = r.p.pos, I = r.intent;
      if (r.p.gliding) glides++;
      if (hop >= VENTS.length) return r.p.grounded && r.triggers('summit:reached') > 0;
      const v = VENTS[hop], next = L[hop + 1], [lx, lz] = landing(hop + 1);
      const toward = (x: number, z: number) => {
        const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
        if (d < 0.05) return;
        const m = Math.min(1, d);
        I.moveX = (dx / d) * m; I.moveZ = (dz / d) * m;
      };
      if (r.p.grounded && p.y > next[1] - 4 && dist2(p.x, p.z, next[0], next[2]) < 9) {
        hop++; out = false; log.push(`ledge ${hop} y${p.y.toFixed(0)}`);
        return false;
      }
      if (!out && r.p.inUpdraft && p.y > v.y1 - 12) out = true; // steer out of the side: glide
      if (out) toward(lx, lz); else toward(v.x, v.z);
      if (r.p.grounded && out && p.y < next[1] - 4) out = false; // fell short: walk back into the vent
      return false;
    });
    expect(hop, log.join(', ')).toBe(VENTS.length);
    expect(r.triggers('summit:reached')).toBe(1);
    expect(r.p.pos.y).toBeGreaterThanOrEqual(195);
    expect(glides, log.join(", ") + " t" + t).toBeGreaterThan(0);
    expect(t, log.join(", ")).toBeLessThan(90);
  });
});

// =================================================================================================
describe('Skimmer the manta', () => {
  function inSea(r: Rig, x = 40, z = 20) {
    r.p.teleport(x, r.world.sea.surfaceAt(x, z) - 6, z, 0);
    r.run(0.2);
    expect(r.p.mode).toBe('swim');
  }

  it('the whistle calls the boat on land until you own the manta whistle, then Skimmer in the water', () => {
    const r = rig();
    inSea(r);
    expect(r.tr.whistle()).toBe(false); // no boat, no manta
    expect(r.tr.manta.active).toBe(false);
    r.progress.give('mantaWhistle');
    expect(r.tr.whistle()).toBe(true);
    expect(r.tr.manta.active).toBe(true);
    expect(r.p.mode).toBe('ride');
  });

  it('after the scene of her freedom the ride goes on in open water, not up the beach at Skull Cove', () => {
    for (const side of [-1, 1]) {
      const r = rig();
      r.progress.give('mantaWhistle'); r.progress.give('breather');
      expect(r.tr.breakFree(SKIMMER_HELD, Math.PI)).toBe(true);
      // the scene's own hands on her for its eight seconds: north at full tilt, then up for the leap
      let t = 0;
      r.run(8, () => { t += 1 / 60; r.tr.auto = { yaw: Math.PI, pitch: t < 2.9 ? 0.02 : 1.1, boost: true }; });
      r.tr.auto = null;
      r.tr.settleManta(SKIMMER_AFTER.x, SKIMMER_AFTER.y, SKIMMER_AFTER.z, SKIMMER_AFTER.yaw);
      // the player brings her about, to the left or to the right, for the way down
      const to = (dx: number, dz: number) => { const d = Math.hypot(dx, dz); r.intent.moveX = dx / d; r.intent.moveZ = dz / d; r.intent.camYaw = Math.atan2(dx, dz); };
      r.run(1.2, () => to(side, 0));
      r.run(4, () => to(FIRST_SIGHT[0][0] - r.p.pos.x, FIRST_SIGHT[0][1] - r.p.pos.z));
      expect(r.p.mode, `about by ${side < 0 ? 'west' : 'east'}`).toBe('ride');
    }
  });

  it('flies about 3x swim speed, boosts, steers with the stick, and stays in the water', () => {
    const r = rig();
    r.progress.give('mantaWhistle'); r.progress.give('breather');
    inSea(r);
    r.tr.whistle();
    // north up the open lane at x = 40
    r.run(3, () => { r.intent.moveZ = -1; r.intent.camYaw = Math.PI; });
    expect(r.tr.manta.speed).toBeGreaterThan(14);
    expect(r.tr.manta.speed).toBeLessThan(16);
    expect(r.tr.manta.speed / PLAYER_TUNING.swimUnder).toBeGreaterThan(2.8);
    // sprint-dive along the camera, levelling off near the bottom: fast, and a shallow look down never leaves the sea
    let minY = 0;
    r.run(5, () => { r.intent.moveZ = -1; r.intent.camYaw = Math.PI; r.intent.camPitch = r.tr.manta.pos.y > CEIL + 14 ? -1.1 : -0.25; r.intent.sprint = true; minY = Math.min(minY, r.tr.manta.pos.y); });
    expect(r.tr.manta.speed).toBeGreaterThan(22);
    expect(minY).toBeGreaterThan(CEIL);
    expect(minY).toBeLessThan(CEIL + 4);
    // turn to the west along the floor of the sea
    r.run(1.5, () => { r.intent.moveX = -1; r.intent.camYaw = -Math.PI / 2; });
    expect(Math.abs(r.tr.manta.yaw + Math.PI / 2)).toBeLessThan(0.15);
    expect(r.tr.manta.pos.y).toBeGreaterThan(CEIL);
    expect(minY).toBeGreaterThan(CEIL);
    expect(r.p.mode).toBe('ride');
    // the rider is glued to the seat
    expect(r.p.pos.distanceTo(r.tr.manta.pos)).toBeLessThan(0.5);
  });

  it('ridden down she goes through the floor of the sea, and he glides on into the Dry Deep (halfway review #2)', () => {
    for (const held of [false, true]) { // nose down with the stick, or the dive key held
      const r = rig();
      r.progress.give('mantaWhistle'); r.progress.give('breather');
      inSea(r, FIRST_SIGHT[0][0], FIRST_SIGHT[0][1] + 20);
      r.p.yaw = Math.PI;
      r.tr.whistle();
      const t = r.run(20, () => { if (held) r.intent.vertical = -1; else { r.intent.moveZ = -1; r.intent.camYaw = Math.PI; r.intent.camPitch = -0.9; } return !r.tr.manta.active; });
      expect(t, 'no stop at the bottom').toBeLessThan(held ? 12 : 8);
      expect(r.p.gliding).toBe(true);
      expect(r.p.pos.y).toBeLessThan(CEIL);
      r.run(40, () => r.p.grounded);
      r.run(0.6);
      expect(r.triggers('deep:arrived')).toBe(1);
      expect(r.sys.layer).toBe('deep');
    }
  });

  it('over a shelf or the Trench she still stops at the bottom', () => {
    const r = rig();
    r.progress.give('mantaWhistle'); r.progress.give('breather'); r.progress.give('pressureLamp');
    inSea(r, 122, 150);
    r.tr.whistle();
    r.run(6, () => { r.intent.vertical = -1; });
    expect(r.p.mode).toBe('ride');
  });

  it('breaches the surface in a jump and splashes back in', () => {
    const r = rig();
    r.progress.give('mantaWhistle'); r.progress.give('breather');
    inSea(r);
    r.tr.whistle();
    let air = false, maxUp = -Infinity;
    r.run(10, () => {
      r.intent.moveZ = -1; r.intent.camYaw = Math.PI; r.intent.sprint = true; r.intent.camPitch = 0.6;
      const m = r.tr.manta;
      if (m.airborne) air = true;
      maxUp = Math.max(maxUp, m.pos.y - r.world.sea.surfaceAt(m.pos.x, m.pos.z));
      return air && !m.airborne;
    });
    expect(air).toBe(true);
    expect(maxUp).toBeGreaterThan(1.5);
    expect(r.tr.manta.active).toBe(true);
    expect(r.p.mode).toBe('ride');
  });

  it('ridden at the hole of the Maelstrom she turns along its edge, and never stops dead (the polish run: 300 s)', () => {
    const r = rig();
    r.progress.give('mantaWhistle'); r.progress.give('breather');
    for (const [dx, dz] of [[-60, 0], [-46, 40], [0, 60]]) {
      inSea(r, MAELSTROM.x + dx, MAELSTROM.z + dz);
      r.tr.whistle();
      const was = new Vector3().copy(r.p.pos);
      let still = 0, worst = 0;
      r.run(12, () => {
        const x = MAELSTROM.x - r.p.pos.x, z = MAELSTROM.z - r.p.pos.z, d = Math.hypot(x, z);
        r.intent.moveX = x / d; r.intent.moveZ = z / d; r.intent.camYaw = Math.atan2(x, z);
        still = was.distanceTo(r.p.pos) < 0.02 ? still + DT : 0; worst = Math.max(worst, still); was.copy(r.p.pos);
      });
      expect(r.tr.manta.active).toBe(true);
      expect(worst).toBeLessThan(0.7);
      r.tr.interact();
    }
  });
  it('told only to go down, she goes down: 100 m in under 12 s, near the spot', () => {
    const r = rig();
    r.progress.give('mantaWhistle'); r.progress.give('breather');
    inSea(r, 158, 160);
    r.tr.whistle();
    const a = r.p.pos.clone();
    const t = r.run(20, () => { r.intent.vertical = -1; return r.p.pos.y < a.y - 100; });
    expect(t).toBeLessThan(12);
    expect(Math.hypot(r.p.pos.x - a.x, r.p.pos.z - a.z)).toBeLessThan(15);
  });

  it('ridden down to the floor of the sea she lets the hero through, gliding, into the Dry Deep (mq07 asks for just that)', () => {
    const r = rig();
    r.progress.give('mantaWhistle'); r.progress.give('breather');
    inSea(r, -11, 74);
    r.tr.whistle();
    const t = r.run(30, () => { if (r.p.mode === 'ride') r.intent.vertical = -1; return r.p.grounded; });
    expect(t).toBeLessThan(30);
    expect(r.tr.manta.active).toBe(false);
    expect(r.p.pos.y).toBeLessThan(CEIL - 60);
    expect(r.sys.layer).toBe('deep');
  });

  it('interact dismounts; running into the shallows throws you off', () => {
    const r = rig();
    r.progress.give('mantaWhistle'); r.progress.give('breather');
    inSea(r);
    r.tr.whistle();
    expect(r.tr.interact()).toBe(true);
    expect(r.tr.manta.active).toBe(false);
    expect(r.p.mode).toBe('swim');
    // off Castaway Camp's beach: head for the shore
    inSea(r, -40, 140);
    r.tr.whistle();
    expect(r.tr.manta.active).toBe(true);
    const dx = -70 + 40, dz = 103 - 140, d = Math.hypot(dx, dz);
    r.run(15, () => { r.intent.moveX = dx / d; r.intent.moveZ = dz / d; r.intent.camYaw = Math.atan2(dx, dz); return !r.tr.manta.active; });
    expect(r.tr.manta.active).toBe(false);
    expect(['swim', 'ground', 'air']).toContain(r.p.mode);
  });
});

// =================================================================================================
describe('the diving bell', () => {
  it('dives the Sandpiper down to the Dry Deep floor, the player steps out, and it rises again', () => {
    const r = rig();
    r.progress.give('boat');
    r.run(DT);
    const b = r.sys.boat!;
    const x = 40, z = 20;
    b.place(x, z, 0);
    r.p.mount(b);
    r.run(0.2);
    expect(r.sys.sailing).toBe(true);
    expect(r.tr.canBell).toBe(false); // no bell yet
    r.progress.give('divingBell');
    expect(r.tr.canBell).toBe(true);
    expect(r.tr.dive()).toBe(true);
    expect(r.tr.bell.phase).toBe('down');
    const breath0 = r.sys.breath;
    let minBreath = breath0;
    const t = r.run(14, () => { minBreath = Math.min(minBreath, r.sys.breath); return r.tr.bell.phase === 'parked'; });
    expect(t).toBeGreaterThan(9);
    expect(t).toBeLessThan(11);
    expect(minBreath).toBeGreaterThanOrEqual(breath0 - 0.01); // dry inside the bell
    r.run(0.8);
    expect(r.p.mounted).toBe(null);
    expect(r.p.mode).toBe('ground');
    expect(r.p.pos.y).toBeLessThan(CEIL - 20);
    expect(r.triggers('deep:arrived')).toBe(1);
    expect(Math.abs(b.pos.y - T.lowerAt(x, z))).toBeLessThan(1);
    // the boat stays parked; board it and take it back up
    r.run(2);
    expect(Math.abs(b.pos.y - T.lowerAt(x, z))).toBeLessThan(1);
    r.p.mount(b);
    r.run(DT);
    expect(r.tr.canBell).toBe(true);
    expect(r.tr.dive()).toBe(true);
    r.run(11, () => r.tr.bell.phase === 'idle');
    expect(r.tr.bell.phase).toBe('idle');
    r.run(1);
    expect(b.held).toBe(false);
    expect(Math.abs(b.pos.y - r.world.sea.surfaceAt(b.pos.x, b.pos.z))).toBeLessThan(1);
    expect(r.sys.sailing).toBe(true);
    expect(r.p.mode).toBe('sail');
  });

  it('whistled for while the bell is parked below, the Sandpiper comes up and stays up', () => {
    const r = rig();
    r.progress.give('boat'); r.progress.give('divingBell');
    r.run(DT);
    const b = r.sys.boat!;
    b.place(40, 20, 0);
    r.p.mount(b); r.run(0.2);
    r.tr.dive();
    r.run(14, () => r.tr.bell.phase === 'parked');
    r.run(0.8);
    r.p.teleport(60, r.world.sea.surfaceAt(60, 20) - 0.5, 20);
    r.run(0.3);
    expect(r.p.mode).toBe('swim');
    expect(r.tr.whistle()).toBe(true);
    r.run(2);
    expect(r.tr.bell.phase).toBe('idle');
    expect(b.held).toBe(false);
    expect(Math.abs(b.pos.y - r.world.sea.surfaceAt(b.pos.x, b.pos.z))).toBeLessThan(1);
    expect(Math.hypot(b.pos.x - r.p.pos.x, b.pos.z - r.p.pos.z)).toBeLessThan(20);
  });

  it('after stepping out on the Dry Deep floor, walk back, board through the Board prompt and ride it up', () => {
    const r = rig();
    r.progress.give('boat'); r.progress.give('divingBell');
    r.run(DT);
    const b = r.sys.boat!;
    const x = 40, z = 20;
    b.place(x, z, 0);
    r.p.mount(b);
    r.run(0.2);
    expect(r.tr.dive()).toBe(true);
    r.run(14, () => r.tr.bell.phase === 'parked');
    r.run(0.8);
    expect(r.p.mounted).toBe(null);
    expect(r.p.mode).toBe('ground');
    // wander off a few metres, then walk back to the hull until the prompt offers it
    r.run(1.5, () => { r.intent.moveX = 1; });
    expect(r.sys.prompt?.kind === 'board').toBe(false);
    const reached = r.run(8, () => {
      const dx = b.pos.x - r.p.pos.x, dz = b.pos.z - r.p.pos.z, d = Math.hypot(dx, dz);
      r.intent.moveX = (dx / d) * Math.min(1, d / 3); r.intent.moveZ = (dz / d) * Math.min(1, d / 3);
      return r.sys.prompt?.kind === 'board';
    });
    expect(reached).toBeLessThan(8);
    expect(r.sys.prompt).toMatchObject({ kind: 'board', id: 'boat' });
    // the interact button, routed as game.ts routes it
    expect(r.tr.interact() || r.sys.interact()).toBe(true);
    r.run(DT);
    expect(r.p.mounted).toBe(b);
    expect(r.sys.sailing).toBe(true);
    expect(r.tr.bell.phase).toBe('parked');
    expect(r.tr.canBell).toBe(true);
    // and up again
    expect(r.tr.dive()).toBe(true);
    expect(r.tr.bell.phase).toBe('up');
    let maxBreathLoss = 0;
    const b0 = r.sys.breath;
    r.run(12, () => { maxBreathLoss = Math.max(maxBreathLoss, b0 - r.sys.breath); return r.tr.bell.phase === 'idle'; });
    expect(r.tr.bell.phase).toBe('idle');
    expect(maxBreathLoss).toBeLessThan(0.01);
    r.run(1);
    expect(b.held).toBe(false);
    expect(r.p.mounted).toBe(b);
    expect(r.p.mode).toBe('sail');
    expect(Math.abs(b.pos.y - r.world.sea.surfaceAt(b.pos.x, b.pos.z))).toBeLessThan(1);
    expect(Math.hypot(b.pos.x - x, b.pos.z - z)).toBeLessThan(1);
  });
});

// =================================================================================================
describe('hints', () => {
  it('points a player stuck in the Dry Deep at the nearest riser, and stays quiet otherwise', () => {
    const r = rig();
    r.stand(-70, 103);
    r.run(1);
    expect(r.tr.hint()).toBe(null);
    // out on the Dry Deep floor west of Lanternroot, far from any riser or lift
    r.stand(-110, 100, -100);
    r.run(30);
    const h = r.tr.hint();
    expect(h).toMatch(/riser|root lift/);
    expect(h).toMatch(/\d+ m (north|south|east|west)/);
    // walking on, it is not said again with every ten metres (second review #14)
    r.stand(-130, 100, -100);
    r.run(5);
    expect([h, null]).toContain(r.tr.hint());
  });
});

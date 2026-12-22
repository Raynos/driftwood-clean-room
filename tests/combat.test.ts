// Headless combat tests: tuning, spawner, the attack cycle, player attacks, death, leash, habitats.

import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { GameWorld } from '../src/world/world';
import { CEIL, PLACES } from '../src/world/layout';
import { BOSSES, ROSTER, type EnemyId } from '../src/data/roster';
import { ALL_IDS, DEFS, generateSlots, MAX_TOKENS } from '../src/sim/combat';
import { coveragePoints, MAX_LIVE, SLOT_BUDGET, validPoint } from '../src/sim/combat/spawner';
import { calmWorld, lowTide, makeSim, type Sim } from '../src/sim/combat/testkit';
import { ELITE_HP, type Enemy } from '../src/sim/combat/enemy';
import type { SlotDef } from '../src/sim/combat/types';

const world = new GameWorld();
const slots = generateSlots(world);
const slotOf = (id: EnemyId): SlotDef => {
  const s = slots.find((q) => q.defId === id);
  if (!s) throw new Error('no slot for ' + id);
  return s;
};

/** an isolated sim: calm noon, no natural spawns, player standing next to a slot of `id` */
function arena(id: EnemyId, level = 5): { s: Sim; at: SlotDef } {
  const s = makeSim({ level });
  calmWorld(s.world);
  s.combat.naturalSpawns = false;
  const at = slotOf(id);
  s.player.pos.set(at.x, at.y, at.z);
  return { s, at };
}

/** flat dry land near (x, z) */
function landNear(w: GameWorld, x: number, z: number): Vector3 {
  for (let r = 0; r < 30; r += 1) {
    for (let k = 0; k < 12; k++) {
      const px = x + Math.sin(k * 0.52) * r, pz = z + Math.cos(k * 0.52) * r;
      const u = w.terrain.upperAt(px, pz);
      if (!(u > 1.8)) continue;
      const s = Math.hypot(w.terrain.upperAt(px + 2, pz) - w.terrain.upperAt(px - 2, pz), w.terrain.upperAt(px, pz + 2) - w.terrain.upperAt(px, pz - 2)) / 4;
      if (s < 0.25) return new Vector3(px, u, pz);
    }
  }
  throw new Error('no flat land');
}

const noNaN = (s: Sim) => {
  for (const e of s.combat.enemies) expect(Number.isFinite(e.pos.x + e.pos.y + e.pos.z + e.yaw + e.pitch)).toBe(true);
  for (const p of s.combat.projectiles) expect(Number.isFinite(p.pos.x + p.pos.y + p.pos.z)).toBe(true);
};

describe('tuning', () => {
  it('has a tuning record for every roster and boss id', () => {
    expect(ALL_IDS.length).toBe(ROSTER.length + BOSSES.length);
    for (const id of ALL_IDS) {
      const d = DEFS[id];
      expect(d, id).toBeDefined();
      expect(d.attacks.length, id).toBeGreaterThan(0);
      expect(d.hpMul).toBeGreaterThan(0);
      for (const a of d.attacks) {
        if (a.fx === 'buff' || a.fx === 'summon') continue;
        expect(a.shape, `${id}.${a.id} needs a telegraph shape`).not.toBeNull();
        expect(a.windup, `${id}.${a.id} windup`).toBeGreaterThanOrEqual(0.45);
        expect(a.windup, `${id}.${a.id} windup`).toBeLessThanOrEqual(1.2);
      }
    }
  });

  it('every id can spawn and step without NaN', () => {
    const s = makeSim();
    calmWorld(s.world);
    s.world.env.dayPhase = 0.9; // night, for ghosts
    s.combat.naturalSpawns = false;
    const where: Partial<Record<EnemyId, [number, number, number]>> = {
      galeRider: [-212, 20, -212], captainScuttle: [-84, 12, 90], oldHunger: [0, -212, 0],
    };
    for (const id of ALL_IDS) {
      const p = where[id] ?? [slotOf(id).x, slotOf(id).y, slotOf(id).z];
      const e = s.combat.spawn(id, p[0], p[1], p[2]) as Enemy;
      expect(e.hp, id).toBeGreaterThan(0);
      expect(e.hp).toBe(e.maxHp);
      expect(e.name.length).toBeGreaterThan(0);
      expect(e.radius).toBeGreaterThan(0);
    }
    expect(s.events('enemy:spawn').length).toBe(ALL_IDS.length);
    s.player.pos.set(1000, 0, 1000);
    s.step(2);
    noNaN(s);
  });

  it('rares and elites scale hp and size', () => {
    const s = makeSim();
    const p = slotOf('sandCrab');
    const n = s.combat.spawn('sandCrab', p.x, p.y, p.z, { level: 3 });
    const r = s.combat.spawn('sandCrab', p.x, p.y, p.z, { level: 3, rare: true });
    const el = s.combat.spawn('sandCrab', p.x, p.y, p.z, { level: 3, elite: true });
    expect(Math.abs(r.maxHp - n.maxHp * 2)).toBeLessThanOrEqual(1);
    expect(Math.abs(el.maxHp - n.maxHp * ELITE_HP)).toBeLessThanOrEqual(2);
    expect(r.scale).toBeCloseTo(1.15);
    expect(el.scale).toBeCloseTo(1.35);
    expect(r.name).toBe('Golden Scuttler');
  });
});

describe('spawner', () => {
  it('lays out ~SLOT_BUDGET slots, every type placed, every point valid for its habitat', () => {
    expect(slots.length).toBeGreaterThanOrEqual(SLOT_BUDGET - 10);
    expect(slots.length).toBeLessThanOrEqual(SLOT_BUDGET + 10);
    for (const r of ROSTER) expect(slots.some((q) => q.defId === r.id), r.id).toBe(true);
    for (const b of BOSSES) if (!['galeRider', 'captainScuttle', 'oldHunger'].includes(b.id)) expect(slots.some((q) => q.defId === b.id), b.id).toBe(true);
    const T = world.terrain, sea = world.sea;
    for (const q of slots) {
      if (q.kind !== 'normal') continue;
      switch (q.habitat) {
        case 'land': expect(T.upperAt(q.x, q.z), q.defId).toBeGreaterThan(1.6); expect(q.y).toBeCloseTo(T.upperAt(q.x, q.z), 1); break;
        case 'deep': expect(q.y).toBeLessThan(CEIL - 10); expect(q.y).toBeCloseTo(T.lowerAt(q.x, q.z), 1); expect(sea.inWater(q.x, q.y + 0.5, q.z)).toBe(false); break;
        case 'water': expect(sea.inWater(q.x, q.y, q.z), q.defId).toBe(true); expect(0 - sea.floorAt(q.x, q.z)).toBeGreaterThanOrEqual(2.5); break;
        case 'air': expect(q.y).toBeGreaterThan(Math.max(T.upperAt(q.x, q.z), sea.surfaceAt(q.x, q.z))); break;
        case 'deepair': expect(q.y).toBeGreaterThan(T.lowerAt(q.x, q.z)); expect(q.y).toBeLessThan(CEIL); break;
      }
    }
    // each roster type sits in each of its places that has room for its habitat
    for (const r of ROSTER) {
      for (const pid of r.places) {
        if (slots.some((q) => q.defId === r.id && q.place === pid)) continue;
        // only allowed when the place has no valid point for that habitat
        const place = PLACES.find((q) => q.id === pid)!;
        let any = false;
        for (let x = place.x - place.r; x <= place.x + place.r && !any; x += 3) {
          for (let z = place.z - place.r; z <= place.z + place.r && !any; z += 3) any = !!validPoint(world, place, r.habitat, x, z);
        }
        expect(any, `${r.id} missing in ${pid}`).toBe(false);
      }
    }
    const pts = coveragePoints(world);
    const ds = pts.map((p) => Math.min(...slots.map((q) => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)))).sort((a, b) => a - b);
    const within = ds.filter((d) => d <= 35).length / ds.length;
    console.log(`[spawner] ${slots.length} slots; ${(within * 100).toFixed(0)}% of ${pts.length} walk/swim points within 35 m of a slot; median ${ds[ds.length >> 1].toFixed(0)} m`);
    expect(validPoint(world, { id: 'driftwood', name: '', layer: 'surface', x: -80, z: 95, r: 52, band: [1, 3], blurb: '' }, 'land', -70, 103)).toBeNull(); // camp pad
  });

  it('activates slots near the player, caps live enemies, despawns far ones, respects night', () => {
    const s = makeSim({ level: 3 });
    calmWorld(s.world);
    const c = slotOf('sandCrab');
    s.player.pos.set(c.x, c.y, c.z);
    s.player.invulnerable = true;
    s.step(1.5);
    const live = s.combat.enemies.filter((e) => e.alive);
    expect(live.length).toBeGreaterThan(3);
    expect(live.length).toBeLessThanOrEqual(MAX_LIVE);
    for (const e of live) expect(e.pos.distanceTo(s.player.pos)).toBeLessThan(80);
    expect(live.some((e) => e.defId === 'lostSailor')).toBe(false);
    // night: the ghosts come out
    s.world.env.dayPhase = 0.9;
    s.step(1);
    expect(s.combat.enemies.some((e) => e.defId === 'lostSailor')).toBe(true);
    // dawn: they fade out
    s.world.env.dayPhase = 0.3;
    s.step(4);
    expect(s.combat.enemies.some((e) => e.defId === 'lostSailor' && !(e as Enemy).removed)).toBe(false);
    // walk away: idle enemies despawn
    s.player.pos.set(150, 0, -100);
    s.step(4);
    expect(s.combat.enemies.filter((e) => e.pos.distanceTo(new Vector3(c.x, c.y, c.z)) < 60).length).toBe(0);
  });

  it('caps the live count in a crowded spot', () => {
    const s = makeSim({ level: 12 });
    calmWorld(s.world);
    s.player.invulnerable = true;
    s.player.pos.set(-150, world.terrain.lowerAt(-150, -150), -150);
    s.step(2);
    expect(s.combat.enemies.filter((e) => e.alive).length).toBeLessThanOrEqual(MAX_LIVE);
  });

  it('respawns a killed slot after 60-90 s, only with the player > 30 m away', () => {
    const s = makeSim({ level: 3 });
    calmWorld(s.world);
    const c = slotOf('puddleJelly');
    s.player.pos.set(c.x + 1, c.y, c.z);
    s.player.invulnerable = true;
    s.step(0.5);
    const e = s.combat.enemies.find((q) => (q as Enemy).slot?.index === c.index)!;
    expect(e).toBeDefined();
    while (e.alive) s.combat.strike(e.id, 'driftSword', 50, 'slash');
    s.step(50);
    expect(s.combat.enemies.some((q) => (q as Enemy).slot?.index === c.index)).toBe(false);
    s.step(45);
    expect(s.combat.enemies.some((q) => (q as Enemy).slot?.index === c.index)).toBe(false); // player still on top of it
    s.player.pos.x += 40;
    s.step(1);
    expect(s.combat.enemies.some((q) => (q as Enemy).slot?.index === c.index)).toBe(true);
  });

  it('a quest whose ground has run dry calls its foes back, not at arm\'s length', () => {
    const s = makeSim({ level: 3 });
    calmWorld(s.world);
    const c = slotOf('puddleJelly'), here = () => s.combat.enemies.some((q) => (q as Enemy).slot?.index === c.index && q.alive);
    s.player.pos.set(c.x + 1, c.y, c.z);
    s.player.invulnerable = true;
    s.step(0.5);
    const e = s.combat.enemies.find((q) => (q as Enemy).slot?.index === c.index)!;
    while (e.alive) s.combat.strike(e.id, 'driftSword', 50, 'slash');
    s.step(3);
    s.combat.restock(c.place, ['puddleJelly']); s.step(1);
    expect(here()).toBe(false);
    s.player.pos.x += 14;
    expect(s.combat.restock(c.place, ['puddleJelly'])).toBeGreaterThan(0);
    s.step(1);
    expect(here()).toBe(true);
  });
});

describe('enemy attack cycle', () => {
  it('aggro -> telegraph -> attack -> damage on a stationary player, never instant', () => {
    const { s } = arena('sandCrab', 2);
    const p = landNear(s.world, s.player.pos.x, s.player.pos.z);
    s.player.pos.copy(p);
    const e = s.combat.spawn('sandCrab', p.x + 4, p.y, p.z, { level: 2 });
    s.step(6);
    const tele = s.log.find((l) => l.name === 'enemy:telegraph' && (l.e as { id: number }).id === e.id);
    const atk = s.log.find((l) => l.name === 'enemy:attack' && (l.e as { id: number }).id === e.id);
    expect(s.events('enemy:aggro').some((a) => a.id === e.id)).toBe(true);
    expect(tele).toBeDefined();
    expect(atk).toBeDefined();
    expect(s.player.taken.length).toBeGreaterThan(0);
    const first = s.player.taken[0];
    expect(first.id).toBe(e.id);
    expect(first.t - tele!.t).toBeGreaterThanOrEqual(0.45 - 1e-6);
    expect(atk!.t).toBeGreaterThan(tele!.t);
    const shape = (tele!.e as { shape: { kind: string } }).shape;
    expect(shape.kind).toBe('cone');
  });

  it('never lets more than two enemies attack at once', () => {
    const { s } = arena('cutthroat', 8);
    const p = landNear(s.world, s.player.pos.x, s.player.pos.z);
    s.player.pos.copy(p);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      s.combat.spawn('cutthroat', p.x + Math.sin(a) * 3, p.y, p.z + Math.cos(a) * 3, { level: 8, aggro: true });
    }
    let max = 0;
    s.step(20, 1 / 60, () => {
      const n = s.combat.enemies.filter((e) => e.ai === 'windup' || e.ai === 'attack').length;
      max = Math.max(max, n);
    });
    expect(max).toBeGreaterThan(0);
    expect(max).toBeLessThanOrEqual(MAX_TOKENS);
    expect(s.player.taken.length).toBeGreaterThan(3);
  });

  it('enemy projectiles: pistol shots, lobbed globs leave burning hazards', () => {
    const { s } = arena('powderMonkey', 8);
    const p = s.player.pos.clone();
    s.combat.spawn('powderMonkey', p.x + 9, p.y, p.z, { level: 8, aggro: true });
    s.step(6);
    expect(s.events('projectile:spawn').length).toBeGreaterThan(0);
    expect(s.player.taken.some((t) => t.kind === 'shot')).toBe(true);

    const b = arena('cinderCrab', 14);
    b.s.combat.spawn('cinderCrab', b.s.player.pos.x + 8, b.s.player.pos.y, b.s.player.pos.z, { level: 14, aggro: true });
    let hazards = 0;
    b.s.step(10, 1 / 60, () => { hazards = Math.max(hazards, (b.s.combat as unknown as { hazards: unknown[] }).hazards.length); });
    expect(hazards).toBeGreaterThan(0);
    expect(b.s.events('aoe').some((a) => a.source === 'enemy')).toBe(true);
  });

  it('flyers dive from altitude and swimmers bite only swimmers', () => {
    const { s } = arena('sandCrab', 3);
    const p = landNear(s.world, s.player.pos.x, s.player.pos.z);
    s.player.pos.copy(p);
    const g = s.combat.spawn('biscuitGull', p.x + 4, p.y + 8, p.z, { level: 3 });
    s.step(1);
    expect(g.pos.y).toBeGreaterThan(p.y + 3);
    s.step(8);
    expect(s.player.taken.some((t) => t.id === g.id) || s.events('enemy:attack').some((a) => a.id === g.id)).toBe(true);

    const w = arena('snapjaw', 5);
    const f = w.s.combat.spawn('snapjaw', w.at.x, w.at.y, w.at.z, { level: 5 });
    w.s.player.pos.set(w.at.x + 3, w.at.y, w.at.z);
    w.s.player.mode = 'swim';
    w.s.step(6);
    expect(w.s.player.taken.some((t) => t.id === f.id)).toBe(true);
    noNaN(w.s);
  });
});

describe('player attacks', () => {
  const setup = () => {
    const { s } = arena('sandCrab', 3);
    const p = new Vector3(-3, 3.0, 172); // Mossback landing pad: flat, outside any (safe) settlement
    s.player.pos.copy(p);
    s.player.invulnerable = true;
    return { s, p };
  };

  it('melee arc: front only, vertical reach, `already`', () => {
    const { s, p } = setup();
    const front = s.combat.spawn('sandCrab', p.x, p.y, p.z + 1.6, { level: 3 });
    const back = s.combat.spawn('sandCrab', p.x, p.y, p.z - 1.6, { level: 3 });
    const chest = new Vector3(p.x, p.y + 1.2, p.z);
    const already = new Set<number>();
    const spec = { origin: chest, yaw: 0, range: 2.2, arc: Math.PI / 2, weapon: 'driftSword' as const, power: 1, kind: 'slash' as const, already };
    const hits = s.combat.melee(spec);
    expect(hits.map((h) => h.enemy.id)).toEqual([front.id]);
    expect(hits[0].amount).toBeGreaterThan(0);
    expect(s.combat.melee(spec)).toEqual([]);
    const spin = s.combat.melee({ ...spec, arc: Math.PI * 2, already: new Set() });
    expect(spin.map((h) => h.enemy.id).sort()).toEqual([front.id, back.id].sort());
    // vertical reach
    const high = new Vector3(p.x, p.y + 6, p.z);
    expect(s.combat.melee({ ...spec, origin: high, arc: Math.PI * 2, already: new Set(), vertical: 1 })).toEqual([]);
    expect(s.events('hit').length).toBe(3);
  });

  it('damage follows the shared formula, including level difference and crits', () => {
    const { s, p } = setup();
    const e = s.combat.spawn('barnacleBruiser', p.x, p.y, p.z + 2, { level: 3 }) as Enemy;
    e.yaw = 0; // facing away from the player: no claw guard
    const r = s.combat.strike(e.id, 'driftSword', 1, 'slash')!;
    expect(r.amount).toBe(Math.round(s.progress.sheet.attack));
    const hi = s.combat.spawn('barnacleBruiser', p.x, p.y, p.z + 2.5, { level: 8 }) as Enemy;
    hi.yaw = 0;
    const r2 = s.combat.strike(hi.id, 'driftSword', 1, 'slash')!;
    expect(r2.amount).toBe(Math.round(s.progress.sheet.attack * (1 - 0.08 * 5)));
    // claws up toward the player: guarded, flagged as blocked
    e.yaw = Math.PI;
    e.ai = 'chase';
    const r3 = s.combat.strike(e.id, 'driftSword', 1, 'slash')!;
    expect(r3.amount).toBe(Math.round(s.progress.sheet.attack * 0.35));
    expect(s.events('hit').at(-1)!.blocked).toBe(true);
    // crits use the sheet's chance and multiplier
    s.progress.sheet.critChance = 1;
    e.yaw = 0;
    const r4 = s.combat.strike(e.id, 'driftSword', 1, 'slash')!;
    expect(r4.crit).toBe(true);
    expect(r4.amount).toBe(Math.round(s.progress.sheet.attack * 1.6));
  });

  it('hitscan: nearest first, pierce, world stops it', () => {
    const { s, p } = setup();
    const a = s.combat.spawn('sandCrab', p.x, p.y, p.z + 3, { level: 3 });
    const b = s.combat.spawn('sandCrab', p.x, p.y, p.z + 6, { level: 3 });
    const o = new Vector3(p.x, p.y + 0.3, p.z);
    const dir = new Vector3(0, 0, 1);
    const one = s.combat.shoot({ origin: o, dir, range: 30, weapon: 'flintlock', power: 0.1, kind: 'shot' });
    expect(one.hits.map((h) => h.enemy.id)).toEqual([a.id]);
    expect(one.end.z).toBeLessThan(p.z + 3.5);
    const two = s.combat.shoot({ origin: o, dir, range: 30, weapon: 'flintlock', power: 0.1, kind: 'shot', pierce: 1 });
    expect(two.hits.map((h) => h.enemy.id)).toEqual([a.id, b.id]);
    const down = s.combat.shoot({ origin: new Vector3(p.x, p.y + 5, p.z - 3), dir: new Vector3(0, -1, 0), range: 20, weapon: 'flintlock', power: 1, kind: 'shot' });
    expect(down.hitWorld).toBe(true);
    expect(down.end.y).toBeLessThan(p.y + 1.5);
    const ray = s.combat.rayEnemies(o, dir, 30);
    expect(ray?.enemy.id).toBe(a.id);
    expect(s.combat.bestTarget(o, dir, 20, 0.8)?.id).toBe(a.id);
    expect(s.combat.near(p.x, p.y, p.z + 6, 1).map((e) => e.id)).toEqual([b.id]);
  });

  it('player projectiles: direct hit, blast, and a ground-hugging wave', () => {
    const { s, p } = setup();
    const a = s.combat.spawn('sandCrab', p.x, p.y, p.z + 5, { level: 3 });
    const b = s.combat.spawn('sandCrab', p.x + 1.2, p.y, p.z + 5.5, { level: 3 });
    s.combat.fire({ kind: 'bolt', origin: new Vector3(p.x, p.y + 0.4, p.z), dir: new Vector3(0, 0, 1), speed: 30, radius: 0.2, range: 20, weapon: 'flintlock', power: 0.1, damageKind: 'bolt' });
    s.step(0.4);
    expect(s.events('hit').some((h) => h.targetId === a.id)).toBe(true);
    expect(s.events('projectile:hit').length).toBe(1);
    s.log.length = 0;
    s.combat.fire({ kind: 'shell', origin: new Vector3(p.x, p.y + 0.4, p.z), dir: new Vector3(0, 0, 1), speed: 30, radius: 0.2, range: 20, weapon: 'blunderbuss', power: 0.1, damageKind: 'blunt', blast: 2.5 });
    s.step(0.4);
    const ids = new Set(s.events('hit').map((h) => h.targetId));
    expect(ids.has(a.id) && ids.has(b.id)).toBe(true);
    expect(s.events('aoe').some((x) => x.source === 'player')).toBe(true);
    // the breaking wave stays on the ground
    const wave = s.combat.fire({ kind: 'wave', origin: new Vector3(p.x, p.y + 0.5, p.z), dir: new Vector3(1, 0, 0), speed: 12, radius: 0.8, range: 10, weapon: 'driftSword', power: 1, damageKind: 'water', hugGround: true, pierce: true });
    for (let i = 0; i < 20 && wave.alive; i++) {
      s.step(1 / 30);
      const g = s.world.groundAt(wave.pos.x, wave.pos.z, wave.pos.y + 1);
      expect(Math.abs(wave.pos.y - Math.max(g, s.world.sea.surfaceAt(wave.pos.x, wave.pos.z)) - 0.4)).toBeLessThan(0.5);
    }
  });

  it('chain lightning: nearest-first on land, everything wet in water', () => {
    const { s, p } = setup();
    const ids = [0, 3, 6, 9.5].map((dz) => s.combat.spawn('sandCrab', p.x, p.y, p.z + 2 + dz, { level: 3 }).id);
    const hits = s.combat.chain(ids[0], 'trident', 0.05, 2, 4);
    expect(hits.map((h) => h.enemy.id)).toEqual(ids.slice(0, 3));
    expect(hits.every((h) => s.events('hit').find((e) => e.targetId === h.enemy.id)?.kind === 'shock')).toBe(true);

    const w = arena('lanternJelly', 8);
    const c = w.at;
    const wet = [0, 2, 4, 5.5].map((dx) => w.s.combat.spawn('lanternJelly', c.x + dx, c.y, c.z, { level: 8 }).id);
    for (const id of wet) expect(w.s.world.inWater(w.s.combat.get(id)!.pos.x, w.s.combat.get(id)!.pos.y, w.s.combat.get(id)!.pos.z)).toBe(true);
    const h2 = w.s.combat.chain(wet[0], 'trident', 0.05, 1, 4);
    expect(h2.map((h) => h.enemy.id).sort()).toEqual(wet.slice().sort());
  });

  it('harpoon reel: light foes fly in and stagger, heavy ones refuse', () => {
    const { s, p } = setup();
    const crab = s.combat.spawn('sandCrab', p.x, p.y, p.z + 8, { level: 3 });
    const heavy = s.combat.spawn('barnacleBruiser', p.x + 3, p.y, p.z + 8, { level: 3 });
    expect(s.combat.reel(heavy.id)).toBe(false);
    expect(s.combat.reel(crab.id)).toBe(true);
    s.step(0.55);
    expect(Math.hypot(crab.pos.x - p.x, crab.pos.z - p.z)).toBeLessThan(2);
    expect(crab.ai).toBe('stagger');
  });
});

describe('death, leash, habitats', () => {
  it('death fires once, the corpse lingers 2.5 s, then it is removed', () => {
    const { s } = arena('sandCrab', 3);
    const p = s.player.pos.clone();
    const e = s.combat.spawn('sandCrab', p.x + 2, p.y, p.z, { level: 3 });
    let n = 0;
    while (e.alive && n++ < 50) s.combat.strike(e.id, 'driftSword', 1, 'slash');
    expect(e.alive).toBe(false);
    expect(s.combat.strike(e.id, 'driftSword', 1, 'slash')).toBeNull();
    expect(s.events('enemy:death').filter((d) => d.id === e.id).length).toBe(1);
    expect(s.events('hit').filter((h) => h.killed).length).toBe(1);
    s.step(2.0);
    expect(s.combat.get(e.id)).toBeDefined();
    expect(e.deadT).toBeGreaterThan(1.9);
    s.step(0.6);
    expect(s.combat.get(e.id)).toBeUndefined();
    expect(s.events('enemy:remove').filter((d) => d.id === e.id).length).toBe(1);
    expect(s.events('enemy:death').filter((d) => d.id === e.id).length).toBe(1);
  });

  it('leashes home and heals when pulled too far; drops aggro when the player dies', () => {
    const { s } = arena('cutthroat', 8);
    const home = s.player.pos.clone();
    const e = s.combat.spawn('cutthroat', home.x, home.y, home.z, { level: 8, leash: 12 }) as Enemy;
    s.combat.strike(e.id, 'driftSword', 1, 'slash');
    expect(e.aggro).toBe(true);
    expect(e.hp).toBeLessThan(e.maxHp);
    s.player.invulnerable = true;
    s.player.pos.set(home.x + 40, home.y, home.z);
    s.step(12);
    expect(e.aggro).toBe(false);
    expect(e.hp).toBe(e.maxHp);
    expect(e.pos.distanceTo(home)).toBeLessThan(e.def.wander + 1.5);
    // player death
    s.player.pos.copy(home).x += 2;
    s.player.invulnerable = false;
    s.combat.strike(e.id, 'driftSword', 0.1, 'slash');
    expect(e.aggro).toBe(true);
    s.player.alive = false;
    s.player.mode = 'dead';
    s.step(1);
    expect(e.aggro).toBe(false);
  });

  it('stranded swimmers flop and despawn at low tide; flooded walkers hide', () => {
    const s = makeSim({ level: 5 });
    calmWorld(s.world);
    s.combat.naturalSpawns = false;
    // a shallow spot that is wet at high tide and dry at low tide
    let spot: Vector3 | null = null;
    for (let x = -150; x < -110 && !spot; x += 1) for (let z = 60; z < 95 && !spot; z += 1) {
      const f = s.world.sea.floorAt(x, z);
      if (f > -2.6 && f < -1.6) spot = new Vector3(x, f + 0.6, z);
    }
    expect(spot).not.toBeNull();
    const fish = s.combat.spawn('snapjaw', spot!.x, spot!.y, spot!.z, { level: 5 }) as Enemy;
    s.player.pos.set(spot!.x + 60, 0, spot!.z);
    s.step(0.6);
    expect(fish.ai).not.toBe('stagger');
    lowTide(s.world);
    s.step(1);
    expect(fish.ai).toBe('stagger');
    expect(fish.vars.flop).toBe(1);
    s.step(5);
    expect(fish.removed).toBe(true);

    const t = makeSim({ level: 3 });
    lowTide(t.world);
    t.combat.naturalSpawns = false;
    const dry = new Vector3(spot!.x, t.world.terrain.upperAt(spot!.x, spot!.z), spot!.z);
    const crab = t.combat.spawn('sandCrab', dry.x, dry.y, dry.z, { level: 3 }) as Enemy;
    t.player.pos.set(dry.x + 60, 0, dry.z);
    t.step(0.6);
    expect(crab.ai).not.toBe('hidden');
    t.world.env.tidePhase = 0.05; // the sea pours back in
    t.step(1);
    expect(crab.ai).toBe('hidden');
    expect(t.combat.strike(crab.id, 'driftSword', 1, 'slash')).toBeNull();
  });

  it('peace pauses aggro and natural spawning', () => {
    const { s } = arena('sandCrab', 3);
    const p = s.player.pos.clone();
    const e = s.combat.spawn('sandCrab', p.x + 2, p.y, p.z, { level: 3, aggro: true });
    s.combat.setPeace(5);
    s.step(3);
    expect(e.aggro).toBe(false);
    expect(s.player.taken.length).toBe(0);
  });

  it('clearTag removes tagged enemies', () => {
    const { s } = arena('sandCrab', 3);
    const p = s.player.pos.clone();
    const a = s.combat.spawn('sandCrab', p.x + 5, p.y, p.z, { tag: 'wreck' });
    const b = s.combat.spawn('sandCrab', p.x - 5, p.y, p.z);
    s.combat.clearTag('wreck');
    s.step(0.1);
    expect(s.combat.get(a.id)).toBeUndefined();
    expect(s.combat.get(b.id)).toBeDefined();
  });
});

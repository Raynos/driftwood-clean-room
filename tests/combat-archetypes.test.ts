// Every kind has a trick of its own (playtest p1: most packs folded to repeated slashes). Crab flips and blob splits are in
// combat-feel.test.ts; here: flyers knocked out of a dive, beasts that charge into a wall, plants that
// root in a closing ring, droplets that merge back, fish that leap out of the surf and hop back.
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { GameWorld } from '../src/world/world';
import { calmWorld, makeSim, type Sim } from '../src/sim/combat/testkit';
import type { Enemy } from '../src/sim/combat/enemy';
import type { SimEvents } from '../src/sim/api';
import { beginAttack } from '../src/sim/combat/attacks';
import { atkById } from '../src/sim/combat/defs';
import { BREACH_FLOP, DAZED_TAKEN, GROUNDED_TAKEN, HOP_BACK_T, MERGE_T, SWAT_KNOCK, SWAT_T } from '../src/sim/combat/tricks';
import { generateSlots } from '../src/sim/combat';

const world = new GameWorld();
const slots = generateSlots(world);

function sim(level = 8): Sim {
  const s = makeSim({ level, world });
  calmWorld(s.world);
  s.combat.naturalSpawns = false;
  return s;
}
function tricks(s: Sim): SimEvents['enemy:trick'][] {
  const out: SimEvents['enemy:trick'][] = [];
  s.bus.on('enemy:trick', (e) => out.push(e));
  return out;
}
const hit = (s: Sim, e: Enemy, knock = 2) => s.combat.playerHit(e, 'driftSword', 0.2, 'slash', e.pos.clone(), new Vector3(0, 0, -1), knock, null);
function stepUntil(s: Sim, ok: () => boolean, max = 4): void {
  for (let t = 0; t < max && !ok(); t += 1 / 30) s.step(1 / 30);
}
/** a land point on Twin Palms (a 9 m islet: the surf is a few metres off in any direction) */
function islet(s: Sim): Vector3 {
  const x = -8, z = 128;
  return new Vector3(x, s.world.groundAt(x, z, 20), z);
}
/** first point from (x, z) along (dx, dz) where the sea is deep enough to swim */
function seaFrom(s: Sim, x: number, z: number, dx: number, dz: number): Vector3 {
  for (let d = 1; d < 40; d += 0.5) {
    const px = x + dx * d, pz = z + dz * d, g = s.world.groundAt(px, pz, 20);
    if (s.world.sea.level - g > 2.5) return new Vector3(px, s.world.sea.level - 1, pz);
  }
  throw new Error('no sea');
}

describe('each kind has its trick', () => {
  it('flyer: a gull hit mid-dive is knocked out of the air, soft, then takes off again', () => {
    const s = sim(3), ev = tricks(s);
    const land = slots.find((q) => q.defId === 'sandCrab' && q.habitat === 'land')!;
    const g = s.world.groundAt(land.x, land.z, 30);
    s.player.pos.set(land.x, g, land.z);
    const e = s.combat.spawn('biscuitGull', land.x + 6, g + 6, land.z, { level: 3, aggro: true }) as Enemy;
    s.step(0.2);
    beginAttack(s.combat, e, atkById(e.def, 'dive')!);
    stepUntil(s, () => e.ai === 'attack');
    expect(e.ai).toBe('attack');
    hit(s, e, 2); // a light tap does not bring it down
    expect(e.sp).not.toBe('grounded');
    hit(s, e, SWAT_KNOCK);
    expect(e.sp).toBe('grounded');
    expect(e.dmgIn).toBe(GROUNDED_TAKEN);
    expect(e.pos.y - g).toBeLessThan(1.5);
    expect(ev.some((t) => t.what === 'swat' && t.id === e.id)).toBe(true);
    s.step(SWAT_T + 0.3);
    expect(e.sp).not.toBe('grounded');
    expect(e.dmgIn).toBe(1);
  });

  it('beast: a skink charging into the surf stops dead, dazed and soft', () => {
    const s = sim(8), ev = tricks(s), at = islet(s);
    const sea = seaFrom(s, at.x, at.z, 1, 0);
    s.player.pos.set(at.x + 3, s.world.groundAt(at.x + 3, at.z, 20), at.z);
    const e = s.combat.spawn('mossSkink', at.x - 3, at.y, at.z, { level: 8, aggro: true }) as Enemy;
    s.step(0.1);
    beginAttack(s.combat, e, atkById(e.def, 'charge')!);
    stepUntil(s, () => e.ai === 'attack');
    s.player.pos.set(at.x, at.y, at.z + 30); // rolled aside: the charge runs on toward the water
    stepUntil(s, () => !!e.vars.daze || e.ai === 'recover', 2);
    expect(e.vars.daze).toBe(1);
    expect(e.dmgIn).toBe(DAZED_TAKEN);
    expect(e.pos.x).toBeLessThan(sea.x);
    expect(ev.some((t) => t.what === 'wall')).toBe(true);
    s.step(2.6);
    expect(e.vars.daze).toBe(0);
    expect(e.dmgIn).toBe(1);
  });

  it('plant: a snapvine roots a hero who stays in the closing ring, not one who rolls out', () => {
    for (const leave of [false, true]) {
      const s = sim(8);
      const land = slots.find((q) => q.defId === 'snapvine')!;
      const g = s.world.groundAt(land.x, land.z, land.y + 3);
      const e = s.combat.spawn('snapvine', land.x, g, land.z, { level: 8, aggro: true }) as Enemy;
      s.player.pos.set(land.x + 5, s.world.groundAt(land.x + 5, land.z, g + 3), land.z);
      s.step(0.1);
      beginAttack(s.combat, e, atkById(e.def, 'tangle')!);
      s.step(0.4);
      if (leave) s.player.pos.set(land.x + 5, s.world.groundAt(land.x + 5, land.z + 4, g + 3), land.z + 4);
      s.step(1.0);
      expect(s.player.rooted > 0, leave ? 'rolled out' : 'stood in it').toBe(!leave);
    }
  });

  it('blob: droplets left alive run back together into one jelly that does not split again', () => {
    const s = sim(2), ev = tricks(s);
    const land = slots.find((q) => q.defId === 'sandCrab' && q.habitat === 'land')!;
    const g = s.world.groundAt(land.x, land.z, 30);
    s.player.pos.set(land.x + 9, g, land.z);
    const e = s.combat.spawn('puddleJelly', land.x, g, land.z, { level: 2 }) as Enemy;
    s.combat.playerHit(e, 'driftSword', 100, 'slash', e.pos.clone(), new Vector3(0, 0, -1), 0, null);
    const drops = s.combat.enemies.filter((o) => o.alive && o.vars.small) as Enemy[];
    expect(drops.length).toBe(2);
    s.step(MERGE_T + 0.1);
    drops[1].pos.copy(drops[0].pos).add(new Vector3(0.5, 0, 0));
    s.step(0.4);
    const now = s.combat.enemies.filter((o) => o.alive && o.defId === 'puddleJelly') as Enemy[];
    expect(now.length).toBe(1);
    expect(now[0].vars.merged).toBe(1);
    expect(now[0].vars.small ?? 0).toBe(0);
    expect(ev.some((t) => t.what === 'merge')).toBe(true);
    s.combat.playerHit(now[0], 'driftSword', 100, 'slash', now[0].pos.clone(), new Vector3(0, 0, -1), 0, null);
    expect(s.combat.enemies.filter((o) => o.alive && o.defId === 'puddleJelly').length).toBe(0);
  });

  it('fish: a snapjaw leaps out of the surf at a hero ashore, flops soft, then hops back into the water', () => {
    const s = sim(5), ev = tricks(s), at = islet(s);
    const sea = seaFrom(s, at.x, at.z, 0, 1);
    // the hero on the beach, a few metres up from where it gets deep
    let shore = at.clone();
    for (let d = 0; d < 20; d += 0.5) {
      const z = at.z + d, g = s.world.groundAt(at.x, z, 20);
      if (g < s.world.sea.level + 0.2) break;
      shore = new Vector3(at.x, g, z);
    }
    s.player.pos.copy(shore);
    at.copy(shore);
    const e = s.combat.spawn('snapjaw', sea.x, sea.y, sea.z, { level: 5, aggro: true }) as Enemy;
    s.step(0.1);
    const a = atkById(e.def, 'breach')!;
    expect(Math.hypot(at.x - sea.x, at.z - sea.z)).toBeLessThan(a.range);
    beginAttack(s.combat, e, a);
    stepUntil(s, () => e.sp === 'flop', 3);
    expect(e.vars.breach).toBe(1);
    expect(e.dmgIn).toBe(GROUNDED_TAKEN);
    expect(Math.hypot(e.pos.x - at.x, e.pos.z - at.z)).toBeLessThan(1.5);
    expect(s.player.taken.length).toBeGreaterThan(0);
    expect(ev.some((t) => t.what === 'breach')).toBe(true);
    s.step(BREACH_FLOP + HOP_BACK_T + 0.6);
    expect(e.alive).toBe(true);
    expect(e.sp).not.toBe('flop');
    expect(e.vars.breach).toBe(0);
    expect(s.world.sea.inWater(e.pos.x, e.pos.y, e.pos.z)).toBe(true);
  });
});

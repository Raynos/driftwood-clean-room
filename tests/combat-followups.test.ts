// Combat follow-ups: charm mods, body separation, notice beats, boss echoes, density / LOD.

import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { GameWorld } from '../src/world/world';
import type { EnemyId } from '../src/data/roster';
import { generateSlots } from '../src/sim/combat/spawner';
import { calmWorld, makeSim, type Sim } from '../src/sim/combat/testkit';
import type { Enemy } from '../src/sim/combat/enemy';
import type { CharmMods } from '../src/sim/combat';

const world = new GameWorld();
const slots = generateSlots(world);
const CAMP = new Vector3(-70, 2.4, 103); // Castaway Camp pad: flat dry land

function sim(level: number, mods?: CharmMods): Sim {
  const s = makeSim({ level, world });
  calmWorld(s.world);
  s.combat.naturalSpawns = false;
  if (mods) (s.progress as { mods?: CharmMods }).mods = { burnOnHit: 0, burnSeconds: 3, shockPower: 1, rareBonus: 0, ...mods };
  s.player.pos.copy(CAMP);
  return s;
}

const fireHits = (s: Sim, id: number) => s.events('hit').filter((h) => h.targetId === id && h.kind === 'fire');

describe('charm mods', () => {
  it('burnOnHit: melee and shots set enemies burning for burnSeconds, as fire hits', () => {
    const s = sim(5, { burnOnHit: 0.3, burnSeconds: 3 });
    s.player.invulnerable = true;
    const e = s.combat.spawn('coralGolem', CAMP.x, CAMP.y, CAMP.z + 2, { level: 5 }) as Enemy;
    const chest = new Vector3(CAMP.x, CAMP.y + 1.2, CAMP.z);
    const [hit] = s.combat.melee({ origin: chest, yaw: 0, range: 3, arc: 2, weapon: 'driftSword', power: 3, kind: 'slash' });
    expect(hit.amount).toBeGreaterThan(20);
    expect(e.vars.burn).toBe(1);
    s.step(1.2);
    expect(fireHits(s, e.id).length).toBe(2);
    s.step(2.2);
    const fire = fireHits(s, e.id);
    expect(fire.length).toBe(6); // a tick every 0.5 s for 3 s
    const total = fire.reduce((a, h) => a + h.amount, 0);
    expect(Math.abs(total - hit.amount * 0.3)).toBeLessThanOrEqual(3);
    expect(e.vars.burn).toBe(0);
    s.step(2);
    expect(fireHits(s, e.id).length).toBe(6);
    // a hitscan shot burns too; strike() (direct damage / burns) does not
    const shot = s.combat.shoot({ origin: chest, dir: new Vector3(0, 0, 1), range: 10, weapon: 'flintlock', power: 1, kind: 'shot' });
    expect(shot.hits.length).toBe(1);
    expect(e.vars.burn).toBe(1);
    s.step(4);
    s.combat.strike(e.id, 'driftSword', 1, 'slash');
    expect(e.vars.burn).toBe(0);
    // burn ticks never stagger or trigger reactions
    expect(e.ai).not.toBe('stagger');
  });

  it('no mods (stub progress): no burn', () => {
    const s = sim(5);
    s.player.invulnerable = true;
    const e = s.combat.spawn('coralGolem', CAMP.x, CAMP.y, CAMP.z + 2, { level: 5 });
    s.combat.melee({ origin: new Vector3(CAMP.x, CAMP.y + 1.2, CAMP.z), yaw: 0, range: 3, arc: 2, weapon: 'driftSword', power: 1, kind: 'slash' });
    s.step(3.5);
    expect(fireHits(s, e.id).length).toBe(0);
  });

  it('burning can finish an enemy off, once', () => {
    const s = sim(5, { burnOnHit: 5, burnSeconds: 1 });
    s.player.invulnerable = true;
    const e = s.combat.spawn('sandCrab', CAMP.x, CAMP.y, CAMP.z + 2, { level: 5 });
    s.combat.melee({ origin: new Vector3(CAMP.x, CAMP.y + 1.2, CAMP.z), yaw: 0, range: 3, arc: 2, weapon: 'driftSword', power: 0.5, kind: 'slash' });
    expect(e.alive).toBe(true);
    s.step(2);
    expect(e.alive).toBe(false);
    expect(s.events('enemy:death').filter((d) => d.id === e.id).length).toBe(1);
  });

  it('shockPower multiplies chain lightning', () => {
    const dmg = (shockPower: number) => {
      const s = sim(10, { shockPower });
      s.player.invulnerable = true;
      const a = s.combat.spawn('coralGolem', CAMP.x, CAMP.y, CAMP.z + 3, { level: 10 });
      const b = s.combat.spawn('coralGolem', CAMP.x + 2.5, CAMP.y, CAMP.z + 3, { level: 10 });
      const hits = s.combat.chain(a.id, 'trident', 2, 2, 8);
      expect(hits.map((h) => h.enemy.id).sort()).toEqual([a.id, b.id].sort());
      expect(s.events('hit').some((h) => h.kind === 'fire')).toBe(false);
      return hits.reduce((t, h) => t + h.amount, 0);
    };
    expect(dmg(1.25) / dmg(1)).toBeCloseTo(1.25, 1);
  });

  it('rareBonus raises the natural rare chance', () => {
    const rares = (rareBonus: number) => {
      const s = sim(3, { rareBonus });
      s.combat.naturalSpawns = true;
      s.player.invulnerable = true;
      let n = 0, r = 0;
      for (const at of slots.filter((q) => q.kind === 'normal' && q.band[1] <= 6).slice(0, 12)) {
        s.player.pos.set(at.x, at.y, at.z);
        s.step(0.3);
      }
      for (const e of s.combat.enemies) if (!e.elite && !e.boss) { n++; if (e.rare) r++; }
      return { n, r };
    };
    const lucky = rares(15); // RARE_CHANCE * 16 = 1
    expect(lucky.n).toBeGreaterThan(10);
    expect(lucky.r).toBe(lucky.n);
    const plain = rares(0);
    expect(plain.r).toBeLessThan(plain.n * 0.4);
  });
});

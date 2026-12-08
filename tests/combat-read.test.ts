// A heavy that answers a tell (game/actions.ts readsTell -> sim MeleeSpec.read): only a heavy pressed after
// the foe's tell began, by a player who was not already pressing, earns the long stagger on a wind-up.
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { READ, readsTell } from '../src/game/actions';
import { READ_STAGGER } from '../src/sim/combat/index';
import { calmWorld, makeSim } from '../src/sim/combat/testkit';
import type { Enemy } from '../src/sim/combat/enemy';

describe('a read of the tell', () => {
  it('a heavy pressed after the tell, from a standstill, reads it; a masher\'s does not', () => {
    const tell = 10;
    expect(readsTell(tell + 0.2, tell - 2, tell)).toBe(true);
    // pressed before the tell began, or too soon after it to have seen it
    expect(readsTell(tell - 0.05, tell - 2, tell)).toBe(false);
    expect(readsTell(tell + READ.react * 0.5, tell - 2, tell)).toBe(false);
    // pressed in a stream of presses (the one before came just before the tell)
    expect(readsTell(tell + 0.2, tell - 0.1, tell)).toBe(false);
    expect(readsTell(tell + 0.2, tell + 0.05, tell)).toBe(false);
  });

  it('caught winding up, a read heavy staggers the foe long; the same heavy unread does not', () => {
    const swing = (read: boolean) => {
      const sim = makeSim({ log: false });
      calmWorld(sim.world);
      const x = -84, z = 84, y = sim.world.groundAt(x, z, 400);
      sim.player.pos.set(x, y, z - 2.2);
      const e = sim.combat.spawn('sandCrab', x, y, z, { aggro: true }) as Enemy;
      let n = 0;
      while (e.ai !== 'windup' && n++ < 60 * 20) sim.step(1 / 60);
      expect(e.ai).toBe('windup');
      const o = new Vector3(x, y + 1, z - 2.2);
      // a light knock (a crab flips only to a big one): the read, not the knock, makes the stagger
      sim.combat.melee({ origin: o, yaw: 0, range: 3.3, arc: Math.PI * 2, vertical: 2.5, weapon: 'driftSword', power: 0.1, kind: 'slash', knock: 4, read: read ? new Set([e.id]) : undefined });
      return { ai: e.ai, stagT: (e as unknown as { stagT: number }).stagT };
    };
    const yes = swing(true), no = swing(false);
    expect(yes.ai).toBe('stagger');
    expect(yes.stagT).toBeGreaterThanOrEqual(READ_STAGGER);
    expect(no.ai === 'stagger' ? no.stagT : 0).toBeLessThan(READ_STAGGER);
  });
});

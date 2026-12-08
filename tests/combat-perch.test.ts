// The Gale-Rider perches out of a fight: it sits on its home spot with its wings folded, lifts off with a
// short tell when it aggroes (no attack in the lift), fights as before, and flies home to perch if it leashes.
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { makeSim, calmWorld } from '../src/sim/combat/testkit';
import { PERCH_LIFT, perchY } from '../src/sim/combat/ai';
import type { Enemy } from '../src/sim/combat/enemy';

describe('the Gale-Rider perches', () => {
  it('sits on its spot, lifts off on aggro with no attack in the lift, and perches again after a leash', () => {
    const s = makeSim({ level: 20 });
    calmWorld(s.world);
    s.combat.naturalSpawns = false;
    const home = new Vector3(-3, 3.0, 172); // the Mossback landing pad: flat, outside any settlement
    s.player.pos.set(home.x + 300, home.y, home.z);
    s.player.invulnerable = true;
    const e = s.combat.spawn('galeRider', home.x, home.y + 14, home.z, { level: 20 }) as unknown as Enemy;
    s.step(12);
    expect(e.aggro).toBe(false);
    expect(e.sp).toBe('perch');
    expect(e.pos.y).toBeCloseTo(perchY(s.combat, e), 1);
    expect(Math.hypot(e.pos.x - e.home.x, e.pos.z - e.home.z)).toBeLessThan(1);

    // the hero walks up: it screeches and lifts off, no attack until the lift is done
    s.player.pos.set(e.pos.x + 12, home.y, e.pos.z);
    const y0 = e.pos.y;
    let woke = -1, firstAtk = -1, t = 0, top = y0;
    s.step(PERCH_LIFT + 3, 1 / 60, () => {
      t += 1 / 60;
      if (woke < 0 && e.aggro) { woke = t; expect(e.sp).toBe('lift'); }
      if (firstAtk < 0 && e.atk) firstAtk = t;
      if (woke > 0 && t < woke + PERCH_LIFT + 0.5) top = Math.max(top, e.pos.y);
    });
    expect(woke).toBeGreaterThan(0);
    expect(firstAtk < 0 || firstAtk - woke >= PERCH_LIFT - 1e-6).toBe(true);
    expect(e.sp).not.toBe('lift');
    expect(top).toBeGreaterThan(y0 + 1.5);

    // the hero runs far off: it leashes, flies home and sits again
    s.player.pos.set(home.x + 400, home.y, home.z);
    s.step(40);
    expect(e.aggro).toBe(false);
    expect(e.sp).toBe('perch');
    expect(Math.hypot(e.pos.x - e.home.x, e.pos.z - e.home.z)).toBeLessThan(1);
  });
});

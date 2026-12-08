import { describe, expect, it } from 'vitest';
import { FLYERS, flyer } from '../src/render/models/flyer';
import { makeCreature, type Creature, type CreatureInput } from '../src/render/models/creatures';

const IN = (): CreatureInput => ({ speed: 0, atk: null, atkPhase: 0, atkU: 0, dead: -1, hurt: 0, aggro: false, pitch: 0, turn: 0, special: false, stagger: false, time: 0 });
const run = (c: Creature, s: CreatureInput, secs: number): void => { for (let i = 0; i < secs * 60; i++) { s.time += 1 / 60; c.update(1 / 60, s); } };
const whole = (c: Creature, name: string, most: number): void => {
  const g = c.rig.geometry, w = g.getAttribute('skinWeight'), p = g.getAttribute('position');
  let worst = 0, bad = 0;
  for (let i = 0; i < w.count; i++) { worst = Math.max(worst, Math.abs(w.getX(i) + w.getY(i) - 1)); if (!Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))) bad++; }
  expect(worst, name).toBeLessThan(1e-5);
  expect(bad, name).toBe(0);
  const tris = g.index!.count / 3, far = c.rig.far!.geometry.index!.count / 3;
  expect(tris, `${name} near`).toBeLessThan(most);
  expect(far, `${name} far`).toBeLessThan(tris * 0.55);
};

describe('the flyers', () => {
  it('build on the old skeleton, skinned whole, inside their budget, wings to the sides', () => {
    for (const [key, L] of Object.entries(FLYERS)) for (const rare of [false, true]) {
      const c = flyer(key, rare);
      for (const b of ['root', 'body', 'head', 'tail', 'feet', 'w1L', 'w2L', 'w1R', 'w2R']) expect(c.rig.bones[b], `${key} ${b}`).toBeDefined();
      whole(c, key, 8000);
      c.rig.geometry.computeBoundingBox();
      const box = c.rig.geometry.boundingBox!;
      expect(box.max.x, key).toBeGreaterThan(L.span * 0.95);
      expect(box.min.x, key).toBeCloseTo(-box.max.x, 2);
    }
  });

  it('are what the game builds for the three kinds and the Gale-Rider', () => {
    for (const key of Object.keys(FLYERS)) expect(makeCreature('flyer', key, false)!.rig.bones.feet, key).toBeDefined();
    expect(Object.keys(FLYERS)).toContain('galerider');
  });

  it('the Gale-Rider is the hawk 1.75 times over, its old joints scaled with it', () => {
    const c = flyer('galerider', false), h = flyer('hawk', false);
    expect(c.rig.bones.head.position.z).toBeCloseTo(h.rig.bones.head.position.z * 1.75, 5);
    expect(c.rig.bones.w2L.position.x).toBeCloseTo(0.5 * FLYERS.galerider.span * 1.75, 5);
    c.rig.geometry.computeBoundingBox();
    expect(c.rig.geometry.boundingBox!.max.x).toBeGreaterThan(2.2);
  });

  it('beat their wings, a moth faster than a bird', () => {
    const beats = (key: string): number => {
      const c = flyer(key, false), s = IN();
      let n = 0, was = 0;
      for (let i = 0; i < 120; i++) { run(c, s, 1 / 60); const a = c.rig.bones.w1L.rotation.z - 0.1; if (a > 0 && was <= 0) n++; was = a; expect(c.rig.bones.w1R.rotation.z).toBeCloseTo(-c.rig.bones.w1L.rotation.z, 6); }
      return n;
    };
    expect(beats('gull')).toBeGreaterThanOrEqual(2);
    expect(beats('moth')).toBeGreaterThan(beats('gull') + 1);
  });

  it('dive with the wings folded back and the feet thrown forward', () => {
    const c = flyer('hawk', false), s = IN();
    run(c, s, 0.3);
    const tucked = c.rig.bones.feet.rotation.x;
    s.atk = 'charge'; s.atkPhase = 0; s.atkU = 0.9; run(c, s, 0.2);
    expect(c.rig.bones.w1L.rotation.z).toBeGreaterThan(0.3);
    s.atkPhase = 1; s.atkU = 0.8; run(c, s, 0.2);
    expect(Math.abs(c.rig.bones.w1L.rotation.y)).toBeGreaterThan(0.6);
    expect(c.rig.bones.feet.rotation.x).toBeLessThan(tucked - 1);
  });

  it('knocked to the ground: down on the breast at the height the sim rests it, wings still, head rolling', () => {
    for (const [key, L] of Object.entries(FLYERS)) {
      const c = flyer(key, false), s = IN();
      run(c, s, 0.3);
      expect(c.rig.bones.body.position.y).toBeGreaterThan(0.2);
      s.sp = 'grounded'; s.spT = 0; run(c, s, 0.6);
      // the sim holds its origin 0.6 of its radius over the ground: the belly comes to the ground
      expect(c.rig.bones.body.position.y - L.tall * 0.5 * (L.big ?? 1) + L.rad * 0.6, key).toBeCloseTo(0, 2);
      let lo = 9, hi = -9, flap = 0;
      for (let i = 0; i < 90; i++) { run(c, s, 1 / 60); const r = c.rig.bones.head.rotation.z; lo = Math.min(lo, r); hi = Math.max(hi, r); flap = Math.max(flap, Math.abs(c.rig.bones.w1L.rotation.z)); }
      expect(hi - lo, key).toBeGreaterThan(0.6);
      expect(flap, key).toBeLessThan(0.2);
      s.sp = ''; run(c, s, 0.5);
      expect(c.rig.bones.body.position.y, key).toBeGreaterThan(0.2);
    }
  });

  it('the Gale-Rider perches with its wings folded and lifts off with them thrown up and wide', () => {
    const c = flyer('galerider', false), s = IN(), B = c.rig.bones, L = FLYERS.galerider;
    s.sp = 'perch'; s.spT = 0; run(c, s, 1.2);
    // standing on its feet where the sim holds a perched flyer (max(0.5, 0.8 radius) over its spot)
    expect(B.body.position.y).toBeCloseTo((L.tall * 0.5 + 0.16) * 1.75 - Math.max(0.5, L.rad * 0.8), 2);
    expect(B.w1L.rotation.z).toBeLessThan(-1.2);
    expect(B.w1R.rotation.z).toBeGreaterThan(1.2);
    s.sp = 'lift'; s.spT = 0; s.aggro = true; run(c, s, 0.1); s.spT = 0.1;
    expect(B.w1L.rotation.z).toBeGreaterThan(0.6);
    expect(Math.abs(B.w1L.rotation.y)).toBeLessThan(0.3);
  });

  it('a dead flyer tumbles with its wings up', () => {
    const c = flyer('gull', false), s = IN();
    s.dead = 0.2; run(c, s, 0.05);
    const r0 = c.rig.bones.body.rotation.z;
    s.dead = 0.4; run(c, s, 0.05);
    expect(c.rig.bones.body.rotation.z).toBeGreaterThan(r0 + 1);
    expect(c.rig.bones.w1L.rotation.z).toBeGreaterThan(0.8);
  });
});

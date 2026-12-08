import { describe, expect, it } from 'vitest';
import { CRABS, crab } from '../src/render/models/crab';
import { glowOf } from '../src/render/models/creatureKit';
import type { CreatureInput } from '../src/render/models/creatures';

const IN = (): CreatureInput => ({ speed: 0, atk: null, atkPhase: 0, atkU: 0, dead: -1, hurt: 0, aggro: false, pitch: 0, turn: 0, special: false, stagger: false, time: 0 });
const run = (c: ReturnType<typeof crab>, s: CreatureInput, secs: number): void => { for (let i = 0; i < secs * 60; i++) { s.time += 1 / 60; c.update(1 / 60, s); } };

describe('sculpted crabs', () => {
  it('every kind builds on the old skeleton, skinned whole, inside its budget', () => {
    for (const k of Object.keys(CRABS)) {
      const c = crab(k, false), g = c.rig.geometry;
      for (const b of ['root', 'body', 'eyes', 'clawL', 'clawR', 'foreL', 'foreR', 'pinL', 'pinR', 'legL0', 'legL1', 'legL2', 'legR0', 'legR1', 'legR2']) expect(c.rig.bones[b], `${k} ${b}`).toBeDefined();
      const w = g.getAttribute('skinWeight'), p = g.getAttribute('position');
      let worst = 0, bad = 0;
      for (let i = 0; i < w.count; i++) { worst = Math.max(worst, Math.abs(w.getX(i) + w.getY(i) - 1)); if (!Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))) bad++; }
      expect(worst, k).toBeLessThan(1e-5);
      expect(bad, k).toBe(0);
      const tris = g.index!.count / 3, far = c.rig.far!.geometry.index!.count / 3;
      expect(tris, `${k} near`).toBeLessThan(k === 'rustjaw' ? 12500 : 9000); // the first boss carries a wreck
      expect(far, `${k} far`).toBeLessThan(tris * 0.55);
      // its feet reach the ground and nothing hangs under it
      g.computeBoundingBox();
      expect(g.boundingBox!.min.y, k).toBeGreaterThan(-0.02);
      expect(g.boundingBox!.min.y, k).toBeLessThan(0.02);
    }
  });

  it('a second body of a kind shares the geometry and owns its glow', () => {
    const a = crab('sand', false), b = crab('sand', false);
    expect(a.rig.geometry).toBe(b.rig.geometry);
    expect(glowOf(a.rig)).not.toBe(glowOf(b.rig));
  });

  it('flips onto its back and rights itself', () => {
    const c = crab('sand', false), s = IN();
    run(c, s, 0.5);
    const up = c.rig.bones.body.position.y;
    s.flip = true; run(c, s, 1);
    expect(Math.abs(c.rig.bones.body.rotation.z)).toBeGreaterThan(Math.PI * 0.9);
    expect(c.rig.bones.body.position.y).toBeGreaterThan(0.3);
    s.flip = false; run(c, s, 1);
    expect(Math.abs(c.rig.bones.body.rotation.z)).toBeLessThan(0.1);
    expect(c.rig.bones.body.position.y).toBeCloseTo(up, 1);
  });

  it('tucks down behind its claws, reels when dazed, and wears a ward or a frenzy as a rim of light', () => {
    const c = crab('rustjaw', false), s = IN();
    run(c, s, 0.5);
    const y0 = c.rig.bones.body.position.y;
    s.sp = 'tuck'; run(c, s, 1);
    expect(c.rig.bones.body.position.y).toBeLessThan(y0 - 0.05);
    expect(c.rig.bones.clawL.rotation.y).toBeLessThan(-1);
    s.sp = 'dazed'; run(c, s, 1);
    let sway = 0;
    for (let i = 0; i < 60; i++) { s.time += 1 / 60; c.update(1 / 60, s); sway = Math.max(sway, Math.abs(c.rig.bones.body.rotation.z)); }
    expect(sway).toBeGreaterThan(0.1);
    s.sp = ''; s.ward = true; run(c, s, 0.1);
    expect(glowOf(c.rig).w).toBeGreaterThan(0.3);
    expect(glowOf(c.rig).z).toBeGreaterThan(glowOf(c.rig).x);
    s.ward = false; s.frenzy = true; run(c, s, 0.1);
    expect(glowOf(c.rig).x).toBeGreaterThan(glowOf(c.rig).z);
    s.frenzy = false; run(c, s, 0.1);
    expect(glowOf(c.rig).w).toBe(0);
  });

  it('dies on its back with its legs folded', () => {
    const c = crab('sand', false), s = IN();
    s.dead = 0; for (let i = 0; i < 60; i++) { s.dead += 1 / 60; s.time += 1 / 60; c.update(1 / 60, s); }
    expect(c.rig.bones.body.rotation.z).toBeCloseTo(Math.PI, 1);
    expect(c.rig.bones.kneeL0.rotation.z).toBeLessThan(-1);
  });
  it('Rustjaw lobs with his small claw and hauls with his great one', () => {
    const c = crab('rustjaw', false), B = c.rig.bones, s = IN();
    run(c, s, 0.2);
    const rest = B.clawL.rotation.x;
    // the lob: the small claw goes up and back over the hull in the windup, the great claw stays put
    s.atk = 'ranged'; s.atkPhase = 0; s.atkU = 1; run(c, s, 0.1);
    expect(B.clawL.rotation.x).toBeLessThan(rest - 1.5);
    expect(B.clawR.rotation.x).toBeCloseTo(-0.35, 5);
    s.atkPhase = 1; s.atkU = 0.8; run(c, s, 0.1);
    expect(B.clawL.rotation.x).toBeGreaterThan(-0.4);
    expect(B.foreL.position.z).toBeGreaterThan(0.4);
    expect(B.pinL.rotation.x).toBeLessThan(-0.6);
    // the haul: thrown out with the pincer open, then shut and drawn back with the body leaning away
    s.atk = 'cast'; s.atkPhase = 1; s.atkU = 0.12; run(c, s, 0.1);
    const out = B.foreR.position.z;
    expect(B.pinR.rotation.x).toBeLessThan(-0.8);
    s.atkU = 0.9; run(c, s, 0.1);
    expect(B.pinR.rotation.x).toBeGreaterThan(-0.1);
    expect(B.foreR.position.z).toBeLessThan(out - 0.1);
    expect(B.body.rotation.x).toBeLessThan(-0.3);
    // another crab's `cast` is the plain two-claw raise
    const o = crab('kingcrab', false), q = IN();
    q.atk = 'cast'; q.atkPhase = 0; q.atkU = 1; run(o, q, 0.1);
    expect(o.rig.bones.clawL.rotation.x).toBeCloseTo(o.rig.bones.clawR.rotation.x, 5);
  });

  it('a routed crab runs with both claws up', () => {
    const c = crab('sand', false), B = c.rig.bones, s = IN();
    run(c, s, 0.2);
    expect(B.clawL.rotation.x).toBeGreaterThan(-0.6);
    s.sp = 'rout'; s.spT = 0; s.speed = 4; run(c, s, 0.6);
    expect(B.clawL.rotation.x).toBeLessThan(-1.2);
    expect(B.clawR.rotation.x).toBeLessThan(-1.2);
    expect(B.pinL.rotation.x).toBeCloseTo(-0.8, 1);
    s.sp = ''; run(c, s, 0.6);
    expect(B.clawL.rotation.x).toBeGreaterThan(-0.6);
  });
});

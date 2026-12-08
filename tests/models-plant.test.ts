import { describe, expect, it } from 'vitest';
import { PLANTS, plant } from '../src/render/models/plant';
import { makeCreature, type Creature, type CreatureInput } from '../src/render/models/creatures';

const IN = (): CreatureInput => ({ speed: 0, atk: null, atkPhase: 0, atkU: 0, dead: -1, hurt: 0, aggro: false, pitch: 0, turn: 0, special: false, stagger: false, time: 0 });
const run = (c: Creature, s: CreatureInput, secs: number): void => { for (let i = 0; i < secs * 60; i++) { s.time += 1 / 60; c.update(1 / 60, s); } };

describe('the Snapvine', () => {
  it('builds on the old skeleton with its new joints, skinned whole, inside its budget, on the ground', () => {
    for (const rare of [false, true]) {
      const c = plant('vine', rare), g = c.rig.geometry, w = g.getAttribute('skinWeight'), p = g.getAttribute('position');
      for (const b of ['root', 's0', 's1', 's2', 'head', 'jaw', 'top', 'leafL', 'leafR', 'wL1', 'wL2', 'wR1', 'wR2', 'cup', 'ring']) expect(c.rig.bones[b], b).toBeDefined();
      let worst = 0, bad = 0;
      for (let i = 0; i < w.count; i++) { worst = Math.max(worst, Math.abs(w.getX(i) + w.getY(i) - 1)); if (!Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))) bad++; }
      expect(worst).toBeLessThan(1e-5);
      expect(bad).toBe(0);
      const tris = g.index!.count / 3;
      expect(tris).toBeLessThan(rare ? 10500 : 9500);
      expect(c.rig.far!.geometry.index!.count / 3).toBeLessThan(tris * 0.55);
      g.computeBoundingBox();
      expect(g.boundingBox!.min.y).toBeGreaterThan(-0.03);
      // the old joints stand where they stood
      expect(c.rig.bones.s1.position.y).toBeCloseTo(0.5, 5);
      expect(c.rig.bones.head.position.y).toBeCloseTo(0.45, 5);
      expect(c.rig.bones.leafL.position.x).toBeCloseTo(0.2, 5);
    }
  });

  it('is what the game builds for the vine and the Greatmaw', () => {
    expect(makeCreature('plant', 'vine', false)!.rig.bones.ring).toBeDefined();
    expect(makeCreature('plant', 'greatmaw', false)!.rig.bones.uL2).toBeDefined();
    expect(Object.keys(PLANTS)).toEqual(['vine', 'greatmaw']);
  });

  it('the Greatmaw: the Snapvine 1.75 times over on the old joints, its trunk drawn longer, two more arms, inside its budget', () => {
    // (its trunk, arms and head are raised by Z(y) = y + 0.4 sstep(0.25, 1.25, y) over the Snapvine's heights)
    const Z = (y: number): number => { const t = Math.min(1, Math.max(0, (y - 0.25) / 1)); return y + 0.4 * t * t * (3 - 2 * t); };
    for (const rare of [false, true]) {
      const c = plant('greatmaw', rare), g = c.rig.geometry, w = g.getAttribute('skinWeight');
      for (const b of ['root', 's0', 's1', 's2', 'head', 'jaw', 'top', 'leafL', 'leafR', 'wL1', 'wL2', 'wR1', 'wR2', 'cup', 'ring', 'uL1', 'uL2', 'uR1', 'uR2']) expect(c.rig.bones[b], b).toBeDefined();
      let worst = 0;
      for (let i = 0; i < w.count; i++) worst = Math.max(worst, Math.abs(w.getX(i) + w.getY(i) - 1));
      expect(worst).toBeLessThan(1e-5);
      expect(g.index!.count / 3 + c.rig.hull!.geometry.index!.count / 3).toBeLessThan(10000);
      expect(c.rig.bones.s1.position.y).toBeCloseTo((Z(0.6) - Z(0.1)) * 1.75, 5);
      expect(c.rig.bones.s2.position.y).toBeCloseTo((Z(1.1) - Z(0.6)) * 1.75, 5);
      expect(c.rig.bones.head.position.y).toBeCloseTo((Z(1.55) - Z(1.1)) * 1.75, 5);
      g.computeBoundingBox();
      expect(g.boundingBox!.max.y).toBeGreaterThan(3);
      expect(g.boundingBox!.min.y).toBeGreaterThan(-0.05);
    }
  });

  it('the Greatmaw bites with its chomp, lashes with every arm ahead and bursts its thorns wide', () => {
    const c = plant('greatmaw', false), s = IN(), B = c.rig.bones;
    s.aggro = true; s.atk = 'heavy'; s.atkPhase = 1; s.atkU = 0.6; run(c, s, 0.1);
    expect(B.s0.rotation.x).toBeGreaterThan(0.3);
    s.atk = 'slam'; s.atkPhase = 0; s.atkU = 0.95; run(c, s, 0.1);
    expect(B.leafL.rotation.z).toBeGreaterThan(0.7);
    expect(B.uL1.rotation.z).toBeGreaterThan(0.5);
    s.atkPhase = 1; s.atkU = 0.7; run(c, s, 0.1);
    expect(B.leafL.rotation.z).toBeLessThan(-0.7);
    expect(B.leafR.rotation.z).toBeGreaterThan(0.7);
    s.atk = 'burst'; s.atkPhase = 1; s.atkU = 0.7; run(c, s, 0.1);
    expect(B.ring.scale.x).toBeGreaterThan(1.2);
    expect(-B.top.rotation.x).toBeGreaterThan(0.8);
  });

  it('spits: rears back with its mouth shut, then throws its head forward, open', () => {
    const c = plant('vine', false), s = IN(), B = c.rig.bones;
    s.aggro = true; s.atk = 'ranged'; s.atkPhase = 0; s.atkU = 0.95; run(c, s, 0.1);
    expect(B.s0.rotation.x).toBeLessThan(-0.1);
    expect(-B.top.rotation.x).toBeLessThan(0.2);
    s.atkPhase = 1; s.atkU = 0.7; run(c, s, 0.1);
    expect(B.s0.rotation.x).toBeGreaterThan(0.15);
    expect(-B.top.rotation.x).toBeGreaterThan(0.8);
  });

  it('bites: wide open on the way back, shut as it comes down', () => {
    const c = plant('vine', false), s = IN(), B = c.rig.bones;
    s.atk = 'lunge'; s.atkPhase = 0; s.atkU = 0.95; run(c, s, 0.1);
    expect(-B.top.rotation.x).toBeGreaterThan(0.8);
    s.atkPhase = 1; s.atkU = 0.98; run(c, s, 0.1);
    expect(B.s1.rotation.x).toBeGreaterThan(0.5);
    expect(-B.top.rotation.x).toBeLessThan(0.1);
  });

  it('tangles: the root ring rears open with the whips, then snaps shut as they come down', () => {
    const c = plant('vine', false), s = IN(), B = c.rig.bones;
    run(c, s, 0.1);
    expect(B.ring.position.y).toBe(0);
    expect(B.ring.scale.x).toBe(1);
    s.atk = 'cast'; s.atkPhase = 0; s.atkU = 0.95; run(c, s, 0.1);
    expect(B.ring.position.y).toBeGreaterThan(0.4);
    expect(B.ring.scale.x).toBeGreaterThan(1.1);
    expect(B.leafL.rotation.z).toBeGreaterThan(0.6);
    expect(B.leafR.rotation.z).toBeLessThan(-0.6);
    s.atkPhase = 1; s.atkU = 0.6; run(c, s, 0.1);
    expect(B.ring.scale.x).toBeCloseTo(0.4, 2);
    expect(B.ring.scale.z).toBeCloseTo(0.4, 2);
    expect(B.leafL.rotation.z).toBeLessThan(-0.8);
    expect(-B.top.rotation.x).toBeLessThan(0.06);
    s.atk = null; run(c, s, 0.1);
    expect(B.ring.scale.x).toBe(1);
  });

  it('ducks into its bulb: the stalk drawn down, the head small, the leaves closed round it', () => {
    const c = plant('vine', false), s = IN(), B = c.rig.bones;
    s.sp = 'duck'; s.spT = 0; run(c, s, 0.8);
    expect(B.s0.scale.y).toBeCloseTo(0.28, 2);
    expect(B.s0.rotation.x).toBeCloseTo(0, 5);
    expect(B.cup.scale.x).toBeCloseTo(0.5, 2);
    expect(B.cup.position.y).toBeCloseTo(0.5, 2);
    expect(-B.top.rotation.x).toBeLessThan(0.05);
    // the head is drawn small and round, not flattened with the stalk
    c.rig.root.updateMatrixWorld(true);
    const e = B.head.matrixWorld.elements, sx = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]);
    expect(sx).toBeGreaterThan(0.55); expect(sx).toBeLessThan(0.7);
    expect(Math.abs(sy - sx)).toBeLessThan(0.06);
    s.sp = ''; run(c, s, 0.8);
    expect(B.s0.scale.y).toBe(1);
    expect(B.cup.scale.x).toBe(1);
  });

  it('wilts when it dies: the stalk over, the whips fallen', () => {
    const c = plant('vine', false), s = IN(), B = c.rig.bones;
    s.dead = 0.9; run(c, s, 0.1);
    expect(B.s0.rotation.x + B.s1.rotation.x + B.s2.rotation.x).toBeCloseTo(1.9, 1);
    expect(B.leafL.rotation.z).toBeLessThan(-1);
    c.rig.root.updateMatrixWorld(true);
    expect(B.head.getWorldPosition(B.head.position.clone()).y).toBeLessThan(0.5);
  });
});

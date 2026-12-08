import { describe, expect, it } from 'vitest';
import { blob, jelly } from '../src/render/models/jelly';
import { glowOf } from '../src/render/models/creatureKit';
import { BakeJob } from '../src/render/models/bake';
import type { Creature, CreatureInput } from '../src/render/models/creatures';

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

describe('the Puddle Jelly', () => {
  it('builds on the old skeleton, skinned whole, inside its budget, its foot on the ground', () => {
    for (const rare of [false, true]) {
      const c = blob('puddle', rare);
      for (const b of ['root', 'body', 'eyes', 'top', 'crest', 'lobe']) expect(c.rig.bones[b], b).toBeDefined();
      whole(c, 'puddle', 4500);
      c.rig.geometry.computeBoundingBox();
      expect(Math.abs(c.rig.geometry.boundingBox!.min.y)).toBeLessThan(0.02);
    }
  });

  it('hides its second lobe and wears its fins; a droplet is a teardrop without them', () => {
    const c = blob('puddle', false), s = IN();
    run(c, s, 0.5);
    expect(c.rig.bones.lobe.scale.x).toBeLessThan(0.01);
    expect(c.rig.bones.crest.scale.x).toBe(1);
    s.small = true; run(c, s, 1);
    expect(c.rig.bones.crest.scale.x).toBeLessThan(0.01);
    expect(c.rig.bones.top.scale.x).toBeLessThan(0.7);
    expect(c.rig.bones.top.scale.y).toBeGreaterThan(1.2);
    expect(glowOf(c.rig).w).toBe(0);
    // about to run back to its twin: it trembles under a pale rim
    let lit = 0;
    for (let i = 0; i < 150; i++) { run(c, s, 1 / 60); lit = Math.max(lit, glowOf(c.rig).w); }
    expect(lit).toBeGreaterThan(0.2);
  });

  it('two lobes pull into one when it has run back together', () => {
    const c = blob('puddle', false), s = IN();
    run(c, s, 0.5);
    s.merged = true; run(c, s, 0.1);
    expect(c.rig.bones.lobe.scale.x).toBeGreaterThan(0.5);
    expect(c.rig.bones.lobe.position.x).toBeGreaterThan(0.3);
    expect(c.rig.bones.body.position.x).toBeLessThan(-0.1);
    run(c, s, 1.5);
    expect(c.rig.bones.lobe.scale.x).toBeLessThan(0.01);
    expect(Math.abs(c.rig.bones.body.position.x)).toBeLessThan(0.01);
  });

  it('lies flat when dead, eyes shut', () => {
    const c = blob('puddle', false), s = IN();
    s.dead = 0;
    for (let i = 0; i < 60; i++) { s.dead += 1 / 60; run(c, s, 1 / 60); }
    expect(c.rig.bones.body.scale.y).toBeLessThan(0.35);
    expect(c.rig.bones.eyes.scale.y).toBeLessThan(0.2);
  });
});

describe('jellyfish', () => {
  it('every kind builds on the old skeleton, skinned whole, inside its budget', () => {
    for (const k of ['lantern', 'abyss', 'wisp']) {
      const c = jelly(k, false);
      for (const b of ['root', 'bell', 'rim', 'eyes', 't0', 'u0', 't4', 'u4', ...(k === 'wisp' ? ['o0', 'o1', 'o2'] : ['a0', 'b0', 'a3', 'b3'])]) expect(c.rig.bones[b], `${k} ${b}`).toBeDefined();
      whole(c, k, 7500);
    }
    expect(jelly('lantern', true).rig.geometry).not.toBe(jelly('lantern', false).rig.geometry);
  });

  it('a smooth bell bakes clean: no vertex is welded to its mirror through the middle', () => {
    const g = jelly('lantern', false).rig.geometry.clone();
    new BakeJob(g, { rays: 8, reach: 0.15 }).step();
    const b = g.getAttribute('aBake');
    // the bell is the first form laid, 33 round by 17 down, and rows 4 to 6 are open dome
    let ridge = 0;
    for (let i = 4; i <= 6; i++) for (let j = 0; j <= 32; j++) ridge = Math.max(ridge, b.getY(i * 33 + j));
    expect(ridge).toBeLessThan(0.2);
  });

  it('the strike of an attack flares the rim and lights its edge; a ward wins over it', () => {
    const c = jelly('lantern', false), s = IN();
    run(c, s, 0.3);
    s.atk = 'burst'; s.atkPhase = 1; s.atkU = 0.7; run(c, s, 0.1);
    expect(c.rig.bones.rim.scale.x).toBeGreaterThan(1.15);
    const g = glowOf(c.rig);
    expect(g.w).toBeGreaterThan(0.3);
    expect(g.x).toBeGreaterThan(g.z);
    s.ward = true; run(c, s, 0.1);
    expect(g.z).toBeGreaterThan(g.x);
    s.ward = false; s.atk = null; run(c, s, 0.1);
    expect(g.w).toBe(0);
  });

  it('a leaping blob stretches, and its face keeps its shape', () => {
    const c = blob('puddle', false), s = IN();
    s.atk = 'slam'; s.atkPhase = 0; s.atkU = 0.9; run(c, s, 0.3);
    const B = c.rig.bones, body = B.body.scale.y / B.body.scale.x;
    expect(body).toBeGreaterThan(1.5);
    c.rig.root.updateMatrixWorld(true);
    const e = B.eyes.matrixWorld.elements, face = Math.hypot(e[4], e[5], e[6]) / Math.hypot(e[0], e[1], e[2]);
    expect(face).toBeLessThan(1 + (body - 1) * 0.35);
    expect(face).toBeGreaterThan(1);
  });

  it('a blinking wisp is drawn in to a spark, whole, and comes back; a dead one sinks flat', () => {
    const c = jelly('wisp', false), s = IN();
    run(c, s, 0.3);
    s.sp = 'blink'; s.spT = 0.35; run(c, s, 1 / 60);
    expect(c.rig.bones.bell.scale.x).toBeLessThan(0.12);
    expect(c.rig.bones.bell.scale.y).toBeLessThan(0.12);
    // half way in it is still a bell: no more than half again as tall as it is wide
    s.spT = 0.175; run(c, s, 1 / 60);
    expect(c.rig.bones.bell.scale.y / c.rig.bones.bell.scale.x).toBeLessThan(1.5);
    expect(c.rig.bones.bell.scale.y / c.rig.bones.bell.scale.x).toBeGreaterThan(1.1);
    s.spT = 0.7; run(c, s, 1 / 60);
    expect(c.rig.bones.bell.scale.x).toBeGreaterThan(0.9);
    s.sp = ''; s.dead = 1; run(c, s, 1 / 60);
    expect(c.rig.bones.bell.scale.y).toBeLessThan(0.5);
  });
  it('a routed jelly draws in narrow and tips over into its flight', () => {
    const c = jelly('abyss', false), s = IN();
    run(c, s, 0.5);
    const tilt = c.rig.bones.bell.rotation.x;
    s.sp = 'rout'; s.spT = 0; run(c, s, 1);
    expect(c.rig.bones.bell.rotation.x).toBeGreaterThan(tilt + 0.25);
    expect(c.rig.bones.bell.scale.x).toBeLessThan(0.95);
    expect(c.rig.bones.bell.scale.y).toBeGreaterThan(1.05);
  });
});

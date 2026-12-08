import { describe, expect, it } from 'vitest';
import { BEASTS, beast } from '../src/render/models/beast';
import { makeCreature, type Creature, type CreatureInput } from '../src/render/models/creatures';

const IN = (): CreatureInput => ({ speed: 0, atk: null, atkPhase: 0, atkU: 0, dead: -1, hurt: 0, aggro: false, pitch: 0, turn: 0, special: false, stagger: false, time: 0 });
const run = (c: Creature, s: CreatureInput, secs: number): void => { for (let i = 0; i < secs * 60; i++) { s.time += 1 / 60; c.update(1 / 60, s); } };

describe('the beasts', () => {
  it('build on the old skeleton, skinned whole, inside their budget, feet on the ground', () => {
    for (const [key, L] of Object.entries(BEASTS)) for (const rare of [false, true]) {
      const c = beast(key, rare), g = c.rig.geometry, w = g.getAttribute('skinWeight'), p = g.getAttribute('position');
      for (const b of ['root', 'body', 'head', 'jaw', 't0', 't1', 't2', 'lFL', 'lFR', 'lBL', 'lBR']) expect(c.rig.bones[b], `${key} ${b}`).toBeDefined();
      let worst = 0, bad = 0;
      for (let i = 0; i < w.count; i++) { worst = Math.max(worst, Math.abs(w.getX(i) + w.getY(i) - 1)); if (!Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))) bad++; }
      expect(worst, key).toBeLessThan(1e-5);
      expect(bad, key).toBe(0);
      const tris = g.index!.count / 3;
      expect(tris, key).toBeLessThan(L.hound ? 10500 : 8500);
      expect(c.rig.far!.geometry.index!.count / 3, key).toBeLessThan(tris * 0.55);
      g.computeBoundingBox();
      expect(Math.abs(g.boundingBox!.min.y), key).toBeLessThan(0.03);
      expect(c.rig.bones.body.position.y, key).toBeCloseTo(L.legH + 0.12, 5);
    }
  });

  it('are what the game builds for both', () => {
    for (const key of Object.keys(BEASTS)) expect(makeCreature('beast', key, false)!.faceY, key).toBeGreaterThan(0);
  });

  it('walk on four legs in two pairs and open the jaw to bite', () => {
    const c = beast('skink', false), s = IN();
    s.speed = 2;
    let swing = 0;
    for (let i = 0; i < 90; i++) { run(c, s, 1 / 60); swing = Math.max(swing, Math.abs(c.rig.bones.lFL.rotation.x)); expect(c.rig.bones.lFL.rotation.x).toBeCloseTo(-c.rig.bones.lFR.rotation.x, 5); }
    expect(swing).toBeGreaterThan(0.3);
    s.speed = 0; s.atk = 'quick'; s.atkPhase = 0; s.atkU = 0.95; run(c, s, 0.2);
    expect(c.rig.bones.jaw.rotation.x).toBeGreaterThan(0.7);
  });

  it('dazed after a wall: legs spread, body low and swaying, head hanging and rolling, jaw slack', () => {
    for (const key of Object.keys(BEASTS)) {
      const c = beast(key, false), s = IN();
      run(c, s, 0.3);
      const stand = c.rig.bones.body.position.y;
      s.sp = 'dazed'; s.spT = 0; run(c, s, 0.6);
      expect(c.rig.bones.lFL.rotation.z, key).toBeCloseTo(0.5, 2);
      expect(c.rig.bones.lFR.rotation.z, key).toBeCloseTo(-0.5, 2);
      expect(c.rig.bones.body.position.y, key).toBeLessThan(stand - 0.03);
      expect(c.rig.bones.jaw.rotation.x, key).toBeGreaterThan(0.5);
      let lo = 9, hi = -9, sway = 0, hang = 9;
      for (let i = 0; i < 120; i++) { run(c, s, 1 / 60); const r = c.rig.bones.head.rotation.z; lo = Math.min(lo, r); hi = Math.max(hi, r); sway = Math.max(sway, Math.abs(c.rig.bones.body.rotation.z)); hang = Math.min(hang, c.rig.bones.head.rotation.x); }
      expect(hi - lo, key).toBeGreaterThan(0.6);
      expect(sway, key).toBeGreaterThan(0.08);
      expect(hang, key).toBeGreaterThan(0.2);
      s.sp = ''; run(c, s, 0.5);
      expect(c.rig.bones.lFL.rotation.z, key).toBe(0);
    }
  });

  it('a stagger that lasts (the wall daze as the sim sends it) flinches, then stands dazed', () => {
    const c = beast('hound', false), s = IN();
    run(c, s, 0.3);
    s.stagger = true; run(c, s, 0.15);
    expect(c.rig.bones.head.rotation.x).toBeLessThan(-0.3);
    expect(c.rig.bones.lFL.rotation.z).toBe(0);
    run(c, s, 0.6);
    expect(c.rig.bones.lFL.rotation.z).toBeCloseTo(0.5, 2);
    expect(c.rig.bones.jaw.rotation.x).toBeGreaterThan(0.5);
    s.stagger = false; run(c, s, 0.5);
    expect(c.rig.bones.lFL.rotation.z).toBe(0);
  });

  it('the hound howls with its muzzle to the sky and charges head down', () => {
    const c = beast('hound', false), s = IN();
    s.atk = 'cast'; s.atkPhase = 1; s.atkU = 0.5; run(c, s, 0.3);
    expect(c.rig.bones.head.rotation.x).toBeLessThan(-0.8);
    expect(c.rig.bones.jaw.rotation.x).toBeGreaterThan(0.6);
    s.atk = 'charge'; s.atkPhase = 1; s.atkU = 0.7; run(c, s, 0.2);
    expect(c.rig.bones.head.rotation.x).toBeGreaterThan(0.25);
  });

  it('a dead beast lies on its side', () => {
    const c = beast('hound', false), s = IN();
    s.dead = 0.7; run(c, s, 0.1);
    expect(c.rig.bones.body.rotation.z).toBeCloseTo(1.5, 1);
    expect(c.rig.bones.body.position.y).toBeLessThan(0.3);
  });
  it('a routed hound runs with its tail tucked, looking back', () => {
    const c = beast('hound', false), s = IN();
    run(c, s, 0.3);
    const tail = c.rig.bones.t0.rotation.x;
    s.sp = 'rout'; s.spT = 0; s.speed = 7; run(c, s, 0.5);
    expect(c.rig.bones.t0.rotation.x).toBeLessThan(tail - 0.6);
    expect(c.rig.bones.jaw.rotation.x).toBeCloseTo(0.05, 5);
    let turn = 0;
    for (let i = 0; i < 120; i++) { s.time += 1 / 60; c.update(1 / 60, s); turn = Math.max(turn, Math.abs(c.rig.bones.head.rotation.y)); }
    expect(turn).toBeGreaterThan(0.5);
  });
});

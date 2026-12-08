import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { WARDEN_BROW } from '../src/sim/combat/bosses';
import { FISH, fish } from '../src/render/models/fish';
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

describe('the fish', () => {
  it('build on the old skeleton, skinned whole, inside their budget', () => {
    for (const [key, L] of Object.entries(FISH)) for (const rare of [false, true]) {
      const c = fish(key, rare);
      for (const b of ['root', 'body', 'jaw', 'finL', 'finR', 'tail', ...Array.from({ length: L.segs }, (_, i) => 's' + i)]) expect(c.rig.bones[b], `${key} ${b}`).toBeDefined();
      expect(c.rig.bones.lure !== undefined, key).toBe(L.kind === 'angler' || L.kind === 'leviathan');
      // (the bosses: near and ink line together under 10k, as the lineup counts them)
      whole(c, key, L.kind === 'warden' || L.kind === 'leviathan' ? 9000 : 8000);
      // the lineup frames a long body by its length, its middle over the disc
      expect(c.span!, key).toBeGreaterThan(L.len * 0.9);
      expect(c.mid!, key).toBeLessThan(0);
    }
  });

  it('are what the game builds for the six kinds and the two bosses', () => {
    for (const key of Object.keys(FISH)) expect(makeCreature('fish', key, false)!.rig.bones.tail, key).toBeDefined();
    expect(Object.keys(FISH)).toEqual(expect.arrayContaining(['warden', 'tideeater']));
  });

  it('the Pearl Warden swims upright, curled under a level head, and straightens into its charge; the sim\'s pearl is on that brow', () => {
    const c = fish('warden', false), s = IN(), B = c.rig.bones, brow = c.brow!;
    expect(brow.y).toBeCloseTo(WARDEN_BROW.up, 1);
    expect(brow.z).toBeCloseTo(WARDEN_BROW.fwd, 1);
    const at = (): THREE.Vector3 => { B.body.updateMatrix(); return brow.clone().applyMatrix4(B.body.matrix); };
    s.aggro = true; run(c, s, 0.5);
    // (the body curls down under a level head: the spine's joints together bend it most of a right angle)
    expect(B.s0.rotation.x + B.s1.rotation.x + B.s2.rotation.x + B.s3.rotation.x).toBeLessThan(-1.4);
    expect(at().distanceTo(brow)).toBeLessThan(0.08);
    s.atk = 'charge'; s.atkPhase = 0; s.atkU = 0.2; run(c, s, 0.05);
    expect(B.s0.rotation.x).toBeLessThan(-0.4);
    s.atkPhase = 1; s.atkU = 0.5; run(c, s, 0.05);
    expect(Math.abs(B.s0.rotation.x + B.s1.rotation.x + B.s2.rotation.x + B.s3.rotation.x)).toBeLessThan(0.3);
    // (the dash throws the body forward a little: the brow goes with it)
    expect(at().distanceTo(brow)).toBeLessThan(0.5);
  });

  it('the bosses keep their size, and keep their near body and ink line far out', () => {
    for (const [key, len] of [['warden', 5.6], ['tideeater', 16]] as const) {
      const c = fish(key, false), g = c.rig.geometry;
      g.computeBoundingBox();
      const box = g.boundingBox!;
      expect(box.max.z - box.min.z, key).toBeGreaterThan(len * 0.95);
      const lod = c.rig.root.children.find((o) => (o as THREE.LOD).isLOD) as THREE.LOD;
      expect(lod.levels[1].distance, key).toBeGreaterThanOrEqual(len * 5 - 1e-6);
    }
    // Old Hunger opens his maw to bite and sways his lures
    const c = fish('tideeater', false), s = IN();
    run(c, s, 0.3);
    s.atk = 'heavy'; s.atkPhase = 0; s.atkU = 0.95; run(c, s, 0.2);
    expect(c.rig.bones.jaw.rotation.x).toBeGreaterThan(0.6);
    const l0 = c.rig.bones.lure.rotation.x; run(c, s, 0.4);
    expect(Math.abs(c.rig.bones.lure.rotation.x - l0)).toBeGreaterThan(0.01);
  });

  it('open the jaw wide to bite and swim with the whole spine', () => {
    const c = fish('snapper', false), s = IN();
    run(c, s, 0.3);
    const rest = c.rig.bones.jaw.rotation.x;
    s.atk = 'bite'; s.atkPhase = 0; s.atkU = 0.95; run(c, s, 0.2);
    expect(c.rig.bones.jaw.rotation.x).toBeGreaterThan(rest + 0.4);
    s.atk = null; s.speed = 4;
    let sway = 0;
    for (let i = 0; i < 60; i++) { run(c, s, 1 / 60); sway = Math.max(sway, Math.abs(c.rig.bones.s1.rotation.y), Math.abs(c.rig.bones.tail.rotation.y)); }
    expect(sway).toBeGreaterThan(0.3);
  });

  it('breach: coiled in the windup, thrown nose up with the jaw wide in the strike', () => {
    const c = fish('shark', false), s = IN();
    s.atk = 'lunge'; s.atkPhase = 0; s.atkU = 0.9; run(c, s, 0.3);
    const coil = Math.abs(c.rig.bones.s0.rotation.y - c.rig.bones.s1.rotation.y);
    expect(coil).toBeGreaterThan(0.6);
    expect(c.rig.bones.body.rotation.x).toBeGreaterThan(0.1);
    s.atkPhase = 1; s.atkU = 0.7; run(c, s, 0.1);
    expect(c.rig.bones.body.rotation.x).toBeLessThan(-0.3);
    expect(c.rig.bones.jaw.rotation.x).toBeGreaterThan(0.5);
  });

  it('flop on their side on the sand, then hop back nose first', () => {
    const c = fish('snapper', false), s = IN();
    s.sp = 'flop'; s.spT = 0; run(c, s, 0.6);
    let lo = 9, hi = -9, lift = 0;
    for (let i = 0; i < 60; i++) { run(c, s, 1 / 60); const r = c.rig.bones.body.rotation.z; lo = Math.min(lo, r); hi = Math.max(hi, r); lift = Math.max(lift, c.rig.bones.body.position.y); }
    expect(lo).toBeGreaterThan(Math.PI / 2 - 0.2);
    expect(hi).toBeLessThan(Math.PI / 2 + 0.2);
    expect(hi - lo).toBeGreaterThan(0.1);
    expect(lift).toBeGreaterThan(0.03);
    s.sp = 'hopback'; s.spT = 0.05; run(c, s, 0.4);
    expect(c.rig.bones.body.rotation.x).toBeLessThan(-0.5);
    expect(Math.abs(c.rig.bones.body.rotation.z)).toBeLessThan(0.3);
    s.spT = 0.55; run(c, s, 0.1);
    expect(c.rig.bones.body.rotation.x).toBeGreaterThan(0.5);
    s.sp = ''; run(c, s, 0.6);
    expect(Math.abs(c.rig.bones.body.rotation.x)).toBeLessThan(0.1);
  });

  it('the Pufferpop swells to strike, and a dead fish floats belly up', () => {
    const c = fish('puffer', false), s = IN();
    run(c, s, 0.3);
    expect(c.rig.bones.body.scale.x).toBeLessThan(1.05);
    s.aggro = true; s.atk = 'burst'; s.atkU = 0.5; run(c, s, 0.8);
    expect(c.rig.bones.body.scale.x).toBeGreaterThan(1.4);
    s.atk = null; s.dead = 0.7; run(c, s, 0.1);
    expect(c.rig.bones.body.rotation.z).toBeCloseTo(Math.PI, 1);
  });
});

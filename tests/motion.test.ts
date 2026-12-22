// Bodies in motion (render/motion.ts) on a real Humanoid, headless: the offsets it lays over the pose.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Humanoid, type MoveAnim } from '../src/render/models/humanoid';
import { BodyMotion, type MotionIn } from '../src/render/motion';
import { addScreenDoor, doorCutAt, setDoorFoes, setScreenDoor } from '../src/render/screenDoor';

const DT = 1 / 60;
/** two bodies fed the same frames, one with the motion layer: what the layer adds */
function pair() {
  const plain = new Humanoid({}), moved = new Humanoid({}), motion = new BodyMotion(moved);
  const step = (s: MotionIn, n = 1) => {
    for (let i = 0; i < n; i++) for (const h of [plain, moved]) {
      h.setMove(s.move, 0.001); h.params.speed = s.speed; h.params.vy = s.vy; h.params.lean = s.turn; h.params.time = plain.params.time;
      h.update(DT);
      if (h === moved) motion.apply(DT, s);
    }
  };
  const d = (f: (h: Humanoid) => number) => f(moved) - f(plain);
  return { plain, moved, motion, step, d };
}
const S = (move: MoveAnim, o: Partial<MotionIn> = {}): MotionIn => ({ move, speed: 0, vy: 0, turn: 0, ...o });

describe('landing', () => {
  const land = (fall: number) => {
    const { step, d } = pair();
    step(S('idle'), 30);
    step(S('fall', { vy: -fall }), 30);
    let low = 0, at = 0;
    for (let i = 0; i < 60; i++) { step(S(i < 12 ? 'land' : 'idle')); const y = d((h) => h.rig.bones.body.position.y); if (y < low) { low = y; at = i; } }
    step(S('idle'), 30);
    return { low, at, after: d((h) => h.rig.bones.body.position.y) };
  };
  it('squashes on landing by the fall, then springs back', () => {
    const soft = land(4), hard = land(14);
    expect(soft.low).toBeLessThan(-0.005);
    expect(hard.low).toBeLessThan(soft.low * 2);
    expect(hard.low).toBeGreaterThan(-0.27);
    expect(hard.at).toBeLessThan(15);
    expect(Math.abs(hard.after)).toBeLessThan(0.005);
  });
  it('a step off a kerb (falling under 2 m/s) does not dip', () => {
    expect(land(1.5).low).toBeGreaterThan(-0.002);
  });
});

describe('weight', () => {
  it('leans into a turn at a run, forward up a slope, and stands straight when still', () => {
    const { step, d } = pair();
    step(S('run', { speed: 6, turn: 0.8 }), 60);
    const roll = d((h) => h.rig.bones.body.rotation.z);
    expect(Math.abs(roll)).toBeGreaterThan(0.08);
    expect(Math.sign(roll)).toBe(-1);
    step(S('run', { speed: 6, turn: 0, slope: 0.5 }), 60);
    expect(d((h) => h.rig.bones.body.rotation.x)).toBeGreaterThan(0.1);
    step(S('idle'), 90);
    expect(Math.abs(d((h) => h.rig.bones.body.rotation.z))).toBeLessThan(0.01);
  });
  it('standing, the weight goes over to one leg within ten seconds', () => {
    const { step, d } = pair();
    let most = 0;
    for (let i = 0; i < 600; i++) { step(S('idle')); most = Math.max(most, Math.abs(d((h) => h.rig.bones.hips.position.x))); }
    expect(most).toBeGreaterThan(0.015);
  });
  it('lays the same offsets on the same frame: nothing piles up', () => {
    const { step, d } = pair();
    step(S('run', { speed: 6, turn: 0.5 }), 120);
    const a = d((h) => h.rig.bones.body.rotation.z);
    step(S('run', { speed: 6, turn: 0.5 }), 120);
    expect(d((h) => h.rig.bones.body.rotation.z)).toBeCloseTo(a, 3);
  });
});

describe('gaze', () => {
  it('turns the head toward whoever speaks, at most 0.8 rad, and lets go', () => {
    const { moved, step, d } = pair();
    moved.root.updateMatrixWorld(true);
    // a speaker off the hero's left shoulder (the body faces +z; +x is its left)
    const who = new THREE.Vector3(3, 1.5, 1.5);
    step(S('idle', { gaze: who }), 60);
    const y = d((h) => h.rig.bones.head.rotation.y);
    expect(y).toBeGreaterThan(0.4);
    expect(y).toBeLessThanOrEqual(0.81);
    step(S('idle', { gaze: null }), 90);
    expect(Math.abs(d((h) => h.rig.bones.head.rotation.y))).toBeLessThan(0.02);
  });
});

describe('rides', () => {
  it('in the boat the body heels with the hull and the tiller arm works the helm', () => {
    const { step, d } = pair();
    step(S('sail', { ride: { roll: 0.3, pitch: 0, steer: 1 } }), 30);
    expect(d((h) => h.rig.bones.body.rotation.z)).toBeCloseTo(0.21, 2);
    expect(Math.abs(d((h) => h.rig.bones.armR.rotation.z))).toBeGreaterThan(0.2);
  });
  it('on a zipline the legs swing when the line slows, and settle', () => {
    const { motion, step } = pair();
    step(S('zip', { speed: 12 }), 30);
    for (let i = 0; i < 20; i++) step(S('zip', { speed: 12 - i * 0.4 }));
    const peak = Math.abs(motion.swing);
    expect(peak).toBeGreaterThan(0.05);
    step(S('zip', { speed: 4 }), 360);
    expect(Math.abs(motion.swing)).toBeLessThan(peak * 0.3);
  });
});

describe('cloth', () => {
  it("the scarf's tails are thrown across by a turn at speed", () => {
    const { step, d } = pair();
    step(S('run', { speed: 7, turn: 0.9 }), 40);
    expect(Math.abs(d((h) => h.rig.bones.tail.rotation.z))).toBeGreaterThan(0.1);
  });
});

describe('folk in the way', () => {
  it('a body on the line from the lens to the hero takes the cut; one off to the side does not', () => {
    const lens = new THREE.Vector3(0, 3, 0);
    setScreenDoor(0, 1.2, 7, 1);
    expect(doorCutAt(new THREE.Vector3(0, 2.2, 3.5), lens)).toBeGreaterThan(0.9);
    expect(doorCutAt(new THREE.Vector3(4, 1.1, 4), lens)).toBe(0);
    setScreenDoor(0, 1.2, 7, 0);
    expect(doorCutAt(new THREE.Vector3(0, 2.2, 3.5), lens)).toBe(0);
  });
  it('whoever a talk has the lens on never stands in dots, however close it is', () => {
    const lens = new THREE.Vector3(0, 1.55, 0);
    for (const d of [2.05, 2.3, 2.6, 3.3, 4.7]) {
      setScreenDoor(0, 1, d, 1);
      for (const [y, z] of [[1.5, d], [1.6, d - 0.16], [1.0, d - 0.18], [0.2, d]]) expect(doorCutAt(new THREE.Vector3(0, y, z), lens), `${d} m, ${y} up`).toBeLessThan(0.02);
    }
  });
  it('in a fight the cut opens toward the foe too: a tuft before a crab goes, the ground past it stays', () => {
    const lens = new THREE.Vector3(0, 3, 0);
    setScreenDoor(0, 1.2, 7, 1);
    // a crab off to the right of the hero line, 6 m out
    const crab = { x: 4, y: 0.3, z: 6, r: 0.4 };
    const tuft = new THREE.Vector3(3.4, 0.7, 5.1), past = new THREE.Vector3(4.6, 0, 7);
    expect(doorCutAt(tuft, lens)).toBeLessThan(0.1);
    setDoorFoes([crab]);
    expect(doorCutAt(tuft, lens)).toBeGreaterThan(0.9);
    expect(doorCutAt(past, lens)).toBe(0);
    setDoorFoes([]);
    expect(doorCutAt(tuft, lens)).toBeLessThan(0.1);
    setScreenDoor(0, 1.2, 7, 0);
  });
  it('a character material takes the cut in its own program', () => {
    const m = new THREE.MeshLambertMaterial();
    m.customProgramCacheKey = () => 'char';
    addScreenDoor(m);
    expect(m.customProgramCacheKey()).toBe('char:door');
    const sh = { uniforms: {} as Record<string, unknown>, fragmentShader: '#include <common>\nvoid main(){\n#include <clipping_planes_fragment>\n}', vertexShader: '' };
    m.onBeforeCompile(sh as never, null as never);
    expect(sh.fragmentShader).toContain('uDoorHero');
    expect(sh.fragmentShader).toContain('discard');
    expect(sh.uniforms.uDoorHero).toBeDefined();
  });
});

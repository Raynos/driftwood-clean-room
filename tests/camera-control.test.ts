// The camera leaves the player in control (Jake's three complaints, Dec 8): it does not drag the view back
// to a foe the hero walks away from, it does not frame a crab at the foot of a tower the hero stands on, it
// waits after a look drag, and in the air it follows a rise, a glide or a zip without a step.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CameraRig, LOOK_GRACE, angDiff, type CamTarget } from '../src/game/camera';
import type { World } from '../src/sim/api';

// open flat ground at y 0: nothing for the boom to hit
const world = {
  raycast: () => null,
  terrain: { groundAt: () => 0 },
  sea: { surfaceAt: () => -1e6 },
} as unknown as World;

function rig(w = 402, h = 874, touch = true) {
  const cam = new THREE.PerspectiveCamera(60, w / h, 0.1, 1000);
  const r = new CameraRig(cam, world);
  r.touch = touch;
  const tg: CamTarget = { pos: new THREE.Vector3(10, 0, 20), eye: 1.6, speed: 0, moveYaw: 0, lift: 0 };
  return { cam, r, tg };
}
const bearing = (from: THREE.Vector3, to: THREE.Vector3) => Math.atan2(to.x - from.x, to.z - from.z);

describe('walking away from a foe', () => {
  for (const off of [2.0, 2.4, 2.8]) {
    it(`the view follows the walk, never round to the foe (the foe ${off} rad off the walk)`, () => {
      const { r, tg } = rig();
      r.snapBehind(0.9);
      for (let i = 0; i < 60; i++) r.update(1 / 60, tg, 10, false);
      // an aggro crab 6 m off, `off` rad from the way the hero walks (north, yaw 0)
      const foe = tg.pos.clone().add(new THREE.Vector3(Math.sin(off) * 6, 0, Math.cos(off) * 6));
      r.fight.foe = foe;
      tg.speed = 4.5; tg.moveYaw = 0;
      let prev = Math.abs(angDiff(r.yaw, 0));
      for (let i = 0; i < 4 * 60; i++) {
        tg.pos.z += 4.5 / 60;
        r.update(1 / 60, tg, 10, false);
        const now = Math.abs(angDiff(r.yaw, 0));
        // every frame the view turns toward the walk or holds; never back toward the crab
        expect(now, `frame ${i}`).toBeLessThanOrEqual(prev + 1e-9);
        expect(Math.abs(angDiff(r.yaw, bearing(tg.pos, foe))), `frame ${i}`).toBeGreaterThan(0.9);
        prev = now;
      }
      expect(r.framed).toBeNull();
      expect(prev).toBeLessThan(0.25);
    });
  }

  it('the hero walking toward the foe or standing by it still frames it', () => {
    const { r, tg } = rig();
    r.snapBehind(0);
    const foe = tg.pos.clone().add(new THREE.Vector3(6, 0, 1));
    r.fight.foe = foe;
    for (let i = 0; i < 60; i++) r.update(1 / 60, tg, 10, false);
    expect(r.framed).toBe(foe);
    tg.speed = 4; tg.moveYaw = bearing(tg.pos, foe);
    r.update(1 / 60, tg, 10, false);
    expect(r.framed).toBe(foe);
  });
});

describe('a foe below the hero (the watchtower)', () => {
  for (const [name, w, h, touch] of [['portrait', 402, 874, true], ['desktop', 1440, 900, false]] as const) {
    it(`${name}: a crab 6 m below changes neither the yaw nor the boom`, () => {
      const go = (withFoe: boolean) => {
        const { cam, r, tg } = rig(w, h, touch);
        tg.pos.set(10, 10, 20); // on the tower's deck
        r.snapBehind(0.4);
        if (withFoe) r.fight.foe = new THREE.Vector3(15, 4, 17); // at the tower's foot, off behind and to the side
        const trace: number[][] = [];
        for (let i = 0; i < 4 * 60; i++) { r.update(1 / 60, tg, 10, false); trace.push([r.yaw, r.dist, cam.position.x, cam.position.y, cam.position.z]); }
        return { trace, framed: r.framed };
      };
      const a = go(false), b = go(true);
      expect(b.framed).toBeNull();
      for (let i = 0; i < a.trace.length; i++) for (let j = 0; j < 5; j++) expect(b.trace[i][j]).toBeCloseTo(a.trace[i][j], 9);
    });
  }

  it('a foe 3 m below, on the slope by the hero, is still framed', () => {
    const { r, tg } = rig();
    tg.pos.set(10, 3, 20);
    const foe = new THREE.Vector3(15, 0, 17);
    r.fight.foe = foe;
    for (let i = 0; i < 30; i++) r.update(1 / 60, tg, 10, false);
    expect(r.framed).toBe(foe);
  });

  it('a foe behind a wall is not framed', () => {
    const walled = { ...world, raycast: () => ({ dist: 1, x: 0, y: 0, z: 0, nx: 1, ny: 0, nz: 0 }) } as unknown as World;
    const r = new CameraRig(new THREE.PerspectiveCamera(60, 0.5, 0.1, 1000), walled);
    const tg: CamTarget = { pos: new THREE.Vector3(10, 0, 20), eye: 1.6, speed: 0, moveYaw: 0, lift: 0 };
    r.fight.foe = new THREE.Vector3(15, 0, 17);
    for (let i = 0; i < 30; i++) r.update(1 / 60, tg, 10, false);
    expect(r.framed).toBeNull();
  });
});

describe('a look drag', () => {
  it(`nothing turns the view for ${LOOK_GRACE} s after it: not the run, not a foe`, () => {
    const { r, tg } = rig();
    r.snapBehind(0);
    for (let i = 0; i < 30; i++) r.update(1 / 60, tg, 10, false);
    // the hero runs east with a crab off to the north-west, and the thumb drags the view round
    tg.speed = 5; tg.moveYaw = Math.PI / 2;
    r.fight.foe = tg.pos.clone().add(new THREE.Vector3(-5, 0, 3));
    r.look(0.6, 0);
    r.update(1 / 60, tg, 0, false);
    const yaw0 = r.yaw;
    for (let i = 1; i < LOOK_GRACE * 60; i++) {
      tg.pos.x += 5 / 60; // (the crab keeps level and in sight)
      r.update(1 / 60, tg, i / 60, false);
      expect(r.yaw, `${(i / 60).toFixed(2)} s after the drag`).toBe(yaw0);
    }
    // and after it, the view does come round
    for (let i = 0; i < 120; i++) { tg.pos.x += 5 / 60; r.update(1 / 60, tg, LOOK_GRACE + i / 60, false); }
    expect(Math.abs(r.yaw - yaw0)).toBeGreaterThan(0.2);
  });
});

describe('in the air', () => {
  /**
   * A flight path from its velocities (as the player's physics makes them: a change of speed takes a few
   * frames, not none), integrated at 1 ms: the hero's feet, horizontal speed, heading and the mode's boom.
   */
  type Leg = (t: number) => { x: number; y: number; z: number; speed: number; yaw: number; boom: number };
  const path = (y0: number, vel: (t: number) => { vx: number; vy: number; vz: number; boom: number }): Leg => {
    const pts: { x: number; y: number; z: number; vx: number; vz: number; boom: number }[] = [];
    let x = 0, y = y0, z = 0, vx = 0, vy = 0, vz = 0;
    for (let i = 0; i <= 8000; i++) {
      const w = vel(i / 1000), k = 1 - Math.exp(-12 / 1000); // the body comes to a new speed in ~0.15 s
      vx += (w.vx - vx) * k; vy += (w.vy - vy) * k; vz += (w.vz - vz) * k;
      pts.push({ x, y, z, vx, vz, boom: w.boom });
      x += vx / 1000; y += vy / 1000; z += vz / 1000;
    }
    return (t) => { const p = pts[Math.min(pts.length - 1, Math.round(t * 1000))]; return { x: p.x, y: p.y, z: p.z, speed: Math.hypot(p.vx, p.vz), yaw: Math.atan2(p.vx, p.vz), boom: p.boom }; };
  };
  // an updraft: a run at the vent, up it at 14 m/s, then out into a glide
  const updraft = path(0, (t) => t < 1 ? { vx: 0, vy: 0, vz: 5, boom: 1 } : t < 3 ? { vx: 0, vy: 14, vz: 0.5, boom: 1 } : { vx: 0, vy: -3, vz: 9, boom: 1.35 });
  // a glide off a cliff: a dive at 25 m/s, pulling out, a bank round to the east
  const glide = path(60, (t) => t < 1.4 ? { vx: 0, vy: -25, vz: 12, boom: 1.35 } : { vx: 12 * Math.sin((t - 1.4) * 0.5), vy: -3, vz: 12 * Math.cos((t - 1.4) * 0.5), boom: 1.35 });
  // a zip line down off the lookout at 18 m/s, then the drop off its end
  const zip = path(20, (t) => t < 3 ? { vx: 0, vy: -6, vz: 17, boom: 1.25 } : { vx: 0, vy: -12, vz: 6, boom: 1 });

  for (const [name, leg, secs] of [['an updraft rise', updraft, 5], ['a glide', glide, 5], ['a zip', zip, 3.6]] as const) {
    for (const fps of [30, 60]) {
      it(`${name} at ${fps} fps: the lens moves with the hero, no step over the bound`, () => {
        const { cam, r, tg } = rig();
        const dt = 1 / fps;
        const at = (t: number) => { const p = leg(t); tg.pos.set(p.x, p.y, p.z); tg.speed = p.speed; tg.moveYaw = p.yaw; r.boom = p.boom; tg.air = t > (leg === updraft ? 1 : 0); };
        at(0); r.snapBehind(0);
        for (let i = 0; i < fps; i++) r.update(dt, tg, 10, false); // settle at the start
        // per frame: how far the lens moves beyond the hero's own move (a 3 m snap is a 90-180 m/s burst), how
        // fast the look turns, and the yaw
        let prevCam = cam.position.clone(), prevHero = tg.pos.clone(), prevQ = cam.quaternion.clone(), prevYaw = r.yaw, worst = 0, worstTurn = 0;
        for (let i = 0; i <= secs * fps; i++) {
          at(i * dt);
          r.update(dt, tg, 10, false);
          const lens = cam.position.distanceTo(prevCam), hero = tg.pos.distanceTo(prevHero);
          worst = Math.max(worst, (lens - hero) / dt);
          worstTurn = Math.max(worstTurn, prevQ.angleTo(cam.quaternion) / dt);
          expect(Math.abs(angDiff(prevYaw, r.yaw)) / dt, `yaw rate at ${(i * dt).toFixed(2)} s`).toBeLessThan(1.5);
          prevCam.copy(cam.position); prevHero.copy(tg.pos); prevQ.copy(cam.quaternion); prevYaw = r.yaw;
        }
        expect(worst, 'lens speed over the hero (m/s)').toBeLessThan(6);
        expect(worstTurn, 'look turn rate (rad/s)').toBeLessThan(1.5);
      });
    }
  }

  it('a crab in reach does not swing the view while the hero is in the air', () => {
    const { r, tg } = rig();
    r.snapBehind(0);
    tg.pos.set(0, 1.5, 0); tg.air = true; tg.speed = 3; tg.moveYaw = 0;
    for (let i = 0; i < 30; i++) r.update(1 / 60, tg, 10, false);
    const yaw0 = r.yaw;
    r.fight.foe = new THREE.Vector3(6, 0, -1);
    for (let i = 0; i < 60; i++) r.update(1 / 60, tg, 10, false);
    expect(r.yaw).toBeCloseTo(yaw0, 6);
  });
});

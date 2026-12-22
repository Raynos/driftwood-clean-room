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

  // palms at the foot of a zip line (the Lookout Zipline's, where the lens fell 6.6 m in a frame): tall trunks
  // 0.3 m round standing by the cable, and a boulder 0.9 m round beside it on the way down; the boom sweeps
  // a ball against them (in the air passing the thin ones, as physics.ts does)
  const palms: [number, number, number][] = [[-0.5, 44, 0.3], [0.9, 46.5, 0.3], [-0.6, 49, 0.3], [1.2, 50.5, 0.3], [-1.4, 52.5, 0.3], [1.2, 30, 0.9]];
  const cast = (ox: number, oz: number, dx: number, dy: number, dz: number, r: number, max: number, skipThin = false) => {
    let best: number | null = null;
    const a = dx * dx + dz * dz;
    for (const [px, pz, R] of palms) {
      if (skipThin && R <= 0.6) continue;
      const fx = ox - px, fz = oz - pz, rr = r + R, c = fx * fx + fz * fz - rr * rr;
      if (c <= 0) { best = 0; continue; } // starts touching it
      if (a < 1e-9) continue;
      const b = fx * dx + fz * dz, disc = b * b - a * c;
      if (disc < 0) continue;
      const t = (-b - Math.sqrt(disc)) / a;
      if (t >= 0 && t <= max && (best === null || t < best)) best = t;
    }
    return best === null ? null : { dist: best, x: ox + dx * best, y: 0, z: oz + dz * best, nx: 0, ny: 0, nz: 0, prim: true };
  };
  const grove = {
    raycast: (ox: number, _oy: number, oz: number, dx: number, dy: number, dz: number, max: number) => cast(ox, oz, dx, dy, dz, 0, max),
    terrain: { groundAt: () => 0 },
    sea: { surfaceAt: () => -1e6 },
    solids: {
      groundAt: () => 0,
      raycast: (ox: number, _oy: number, oz: number, dx: number, dy: number, dz: number, max: number) => cast(ox, oz, dx, dy, dz, 0, max),
      sphereCast: (ox: number, _oy: number, oz: number, dx: number, dy: number, dz: number, r: number, max: number, _stop?: boolean, skipThin?: boolean) => cast(ox, oz, dx, dy, dz, r, max, skipThin),
      overlapSphere: (x: number, _y: number, z: number, r: number, skipThin?: boolean) => palms.some(([px, pz, R]) => !(skipThin && R <= 0.6) && Math.hypot(x - px, z - pz) < r + R),
    },
  } as unknown as World;
  for (const fps of [30, 60]) {
    it(`a zip's arrival through the palms at ${fps} fps: the lens comes in at a capped rate and eases back out, never jumps`, () => {
      const cam = new THREE.PerspectiveCamera(60, 402 / 874, 0.1, 1000);
      const r = new CameraRig(cam, grove);
      r.touch = true;
      const tg: CamTarget = { pos: new THREE.Vector3(0, 20, 0), eye: 1.6, speed: 17, moveYaw: 0, lift: 0, air: true };
      const dt = 1 / fps;
      r.boom = 1.25; r.snapBehind(0);
      for (let i = 0; i < fps; i++) r.update(dt, tg, 10, false);
      let prevCam = cam.position.clone(), prevHero = tg.pos.clone(), worst = 0, least = Infinity;
      // down the cable at 17 m/s through the palms to its end at z 51, 4 m up, then off it and down onto the
      // sand (the landing, on the ground among the palms, is the ground's business: measured until then)
      for (let t = 0; t < 3.85; t += dt) {
        if (t < 3) tg.pos.set(0, 22 - 6 * t, 17 * t);
        else tg.pos.set(0, 4 - 6 * (t - 3) - 2 * (t - 3) ** 2, 51 + 15 * (t - 3));
        tg.speed = t < 3 ? 17 : 15; r.boom = t < 3 ? 1.25 : 1;
        r.update(dt, tg, 10, false);
        const lens = cam.position.distanceTo(prevCam), hero = tg.pos.distanceTo(prevHero);
        worst = Math.max(worst, (lens - hero) / dt);
        least = Math.min(least, r.dist);
        prevCam.copy(cam.position); prevHero.copy(tg.pos);
      }
      // the boom came in for the boulder at the capped rate, and the lens never outran the hero by more than
      // that and the swing off the palms filling the frame at the end (where the boom snapped 6.6 m in a
      // frame, 200-400 m/s)
      expect(least, 'the boom came in for the boulder').toBeLessThan(7.5);
      expect(worst, 'lens speed over the hero (m/s)').toBeLessThan(12);
    });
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

describe('a mouse on the view: nothing else turns it', () => {
  // a foe off to the side, its warning, a boss showing itself and a run the other way, the mouse at rest for 20 s
  const play = (mouse: boolean, what: (r: CameraRig, tg: CamTarget) => void, w: World = world) => {
    const cam = new THREE.PerspectiveCamera(60, 1440 / 900, 0.1, 1000), r = new CameraRig(cam, w);
    const tg: CamTarget = { pos: new THREE.Vector3(10, 0, 20), eye: 1.6, speed: 0, moveYaw: 0, lift: 0 };
    r.mouse = mouse; r.snapBehind(0.3); r.pitch = -0.25;
    for (let i = 0; i < 60; i++) r.update(1 / 60, tg, 10, false);
    const yaw = r.yaw, pitch = r.pitch, dir = cam.getWorldDirection(new THREE.Vector3()), now = new THREE.Vector3();
    what(r, tg);
    let turned = 0, looked = 0;
    for (let i = 0; i < 20 * 60; i++) {
      tg.pos.x += (tg.speed * Math.sin(tg.moveYaw)) / 60; tg.pos.z += (tg.speed * Math.cos(tg.moveYaw)) / 60;
      if (r.fight.foe && tg.speed) r.fight.foe.set(tg.pos.x + 5, 0, tg.pos.z - 1);
      r.update(1 / 60, tg, i / 60, false);
      turned = Math.max(turned, Math.abs(angDiff(r.yaw, yaw)), Math.abs(r.pitch - pitch));
      looked = Math.max(looked, cam.getWorldDirection(now).angleTo(dir));
    }
    return { turned, looked };
  };
  const cases: [string, (r: CameraRig, tg: CamTarget) => void][] = [
    ['a foe close by', (r) => { r.fight.foe = new THREE.Vector3(15, 0, 19); r.fight.since = 0; }],
    ['a foe and its warning', (r) => { r.fight.foe = new THREE.Vector3(13, 0, 19); r.fight.warn = new THREE.Vector3(8, 0, 17); r.fight.since = 0; }],
    ['a run with a foe beside it', (r, tg) => { tg.speed = 5; tg.moveYaw = 1.2; r.fight.foe = new THREE.Vector3(15, 0, 19); r.fight.since = 0; }],
    ['a foe far off to the side', (r) => { r.fight.foe = new THREE.Vector3(22, 0, 17); r.fight.since = 0; }],
    ['a boss showing itself', (r) => r.beat(new THREE.Vector3(18, 0, 14), 6, 2.4)],
  ];
  for (const [name, what] of cases) {
    it(name, () => {
      expect(play(false, what).turned, 'a pad is still helped').toBeGreaterThan(0.2);
      const m = play(true, what);
      expect(m.turned).toBe(0);
      expect(m.looked, 'where the lens itself looks (rad)').toBeLessThan(0.03);
    });
  }
  it('a cliff alongside', () => {
    // a wall along x = 11.2, a metre from the hero
    const cliff = { ...world, raycast: (x: number, _y: number, _z: number, dx: number, _dy: number, _dz: number, far: number) => { const d = (11.2 - x) / dx; return dx > 1e-6 && d >= 0 && d < far ? { dist: d, x: 11.2, y: 0, z: 0, nx: -1, ny: 0, nz: 0 } : null; } } as unknown as World;
    expect(play(true, () => {}, cliff).turned).toBe(0);
  });
});

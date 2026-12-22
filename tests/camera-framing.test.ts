// Travel framing as numbers (bible §9.5b) and a fight framing that keeps hero, foe and warning on
// screen: the rig driven headless, its camera projected.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CameraRig, FIGHT_BAND, FIGHT_FEET, FRAMING, fitTilt, layoutFor, thumbRects, travelTilt, type CamTarget } from '../src/game/camera';
import type { World } from '../src/sim/api';

// open flat ground at y 0: nothing for the boom to hit
const world = {
  raycast: () => null,
  terrain: { groundAt: () => 0 },
  sea: { surfaceAt: () => -1e6 },
} as unknown as World;

function rig(w: number, h: number, touch: boolean) {
  const cam = new THREE.PerspectiveCamera(60, w / h, 0.1, 1000);
  const r = new CameraRig(cam, world);
  r.touch = touch;
  const tg: CamTarget = { pos: new THREE.Vector3(10, 0, 20), eye: 1.6, speed: 0, moveYaw: 0, lift: 0 };
  const run = (s: number, idle = 5) => { for (let i = 0; i < s * 60; i++) r.update(1 / 60, tg, idle, false); cam.updateMatrixWorld(); };
  const ndc = (p: THREE.Vector3) => p.clone().project(cam);
  return { cam, r, tg, run, ndc };
}

describe('travel framing', () => {
  it('picks the layout from the screen', () => {
    expect(layoutFor(402 / 874, true)).toBe('portrait');
    expect(layoutFor(874 / 402, true)).toBe('landscape');
    expect(layoutFor(1440 / 900, false)).toBe('desktop');
  });

  it('the tilt puts a point where it asks', () => {
    const cam = new THREE.PerspectiveCamera(70, 1, 0.1, 100);
    const t = travelTilt(3, 6, 0.15, 70);
    cam.position.set(0, 3, 0);
    cam.lookAt(0, 3 + Math.sin(t), Math.cos(t));
    cam.updateMatrixWorld();
    expect(new THREE.Vector3(0, 0, 6).project(cam).y).toBeCloseTo(0.15 * 2 - 1, 2);
  });

  for (const [name, w, h, touch] of [['portrait', 402, 874, true], ['landscape', 874, 402, true], ['desktop', 1440, 900, false]] as const) {
    it(`${name}: the boom, the feet on screen and the shoulder are the bible's numbers`, () => {
      const F = FRAMING[name];
      const { cam, r, tg, run, ndc } = rig(w, h, touch);
      run(2);
      // the feet sit F.feet of the way up the screen
      expect((ndc(tg.pos).y + 1) / 2).toBeCloseTo(F.feet, 1);
      // the hero is in the frame, head and all
      expect(ndc(tg.pos.clone().setY(1.8)).y).toBeLessThan(0.9);
      // the boom and shoulder
      const pivot = tg.pos.clone().setY(1.5 + (name === 'portrait' ? 0.4 : 0) * 1);
      const rel = cam.position.clone().sub(tg.pos);
      const right = new THREE.Vector3(-Math.cos(r.yaw), 0, Math.sin(r.yaw));
      expect(rel.dot(right)).toBeCloseTo(F.shoulder, 1);
      const back = cam.position.clone().sub(pivot).addScaledVector(right, -rel.dot(right)).length();
      expect(back / (1 + Math.max(0, -r.pitch) * 0.25)).toBeGreaterThan(F.boom - 0.6);
      expect(back / (1 + Math.max(0, -r.pitch) * 0.25)).toBeLessThan(F.boom + 0.6);
    });
  }

  it('the tilt eases, never snaps', () => {
    const { r, run, cam } = rig(402, 874, true);
    run(1);
    const q = cam.quaternion.clone();
    r.pitch = -0.9; // the thumb drags the orbit down hard
    r.update(1 / 60, { pos: new THREE.Vector3(10, 0, 20), eye: 1.6, speed: 0, moveYaw: 0, lift: 0 }, 0, false);
    expect(q.angleTo(cam.quaternion)).toBeLessThan(2.5 / 60 + 0.12);
  });
});

describe('fight framing', () => {
  it('fitTilt keeps every point in the band, or splits the miss', () => {
    const pts = [{ anchor: 3, depth: 6 }, { anchor: -2, depth: 14 }];
    const t = fitTilt(0.6, pts, 70);
    const cam = new THREE.PerspectiveCamera(70, 1, 0.1, 100);
    cam.position.set(0, 0, 0); cam.lookAt(0, Math.sin(t), Math.cos(t)); cam.updateMatrixWorld();
    for (const p of pts) {
      const y = new THREE.Vector3(0, -p.anchor, p.depth).project(cam).y;
      expect(y).toBeGreaterThanOrEqual(FIGHT_BAND.lo - 1e-6);
      expect(y).toBeLessThanOrEqual(FIGHT_BAND.hi + 1e-6);
    }
  });

  for (const [name, w, h, touch] of [['portrait', 402, 874, true], ['desktop', 1440, 900, false]] as const) {
    it(`${name}: a foe off to the side and its warning come into frame with the hero`, () => {
      const { r, tg, run, ndc } = rig(w, h, touch);
      run(1);
      // a crab up a bank to the hero's right and a little behind, its slam ring on the ground beside it
      const right = new THREE.Vector3(-Math.cos(r.yaw), 0, Math.sin(r.yaw)), fwd = new THREE.Vector3(Math.sin(r.yaw), 0, Math.cos(r.yaw));
      const foe = tg.pos.clone().addScaledVector(right, 8).addScaledVector(fwd, -1).setY(2.5);
      const warn = tg.pos.clone().addScaledVector(right, 5).addScaledVector(fwd, 1).setY(0);
      r.fight.foe = foe; r.fight.warn = warn;
      run(2.5);
      for (const [what, p] of [['feet', tg.pos], ['head', tg.pos.clone().setY(1.8)], ['foe', foe], ['foe top', foe.clone().setY(foe.y + 1.6)], ['warning', warn]] as const) {
        const s = ndc(p);
        expect(s.z, what).toBeLessThan(1);
        expect(Math.abs(s.x), `${what} x`).toBeLessThan(1);
        expect(s.y, `${what} y`).toBeGreaterThan(-1);
        expect(s.y, `${what} y`).toBeLessThan(1);
      }
      // and the frame lets go after the fight
      r.fight.foe = null; r.fight.warn = null;
      run(4);
      expect((ndc(tg.pos).y + 1) / 2).toBeCloseTo(FRAMING[name].feet, 1);
    });
  }
});

describe('thumbs', () => {
  for (const [name, w, h] of [['portrait', 402, 874], ['landscape', 874, 402]] as const) {
    for (const lefty of [false, true]) {
      it(`${name}${lefty ? ', left-handed' : ''}: a touch fight lifts the feet to a third up and keeps hero and foe off the thumb buttons; travel stays low`, () => {
        const { r, tg, run, ndc } = rig(w, h, true);
        const rects = thumbRects(w, h, lefty);
        expect(rects.length).toBeGreaterThan(4);
        r.thumbs = rects;
        run(2);
        // travel: the bible's low feet
        expect((ndc(tg.pos).y + 1) / 2).toBeCloseTo(FRAMING[name].feet, 1);
        const under = (p: THREE.Vector3) => {
          const s = ndc(p), x = (s.x + 1) / 2, y = (s.y + 1) / 2;
          return rects.some((q) => x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1);
        };
        for (const side of [-4, 0, 4]) {
          // a crab 5 m ahead, off to one side or straight on
          const right = new THREE.Vector3(-Math.cos(r.yaw), 0, Math.sin(r.yaw)), fwd = new THREE.Vector3(Math.sin(r.yaw), 0, Math.cos(r.yaw));
          const foe = tg.pos.clone().addScaledVector(fwd, 5).addScaledVector(right, side);
          r.fight.foe = foe;
          run(2.5);
          const feet = (ndc(tg.pos).y + 1) / 2;
          expect(feet, `feet with the foe at ${side}`).toBeGreaterThan(FIGHT_FEET - 0.05);
          expect(feet, `feet with the foe at ${side}`).toBeLessThan(0.4);
          for (const y of [0, 0.6, 1.2, 1.8]) expect(under(tg.pos.clone().setY(y)), `hero at ${y} m, foe at ${side}`).toBe(false);
          for (const y of [0, 0.5]) expect(under(foe.clone().setY(y)), `foe at ${y} m, ${side} to the side`).toBe(false);
        }
        r.fight.foe = null;
        run(4);
        expect((ndc(tg.pos).y + 1) / 2).toBeCloseTo(FRAMING[name].feet, 1);
      });
    }
  }
});

describe('talk shots', () => {
  it("look round a tent that stands between the lens and the speaker (playtest 1, #8)", () => {
    const { r } = rig(402, 874, true);
    const npc = new THREE.Vector3(0, 0, 0), hero = new THREE.Vector3(0, 0, 2.2);
    const first = r.speakerShot(npc, hero, true);
    expect(r.sightline(first.pos, new THREE.Vector3(0, 1.5, 0), 0.4)).toBe(true);
    // pitch a tent across that first lens's line to the speaker
    const mid = first.pos.clone().lerp(new THREE.Vector3(0, 1.2, 0), 0.5);
    const tent = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3, 2.4), new THREE.MeshBasicMaterial());
    tent.position.copy(mid); tent.updateMatrixWorld();
    r.occluders = [tent];
    const shot = r.speakerShot(npc, hero, true);
    expect(shot.pos.distanceTo(first.pos)).toBeGreaterThan(1);
    for (const y of [1.0, 1.5]) expect(r.sightline(shot.pos, new THREE.Vector3(0, y, 0), 0.4), `speaker at ${y} m`).toBe(true);
    // the shot looks at the speaker
    expect(shot.look.distanceTo(new THREE.Vector3(0, 0.75, 0.3))).toBeLessThan(0.01);
  });

  it("move off a tent edge that would slice the frame's foreground, though the speaker shows past it", () => {
    const { r } = rig(402, 874, true);
    const npc = new THREE.Vector3(0, 0, 0), hero = new THREE.Vector3(0, 0, 2.2);
    const first = r.speakerShot(npc, hero, true);
    // a tent wall a metre off the lens, low and to the left of its line to the speaker
    const fwd = first.look.clone().sub(first.pos).normalize(), left = new THREE.Vector3(fwd.z, 0, -fwd.x);
    const edge = first.pos.clone().addScaledVector(fwd, 0.9).addScaledVector(left, 0.12);
    edge.y -= 0.3;
    const tent = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.6, 0.4), new THREE.MeshBasicMaterial());
    tent.position.copy(edge); tent.updateMatrixWorld();
    r.occluders = [tent];
    expect(r.sightline(first.pos, new THREE.Vector3(0, 1.5, 0), 0.4)).toBe(true);
    expect(r.frameClear(first.pos, first.look, first.fov)).toBe(false);
    const shot = r.speakerShot(npc, hero, true);
    expect(shot.pos.distanceTo(first.pos)).toBeGreaterThan(1);
    expect(r.frameClear(shot.pos, shot.look, shot.fov)).toBe(true);
    // the cut keys on the speaker while the shot holds
    expect(shot.focus.y).toBeCloseTo(1.0);
  });

  it('boxed in on every side, still sets the lens close in', () => {
    const { r } = rig(402, 874, true);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 6, 24, 1, true), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    ring.updateMatrixWorld();
    r.occluders = [ring];
    const shot = r.speakerShot(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 1), true);
    expect(Math.hypot(shot.pos.x, shot.pos.z)).toBeLessThan(2);
  });
});

describe('beats', () => {
  it("a boss's entrance swings the frame round onto it, whole, though the thumb is on the pad, then hands back", () => {
    const { cam, r, tg, run, ndc } = rig(402, 874, true);
    run(1);
    // a boss 9 m off to the hero's back left, 4 m tall
    const boss = tg.pos.clone().add(new THREE.Vector3(-6, 0, -7));
    r.beat(boss, 4, 2.5);
    for (let i = 0; i < 1.6 * 60; i++) r.update(1 / 60, tg, 0, false); // a thumb on the look pad all along
    cam.updateMatrixWorld();
    for (const p of [boss, boss.clone().setY(4), tg.pos, tg.pos.clone().setY(1.8)]) {
      const q = ndc(p);
      expect(Math.abs(q.x), `x of ${p.toArray()}`).toBeLessThan(1);
      expect(Math.abs(q.y), `y of ${p.toArray()}`).toBeLessThan(1);
    }
    const yaw = r.yaw;
    run(1.5, 0);
    expect(r.beats().beat).toBe(0);
    expect(r.yaw).toBeCloseTo(yaw, 1);
  });

  it('a perfect dodge pushes in a little and slowly, then eases back out', () => {
    const { cam, r, tg, run } = rig(402, 874, true);
    run(2);
    const d0 = cam.position.distanceTo(tg.pos), fov0 = cam.fov;
    r.push(0.14, 0.8);
    run(0.4);
    const d1 = cam.position.distanceTo(tg.pos);
    expect(d1).toBeLessThan(d0 * 0.93);
    expect(d1).toBeGreaterThan(d0 * 0.8);
    expect(cam.fov).toBeLessThan(fov0 - 2);
    run(1.5);
    expect(cam.position.distanceTo(tg.pos)).toBeCloseTo(d0, 1);
    expect(cam.fov).toBeCloseTo(fov0, 0);
  });
});

describe('walls beside the lens', () => {
  // a cliff face standing along x = 9, 30 m long (z 0..40) and high; the hero 1 m east of it, looking north
  const wallX = 9;
  const walled = {
    raycast: (ox: number, oy: number, oz: number, dx: number, _dy: number, dz: number, max: number) => {
      if (Math.abs(dx) < 1e-9) return null;
      const t = (wallX - ox) / dx;
      if (t < 0 || t > max) return null;
      const z = oz + dz * t;
      return z >= 0 && z <= 40 ? { dist: t, x: wallX, y: oy, z, nx: Math.sign(-dx), ny: 0, nz: 0 } : null;
    },
    terrain: { groundAt: () => 0 },
    sea: { surfaceAt: () => -1e6 },
  } as unknown as World;
  const setup = () => {
    const cam = new THREE.PerspectiveCamera(60, 402 / 874, 0.1, 1000);
    const r = new CameraRig(cam, walled);
    r.touch = true;
    const tg: CamTarget = { pos: new THREE.Vector3(10, 0, 20), eye: 1.6, speed: 0, moveYaw: 0, lift: 0 };
    r.snapBehind(0.6); // looking north-east, the boom back against the cliff
    const share = () => { cam.updateMatrixWorld(); return r.nearShare(cam.position, cam.getWorldDirection(new THREE.Vector3()), cam.fov, cam.aspect); };
    return { cam, r, tg, share };
  };

  it('a cliff filling the frame: the boom swings away until at most a fifth of the frame is within 2.5 m', () => {
    const { r, tg, share } = setup();
    r.clearView = false;
    for (let i = 0; i < 120; i++) r.update(1 / 60, tg, 5, false);
    // held in this corner the lens is squeezed up against the hero's back (it used to stand in the cliff's face,
    // which filled a third of the frame)
    expect(r.dist).toBeLessThan(3);
    r.clearView = true;
    for (let i = 0; i < 180; i++) r.update(1 / 60, tg, 5, false);
    expect(share()).toBeLessThanOrEqual(0.2);
    expect(r.dist).toBeGreaterThan(5);
  });

  it('while the thumb steers, a third of the frame may be near; on release it eases to a fifth', () => {
    const { r, tg, share } = setup();
    for (let i = 0; i < 180; i++) r.update(1 / 60, tg, 0, false);
    expect(share()).toBeLessThanOrEqual(0.35);
    for (let i = 0; i < 180; i++) r.update(1 / 60, tg, 5, false);
    expect(share()).toBeLessThanOrEqual(0.2);
  });

  it('once the hero walks clear of the cliff, the swing eases back', () => {
    const { r, tg } = setup();
    const yaw0 = r.yaw;
    for (let i = 0; i < 180; i++) r.update(1 / 60, tg, 5, false);
    expect(Math.abs(r.yaw - yaw0)).toBeGreaterThan(0.3);
    tg.pos.set(40, 0, 80); // far off: no wall
    for (let i = 0; i < 240; i++) r.update(1 / 60, tg, 5, false);
    expect(r.yaw).toBeCloseTo(yaw0, 1);
  });
});

describe('a held mouse-look (desktop, playtest 2 #3)', () => {
  const walkSideways = (hold: number, idle: number) => {
    const { r, tg } = rig(1440, 900, false);
    r.holdLook = hold;
    r.snapBehind(0);
    for (let i = 0; i < 30; i++) r.update(1 / 60, tg, 0, false);
    const yaw0 = r.yaw;
    // a strafe: running at right angles to the lens, the look idle for `idle` s
    tg.speed = 5; tg.moveYaw = Math.PI / 2;
    for (let i = 0; i < 120; i++) r.update(1 / 60, tg, idle + i / 60, false);
    return Math.abs(r.yaw - yaw0);
  };
  it('the lens swings behind a sideways run on a pad or a phone', () => {
    expect(walkSideways(0, 1.5)).toBeGreaterThan(0.3);
  });
  it('a mouse player keeps the heading while the mouse rests under 2 s, and a strafe never pulls it round', () => {
    expect(walkSideways(2, 0)).toBeLessThan(0.01);
    expect(walkSideways(2, 3)).toBeLessThan(0.01);
  });
});

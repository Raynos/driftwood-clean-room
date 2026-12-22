import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CameraRig, type CamTarget } from '../src/game/camera';
import { AIM_DEFAULTS, AIM_FIELDS, AIM_KEY, AimPrefs, FEELS, GUN_FEEL, aimFov, cleanAim, zoomScale, type FeelId } from '../src/game/aimFeel';
import { AimAssist, LET_GO, type AssistIn } from '../src/game/aimAssist';
import { AimMotion } from '../src/game/aimMotion';
import { gyroToView } from '../src/game/gyro';
import { padButton, stickCurve, thumbTurn } from '../src/game/input';
import type { EnemyState, World } from '../src/sim/api';

// Plan 5.4: what is under the crosshair stays there as the view goes in; recoil comes back and can be pulled
// down; aim help sees walls and lets go of a thumb that pulls away; a zoomed lens turns slower to match.
const RAD = Math.PI / 180, DT = 1 / 60;
/** a wall square across the world at z = `wall`, else open */
const world = (wall = Infinity) => ({
  raycast: (_x: number, _y: number, z: number, _dx: number, _dy: number, dz: number, far: number) => { const d = (wall - z) / dz; return Number.isFinite(d) && d > 0 && d < far ? { dist: d, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: -1 } : null; },
  terrain: { groundAt: () => 0 }, sea: { surfaceAt: () => -1e6 },
}) as unknown as World;
function rig(w: number, h: number, wall = Infinity) {
  const cam = new THREE.PerspectiveCamera(60, w / h, 0.1, 1000), r = new CameraRig(cam, world(wall));
  r.touch = w < h; r.clearView = false;
  const tg: CamTarget = { pos: new THREE.Vector3(10, 0, 20), eye: 1.6, speed: 0, moveYaw: 0, lift: 0 };
  const run = (n: number, each?: (i: number) => void) => { for (let i = 0; i < n; i++) { each?.(i); r.update(DT, tg, 0, false); cam.updateMatrixWorld(); } };
  return { cam, r, tg, run };
}
const mid = (cam: THREE.Camera, dist: number) => cam.getWorldDirection(new THREE.Vector3()).multiplyScalar(dist).add(cam.position);
const off = (cam: THREE.Camera, p: THREE.Vector3) => cam.getWorldDirection(new THREE.Vector3()).angleTo(p.clone().sub(cam.position)) / RAD;

describe('the draw holds the point under the crosshair', () => {
  for (const [name, w, h] of [['desktop', 1280, 800], ['phone', 402, 874], ['phone on its side', 874, 402]] as const) for (const depth of [6, 15, 60]) {
    it(`${name}, a wall ${depth} m ahead: within 0.1 degrees on every frame, in the feel of each`, () => {
      for (const f of ['a', 'b', 'c'] as FeelId[]) {
        const s = rig(w, h, 20 + depth); s.r.eyes.feel = FEELS[f];
        s.r.snapBehind(0.3); s.run(120);
        const d = s.cam.getWorldDirection(new THREE.Vector3()), p = mid(s.cam, (20 + depth - s.cam.position.z) / d.z);
        s.r.wantFp = true; let worst = 0;
        s.run(40, () => { worst = Math.max(worst, off(s.cam, p)); });
        expect(Math.max(worst, off(s.cam, p))).toBeLessThan(0.1);
        expect(s.r.fp).toBe(1);
        // and the shot's own line goes there
        expect(s.r.forward.angleTo(p.clone().sub(s.r.eyePos)) / RAD).toBeLessThan(0.1);
      }
    });
  }
  it('while walking and turning on the way in, no frame jumps', () => {
    const s = rig(1280, 800, 60); s.r.snapBehind(0.2); s.run(120);
    s.r.wantFp = true; const last = s.cam.quaternion.clone(), at = s.cam.position.clone(); let turn = 0, step = 0;
    s.run(40, (i) => { if (i) { turn = Math.max(turn, last.angleTo(s.cam.quaternion)); step = Math.max(step, at.distanceTo(s.cam.position)); } last.copy(s.cam.quaternion); at.copy(s.cam.position); s.tg.pos.x += 6.5 * DT; s.r.look(0.01, 0); });
    expect(turn / RAD).toBeLessThan(1.6);
    expect(step).toBeLessThan(1.2);
  });
  it('holstering gives back the tilt, and keeps the point on the upright middle line', () => {
    const s = rig(1280, 800, 60); s.r.snapBehind(0.2); s.run(120);
    const p0 = s.r.pitch, y0 = s.r.yaw;
    s.r.wantFp = true; s.run(40); s.r.wantFp = false; s.run(60);
    expect(s.r.pitch).toBeCloseTo(p0, 2);
    expect(Math.abs(s.r.yaw - y0) / RAD).toBeLessThan(0.7);
  });
});

describe('recoil', () => {
  const kick = (f: FeelId, pull: number) => {
    const s = rig(1280, 800); s.r.eyes.feel = FEELS[f]; s.r.snapBehind(0); s.r.wantFp = true; s.run(60);
    const p0 = s.r.pitch; let peak = 0; s.r.recoil(GUN_FEEL.flintlock.up, 0.01);
    s.run(90, (i) => { if (i > 3 && i < 14) s.r.look(0, pull / 10); peak = Math.max(peak, s.r.pitch - p0); });
    return { peak: peak / RAD, left: (s.r.pitch - p0) / RAD };
  };
  for (const f of ['a', 'b', 'c'] as FeelId[]) it(`${f}: climbs, and comes back by itself`, () => {
    const k = kick(f, 0);
    expect(k.peak).toBeGreaterThan(0.8); expect(k.peak).toBeLessThan(3.2);
    expect(Math.abs(k.left)).toBeLessThan(0.05);
  });
  it('pulled down by the player it never ends below where they put it', () => {
    const k = kick('a', 0.6 * RAD);
    expect(k.left).toBeGreaterThan(-0.05); expect(k.left).toBeLessThan(0.1);
    // pulled further than it climbed, the rest is the player's own look down
    expect(kick('a', 4 * RAD).left).toBeLessThan(-2);
  });
});

describe('aim help', () => {
  const foe = (yawDeg: number, d = 12) => ({ id: 1, alive: true, radius: 0.5, height: 1, scale: 1, pos: new THREE.Vector3(Math.sin(yawDeg * RAD) * d, 1.05, Math.cos(yawDeg * RAD) * d) }) as unknown as EnemyState;
  /** a second of play: the thumb turns `rate` deg/s; returns how far help moved the view and the slowest look */
  const play = (e: EnemyState, o: { rate?: number; sees?: boolean; busy?: boolean; strength?: number; secs?: number } = {}) => {
    const A = new AimAssist(); let yaw = 0, help = 0, slow = 1;
    for (let i = 0; i < (o.secs ?? 1) * 60; i++) {
      const look = (o.rate ?? 0) * RAD * DT;
      A.update({ dt: DT, eye: { x: 0, y: 1.6, z: 0 }, yaw, pitch: 0, foes: [e], sees: () => o.sees ?? true, lookYaw: look, lookPitch: 0, busy: o.busy ?? false, strength: o.strength ?? 1 } as AssistIn, FEELS.a);
      yaw += look + A.yaw; help += A.yaw; slow = Math.min(slow, A.slow);
    }
    return { help: help / RAD, slow, yaw: yaw / RAD };
  };
  it('pulls a moving player to a foe in sight, at a capped rate, and slows the look on it', () => {
    const r = play(foe(3.5), { busy: true });
    expect(r.help).toBeGreaterThan(1.2); expect(r.slow).toBeLessThan(0.75);
    expect(play(foe(3.5), { busy: true, secs: 0.1 }).help).toBeLessThanOrEqual(1.7);
  });
  it('does nothing through a wall, to a still thumb, past its cone, or switched off', () => {
    expect(play(foe(3), { busy: true, sees: false })).toMatchObject({ help: 0, slow: 1 });
    expect(play(foe(3)).help).toBe(0);
    expect(play(foe(12), { busy: true })).toMatchObject({ help: 0, slow: 1 });
    expect(play(foe(3), { busy: true, strength: 0 })).toMatchObject({ help: 0, slow: 1 });
  });
  it('lets go of a thumb that pulls away', () => {
    const r = play(foe(2), { rate: -12, busy: true, secs: 0.5 });
    expect(r.help).toBeLessThan(LET_GO.turn / RAD + 0.3);
    expect(r.yaw).toBeLessThan(-5);
  });
  it('a bent shot stays within its few degrees and in sight', () => {
    const A = new AimAssist(), at = (deg: number, sees: boolean) => { const d = { x: 0, y: 0, z: 1 }; return A.bend({ eye: { x: 0, y: 1.6, z: 0 }, foes: [foe(deg)], sees: () => sees, strength: 1 }, d, 50, 2) !== null; };
    expect(at(1.5, true)).toBe(true); expect(at(1.5, false)).toBe(false); expect(at(4, true)).toBe(false);
  });
});

describe('the gun has weight', () => {
  const still = { vx: 0, vy: 0, vz: 0, stride: 0, landing: 0, underwater: false, pitch: 0 };
  const turn = (f: FeelId, quiet = false) => {
    const m = new AimMotion(); let yaw = 0, lag = 0, over = 0;
    for (let i = 0; i < 90; i++) { if (i > 5 && i < 25) yaw += 0.04; m.update(DT, { ...still, yaw }, GUN_FEEL.flintlock, FEELS[f], quiet); if (i < 25) lag = Math.max(lag, m.turn); else over = Math.min(over, m.turn); }
    return { lag, over, end: Math.abs(m.turn) };
  };
  it('trails a turn, swings a little past and settles; the heavy feel more than the quick one; none under reduced motion', () => {
    const a = turn('a');
    expect(a.lag).toBeGreaterThan(0.03); expect(a.over).toBeLessThan(-0.002); expect(a.end).toBeLessThan(0.01);
    expect(turn('c').lag).toBeGreaterThan(turn('b').lag * 1.3);
    expect(turn('a', true).lag).toBeLessThan(0.002);
  });
  it('dips on a landing and jumps back at a shot', () => {
    const m = new AimMotion(), run = (n: number, landing = 0) => { let nose = 0, back = 0; for (let i = 0; i < n; i++) { m.update(DT, { ...still, yaw: 0, landing: i ? 0 : landing }, GUN_FEEL.flintlock, FEELS.a, false); nose = Math.min(nose, m.nose); back = Math.max(back, m.z); } return { nose, back }; };
    run(30); expect(run(30, 14).nose).toBeLessThan(-0.04);
    run(60); m.shot(GUN_FEEL.flintlock, FEELS.a); expect(run(20).back).toBeGreaterThan(0.03);
    expect(Math.abs(m.z)).toBeLessThan(0.02);
  });
});

describe('look speed, lens and settings', () => {
  it('the look slows with the lens, so a zoom does not feel faster', () => {
    expect(zoomScale(54, 54)).toBe(1);
    expect(zoomScale(42, 54)).toBeCloseTo(Math.tan(21 * RAD) / Math.tan(27 * RAD), 5);
    expect(aimFov(FEELS.a, 0, 1, 0)).toBeCloseTo(50, 5); expect(aimFov(FEELS.a, 1, 1, 6)).toBeCloseTo(70, 5);
    for (const f of Object.values(FEELS)) expect(f.fovWide).toBeLessThan(60);
  });
  it('the thumb: Showcase Zone\'s 0.0052 rad a px in a straight line, more for a flick only in the feels that have it', () => {
    expect(thumbTurn(10, 2, 402, 874, FEELS.a)).toBeCloseTo(0.052, 4);
    expect(thumbTurn(10, 40, 402, 874, FEELS.a)).toBeCloseTo(0.052, 4);
    expect(thumbTurn(10, 40, 402, 874, FEELS.b)).toBeGreaterThan(thumbTurn(10, 2, 402, 874, FEELS.b) * 1.5);
  });
  it('the stick: round dead zone, fine in the middle, full at the rim', () => {
    expect(stickCurve(0.1, 0.05, 2)).toEqual({ x: 0, y: 0 });
    expect(stickCurve(0.5, 0, 1.7).x).toBeLessThan(0.3);
    expect(stickCurve(0.98, 0, 1.7).x).toBeCloseTo(1, 2);
    const d = stickCurve(0.6, 0.12, 1.7); expect(d.y).toBeGreaterThan(0);
  });
  it('the pad: left trigger aims, right trigger fires, the right shoulder dives in the water', () => {
    expect([padButton(6, false), padButton(7, false), padButton(5, false), padButton(5, true), padButton(0, true)]).toEqual(['ranged', 'fire', 'heavy', 'down', 'jump']);
  });
  it('settings: kept, clamped, cleaned of rubbish; ?fp= picks a feel for the visit and saves nothing', () => {
    const m = new Map<string, string>(), store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    const p = new AimPrefs(store); expect(p.v).toEqual(AIM_DEFAULTS);
    p.set('speed', 9); p.set('invert', true); expect(new AimPrefs(store).v).toMatchObject({ speed: 2, invert: true });
    m.set(AIM_KEY, '{"speed":"x","fov":null,"feel":"z","gyro":1}'); expect(new AimPrefs(store).v).toEqual(AIM_DEFAULTS);
    m.set(AIM_KEY, 'not json'); expect(new AimPrefs(store).v).toEqual(AIM_DEFAULTS);
    expect(new AimPrefs(store, '?nt&fp=c').feel.id).toBe('c'); expect(new AimPrefs(store, '?fp=zz').feel.id).toBe('a');
    expect(cleanAim(null)).toEqual(AIM_DEFAULTS); expect(AIM_FIELDS.map((f) => f.key).sort()).toEqual(Object.keys(AIM_DEFAULTS).sort());
  });
  it('gyro: the phone turned to the left turns the view left, either way up', () => {
    expect(gyroToView(0, 30, 0).yaw).toBeGreaterThan(0); expect(gyroToView(30, 0, 0).pitch).toBeGreaterThan(0);
    expect(gyroToView(30, 0, 90).yaw).toBeGreaterThan(0); expect(gyroToView(30, 0, -90).yaw).toBeLessThan(0);
  });
});

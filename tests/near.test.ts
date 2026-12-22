// What holds up at arm's length (lane near): the reef's blades wear their drawing square, the Marigold's dressing lies on
// her planks, and the mark on Maw's yard is paint, not slabs.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Terrain } from '../src/world/terrain';
import { cliffPlans } from '../src/render/cliffRocks';
import { Site } from '../src/render/models/kit';
import { dressHull, hullPoint } from '../src/render/models/hullDress';
import { breachRibs, hullStations } from '../src/render/models/ship';
import { before, faceOf, heroBefore, ribbed, ribPoints, shoulder } from '../src/game/shots/stage';
import { Score } from '../src/game/shots/score';
import { frameShot, onScreen } from '../src/game/shots/frame';
import { courtPoints, FACE_AT, storyEntrance } from '../src/game/shots/story';
import { CameraRig, type CamTarget } from '../src/game/camera';
import { buildSnagWorld, type SnagWorld } from '../tools/bots/snagwalk';
import { gullMark } from '../src/render/deep/gullMark';

describe('at arm\'s length', () => {
  it('no face of the reef stretches its drawing: a metre of blade is a metre of paint, whichever way it looks', () => {
    const { skin } = cliffPlans(new Terrain()).find((p) => p.id === 'wreck')!, P = skin.pos, K = skin.rk;
    let far = 0, n = 0;
    for (let t = 0; t < P.length / 9; t++) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
      const i = t * 3 + a, j = t * 3 + b, w = Math.hypot(P[i * 3] - P[j * 3], P[i * 3 + 1] - P[j * 3 + 1], P[i * 3 + 2] - P[j * 3 + 2]);
      if (w < 0.3) continue;
      const m = Math.hypot(K[i * 4] - K[j * 4], K[i * 4 + 1] - K[j * 4 + 1]) / w;
      n++; if (m < 0.8 || m > 1.25) far++;
    }
    expect(n).toBeGreaterThan(1000);
    expect(far / n).toBeLessThan(0.05);
  });
  it('the Marigold: patches, barnacles and weed lie on her hull, none out where a body walks', () => {
    const s = new Site('t', 1), M = new THREE.Matrix4(), S = hullStations(26, 7.6);
    dressHull(s, M, 26, 7.6);
    const P = s.b.pos;
    expect(P.length / 9).toBeGreaterThan(1500); expect(P.length / 9).toBeLessThan(14_000);
    for (let i = 0; i < P.length; i += 3) {
      const side = P[i] > 0 ? 1 : -1, y = P[i + 1], z = P[i + 2];
      let best = 9;
      for (let a = 0; a <= 1; a += 0.02) { const { p } = hullPoint(S, z, a, side); best = Math.min(best, Math.hypot(p.x - P[i], p.y - y)); }
      // (weed hangs straight down from where the planks turn under)
      expect(best, `${P[i].toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(1.35);
      expect(Math.abs(P[i])).toBeLessThan(4.35);
    }
  });
  it('the mark is flat, each coat clear of the one under it', () => {
    for (const brushed of [true, false]) {
      const s = new Site('t', 1); gullMark(s, new THREE.Matrix4(), 0.016, brushed);
      const z = [...new Set(s.b.pos.filter((_, i) => i % 3 === 2).map((v) => Math.round(v * 1000)))].sort((a, b) => a - b);
      expect(z.at(-1)! - z[0]).toBeLessThanOrEqual(64);
      for (let i = 1; i < z.length; i++) expect(z[i] - z[i - 1]).toBeGreaterThanOrEqual(15);
    }
  });
});

describe('the lens beside rock', () => {
  let w: SnagWorld;
  beforeAll(async () => { w = await buildSnagWorld(); }, 120_000);
  // (the spots where a hero stood against the Hand at Gullwing or a pier of Last Light and the first second was the inside of his hair)
  const spots: [string, number, number, number][] = [['Gullwing', -69.3, 3, -46.3], ['Gullwing', -67, 3.1, -55], ['Gullwing', -72, 3.1, -50], ['Last Light', 222, 6.9, 225], ['Last Light', 227.5, 7, 223], ['Last Light', 230, 0.7, 230.5]];
  for (const [form, aspect] of [['desktop', 1.6], ['phone', 390 / 844]] as const) it(`a cut to behind the hero opens on a clear frame, on a ${form}`, () => {
    for (const [where, x, y, z] of spots) for (let k = 0; k < 8; k++) {
      const cam = new THREE.PerspectiveCamera(60, aspect, 0.1, 1000), r = new CameraRig(cam, w.world as never);
      r.touch = aspect < 1;
      const yaw = (k * Math.PI) / 4, tg: CamTarget = { pos: new THREE.Vector3(x, y, z), eye: 1.6, speed: 0, moveYaw: yaw, lift: 0 };
      r.snapBehind(yaw); r.update(1 / 60, tg, 0, false);
      cam.updateMatrixWorld();
      const chest = new THREE.Vector3(x, y + 1.2, z), on = chest.clone().project(cam), at = `${where} ${x}, ${z} turned ${k * 45}`;
      expect(cam.position.distanceTo(chest), at).toBeGreaterThan(2);
      expect(r.tooClose, at).toBe(false);
      expect(Math.max(Math.abs(on.x), Math.abs(on.y)), at).toBeLessThan(0.95);
    }
  });
});

describe('a hero gone from the picture', () => {
  // (walked into the spots where the second review lost him behind rock, a foe before him, from sixteen sides: 10 to 37% of
  // the time the boom was crushed, for up to 4.8 s, and in 21 walks of 96 it stayed so)
  it('the view finds him again by itself, soon', async () => {
    const w = await buildSnagWorld(), spots = [[-144.4, -10.5, -208.1], [-145, -11, -208], [109, -98.2, -199.9], [109.8, -93.9, -206.1], [-147, -148.4, -207.5], [-157, -146.8, -207.5], [165, 165, -238], [172, 168, -238]];
    let lost = 0, all = 0, stay = 0, long = 0;
    for (const [x, z, y] of spots) for (let k = 0; k < 8; k++) {
      const yaw = (k * Math.PI) / 4, r = new CameraRig(new THREE.PerspectiveCamera(54, 1.6, 0.1, 1000), w.world as never), to = new THREE.Vector3(x, y, z);
      const from = new THREE.Vector3(x + Math.sin(yaw) * 3, y, z + Math.cos(yaw) * 3); from.y = Math.max(y, w.world.groundAt(from.x, from.z, y + 2));
      const tg: CamTarget = { pos: from.clone(), eye: 1.6, speed: 3, moveYaw: yaw + Math.PI, lift: 0 };
      r.fight.foe = new THREE.Vector3(x + Math.sin(yaw + 0.4) * 3, y, z + Math.cos(yaw + 0.4) * 3); r.fight.since = 0;
      r.snapBehind(yaw);
      let run = 0, worst = 0;
      for (let i = 0; i < 210; i++) {
        const u = Math.min(1, i / 60);
        tg.pos.lerpVectors(from, to, u); tg.speed = u < 1 ? 3 : 0;
        r.update(1 / 60, tg, 10 + i / 60, false);
        all++; if (r.dist < 1.2) { lost++; worst = Math.max(worst, ++run); } else run = 0;
      }
      if (r.dist < 1.2) stay++;
      if (worst > 60) long++;
    }
    expect(lost / all).toBeLessThan(0.1);
    expect(stay).toBeLessThanOrEqual(1);
    expect(long).toBeLessThanOrEqual(3);
  }, 120_000);
});

describe('Rustjaw shows himself among the ribs', () => {
  it('his face is seen past them, from the front, on a desktop and on a phone', () => {
    // (the ship as the wreck site lays her: sitesSurface.ts)
    const M = new THREE.Matrix4().compose(new THREE.Vector3(-171, -1.05, 52), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.9, 0.13)), new THREE.Vector3(1, 1, 1)), an: Record<string, THREE.Vector3> = {};
    breachRibs(26, 7.6, 4).forEach((l, i) => l.forEach((p, k) => { an[`rib${i}.${k}`] = p.applyMatrix4(M); }));
    const ribs = ribPoints(an), def = storyEntrance('rustjaw', '', '', 2.6, 1.8)!;
    expect(ribs.length).toBeGreaterThan(150);
    let was = 0;
    // wherever he is met from, the lens is in among the ribs with him, and none of them bars his face
    for (let k = 0; k < 8; k++) for (const aspect of [1.6, 390 / 844]) {
      const yaw = (k * Math.PI) / 4, boss = new THREE.Vector3(-172, -2.6, 52), o = { x: boss.x, y: boss.y, z: boss.z, yaw }, hero = new THREE.Vector3(-172 - Math.sin(yaw) * 7, -2.6, 52 - Math.cos(yaw) * 7);
      const face = faceOf(boss, hero, 2.6, 1.8), close = before(boss, hero, (q) => !ribbed(ribs, q, face)), pts = { boss, hero, shoulder: hero, close, closer: close.clone().lerp(boss, 0.12) };
      const S = new Score(def, o, Object.fromEntries(Object.entries(pts).map(([n, p]) => [n, (_t: number, v: THREE.Vector3) => v.copy(p)])));
      const from = frameShot([{ at: boss, r: 0.7 }, { at: boss.clone().setY(0), r: 0.7 }], yaw - 0.45, 0, 40, aspect).pos;
      if (ribbed(ribs, from, face)) was++;
      for (const u of [0, 0.5, 0.99]) { const p = S.pose(u * def.shots[1].t, aspect); expect(ribbed(ribs, p.pos, face), `from ${k * 45}, ${aspect.toFixed(2)}`).toBe(false); expect(p.pos.distanceTo(face)).toBeLessThan(4); }
    }
    expect(was, 'the old lens was barred from some side').toBeGreaterThan(0);
  });
  it('the last shot on a phone has the hero no speck, met at seven metres or at eighteen', () => {
    for (const [id, h, far] of [['rustjaw', 2.6, 7], ['admiralMaw', 3, 9], ['pearlWarden', 2.4, 17]] as const) {
      const def = storyEntrance(id, '', '', h, 2)!, hero = new THREE.Vector3(0, 0, -far), boss = new THREE.Vector3(), aspect = 390 / 844, i = def.shots.length - 1;
      const S = new Score(def, { x: 0, y: 0, z: 0, yaw: 0 }, { ...courtPoints(-246), boss: (_t, v) => v.copy(boss), hero: (_t, v) => v.copy(hero), shoulder: (_t, v) => v.copy(shoulder(hero, boss, () => true)), close: (_t, v) => v.copy(boss), closer: (_t, v) => v.copy(boss) });
      const p = S.shotPose(i, def.length, aspect), foot = onScreen(p, { at: hero, r: 0 }, aspect), head = onScreen(p, { at: hero.clone().setY(1.7), r: 0 }, aspect);
      expect(head.low - foot.low, id).toBeGreaterThan(0.24);
      expect(foot.low, id).toBeGreaterThan(-1); expect(Math.max(-head.left, head.right), id).toBeLessThan(0.85);
      const face = onScreen(p, { at: boss.clone().setY(h * FACE_AT), r: 0.5 }, aspect);
      expect(Math.max(-face.left, face.right), id).toBeLessThan(0.95);
      expect(heroBefore(hero, p.pos, boss.clone().setY(h * 0.7)), id).toBe(false);
    }
  });
});

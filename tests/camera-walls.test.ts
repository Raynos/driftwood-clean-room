// Near walls in the frame: the share of a phone frame that lies within 2.5 m of the lens (VIEW_NEAR),
// sampled where cliffs and trunks crowd the hero: Mossback's slopes among trees, and cliff feet on
// Driftwood, Lighthouse Rock and the Dry Deep's walls. CAMWALLS=1 prints the distributions, before (the
// near-wall swing off) and after.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CameraRig, VIEW_NEAR, VIEW_WALL, type CamTarget } from '../src/game/camera';
import { buildSnagWorld, type SnagWorld } from '../tools/bots/snagwalk';
import { Scatter } from '../src/render/scatter';
import type { World } from '../src/sim/api';

const ENV = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const FULL = !!ENV.CAMWALLS;

interface Spot { where: string; x: number; z: number; y: number; yaw: number }

function spots(w: SnagWorld, colliders: { x: number; z: number; r: number }[]): Spot[] {
  const T = w.T, out: Spot[] = [];
  // the hero fits there: nothing built through his chest or head
  const room = (x: number, y: number, z: number) => !w.physics.overlapSphere(x, y + 1.0, z, 0.35) && !w.physics.overlapSphere(x, y + 1.7, z, 0.35);
  // Mossback: slopes with a trunk within 5 m, four headings each (the browser audit's 112)
  const moss: [number, number][] = [];
  for (let x = -50; x <= 45; x += 6) for (let z = 165; z <= 262; z += 6) {
    const y = T.upperAt(x, z);
    if (!(y > 3)) continue;
    const s = Math.max(Math.abs(T.upperAt(x + 1, z) - T.upperAt(x - 1, z)), Math.abs(T.upperAt(x, z + 1) - T.upperAt(x, z - 1))) / 2;
    if (s < 0.25) continue;
    if (colliders.some((c) => Math.hypot(c.x - x, c.z - z) < 5 && c.r > 0.25) && room(x, y, z)) moss.push([x, z]);
  }
  for (const [x, z] of moss.slice(0, 28)) for (let k = 0; k < 4; k++) out.push({ where: 'Mossback', x, z, y: T.upperAt(x, z), yaw: (k / 4) * Math.PI * 2 });
  // cliff feet: standable ground with a wall rising 2 m within 3 m; the hero walks along it, the wall
  // at one shoulder then the other
  const feet = (where: string, cx: number, cz: number, r: number, at: (x: number, z: number) => number, ok: (y: number) => boolean, n: number) => {
    const cand: Spot[] = [];
    for (let x = cx - r; x <= cx + r; x += 1.5) for (let z = cz - r; z <= cz + r; z += 1.5) {
      const y = at(x, z);
      if (!ok(y)) continue;
      if (Math.max(Math.abs(at(x + 0.7, z) - y), Math.abs(at(x - 0.7, z) - y), Math.abs(at(x, z + 0.7) - y), Math.abs(at(x, z - 0.7) - y)) > 0.6) continue;
      let wall = -1;
      for (let b = 0; b < 16; b++) { const bb = (b / 16) * Math.PI * 2; if (at(x + Math.sin(bb) * 3, z + Math.cos(bb) * 3) - y > 2) { wall = bb; break; } }
      if (wall < 0 || cand.some((s) => Math.hypot(s.x - x, s.z - z) < 3) || !room(x, y, z)) continue;
      cand.push({ where, x, z, y, yaw: wall + (cand.length % 2 ? 1 : -1) * Math.PI / 2 });
    }
    for (let i = 0; i < n && cand.length; i++) out.push(cand[Math.floor((i * cand.length) / n)]);
  };
  feet('Driftwood', -80, 95, 55, (x, z) => T.upperAt(x, z), (y) => y > 2.5, 20);
  feet('Lighthouse Rock', -125, -115, 36, (x, z) => T.upperAt(x, z), (y) => y > 2.5, 20);
  feet('Dry Deep walls', 0, 0, 230, (x, z) => T.lowerAt(x, z), (y) => y < -150, 20);
  return out;
}

function frame(world: World, s: Spot, clear: boolean, idle: number): { near: number; wall: number; lens: number } {
  const cam = new THREE.PerspectiveCamera(60, 402 / 874, 0.1, 1000);
  const r = new CameraRig(cam, world);
  r.touch = true;
  r.clearView = clear;
  const tg: CamTarget = { pos: new THREE.Vector3(s.x, s.y, s.z), eye: 1.6, speed: 0, moveYaw: s.yaw, lift: 0 };
  r.snapBehind(s.yaw);
  for (let i = 0; i < 150; i++) r.update(1 / 60, tg, idle, false);
  cam.updateMatrixWorld();
  // lens: how far the lens stands from the hero's chest (a swing that crushes it onto his back is no fix)
  return { ...r.frameShares(cam.position, cam.getWorldDirection(new THREE.Vector3()), cam.fov, cam.aspect), lens: cam.position.distanceTo(tg.pos.clone().setY(tg.pos.y + 1.2)) };
}

const stats = (v: number[]) => {
  const a = [...v].sort((p, q) => p - q), q = (f: number) => a[Math.min(a.length - 1, Math.floor(f * a.length))];
  return { median: q(0.5), p90: q(0.9), max: a[a.length - 1] };
};

describe('near walls in the frame', () => {
  let w: SnagWorld, all: Spot[];
  beforeAll(async () => {
    w = await buildSnagWorld();
    all = spots(w, new Scatter(w.T).colliders);
  }, 120_000);

  it('finds the spots', () => {
    const by = (k: string) => all.filter((s) => s.where === k).length;
    expect(by('Mossback')).toBe(112);
    for (const k of ['Driftwood', 'Lighthouse Rock', 'Dry Deep walls']) expect(by(k), k).toBe(20);
  });

  it(`thumb off the pad: at most ${VIEW_NEAR.idle} of the frame within ${VIEW_NEAR.depth} m (walls within ${VIEW_WALL.depth} m: p90 ${VIEW_WALL.idle}); steering, ${VIEW_NEAR.steer} within ${VIEW_NEAR.depth} m`, () => {
    const pick = FULL ? all : all.filter((_, i) => i % 6 === 0);
    type F = { near: number; wall: number; lens: number };
    const res = { before: [] as F[], idle: [] as F[], steer: [] as F[] };
    const worst: string[] = [];
    for (const s of pick) {
      const before = frame(w.world, s, false, 5), idle = frame(w.world, s, true, 5), steer = frame(w.world, s, true, 0);
      res.before.push(before); res.idle.push(idle); res.steer.push(steer);
      const crushed = (f: F) => f.lens < Math.min(3, before.lens * 0.7);
      if (idle.near > VIEW_NEAR.idle || steer.near > VIEW_NEAR.steer || crushed(idle) || crushed(steer)) worst.push(`${s.where} ${s.x.toFixed(1)},${s.z.toFixed(1)} yaw ${s.yaw.toFixed(2)}: before ${before.near.toFixed(2)}/${before.wall.toFixed(2)} idle ${idle.near.toFixed(2)}/${idle.wall.toFixed(2)} steer ${steer.near.toFixed(2)}; lens ${before.lens.toFixed(1)} -> ${idle.lens.toFixed(1)}, ${steer.lens.toFixed(1)} m`);
    }
    if (FULL) {
      const f = (v: number[]) => Object.entries(stats(v)).map(([k, x]) => `${k} ${x.toFixed(3)}`).join('  ');
      const n = (v: { near: number }[]) => v.map((x) => x.near), wl = (v: { wall: number }[]) => v.map((x) => x.wall);
      console.log(`CAMWALLS| ${pick.length} frames; near = within ${VIEW_NEAR.depth} m, wall = wall faces within ${VIEW_WALL.depth} m`);
      console.log(`CAMWALLS| near, before, thumb off: ${f(n(res.before))}`);
      console.log(`CAMWALLS| near, after, thumb off:  ${f(n(res.idle))}`);
      console.log(`CAMWALLS| near, after, steering:   ${f(n(res.steer))}`);
      console.log(`CAMWALLS| wall, before, thumb off: ${f(wl(res.before))}`);
      console.log(`CAMWALLS| wall, after, thumb off:  ${f(wl(res.idle))}`);
      console.log(`CAMWALLS| lens to hero, before: ${f(res.before.map((x) => x.lens))}`);
      console.log(`CAMWALLS| lens to hero, after:  ${f(res.idle.map((x) => x.lens))}`);
      for (const k of ['Mossback', 'Driftwood', 'Lighthouse Rock', 'Dry Deep walls']) {
        const ix = pick.map((s, i) => (s.where === k ? i : -1)).filter((i) => i >= 0);
        console.log(`CAMWALLS| ${k}: near ${f(ix.map((i) => res.before[i].near))} -> ${f(ix.map((i) => res.idle[i].near))}; wall ${f(ix.map((i) => res.before[i].wall))} -> ${f(ix.map((i) => res.idle[i].wall))}`);
      }
      for (const l of worst) console.log('CAMWALLS| over: ' + l);
      const top = pick.map((s, i) => [s, res.before[i].wall, res.idle[i].wall] as const).sort((p, q) => q[1] - p[1]).slice(0, 4);
      for (const [s, b, a] of top) console.log(`CAMWALLS| most wall before: ${s.where} ${s.x.toFixed(1)},${s.z.toFixed(1)} yaw ${s.yaw.toFixed(2)}: ${b.toFixed(2)} -> ${a.toFixed(2)}`);
    }
    expect(worst).toEqual([]);
    // the wall faces a little further off: a cliff alongside turns the view, short of a swing that finds nothing
    // (facing a cliff square on, nothing turns it away without crushing the boom: those keep their frame;
    // a swing off a wall at the lens may take a little more wall further off: as much as it took away near, and 0.05.
    // A view whose boom was crushed onto the hero's back is left out: any swing out of it shows more)
    const wall = stats(res.idle.map((x) => x.wall));
    expect(wall.p90).toBeLessThanOrEqual(VIEW_WALL.idle);
    const worse = pick.filter((_, i) => res.before[i].near <= VIEW_NEAR.idle && res.before[i].lens >= res.idle[i].lens * 0.5 && res.idle[i].wall > res.before[i].wall + 0.05 + Math.max(0, res.before[i].near - res.idle[i].near)).map((s) => `${s.where} ${s.x},${s.z}`);
    expect(worse).toEqual([]);
  }, 600_000);

  // Lane G at the camp fire: the view asked at -2.51 came to rest at -2.41 or -2.22 by frame timing. A wall
  // or post round the hero, at 24, 30, 45, 60 and 144 frames a second and from a lens left long or short by
  // the view before: one rest yaw for each, and once there it stays (no swing off and back)
  it('comes to rest at one yaw whatever the frame rate, and stays there', () => {
    const x = -62, z = 112, yaw0 = Math.atan2(-70 - x, 101 - z), gy = w.physics.groundAt(x, z, 50)!;
    let swung = 0;
    for (const [back, side, wid, h, rot] of [[1, 1.2, 3, 2.6, 0.5], [1.5, 0.6, 1.2, 4, -0.4], [1.5, 0, 2, 3, 0], [1, -0.6, 2, 3, 0], [2.5, 0.6, 3, 2.6, 0.5], [2, -1.2, 2, 3, 0]] as const) {
      const bx = x - Math.sin(yaw0) * back + Math.cos(yaw0) * side, bz = z - Math.cos(yaw0) * back - Math.sin(yaw0) * side;
      const geo = new THREE.BoxGeometry(wid, h, 0.3).toNonIndexed();
      geo.applyMatrix4(new THREE.Matrix4().makeRotationY(yaw0 + rot)).translate(bx, gy + h / 2, bz);
      const hd = w.physics.addMesh(geo.getAttribute('position').array as Float32Array, null);
      w.physics.sync();
      const rest: number[] = [];
      for (const [fps, d0] of [[60, 5], [30, 5], [60, 2], [30, 2], [45, 5], [24, 3], [144, 5]] as const) {
        const cam = new THREE.PerspectiveCamera(54, 1440 / 900, 0.1, 1000);
        const r = new CameraRig(cam, w.world);
        (r as unknown as { curDist: number }).curDist = d0;
        const tg: CamTarget = { pos: new THREE.Vector3(x, gy, z), eye: 1.6, speed: 0, moveYaw: yaw0, lift: 0 };
        r.snapBehind(yaw0);
        let at7 = 0;
        for (let i = 0; i < fps * 10; i++) { r.update(1 / fps, tg, 10 + i / fps, false); cam.updateMatrixWorld(); if (i === fps * 7) at7 = r.yaw; }
        expect(r.yaw, `wall ${back},${side}: still swinging at ${fps} fps`).toBeCloseTo(at7, 4);
        rest.push(r.yaw);
      }
      w.physics.remove(hd);
      w.physics.sync();
      for (const v of rest) expect(v, `wall ${back},${side}: ${rest.map((q) => q.toFixed(3)).join(' ')}`).toBeCloseTo(rest[0], 3);
      if (Math.abs(rest[0] - yaw0) > 0.1) swung++;
    }
    expect(swung).toBeGreaterThanOrEqual(2); // some of these walls do turn the view
  }, 120_000);
});

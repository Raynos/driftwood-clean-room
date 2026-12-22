// The camera walker: the game's own hero and camera rig, headless, on every collider the browser builds. A bot
// plays like a thumb does (runs where the lens looks, drags the view, sprints, jumps, backs into walls) and
// every frame is judged: is the lens in something solid, does the near plane cut into it, and how fast did the
// lens move beyond the hero's own move (a snap). tests/camera-solid.test.ts holds the numbers.
//
//   const w = await buildSnagWorld();
//   camWalk(w, { seed: 1, seconds: 20, spots: playSpots(w, 40), screen: 'portrait' });
import * as THREE from 'three';
import { CameraRig, type CamTarget } from '../../src/game/camera';
import { emptyIntent } from '../../src/game/player';
import { CEIL, PLACES } from '../../src/world/layout';
import { DT, standAt, type SnagWorld } from './snagwalk';

export interface CamSpot { where: string; x: number; y: number; z: number; yaw: number }
export interface CamStats {
  frames: number;
  /** frames with the lens inside a solid, and with the near plane cutting into one (CameraRig.solid) */
  inside: number; clipped: number;
  /** frames the lens outran the hero by more than SNAP m/s, and the worst (m/s) */
  snaps: number; worst: number;
  /** frames the lens stood within 2 m of the hero's feet (his back fills the frame) */
  crushed: number; crushedAt: Record<string, number>;
  /** frames in a trunk that dissolves round the lens */
  thin: number;
  /** where the lens went in, a line each (at most 40) */
  spots: string[];
  /** the snaps, a line each (at most 60) */
  jolts: string[];
  /** mean ms per rig update */
  ms: number;
}
/** a lens this much faster than the hero (m/s) reads as a cut */
export const SNAP = 25;

export function rand(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Standable points round every place of the zone, on whatever is built there too: n to a place. */
export function playSpots(w: SnagWorld, n: number, seed = 7): CamSpot[] {
  const R = rand(seed), out: CamSpot[] = [];
  for (const p of PLACES) {
    if (p.layer === 'sea') continue;
    let got = 0;
    for (let k = 0; k < n * 30 && got < n; k++) {
      const a = R() * Math.PI * 2, r = Math.sqrt(R()) * p.r * 0.9, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
      const y = standAt(w, x, z, p.layer === 'deep' ? w.T.lowerAt(x, z) + 6 : 400);
      if (p.layer === 'deep' ? !(y > -Infinity && y < CEIL - 3) : !(y > 1.3)) continue;
      if (w.physics.overlapSphere(x, y + 0.65, z, 0.42) || w.physics.overlapSphere(x, y + 1.4, z, 0.42)) continue;
      out.push({ where: p.name, x, y, z, yaw: R() * Math.PI * 2 }); got++;
    }
  }
  return out;
}

export function camWalk(w: SnagWorld, o: { spots: readonly CamSpot[]; seconds?: number; seed?: number; screen?: 'portrait' | 'desktop' }): CamStats {
  const R = rand(o.seed ?? 1), P = w.player, secs = o.seconds ?? 12, portrait = o.screen !== 'desktop';
  const out: CamStats = { frames: 0, inside: 0, clipped: 0, snaps: 0, worst: 0, crushed: 0, crushedAt: {}, thin: 0, spots: [], jolts: [], ms: 0 };
  let ms = 0;
  for (const s of o.spots) {
    const cam = new THREE.PerspectiveCamera(60, portrait ? 402 / 874 : 1440 / 900, 0.3, 1000);
    const rig = new CameraRig(cam, w.world);
    rig.touch = portrait;
    const tg: CamTarget = { pos: new THREE.Vector3(), eye: 1.6, speed: 0, moveYaw: s.yaw, lift: 0, air: false };
    P.teleport(s.x, s.y + 0.05, s.z, s.yaw);
    rig.snapBehind(s.yaw);
    const it = emptyIntent();
    let idle = 5, stickX = 0, stickY = 1, hold = 0, look = 0, lookV = 0, lookP = 0;
    const lens = new THREE.Vector3(), hero = new THREE.Vector3();
    for (let i = 0; i < secs / DT; i++) {
      // a thumb: a new stick every second or so (mostly ahead, now and then back into what is behind), a drag of
      // the view every couple of seconds
      if ((hold -= DT) <= 0) { hold = 0.5 + R() * 1.6; const a = R() < 0.6 ? (R() - 0.5) * 1.2 : R() * Math.PI * 2, m = R() < 0.12 ? 0 : 1; stickX = Math.sin(a) * m; stickY = Math.cos(a) * m; it.sprint = R() < 0.45; }
      if (look > 0) { look -= DT; idle = 0; rig.look(lookV * DT, lookP * DT); } else { idle += DT; if (R() < DT / 1.8) { look = 0.15 + R() * 0.6; lookV = (R() - 0.5) * 9; lookP = (R() - 0.5) * 2.4; } }
      const mv = { x: 0, z: 0 };
      rig.moveDir(stickX, stickY, mv);
      it.moveX = mv.x; it.moveZ = mv.z; it.camYaw = rig.yaw; it.camPitch = rig.pitch;
      it.jumpPressed = R() < DT / 2.5; it.jumpHeld = it.jumpPressed || (it.jumpHeld && R() > 0.06); it.dodgePressed = R() < DT / 6;
      w.env.step(DT); w.physics.update(DT); P.step(DT, it);
      const far = P.pos.distanceTo(hero) > 2.5;
      const step = far ? 0 : P.pos.distanceTo(hero);
      tg.pos.copy(P.pos); tg.speed = P.anim.speed; tg.moveYaw = P.anim.moveYaw; tg.air = P.mode === 'air'; tg.lift = P.mode === 'swim' ? -0.5 : 0;
      rig.riding = P.mode === 'swim' && !P.submerged;
      if (far && i) rig.snapBehind(P.yaw);
      const was = rig.dist, t0 = performance.now();
      rig.update(DT, tg, idle, P.submerged);
      ms += performance.now() - t0;
      out.frames++;
      if (i > 30 && !far) {
        const v = (cam.position.distanceTo(lens) - step) / DT;
        if (v > SNAP) { out.snaps++; if (out.jolts.length < 60) out.jolts.push([v.toFixed(0), 'm/s', s.where, P.mode, 'hero', tg.pos.toArray().map((q) => q.toFixed(1)).join(','), 'boom', was.toFixed(2), 'to', rig.dist.toFixed(2), 'pitch', rig.pitch.toFixed(2), look > 0 ? 'looking' : ''].join(' ')); }
        out.worst = Math.max(out.worst, v);
      }
      if (cam.position.distanceTo(tg.pos) < 2) { out.crushed++; out.crushedAt[s.where] = (out.crushedAt[s.where] ?? 0) + 1; }
      const k = rig.solid.now;
      if (k) {
        if (k === 2) out.inside++; else out.clipped++;
        if (out.spots.length < 40 && rig.solid.run <= DT * 1.5) out.spots.push(`${k === 2 ? 'inside ' : 'clipped'} ${s.where}: lens ${cam.position.toArray().map((q) => q.toFixed(2)).join(',')} hero ${tg.pos.toArray().map((q) => q.toFixed(2)).join(',')} yaw ${rig.yaw.toFixed(2)} pitch ${rig.pitch.toFixed(2)} ${P.mode}`);
      }
      if (i === Math.floor(secs / DT) - 1 || i >= secs / DT - 1) out.thin += rig.solid.thin;
      lens.copy(cam.position); hero.copy(P.pos);
    }
  }
  out.ms = ms / Math.max(1, out.frames);
  return out;
}

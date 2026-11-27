import * as THREE from 'three';
import { Gfx } from './render/gfx';
import { GameWorld } from './world/world';
import { Humanoid } from './render/models/humanoid';
import { weaponModel } from './render/models/weapons';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const world = new GameWorld();
const gfx = new Gfx(canvas, world);

const focus = new THREE.Vector3(-70, 2, 103);
const look = new THREE.Vector3(-80, 6, 95);
gfx.camera.position.set(-38, 7, 138);
gfx.camera.lookAt(look);

// --- temporary model preview ---
const hero = new Humanoid({ scarf: 0xe8483a, pack: true });
const hy = world.terrain.upperAt(-62, 112);
hero.root.position.set(-62, hy, 112);
gfx.scene.add(hero.root);
let wm = weaponModel('driftSword', 0);
hero.handR.add(wm.mesh);
const pv: any = { atk: null, atkT: 0, hero, spin: 0 };

let last = performance.now();
let frames = 0, acc = 0, fps = 0;
function tick(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  world.env.step(dt);
  if (pv.atk) { pv.atkT += dt; const t = pv.atkT; if (t < 0.14) hero.setAttack(pv.atk, 0, t / 0.14); else if (t < 0.26) hero.setAttack(pv.atk, 1, (t - 0.14) / 0.12); else if (t < 0.6) hero.setAttack(pv.atk, 2, (t - 0.26) / 0.34); else { hero.clearAttack(); if (t > 1.0) pv.atkT = 0; } }
  hero.root.rotation.y += pv.spin * dt;
  hero.update(dt);
  gfx.frame(dt, focus);
  frames++; acc += dt;
  if (acc > 0.5) { fps = frames / acc; frames = 0; acc = 0; }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

// debug handle for automated looks
(window as any).__dw = {
  gfx, world, THREE,
  cam(x: number, y: number, z: number, tx: number, ty: number, tz: number, fov?: number) {
    gfx.camera.position.set(x, y, z); gfx.camera.lookAt(tx, ty, tz); focus.set(tx, ty, tz);
    if (fov) { gfx.camera.fov = fov; gfx.camera.updateProjectionMatrix(); }
  },
  pv,
  anim(m: any, speed = 0, armed = false) { hero.setMove(m); hero.params.speed = speed; hero.params.armed = armed; },
  atk(n: any, freezeAt?: number) { pv.atk = n; pv.atkT = 0; if (freezeAt !== undefined) { pv.atk = null; const t = freezeAt; if (t < 1) hero.setAttack(n, 0, t); else if (t < 2) hero.setAttack(n, 1, t - 1); else hero.setAttack(n, 2, t - 2); } },
  weapon(id: string, tier = 0) { hero.handR.remove(wm.mesh); wm = weaponModel(id, tier); hero.handR.add(wm.mesh); },
  heroCam(d = 3.2, a = 0.5, h = 1.2) { const p = hero.root.position; gfx.camera.position.set(p.x + Math.sin(a) * d, p.y + h, p.z + Math.cos(a) * d); gfx.camera.lookAt(p.x, p.y + 0.9, p.z); focus.copy(p); gfx.camera.fov = 50; gfx.camera.updateProjectionMatrix(); },
  day(p: number) { world.env.dayPhase = p; },
  tide(p: number) { world.env.tidePhase = p; },
  stats() { const i = gfx.renderer.info; return { fps: Math.round(fps), calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries, tex: i.memory.textures }; },
};

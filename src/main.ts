import * as THREE from 'three';
import { Gfx } from './render/gfx';
import { GameWorld } from './world/world';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const world = new GameWorld();
const gfx = new Gfx(canvas, world);

const focus = new THREE.Vector3(-70, 2, 103);
const look = new THREE.Vector3(-80, 6, 95);
gfx.camera.position.set(-38, 7, 138);
gfx.camera.lookAt(look);

let last = performance.now();
let frames = 0, acc = 0, fps = 0;
function tick(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  world.env.step(dt);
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
  day(p: number) { world.env.dayPhase = p; },
  tide(p: number) { world.env.tidePhase = p; },
  stats() { const i = gfx.renderer.info; return { fps: Math.round(fps), calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries, tex: i.memory.textures }; },
};

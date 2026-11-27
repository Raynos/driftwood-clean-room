import * as THREE from 'three';
import { Gfx } from './render/gfx';
import { GameWorld } from './world/world';
import { Humanoid } from './render/models/humanoid';
import { weaponModel } from './render/models/weapons';
import { makeCreature, type Creature } from './render/models/creatures';
import { HUMAN_LOOKS } from './render/models/looks';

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
const pv: any = { atk: null, atkT: 0, hero, spin: 0, cs: [] as { c: Creature; in: any; h?: Humanoid }[], catk: null, speed: 0, dead: -1 };

let last = performance.now();
let frames = 0, acc = 0, fps = 0;
function tick(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  world.env.step(dt);
  if (pv.atk) { pv.atkT += dt; const t = pv.atkT; if (t < 0.14) hero.setAttack(pv.atk, 0, t / 0.14); else if (t < 0.26) hero.setAttack(pv.atk, 1, (t - 0.14) / 0.12); else if (t < 0.6) hero.setAttack(pv.atk, 2, (t - 0.26) / 0.34); else { hero.clearAttack(); if (t > 1.0) pv.atkT = 0; } }
  hero.root.rotation.y += pv.spin * dt;
  hero.update(dt);
  for (const e of pv.cs) {
    const t = (world.env.time % 1.6);
    const inp = e.in; inp.time = world.env.time; inp.speed = pv.speed; inp.dead = pv.dead; inp.aggro = !!pv.catk;
    if (pv.catk) { inp.atk = pv.catk; if (t < 0.6) { inp.atkPhase = 0; inp.atkU = t / 0.6; } else if (t < 0.8) { inp.atkPhase = 1; inp.atkU = (t - 0.6) / 0.2; } else if (t < 1.3) { inp.atkPhase = 2; inp.atkU = (t - 0.8) / 0.5; } else inp.atk = null; } else inp.atk = null;
    if (pv.freeze !== undefined && pv.catk) { inp.atk = pv.catk; inp.atkPhase = Math.floor(pv.freeze); inp.atkU = pv.freeze % 1; }
    if (e.h) { if (inp.atk) e.h.setAttack(pv.hatk ?? 'slash1', inp.atkPhase, inp.atkU); else e.h.clearAttack(); e.h.params.speed = pv.speed; e.h.setMove(pv.dead >= 0 ? 'dead' : pv.speed > 0 ? 'run' : 'idle'); e.h.params.armed = true; e.h.update(dt); }
    else e.c.update(dt, inp);
  }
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
  show(list: [string, string, boolean?][], spacing = 2.2, sc = 1) {
    for (const e of pv.cs) gfx.scene.remove(e.h ? e.h.root : e.c.root);
    pv.cs = [];
    list.forEach(([arch, look, rare], i) => {
      const x = -64 + (i - (list.length - 1) / 2) * spacing, z = 108;
      const inp = { speed: 0, atk: null, atkPhase: 0, atkU: 0, dead: -1, hurt: 0, aggro: false, pitch: 0, turn: 0, special: false, stagger: false, time: 0 };
      if (arch === 'humanoid') {
        const d = HUMAN_LOOKS[look]; const h = new Humanoid(d.look); h.root.position.set(x, world.terrain.upperAt(x, z), z); h.root.scale.setScalar((d.scale ?? 1) * sc);
        if (d.weapon) h.handR.add(weaponModel(d.weapon).mesh); if (d.tint) h.rig.setTint(d.tint[0], d.tint[1]);
        gfx.scene.add(h.root); pv.cs.push({ c: null as any, in: inp, h });
      } else {
        const c = makeCreature(arch, look, !!rare)!; const air = arch === 'flyer' || arch === 'fish' || arch === 'jelly';
        c.root.position.set(x, world.terrain.upperAt(x, z) + (air ? 1.0 : 0), z); c.root.scale.setScalar(sc); gfx.scene.add(c.root); pv.cs.push({ c, in: inp });
      }
    });
    hero.root.visible = false;
  },
  showCam(d = 7, h = 1.6, a = 0.35, ty = 0.7) { gfx.camera.position.set(-64 + Math.sin(a) * d, world.terrain.upperAt(-64, 108) + h, 108 + Math.cos(a) * d); gfx.camera.lookAt(-64, world.terrain.upperAt(-64, 108) + ty, 108); focus.set(-64, 3, 108); gfx.camera.fov = 45; gfx.camera.updateProjectionMatrix(); },
  day(p: number) { world.env.dayPhase = p; },
  tide(p: number) { world.env.tidePhase = p; },
  stats() { const i = gfx.renderer.info; return { fps: Math.round(fps), calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries, tex: i.memory.textures }; },
};

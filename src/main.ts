import * as THREE from 'three';
import { Game } from './game/game';
import { BoatView } from './render/boatView';
import { Hud } from './ui/hud';
import { Panels } from './ui/panels';
import { showTitle } from './ui/title';
import { attachEnding } from './ui/ending';
import { playIntro } from './ui/intro';
import { MAIN_QUESTS } from './sim/quests/content/main';
import { PLACES } from './world/layout';
import { attachSound } from './game/sound';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;

Game.create(canvas, ui).then(async (game) => {
  // compile every shader before the first visible frame (bible §1.5)
  const warmMs = await game.gfx.warm().catch((e) => { console.warn('warm-up failed', e); return -1; });
  console.info(`[dw] tier ${game.gfx.tier.name}, shaders warmed in ${Math.round(warmMs)} ms`);
  attachSound(game);
  const hud = new Hud(game, game.systems);
  const panels = new Panels(game, hud);
  game.onFrame.push((dt) => { panels.update(); hud.update(dt); });
  attachEnding(game, hud);
  game.start();
  if (!new URLSearchParams(location.search).has('nt')) showTitle(game, hud, (fresh) => { if (fresh) playIntro(game, hud, () => setTimeout(() => game.bus.emit('toast', { text: 'You wake on a beach, with sand in places sand should never be.', kind: 'info' }), 1200)); });
  // debug handle for automated looks and tests
  const g = game.gfx;
  (window as any).__dw = {
    game, hud, panels, gfx: g, world: game.world, defs: { main: MAIN_QUESTS, places: PLACES },
    day(p: number) { game.world.env.dayPhase = p; },
    tide(p: number) { game.world.env.tidePhase = p; },
    tp(x: number, z: number, y?: number) { game.player.teleport(x, y ?? game.world.groundAt(x, z, 400) + 0.1, z); },
    boatPreview(x: number, z: number, yaw = 0, fill = 1, big = false) {
      const bv = new BoatView(game.vfx); g.scene.add(bv.root);
      const pos = new THREE.Vector3(x, game.world.sea.surfaceAt(x, z), z), quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0));
      const fake = { pos, quat, yaw, speed: 8 * fill, sailAmount: fill, wake: 1, bigSail: big, grounded: false, airborne: false, local(f: number, r: number, u: number, out: THREE.Vector3) { return out.set(-r, u, f).applyQuaternion(quat).add(pos); } };
      game.onFrame.push((dt) => { pos.y = game.world.sea.surfaceAt(x, z); bv.update(dt, fake, 0.5, true); });
    },
    shot(x: number, y: number, z: number, tx: number, ty: number, tz: number, fov = 60) { game.cam.shot = { pos: new THREE.Vector3(x, y, z), look: new THREE.Vector3(tx, ty, tz), fov }; game.player.teleport(tx, game.world.groundAt(tx, tz, ty + 30) + 0.1, tz); (game.cam as any).shotK = 1; },
    stats() {
      const i = g.renderer.info, P = g.passes;
      return {
        fps: Math.round(game.fps), tier: g.tier.name, calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries, tex: i.memory.textures, warmMs: Math.round(warmMs),
        main: { ...P.main }, shadow: { ...P.shadow, drawn: P.shadowDrawn }, post: { ...P.post }, ms: P.ms && { ...P.ms },
      };
    },
  };
});

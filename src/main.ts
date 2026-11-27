import { Game } from './game/game';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;

Game.create(canvas, ui).then((game) => {
  game.start();
  // debug handle for automated looks and tests
  const g = game.gfx;
  (window as any).__dw = {
    game, gfx: g, world: game.world,
    day(p: number) { game.world.env.dayPhase = p; },
    tide(p: number) { game.world.env.tidePhase = p; },
    tp(x: number, z: number, y?: number) { game.player.teleport(x, y ?? game.world.groundAt(x, z, 400) + 0.1, z); },
    stats() { const i = g.renderer.info; return { fps: Math.round(game.fps), calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries, tex: i.memory.textures }; },
  };
});

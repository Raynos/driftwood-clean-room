import { playIntro } from './ui/intro';
import { playStory } from './game/shots/story';
import type { BlockId } from './story';
import * as THREE from 'three';
import { Game } from './game/game';
import { BoatView } from './render/boatView';
import { Hud } from './ui/hud';
import { Panels } from './ui/panels';
import { attachEnding } from './ui/ending';
import { attachThreats } from './ui/threat';
import { bootFailed, bootStage } from './front/boot';
import { Front } from './front/front';
import { lightness, smallPhone, type Light } from './front/again';
import { frontQuery } from './front/front-logic';
import { MAIN_QUESTS } from './sim/quests/content/main';
import { PLACES } from './world/layout';
import { ALL_IDS } from './sim/combat/defs';
import { attachSound } from './game/sound';
import { attachStory } from './game/story/story';
import { attachLips } from './render/chars/lips';
import { crewOf } from './ui/frames';
import { dropKit } from './render/kit/pieces';
import { dropCliffPlans } from './render/cliffRocks';
import { everybody, Ready } from './render/ready';
import { attachPhone, lighten } from './game/phone';
import { attachLife } from './game/life/life';
import { sailorLook } from './game/life/sailorView';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;

// `?lineup=<set>`: the asset lineup stands in for the game (lane A; src/render/models/lineup.ts, tools/look/lineup.mjs)
const lineupSet = new URLSearchParams(location.search).get('lineup');
if (lineupSet) void import('./render/models/lineup').then((m) => m.runLineup(canvas, lineupSet));
// `?charlab=<name>`: motion strips and turntables of a V3 character (lane hero; src/render/chars/lab.ts)
else if (new URLSearchParams(location.search).has('charlab')) void import('./render/chars/lab').then((m) => m.runLab(canvas));
// The boot: the loading screen (index.html #boot, src/front/boot.ts) is up from the first paint;
// the world is built a stage at a time so its bar moves and the page never locks up for long.
else Game.create(canvas, ui, bootStage).then(async (game) => {
  dropCliffPlans(game.world.terrain);
  if (game.gfx.tier.name === 'phone') { // (all of it is built: what it was built from goes before the shaders and the first picture want their share)
    dropKit(); for (const s of game.gfx.sites) { s.collision = null; s.solids = { hulls: [], sheets: null }; } // (the physics has them)
    lighten(game, Math.max(lightness(), smallPhone() ? 1 : 0) as Light); // (a phone that has closed this page, or taken its picture away, gets a lighter one)
  }
  // compile every shader before the first visible frame (bible §1.5)
  await bootStage('lamps');
  const warmMs = await game.gfx.warm().catch((e) => { console.warn('warm-up failed', e); return -1; });
  console.info(`[dw] tier ${game.gfx.tier.name}, shaders warmed in ${Math.round(warmMs)} ms`);
  attachSound(game);
  const hud = new Hud(game, game.systems);
  const panels = new Panels(game, hud);
  game.onFrame.push((dt) => { panels.update(); hud.update(dt); });
  attachThreats(game); // the edge arcs (lane F)
  const story = attachStory(game, hud, () => panels.noteVoice); // the script, spoken: conversations, lines in play, subtitles
  panels.voices = story.speech; panels.applySettings();
  attachLips(game, story); // whoever speaks moves their mouth
  const life = attachLife(game, hud); // chat, sailors, folk rounds, happenings that call (lane L)
  // the crew frame: sailors a happening called, and sailors fighting near you
  hud.partyOf = () => crewOf(life.sailors.list, game.player.pos.x, game.player.pos.z);
  // the front door: loading -> title -> continue | new game -> sail-in -> play (?nt: straight to play)
  const front = new Front(game, hud, panels, frontQuery(location.search));
  const ready = new Ready(everybody(game.quests.npcs.map((n) => n.look), life.sailors.list.map((s, i) => ({ id: s.def.id, look: sailorLook(s, i) }))), [() => { hud.mapImage('lower'); }]);
  game.onFrame.push(() => ready.frame(front.state === 'play')); // the bodies of who is met later, built behind the title
  attachPhone(game, { inPlay: () => front.state === 'play', menuOpen: () => panels.isOpen, openMenu: () => panels.open('menu') });
  attachEnding(game, hud, () => front.state === 'play', () => front.startOver());
  game.start();
  const entered = front.loaded();
  // debug handle for automated looks and tests
  const g = game.gfx;
  (window as any).__dw = {
    Ray: THREE.Raycaster, // (tools/mend asks what is drawn at a point of the frame)
    game, hud, panels, front, life, story, gfx: g, world: game.world, defs: { main: MAIN_QUESTS, places: PLACES, foes: ALL_IDS },
    day(p: number) { game.world.env.dayPhase = p; },
    /** a cutscene by its block ('mq13.scene'), or 'intro' */
    scene(id: string) { return id === 'intro' ? (playIntro(game, hud, () => {}), true) : playStory(game, id as BlockId); },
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
  await entered;
}).catch((e) => { console.error(e); bootFailed(e); });

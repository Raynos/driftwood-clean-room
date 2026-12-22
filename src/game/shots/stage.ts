// The director's hands on the real game (director.ts Stage), and the scenes the game's own events start.
import { Vector3 } from 'three';
import type { Game } from '../game';
import { LENS_R } from '../camera';
import { lensIn } from '../lens';
import { Director, type Stage } from './director';
import { bossEntrance, HUNGER_COMES } from './scenes';
import { storyEntrance } from './story';

/** after a scene nothing can hurt the hero for this long (s): a blow already on its way when the lens came back is not theirs to dodge */
const GRACE = 0.5;

export function createDirector(g: Game): Director {
  const w = g.world;
  const stage: Stage = {
    clear: (a, b) => {
      const d = a.distanceTo(b);
      if (d < 0.05) return true;
      // (stops short: what a subject stands on or in is not in its way)
      return w.raycast(a.x, a.y, a.z, (b.x - a.x) / d, (b.y - a.y) / d, (b.z - a.z) / d, Math.max(0.01, d - 0.35)) === null;
    },
    solid: (p) => lensIn(w, p.x, p.y, p.z) > 0 || p.y < w.groundAt(p.x, p.z, p.y + 1) + LENS_R,
    hero: (on) => { g.player.held = on; if (!on) g.player.grace(GRACE); },
    world: (on, act) => { w.env.held = on; g.standOff = on && !act; },
    seen: (id) => g.quests.flag('scene_' + id),
    see: (id) => g.quests.setFlag('scene_' + id),
    dead: () => g.systems.dead || !g.player.alive,
  };
  return new Director(stage);
}

/** The scenes that the game's own events start: a boss showing itself, and the wall of the Throne. */
export function bindScenes(g: Game): void {
  const d = g.director, feet = (v: Vector3) => (_t: number, o: Vector3) => o.copy(v);
  g.bus.on('boss:intro', (b) => {
    const e = g.combat.get(b.id);
    if (!e) return;
    const p = g.player.pos, yaw = Math.atan2(e.pos.x - p.x, e.pos.z - p.z);
    const on = d.play(storyEntrance(b.defId, b.name, b.title, e.height, e.radius) ?? bossEntrance(b.defId, b.name, b.title, e.height, e.radius, b.secs), {
      origin: { x: e.pos.x, y: e.pos.y, z: e.pos.z, yaw }, points: { boss: feet(e.pos), hero: feet(p) },
      done: () => g.cam.snapBehind(Math.atan2(e.pos.x - p.x, e.pos.z - p.z)),
    });
    // seen before (a second try): the fight's own framing swings to it, and the thumbs stay the player's
    if (!on) g.cam.beat(e.pos, e.height, b.secs);
  });
  g.bus.on('boss:end', () => { if (d.scene?.startsWith('boss_')) d.stop(); });
  g.bus.on('boss:start', (b) => {
    if (b.defId !== 'oldHunger') return;
    const p = g.player.pos.clone(), lens = new Vector3(p.x * 0.6 + 4, p.y + 2.2, p.z * 0.6 + 26);
    d.play(HUNGER_COMES, {
      origin: { x: 0, y: p.y, z: 0, yaw: Math.PI },
      points: { lens: feet(lens), wall: (t, o) => o.set(0, -198 + t * 5, -50) },
      frame: (_t, dt) => g.cam.shake(dt * 0.9),
      done: () => g.cam.snapBehind(Math.PI),
    });
  });
}

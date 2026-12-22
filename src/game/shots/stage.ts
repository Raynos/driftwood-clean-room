// The director's hands on the real game (director.ts Stage), and the scenes the game's own events start.
import { Vector3 } from 'three';
import type { Game } from '../game';
import { LENS_R } from '../camera';
import { lensIn } from '../lens';
import { Director, type Stage } from './director';
import { hungerComes } from './hunger';
import { bossEntrance } from './scenes';
import { courtPoints, storyEntrance, turnsAt } from './story';

/** after a scene nothing can hurt the hero for this long (s): a blow already on its way when the lens came back is not theirs to dodge */
const GRACE = 0.5;

export function createDirector(g: Game): Director {
  const w = g.world;
  // the camp channel's stakes stop no hull and no ray, but one before the lens hides the boat
  const stakes = Object.entries(g.gfx.sites.find((s) => s.name === 'channel')?.anchors ?? {}).filter(([k]) => k.startsWith('stake')).map(([, p]) => p);
  const staked = (a: Vector3, b: Vector3): boolean => stakes.some((s) => {
    const dx = b.x - a.x, dz = b.z - a.z, u = Math.max(0, Math.min(1, ((s.x - a.x) * dx + (s.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    return a.y + (b.y - a.y) * u < s.y + 0.4 && Math.hypot(a.x + dx * u - s.x, a.z + dz * u - s.z) < 0.8 * (1 - u) + 0.35;
  });
  const stage: Stage = {
    clear: (a, b) => {
      const d = a.distanceTo(b);
      if (d < 0.05) return true;
      if (staked(a, b)) return false;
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

/** the drowned court's floor */
const w0 = (g: Game): number => g.world.terrain.lowerAt(165, 165);
/** The scenes that the game's own events start: a boss showing itself, and the wall of the Throne. */
export function bindScenes(g: Game): void {
  const d = g.director, feet = (v: Vector3) => (_t: number, o: Vector3) => o.copy(v);
  g.bus.on('boss:intro', (b) => {
    const e = g.combat.get(b.id);
    if (!e) return;
    const p = g.player.pos, yaw = Math.atan2(e.pos.x - p.x, e.pos.z - p.z);
    const on = d.play(storyEntrance(b.defId, b.name, b.title, e.height, e.radius) ?? bossEntrance(b.defId, b.name, b.title, e.height, e.radius, b.secs), {
      origin: { x: e.pos.x, y: e.pos.y, z: e.pos.z, yaw }, points: { boss: feet(e.pos), hero: feet(p), ...(b.defId === 'pearlWarden' ? courtPoints(w0(g)) : {}) },
      // (held where it stands, it still turns to look at him)
      frame: (t, dt) => { if (t < turnsAt(b.defId)) return; const by = Math.atan2(p.x - e.pos.x, p.z - e.pos.z) - e.yaw; e.yaw += Math.atan2(Math.sin(by), Math.cos(by)) * (1 - Math.exp(-dt * 3.5)); },
      done: () => g.cam.snapBehind(Math.atan2(e.pos.x - p.x, e.pos.z - p.z)),
    });
    // seen before (a second try): the fight's own framing swings to it, and the thumbs stay the player's
    if (!on) g.cam.beat(e.pos, e.height, b.secs);
  });
  g.bus.on('boss:end', () => { if (d.scene?.startsWith('boss_')) d.stop(); });
  g.bus.on('boss:start', (b) => {
    if (b.defId !== 'oldHunger') return;
    // (the crown's own scene comes first, and ends in this one)
    if (g.quests.flag('scene_the_crown') || !g.quests.flag('crown_set')) hungerComes(g);
  });
}

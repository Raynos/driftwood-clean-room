// Old Hunger comes through the wall of the Throne: on its own when the fight begins, or as the end of the crown's scene.
import { Vector3 } from 'three';
import type { Game } from '../game';
import { HUNGER_COMES } from './scenes';

/** where the wall opens, and a spot on the ring's floor that sees it past the chair */
const WALL_Z = -50, ASIDE = { x: 13, z: 9 };

export function hungerComes(g: Game): void {
  // from the dais the chair stands before him, and the beast's first look was two horns over its back: he has run clear
  // of it, under the cut, and looks past it at the wall
  const at = g.player.pos, dais = Math.hypot(at.x, at.z) < 9; let yaw = Math.PI;
  if (dais) { yaw = Math.atan2(-ASIDE.x, WALL_Z - ASIDE.z); g.player.teleport(ASIDE.x, g.world.groundAt(ASIDE.x, ASIDE.z, at.y + 3) + 0.05, ASIDE.z, yaw); }
  const p = g.player.pos.clone(), lens = dais ? new Vector3(p.x + 0.6, p.y + 1.4, p.z + 8.5) : new Vector3(p.x * 0.6 + 4, p.y + 2.2, p.z * 0.6 + 26); // (over his shoulder: a brazier stands further back)
  g.director.play(HUNGER_COMES, {
    origin: { x: 0, y: p.y, z: 0, yaw: Math.PI },
    points: { lens: (_t, o) => o.copy(lens), wall: (t, o) => o.set(0, dais ? -202 + t * 3 : -198 + t * 5, WALL_Z) },
    frame: (_t, dt) => g.cam.shake(dt * 0.9),
    done: () => { g.cam.snapBehind(yaw); g.cam.pitch = -0.08; }, // (a little up: his brow was under his own health bar)
  });
}

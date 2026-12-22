// Old Hunger comes through the wall of the Throne: on its own when the fight begins, or as the end of the crown's scene.
import { Vector3 } from 'three';
import type { Game } from '../game';
import { HUNGER_COMES } from './scenes';

export function hungerComes(g: Game): void {
  const p = g.player.pos.clone(), lens = new Vector3(p.x * 0.6 + 4, p.y + 2.2, p.z * 0.6 + 26);
  g.director.play(HUNGER_COMES, {
    origin: { x: 0, y: p.y, z: 0, yaw: Math.PI },
    points: { lens: (_t, o) => o.copy(lens), wall: (t, o) => o.set(0, -198 + t * 5, -50) },
    frame: (_t, dt) => g.cam.shake(dt * 0.9),
    done: () => g.cam.snapBehind(Math.PI),
  });
}

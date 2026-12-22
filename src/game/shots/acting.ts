// What people do in the scenes (the words, the lens and the cuts are in story.ts and supper.ts): the third lantern, the
// crown and the floor of the sea. Each is a plain hand on the bodies at a time in the scene, and off() gives them back.
import { Vector3 } from 'three';
import type { Game } from '../game';
import type { ExprName } from '../../render/chars/faceRig';

/** Kit's own hand on himself: a clip, the face with it, and what he looks at (undefined: whatever the game says) */
export function kit(g: Game, clip: string | null, face: ExprName | null = null, eyes?: Vector3 | null): void { g.hero.act?.(clip, face); g.hero.lookAt?.(eyes); }
/** he is moved from `a` to `b` over [t0, t1], facing where he goes, his legs going as fast as the ground: true while he does */
function goes(g: Game, t: number, t0: number, t1: number, a: Vector3, b: Vector3): boolean {
  if (t < t0 || t >= t1 + 0.05) return false;
  const u = Math.min(1, (t - t0) / (t1 - t0)), x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u;
  g.player.teleport(x, g.world.groundAt(x, z, Math.max(a.y, b.y) + 1.2) + 0.02, z, Math.atan2(b.x - a.x, b.z - a.z));
  const on = u < 1; g.scenePose = on ? 'run' : null; g.scenePace = on ? Math.hypot(b.x - a.x, b.z - a.z) / (t1 - t0) : 0;
  return on;
}
export interface Acts { at(t: number): void; off(): void }
const DOWN = -209;

/** The third lantern: he asks the air what now, and then he sees her, and runs, and there is a wall. */
export function somebodyActs(g: Game, wall: Vector3): Acts {
  const her = new Vector3(0, -209.4, -2.6), back = wall.clone().multiplyScalar((Math.hypot(wall.x, wall.z) + 4.6) / Math.hypot(wall.x, wall.z)); back.y = wall.y;
  let turned = false;
  return {
    at(t) {
      if (!turned) { turned = true; g.player.yaw = Math.atan2(g.player.pos.x, g.player.pos.z); }
      if (t < 1.5) kit(g, null, 'neutral', null);
      else if (t < 4.5) kit(g, t < 2.9 ? 'shrug' : null, 'neutral', null);
      else if (t < 11.1) kit(g, null, 'surprise', her);
      else if (goes(g, t, 11.1, 12.1, back, wall)) kit(g, null, 'worry', her);
      else kit(g, 'wall', 'worry', her);
    },
    off() { g.scenePose = null; g.scenePace = 0; kit(g, null); },
  };
}

/** The crown: a year of it out of both arms, then up to her, and it is off, and he is beside her. */
export function crownActs(g: Game): Acts {
  const T = g.throne, M = T.marin, from = new Vector3(0.5, DOWN, 1.6), feet = new Vector3(0, DOWN, -1.32), side = new Vector3(0.72, DOWN, -1.75);
  const eyes = new Vector3(), his = new Vector3(), hold = new Vector3();
  let sat = false, by = false;
  const face = (dx: number, dz: number) => Math.atan2(dx, dz);
  return {
    at(t) {
      const head = M.folk?.char.bone.head; if (head) head.getWorldPosition(eyes); else eyes.set(0, -209.3, -2.6);
      his.copy(g.player.pos); his.y += 1.5; M.gaze = his;
      if (t < 2.1) { M.mood = 'sad'; kit(g, null, 'surprise', eyes); return; }
      if (t < 5.9) { M.mood = t < 4 ? 'surprise' : 'worry'; kit(g, 'plead', t < 3.9 ? 'laugh' : 'worry', t < 3.9 ? null : eyes); return; }
      if (t < 12) {
        M.mood = 'worry';
        if (goes(g, t, 5.95, 7.6, from, feet)) kit(g, null, 'worry', eyes);
        else if (t < 9.3) kit(g, 'by_her', 'worry', eyes);
        else {
          kit(g, 'take_crown', 'stern', eyes);
          // hers, and then his
          const k = Math.min(1, Math.max(0, (t - 11) / 0.5)), s = g.hero.body.rig.bones;
          if (k > 0 && M.folk) { s.handL.getWorldPosition(hold); s.handR.getWorldPosition(his); hold.add(his).multiplyScalar(0.5); T.carried = hold; T.carriedK = k; his.copy(g.player.pos); his.y += 1.5; }
        }
        return;
      }
      T.carried = null;
      if (!by) { by = true; g.player.teleport(side.x, g.world.groundAt(side.x, side.z, DOWN) + 0.02, side.z, face(-side.x, -2.55 - side.z)); }
      if (t < 17.6) {
        if (t > 12.7 && !sat) { sat = true; M.act('sit', 0.9); }
        M.mood = t < 13.2 ? 'surprise' : t < 15.6 ? 'smile' : 'laugh'; kit(g, 'by_her', t < 14.2 ? 'worry' : 'smile', eyes); return;
      }
      M.mood = 'worry'; kit(g, 'floor_moves', 'surprise', null);
    },
    off() { T.carried = null; M.rest(0.6); g.scenePose = null; g.scenePace = 0; kit(g, null); },
  };
}

/** The floor of the sea: no breath, then breath, then up. */
export function skyActs(g: Game): Acts {
  return {
    at(t) { kit(g, 'gasp', t < 1.1 ? 'shout' : t < 1.9 ? 'hurt' : t < 3.4 ? 'worry' : 'surprise', null); },
    off() { kit(g, null); },
  };
}

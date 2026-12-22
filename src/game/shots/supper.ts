// The ending (docs/v3/story/STORY.md, scene 12): evening at the camp, and one plate kept warm. The folk are the
// game's own, walked to the fire for as long as it lasts; nothing about them is changed after it.
import * as THREE from 'three';
import { Builder, T } from '../../render/geo';
import { toonMaterial } from '../../render/toon';
import { PT } from '../../render/vfx';
import { DAY_FRACTION } from '../../world/env';
import type { Game } from '../game';
import type { SceneDef } from './data';
import { spoken } from './spoken';

/** the camp's fire (render/sites.ts), and the light on the rock across the water */
const FIRE = { x: -70, z: 105 }, ROCK = { x: -125, z: -140 };

/** Origin: the fire, looking at the lighthouse. */
export const SUPPER: SceneDef = {
  id: 'supper', length: 29, out: 0,
  shots: [
    { t: 0, name: 'evening', frame: ['marin+0.4', 'marin+1.9', 'kit+0.4', 'kit+1.6'], room: 0.5, az: 58, el: 9, fov: 42, push: 0.82, tall: { fov: 54 } },
    { t: 4.4, name: 'sit', frame: ['marin+0.3', 'marin+1.9'], room: 0.5, az: 36, el: 4, fov: 38, push: 0.9 },
    { t: 10.2, name: 'coconut', frame: ['bowl', 'bowl+0.3'], room: 0.25, az: 40, el: 24, fov: 34, push: 0.86 },
    { t: 12.6, name: 'perfect', frame: ['marin+0.7', 'marin+1.6'], room: 0.3, az: 24, el: 1, fov: 32, push: 0.86 },
    { t: 17.6, name: 'pip', frame: ['pip', 'pip+1.2', 'fitch+1.6'], room: 0.4, az: 215, el: 6, fov: 40, push: 0.94, tall: { fov: 52 } },
    { t: 22.4, name: 'light', frame: ['far'], from: 'over', to: 'high', az: 0, el: 0, fov: 46, tall: { fov: 62 } },
  ],
  subs: spoken('ending.scene', [1.4, 4.8, 10.8, 13.4, 18, 23.6], 27.6),
  events: [{ t: 5.4, do: 'sit' }, { t: 12.5, do: 'eat' }],
};

type Pose = 'idle' | 'sit' | 'talk' | 'work';
interface Seat { x: number; z: number; pose: Pose; up?: number }
/** who is there, and where round the fire; the logs are at (-72.3, 106.2), (-68.2, 107.2) and (-69.2, 102.6) */
const SEATS: Record<string, Seat> = {
  marin: { x: -72.55, z: 106.4, pose: 'idle' },
  nana: { x: -71.2, z: 103.4, pose: 'work' },
  pip: { x: -68.5, z: 107.0, pose: 'sit', up: 0.16 },
  fitch: { x: -69.2, z: 102.75, pose: 'sit', up: 0.12 },
  juno: { x: -67.3, z: 105.6, pose: 'idle' },
  lumen: { x: -67.2, z: 103.4, pose: 'idle' },
  mote: { x: -66.3, z: 104.4, pose: 'idle' },
};
const KIT: Seat = { x: -71.85, z: 105.95, pose: 'sit', up: 0.14 };

/** half a coconut, white inside, on a flat stone */
function supperBowl(): THREE.Mesh {
  const b = new Builder(12);
  b.cyl(0.26, 0.3, 0.12, 8, 0x8f8794, T(0, 0, 0), { jitter: 0.03 });
  b.lathe([[0.001, 0.12], [0.08, 0.13], [0.15, 0.2], [0.17, 0.29], [0.145, 0.29], [0.12, 0.22], [0.001, 0.19]], 9, (p) => (p.y > 0.28 || Math.hypot(p.x, p.z) < 0.13 ? 0xfff6e4 : 0x6b4226), T(0, 0, 0));
  const m = new THREE.Mesh(b.build(), toonMaterial({ rim: 0.5, side: THREE.DoubleSide }));
  m.castShadow = true;
  return m;
}

/** Sit everybody down to supper. `then`: the scene is over, however it ended. */
export function supper(g: Game, then: () => void): boolean {
  const ground = (x: number, z: number) => g.world.groundAt(x, z, 12), yaw = Math.atan2(ROCK.x - FIRE.x, ROCK.z - FIRE.z);
  const face = (s: Seat) => Math.atan2(FIRE.x - s.x, FIRE.z - s.z);
  const cast = Object.entries(SEATS).flatMap(([id, s]) => {
    const n = g.quests.npcs.find((q) => q.id === id) as ((typeof g.quests.npcs)[number] & { anim?: string; speed?: number }) | undefined;
    return n ? [{ id, n, seat: s, was: { pos: n.pos.clone(), yaw: n.yaw, anim: n.anim, speed: n.speed } }] : [];
  });
  const bowl = supperBowl(), bowlAt = new THREE.Vector3(-72.0, 0, 105.1);
  bowlAt.y = ground(bowlAt.x, bowlAt.z);
  bowl.position.copy(bowlAt); g.gfx.scene.add(bowl);
  g.world.env.dayPhase = DAY_FRACTION + 0.035;
  g.player.teleport(KIT.x, ground(KIT.x, KIT.z) + 0.05, KIT.z, face(KIT));
  let sat = false, steam = 0;
  const point = (id: string) => (_t: number, o: THREE.Vector3) => { const s = SEATS[id]; return o.set(s.x, ground(s.x, s.z), s.z); };
  const lens = (back: number, side: number, up: number) => (_t: number, o: THREE.Vector3) => {
    const f = Math.sin(yaw), c = Math.cos(yaw);
    return o.set(FIRE.x - f * back - c * side, 2.4 + up, FIRE.z - c * back + f * side);
  };
  const ok = g.director.play(SUPPER, {
    origin: { x: FIRE.x, y: ground(FIRE.x, FIRE.z), z: FIRE.z, yaw },
    points: {
      marin: point('marin'), pip: point('pip'), fitch: point('fitch'),
      kit: (_t, o) => o.set(KIT.x, ground(KIT.x, KIT.z), KIT.z), bowl: (_t, o) => o.copy(bowlAt),
      over: lens(11, 2, 5.5), high: lens(17, 3, 17), far: (_t, o) => o.set(FIRE.x * 0.45 + ROCK.x * 0.55, 13, FIRE.z * 0.45 + ROCK.z * 0.55),
    },
    frame: (_t, dt) => {
      g.heroMoveOverride = 'sit';
      for (const { id, n, seat } of cast) {
        const down = id === 'marin' && sat;
        n.pos.set(seat.x, ground(seat.x, seat.z) + (down ? 0.14 : seat.up ?? 0), seat.z);
        // (a speed too small to see: the folk look where they are put, not at the hero)
        n.yaw = face(seat); n.visible = true; n.anim = down ? 'sit' : seat.pose; n.speed = 0.001;
      }
      if (bowl.visible && (steam += dt * 5) > 1) { steam -= 1; g.vfx.p(PT.puff, bowlAt.x, bowlAt.y + 0.34, bowlAt.z, (Math.random() - 0.5) * 0.1, 0.35, (Math.random() - 0.5) * 0.1, 1.1, 0xfff2e0, 0.07, 0.16, 0, 0.4, false); }
    },
    do: (e) => { if (e === 'sit') sat = true; else bowl.visible = false; },
    done: () => {
      g.heroMoveOverride = null;
      for (const { n, was } of cast) { n.pos.copy(was.pos); n.yaw = was.yaw; n.anim = was.anim; n.speed = was.speed; }
      g.gfx.scene.remove(bowl); bowl.geometry.dispose();
      then();
    },
  });
  if (!ok) { g.gfx.scene.remove(bowl); bowl.geometry.dispose(); }
  return ok;
}

/** the lens that holds the camp and the light behind the end card, `t` seconds on */
export function holdLens(t: number, pos: THREE.Vector3, look: THREE.Vector3): void {
  const yaw = Math.atan2(ROCK.x - FIRE.x, ROCK.z - FIRE.z), f = Math.sin(yaw), c = Math.cos(yaw), b = 17 + Math.min(10, t * 0.12), s = 3 + Math.sin(t * 0.05) * 3;
  pos.set(FIRE.x - f * b - c * s, 2.4 + 17 + Math.min(6, t * 0.08), FIRE.z - c * b + f * s);
  look.set(FIRE.x * 0.45 + ROCK.x * 0.55, 13, FIRE.z * 0.45 + ROCK.z * 0.55);
}

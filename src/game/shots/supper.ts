// The ending (docs/v3/story/STORY.md, scene 12): evening at the camp, and one plate kept warm. The folk are the
// game's own, walked to the fire for as long as it lasts; nothing about them is changed after it.
import * as THREE from 'three';
import { Builder, T } from '../../render/geo';
import { toonMaterial } from '../../render/toon';
import { PT } from '../../render/vfx';
import { DAY_FRACTION } from '../../world/env';
import type { Game } from '../game';
import type { SceneDef } from './data';
import { kit } from './acting';
import { spoken } from './spoken';

/** the camp's fire (render/sites.ts), and the light on the rock across the water */
const FIRE = { x: -70, z: 105 }, ROCK = { x: -125, z: -140 };

/** Origin: the fire, looking at the lighthouse. */
export const SUPPER: SceneDef = {
  id: 'supper', length: 29, out: 0,
  shots: [
    { t: 0, name: 'evening', frame: ['marin+0.3', 'marin+1.9', 'kit+0.3', 'nana+1.8'], room: 0.5, az: 236, el: 8, fov: 42, push: 0.82, tall: { frame: ['marin+0.3', 'marin+1.9', 'kit+0.3'], fov: 54 } },
    { t: 4.4, name: 'sit', frame: ['marin+0.3', 'marin+1.9', 'kit+1.2'], room: 0.3, az: 205, el: 3, fov: 38, push: 0.9 },
    { t: 10.2, name: 'coconut', frame: ['bowl', 'bowl+0.3'], room: 0.35, az: 226, el: 26, fov: 34, push: 0.86 },
    { t: 12.6, name: 'perfect', frame: ['marin+0.8', 'marin+1.6'], room: 0.25, az: 188, el: 1, fov: 32, push: 0.86 },
    { t: 17.6, name: 'pip', frame: ['pip+0.5', 'pip+1.1'], room: 0.28, az: 250, el: 3, fov: 38, push: 0.92, tall: { fov: 48 } },
    { t: 22.4, name: 'light', frame: ['far'], from: 'over', to: 'high', az: 0, el: 0, fov: 46, tall: { fov: 62 } },
  ],
  subs: spoken('ending.scene', [1.4, 4.8, 10.8, 13.4, 18, 23.6], 27.6),
  events: [{ t: 5.4, do: 'sit' }, { t: 12.5, do: 'eat' }],
};

type Pose = 'idle' | 'sit' | 'talk' | 'work';
interface Seat { x: number; z: number; pose: Pose; up?: number; yaw?: number }
/** the log the two of them share: its middle, which way it lies, and the way they look (over the water, at the light) */
const LOG = { x: -72.3, z: 106.2, ax: 0.825, az: -0.565, yaw: Math.atan2(-0.565, -0.825) };
/** a place on it, `a` along it, `f` in front of it */
const onLog = (a: number, f: number) => ({ x: LOG.x + LOG.ax * a - 0.565 * f, z: LOG.z + LOG.az * a - 0.825 * f, yaw: LOG.yaw });
/** who is there, and where round the fire; the other logs, (-68.2, 107.2) and (-69.2, 102.6), point at it: they sit on the ends */
const SEATS: Record<string, Seat> = {
  marin: { ...onLog(-0.42, 0.62), pose: 'idle' },
  nana: { x: -69.2, z: 105.3, pose: 'work' },
  // (turned a little to the two on the log: it is Marin he is asking)
  pip: { x: -68.63, z: 106.68, pose: 'sit', yaw: -1.9 },
  fitch: { x: -69.4, z: 103.2, pose: 'sit' },
  juno: { x: -67.3, z: 105.6, pose: 'idle' },
  lumen: { x: -67.2, z: 103.4, pose: 'idle' },
  mote: { x: -66.3, z: 104.4, pose: 'idle' },
};
const KIT: Seat = { ...onLog(0.42, 0.1), pose: 'sit' }, MARIN_DOWN = onLog(-0.42, 0.1);

/** the two of them before they sit: how far apart, and the way she looks (side on to the lens) */
const HUG = { until: 4.4, apart: 0.3, yaw: -0.7 };

/** half a coconut, white inside */
function supperBowl(): THREE.Mesh {
  const b = new Builder(12);
  b.lathe([[0.001, -0.02], [0.09, 0], [0.16, 0.07], [0.185, 0.16], [0.158, 0.16], [0.13, 0.115], [0.001, 0.11]], 18, (p) => (p.y > 0.155 || (p.y > 0.09 && Math.hypot(p.x, p.z) < 0.15) ? 0xfff6e4 : 0x6b4226), T(0, 0, 0));
  const m = new THREE.Mesh(b.build(), toonMaterial({ rim: 0.5, side: THREE.DoubleSide }));
  m.castShadow = true;
  return m;
}

/** Sit everybody down to supper. `then`: the scene is over, however it ended. */
export function supper(g: Game, then: () => void): boolean {
  // (the sand, not the tops of the logs)
  const FLOOR = g.world.groundAt(-71.4, 105.6, 12), ground = (_x: number, _z: number) => FLOOR, yaw = Math.atan2(ROCK.x - FIRE.x, ROCK.z - FIRE.z);
  const face = (s: Seat) => s.yaw ?? Math.atan2(FIRE.x - s.x, FIRE.z - s.z);
  const cast = Object.entries(SEATS).flatMap(([id, s]) => {
    const n = g.quests.npcs.find((q) => q.id === id) as ((typeof g.quests.npcs)[number] & { anim?: string; speed?: number }) | undefined;
    return n ? [{ id, n, seat: s, was: { pos: n.pos.clone(), yaw: n.yaw, anim: n.anim, speed: n.speed } }] : [];
  });
  const bowl = supperBowl(), bowlAt = new THREE.Vector3(MARIN_DOWN.x - 0.565 * 0.75 - 0.825 * 0.3, 0, MARIN_DOWN.z - 0.825 * 0.75 + 0.565 * 0.3);
  bowlAt.y = ground(bowlAt.x, bowlAt.z);
  bowl.position.copy(bowlAt); g.gfx.scene.add(bowl);
  g.world.env.dayPhase = DAY_FRACTION + 0.035;
  g.player.teleport(-71.4, FLOOR + 0.05, 105.6, face(KIT));
  let sat = 0, sit = false, steam = 0, ate = false, hugged = false;
  const eyes = new THREE.Vector3(), his = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), her = () => g.actors.folk('marin');
  g.actors.eyes = (id) => (id === 'marin' ? (ate && g.director.time < 14.6 ? bowl.position : his) : id === 'pip' && g.director.time > 17 ? eyes : g.actors.speaking && g.actors.speaking.id !== 'kit' && g.actors.speaking.id !== '' ? undefined : eyes);
  const point = (id: string) => (_t: number, o: THREE.Vector3) => { const s = id === 'marin' && sit ? MARIN_DOWN : SEATS[id]; return o.set(s.x, FLOOR, s.z); };
  const lens = (back: number, side: number, up: number) => (_t: number, o: THREE.Vector3) => {
    const f = Math.sin(yaw), c = Math.cos(yaw);
    return o.set(FIRE.x - f * back - c * side, 2.4 + up, FIRE.z - c * back + f * side);
  };
  const ok = g.director.play(SUPPER, {
    origin: { x: FIRE.x, y: ground(FIRE.x, FIRE.z), z: FIRE.z, yaw },
    points: {
      marin: point('marin'), nana: point('nana'), pip: point('pip'), fitch: point('fitch'),
      kit: (_t, o) => o.set(KIT.x, ground(KIT.x, KIT.z), KIT.z), bowl: (_t, o) => o.copy(bowlAt),
      over: lens(13, 2, 9.5), high: lens(17, 3, 17), far: (_t, o) => o.set(FIRE.x * 0.45 + ROCK.x * 0.55, 13, FIRE.z * 0.45 + ROCK.z * 0.55),
    },
    frame: (t, dt) => {
      const hug = t < HUG.until && !!her() && !!g.hero.act, hr = g.hero.root, m = SEATS.marin;
      g.scenePose = hug ? 'idle' : 'sit';
      if (hug) { hr.position.set(m.x + Math.sin(HUG.yaw) * HUG.apart, FLOOR, m.z + Math.cos(HUG.yaw) * HUG.apart); hr.rotation.set(0, HUG.yaw + Math.PI, 0); }
      else { hr.position.set(KIT.x, FLOOR, KIT.z); hr.rotation.set(0, face(KIT), 0); }
      bowl.visible = !hug; // (put down while the lens is elsewhere: it stood on his boot)
      const F = her();
      if (F) { F.char.bone.head.getWorldPosition(eyes); F.asked = hug ? 'content' : t > 12.6 && t < 14.4 ? 'content' : t > 14.4 ? 'laugh' : 'smile'; if (hug && !hugged) { hugged = true; F.play('hug', 0); } else if (!hug && hugged) { hugged = false; F.release(); } }
      g.hero.body.headBone.getWorldPosition(his);
      kit(g, hug ? 'hug' : null, hug ? 'content' : t < 10 ? 'grin' : 'smile', hug ? null : t < 17.6 || t > 22.4 ? eyes : null);
      if (ate && F) { F.char.sock.handL.getWorldPosition(a); F.char.sock.handR.getWorldPosition(b); bowl.position.copy(a).add(b).multiplyScalar(0.5); bowl.position.y += 0.02; }
      if (sit) sat = Math.min(1, sat + dt * 2.2);
      for (const { id, n, seat } of cast) {
        const down = id === 'marin' && sit, k = down ? sat * sat * (3 - 2 * sat) : 0;
        n.pos.set(seat.x + (MARIN_DOWN.x - seat.x) * k, FLOOR + (seat.up ?? 0), seat.z + (MARIN_DOWN.z - seat.z) * k);
        // (a speed too small to see: the folk look where they are put, not at the hero)
        n.yaw = hug && id === 'marin' ? HUG.yaw : face(seat); n.visible = true; n.anim = down ? 'sit' : seat.pose; n.speed = 0.001;
      }
      if ((steam += dt * 9) > 1) { steam -= 1; const a = Math.random() * 6.28, r = Math.random() * 0.09; g.vfx.p(PT.puff, bowl.position.x + Math.sin(a) * r, bowl.position.y + 0.16, bowl.position.z + Math.cos(a) * r, 0.05 + Math.random() * 0.06, 0.22 + Math.random() * 0.2, Math.random() * 0.06, 0.8, 0xfff2e0, 0.026, 0.006, 0, 0.4, false); }
    },
    do: (e) => { if (e === 'sit') sit = true; else ate = true; },
    done: () => {
      g.scenePose = null; g.actors.eyes = null; kit(g, null); const F = her(); if (F) { F.asked = null; F.release(); }
      for (const { n, was } of cast) { n.pos.copy(was.pos); n.yaw = was.yaw; n.anim = was.anim; n.speed = was.speed; }
      g.gfx.scene.remove(bowl); bowl.geometry.dispose();
      then();
    },
  });
  if (!ok) { g.actors.eyes = null; g.gfx.scene.remove(bowl); bowl.geometry.dispose(); }
  return ok;
}

/** the lens that holds the camp and the light behind the end card, `t` seconds on */
export function holdLens(t: number, pos: THREE.Vector3, look: THREE.Vector3): void {
  const yaw = Math.atan2(ROCK.x - FIRE.x, ROCK.z - FIRE.z), f = Math.sin(yaw), c = Math.cos(yaw), b = 17 + Math.min(10, t * 0.12), s = 3 + Math.sin(t * 0.05) * 3;
  pos.set(FIRE.x - f * b - c * s, 2.4 + 17 + Math.min(6, t * 0.08), FIRE.z - c * b + f * s);
  look.set(FIRE.x * 0.45 + ROCK.x * 0.55, 13, FIRE.z * 0.45 + ROCK.z * 0.55);
}

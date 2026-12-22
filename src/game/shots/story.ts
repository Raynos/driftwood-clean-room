// The story's cutscenes (docs/v3/story/STORY.md, "Scene"): action, reveals and showing the world, never talk.
// Each is data on the director (data.ts). The words are the script's own, so a change there changes the scene.
import { Vector3 } from 'three';
import type { BlockId } from '../../story';
import { DAY_FRACTION } from '../../world/env';
import type { Game } from '../game';
import { crownActs, kit, skyActs, somebodyActs } from './acting';
import { RING_R } from '../../render/deep/throneState';
import { courtSeat } from '../../render/deep/court';
import type { SceneDef, ShotDef } from './data';
import { firstSight } from './firstSight';
import { hungerComes } from './hunger';
import type { PlayOpts } from './director';
import { sailIn } from './scenes';
import { spoken } from './spoken';
import { SUPPER } from './supper';

/** Low tide: the sea has walked away, and there she lies. */
export const SEA_LEAVES: SceneDef = {
  id: 'sea_leaves', length: 7.6, out: 0.8,
  shots: [
    // his face, and then what he sees: the whole of her, from the one side no rock stands on
    { t: 0, name: 'left', frame: ['hero+0.7', 'hero+1.8'], room: 0.45, az: 158, el: 3, fov: 40, push: 0.92, ease: 0.8, tall: { fov: 50 } },
    { t: 2.6, name: 'marigold', frame: ['wreck+6'], from: 'strand+4.2', to: 'strand2+4.6', az: 0, el: 0, fov: 50, tall: { fov: 78 } },
  ],
  subs: spoken('mq04.scene', [0.5, 5], 7.4),
};

/** She floats: off the dock, past the people on it, and away. Origin: the boat, looking where she looks. */
export const LAUNCH: SceneDef = {
  id: 'launch', length: 10.8, out: 0.9,
  shots: [
    // close on the boy at the tiller, inside the posts of the channel, with the people on the dock behind him
    { t: 0, name: 'off', frame: ['boat+0.6', 'boat+3.6'], room: 1.5, az: 198, el: 9, fov: 42, push: 1.15, orbit: 8, ease: 0.4, tall: { fov: 54 } },
    { t: 6.8, name: 'away', frame: ['boat+1', 'boat+9'], room: 2.4, az: -32, el: 5, fov: 50, push: 1.25, orbit: 20, tall: { fov: 66 } },
  ],
  subs: spoken('mq02.scene', [0.3, 5, 7], 10.6),
};

/** The Gull bears down: her whole side, then a very small boat in front of it. Origin: the Gull, along her keel. */
export const BROADSIDE: SceneDef = {
  id: 'broadside', length: 13.4, out: 0.5, yields: true,
  shots: [
    { t: 0, name: 'side', frame: ['gull+2', 'gull+20'], room: 5, az: 208, el: -3, fov: 50, push: 0.82, orbit: 12, tall: { fov: 70 } },
    { t: 8.5, name: 'bathtub', frame: ['boat+3.2'], from: 'before+2.2', to: 'before2+1.7', az: 0, el: 0, fov: 44, tall: { fov: 58 } },
  ],
  subs: spoken('mq09.scene', [0.3, 8.6], 13.2),
};

/** when the great lamp catches */
const LIT = 2.9;
/** The lamp is lit. It does not come round: it stands, and then it points down into the sea. Origin: the lamp, looking the way it will point. */
export const THE_BEAM: SceneDef = {
  id: 'the_beam', length: 13, out: 0.8,
  shots: [
    // up on the gallery, from out over the drop: he has his back to us, and the great lamp dark before him
    { t: 0, name: 'lit', frame: ['hero+0.4', 'hero+1.9'], room: 0.75, az: -112, el: 4, fov: 40, push: 0.88, orbit: -14, tall: { fov: 50 } },
    { t: 4, name: 'round', frame: ['lamp'], from: [-46, 10, -34], to: [-40, 15, -40], az: 0, el: 0, fov: 56, tall: { fov: 76 } },
    { t: 8.6, name: 'down', frame: ['lamp', 'pool'], from: [168, -26, 60], to: [156, -30, 88], az: 0, el: 0, fov: 54, tall: { from: [84, -14, -30], to: [78, -18, 0], frame: ['pool'], fov: 62 } },
  ],
  subs: spoken('mq05.scene', [0.3, 4.6, 9.4], 12.8),
  // a lamp says nothing at noon; and what it wakes comes in the dark
  events: [{ t: 0, do: 'dusk' }, { t: LIT, do: 'lit' }, { t: 8.6, do: 'down' }],
};

/** where the nets hold her: over the saddle of the reef, with the drop on one side */
export const SKIMMER_HELD = new Vector3(68.5, -8.5, 46.5);
/** where the ride goes on from when the scene of her freedom is over: 40 m short of the way down (FIRST_SIGHT[0]) */
export const SKIMMER_AFTER = { x: 66, y: -5, z: -44, yaw: 0 };
/** The last line goes. She runs along the reef, then straight up through the roof of the sea. Origin: her net, facing open water. */
export const FREED: SceneDef = {
  id: 'freed', length: 8, out: 0.9,
  shots: [
    { t: 0, name: 'snap', frame: ['ray'], room: 3.4, az: 142, el: -8, fov: 52, push: 1.2, ease: 0.2, tall: { fov: 70 } },
    { t: 1.5, name: 'run', frame: ['ray'], room: 3.6, az: 18, el: 10, fov: 62, push: 0.8, orbit: -30, tall: { fov: 80 } },
    // low over the water and running beside her, with nothing behind her but the sea's edge: she comes up through it, twice
    { t: 3.2, name: 'breach', frame: ['leap'], from: 'perch', to: 'perch+0.4', az: 0, el: 0, fov: 46, tall: { fov: 66 } },
  ],
  subs: spoken('mq06.scene', [2.6], 5.4, 2),
};

/** The floor of the sea: a boy on his back, and then what he is looking at. */
export const ANOTHER_SKY: SceneDef = {
  id: 'another_sky', length: 11.6, out: 1,
  shots: [
    { t: 0, name: 'breath', frame: ['hero', 'hero+1.8'], room: 0.5, az: 150, el: -4, fov: 44, push: 0.86, ease: 0.3 },
    { t: 4.9, name: 'sky', frame: [[0, 22, 90]], from: [2.4, 2.4, -6], to: [5, 15, -17], az: 0, el: 0, fov: 62, tall: { fov: 82 } },
  ],
  subs: spoken('mq07.scene', [0.3, 5.4], 11.4),
};

/** The third lantern: the water round the Throne takes the light, and there is somebody in it. Origin: the Throne, facing south as she does. */
export const SOMEBODY: SceneDef = {
  id: 'somebody', length: 14.2, out: 0.9,
  shots: [
    { t: 0, name: 'lantern', frame: ['hero', 'hero+1.8'], room: 0.5, az: 200, el: -3, fov: 42, push: 0.9, ease: 0.4 },
    { t: 4.5, name: 'ring', frame: [[0, 1, 0], [0, 17, 0]], room: 9, az: 200, el: 2, fov: 46, push: 0.7, tall: { fov: 60 } },
    { t: 8.4, name: 'her', frame: ['marin', 'marin+1.9'], room: 0.5, az: 186, el: 0, fov: 34, push: 0.82 },
    { t: 11.2, name: 'run', frame: ['hero', 'hero+1.8', 'marin+3'], room: 0.6, az: 172, el: 7, fov: 50, push: 0.92, tall: { frame: ['hero', 'hero+1.9'], fov: 52 } },
  ],
  subs: spoken('mq08.scene', [0.2, 7, 11.3], 14),
  events: [{ t: 4.6, do: 'lit' }],
};

/** He takes the crown off her, and the weight moves. Origin: the Throne, facing south. The longest, and the reason for the rest. */
export const THE_CROWN: SceneDef = {
  id: 'the_crown', length: 21.6, out: 0,
  shots: [
    { t: 0, name: 'late', frame: ['marin+0.5', 'marin+1.8'], room: 0.35, az: 150, el: -2, fov: 34, push: 0.92, ease: 0.6 },
    { t: 2.1, name: 'supper', frame: ['hero', 'hero+1.8'], room: 0.4, az: 24, el: 4, fov: 38, push: 0.92 },
    { t: 5.9, name: 'both', frame: ['marin+0.4', 'marin+2.1', 'hero+0.6', 'hero+1.8'], from: [3.3, 2.6, 0.7], to: [3, 2.5, 0.4], az: 0, el: 0, fov: 42, tall: { from: [2.5, 2.6, 1.7], to: [2.4, 2.5, 1.4], frame: ['marin+0.4', 'marin+1.9'], fov: 60 } },
    { t: 12, name: 'weight', frame: ['marin+0.4', 'marin+1.6', 'hero+0.9', 'hero+1.7'], room: 0.3, az: 160, el: 3, fov: 36, push: 1.12 },
    { t: 17.6, name: 'floor', frame: ['hero', 'hero+1.8', 'marin+2'], room: 0.9, az: 146, el: 24, fov: 50, push: 1.5, tall: { fov: 66 } },
  ],
  subs: spoken('mq13.scene', [0.6, 2.2, 6, 9.6, 12.2, 18], 21.4),
  events: [{ t: 0, do: 'face' }, { t: 11.9, do: 'lift' }, { t: 17.6, do: 'stir' }],
};

/** What a boss of the story says as it shows itself, and when. The rest keep the plain entrance (scenes.ts). */
/** `tall`: her drawn height as a share of the sim's; `turn`: when it turns to the hero (s; left out: it has) */
const ENTRANCE: Record<string, { words: BlockId; from: number; at: readonly number[]; length: number; tall?: number; turn?: number }> = {
  rustjaw: { words: 'mq04.scene', from: 3, at: [0.9], length: 6 },
  admiralMaw: { words: 'mq10.scene', from: 1, at: [0.5, 7.95, 16.1], length: 18, tall: 0.8 },
  pearlWarden: { words: 'mq12.scene', from: 1, at: [0.5, 2.9, 7.2], length: 13.4, turn: 7 },
};
/** where a boss's face is, as a share of its height */
export const FACE_AT = 0.55;
const COURT_SHOTS: readonly ShotDef[] = [
  { t: 0, name: 'court', frame: ['row+2.4'], from: 'aisle+2.6', to: 'aisle2+2.4', az: 0, el: 0, fov: 52, tall: { fov: 70 } },
  { t: 2.7, name: 'king', frame: ['king+2.5'], from: 'kneel+1.7', to: 'kneel2+2', az: 0, el: 0, fov: 40, tall: { fov: 50 } },
];
/** The named places of the drowned court, for her entrance: the row on one side, and one king of it from his own feet. */
export function courtPoints(floor: number): Record<string, (t: number, o: Vector3) => Vector3> {
  const C = 165, k = courtSeat(1, C, C), a = courtSeat(0, C, C), at = (x: number, z: number) => (_t: number, o: Vector3) => o.set(x, floor, z);
  const to = (u: number) => at(k[0] + (C - k[0]) * u, k[1] + (C - k[1]) * u);
  // (along the row, from the way in: each of them behind the last)
  const s = courtSeat(2, C, C), by = (u: number, v: number) => at(s[0] + (C - s[0]) * u + (a[0] - s[0]) * v, s[1] + (C - s[1]) * u + (a[1] - s[1]) * v);
  return { row: at(k[0], k[1]), king: at(k[0], k[1]), kneel: to(0.46), kneel2: to(0.36), aisle: by(0.75, -0.25), aisle2: by(0.7, -0.05) };
}
/** when a boss turns to the hero in its entrance (s) */
export const turnsAt = (defId: string): number => ENTRANCE[defId]?.turn ?? 0;
/** A story boss's entrance: it is looked at while it speaks, then the hero answers, then the fight. Null: it has none. */
export function storyEntrance(defId: string, name: string, title: string, size: number, r: number): SceneDef | null {
  const e = ENTRANCE[defId];
  if (!e) return null;
  const h = size * (e.tall ?? 1);
  const top = `boss+${h.toFixed(2)}`, low = `boss+${(h * 0.12).toFixed(2)}`, face = `boss+${(h * FACE_AT).toFixed(2)}`, room = Math.max(0.3, r * 0.4), last = e.length - 2.4;
  return {
    id: `boss_${defId}`, length: e.length, yields: true, out: 0.55,
    shots: [
      // (Rustjaw lies among his ship's bare ribs, and from outside them one always barred his face: the lens is in there with him)
      // (the last guard is seen last: first the ones she guards, all along the wall, and then one of them)
      ...(defId === 'pearlWarden' ? COURT_SHOTS : []),
      { t: e.turn ? e.turn - 0.2 : 0, name: 'loom', frame: [low, face, top], room, az: -26, el: 0, fov: 40, push: 0.84, orbit: 10, ease: e.turn ? 0 : 0.3, ...(defId === 'rustjaw' ? { frame: [face], from: 'close+1.35', to: 'closer+1.25', fov: 52, tall: { fov: 78 } } : {}) },
      ...(defId !== 'pearlWarden' && e.at.length > 1 ? [{ t: e.at[1], name: 'face', frame: [`boss+${(h * 0.62).toFixed(2)}`, top], room: room * 1.4, az: 22, el: 3, fov: 34, push: 0.9, orbit: -6 }] : []),
      { t: last, name: 'stand', frame: ['hero', 'hero+1.8', 'boss', top], room: 0.4, az: 14, el: e.turn ? 3 : 13, fov: 50, ease: 0.4, // (a phone held up: from over his shoulder. From the side the narrow frame backed off until both fitted across it, and he was a
        // speck; and with a wall at his back it swung round behind her and he was a speck by the far wall)
        tall: { frame: ['hero+1.3', 'hero+1.3', face], from: 'shoulder+2', fov: 60 } },
    ],
    subs: spoken(e.words, e.at, e.length - 0.1, e.from),
    card: { t: last, end: e.length, name, title },
  };
}

/** her figure's root is at her hips when she sits: this is the floor under her feet */
const seated = (v: Vector3) => (_t: number, o: Vector3) => o.copy(v).setY(v.y - 0.6);
const live = (v: Vector3) => (_t: number, o: Vector3) => o.copy(v);

/** the scene a block of the script belongs to, and where it stands in the world just now (null: it cannot play here) */
const SCENES: Partial<Record<BlockId, { def: SceneDef; at(g: Game): PlayOpts | null }>> = {
  'mq02.scene': {
    def: LAUNCH,
    at(g) {
      const b = g.systems.boat;
      if (!b) return null;
      // she goes by herself while the lens is on her: the hero's hands are on the tiller, not the player's
      return { origin: { x: b.pos.x, y: b.pos.y, z: b.pos.z, yaw: b.yaw }, points: { boat: (t, o) => o.set(b.pos.x + Math.sin(b.yaw) * 4.5 * (t - g.director.time), b.pos.y, b.pos.z + Math.cos(b.yaw) * 4.5 * (t - g.director.time)) }, frame: (t) => { b.speed = Math.max(b.speed, 4.5); kit(g, null, t < 6.8 ? 'grin' : 'laugh'); }, done: () => { kit(g, null); g.cam.snapBehind(b.yaw); } };
    },
  },
  'mq09.scene': {
    def: BROADSIDE,
    at(g) {
      const b = g.systems.boat, s = g.setPieces.gull;
      if (!b) return null;
      // from ahead of her, off the bow on the boat's side: she comes at the lens, whichever way she was sailing
      const to = Math.atan2(b.pos.x - s.pos.x, b.pos.z - s.pos.z), port = Math.sin(to - s.yaw) > 0, yaw = s.yaw + (port ? 0 : -56 * (Math.PI / 180));
      // then over the boat's bow, with the ship behind her
      const off = (d: number, side: number) => (_t: number, o: Vector3) => o.set(b.pos.x + Math.sin(to) * d + Math.cos(to) * side, b.pos.y, b.pos.z + Math.cos(to) * d - Math.sin(to) * side);
      return { origin: { x: s.pos.x, y: s.pos.y, z: s.pos.z, yaw }, points: { boat: live(b.pos), gull: live(s.pos), before: off(14, 3), before2: off(11, 2) }, done: () => g.cam.snapBehind(b.yaw) };
    },
  },
  'mq04.scene': {
    def: SEA_LEAVES,
    at(g) {
      const wreck = g.quests.interactables.find((i) => i.id === 'chest_marigold')?.pos, p = g.player.pos;
      if (!wreck) return null;
      const yaw = Math.atan2(wreck.x - p.x, wreck.z - p.z);
      return { origin: { x: p.x, y: p.y, z: p.z, yaw }, points: { hero: live(p), wreck: live(wreck), strand: (_t, o) => o.set(wreck.x + 6.4, wreck.y, wreck.z + 25), strand2: (_t, o) => o.set(wreck.x + 4.4, wreck.y, wreck.z + 21) },
        frame: () => kit(g, null, 'surprise', wreck), done: () => { kit(g, null); g.cam.snapBehind(yaw); } };
    },
  },
  'mq05.scene': {
    def: THE_BEAM,
    at(g) {
      const lamp = g.gfx.sites.find((s) => s.name === 'lighthouse')?.anchors.lamp, to = g.worldFx.beamAt;
      if (!lamp || !to) return null;
      // the pool of light is where the beam crosses the surface on its way down
      const u = lamp.y / (lamp.y - to.y), pool = new Vector3(lamp.x + (to.x - lamp.x) * u, 0, lamp.z + (to.z - lamp.z) * u);
      const yaw = Math.atan2(to.x - lamp.x, to.z - lamp.z);
      // he climbs the tower between the door and the first shot, and is down again on the brow, by Nana, before the last
      const up = new Vector3(lamp.x + Math.sin(yaw) * 3.15, 0, lamp.z + Math.cos(yaw) * 3.15), brow = new Vector3(lamp.x - 1.4, 0, lamp.z + 6.2);
      up.y = g.world.groundAt(up.x, up.z, lamp.y + 0.5) + 0.05; brow.y = g.world.groundAt(brow.x, brow.z, lamp.y - 18) + 0.05;
      g.player.teleport(up.x, up.y, up.z, yaw + Math.PI);
      g.worldFx.beamHeld = true;
      return { origin: { x: lamp.x, y: lamp.y, z: lamp.z, yaw }, points: { hero: live(g.player.pos), lamp: live(lamp), pool: live(pool) },
        frame: (t) => { g.worldFx.beamK = 2.4; g.worldFx.beamStuck = t < 8.6; g.scenePose = t < LIT ? 'work' : null; },
        do: (e) => {
          if (e === 'lit') { g.worldFx.beamHeld = false; g.player.teleport(up.x, up.y, up.z, yaw); return; }
          if (e === 'down') { g.player.teleport(brow.x, brow.y, brow.z, yaw); return; }
          if (g.world.env.night < 0.6) g.world.env.dayPhase = DAY_FRACTION + 0.015;
        },
        done: () => { g.worldFx.beamK = 1; g.worldFx.beamHeld = g.worldFx.beamStuck = false; g.scenePose = null; g.cam.snapBehind(yaw); } };
    },
  },
  'mq06.scene': {
    def: FREED,
    at(g) {
      const T = g.traversal, O = SKIMMER_HELD, yaw = Math.PI;
      if (!T.breakFree(O, yaw)) return null;
      const up = 2.9, ray = T.manta.pos, sea = g.world.sea.surfaceAt(O.x, O.z - 60);
      return {
        origin: { x: O.x, y: O.y, z: O.z, yaw }, points: { ray: live(ray), leap: (_t, o) => o.set(ray.x, sea + 2.5, ray.z), perch: (_t, o) => o.set(ray.x + 13, sea + 1.5, Math.max(ray.z - 1.5, O.z - 111)) },
        frame: (t) => { T.auto = { yaw, pitch: t < up ? 0.02 : 1.1, boost: true }; },
        // (eight seconds at full tilt is 150 m: she was handed over in mid-leap with Skull Cove's beach dead ahead, and threw
        // the hero on it. She has come about by the time the hero has her: under water, and heading for the way down)
        done: () => { T.auto = null; T.settleManta(SKIMMER_AFTER.x, SKIMMER_AFTER.y, SKIMMER_AFTER.z, SKIMMER_AFTER.yaw); g.cam.snapBehind(SKIMMER_AFTER.yaw); },
      };
    },
  },
  'mq08.scene': {
    def: SOMEBODY,
    at(g) {
      const T = g.throne, wall = g.quests.npcs.find((n) => n.id === 'lumen_wall')?.pos ?? new Vector3(3, -212, 17);
      // he ends up at the wall, a few steps to her side of Lumen
      const run = new Vector3(wall.x * 0.7, wall.y + 0.1, wall.z), yaw = Math.atan2(-run.x, -run.z);
      T.set('dark', 0);
      const k = (RING_R + 0.62) / Math.hypot(run.x, run.z), acts = somebodyActs(g, new Vector3(run.x * k, run.y, run.z * k)); // (up against the water: he beat on the air)
      return {
        origin: { x: 0, y: -212, z: 0, yaw: 0 }, points: { hero: live(g.player.pos), marin: seated(T.marinAt) }, frame: (t) => acts.at(t),
        do: (e) => {
          if (e === 'lit') T.set('lit', 3.2);
        },
        done: () => { acts.off(); g.player.teleport(run.x, g.world.groundAt(run.x, run.z, run.y + 3) + 0.05, run.z, yaw); T.release(); g.cam.snapBehind(yaw); },
      };
    },
  },
  'mq13.scene': {
    def: THE_CROWN,
    at(g) {
      const T = g.throne, acts = crownActs(g);
      return {
        origin: { x: 0, y: -212, z: 0, yaw: 0 }, points: { hero: live(g.player.pos), marin: seated(T.marinAt) },
        frame: (t, dt) => { acts.at(t); if (t > 17.6) g.cam.shake(dt * 0.8); },
        do: (e) => {
          if (e === 'face') { g.musicOverride = 'victory'; T.set('open', 0); g.player.teleport(0.5, g.world.groundAt(0.5, 1.6, -209) + 0.05, 1.6, Math.PI); }
          else if (e === 'lift') T.set('broken', 1.6);
          else { g.musicOverride = 'silence'; g.cam.shake(0.8); g.bus.emit('sfx', { name: 'boss_roar', vol: 0.7 }); }
        },
        done: () => { acts.off(); g.musicOverride = null; T.release(); hungerComes(g); },
      };
    },
  },
  'mq07.scene': {
    def: ANOTHER_SKY,
    at(g) {
      const p = g.player.pos, lumen = g.quests.npcs.find((n) => n.id === 'lumen')?.pos ?? { x: -78, z: 92 };
      const s = firstSight(g.world, p, lumen);
      if (s.moved) g.player.teleport(s.x, s.y, s.z, s.yaw);
      const acts = skyActs(g);
      return { origin: s, points: { hero: live(p) }, frame: (t) => acts.at(t), done: () => { acts.off(); g.cam.snapBehind(s.yaw); } };
    },
  },
};

/** Has this block a cutscene to say it? */
export const hasScene = (id: BlockId): boolean => id in SCENES;
/** Play it. False: seen before, or it cannot play now. */
export function playStory(g: Game, id: BlockId): boolean {
  const s = SCENES[id], o = s?.at(g);
  return !!s && !!o && g.director.play(s.def, o);
}
/** a boss's entrance says these words */
export const entranceSays = (id: BlockId, from: number): boolean => Object.values(ENTRANCE).some((e) => e.words === id && e.from === from);
/** every scene written here, for the tests */
export const STORY_SCENES: readonly SceneDef[] = [LAUNCH, SEA_LEAVES, THE_BEAM, FREED, SOMEBODY, THE_CROWN, BROADSIDE, ANOTHER_SKY, SUPPER, sailIn(9), ...Object.keys(ENTRANCE).map((id) => storyEntrance(id, id, '', 2.6, 1)!)];

// The story's cutscenes (docs/v3/story/STORY.md, "Scene"): action, reveals and showing the world, never talk.
// Each is data on the director (data.ts). The words are the script's own, so a change there changes the scene.
import { Vector3 } from 'three';
import { block, type BlockId, WHO } from '../../story';
import { DAY_FRACTION } from '../../world/env';
import type { Game } from '../game';
import type { SceneDef, SubDef } from './data';
import type { PlayOpts } from './director';

/** A block's lines, each on screen from its time to the next one's (the last to `end`). `from`: its first line, 1 up. */
export function spoken(id: BlockId, at: readonly number[], end: number, from = 1): SubDef[] {
  const all = block(id);
  return at.map((t, i) => {
    const l = all[from - 1 + i];
    return { t, end: at[i + 1] ?? end, text: l.say, who: WHO[l.who]?.name, line: l.id };
  });
}

/** Low tide: the sea has walked away, and there she lies. */
export const SEA_LEAVES: SceneDef = {
  id: 'sea_leaves', length: 7.6, out: 0.8,
  shots: [
    { t: 0, name: 'left', frame: ['hero', 'hero+1.8', 'wreck+5'], room: 0.5, az: 16, el: 7, fov: 46, push: 0.94, ease: 0.8, tall: { fov: 64 } },
    { t: 4.2, name: 'marigold', frame: ['wreck', 'wreck+9'], room: 4, az: 34, el: 5, fov: 42, push: 0.8, orbit: -8, tall: { fov: 58 } },
  ],
  subs: spoken('mq04.scene', [0.5, 5], 7.4),
};

/** She floats: off the dock, past the people on it, and away. Origin: the boat, looking where she looks. */
export const LAUNCH: SceneDef = {
  id: 'launch', length: 10.4, out: 0.9,
  shots: [
    { t: 0, name: 'off', frame: ['boat+1', 'boat+7'], room: 1.4, az: 205, el: 6, fov: 44, push: 1.12, orbit: 14, ease: 0.4, tall: { fov: 60 } },
    { t: 6.2, name: 'away', frame: ['boat+1', 'boat+9'], room: 2.4, az: -32, el: 5, fov: 50, push: 1.25, orbit: 20, tall: { fov: 66 } },
  ],
  subs: spoken('mq02.scene', [0.4, 4.4, 6.5], 10.2),
};

/** The Gull bears down: her whole side, then a very small boat in front of it. Origin: the Gull, looking at the boat. */
export const BROADSIDE: SceneDef = {
  id: 'broadside', length: 11, out: 0.5, yields: true,
  shots: [
    { t: 0, name: 'side', frame: ['gull+2', 'gull+20'], room: 5, az: 208, el: -3, fov: 50, push: 0.82, orbit: 12, tall: { fov: 70 } },
    { t: 6.3, name: 'bathtub', frame: ['boat+1', 'boat+6', 'gull+10'], room: 1.6, az: 172, el: 9, fov: 46, push: 0.92, tall: { fov: 64 } },
  ],
  subs: spoken('mq09.scene', [0.5, 6.4], 10.8),
};

/** The lamp is lit. It comes round once, then points down into the sea. Origin: the lamp, looking the way it will point. */
export const THE_BEAM: SceneDef = {
  id: 'the_beam', length: 13, out: 0.8,
  shots: [
    { t: 0, name: 'lit', frame: ['hero', 'hero+1.8'], room: 0.5, az: 158, el: 4, fov: 40, push: 0.9 },
    { t: 4, name: 'round', frame: ['lamp'], from: [-46, 10, -34], to: [-40, 15, -40], az: 0, el: 0, fov: 56, tall: { fov: 76 } },
    { t: 8.6, name: 'down', frame: ['lamp', 'pool'], from: [168, -26, 60], to: [156, -30, 88], az: 0, el: 0, fov: 54, tall: { from: [84, -14, -30], to: [78, -18, 0], frame: ['pool'], fov: 62 } },
  ],
  subs: spoken('mq05.scene', [0.3, 4.6, 9.4], 12.8),
  // a lamp says nothing at noon; and what it wakes comes in the dark
  events: [{ t: 0, do: 'dusk' }],
};

/** where the nets hold her: over the saddle of the reef, with the drop on one side */
export const SKIMMER_HELD = new Vector3(68.5, -8.5, 46.5);
/** The last line goes. She runs along the reef, then straight up through the roof of the sea. Origin: her net, facing open water. */
export const FREED: SceneDef = {
  id: 'freed', length: 8, out: 0.9,
  shots: [
    { t: 0, name: 'snap', frame: ['ray'], room: 3.4, az: 142, el: -8, fov: 52, push: 1.2, ease: 0.2, tall: { fov: 70 } },
    { t: 1.5, name: 'run', frame: ['ray'], room: 3.6, az: 18, el: 10, fov: 62, push: 0.8, orbit: -30, tall: { fov: 80 } },
    { t: 3.2, name: 'breach', frame: ['ray'], from: 'perch', to: 'perch+1.2', az: 0, el: 0, fov: 50, tall: { fov: 64 } },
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

/** What a boss of the story says as it shows itself, and when. The rest keep the plain entrance (scenes.ts). */
const ENTRANCE: Record<string, { words: BlockId; from: number; at: readonly number[]; length: number }> = {
  rustjaw: { words: 'mq04.scene', from: 3, at: [0.9], length: 6 },
  admiralMaw: { words: 'mq10.scene', from: 1, at: [0.6, 6.4, 14.6], length: 17 },
  pearlWarden: { words: 'mq12.scene', from: 1, at: [0.4, 2.9, 7.6], length: 12 },
};
/** A story boss's entrance: it is looked at while it speaks, then the hero answers, then the fight. Null: it has none. */
export function storyEntrance(defId: string, name: string, title: string, h: number, r: number): SceneDef | null {
  const e = ENTRANCE[defId];
  if (!e) return null;
  const top = `boss+${h.toFixed(2)}`, low = `boss+${(h * 0.12).toFixed(2)}`, room = Math.max(0.3, r * 0.4), last = e.length - 2.4;
  return {
    id: `boss_${defId}`, length: e.length, yields: true, out: 0.55,
    shots: [
      { t: 0, name: 'loom', frame: [low, top], room, az: -26, el: 0, fov: 40, push: 0.84, orbit: 10, ease: 0.3 },
      ...(e.at.length > 1 ? [{ t: e.at[1], name: 'face', frame: [`boss+${(h * 0.62).toFixed(2)}`, top], room: room * 1.4, az: 22, el: 3, fov: 34, push: 0.9, orbit: -6 }] : []),
      { t: last, name: 'stand', frame: ['hero', 'hero+1.8', 'boss', top], room: 0.4, az: 14, el: 13, fov: 50, ease: 0.4, tall: { fov: 62 } },
    ],
    subs: spoken(e.words, e.at, e.length - 0.1, e.from),
    card: { t: last, end: e.length, name, title },
  };
}

const live = (v: Vector3) => (_t: number, o: Vector3) => o.copy(v);

/** the scene a block of the script belongs to, and where it stands in the world just now (null: it cannot play here) */
const SCENES: Partial<Record<BlockId, { def: SceneDef; at(g: Game): PlayOpts | null }>> = {
  'mq02.scene': {
    def: LAUNCH,
    at(g) {
      const b = g.systems.boat;
      if (!b) return null;
      // she goes by herself while the lens is on her: the hero's hands are on the tiller, not the player's
      return { origin: { x: b.pos.x, y: b.pos.y, z: b.pos.z, yaw: b.yaw }, points: { boat: live(b.pos) }, frame: () => { b.speed = Math.max(b.speed, 4.5); }, done: () => g.cam.snapBehind(b.yaw) };
    },
  },
  'mq09.scene': {
    def: BROADSIDE,
    at(g) {
      const b = g.systems.boat, s = g.setPieces.gull;
      if (!b) return null;
      const yaw = Math.atan2(b.pos.x - s.pos.x, b.pos.z - s.pos.z);
      return { origin: { x: s.pos.x, y: s.pos.y, z: s.pos.z, yaw }, points: { boat: live(b.pos), gull: live(s.pos) }, done: () => g.cam.snapBehind(b.yaw) };
    },
  },
  'mq04.scene': {
    def: SEA_LEAVES,
    at(g) {
      const wreck = g.quests.interactables.find((i) => i.id === 'chest_marigold')?.pos, p = g.player.pos;
      if (!wreck) return null;
      const yaw = Math.atan2(wreck.x - p.x, wreck.z - p.z);
      return { origin: { x: p.x, y: p.y, z: p.z, yaw }, points: { hero: live(p), wreck: live(wreck) }, done: () => g.cam.snapBehind(yaw) };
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
      return { origin: { x: lamp.x, y: lamp.y, z: lamp.z, yaw }, points: { hero: live(g.player.pos), lamp: live(lamp), pool: live(pool) },
        frame: () => { g.worldFx.beamK = 2.4; },
        do: () => { if (g.world.env.night < 0.6) g.world.env.dayPhase = DAY_FRACTION + 0.015; }, done: () => { g.worldFx.beamK = 1; g.cam.snapBehind(yaw); } };
    },
  },
  'mq06.scene': {
    def: FREED,
    at(g) {
      const T = g.traversal, O = SKIMMER_HELD, yaw = Math.PI;
      if (!T.breakFree(O, yaw)) return null;
      const up = 2.9, perch = new Vector3(O.x + 9, g.world.sea.surfaceAt(O.x, O.z - 50) + 1.6, O.z - 58);
      return {
        origin: { x: O.x, y: O.y, z: O.z, yaw }, points: { ray: live(T.manta.pos), perch: live(perch) },
        frame: (t) => { T.auto = { yaw, pitch: t < up ? 0.02 : 1.1, boost: true }; },
        done: () => { T.auto = null; g.cam.snapBehind(T.manta.yaw); },
      };
    },
  },
  'mq07.scene': {
    def: ANOTHER_SKY,
    at(g) {
      const p = g.player.pos, lumen = g.quests.npcs.find((n) => n.id === 'lumen')?.pos;
      const yaw = lumen ? Math.atan2(lumen.x - p.x, lumen.z - p.z) : g.player.yaw;
      return { origin: { x: p.x, y: p.y, z: p.z, yaw }, points: { hero: live(p) }, done: () => g.cam.snapBehind(yaw) };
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
export const STORY_SCENES: readonly SceneDef[] = [LAUNCH, SEA_LEAVES, THE_BEAM, FREED, BROADSIDE, ANOTHER_SKY, ...Object.keys(ENTRANCE).map((id) => storyEntrance(id, id, '', 2.6, 1)!)];

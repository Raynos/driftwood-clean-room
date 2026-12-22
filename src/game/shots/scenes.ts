// The scenes the game plays today. (The story's own come after its script: docs/V3-MASTER-PLAN.md 5.7.)
import type { SceneDef } from './data';
import { spoken } from './spoken';

/**
 * The storm and the wash ashore: a boy shouting at the sky, what the sky has to say to that, then the island, much
 * too fast. `strike`: seconds until she does (nine or so). Origin: the beach, the way she runs.
 */
export function sailIn(strike: number): SceneDef {
  return {
    id: 'sail_in', length: strike + 1.5, always: true, out: 0,
    shots: [
      { t: 0, name: 'shout', frame: ['kit+0.4', 'kit+1.8'], room: 0.5, az: 158, el: -3, fov: 40, push: 0.88, tall: { fov: 52 } },
      { t: 2.7, name: 'answer', frame: ['boat', 'boat+6'], room: 2.4, az: 70, el: 5, fov: 50, push: 1.3, orbit: -10, tall: { fov: 66 } },
      { t: strike - 3, name: 'chase', frame: ['ahead'], from: 'lens', az: 0, el: 0, fov: 56, tall: { frame: ['ahead'], fov: 74 } },
      { t: strike - 0.5, name: 'strike', frame: ['ahead'], from: 'lens', az: 0, el: 0, fov: 64, ease: 0.5, tall: { fov: 82 } },
    ],
    subs: spoken('mq01.scene', [0.5, 3.5, strike - 2.3], strike - 0.2),
    events: [{ t: 2.5, do: 'bolt', with: 1 }, { t: strike - 3.1, do: 'bolt', with: 2 }, { t: strike, do: 'strike' }],
  };
}

/** A boss shows itself: low and close as it roars, then over the hero's shoulder, and the fight is on. Once a save. */
export function bossEntrance(defId: string, name: string, title: string, h: number, r: number, secs: number): SceneDef {
  const top = `boss+${h.toFixed(2)}`, low = `boss+${(h * 0.12).toFixed(2)}`;
  return {
    id: `boss_${defId}`, length: secs, yields: true, foes: 'act', out: 0.55,
    shots: [
      { t: 0, name: 'roar', frame: [low, top], room: Math.max(0.25, r * 0.4), az: -26, el: 2, fov: 40, push: 0.88, orbit: 8 },
      { t: secs * 0.58, name: 'stand', frame: ['hero', 'hero+1.8', 'boss', top], room: 0.4, az: 14, el: 13, fov: 50, ease: 0.4, tall: { fov: 62 } },
    ],
    card: { t: 0.15, end: secs, name, title },
  };
}

/** Old Hunger comes through the wall: look up at it from the arena floor. */
export const HUNGER_COMES: SceneDef = {
  id: 'hunger_comes', length: 3.4, yields: true, foes: 'act',
  shots: [{ t: 0, name: 'wall', frame: ['wall'], from: 'lens', az: 0, el: 0, fov: 62, ease: 0.6, tall: { fov: 86 } }],
};

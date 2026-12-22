// The scenes the game plays today. (The story's own come after its script: docs/V3-MASTER-PLAN.md 5.7.)
import type { SceneDef } from './data';

/** The sail-in: a chase off the quarter that swings to the beam as the island grows, then she strikes. `strike`: seconds until she does. */
export function sailIn(strike: number): SceneDef {
  return {
    id: 'sail_in', length: strike + 1.5, always: true, out: 0,
    shots: [
      { t: 0, name: 'chase', frame: ['ahead'], from: 'lens', az: 0, el: 0, fov: 56, tall: { frame: ['ahead'], fov: 74 } },
      { t: strike - 0.5, name: 'strike', frame: ['ahead'], from: 'lens', az: 0, el: 0, fov: 64, ease: 0.5, tall: { fov: 82 } },
    ],
    subs: [{ t: 0.6, end: Math.min(strike - 0.6, 5.6), text: 'Three days out from anywhere, with a driftwood sword and a bad map…' }],
    events: [{ t: strike, do: 'strike' }],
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

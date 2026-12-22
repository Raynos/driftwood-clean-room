// The story's cutscenes as data: every one can be played, is short, and gives its words time to be heard.
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Score } from '../src/game/shots/score';
import { courtPoints, STORY_SCENES } from '../src/game/shots/story';

const at = (x: number, y: number, z: number) => (_t: number, o: Vector3) => o.set(x, y, z);
const points = {
  kit: at(0, 0, 0), lens: at(0, 3, -12), ahead: at(0, 2, 20), pip: at(2, 0, 2), nana: at(1, 0, 1), fitch: at(1, 0, -2), bowl: at(-1, 0, 0), over: at(0, 6, -11), high: at(0, 18, -17), far: at(0, 13, 120),
  ...courtPoints(-246), hero: at(0, 0, 0), leap: at(0, 2, 6), strand: at(6, 0, 25), strand2: at(4, 0, 21), shoulder: at(1, 0, -3), close: at(1, 0, 4.5), closer: at(1, 0, 5), boss: at(0, 0, 8), wreck: at(5, 0, 40), lamp: at(0, 60, 0), pool: at(0, 0, 120), boat: at(0, 0, 60), gull: at(0, 0, 0), before: at(3, 0, 74), before2: at(2, 0, 71), marin: at(0, 1, -2), ray: at(0, 0, 0), perch: at(13, 10, 60) };
const lengths = import.meta.glob('../public/voice/voices.json', { eager: true, import: 'default' }) as Record<string, Record<string, number>>;
const secs = Object.values(lengths)[0] ?? {};

describe('the story scenes', () => {
  for (const d of STORY_SCENES) {
    it(`${d.id}: plays, on a desktop and on a phone, and is short`, () => {
      const s = new Score(d, { x: 0, y: 0, z: 0, yaw: 0 }, points);
      // (two may take their time: she has waited a year, and then there is supper)
      expect(d.length).toBeLessThanOrEqual(d.id === 'supper' ? 30 : d.id === 'the_crown' ? 22 : 18);
      for (const aspect of [16 / 9, 390 / 844]) for (let t = 0; t < d.length; t += 0.25) {
        const p = s.pose(t, aspect);
        for (const v of [p.pos.x, p.pos.y, p.pos.z, p.look.x, p.fov]) expect(Number.isFinite(v)).toBe(true);
      }
    });
    it(`${d.id}: no line is cut off by the next`, () => {
      for (const l of d.subs ?? []) {
        expect(l.line, l.text).toBeTruthy();
        const n = secs[l.line!];
        if (n) expect(l.end - l.t, `${l.line} runs ${n.toFixed(2)} s`).toBeGreaterThanOrEqual(n);
      }
    });
  }
});

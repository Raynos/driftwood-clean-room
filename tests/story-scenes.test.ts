// The story's cutscenes as data: every one can be played, is short, and gives its words time to be heard.
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Score } from '../src/game/shots/score';
import { STORY_SCENES } from '../src/game/shots/story';

const at = (x: number, y: number, z: number) => (_t: number, o: Vector3) => o.set(x, y, z);
const points = { hero: at(0, 0, 0), boss: at(0, 0, 8), wreck: at(5, 0, 40), lamp: at(0, 60, 0), pool: at(0, 0, 120), boat: at(0, 0, 60), gull: at(0, 0, 0), marin: at(0, 1, -2), ray: at(0, 0, 0), perch: at(13, 10, 60) };
const lengths = import.meta.glob('../public/voice/voices.json', { eager: true, import: 'default' }) as Record<string, Record<string, number>>;
const secs = Object.values(lengths)[0] ?? {};

describe('the story scenes', () => {
  for (const d of STORY_SCENES) {
    it(`${d.id}: plays, on a desktop and on a phone, and is short`, () => {
      const s = new Score(d, { x: 0, y: 0, z: 0, yaw: 0 }, points);
      // (one may take its time: she has waited a year)
      expect(d.length).toBeLessThanOrEqual(d.id === 'the_crown' ? 22 : 18);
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

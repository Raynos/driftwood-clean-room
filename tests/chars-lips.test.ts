// Speech drives the mouth (src/render/chars/lips.ts): shapes come from the words, the opening from the sound.
import { describe, expect, it } from 'vitest';
import { LineMouth, openOf, shapesOf } from '../src/render/chars/lips';

const run = (m: LineMouth, secs: number, open: number | null): (string | null)[] => { const o: (string | null)[] = []; for (let t = 0; t < secs; t += 1 / 60) o.push(m.step(1 / 60, open)); return o; };

describe('lips', () => {
  it('reads the shapes off the words, in order', () => {
    expect(shapesOf('Mama, blow!').map((s) => s.v)).toEqual(['MBP', 'AA', 'MBP', 'AA', 'rest', 'MBP', 'L', 'OH', 'UW', 'rest']);
    const s = shapesOf('Home by supper.'); expect(s.at(-1)!.end).toBeCloseTo(1); expect(s.every((x, i) => !i || x.end > s[i - 1].end)).toBe(true);
  });
  it('closes on silence, opens on a shout, and stops with the line', () => {
    const line = 'Never have I ever been so hungry';
    expect(new Set(run(new LineMouth(line, 2), 1.9, 0))).toEqual(new Set(['rest']));
    const said = run(new LineMouth(line, 2), 1.9, 0.5); expect(new Set(said).size).toBeGreaterThan(4); expect(said).not.toContain(null);
    expect(run(new LineMouth(line, 2), 2.5, 0.5).at(-1)).toBeNull();
    expect(run(new LineMouth('eeeh', 1), 0.3, 0.9).at(-1)).toBe('AA');
    expect(run(new LineMouth('...', 1), 0.5, null).at(-1)).toBe('rest'); expect(new LineMouth('', 1).step(0.1, null)).toBeNull();
  });
  it('hears a word, not the room', () => { expect(openOf(0.004)).toBe(0); expect(openOf(0.05)).toBeGreaterThan(0.5); expect(openOf(1)).toBe(1); });
});

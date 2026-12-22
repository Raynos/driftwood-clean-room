import { describe, expect, it } from 'vitest';
import { DEFAULTS, SECTIONS, SUB_SCALE, TEXT_SCALE, rangeText, readSettings, stepRange } from '../src/ui/settings';
import { difficultyPort } from '../src/ui/ports';
import { DIFFICULTY, type DifficultyId } from '../src/data/difficulty';
import { STATS, statSheet } from '../src/ui/compare';
import { newSheet } from '../src/sim/progress/sheet';

describe('settings', () => {
  it('a kept record is made safe: unknown keys go, numbers land in range, the rest are the defaults', () => {
    expect(readSettings(null)).toEqual(DEFAULTS);
    expect(readSettings('not json')).toEqual(DEFAULTS);
    expect(readSettings('null')).toEqual(DEFAULTS);
    const s = readSettings('{"master":99,"shake":-3,"text":"big","subs":3,"sens":null,"evil":1}');
    expect(s).toEqual({ ...DEFAULTS, master: 5, shake: 0, subs: 3 });
  });
  it('every setting has one row, and every choice is one the game knows', () => {
    const rows = SECTIONS.flatMap((s) => s.rows);
    expect(rows.map((r) => r.key).sort()).toEqual(Object.keys(DEFAULTS).sort());
    for (const r of rows) if (r.kind === 'pick') for (const c of r.choices) expect(readSettings(JSON.stringify({ [r.key]: c.v }))[r.key]).toBe(c.v);
    expect(TEXT_SCALE.length).toBe(3);
    expect(SUB_SCALE.length).toBe(4);
  });
  it('a stepper stays on its grid and in its range', () => {
    const f = { min: 0.4, max: 2, step: 0.1 };
    let v = 1;
    for (let i = 0; i < 30; i++) v = stepRange(f, v, 1);
    expect(v).toBe(2);
    expect(stepRange(f, 1, -1)).toBe(0.9);
    expect(stepRange(f, 0.4, -1)).toBe(0.4);
    expect([rangeText(f, 1.2), rangeText({ max: 1, step: 0.1 }, 0.5), rangeText({ max: 16, step: 2 }, -4)]).toEqual(['1.2×', '50%', '\u22124°']);
  });
});

describe('the hero\'s numbers', () => {
  it('every stat says what it does', () => {
    const rows = statSheet(newSheet(), 1);
    expect(rows.length).toBe(STATS.length);
    for (const r of rows) { expect(r.what.length, r.name).toBeGreaterThan(20); expect(r.value, r.name).not.toMatch(/NaN|undefined/); }
  });
});

describe('the difficulty choice', () => {
  it('reaches the fights at once, is kept, and comes back when the game opens again', () => {
    const kept = new Map<string, string>(), store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } };
    const fights = () => ({ difficulty: DIFFICULTY.normal, setDifficulty(id: DifficultyId) { this.difficulty = DIFFICULTY[id]; } });
    const a = fights(), port = difficultyPort(a, store);
    expect(port.choices.map((c) => c.id)).toEqual(['easy', 'normal', 'hard']);
    expect(port.get()).toBe('normal');
    port.set('easy'); port.set('nonsense');
    expect(a.difficulty.id).toBe('easy');
    const b = fights(); difficultyPort(b, store);
    expect(b.difficulty.id).toBe('easy');
  });
});

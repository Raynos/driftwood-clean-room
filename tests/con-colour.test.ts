import { describe, expect, it } from 'vitest';
import { CON_HEX, conColor } from '../src/data/balance';

describe('con colours (review M7)', () => {
  it('grey 5+ under, green 3-4 under, yellow within 2, orange 3-4 over, red 5+ over', () => {
    expect(conColor(1, 6)).toBe('grey');
    expect(conColor(2, 6)).toBe('green');
    expect(conColor(3, 6)).toBe('green');
    expect(conColor(4, 6)).toBe('yellow');
    expect(conColor(8, 6)).toBe('yellow');
    expect(conColor(9, 6)).toBe('orange');
    expect(conColor(10, 6)).toBe('orange');
    expect(conColor(11, 6)).toBe('red');
    expect(conColor(20, 1)).toBe('red');
  });
  it('every colour has a hue', () => {
    for (const c of ['grey', 'green', 'yellow', 'orange', 'red'] as const) expect(CON_HEX[c]).toMatch(/^#[0-9a-f]{6}$/);
  });
});

// A page that starts itself again must not do so for ever (src/front/again.ts).
import { describe, expect, it } from 'vitest';
import { lightness, LIGHT_DPR, LIGHT_FAR, LIGHT_PLANTS, smallPhone, mark, mayStartAgain, ONCE_IN, REMEMBER, trouble, wasKilled, type Kept } from '../src/front/again';

const store = (): Kept => { const m = new Map<string, string>(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }; };
const T = 1_800_000_000_000, shut: Kept = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };

describe('a page closed under the player', () => {
  it('is known by the next one, once; one that was left or put away is not', () => {
    const s = store();
    expect(wasKilled(s)).toBe(false);
    mark(true, s); expect(wasKilled(s)).toBe(true); expect(wasKilled(s)).toBe(false);
    mark(true, s); mark(false, s); expect(wasKilled(s)).toBe(false);
  });
  it('makes the picture lighter a step at a time, for a day', () => {
    const s = store();
    expect(lightness(T, s)).toBe(0); expect(trouble(T, s)).toBe(1); expect(trouble(T + 1000, s)).toBe(2); expect(trouble(T + 2000, s)).toBe(2);
    expect(lightness(T + REMEMBER - 1, s)).toBe(2); expect(lightness(T + REMEMBER + 3000, s)).toBe(0);
    expect(LIGHT_DPR[0]).toBeGreaterThan(LIGHT_DPR[1]); expect(LIGHT_DPR[1]).toBeGreaterThan(LIGHT_DPR[2]);
    s.setItem('dw-trouble', '{"no":1}'); expect(lightness(T, s)).toBe(0); s.setItem('dw-trouble', 'x'); expect(lightness(T, s)).toBe(0);
  });
});

describe('a page that starts itself again', () => {
  it('does so once in a while and never in a ring', () => {
    const s = store();
    expect(mayStartAgain(T, s)).toBe(true);
    for (const t of [1, 10e3, ONCE_IN - 1]) expect(mayStartAgain(T + t, s)).toBe(false);
    expect(mayStartAgain(T + ONCE_IN, s)).toBe(true);
  });
  it('never where nothing can be written down', () => { expect(mayStartAgain(T, shut)).toBe(false); expect(mayStartAgain(T, null)).toBe(false); expect(wasKilled(shut)).toBe(false); expect(lightness(T, shut)).toBe(0); expect(trouble(T, shut)).toBe(1); mark(true, shut); });
});

describe('a lighter picture', () => {
  it('each step draws less of everything', () => {
    for (const L of [LIGHT_DPR, LIGHT_FAR, LIGHT_PLANTS]) { expect(L[0]).toBeGreaterThan(L[1]); expect(L[1]).toBeGreaterThan(L[2]); }
  });
  it('an iPhone 13 starts a step lighter, held either way; a 17 Pro does not', () => {
    expect(smallPhone(390, 844)).toBe(true); expect(smallPhone(844, 390)).toBe(true); expect(smallPhone(375, 812)).toBe(true);
    expect(smallPhone(402, 874)).toBe(false); expect(smallPhone(440, 956)).toBe(false);
  });
});

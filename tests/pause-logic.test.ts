import { describe, expect, it } from 'vitest';
import { worldPaused } from '../src/game/pause-logic';

describe('pause rule (review P5, M7)', () => {
  it('every panel pauses the world, not only the menu', () => {
    for (const panel of ['bag', 'journal', 'map', 'shop', 'board', 'menu']) expect(worldPaused({ panel, note: false, talking: false }), panel).toBe(true);
  });
  it('a note and every conversation pause the world', () => {
    expect(worldPaused({ panel: null, note: true, talking: false })).toBe(true);
    expect(worldPaused({ panel: null, note: false, talking: true })).toBe(true);
  });
  it('free play runs, and so does the world behind the death card', () => {
    expect(worldPaused({ panel: null, note: false, talking: false })).toBe(false);
    expect(worldPaused({ panel: null, note: false, talking: false, dead: true })).toBe(false);
  });
});

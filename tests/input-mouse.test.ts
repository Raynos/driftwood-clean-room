import { describe, expect, it } from 'vitest';
import { mouseButton } from '../src/game/input';

describe('desktop mouse (review M9)', () => {
  it('right-click toggles aim; left attacks; middle locks a target', () => {
    expect(mouseButton(2)).toBe('ranged');
    expect(mouseButton(0)).toBe('attack');
    expect(mouseButton(1)).toBe('lock');
  });
  it('no mouse button swings the heavy (that is V, or hold left on the last hit)', () => {
    for (let b = 0; b < 5; b++) expect(mouseButton(b)).not.toBe('heavy');
  });
});

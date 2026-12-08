import { describe, expect, it } from 'vitest';
import { silencedForAutomation } from '../src/audio/index';

describe('automated browsers are silent', () => {
  it('silences a webdriver browser', () => {
    expect(silencedForAutomation({ webdriver: true }, '?tier=phone&touch')).toBe(true);
  });
  it('lets ?sound bring audio back for audio checks', () => {
    expect(silencedForAutomation({ webdriver: true }, '?sound')).toBe(false);
  });
  it('leaves a person at a real browser alone', () => {
    expect(silencedForAutomation({ webdriver: false }, '')).toBe(false);
    expect(silencedForAutomation(undefined, '')).toBe(false);
  });
});

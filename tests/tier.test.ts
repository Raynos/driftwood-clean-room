import { describe, expect, it } from 'vitest';
import { pickTier, TIERS } from '../src/render/tier';

describe('render tiers (bible §1.2)', () => {
  it('a mouse picks desktop, a touch device the phone', () => {
    expect(pickTier('', false).name).toBe('desktop');
    expect(pickTier('', true).name).toBe('phone');
    expect(pickTier('?touch', false).name).toBe('phone');
  });
  it('?tier= wins over the device', () => {
    expect(pickTier('?tier=phone', false).name).toBe('phone');
    expect(pickTier('?tier=desktop&touch', true).name).toBe('desktop');
    expect(pickTier('?tier=bogus', false).name).toBe('desktop');
  });
  it('desktop keeps today\'s settings; the phone halves the shadow and drops MSAA', () => {
    expect(TIERS.desktop).toMatchObject({ maxDpr: 2, shadow: 2048, shadowEvery: 1, msaa: 4 });
    expect(TIERS.phone).toMatchObject({ maxDpr: 2, shadow: 1024, shadowEvery: 2, msaa: 0 });
  });
  it('?res=1 pins the resolution scale', () => {
    expect(pickTier('?res=1', false).pinRes).toBe(true);
    expect(pickTier('', false).pinRes).toBe(false);
  });
});

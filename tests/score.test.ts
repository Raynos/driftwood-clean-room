// The recorded score: the code-made music plays until a recording is here, and there is never more than one of them.
import { describe, expect, it } from 'vitest';
import { DARK_Y, RecordedScore, trackFor } from '../src/audio/score';

const tick = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
function rig(names = ['explore_day', 'combat', 'sail', 'town']) {
  const live = new Set<object>(), fetched: string[] = [], starts: number[] = [];
  let now = 0, broken = false;
  const get = (async (u: string) => {
    const f = String(u).split('/').pop()!;
    if (f === 'score.json') return { ok: true, json: async () => Object.fromEntries(names.map((n) => [n, { at: 0.5, len: 60, gain: 1 }])) };
    fetched.push(f);
    if (broken) throw new Error('offline');
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
  }) as unknown as typeof fetch;
  const gain = () => ({ connect() {}, disconnect() {}, gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} } });
  const ctx = {
    state: 'running', get currentTime() { return now; }, createGain: gain, decodeAudioData: async () => ({}),
    createBufferSource: () => { const s = { connect() {}, start(_t: number, at: number) { live.add(s); starts.push(at); }, stop() { live.delete(s); } }; return s; },
  };
  const s = new RecordedScore({ engine: { ctx, musicBus: {} } } as never, get);
  return { s, live, fetched, starts, pass: (d: number) => { now += d; }, cut: (b: boolean) => { broken = b; } };
}

describe('the recorded score', () => {
  it('leaves the music to the code until a recording is here, then takes it', async () => {
    const r = rig(); await tick();
    expect(r.s.play('explore_day')).toBe(false);
    await tick();
    expect(r.s.play('explore_day')).toBe(true);
    expect(r.live.size).toBe(1);
    expect(r.fetched).toEqual(['explore_day.m4a']);
  });
  it('gives it back where there is no recording', async () => {
    const r = rig(); await tick();
    r.s.play('explore_day'); await tick(); r.s.play('explore_day');
    expect(r.s.play('marin')).toBe(false);
    expect(r.live.size).toBe(0);
    expect(r.s.playing).toBeNull();
  });
  it('never has two recordings going, however fast the changes come', async () => {
    const r = rig(); await tick();
    for (const id of ['explore_day', 'combat', 'sail'] as const) { r.s.play(id); await tick(); }
    for (let i = 0; i < 40; i++) { r.s.play((['explore_day', 'combat', 'sail'] as const)[i % 3]); await tick(2); expect(r.live.size).toBeLessThanOrEqual(1); }
  });
  it('takes a calm tune up where a fight broke it off, and a fight from its beginning', async () => {
    const r = rig(); await tick();
    r.s.play('explore_day'); await tick(); r.s.play('explore_day'); r.pass(20);
    r.s.play('combat'); await tick(); r.s.play('combat'); r.pass(10);
    r.s.play('explore_day');
    expect(r.starts).toEqual([0.5, 0.5, 20.5]);
  });
  it('asks again after a fetch that failed', async () => {
    const r = rig(); await tick(); r.cut(true);
    r.s.play('town'); await tick();
    r.cut(false);
    r.s.play('town'); await tick();
    expect(r.s.play('town')).toBe(true);
    expect(r.fetched.length).toBe(2);
  });
  it('knows the Trench and its guard from the rest of the deep', () => {
    expect(trackFor('deep', { y: -200, place: 'lanternroot' })).toBe('deep');
    expect(trackFor('underwater', { y: DARK_Y + 5, place: 'trench' })).toBe('underwater');
    expect(trackFor('underwater', { y: DARK_Y - 5, place: 'trench' })).toBe('trench');
    expect(trackFor('boss', { boss: 'pearlWarden', y: -300 })).toBe('boss_deep');
    expect(trackFor('boss', { boss: 'rustjaw', y: 0 })).toBe('boss');
    expect(trackFor('title', { y: 0 })).toBe('theme');
  });
});

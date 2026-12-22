// A recording that comes late: it is heard as it comes, and only if it is still the line being said.
import { describe, expect, it } from 'vitest';
import { Speech } from '../src/audio/speech';

const tick = () => new Promise((r) => setTimeout(r, 0));
function rig() {
  const started: unknown[] = [];
  let give!: () => void;
  const file = new Promise<void>((r) => { give = r; });
  const get = (async (u: string) => {
    if (String(u).endsWith('voices.json')) return { ok: true, json: async () => ({ 'a.1': 2, 'a.2': 3 }) };
    await file;
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
  }) as unknown as typeof fetch;
  const node = () => ({ connect() {}, disconnect() {}, gain: { value: 1, setTargetAtTime() {} } });
  const ctx = { state: 'running', currentTime: 0, createGain: node, decodeAudioData: async () => ({}), createBufferSource: () => ({ ...node(), buffer: null, start() { started.push(1); }, stop() {} }) };
  const speech = new Speech(() => ({ engine: { ctx, voiceBus: {} } }) as never, get);
  return { speech, started, give };
}

describe('a recording that comes late', () => {
  it('is given its time, and begins as it comes', async () => {
    const { speech, started, give } = rig(); await tick();
    expect(speech.play('a.1')).toBeGreaterThan(2);
    expect(started.length).toBe(0);
    give(); await tick(); await tick();
    expect(started.length).toBe(1);
  });
  it('is not heard once the talk has moved on', async () => {
    const { speech, started, give } = rig(); await tick();
    speech.play('a.1'); speech.stop(); give(); await tick(); await tick();
    expect(started.length).toBe(0);
  });
});

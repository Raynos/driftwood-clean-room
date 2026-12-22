// What the page downloads (src/render/fetchPacked.ts, vite.config.ts): packed models open, a dropped line is tried again, the physics comes as a file.
import { describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fetchPacked, within } from '../src/render/fetchPacked';
import config from '../vite.config';

const bytes = (a: ArrayBuffer): number[] => [...new Uint8Array(a)];
const glb = Buffer.from('glTF, or near enough');

describe('the first load', () => {
  it('opens a packed model, and reads one that came unpacked', async () => {
    expect(bytes(await fetchPacked('a.glb', async () => new Response(gzipSync(glb))))).toEqual([...glb]);
    expect(bytes(await fetchPacked('a.glb', async () => new Response(glb)))).toEqual([...glb]);
  });
  it('asks again when the line drops, and not for a file that is not there', async () => {
    vi.useFakeTimers();
    let n = 0;
    const got = fetchPacked('a.glb', async () => { if (++n < 3) throw new TypeError('Load failed'); return new Response(glb); });
    await vi.runAllTimersAsync();
    expect(bytes(await got)).toEqual([...glb]); expect(n).toBe(3);
    n = 0; await expect(fetchPacked('a.glb', async () => { n++; return new Response('', { status: 404 }); })).rejects.toThrow('404'); expect(n).toBe(1);
    vi.useRealTimers();
  });
  it('gives up a line that has gone dead, and asks again', async () => {
    vi.useFakeTimers();
    let n = 0;
    const dead = (q?: AbortSignal | null) => new Response(new ReadableStream({ start(c) { c.enqueue(new Uint8Array([1])); q?.addEventListener('abort', () => c.error(new Error('aborted'))); } }));
    const got = fetchPacked('a.glb', async (_u, o) => (++n < 2 ? dead(o?.signal) : new Response(glb)));
    await vi.advanceTimersByTimeAsync(20_000);
    expect(bytes(await got)).toEqual([...glb]); expect(n).toBe(2);
    vi.useRealTimers();
  });
  it('does not count the time the page was too busy to hear the answer', async () => {
    const came = within(new Promise<string>((yes) => setTimeout(() => yes('here'), 260)), 200), from = performance.now();
    while (performance.now() - from < 450); // (the land is being made)
    expect(await came).toBe('here');
    await expect(within(new Promise(() => {}), 100)).rejects.toThrow('nothing came');
  });
  it('takes the physics out of the script', () => {
    const plugin = (config as unknown as { plugins: { name: string; transform?: (this: unknown, code: string, id: string) => { code: string } | null }[] }).plugins.find((p) => p.name === 'dw-physics-apart')!;
    const f = new URL('../node_modules/@dimforge/rapier3d-compat/dist/rapier.mjs', import.meta.url).pathname; let wasm: Uint8Array = new Uint8Array(0);
    const out = plugin.transform!.call({ emitFile: (a: { source: Uint8Array }) => { wasm = a.source; return 'ref'; }, warn: () => {} }, readFileSync(f, 'utf8'), f)!;
    expect([...wasm.subarray(0, 4)]).toEqual([0, 0x61, 0x73, 0x6d]);
    expect(out.code.length).toBeLessThan(400_000);
    expect(out.code).toContain('module_or_path:import.meta.ROLLUP_FILE_URL_ref');
  });
  it('is no heavier than a phone can fetch: the kit, the sky and the hero', () => {
    const P = new URL('../public/', import.meta.url).pathname;
    const kit = ['camp', 'cliffs', 'deep', 'homes', 'lanternroot', 'port', 'rocks'].reduce((s, k) => s + statSync(`${P}models/kit/${k}.phone.glb`).size, 0);
    expect(kit).toBeLessThan(5.2e6);
    expect(existsSync(`${P}tex/cumulus.png`)).toBe(false);
    expect(statSync(`${P}tex/cumulus.webp`).size).toBeLessThan(620_000);
  });
});

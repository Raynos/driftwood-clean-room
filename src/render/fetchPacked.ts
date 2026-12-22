// The models' files as the built game carries them: the build packs every GLB with gzip (vite.config.ts), under its own
// name, since few hosts pack that type by themselves and it takes a third off them. A file that comes unpacked (the dev
// server) is read as it is. A phone's line drops now and then: each is asked for three times before it counts as lost.

import type { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** waits before the second and the third ask, ms */
const AGAIN = [500, 2000];
/** no byte for this long (ms) and the line is taken for dead: a phone that changes networks leaves a download hanging, with no error */
const STALL = 12_000;

/** `p`, or a failure after `ms`: for what the browser may never answer (a picture on a dead line, a decode in a page that is hidden) */
export function within<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((yes, no) => { const t = setTimeout(() => no(new Error(`nothing came in ${ms / 1000} s`)), ms); p.then((v) => { clearTimeout(t); yes(v); }, (e) => { clearTimeout(t); no(e); }); });
}

/** the whole of a file, given up when nothing more of it comes */
async function read(url: string, get: typeof fetch): Promise<ArrayBuffer> {
  const stop = new AbortController();
  let t = setTimeout(() => stop.abort(), STALL);
  try {
    const r = await get(url, { signal: stop.signal });
    if (!r.ok) throw Object.assign(new Error(`${url}: ${r.status}`), { gone: r.status >= 400 && r.status < 500 && r.status !== 429 });
    if (!r.body) return await r.arrayBuffer();
    const parts: Uint8Array<ArrayBuffer>[] = [];
    for (const from = r.body.getReader(); ;) {
      const { done, value } = await from.read();
      if (done) break;
      parts.push(value); clearTimeout(t); t = setTimeout(() => stop.abort(), STALL);
    }
    return await new Blob(parts).arrayBuffer();
  } finally { clearTimeout(t); }
}

export async function fetchPacked(url: string, get: typeof fetch = (...a) => fetch(...a)): Promise<ArrayBuffer> {
  for (let i = 0; ; i++) {
    try {
      return await unpack(await read(url, get));
    } catch (e) {
      if ((e as { gone?: boolean }).gone || i >= AGAIN.length) throw e;
      await new Promise((f) => setTimeout(f, AGAIN[i]));
    }
  }
}

async function unpack(b: ArrayBuffer): Promise<ArrayBuffer> {
  const h = new Uint8Array(b, 0, Math.min(2, b.byteLength));
  if (h[0] !== 0x1f || h[1] !== 0x8b) return b;
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

/** `loader.loadAsync` for a packed file */
export async function loadGlb(loader: GLTFLoader, url: string): Promise<GLTF> { return loader.parseAsync(await fetchPacked(url), ''); }

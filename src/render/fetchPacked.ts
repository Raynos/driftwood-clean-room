// The models' files as the built game carries them: the build packs every GLB with gzip (vite.config.ts), under its own
// name, since few hosts pack that type by themselves and it takes a third off them. A file that comes unpacked (the dev
// server) is read as it is. A phone's line drops now and then: each is asked for three times before it counts as lost.

import type { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** waits before the second and the third ask, ms */
const AGAIN = [500, 2000];

export async function fetchPacked(url: string, get: typeof fetch = (...a) => fetch(...a)): Promise<ArrayBuffer> {
  for (let i = 0; ; i++) {
    try {
      const r = await get(url);
      if (!r.ok) throw Object.assign(new Error(`${url}: ${r.status}`), { gone: r.status >= 400 && r.status < 500 && r.status !== 429 });
      return await unpack(await r.arrayBuffer());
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

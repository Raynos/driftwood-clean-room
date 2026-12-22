import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { defineConfig, type Plugin } from 'vite';

// Many agents run dev servers on this machine, so this project owns one port and never drifts onto another's.
// Override with DW_PORT when two checkouts of this game run side by side.
const port = Number(process.env.DW_PORT) || 5391;

/**
 * rapier3d-compat carries its 3 MB of WebAssembly as text inside the script: 4.1 MB to read, half as much again to
 * send, and a copy of it held for as long as the page lives. In the build it is a file of its own, compiled as it
 * comes, asked for by the page itself so that it does not wait for the script. The tests and the dev server read the package as it is.
 */
function physicsApart(): Plugin {
  let file = '', base = '/';
  return {
    name: 'dw-physics-apart', apply: 'build', enforce: 'pre',
    transform(code, id) {
      if (!/rapier3d-compat[\\/]dist[\\/]rapier\.mjs$/.test(id.split('?')[0])) return null;
      const m = /[\w$]+\.toByteArray\("(AGFzb[A-Za-z0-9+/=]+)"\)\.buffer/.exec(code);
      if (!m) { this.warn('the physics is not where it was: it stays inside the script'); return null; }
      const ref = this.emitFile({ type: 'asset', name: 'physics.wasm', source: Buffer.from(m[1], 'base64') });
      return { code: `${code.slice(0, m.index)}import.meta.ROLLUP_FILE_URL_${ref}${code.slice(m.index + m[0].length)}`, map: null };
    },
    configResolved(c) { base = c.base; },
    generateBundle(_o, bundle) { file = Object.keys(bundle).find((f) => /physics.*\.wasm$/.test(f)) ?? ''; },
    transformIndexHtml: { order: 'post', handler: () => (file ? [{ tag: 'link', attrs: { rel: 'preload', as: 'fetch', type: 'application/wasm', crossorigin: '', href: `${base}${file}` }, injectTo: 'head' }] : []) },
  };
}

/**
 * The script in plain letters: one curly quote anywhere makes the browser hold all 3 MB of it at two bytes a letter, for as
 * long as the page lives. In code such a letter stands only in strings, templates and patterns, where its number says the same.
 */
function plainLetters(): Plugin {
  const plain = (s: string): string => s.replace(/[\u0080-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
  return { name: 'dw-plain-letters', apply: 'build', enforce: 'post', generateBundle: { order: 'post', handler(_o, bundle) { for (const f of Object.values(bundle)) if (f.type === 'chunk') f.code = plain(f.code); } } };
}

/** Every model in the build is packed under its own name (src/render/fetchPacked.ts opens it): few hosts pack a GLB, and it takes a third off. */
function modelsPacked(): Plugin {
  let dir = '';
  const pack = (d: string): void => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) pack(p);
      else if (f.endsWith('.glb')) { const b = readFileSync(p), z = gzipSync(b, { level: 9 }); if (b[0] !== 0x1f && z.length < b.length * 0.95) writeFileSync(p, z); }
    }
  };
  return { name: 'dw-models-packed', apply: 'build', configResolved(c) { dir = resolve(c.root, c.build.outDir); }, closeBundle() { pack(dir); } };
}

export default defineConfig({
  plugins: [physicsApart(), plainLetters(), modelsPacked()],
  server: { port, strictPort: true },
  preview: { port: port + 1, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
  test: { environment: 'node', include: ['tests/**/*.test.ts'], testTimeout: 60000 },
} as any);

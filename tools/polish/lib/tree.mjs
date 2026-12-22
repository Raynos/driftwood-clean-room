// The game under test, built: a commit (git archive, never the working tree) or `work`, the working
// tree as it stands. Trees and builds live under tmp/polish/ (git-ignored) and are kept by commit.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
export const TMP = join(REPO, 'tmp/polish');
const git = (...a) => execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8', maxBuffer: 1 << 28 }).trim();

/** { dir, dist, sha, label } for a ref; builds it unless that commit is built already */
export async function treeFor(ref) {
  const work = ref === 'work';
  const sha = git('rev-parse', '--short', work ? 'HEAD' : ref);
  const dirty = work && git('status', '--porcelain', '--', 'src', 'public', 'index.html') !== '';
  const label = work ? `${sha}${dirty ? '+edits' : ''}` : sha;
  const dir = join(TMP, 'trees', work ? 'work' : sha), dist = join(dir, 'dist');
  if (work || !existsSync(join(dist, '__polish/items.js'))) {
    rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
    if (work) for (const f of ['src', 'public', 'index.html', 'package.json', 'tsconfig.json', 'vite.config.ts', 'tools/bots', 'tools/media']) cpSync(join(REPO, f), join(dir, f), { recursive: true });
    else execFileSync('sh', ['-c', `git -C "${REPO}" archive "${sha}" | tar -x -C "${dir}"`]);
    symlinkSync(join(REPO, 'node_modules'), join(dir, 'node_modules'));
    const vite = await import(pathToFileURL(join(REPO, 'node_modules/vite/dist/node/index.js')).href);
    await vite.build({ root: dir, logLevel: 'error', build: { outDir: dist, emptyOutDir: true, ...(process.env.DW_NAMES ? { minify: false } : {}) } }); // (DW_NAMES=1: function names kept, for a profile)
    // two of the game's own modules by name, for the bots (the build has no module paths)
    await vite.build({ root: dir, configFile: false, publicDir: false, logLevel: 'error', build: { outDir: join(dist, '__polish'), emptyOutDir: true, minify: false, target: 'es2022', lib: { entry: { items: join(dir, 'src/data/items.ts'), roster: join(dir, 'src/data/roster.ts') }, formats: ['es'] } } });
    if (!existsSync(join(dist, '__polish/items.js'))) writeFileSync(join(dist, '__polish/items.js'), 'export {}');
  }
  return { dir, dist, sha, label };
}

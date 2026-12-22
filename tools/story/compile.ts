// Turns the plain-text script (src/story/script/*.txt) into src/story/lines.gen.ts.
//
//   npx tsx tools/story/compile.ts            write it
//   npx tsx tools/story/compile.ts --check    fail if it is out of date
//   npx tsx tools/story/compile.ts --cues     print {id, who, say, cue} as JSON, for the voice tool
//
// The format is described at the top of main.txt. A line's id is its block and its number in it.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { emit, merge } from './format';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = join(root, 'src/story/script');
const out = join(root, 'src/story/lines.gen.ts');

{
  const all = merge(readdirSync(dir).filter((n) => n.endsWith('.txt')).sort().map((n) => [n, readFileSync(join(dir, n), 'utf8')] as const));
  if (process.argv.includes('--cues')) {
    console.log(JSON.stringify([...all.values()].flat(), null, 1));
  } else {
    const text = emit(all);
    let old = '';
    try { old = readFileSync(out, 'utf8'); } catch { /* first run */ }
    if (process.argv.includes('--check')) {
      if (old !== text) { console.error('src/story/lines.gen.ts is out of date: run npx tsx tools/story/compile.ts'); process.exit(1); }
    } else {
      writeFileSync(out, text);
      const lines = [...all.values()].flat();
      console.log(`${all.size} blocks, ${lines.length} lines, ${lines.reduce((n, l) => n + l.say.split(/\s+/).length, 0)} words`);
    }
  }
}

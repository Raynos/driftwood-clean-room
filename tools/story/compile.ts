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

export interface Cue { id: string; who: string; say: string; cue: string }

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = join(root, 'src/story/script');
const out = join(root, 'src/story/lines.gen.ts');

export function parse(text: string, file: string): Map<string, Cue[]> {
  const blocks = new Map<string, Cue[]>();
  let cur: Cue[] | null = null, name = '';
  text.split('\n').forEach((raw, i) => {
    const l = raw.trim(), at = `${file}:${i + 1}`;
    if (!l || l.startsWith('#')) return;
    const b = /^== ([a-z0-9_.]+)$/i.exec(l);
    if (b) {
      name = b[1];
      if (blocks.has(name)) throw new Error(`${at}: block ${name} is there twice`);
      blocks.set(name, cur = []);
      return;
    }
    const m = /^([a-z]+)(?: \[([^\]]+)\])?: (.+)$/.exec(l);
    if (!m || !cur) throw new Error(`${at}: cannot read "${l}"`);
    cur.push({ id: `${name}.${cur.length + 1}`, who: m[1], cue: m[2] ?? '', say: m[3] });
  });
  return blocks;
}

export function parseAll(): Map<string, Cue[]> {
  const all = new Map<string, Cue[]>();
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.txt')).sort()) {
    for (const [k, v] of parse(readFileSync(join(dir, f), 'utf8'), f)) {
      if (all.has(k)) throw new Error(`${f}: block ${k} is already in another file`);
      all.set(k, v);
    }
  }
  return all;
}

export function emit(all: Map<string, Cue[]>): string {
  const rows = [...all].map(([k, v]) => `  ${JSON.stringify(k)}: [${v.map((c) => `[${JSON.stringify(c.who)}, ${JSON.stringify(c.say)}]`).join(', ')}],`);
  return `// Made by tools/story/compile.ts from src/story/script/*.txt. Edit those, not this.\n\nexport const RAW = {\n${rows.join('\n')}\n} as const satisfies Record<string, readonly (readonly [string, string])[]>;\n`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const all = parseAll();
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

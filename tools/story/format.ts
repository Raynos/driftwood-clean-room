// The script's format, and the module it becomes. Pure, so the tests can use it too.

export interface Cue { id: string; who: string; say: string; cue: string }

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

/** every file's blocks, in file order */
export function merge(files: readonly (readonly [name: string, text: string])[]): Map<string, Cue[]> {
  const all = new Map<string, Cue[]>();
  for (const [f, text] of files) for (const [k, v] of parse(text, f)) {
    if (all.has(k)) throw new Error(`${f}: block ${k} is already in another file`);
    all.set(k, v);
  }
  return all;
}

export function emit(all: Map<string, Cue[]>): string {
  const rows = [...all].map(([k, v]) => `  ${JSON.stringify(k)}: [${v.map((c) => `[${JSON.stringify(c.who)}, ${JSON.stringify(c.say)}]`).join(', ')}],`);
  return `// Made by tools/story/compile.ts from src/story/script/*.txt. Edit those, not this.\n\nexport const RAW = {\n${rows.join('\n')}\n} as const satisfies Record<string, readonly (readonly [string, string])[]>;\n`;
}

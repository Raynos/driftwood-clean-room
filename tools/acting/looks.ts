// The face each line of the script is said with, read off its stage direction ("[small, not angry]") into
// src/story/looks.gen.ts, so nobody grins through a sad line.   npx tsx tools/acting/looks.ts [--check]
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..'), out = join(root, 'src/story/looks.gen.ts');
/** the first that fits, by what the direction says first */
const RULES: readonly (readonly [string, RegExp])[] = [
  ['grin', /grin|cheek|delight|gleef|triumph|thrill|whoop|joy|proud|laugh|excit|bright|beaming|showman|merry|cackl|sly|smug|teas|jok/],
  ['worry', /afraid|fright|scared|terrif|worr|uneas|nervous|wary|dread|panic|pant|breathless|out of breath|urgent|anxious|guilt|helpless|confus|puzzl|trying|shak|tremb|crack|whisper|hush|chatter|strain/],
  ['sad', /sad|sorrow|small|hurt|quiet|tired|weary|lonely|hoarse|thick|grief|cry|tears|gone|broken|regret|ashamed|soft|low|plain|tender|not joking/],
  ['stern', /sharp|hard|firm|stern|cold|fierce|angry|flat|dry|grim|serious|solemn|growl|brac|bold|squar|command|suspicious|gruff|blunt|deadpan|annoy|cross/],
  ['surprise', /awe|wonder|surpris|stunn|startl|gasp|astonish|amaz|stopping|disbeliev|curious|thrown|realis/],
  ['smile', /warm|gentle|kind|fond|cheer|content|bliss|light|calm|pleas|easy|friendly|happy|dream|hope/],
];
type L = { id: string; cue?: string };
const lines = JSON.parse(execFileSync('npx', ['tsx', join(root, 'tools/story/compile.ts'), '--cues'], { cwd: root, maxBuffer: 1e8 }).toString()) as L[];
const by: Record<string, string[]> = {};
for (const l of lines) {
  const cue = (l.cue ?? '').toLowerCase(); let best = '', at = Infinity;
  for (const [f, r] of RULES) { const m = r.exec(cue); if (m && m.index < at) { at = m.index; best = f; } }
  if (best) (by[best] ??= []).push(l.id);
}
const text = `// Made by tools/acting/looks.ts from the stage directions in src/story/script/*.txt. Edit those, not this.\n\nexport const LOOKS: Readonly<Record<string, string>> = {\n${Object.entries(by).map(([f, ids]) => `  ${f}: '${ids.join(' ')}',`).join('\n')}\n};\n`;
if (process.argv.includes('--check')) { if (readFileSync(out, 'utf8') !== text) { console.error('src/story/looks.gen.ts is out of date: run npx tsx tools/acting/looks.ts'); process.exit(1); } } else { writeFileSync(out, text); console.log(Object.entries(by).map(([f, i]) => `${f} ${i.length}`).join(', '), 'of', lines.length); }

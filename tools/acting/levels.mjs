#!/usr/bin/env node
// How loud each recorded line is (EBU R128, by ffmpeg), and the gain that sits it with its neighbours.
//   node tools/acting/levels.mjs            measure public/voice and write public/voice/levels.json
//   node tools/acting/levels.mjs --report   measure and print only
// A shout stays louder than a whisper: a line is moved most of the way to the middle, not all of it, and one brought up
// only so far that the limiter at the end of the chain (audio/engine.ts) has little to do.
import { execFile } from 'node:child_process';
import { readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile), dir = join(resolve(import.meta.dirname, '../..'), 'public/voice');
/** where the middle is (LUFS), how much of the way a line is moved, the most it may move (dB), the ceiling for one brought up (dBFS) */
const MID = -17, PULL = 0.75, MOST = 9, CEIL = 2;
const files = readdirSync(dir).filter((f) => f.endsWith('.m4a')), got = [];
const next = async () => {
  for (let f; (f = files.pop());) {
    const { stderr } = await run('ffmpeg', ['-nostats', '-hide_banner', '-i', join(dir, f), '-af', 'ebur128=peak=sample', '-f', 'null', '-'], { maxBuffer: 1e8 });
    const end = stderr.slice(stderr.lastIndexOf('Summary:')), I = +/I:\s+(-?[\d.]+)/.exec(end)?.[1], P = +/Peak:\s+(-?[\d.]+)/.exec(end)?.[1];
    got.push({ id: f.slice(0, -4), I, P });
  }
};
await Promise.all([0, 1, 2, 3].map(next));
got.sort((a, b) => (a.id < b.id ? -1 : 1));
const gain = {};
for (const g of got) {
  // (too short to be measured: left alone)
  const want = Number.isFinite(g.I) && g.I > -60 ? Math.max(-MOST, Math.min(MOST, (MID - g.I) * PULL)) : 0;
  g.db = want > 0 ? Math.max(0, Math.min(want, CEIL - g.P)) : want; g.to = g.I + g.db;
  if (Math.abs(g.db) >= 0.5) gain[g.id] = +(10 ** (g.db / 20)).toFixed(2);
}
const sum = (k) => { const v = got.map((g) => g[k]).filter(Number.isFinite).sort((a, b) => a - b), q = (p) => v[Math.floor(p * (v.length - 1))].toFixed(1); return `min ${q(0)}  5% ${q(0.05)}  middle ${q(0.5)}  95% ${q(0.95)}  max ${q(1)}`; };
const blocks = new Map(); for (const g of got) { const b = g.id.replace(/\.\d+$/, ''); blocks.set(b, [...(blocks.get(b) ?? []), g]); }
const gap = (k) => { const v = [...blocks].filter(([, l]) => l.length > 1).map(([b, l]) => [b, Math.max(...l.map((g) => g[k])) - Math.min(...l.map((g) => g[k]))]).sort((a, b) => b[1] - a[1]); return `worst ${v.slice(0, 4).map(([b, d]) => `${b} ${d.toFixed(1)}`).join(', ')}; over 6 dB: ${v.filter((x) => x[1] > 6).length} of ${v.length}`; };
console.log(`${got.length} lines, LUFS\n as recorded: ${sum('I')}\n   within one exchange: ${gap('I')}\n as played:   ${sum('to')}\n   within one exchange: ${gap('to')}\n highest peak as recorded: ${Math.max(...got.map((g) => g.P)).toFixed(1)} dBFS; lines moved: ${Object.keys(gain).length}; held by their peak: ${got.filter((g) => g.db < (MID - g.I) * PULL - 0.5 && g.I < MID).length}`);
if (!process.argv.includes('--report')) writeFileSync(join(dir, 'levels.json'), JSON.stringify(gain));

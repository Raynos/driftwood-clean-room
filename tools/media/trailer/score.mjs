#!/usr/bin/env node
// The soundtrack of an edit made of recordings: pieces of the game's own music
// (`track`) and its own spoken lines (`voices`) in cuts.json, laid on one clock.
// The music steps back while somebody speaks. make.mjs runs it in place of
// render.mjs when the edit has a `track`.
//
//   node tools/media/trailer/score.mjs <edit> <out.wav>
//
//   track   [{ file, from, at, until, out, gain }]  seconds; `out` is its fade at the end
//   hush    [from, until, gain]                     the sea, far off, where the music has stopped
//   voices  [{ line, at, from, to, gain }]          a line id of public/voice, all of it or from..to
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '../../..');
const [id, out] = process.argv.slice(2);
const cuts = JSON.parse(readFileSync(join(HERE, 'cuts.json'), 'utf8')), e = cuts.edits[id];
if (!e?.track || !out) { console.error('usage: score.mjs <edit with a track> <out.wav>'); process.exit(2); }
const LEN = (e.beats * 60) / (e.bpm || cuts.bpm), inputs = [], graph = [];
let count = 0;
// (cut as it is read: a trim inside the graph loses the delay that comes after it)
const lay = (file, from, secs, chain, at, name) => {
  inputs.push('-ss', String(from), '-t', String(secs), '-i', join(ROOT, file));
  graph.push(`[${count++}:a]aresample=48000,aformat=channel_layouts=stereo,asetpts=N/SR/TB,${chain},adelay=${Math.round(at * 1000)}:all=1,apad=whole_dur=${LEN},atrim=end=${LEN}[${name}]`);
};
const mix = (names, to) => graph.push(`${names.map((n) => `[${n}]`).join('')}amix=inputs=${names.length}:normalize=0:duration=longest[${to}]`);
e.track.forEach((t, i) => {
  const d = t.until - t.at;
  lay(t.file, t.from, d, `volume=${t.gain ?? 1},afade=t=in:d=0.02,afade=t=out:st=${d - (t.out ?? 0.1)}:d=${t.out ?? 0.1}`, t.at, `m${i}`);
});
(e.voices || []).forEach((v, i) => {
  const a = v.from ?? 0, to = v.to ?? 60;
  lay(`public/voice/${v.line}.m4a`, a, to - a, `afade=t=in:d=0.012,volume=${1.5 * (v.gain ?? 1)}`, v.at, `v${i}`);
});
// `hush` [from, until, gain]: the sea, far off, under a place where the music has stopped (dead silence sounds like a fault)
if (e.hush) {
  const [a, b, g] = e.hush, d = b - a;
  inputs.push('-f', 'lavfi', '-t', String(d), '-i', 'anoisesrc=c=brown:a=1:r=48000:seed=5');
  graph.push(`[${count++}:a]aformat=channel_layouts=stereo,asetpts=N/SR/TB,lowpass=f=420,highpass=f=50,volume=${g},afade=t=in:d=0.5,afade=t=out:st=${d - 0.3}:d=0.3,adelay=${Math.round(a * 1000)}:all=1,apad=whole_dur=${LEN},atrim=end=${LEN}[hush]`);
}
mix([...e.track.map((_, i) => `m${i}`), ...(e.hush ? ['hush'] : [])], 'music');
if (e.voices?.length) {
  mix(e.voices.map((_, i) => `v${i}`), 'say0');
  graph.push('[say0]asplit[say][key]', '[music][key]sidechaincompress=threshold=0.03:ratio=5:attack=30:release=350[bed]', '[bed][say]amix=inputs=2:normalize=0,alimiter=limit=0.89:level=false[a]');
} else graph.push('[music]anull[a]');
execFileSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', graph.join(';'), '-map', '[a]', '-t', String(LEN), '-c:a', 'pcm_s16le', out], { stdio: 'inherit' });
console.log(`${out}: ${LEN} s, ${e.track.length} pieces of music, ${e.voices?.length ?? 0} lines`);

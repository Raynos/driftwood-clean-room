// What people do while they speak: the clips are there, the faces come from the script, and Kit's hands suit his words.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { faceOf, handsOf } from '../src/game/shots/talk';
import { LOOKS } from '../src/story/looks.gen';
import { RAW } from '../src/story/lines.gen';

const clipsIn = (f: string): string[] => { const b = readFileSync(f), n = b.readUInt32LE(12); return (JSON.parse(b.subarray(20, 20 + n).toString()).extras.clips as { name: string }[]).map((a) => a.name); };

describe('acting', () => {
  it('every clip a scene or a talk asks of Kit is in his file', () => {
    const have = clipsIn('public/chars/hero.clips.glb');
    for (const c of ['plead', 'take_crown', 'by_her', 'floor_moves', 'wall', 'gasp', 'hug', 'nod', 'shrug', 'talk']) expect(have, c).toContain(c);
  });
  it('a face is known only for lines there are, and the file is up to date with the script', () => {
    const ids = Object.values(LOOKS).flatMap((l) => l.split(' ')), raw = RAW as unknown as Record<string, unknown[]>;
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) { const i = id.lastIndexOf('.'); expect(raw[id.slice(0, i)]?.[+id.slice(i + 1) - 1], id).toBeTruthy(); }
    execFileSync('npx', ['tsx', 'tools/acting/looks.ts', '--check'], { stdio: 'pipe' });
  }, 60_000);
  it('his hands are still in a sad line, nod to a word and shrug at a puzzle', () => {
    expect(handsOf('You gave me a coconut.', 'sad')).toBeNull();
    expect(handsOf('Right.', null)).toBe('nod');
    expect(handsOf('Where did it go?', null)).toBe('shrug');
    expect(handsOf('I climbed all of it, and there was nobody there at all.', null)).toBe('talk');
    expect(faceOf('no.such.line')).toBeNull();
  });
});

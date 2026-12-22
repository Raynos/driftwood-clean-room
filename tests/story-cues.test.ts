// The script in play: every line has a moment, each is said once, and one voice speaks at a time.
import { describe, expect, it } from 'vitest';
import { block, blockIds, WHO } from '../src/story';
import { CUES, type CueFacts, cueId, dueCues } from '../src/story/cues';
import { Speaker, type VoiceSink } from '../src/story/speaker';
import { MAIN_QUESTS } from '../src/sim/quests/content/main';
import { SIDE_QUESTS } from '../src/sim/quests/content/side';
import { NPCS } from '../src/sim/quests/content/npcs';
import { BOTTLES, COLLECTIBLES } from '../src/sim/quests/content/collectibles';

const QUESTS = [...MAIN_QUESTS, ...SIDE_QUESTS];
import { INTERACTABLES } from '../src/sim/quests/content/interactables';
import { emit, merge } from '../tools/story/format';
import compiled from '../src/story/lines.gen.ts?raw';

const files = Object.entries(import.meta.glob('../src/story/script/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>).sort(([a], [b]) => (a < b ? -1 : 1));

const world = (over: Partial<CueFacts> = {}): CueFacts => ({ quest: () => null, flag: () => false, near: () => Infinity, used: () => 0, mode: 'ground', y: 3, gull: Infinity, ...over });

describe('the script', () => {
  it('is compiled: lines.gen.ts is what the text says', () => {
    expect(files.length).toBeGreaterThan(0);
    expect(compiled).toBe(emit(merge(files)));
  });
  it('gives every line to somebody who has a name', () => {
    for (const id of blockIds()) for (const l of block(id)) expect(WHO[l.who], `${l.id}: ${l.who}`).toBeDefined();
  });
  it('says every line: each block is a quest conversation, a cue, or the ending', () => {
    const spoken = new Set<string>();
    for (const n of NPCS) for (const p of [...n.idle, ...(n.night ?? []), ...(n.after ?? []).map((a) => a.lines)]) for (const l of p) if (typeof l !== 'string') spoken.add(l.id);
    for (const b of BOTTLES) spoken.add(b.data!.voice as string);
    for (const q of QUESTS) {
      for (const p of Object.values(q.text)) for (const l of p ?? []) if (typeof l !== 'string') spoken.add(l.id);
      for (const s of q.steps) for (const o of s.objectives) if (o.kind === 'talk') for (const l of o.lines) if (typeof l !== 'string') spoken.add(l.id);
    }
    for (const c of CUES) block(c.block).slice((c.lines?.[0] ?? 1) - 1, c.lines?.[1]).forEach((l) => spoken.add(l.id));
    // these two wait for their cutscenes
    const later = new Set(['mq01.scene', 'ending.scene']);
    const silent = blockIds().filter((b) => !later.has(b)).flatMap((b) => block(b)).filter((l) => !spoken.has(l.id)).map((l) => l.id);
    expect(silent).toEqual([]);
  });
  it('cues name real quests, steps and things, and no two share a name', () => {
    for (const c of CUES) {
      if (c.at) { const q = QUESTS.find((x) => x.id === c.at![0])!; expect(q, c.at[0]).toBeDefined(); if (typeof c.at[1] === 'number') expect(c.at[1], cueId(c)).toBeLessThan(q.steps.length); }
      const use = c.on?.startsWith('use:') ? c.on.slice(4) : null;
      if (use) expect([...INTERACTABLES, ...COLLECTIBLES].some((i) => i.id === use), use).toBe(true);
      expect(c.on || c.at || c.if, cueId(c)).toBeTruthy();
    }
    expect(new Set(CUES.map(cueId)).size).toBe(CUES.length);
  });
});

describe('cues', () => {
  it('fire at their moment, and only once a save', () => {
    const flags = new Set<string>();
    const f = world({ quest: (id) => (id === 'mq01_ashore' ? 1 : null), flag: (x) => flags.has(x) });
    expect(dueCues(f, new Set())).toEqual([]);
    const due = dueCues(f, new Set(['hurt']));
    expect(due.map(cueId)).toEqual(['said:mq01.bark.crabs:2']);
    due.forEach((c) => flags.add(cueId(c)));
    expect(dueCues(f, new Set(['hurt']))).toEqual([]);
  });
});

describe('the speaker', () => {
  const sink = (secs: number | null) => { const log: string[] = []; const s: VoiceSink = { play: (id) => { log.push(id); return secs; }, stop: () => { log.push('stop'); }, warm: () => {} }; return { s, log }; };
  const run = (sp: Speaker, secs: number, held = false) => { for (let t = 0; t < secs; t += 0.05) sp.step(0.05, held); };

  it('says one line at a time, in order', () => {
    const { s, log } = sink(1), sp = new Speaker(s), lines = block('mq01.bark.ambush');
    sp.say(lines);
    run(sp, 0.1);
    expect(sp.now).toBe(lines[0]);
    run(sp, 5);
    expect(log).toEqual(lines.map((l) => l.id));
    expect(sp.now).toBeNull();
    expect(sp.talking).toBe(false);
  });
  it('shows a line long enough to read when there is no recording', () => {
    const { s } = sink(null), sp = new Speaker(s);
    sp.say([block('mq04.offer')[0]]);
    run(sp, 5);
    expect(sp.now).not.toBeNull();
    run(sp, 6);
    expect(sp.now).toBeNull();
  });
  it('gives way to a conversation, and does not pick the interrupted exchange up again', () => {
    const { s, log } = sink(1), sp = new Speaker(s);
    sp.say(block('mq01.bark.ambush'));
    run(sp, 0.2);
    sp.dialog('mq01.talk.1');
    expect(sp.now).toBeNull();
    expect(log.slice(-2)).toEqual(['stop', 'mq01.talk.1']);
    run(sp, 2);
    sp.dialog(null);
    run(sp, 3);
    expect(log.filter((x) => x.startsWith('mq01.bark'))).toEqual(['mq01.bark.ambush.1']);
  });
  it('waits for a menu to close, and drops what has gone stale behind a long exchange', () => {
    const { s, log } = sink(4), sp = new Speaker(s);
    sp.say(block('mq13.bark.wall'));
    sp.say(block('mq01.bark.crabs').slice(0, 1));
    run(sp, 3, true);
    expect(log).toEqual([]);
    run(sp, 40);
    expect(log).toEqual(block('mq13.bark.wall').map((l) => l.id));
  });
});

// The zone channel's rules (src/game/life/director.ts).

import { describe, expect, it } from 'vitest';
import { Director, EVENT_GAP, FIRST, MAX_GAP, MIN_GAP, REPEAT, REPLY_MAX, REPLY_MIN, type DirWorld, type Speaker } from '../src/game/life/director';
import { LINES, TO_YOU } from '../src/game/life/lines';
import { SAILORS } from '../src/game/life/people';

const sailors = (): Speaker[] => SAILORS.map((s, i) => ({ id: s.id, name: s.name, level: s.level, cls: s.cls, x: -70 + i * 20, z: 100 + i * 5, doing: (['sail', 'fish', 'fire', 'shop', 'fight', 'sail', 'walk', 'rest'] as const)[i] }));
const folk = (): Speaker[] => [
  { id: 'nana', name: 'Nana Koa', folk: true, x: -71, z: 101 },
  { id: 'pip', name: 'Pip', folk: true, x: -66, z: 99 },
];
const world = (o: Partial<DirWorld> = {}): DirWorld => ({ level: 3, hx: -70, hz: 103, night: false, deep: false, speakers: [...sailors(), ...folk()], ...o });

/** run the director for `secs` at 10 Hz, calling `each` every tick */
function run(d: Director, secs: number, w: DirWorld, each?: (t: number) => void, from = 0) {
  const said = [];
  for (let t = from; t <= from + secs; t = Math.round((t + 0.1) * 10) / 10) { each?.(t); said.push(...d.tick(t, w)); }
  return said;
}

describe('the zone channel', () => {
  it('has at least 150 lines in its book, each with words', () => {
    expect(LINES.length).toBeGreaterThanOrEqual(150);
    for (const l of LINES) expect(l.text.length).toBeGreaterThan(3);
  });

  it('speaks first at about 14 s, then idles every 30 to 90 s', () => {
    const d = new Director(3);
    const said = run(d, 1800, world());
    expect(said[0].at).toBeCloseTo(FIRST, 0);
    for (let i = 1; i < said.length; i++) {
      const gap = said[i].at - said[i - 1].at;
      expect(gap).toBeGreaterThanOrEqual(MIN_GAP - 0.01);
      expect(gap).toBeLessThanOrEqual(MAX_GAP + 5.2); // +5: a look again when nothing fits
    }
    expect(said.length).toBeGreaterThan(1800 / MAX_GAP);
  });

  it('never says the same words twice within ten minutes, over two hours of play', () => {
    const d = new Director(11);
    const w = world();
    const events = ['tideLow', 'tideHigh', 'night', 'dawn', 'storm', 'stormEnd'] as const;
    const said = run(d, 7200, w, (t) => { if (t % 97 === 0) d.heard({ topic: events[(t / 97) % events.length], vars: { site: 'the open sea' } }, t); });
    const last = new Map<string, number>();
    for (const l of said) {
      const prev = last.get(l.text);
      if (prev !== undefined) expect(l.at - prev).toBeGreaterThanOrEqual(REPEAT);
      last.set(l.text, l.at);
    }
  });

  it('never lets anyone speak twice in a row', () => {
    const d = new Director(5);
    const w = world();
    const said = run(d, 3600, w, (t) => {
      if (t % 41 === 0) d.heard({ topic: 'sailorDing', who: 'kaia', vars: { level: '6' } }, t);
      if (t % 53 === 0) d.heard({ topic: 'greet', who: 'kaia' }, t);
    });
    for (let i = 1; i < said.length; i++) expect(said[i].who).not.toBe(said[i - 1].who);
  });

  it('nobody welcomes the hero to a place already left, or hails them from behind', () => {
    const at = (secs: number, hx: number, deep = false) => {
      const d = new Director(5), w = world(), out: string[] = [];
      run(d, 20, w); // somebody has just spoken, so the welcome waits its turn
      d.heard({ topic: 'discover', vars: { place: 'Turtle Rock' }, here: { r: 19, x: -70, z: 103, deep: false } }, 20.1);
      d.heard({ topic: 'greet', who: 'kaia', here: { r: 25 } }, 20.1);
      w.hx = hx; w.deep = deep;
      for (const l of run(d, secs, w, undefined, 20.1)) out.push(l.topic);
      return out;
    };
    expect(at(40, -70)).toContain('discover');
    expect(at(40, 60)).not.toContain('discover');
    expect(at(40, 60)).not.toContain('greet');
    expect(at(40, -70, true)).not.toContain('discover'); // the same spot on the chart, a sea below
  });

  it('nobody says a line that names them', () => {
    const d = new Director(9);
    const said = run(d, 3600, world());
    for (const l of said) {
      const first = l.name.replace(/^Old /, '').split(' ')[0];
      expect(l.text.includes(first)).toBe(false);
    }
  });

  it('reacts to the hero levelling up within a few seconds, and the line is meant for them', () => {
    const d = new Director(2);
    const w = world();
    run(d, 20, w);
    d.heard({ topic: 'ding', vars: { level: '4' } }, 21);
    const said = run(d, 15, w, undefined, 21);
    const grats = said.find((l) => l.topic === 'ding');
    expect(grats).toBeTruthy();
    expect(grats!.at - 21).toBeLessThanOrEqual(EVENT_GAP + 0.2);
    expect(grats!.text).toContain('4');
    expect(grats!.toYou).toBe(true);
  });

  it('drops a reaction it could not speak while it was fresh', () => {
    const d = new Director(4);
    const w = world({ speakers: [] });
    d.heard({ topic: 'tideLow' }, 20);
    run(d, 60, w, undefined, 20);
    const w2 = world();
    const said = run(d, 5, w2, undefined, 81);
    expect(said.some((l) => l.topic === 'tideLow')).toBe(false);
  });

  it('counts unread only for lines meant for the hero', () => {
    const d = new Director(8);
    const w = world();
    const said = run(d, 600, w);
    expect(said.every((l) => !l.toYou)).toBe(true);
    expect(d.unread).toBe(0);
    d.heard({ topic: 'boss', vars: { boss: 'Old Pincer' } }, 601);
    run(d, 15, w, undefined, 601);
    expect(d.unread).toBe(1);
    d.markRead();
    expect(d.unread).toBe(0);
    for (const t of TO_YOU) expect(['boss', 'ding', 'death', 'discover', 'greet', 'questDone', 'hapWon', 'freed', 'fitted']).toContain(t);
  });

  it('answers a quick reply in 1.2 to 3.5 s, from whoever spoke to the hero', () => {
    const d = new Director(6);
    const w = world();
    run(d, 20, w);
    d.heard({ topic: 'greet', who: 'nell' }, 21);
    const g = run(d, 12, w, undefined, 21).find((l) => l.topic === 'greet')!;
    expect(g.who).toBe('nell');
    for (const id of ['wave', 'thanks', 'where', 'hand', 'news', 'joke'] as const) {
      const t0 = g.at + 5 + ['wave', 'thanks', 'where', 'hand', 'news', 'joke'].indexOf(id) * 6;
      const mine = d.ask(id, t0, w, { name: 'Lighthouse Rock', x: -125, z: -115 });
      expect(mine.mine).toBe(true);
      const reply = run(d, 5, w, undefined, t0).find((l) => l.topic === 'reply')!;
      expect(reply).toBeTruthy();
      expect(reply.who).toBe('nell');
      expect(reply.at - t0).toBeGreaterThanOrEqual(REPLY_MIN - 0.1);
      expect(reply.at - t0).toBeLessThanOrEqual(REPLY_MAX + 0.1);
      expect(reply.toYou).toBe(true);
      expect(reply.text).not.toMatch(/\{\w+\}/);
    }
  });

  it('with nobody addressing the hero, the nearest sailor answers', () => {
    const d = new Director(6);
    const w = world({ hx: -10, hz: 125 });
    d.ask('wave', 1, w);
    const reply = run(d, 5, w, undefined, 1).find((l) => l.topic === 'reply')!;
    const near = [...w.speakers].filter((s) => !s.folk).sort((a, b) => Math.hypot(a.x + 10, a.z - 125) - Math.hypot(b.x + 10, b.z - 125))[0];
    expect(reply.who).toBe(near.id);
  });

  it('keeps a ledger of loot and sand dollars, folding repeats', () => {
    const d = new Director(1);
    d.note('+3 sand dollars', 'gold', 10);
    d.note('Crab Shell', 'loot', 11);
    d.note('Crab Shell', 'loot', 12);
    d.note('-400 sand dollars: Broad Sail', 'spend', 30);
    expect(d.ledger.map((l) => l.text)).toEqual(['+3 sand dollars', 'Crab Shell ×2', '-400 sand dollars: Broad Sail']);
  });

  it('fills every template it speaks', () => {
    const d = new Director(12);
    const w = world();
    const said = run(d, 3600, w, (t) => {
      if (t % 60 === 0) d.heard({ topic: 'hapStart', vars: { hap: 'Ghost Tide', site: 'the Driftwood beach' } }, t);
      if (t % 77 === 0) d.heard({ topic: 'rare', vars: { rare: 'Sand Scuttler', place: 'Twin Palms' } }, t);
      if (t % 91 === 0) d.heard({ topic: 'discover', vars: { place: 'Stiltwick' } }, t);
    });
    for (const l of said) expect(l.text).not.toMatch(/\{\w+\}/);
  });
});

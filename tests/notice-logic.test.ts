import { describe, expect, it } from 'vitest';
import { GAP, HEAD_SECS, NoticeQueue, TOAST_SECS, keyOf } from '../src/ui/notice-logic';

const calm = { fight: false, busy: false };
const fight = { fight: true, busy: false };
/** run the queue for `secs` in 0.05 s steps, noting each new line put up */
function run(q: NoticeQueue, secs: number, f = calm): string[] {
  const seen: string[] = [];
  let rev = q.rev;
  for (let t = 0; t < secs; t += 0.05) {
    q.tick(0.05, f);
    if (q.rev !== rev) { rev = q.rev; if (q.cur) seen.push(q.cur.count > 1 ? `${q.cur.text} x${q.cur.count}` : q.cur.text); }
  }
  return seen;
}

describe('one notice lane', () => {
  it('shows one thing at a time, an ordinary toast for 2.5 s', () => {
    const q = new NoticeQueue();
    q.toast('The roots are moving');
    q.toast('Bryony sells boar treats at the stable');
    q.tick(0.01, calm);
    expect(q.cur?.text).toBe('The roots are moving');
    expect(q.waiting).toBe(1);
    run(q, TOAST_SECS + GAP + 0.1);
    expect(q.cur?.text).toBe('Bryony sells boar treats at the stable');
  });

  it('goes by priority: a warning, then a headline, then a quest line, then news', () => {
    const q = new NoticeQueue();
    q.toast('a bit of news');
    q.toast('Wren wants a word', 'quest');
    q.head('Discovered', 'The Archery Green');
    q.toast('The beacon is going out!', 'warn');
    expect(run(q, 20)).toEqual(['The beacon is going out!', 'The Archery Green']);
  });

  it('collapses repeats into one line with a count', () => {
    const q = new NoticeQueue();
    for (let i = 0; i < 3; i++) q.toast('Snuffer put out the Ford Brazier!', 'warn');
    q.tick(0.01, calm);
    expect(q.cur?.count).toBe(3);
    expect(q.waiting).toBe(0);
    // and again while it is up
    q.toast('Snuffer put out the Ford Brazier!', 'warn');
    expect(q.cur?.count).toBe(4);
  });

  it('updates a ticking count in place', () => {
    const q = new NoticeQueue();
    q.toast('Wave 1 of 5', 'warn');
    q.tick(0.01, calm);
    const rev = q.rev;
    q.toast('Wave 2 of 5', 'warn');
    expect(q.cur?.text).toBe('Wave 2 of 5');
    expect(q.cur?.count).toBe(1);
    expect(q.rev).toBeGreaterThan(rev);
    expect(keyOf('Wave 2 of 5')).toBe(keyOf('Wave 3 of 5'));
  });

  it('turns rewards in a fight into quiet feed lines, and holds a headline for a fight about to end', () => {
    const q = new NoticeQueue();
    q.tick(0.01, fight);
    q.toast('+3 Honey Cake', 'loot');
    q.head('Level up', 'Level 4');
    run(q, 2, fight);
    expect(q.cur).toBe(null);
    expect(q.feed.map((l) => l.text)).toEqual(['+3 Honey Cake']);
    expect(run(q, 1, calm)).toEqual(['Level 4']);
  });

  it('nothing comes up more than three seconds late: after a long fight a headline is a quiet line, not a parade', () => {
    const q = new NoticeQueue();
    q.tick(0.01, fight);
    q.head('Discovered', 'Skull Cove'); q.head('Level up', 'Level 5', '', { gold: true });
    run(q, 12, fight);
    expect(run(q, 10, calm)).toEqual([]);
    expect(q.takeFeed().map((l) => l.text).sort()).toEqual(['Discovered: Skull Cove', 'Level 5']);
    expect(q.takeFeed()).toEqual([]);
  });

  it('a place, a title and a level at once share one card, the level the big line; one that comes while it is up joins it', () => {
    const q = new NoticeQueue();
    q.head('Discovered', 'Skull Cove'); q.head('Title Earned', 'Crab Rangoon’d'); q.head('Level up', 'Level 5', '', { gold: true });
    q.tick(0.05, calm);
    expect(q.cur?.text).toBe('Level 5');
    expect(q.cur?.also).toEqual(['Discovered: Skull Cove', 'Title Earned: Crab Rangoon’d']);
    run(q, 1);
    q.head('Main Quest', 'The Dark Lamp');
    expect(q.cur?.also).toContain('Main Quest: The Dark Lamp');
    expect(q.waiting).toBe(0);
    // and a level takes the big line from a place that is up
    const p = new NoticeQueue();
    p.head('Discovered', 'Skull Cove'); p.tick(0.05, calm);
    p.head('Level up', 'Level 5', '', { gold: true });
    expect([p.cur?.text, p.cur?.also]).toEqual(['Level 5', ['Discovered: Skull Cove']]);
  });

  it('a tip steps aside for a headline', () => {
    const q = new NoticeQueue();
    q.tick(0.01, calm); q.tip('Look', 'Move the mouse.');
    q.head('Discovered', 'Skull Cove');
    q.tick(0.05, calm);
    expect(q.cur?.text).toBe('Skull Cove');
  });

  it('lets a warning and the fight’s own headline through in a fight', () => {
    const q = new NoticeQueue();
    q.tick(0.01, fight);
    q.head('Ram of the High Pass', 'The Bellwether', '', { fight: true });
    expect(run(q, 0.2, fight)).toEqual(['The Bellwether']);
  });

  it('steps a calm line aside when a fight starts', () => {
    const q = new NoticeQueue();
    q.toast('A rope lift swings free below you', 'good');
    q.tick(0.01, calm);
    expect(q.cur).not.toBe(null);
    run(q, 1, fight);
    expect(q.cur).toBe(null);
  });

  it('drops a line that only repeats a headline', () => {
    const q = new NoticeQueue();
    q.head('Level up', 'Level 2');
    q.toast('Level 2!', 'good');
    expect(run(q, 10)).toEqual(['Level 2']);
  });

  it('holds an ordinary toast its full 2.5 s with others waiting, and lets a headline run', () => {
    const q = new NoticeQueue();
    q.toast('one'); q.toast('two'); q.toast('three');
    q.tick(0.01, calm);
    // (a playtester saw queued coffer lines push each other off after 1.4 s)
    run(q, TOAST_SECS - 0.15);
    expect(q.cur?.text).toBe('one');
    const seen = run(q, 6);
    expect(seen).toEqual(['two']); // (the third would have come up five seconds late: a quiet line instead)
    expect(q.feed.map((l) => l.text)).toContain('three');
    const h = new NoticeQueue();
    h.head('A wonder', 'The Glowworm Sky'); h.toast('news');
    h.tick(0.01, calm);
    run(h, HEAD_SECS - 0.3);
    expect(h.cur?.text).toBe('The Glowworm Sky');
  });

  it('shows nothing while a window or a talk is up, then carries on', () => {
    const q = new NoticeQueue();
    q.head('Discovered', 'The Moss Shrine');
    run(q, 3, { fight: false, busy: true });
    expect(q.cur).toBe(null);
    expect(run(q, 1)).toEqual(['The Moss Shrine']);
  });

  it('gives a tip the lane only when it is quiet', () => {
    const q = new NoticeQueue();
    q.toast('news');
    q.tick(0.01, calm);
    expect(q.tip('Roll', 'Shift rolls you out of a blow.')).toBe(false);
    run(q, 4);
    expect(q.tip('Roll', 'Shift rolls you out of a blow.')).toBe(true);
    expect(q.cur?.kind).toBe('tip');
  });

  it('keeps a short queue and sends the least to the feed', () => {
    const q = new NoticeQueue();
    q.toast('W', 'warn'); q.tick(0.01, calm);
    for (let i = 0; i < 7; i++) q.toast(`news item ${String.fromCharCode(97 + i)}`);
    expect(q.waiting).toBe(4);
    expect(q.feed.length).toBe(3);
  });
});

describe('headlines small on repeat (Driftwood)', () => {
  it('a second headline of the same kind within a minute is small; a new kind is not', () => {
    const q = new NoticeQueue();
    q.head('Discovered', 'Twin Palms', 'Two palms, one hammock.');
    run(q, 5);
    q.head('Discovered', 'Halo Atoll');
    q.tick(0.05, calm);
    expect(q.cur?.text).toBe('Halo Atoll');
    expect(q.cur?.minor).toBe(true);
    expect(q.cur!.secs).toBeLessThanOrEqual(TOAST_SECS);
    run(q, 5);
    q.head('Main Quest', 'The Dark Lamp');
    q.tick(0.05, calm);
    expect(q.cur?.minor).toBe(false);
  });
  it('the same headline again, even much later, is small', () => {
    const q = new NoticeQueue();
    q.head('Quest Complete', 'Washed Ashore');
    run(q, 5);
    run(q, 120);
    q.head('Quest Complete', 'Washed Ashore');
    q.tick(0.05, calm);
    expect(q.cur?.minor).toBe(true);
  });
});

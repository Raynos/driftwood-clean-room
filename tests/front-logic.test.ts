import { describe, expect, it } from 'vitest';
import { dropParam, firstLine, holdFor, readSecs, frontNext, frontQuery, isFresh, LOAD_STAGES, LoadProgress, nextIndex, playTime, readFront, saveCard, savedAgo, type FrontFacts } from '../src/front/front-logic';
import { LORE } from '../src/front/lore';
import { BAY, Stones } from '../src/front/stones';

const F = (o: Partial<FrontFacts> = {}): FrontFacts => ({ hasSave: false, direct: false, sail: false, ...o });

describe('front door states', () => {
  it('loading ends at the title, in play for ?nt, in the sail-in after New game', () => {
    expect(frontNext('loading', 'loaded', F())).toBe('title');
    expect(frontNext('loading', 'loaded', F({ direct: true }))).toBe('play');
    expect(frontNext('loading', 'loaded', F({ sail: true }))).toBe('sailin');
    expect(frontNext('loading', 'continue', F())).toBe('loading');
  });
  it('continue plays a save; with none the hero sails in', () => {
    expect(frontNext('title', 'continue', F({ hasSave: true }))).toBe('play');
    expect(frontNext('title', 'continue', F())).toBe('sailin');
  });
  it('new game over a save asks first; yes reloads, no goes back', () => {
    expect(frontNext('title', 'new', F({ hasSave: true }))).toBe('confirm');
    expect(frontNext('title', 'new', F())).toBe('sailin');
    expect(frontNext('confirm', 'yes', F({ hasSave: true }))).toBe('loading');
    expect(frontNext('confirm', 'no', F({ hasSave: true }))).toBe('title');
  });
  it('the sail-in ends when it lands or is skipped; Save & Quit returns to the title', () => {
    expect(frontNext('sailin', 'skip', F())).toBe('play');
    expect(frontNext('sailin', 'arrived', F())).toBe('play');
    expect(frontNext('sailin', 'quit', F())).toBe('sailin');
    expect(frontNext('play', 'quit', F())).toBe('title');
    // the ending's "Start a new game" erases and reloads; nowhere else listens to it
    expect(frontNext('play', 'again', F())).toBe('loading');
    expect(frontNext('title', 'again', F())).toBe('title');
    expect(frontNext('play', 'continue', F())).toBe('play');
  });
  it('reads the page switches the tools depend on', () => {
    expect(frontQuery('?nt&touch')).toEqual({ direct: true, sail: false, bake: false, fresh: false });
    expect(frontQuery('?new')).toMatchObject({ fresh: true, direct: false });
    expect(frontQuery('?sail').sail).toBe(true);
    expect(frontQuery('?bake=1').bake).toBe(true);
    expect(dropParam('?sail&touch', 'sail')).toBe('?touch');
    expect(dropParam('?sail', 'sail')).toBe('');
    expect(dropParam('?tier=phone&sail', 'sail')).toBe('?tier=phone');
  });
});

describe('load progress', () => {
  it('stage weights add up to one', () => {
    expect(LOAD_STAGES.reduce((a, s) => a + s.weight, 0)).toBeCloseTo(1, 6);
  });
  it('moves forward only, creeps inside a stage, never reaches 1 until finished', () => {
    const p = new LoadProgress(0);
    const a = p.fraction(0);
    const b = p.fraction(500);
    expect(b).toBeGreaterThan(a);
    p.start('islands', 600);
    const c = p.fraction(600);
    expect(c).toBeGreaterThanOrEqual(LOAD_STAGES[0].weight + LOAD_STAGES[1].weight - 1e-9);
    p.start('tide', 700); // a stage already passed changes nothing
    expect(p.stage).toBe('islands');
    expect(p.fraction(700)).toBeGreaterThanOrEqual(c);
    p.start('lamps', 800);
    expect(p.fraction(1e7)).toBeLessThan(1);
    expect(p.status(0)).toBe(2);
    expect(p.status(LOAD_STAGES.length - 1)).toBe(1);
    p.finish();
    expect(p.fraction(1e7)).toBe(1);
    expect(p.label).toBe('Ready to sail');
  });
});

describe('the save card', () => {
  it('says play time in words', () => {
    expect(playTime(12)).toBe('under a minute');
    expect(playTime(14 * 60 + 5)).toBe('14 min');
    expect(playTime(2 * 3600 + 5 * 60)).toBe('2 h 05 min');
  });
  it('says when it was saved', () => {
    const now = 1e12;
    expect(savedAgo(now - 10e3, now)).toBe('just now');
    expect(savedAgo(now - 5 * 60e3, now)).toBe('5 min ago');
    expect(savedAgo(now - 3 * 3600e3, now)).toBe('3 h ago');
    expect(savedAgo(now - 30 * 3600e3, now)).toBe('yesterday');
    expect(savedAgo(now - 4 * 86400e3, now)).toBe('4 days ago');
  });
  it('names the level, the main quest, the place and the time played', () => {
    const c = saveCard({ level: 7, quest: { name: 'Low Tide at the Marigold', n: 4, of: 13, step: 'Ring a tide bell' }, place: 'Lighthouse Rock', playSecs: 3900, savedAt: null }, 0);
    expect(c.level).toBe('7');
    expect(c.title).toBe('Low Tide at the Marigold');
    expect(c.chapter).toBe('Chapter 4 of 13');
    expect(c.meta).toBe('Lighthouse Rock · 1 h 05 min played');
    expect(c.story).toBeCloseTo(3 / 13);
    expect(saveCard({ level: 20, quest: null, place: 'Castaway Camp', playSecs: 0, savedAt: null }, 0).story).toBe(1);
  });
  it('a fresh beach has nothing to continue', () => {
    expect(isFresh(1, 0, 'active')).toBe(true);
    expect(isFresh(1, 1, 'active')).toBe(false);
    expect(isFresh(2, 0, 'active')).toBe(false);
  });
  it('reads the play clock safely', () => {
    expect(readFront(null).play).toBe(0);
    expect(readFront('{"play":42}').play).toBe(42);
    expect(readFront('not json').play).toBe(0);
    expect(readFront('{"play":-3}').play).toBe(0);
  });
  it('rotates tips without repeating', () => {
    expect(nextIndex(0, 3)).toBe(1);
    expect(nextIndex(2, 3)).toBe(0);
    expect(nextIndex(0, 1)).toBe(0);
  });
});

describe('skipping stones', () => {
  /** run until the stone lands in the water, then wait `late` seconds and tap */
  const run = (s: Stones, late: number | null, maxSkips = 60) => {
    s.tap();
    for (let i = 0; i < 20000 && s.phase !== 'sunk' && s.phase !== 'shore' && s.skips < maxSkips; i++) {
      const was = s.phase;
      s.step(1 / 240);
      if (late !== null && was === 'fly' && s.phase === 'dip') { let t = 0; while (t < late && s.phase === 'dip') { s.step(1 / 240); t += 1 / 240; } if (s.phase === 'dip') s.tap(); }
    }
    return s;
  };
  it('a stone never tapped plops with no skips', () => {
    const s = run(new Stones(), null);
    expect(s.phase).toBe('sunk');
    expect(s.skips).toBe(0);
    expect(s.call).toBe('late');
  });
  it('perfect taps skip it across the bay; good ones less far', () => {
    const p = run(new Stones(), 0.01);
    expect(p.skips).toBeGreaterThanOrEqual(6);
    const g = run(new Stones(), 0.08);
    expect(g.skips).toBeGreaterThan(0);
    expect(g.skips).toBeLessThan(p.skips);
  });
  it('too late sinks it, a tap just before the touch counts', () => {
    const s = run(new Stones(), 0.2);
    expect(s.skips).toBe(0);
    const e = new Stones();
    e.tap();
    while (e.phase === 'fly') {
      // tap 0.05 s before it would land
      const tLand = (e.vy + Math.sqrt(e.vy * e.vy + 2 * 26 * e.y)) / 26;
      if (tLand < 0.05 && e.y > 0) { e.tap(); break; }
      e.step(1 / 240);
    }
    for (let i = 0; i < 100 && e.skips === 0 && e.phase !== 'sunk'; i++) e.step(1 / 240);
    expect(e.skips).toBe(1);
  });
  it('tapping over and over fumbles the stone', () => {
    const s = new Stones();
    s.tap();
    for (let i = 0; i < 4000 && s.phase !== 'sunk' && s.phase !== 'shore'; i++) { s.step(1 / 240); if (i % 5 === 0) s.tap(); }
    expect(s.phase).toBe('sunk');
    expect(s.skips).toBeLessThan(2);
    expect(s.call).toBe('early');
  });
  it('keeps the best and starts again on a tap after the plop', () => {
    const s = run(new Stones(3), 0.01);
    expect(s.best).toBeGreaterThanOrEqual(Math.max(3, s.skips));
    for (let i = 0; i < 400; i++) s.step(1 / 240);
    s.tap();
    expect(s.phase).toBe('fly');
    expect(s.skips).toBe(0);
    expect(s.x).toBeLessThan(BAY / 2);
  });
});

describe('the line on the loading screen (review U2)', () => {
  it('opens on a tip that is read in under five seconds, whichever it picks', () => {
    for (let r = 0; r < 1; r += 0.05) { const [k, t] = LORE[firstLine(LORE, r)]; expect(k).toBe('Tip'); expect(readSecs(t)).toBeLessThan(4.6); }
    expect(new Set([0, 0.4, 0.8].map((r) => firstLine(LORE, r))).size).toBeGreaterThan(1);
  });
  it('a warm load waits for its reader, a cold one does not, and no wait is long', () => {
    const t = LORE[firstLine(LORE, 0)][1];
    expect(1.5 + holdFor(t, 1.5)).toBeGreaterThanOrEqual(readSecs(t) - 0.01);
    expect(holdFor(t, 8)).toBe(0);
    expect(holdFor('word '.repeat(60), 0)).toBeLessThanOrEqual(3.5);
  });
});

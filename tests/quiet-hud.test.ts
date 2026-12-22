import { describe, expect, it } from 'vitest';
import { chipLine, inMiddle, tidePill, tideState, tideWords, LINGER, NEWS, overlaps, PLACE_SHOW, QUEST_OPEN, restCount, restShow, type RestFacts } from '../src/ui/quiet';
import { readTips, tipStep, tipText, type TipFacts, type TipId } from '../src/ui/tips';

const rest = (o: Partial<RestFacts> = {}): RestFacts => ({
  fight: false, hp: 100, hpMax: 100, sinceHp: Infinity, sinceXp: Infinity, sinceMoney: Infinity, sinceQuest: Infinity, sincePlace: Infinity, breath: false, desktop: false, ...o,
});

describe('a HUD that rests', () => {
  it('at rest a phone shows the minimap, one quest chip, the menu and the thumbs: four things', () => {
    const s = restShow(rest());
    expect(s).toEqual({ plate: false, money: false, breath: false, tracker: 'line', place: false });
    expect(restCount(s, true)).toBe(4);
  });
  it('health comes up in a fight and lingers a little after', () => {
    expect(restShow(rest({ fight: true })).plate).toBe(true);
    expect(restShow(rest({ sinceHp: LINGER - 0.1 })).plate).toBe(true);
    expect(restShow(rest({ sinceHp: LINGER + 0.1 })).plate).toBe(false);
  });
  it('a badly hurt hero keeps the plate; a scratched one walks on with a clean page', () => {
    expect(restShow(rest({ hp: 20 })).plate).toBe(true);
    expect(restShow(rest({ hp: 90 })).plate).toBe(false);
  });
  it('experience and sand dollars are news for a few seconds', () => {
    expect(restShow(rest({ sinceXp: 1 })).plate).toBe(true);
    expect(restShow(rest({ sinceMoney: 1 })).money).toBe(true);
    expect(restShow(rest({ sinceMoney: NEWS + 1 })).money).toBe(false);
  });
  it('breath shows while it is spent', () => {
    const s = restShow(rest({ breath: true }));
    expect(s.breath && s.plate).toBe(true);
  });
  it('the tracker opens to the card when the quest moves, not in a fight', () => {
    expect(restShow(rest({ sinceQuest: 1 })).tracker).toBe('card');
    expect(restShow(rest({ sinceQuest: QUEST_OPEN + 1 })).tracker).toBe('line');
    expect(restShow(rest({ sinceQuest: 1, fight: true })).tracker).toBe('line');
  });
  it('the place name shows on arrival; a desktop keeps its full HUD', () => {
    expect(restShow(rest({ sincePlace: 1 })).place).toBe(true);
    expect(restShow(rest({ sincePlace: PLACE_SHOW + 1 })).place).toBe(false);
    const d = restShow(rest({ desktop: true }));
    expect(d.plate && d.money && d.place).toBe(true);
  });
  it('the chip is the first objective not done, with its count', () => {
    const q = { step: 'Gather what Nana needs', objectives: [{ text: 'Driftwood planks', done: true, have: 3, need: 3 }, { text: 'Sailcloth', done: false, have: 0, need: 1 }] };
    expect(chipLine(q)).toBe('Sailcloth');
    expect(chipLine({ step: 'x', objectives: [{ text: 'Sand Scuttlers', done: false, have: 5, need: 4 }] })).toBe('Sand Scuttlers 4/4');
    expect(chipLine({ step: 'Talk to Nana', objectives: [] })).toBe('Talk to Nana');
  });
  it('finds overlaps and boxes in the middle', () => {
    const a = { id: 'a', x: 0, y: 0, w: 50, h: 50 }, b = { id: 'b', x: 40, y: 40, w: 50, h: 50 }, c = { id: 'c', x: 60, y: 0, w: 10, h: 10 };
    expect(overlaps([a, b, c])).toEqual([['a', 'b']]);
    expect(inMiddle([a, { id: 'm', x: 190, y: 400, w: 20, h: 20 }], 402, 874)).toEqual(['m']);
  });
});

const tf = (o: Partial<TipFacts> = {}): TipFacts => ({
  touch: true, since: 0, walked: 0, looked: false, prompt: null, fight: false, dodged: false, ranged: null, drawn: false, boatFar: false, sailed: false, swimming: false, swum: false, ...o,
});

describe('tips once', () => {
  it('walk comes first, a moment in; a player who walks never sees it', () => {
    expect(tipStep(new Set(), tf({ since: 1 })).due).toBe(null);
    expect(tipStep(new Set(), tf({ since: 3 })).due).toBe('move');
    const r = tipStep(new Set(), tf({ since: 3, walked: 5 }));
    expect(r.retire).toContain('move');
    expect(r.due).not.toBe('move');
  });
  it('a retired tip never comes back', () => {
    expect(tipStep(new Set<TipId>(['move']), tf({ since: 3 })).due).toBe(null);
  });
  it('in a fight only the roll may speak', () => {
    expect(tipStep(new Set<TipId>(['move', 'look']), tf({ fight: true, ranged: 'harpoon', prompt: 'talk' })).due).toBe('dodge');
    expect(tipStep(new Set<TipId>(['move', 'look', 'dodge']), tf({ fight: true, ranged: 'harpoon' })).due).toBe(null);
  });
  it('the whistle when the boat is far; sailing retires it', () => {
    expect(tipStep(new Set<TipId>(['move', 'look']), tf({ boatFar: true })).due).toBe('whistle');
    expect(tipStep(new Set<TipId>(['move', 'look']), tf({ boatFar: true, sailed: true })).retire).toContain('whistle');
  });
  it('speaks the device: thumbs on a phone, keys on a desk', () => {
    expect(tipText('dodge', { touch: true, ranged: null }).text).toMatch(/arrow/);
    expect(tipText('dodge', { touch: false, ranged: null }).text).toMatch(/<b>C<\/b>/);
    expect(tipText('ranged', { touch: true, ranged: 'flintlock' }).text).toMatch(/flintlock/);
  });
  it('reads the retired set safely', () => {
    expect([...readTips('["move","nope","look"]')]).toEqual(['move', 'look']);
    expect(readTips('garbage').size).toBe(0);
    expect(readTips(null).size).toBe(0);
  });
});

describe('the tide gauge', () => {
  it('names the tide from its phase', () => {
    expect(tideState(0.1)).toBe('high');
    expect(tideState(0.3)).toBe('ebbing');
    expect(tideState(0.5)).toBe('low');
    expect(tideState(0.62)).toBe('flooding');
    expect(tideState(0.9)).toBe('high');
  });
  it('gives a clock to low water at high tide', () => {
    expect(tideWords(0.1, 130)).toEqual({ word: 'High tide', arrow: '●', eta: 'low in 2:10' });
    // the pill: high water falls in so long; low water comes back in so long
    expect(tidePill(0.1, 130, 0)).toEqual({ arrow: '▼', clock: '2:10' });
    expect(tidePill(0.5, 0, 48)).toEqual({ arrow: '▲', clock: '0:48' });
    expect(tidePill(0.62, 300, 0)).toEqual({ arrow: '▲', clock: '' });
    expect(tideWords(0.3, 20).arrow).toBe('▼');
    expect(tideWords(0.3, 20).eta).toBe('');
  });
});

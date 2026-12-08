import { describe, expect, it } from 'vitest';
import { KIT } from '../src/game/combat/kit';
import { kitFor, kitRows } from '../src/ui/frames';
import { attackName, buffRow, castOf, escTop, killLine, partyRows, shortTime, xpLine, type EscFacts } from '../src/ui/frames';

describe('the MMO frames', () => {
  it('a foe winding up a blow fills the cast bar to the moment it lands, named', () => {
    expect(castOf({ ai: 'chase', atk: null, atkT: 0 })).toBeNull();
    const c = castOf({ ai: 'windup', atk: { id: 'claw_swipe', windup: 0.8 }, atkT: 0.2 })!;
    expect(c.label).toBe('Claw Swipe');
    expect(c.k).toBeCloseTo(0.25);
    expect(c.danger).toBe(false);
    expect(castOf({ ai: 'windup', atk: { id: 'slam', windup: 0.8 }, atkT: 0.7 })!.danger).toBe(true);
    expect(castOf({ ai: 'windup', atk: { id: 'slam', windup: 0.8 }, atkT: 5 })!.k).toBe(1);
    expect(attackName('tailSweep')).toBe('Tail Sweep');
  });

  it('the death screen names the blow: the foe and its move, else what the world did (playtest 2, #8)', () => {
    expect(killLine('Rainbow Jelly', 'belly_flop', 'blunt')).toBe("Rainbow Jelly's Belly Flop took you down.");
    expect(killLine('Sand Scuttler', null, 'slash')).toBe('Sand Scuttler took you down.');
    expect(killLine(null, null, 'fall')).toBe('A long fall took you down.');
    expect(killLine(null, null, 'blunt')).toBe('Something took you down.');
  });

  it('the buff row: timed boons soonest-ending first, then harms, then the hero\'s states', () => {
    const row = buffRow(
      [{ id: 'a', name: 'Fizz', icon: 'fizz', remaining: 90, duration: 120 }, { id: 'b', name: 'Glow', icon: 'lamp', remaining: 10, duration: 60 }],
      { safe: true, breath: 0.4, low: true, night: false },
    );
    expect(row.map((c) => c.id)).toEqual(['b', 'a', 'breath', 'low', 'safe']);
    expect(row[0].time).toBe('10s'); expect(row[1].time).toBe('2m');
    expect(row[1].k).toBeCloseTo(0.75);
    expect(row.find((c) => c.id === 'safe')!.kind).toBe('state');
    expect(buffRow([], { safe: false, breath: null, low: false, night: true })).toEqual([]);
    expect(shortTime(4000)).toBe('2h');
  });

  it('the crew frame shows the nearest few in reach', () => {
    const m = (id: string, dist: number) => ({ id, name: id, level: 3, cls: 'Diver', hp: 1, dist });
    expect(partyRows([m('far', 90), m('b', 20), m('a', 5), m('c', 30), m('d', 35), m('e', 39)]).map((x) => x.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(partyRows([])).toEqual([]);
  });

  it('the experience bar reads the level and the way to the next', () => {
    expect(xpLine(3, 50, 200)).toEqual({ k: 0.25, text: 'Level 3 · 50 / 200 XP' });
    expect(xpLine(20, 0, Infinity).k).toBe(1);
  });

  it('Esc does one thing: closes the top thing that is up, else opens the menu', () => {
    const f = (o: Partial<EscFacts>): EscFacts => ({ note: false, panel: false, dialog: false, chat: false, dead: false, cine: false, ...o });
    expect(escTop(f({}))).toBe('menu');
    expect(escTop(f({ panel: true, chat: true }))).toBe('panel');
    expect(escTop(f({ note: true, panel: true }))).toBe('note');
    expect(escTop(f({ dialog: true }))).toBe('dialog');
    expect(escTop(f({ chat: true }))).toBe('chat');
    expect(escTop(f({ dead: true }))).toBe('none');
    expect(escTop(f({ cine: true }))).toBe('none');
  });
});

describe('the journal counts happenings', () => {
  it('from the flags a win or a loss leaves', async () => {
    const { hapRecord } = await import('../src/ui/frames');
    const defs = [{ id: 'ghost_tide', name: 'Ghost Tide' }, { id: 'storm_front', name: 'Storm Front' }];
    const none = hapRecord(defs, () => false);
    expect(none.any).toBe(false); expect(none.wins).toBe(0);
    const F = new Set(['hap_won', 'hap_won:ghost_tide', 'hap_won_1', 'hap_won_2', 'hap_lost', 'hap_lost:storm_front']);
    const r = hapRecord(defs, (f) => F.has(f));
    expect(r.wins).toBe(2); expect(r.any).toBe(true);
    expect(r.rows).toEqual([{ id: 'ghost_tide', name: 'Ghost Tide', won: true, lost: false }, { id: 'storm_front', name: 'Storm Front', won: false, lost: true }]);
  });
});

describe('the crew frame', () => {
  it('shows the sailors a happening called, from afar, and sailors fighting near', async () => {
    const { crewOf } = await import('../src/ui/frames');
    const s = (id: string, x: number, called: boolean, foe: boolean) => ({ def: { id, name: id, cls: 'cutlass' }, level: 5, x, z: 0, called: called ? { name: 'the Ghost Tide' } : null, foe: foe ? { name: 'Lost Sailor' } : null });
    const c = crewOf([s('far', 300, true, false), s('near', 10, true, true), s('idle', 5, false, false), s('brawl', 20, false, true), s('away', 90, false, true)], 0, 0);
    expect(c.map((m) => m.id)).toEqual(['near', 'brawl', 'far']);
    expect(c[0].doing).toBe('fighting Lost Sailor');
    expect(c[2].doing).toBe('on the way to the Ghost Tide');
    expect(crewOf([{ ...s('caught', 5, true, false), held: true }], 0, 0)[0].doing).toBe('caught: free them!');
  });
});

describe('combat text', () => {
  it('a damage number grows with the blow, within bounds', async () => {
    const { dmgScale, AFFIX_NAME } = await import('../src/ui/frames');
    expect(dmgScale(10, 10)).toBeCloseTo(1);
    expect(dmgScale(2, 10)).toBeLessThan(1);
    expect(dmgScale(40, 10)).toBeGreaterThan(1.4);
    expect(dmgScale(1e6, 10)).toBe(1.7);
    expect(dmgScale(0, 10)).toBe(0.8);
    expect(AFFIX_NAME.frenzied).toBe('Frenzied');
  });
});

describe('the kit in the HUD', () => {
  it('lists every ability the hero has now, each with its role: the skill of the weapon in hand and the gun worn', () => {
    const rows = kitRows(KIT, 'drop', 'flintlock');
    expect(rows.map((r) => r.name)).toEqual(['Attack', 'Heavy', 'Roll', 'Roll strike', 'Anchor Drop', 'Twin-Barrel Flintlock']);
    expect(rows.map((r) => r.role)).toEqual(['string', 'finisher', 'defensive', 'gap closer', 'gap closer', 'opener']);
    expect(kitRows(KIT, 'whirl', null).map((r) => r.role)).toEqual(['string', 'finisher', 'defensive', 'gap closer', 'area']);
  });
  it('a button names the ability it fires: aim and fire are the gun, the rest are not in the kit', () => {
    expect(kitFor('heavy', 'whirl', null)).toBe('heavy');
    expect(kitFor('dodge', 'whirl', null)).toBe('roll');
    expect(kitFor('skill', 'storm', null)).toBe('storm');
    expect(kitFor('fire', 'storm', 'blunderbuss')).toBe('blunderbuss');
    expect(kitFor('ranged', 'storm', null)).toBeNull();
    expect(kitFor('jump', 'storm', 'harpoon')).toBeNull();
    for (const b of ['attack', 'heavy', 'dodge', 'skill']) expect(KIT[kitFor(b, 'wave', null)!].role).toBeTruthy();
  });
});

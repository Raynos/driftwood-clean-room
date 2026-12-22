import { describe, expect, it } from 'vitest';
import { canLeave,
  DESK_BAR, MAX_THUMBS, MIN_TARGET, PRIMARY_SHARE, SEATS, clearWidth, SLOTS, STANCES, STANCE_SEATS, barGone, barPick, formFor, gap, hudScale, mirror, seatInMiddle, seatsFor, slotStyle, stanceFor, touchScale,
  type BtnId, type SeatId,
} from '../src/ui/layout';

const ALL = new Set<BtnId>(['attack', 'fire', 'boost', 'dodge', 'jump', 'skill', 'barrel', 'down', 'ranged', 'potion', 'swap', 'whistle', 'dive', 'heavy', 'fire2']);
const VIEWS = { portrait: [402, 874], landscape: [874, 402] } as const;

describe('the slot tables: one system, three forms', () => {
  it('a mouse is the desktop; a touch screen is portrait or landscape by its shape', () => {
    expect(formFor(1440, 900, false)).toBe('desktop');
    expect(formFor(402, 874, true)).toBe('portrait');
    expect(formFor(874, 402, true)).toBe('landscape');
  });

  it('a mouse in a small window gets the compact frames, which fit it; a big one the whole desk', () => {
    for (const [w, h] of [[480, 900], [390, 844], [844, 390], [700, 700], [999, 900]]) {
      expect(formFor(w, h, false), `${w}x${h}`).toBe('compact');
      const s = hudScale(w, h, 'compact'), T = SLOTS.compact;
      // the left column and the minimap (108 px with its rim) fit side by side; the glyph column ends above the bar
      expect((T.lane.x! + T.lane.w! + T.mm.x! + 108) * s, `${w}x${h} across`).toBeLessThanOrEqual(w);
      expect((T.mb.y! + 4 * 45 + T.bar.y! + 64) * s, `${w}x${h} down`).toBeLessThanOrEqual(h);
    }
    for (const [w, h] of [[1000, 620], [1440, 900], [2560, 1300]]) expect(formFor(w, h, false)).toBe('desktop');
  });

  it('astride Skimmer the way down has a button, on the desktop bar and under the thumb (second review #2)', () => {
    expect(barPick(DESK_BAR.find((b) => b.ids.includes('down'))!, 'ride')).toBe('down');
    expect(STANCE_SEATS.ride.skill).toEqual(['down']);
  });
  it('in a fight the phone gives the whistle back at the water with nobody in reach, and only then', () => {
    const at = { x: 30, y: 0.4, z: -120 }, monkey = (d: number, aggro = true, alive = true) => ({ aggro, alive, pos: { x: 30 + d, y: 0.4, z: -120 } });
    const away = { x: 72, z: 73 }, f = { boss: false, over: 0.4, foes: [monkey(12)], at, boat: away };
    expect(canLeave(f)).toBe(true);
    expect(canLeave({ ...f, foes: [monkey(12), monkey(3)] })).toBe(false);
    expect(canLeave({ ...f, foes: [monkey(12), monkey(3, false), monkey(3, true, false)] })).toBe(true);
    expect(canLeave({ ...f, boss: true })).toBe(false);
    expect(canLeave({ ...f, over: 9 })).toBe(false);
    expect(canLeave({ ...f, boat: { x: 36, z: -120 } })).toBe(false);
    const ctx = (avail: BtnId[]) => seatsFor('portrait', 'fight', new Set(avail)).find((p) => p.seat === 'ctx')?.id;
    expect(ctx(['whistle', 'swap'])).toBe('whistle');
    expect(ctx(['swap'])).toBe('swap');
  });

  it('the stance follows the hero: at sea, astride, aiming, swimming, fighting, or exploring', () => {
    expect(stanceFor({ mode: 'sail', aim: false, fight: true })).toBe('sail');
    expect(stanceFor({ mode: 'ride', aim: false, fight: false })).toBe('ride');
    expect(stanceFor({ mode: 'ground', aim: true, fight: true })).toBe('aim');
    expect(stanceFor({ mode: 'swim', aim: false, fight: true })).toBe('swim');
    expect(stanceFor({ mode: 'ground', aim: false, fight: true })).toBe('fight');
    expect(stanceFor({ mode: 'air', aim: false, fight: false })).toBe('explore');
  });

  it('a gun drawn at the tiller or astride has a trigger', () => {
    for (const mode of ['sail', 'ride', 'swim', 'ground']) for (const form of ['portrait', 'landscape'] as const) {
      expect(seatsFor(form, stanceFor({ mode, aim: true, fight: false }), new Set<BtnId>(['fire', 'fire2', 'ranged'])).map((p) => p.id), mode).toContain('fire');
    }
  });
  it('on a small phone on its side the boss bar meets neither the menu nor the map', () => {
    const T = SLOTS.landscape;
    for (const [w, h] of [[568, 320], [640, 360], [667, 375], [740, 360], [844, 390], [932, 430]]) {
      const s = hudScale(w, h, 'landscape'), half = clearWidth(T.boss, w, s) / 2;
      expect(w / 2 + half, `${w}x${h} menu`).toBeLessThan(w - T.mb.x! * s - 4 * 44);
      expect(w / 2 - half, `${w}x${h} map`).toBeGreaterThan((T.mm.x! + 88) * s);
      expect(half * 2, `${w}x${h} wide enough to read`).toBeGreaterThan(170);
      expect(w / 2 + (T.tg.w! * s) / 2, `${w}x${h} target`).toBeLessThan(w - T.mb.x! * s - 4 * 44);
    }
    expect(slotStyle(T.boss).width).toMatch(/^min\(/);
  });

  for (const form of ['portrait', 'landscape'] as const) {
    const [w, h] = VIEWS[form], s = touchScale(w, h);
    describe(form, () => {
      it(`never more than ${MAX_THUMBS} thumb buttons, with or without the prompt`, () => {
        for (const st of STANCES) {
          expect(seatsFor(form, st, ALL).length).toBeLessThanOrEqual(MAX_THUMBS);
          expect(seatsFor(form, st, ALL, true).length).toBeLessThanOrEqual(MAX_THUMBS - 1);
        }
      });

      it('a button keeps one seat in every stance: nothing moves when a fight starts', () => {
        const seatOf = new Map<BtnId, SeatId>();
        for (const st of STANCES) for (const p of seatsFor(form, st, ALL)) {
          const was = seatOf.get(p.id);
          if (was) expect(`${p.id} in ${st}: ${p.seat}`).toBe(`${p.id} in ${st}: ${was}`);
          seatOf.set(p.id, p.seat);
        }
        // explore and fight seat the same buttons in the same places
        const at = (st: 'explore' | 'fight') => Object.fromEntries(seatsFor(form, st, ALL).map((p) => [p.id, [p.x, p.y, p.d]]));
        const ex = at('explore'), fi = at('fight');
        for (const id of Object.keys(fi)) if (ex[id]) expect(ex[id]).toEqual(fi[id]);
      });

      it(`every seat is ${MIN_TARGET} px or more and no two cross (8 px apart at least)`, () => {
        const seats = Object.entries(SEATS[form]) as [SeatId, (typeof SEATS)['portrait']['primary']][];
        for (const [, a] of seats) expect(a.d * s).toBeGreaterThanOrEqual(MIN_TARGET);
        const near = seats.filter(([k]) => k !== 'far');
        for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) {
          expect(gap(near[i][1], near[j][1]), `${near[i][0]} and ${near[j][0]}`).toBeGreaterThanOrEqual(8);
        }
      });

      it('the primary is the biggest seat; in landscape about 18% of the height', () => {
        const P = SEATS[form].primary;
        for (const [k, v] of Object.entries(SEATS[form])) if (k !== 'primary') expect(v.d).toBeLessThan(P.d);
        if (form === 'landscape') expect(Math.abs((P.d * s) / h - PRIMARY_SHARE)).toBeLessThan(0.01);
      });

      it('no seat crosses the clear middle', () => {
        for (const [k, v] of Object.entries(SEATS[form])) expect(seatInMiddle(v, k === 'far', w, h, s), k).toBe(false);
      });
    });
  }

  it('the prompt takes the context seat\'s turn first', () => {
    const with7 = seatsFor('landscape', 'explore', ALL);
    expect(with7.map((p) => p.seat)).toContain('ctx');
    expect(seatsFor('landscape', 'explore', ALL, true).map((p) => p.seat)).not.toContain('ctx');
  });

  it('the context seat takes turns: the bell where it can go down, else the whistle, else the next weapon', () => {
    const ctx = (avail: BtnId[]) => seatsFor('portrait', 'explore', new Set(avail)).find((p) => p.seat === 'ctx')?.id;
    expect(ctx(['dive', 'whistle', 'swap'])).toBe('dive');
    expect(ctx(['whistle', 'swap'])).toBe('whistle');
    expect(ctx(['swap'])).toBe('swap');
    expect(ctx([])).toBeUndefined();
  });

  it('the desktop bar is always whole, in one order, a key on every slot', () => {
    expect(DESK_BAR.length).toBeGreaterThanOrEqual(8);
    for (const slot of DESK_BAR) expect(slot.key).toBeTruthy();
    expect(new Set(DESK_BAR.map((b) => b.key)).size).toBe(DESK_BAR.length);
    expect(barPick(DESK_BAR[0], 'aim')).toBe('fire');
    expect(barPick(DESK_BAR[0], 'sail')).toBe('boost');
    expect(barPick(DESK_BAR[0], 'fight')).toBe('attack');
    // Z rings the bell from the boat, and swims down in the water
    const z = DESK_BAR.find((b) => b.key === 'Z')!;
    expect(barPick(z, 'swim')).toBe('down');
    expect(barPick(z, 'sail')).toBe('dive');
  });

  it('every stance names only seats a form has', () => {
    for (const st of STANCES) for (const k of Object.keys(STANCE_SEATS[st])) expect(SEATS.portrait).toHaveProperty(k);
  });

  it('the left-handed mirror swaps the sides and keeps the numbers; centres stay', () => {
    expect(mirror({ at: 'tl', x: 10, y: 4 }, true)).toEqual({ at: 'tr', x: 10, y: 4 });
    expect(mirror({ at: 'br', x: 3 }, true)).toEqual({ at: 'bl', x: 3 });
    expect(mirror({ at: 'tc', y: 8 }, true)).toEqual({ at: 'tc', y: 8 });
    expect(mirror({ at: 'tl', x: 10 }, false)).toEqual({ at: 'tl', x: 10 });
  });

  it('slot styles hang from the safe-area edges', () => {
    const st = slotStyle({ at: 'tr', x: 16, y: 206, w: 270 });
    expect(st.right).toContain('var(--sr)'); expect(st.top).toContain('206px'); expect(st.left).toBe('auto'); expect(st.width).toContain('270px');
    expect(slotStyle({ at: 'bc', y: 30 }).translate).toBe('-50% 0');
    expect(slotStyle({ at: 'tl', hide: true }).display).toBe('none');
  });

  it('every form places every slot, and the top bands of a phone keep out of the middle', () => {
    for (const f of ['portrait', 'landscape', 'desktop'] as const) for (const k of Object.keys(SLOTS.desktop)) expect(SLOTS[f]).toHaveProperty(k);
    // portrait: the left column's lane starts above 22% of 874 px
    expect(SLOTS.portrait.lane.y!).toBeLessThan(874 * 0.22 - 60);
    // landscape: the lane sits right of the middle (70% of 874 px)
    const L = SLOTS.landscape.lane;
    expect(874 - (L.x! + L.w!) * touchScale(874, 402)).toBeGreaterThanOrEqual(874 * 0.7);
  });
});

describe('the waypoint and the thumbs', () => {
  it('climbs above the buttons it would sit on, and leaves it be elsewhere', async () => {
    const { offThumbs } = await import('../src/ui/layout');
    const jump = { left: 790, top: 220, right: 846, bottom: 276 }, primary = { left: 770, top: 300, right: 844, bottom: 374 };
    expect(offThumbs(820, 250, [jump, primary])).toEqual([820, 190]);
    expect(offThumbs(820, 330, [jump, primary])).toEqual([820, 190]);
    expect(offThumbs(400, 250, [jump, primary])).toEqual([400, 250]);
  });
});

describe('the desktop bar has no dead buttons', () => {
  it('a slot the stance has no use for goes; one that is only waiting stays', () => {
    const atSea = new Set<BtnId>(['boost', 'ranged', 'potion']);
    const left = DESK_BAR.map((s) => barPick(s, 'sail')).filter((id) => !barGone(id, 'sail', atSea));
    expect(left).toEqual(['boost', 'ranged', 'potion']);
    expect(barGone('potion', 'explore', new Set())).toBe(false);
    expect(barGone('barrel', 'explore', new Set())).toBe(true);
  });
});

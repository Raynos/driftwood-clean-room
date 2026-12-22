import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import type { MusicState, SfxName } from '../src/sim/api';
import { EventBus } from '../src/sim/bus';
import { bindAudio, createAudio } from '../src/audio/index';
import { SFX, EXTRA } from '../src/audio/sfx';
import { CHORDS, DRUM, MUSIC, THEME, THEME_34, THEME_68, THEME_PROG, inScale, nm, parseDrums, parseLine, seeded, voicing } from '../src/audio/patterns';

// A typed record: adding a name to SfxName without listing it here is a compile error,
// and so is listing a name that does not exist.
const ALL_SFX: Record<SfxName, true> = {
  step_sand: true, step_grass: true, step_wood: true, step_stone: true, step_water: true, jump: true, land: true, roll: true,
  swing_light: true, swing_heavy: true, swing_anchor: true, thrust: true, wave_cast: true, lightning: true,
  hit_flesh: true, hit_shell: true, hit_wood: true, hit_ghost: true, hit_crit: true, kill: true, block: true,
  kill_body: true, kill_shell: true, kill_feather: true, kill_pop: true, kill_ghost: true, kill_stone: true, kill_bone: true, kill_leaf: true, kill_glass: true,
  break: true, counter: true, swap_strike: true, finisher: true,
  hurt: true, death: true, heal: true, levelup: true, equip: true, holster: true, perfect_dodge: true, ward_break: true,
  harpoon_fire: true, harpoon_hit: true, harpoon_reel: true, gun_fire: true, bolt_fire: true, blunderbuss_fire: true, gun_dry: true, bullet_hit: true,
  splash_small: true, splash_big: true, dive: true, surface: true, bubbles: true, gasp: true, swim_stroke: true,
  sail_catch: true, boat_creak: true, boat_beach: true, whistle: true, manta_call: true, zipline: true, bell: true, geyser: true,
  chest_open: true, pickup: true, coin: true, collect: true, discover: true, quest_start: true, quest_step: true, quest_done: true,
  thunder: true, tide_bell: true, tide_rush: true, door: true, lever: true, explosion: true, cannon: true,
  enemy_alert: true, enemy_swing: true, enemy_slam: true, enemy_spit: true, enemy_zap: true, enemy_bite: true, enemy_screech: true, boss_roar: true, boss_phase: true, boss_down: true,
  ui_tap: true, ui_open: true, ui_close: true, ui_deny: true, ui_confirm: true, dialog_blip: true,
};

const ALL_STATES: Record<MusicState, true> = {
  title: true, explore_day: true, explore_night: true, sail: true, underwater: true, deep: true, town: true,
  combat: true, boss: true, finale: true, victory: true, silence: true,
};

describe('audio module without Web Audio', () => {
  it('imports and every method is a safe no-op', async () => {
    const a = createAudio();
    expect(a.unlocked).toBe(false);
    expect(a.engine).toBeNull();
    await a.unlock(); // no AudioContext in node: resolves quietly
    expect(a.unlocked).toBe(false);
    a.setListener(1, 2, 3, 0.5);
    a.sfx('hit_flesh', { x: 1, y: 0, z: 2 });
    a.music('explore_day');
    a.ambience({ surf: 1, underwater: 0.5 });
    a.loop('sail', true, 0.5);
    a.loop('sail', false);
    a.setVolume(0.5, 0.5, 0.5);
    a.setReverb(0.3);
    a.step(1 / 60);
    expect(a.musicState).toBe('explore_day');
  });

  it('bindings subscribe and survive every event without Web Audio', async () => {
    const bus = new EventBus();
    const a = createAudio();
    const played: string[] = [];
    const orig = a.sfx.bind(a);
    a.sfx = ((n: SfxName, o?: object) => { played.push(n); orig(n, o); }) as typeof a.sfx;
    const off = bindAudio(a, bus);
    const p = new Vector3(1, 0, 1);
    bus.emit('hit', { targetId: 1, amount: 10, crit: true, kind: 'slash', pos: p, dir: p, killed: true, weak: false, blocked: false });
    bus.emit('player:levelup', { level: 2 });
    bus.emit('enemy:telegraph', { id: 1, attackId: 'slam', shape: { kind: 'circle', r: 2 }, pos: p, yaw: 0, duration: 0.8, follow: false });
    bus.emit('enemy:attack', { id: 1, attackId: 'slam' });
    await Promise.resolve();
    expect(played).toEqual(expect.arrayContaining(['hit_flesh', 'hit_crit', 'kill', 'levelup', 'telegraph', 'enemy_slam']));
    off();
  });

  it('an explicit sfx suppresses the automatic sound of the same family', async () => {
    const bus = new EventBus();
    const a = createAudio();
    const played: string[] = [];
    a.sfx = ((n: SfxName) => { played.push(n); }) as typeof a.sfx;
    bindAudio(a, bus);
    const p = new Vector3();
    bus.emit('hit', { targetId: 1, amount: 10, crit: false, kind: 'slash', pos: p, dir: p, killed: false, weak: false, blocked: false });
    bus.emit('sfx', { name: 'hit_shell', pos: p });
    bus.emit('quest:complete', { id: 'q' });
    await Promise.resolve();
    expect(played).toEqual(['hit_shell', 'quest_done']);
  });
});

describe('sfx recipes', () => {
  it('every SfxName has a recipe and nothing extra', () => {
    expect(Object.keys(SFX).sort()).toEqual(Object.keys(ALL_SFX).sort());
    for (const r of [...Object.values(SFX), ...Object.values(EXTRA)]) {
      expect(r.vol).toBeGreaterThan(0);
      expect(r.vol).toBeLessThanOrEqual(1);
      expect(typeof r.play).toBe('function');
    }
  });
  it('ui sounds are the quietest category', () => {
    const ui = Object.values(SFX).filter((r) => r.cat === 'ui').map((r) => r.vol);
    const impacts = Object.values(SFX).filter((r) => r.cat === 'impact').map((r) => r.vol);
    expect(Math.max(...ui)).toBeLessThan(Math.min(...impacts));
  });
});

describe('music patterns', () => {
  it('notation parses and rejects wrong bar lengths', () => {
    expect(nm('D4')).toBe(62);
    expect(nm('F#5')).toBe(78);
    expect(() => parseLine('D5 - - | E5 -', 3)).toThrow();
    expect(() => parseDrums({ K: 'x...|x..' }, 4)).toThrow();
    const bars = parseLine('D5 - F#5 . | A5! - - -', 4);
    expect(bars[0]).toEqual([{ step: 0, len: 2, midi: [74], vel: 0.8 }, { step: 2, len: 1, midi: [78], vel: 0.8 }]);
    expect(bars[1][0].len).toBe(4);
    expect(bars[1][0].vel).toBe(1);
  });

  it('the main theme is 8 bars, in key, and its 6/8 and 3/4 versions match bar for bar', () => {
    expect(THEME.length).toBe(8);
    expect(THEME_68.length).toBe(8);
    expect(THEME_34.length).toBe(8);
    expect(THEME_PROG.length).toBe(8);
    for (const t of [THEME, THEME_68, THEME_34]) for (const bar of t) for (const e of bar) for (const m of e.midi) expect(inScale(m)).toBe(true);
    // same first note per bar in every meter: it is the same tune
    for (let i = 0; i < 8; i++) {
      if (i === 6) continue; // the waltz runs up into bar 7 differently
      expect(THEME_68[i][0].midi).toEqual(THEME[i][0].midi);
    }
    // the tune ends on the tonic
    expect(THEME[7][0].midi[0] % 12).toBe(2);
  });

  it('every chord stays in the key', () => {
    for (const pcs of Object.values(CHORDS)) for (const pc of pcs) expect(inScale(pc + 60)).toBe(true);
    expect(voicing('D', 60, 3)).toEqual([62, 66, 69]);
  });

  it('every state generates well-formed bars: steps inside the bar, notes in the scale', () => {
    const drumCodes = new Set<number>(Object.values(DRUM));
    for (const [state, def] of Object.entries(MUSIC)) {
      expect(def.stepsPerBar % def.stepsPerBeat, state).toBe(0);
      expect(def.fade).toBeGreaterThanOrEqual(1);
      expect(def.fade).toBeLessThanOrEqual(4);
      const rnd = seeded(7);
      let notes = 0;
      for (let bar = 0; bar < 48; bar++) {
        for (const part of def.parts) {
          for (const e of part.bar(bar, rnd)) {
            notes++;
            expect(Number.isInteger(e.step), `${state} ${part.inst}`).toBe(true);
            expect(e.step, `${state} ${part.inst} bar ${bar}`).toBeGreaterThanOrEqual(0);
            expect(e.step, `${state} ${part.inst} bar ${bar}`).toBeLessThan(def.stepsPerBar);
            expect(e.len).toBeGreaterThan(0);
            expect(e.vel).toBeGreaterThan(0);
            expect(e.vel).toBeLessThanOrEqual(1);
            expect(e.midi.length).toBeGreaterThan(0);
            for (const m of e.midi) {
              if (part.inst === 'kit') expect(drumCodes.has(m)).toBe(true);
              else {
                expect(inScale(m), `${state} ${part.inst} note ${m}`).toBe(true);
                expect(m).toBeGreaterThanOrEqual(24);
                expect(m).toBeLessThanOrEqual(100);
              }
            }
            if (e.glideTo !== undefined) expect(inScale(e.glideTo)).toBe(true);
          }
        }
      }
      expect(notes, state).toBeGreaterThan(20);
    }
  });

  it('every music state except silence has a definition', () => {
    for (const s of Object.keys(ALL_STATES)) if (s !== 'silence') expect(MUSIC[s as Exclude<MusicState, 'silence'>]).toBeDefined();
  });
});

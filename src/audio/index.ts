// Driftwood Isle audio: everything synthesised at runtime with Web Audio.
//
//   const audio = createAudio();
//   button.onclick = () => audio.unlock();       // first user gesture (iOS)
//   bindAudio(audio, bus, { combat });           // automatic sounds from sim events
//   each frame: audio.setListener(x, y, z, yaw); audio.step(dt);
//
// Construction is lazy: no AudioContext exists until unlock(). Every method is a safe no-op
// before then and when Web Audio is missing (node, old browsers). Music, ambience, loop and
// volume calls made before unlock are remembered and applied when it happens.

import type { AmbienceParams, AudioApi, MusicState } from '../sim/api';
import { Engine, type SfxOpts } from './engine';
import type { SoundName } from './sfx';

export type { SoundName } from './sfx';

/** AudioApi plus a few optional extras. */
export interface DriftwoodAudio extends AudioApi {
  /** accepts the contract's SfxName plus the engine's extra names ('telegraph', 'hit_weak', 'loot_spill') */
  sfx(name: SoundName, opts?: SfxOpts): void;
  /** extra reverb for caves and halls, 0..1 (the Dry Deep and underwater add their own) */
  setReverb(amount: number): void;
  /** ambience bed volume relative to sfx volume, 0..1 */
  setAmbienceVolume(v: number): void;
  /** the live engine (null before unlock) for debugging */
  readonly engine: Engine | null;
  /** the current music state (as last requested) */
  readonly musicState: MusicState;
}

type AC = typeof AudioContext;

/** Automated browsers (bots, media shoots, playtests: navigator.webdriver) stay silent so no
 *  run ever plays sound on the desk it runs on; `?sound` brings it back for audio checks. */
export function silencedForAutomation(nav: { webdriver?: boolean } | undefined, search: string): boolean {
  return !!nav?.webdriver && !new URLSearchParams(search).has('sound');
}

function audioCtor(): AC | null {
  if (typeof location !== 'undefined' && silencedForAutomation(globalThis.navigator, location.search)) return null;
  const g = globalThis as unknown as { AudioContext?: AC; webkitAudioContext?: AC };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

export function createAudio(): DriftwoodAudio {
  let ctx: AudioContext | null = null;
  let eng: Engine | null = null;
  let unlocking: Promise<void> | null = null;
  let musicState: MusicState = 'silence';
  const amb: Partial<AmbienceParams> = {};
  const loops = new Map<string, number | null>();
  let vol: [number, number, number] = [1, 1, 1];
  let ambVol = 1;
  let verb = 0;
  let listener: [number, number, number, number] = [0, 0, 0, 0];
  let fallback: ReturnType<typeof setInterval> | null = null;
  let lastStep = 0;

  const resume = () => {
    if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {});
  };

  const attachLifecycle = () => {
    if (typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) ctx.suspend().catch(() => {});
      else resume();
    });
    // iOS can interrupt the context (calls, Siri, other apps); any later gesture re-resumes it
    const gesture = () => resume();
    for (const ev of ['touchend', 'pointerdown', 'keydown']) document.addEventListener(ev, gesture, { passive: true, capture: true });
    window.addEventListener('pageshow', () => resume());
  };

  const api: DriftwoodAudio = {
    get unlocked() {
      return !!eng && !!ctx && ctx.state === 'running';
    },
    get engine() {
      return eng;
    },
    get musicState() {
      return musicState;
    },

    unlock(): Promise<void> {
      if (eng && ctx) {
        resume();
        return ctx.state === 'running' ? Promise.resolve() : ctx.resume().catch(() => {});
      }
      if (unlocking) return unlocking;
      const Ctor = audioCtor();
      if (!Ctor) return Promise.resolve();
      try {
        ctx = new Ctor({ latencyHint: 'interactive' });
      } catch {
        try { ctx = new Ctor(); } catch { return Promise.resolve(); }
      }
      const c = ctx;
      // the silent buffer must start inside the gesture for iOS to unlock output
      try {
        const b = c.createBuffer(1, 1, c.sampleRate);
        const s = c.createBufferSource();
        s.buffer = b;
        s.connect(c.destination);
        s.start(0);
      } catch { /* ignore */ }
      const p = c.state === 'running' ? Promise.resolve() : c.resume().catch(() => {});
      eng = new Engine(c);
      eng.setVolume(vol[0], vol[1], vol[2], ambVol);
      eng.setListener(...listener);
      if (verb) eng.setReverb(verb);
      if (Object.keys(amb).length) eng.setAmbience(amb, true);
      if (musicState !== 'silence') eng.setMusic(musicState);
      for (const [id, i] of loops) eng.loop(id, true, i ?? undefined);
      attachLifecycle();
      // coarse fallback so music keeps going if the game loop stalls (menus, loading);
      // it only runs the scheduler, all notes are timed on the audio clock
      fallback = setInterval(() => {
        if (eng && ctx && ctx.state === 'running' && performance.now() - lastStep > 150) eng.pump();
      }, 100);
      unlocking = p.then(() => undefined);
      return unlocking;
    },

    setListener(x, y, z, yaw) {
      listener = [x, y, z, yaw];
      eng?.setListener(x, y, z, yaw);
    },

    sfx(name, opts) {
      if (!eng || !ctx || ctx.state !== 'running') return;
      try { eng.sfx(name, opts); } catch { /* never let a sound break the game */ }
    },

    music(state) {
      musicState = state;
      eng?.setMusic(state);
    },

    ambience(p) {
      Object.assign(amb, p);
      eng?.setAmbience(p);
    },

    loop(id, on, intensity) {
      if (on) loops.set(id, intensity ?? null);
      else loops.delete(id);
      eng?.loop(id, on, intensity);
    },

    setVolume(master, music, sfx) {
      vol = [master, music, sfx];
      eng?.setVolume(master, music, sfx, ambVol);
    },

    setAmbienceVolume(v) {
      ambVol = v;
      eng?.setVolume(vol[0], vol[1], vol[2], ambVol);
    },

    setReverb(amount) {
      verb = amount;
      eng?.setReverb(amount);
    },

    step(dt) {
      if (!eng || !ctx || ctx.state !== 'running') return;
      lastStep = typeof performance !== 'undefined' ? performance.now() : 0;
      eng.step(dt);
    },
  };
  void fallback;
  return api;
}

export { Engine } from './engine';
export { bindAudio } from './bindings';

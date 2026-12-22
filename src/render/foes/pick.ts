// Which clip a creature shows for what the sim says of it, and how far in. No scene, no three: tests run it.

import type { EnemyState } from '../../sim/api';
import type { Clip } from '../chars/clips';

export interface Shown { clip: string; /** where in the clip (s), or -1: let it run */ t: number; blend: number; /** how fast it runs */ rate: number }
const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);

/** Seconds a fallen foe stays before it goes up in a puff (the sim takes the body away at 2.5). */
export const DEATH_SHOW = 2.3;

/** A strike's place in its clip: each stretch (wind-up, blow, recovery) is stretched to the sim's own. */
export function strikeAt(c: Pick<Clip, 'dur' | 'marks'>, atkT: number, wind: number, active: number, recover: number): number {
  const w = c.marks?.wind ?? c.dur * 0.4, h = c.marks?.hit ?? c.dur * 0.55;
  if (atkT < wind) return (atkT / Math.max(wind, 0.01)) * w;
  if (atkT < wind + active) return w + ((atkT - wind) / Math.max(active, 0.01)) * (h - w);
  return h + clamp01((atkT - wind - active) / Math.max(recover, 0.01)) * (c.dur - h);
}

export interface PickOpts { /** the speed (m/s) its moving clip was keyed at, and the speed it starts to be shown from */ moveAt: number; moveFrom: number }

export function pick(e: EnemyState, speed: number, has: (n: string) => boolean, get: (n: string) => Clip | undefined, o: PickOpts): Shown {
  const v = e.vars, sore = (e.boss || e.elite) && e.hp < e.maxHp * 0.5, or = (n: string, m: string): string => (has(n) ? n : m), run = (clip: string, blend = 0.22, rate = 1): Shown => ({ clip, t: -1, blend, rate });
  // (the rest are thrown by the blow and gone within a second: fx/deaths.ts; what the body does on the way is ours)
  if (!e.alive) { const c = get('death'); return { clip: 'death', t: Math.min(c?.dur ?? 1, e.deadT * (e.boss ? (c?.dur ?? 1) / DEATH_SHOW : 1.6)), blend: 0.10, rate: 1 }; }
  if (v.shell && has('tuck')) return run('tuck', 0.2);
  if ((v.intro ?? 0) > 0) { const c = get('enter'); if (c) return v.intro >= 0.995 ? run(or('mourn', 'idle')) : { clip: 'enter', t: (1 - v.intro) * c.dur, blend: 0.12, rate: 1 }; }
  if (v.flip && has('flipped')) return run('flipped', 0.12);
  if (e.ai === 'stagger' && e.sp && has('sp_' + e.sp)) return run('sp_' + e.sp, 0.14);
  if ((v.broken ?? 0) > 0 || e.ai === 'stagger' || e.sp === 'dazed') return run(e.boss || e.elite || (v.broken ?? 0) > 0 || !has('reel') ? 'stagger' : 'reel', 0.16);
  if (v.open && has('stagger')) return run(or('open', 'stagger'), 0.34);
  if (e.atk && (e.ai === 'windup' || e.ai === 'attack' || e.ai === 'recover')) {
    const n = has('atk_' + e.atk.id) ? 'atk_' + e.atk.id : has('atk_' + e.atk.anim) ? 'atk_' + e.atk.anim : '', c = get(n);
    if (c) return { clip: n, t: strikeAt(c, e.atkT, e.atk.windup, e.atk.active, e.atk.recover), blend: e.ai === 'windup' ? 0.14 : 0.05, rate: 1 };
  }
  if (e.sp && has('sp_' + e.sp)) return run('sp_' + e.sp, 0.16);
  if (v.tuck && has('tuck')) return run('tuck', 0.22);
  if (speed > o.moveFrom) return run(sore ? or('moveH', 'move') : 'move', 0.24, Math.max(0.55, Math.min(1.7, speed / o.moveAt)));
  if (e.aggro) return run(sore ? or('idleH', 'guard') : or('guard', 'idle'), 0.26);
  return run('idle', 0.4);
}

// The V3 creatures (tools/blender/foes): which foes have one, and the hand-over from V2's model once its files are here.

import type { EnemyState } from '../../sim/api';
import type { EnemyId } from '../../data/roster';
import { FOES_V3, foeKit } from './load';
import { FoeView, type FoeLook } from './view';
import { HungerView } from './hunger';
export type { FoeView } from './view';

export const FOE_LOOKS: Partial<Record<EnemyId, FoeLook>> = {
  pearlWarden: { file: 'warden', height: 2.3, reach: 6, inkTo: 34, ink: 0.028, moveAt: 5, moveFrom: 1.6, swims: true, flare: ['pearlSparks', 'pearlNova', 'undertow'], rest: 9 },
  oldHunger: { file: 'hunger', height: 4, reach: 12, inkTo: 170, ink: 0.15, moveAt: 9, moveFrom: 99, swims: true, near: 500, flare: ['whirl', 'charge', 'ink', 'call'] },
  sandCrab: { file: 'sandcrab', height: 0.95, reach: 1.5, inkTo: 22, ink: 0.013, moveAt: 1.7, moveFrom: 0.35, near: 60, sides: true, rest: 6 },
  puddleJelly: { file: 'puddlejelly', height: 1.05, reach: 1.7, inkTo: 22, ink: 0.013, moveAt: 1.8, moveFrom: 0.3, near: 60, rest: 5 },
  biscuitGull: { file: 'biscuitgull', height: 0.55, reach: 1.7, inkTo: 26, ink: 0.012, moveAt: 5, moveFrom: 1.5, near: 70, swims: true, lift: 0.3 },
  lanternJelly: { file: 'lanternjelly', height: 0.9, reach: 1.7, inkTo: 26, ink: 0.013, moveAt: 1.2, moveFrom: 0.4, near: 60, swims: true, flare: ['pulse'] },
  reefEel: { file: 'reefeel', height: 0.5, reach: 2.6, inkTo: 26, ink: 0.013, moveAt: 2.2, moveFrom: 0.5, near: 60, swims: true },
  barnacleBruiser: { file: 'bruiser', height: 1.55, reach: 2.6, inkTo: 26, ink: 0.018, moveAt: 1.7, moveFrom: 0.3, near: 70, sides: true },
  oldPincer: { file: 'pincer', height: 2.1, reach: 3.4, inkTo: 30, ink: 0.022, moveAt: 2.2, moveFrom: 0.4, sides: true },
  emberTyrant: { file: 'tyrant', height: 3.0, reach: 5, inkTo: 38, ink: 0.026, moveAt: 1.9, moveFrom: 0.4, sides: true, flare: ['volley', 'eruption'] },
  cinderCrab: { file: 'cinder', height: 1.05, reach: 2, inkTo: 24, ink: 0.015, moveAt: 1.7, moveFrom: 0.3, near: 60, sides: true, flare: ['glob'] },
  glowCrawler: { file: 'crawler', height: 1.4, reach: 2.4, inkTo: 24, ink: 0.015, moveAt: 1.6, moveFrom: 0.3, near: 60, sides: true, flare: ['acid'] },
  hollowStalker: { file: 'stalker', height: 1.8, reach: 2.8, inkTo: 26, ink: 0.015, moveAt: 1.9, moveFrom: 0.3, near: 65, sides: true, flare: ['web'] },
  hollowMother: { file: 'mother', height: 3.4, reach: 5, inkTo: 38, ink: 0.024, moveAt: 2.6, moveFrom: 0.4, sides: true, flare: ['lure', 'web'] },
  mossKing: { file: 'greatmaw', height: 3.2, reach: 7, inkTo: 38, ink: 0.026, moveAt: 1, moveFrom: 99, flare: ['seeds', 'thorns'], rest: 9 },
  galeRider: { file: 'rider', height: 2.2, reach: 5, inkTo: 60, ink: 0.026, moveAt: 8, moveFrom: 2, swims: true, lift: 0.3, near: 200, flare: ['bolts', 'gale'] },
  ashHawk: { file: 'hawk', height: 0.9, reach: 2.2, inkTo: 34, ink: 0.014, moveAt: 7, moveFrom: 2, near: 80, swims: true, lift: 0.3 },
  snapjaw: { file: 'snapjaw', height: 0.5, reach: 1.4, inkTo: 24, ink: 0.012, moveAt: 3.6, moveFrom: 0.8, near: 60, swims: true },
  tigerfin: { file: 'shark', height: 1.1, reach: 3, inkTo: 34, ink: 0.018, moveAt: 4, moveFrom: 1, near: 80, swims: true },
  trenchAngler: { file: 'angler', height: 1.3, reach: 2.4, inkTo: 28, ink: 0.016, moveAt: 2.2, moveFrom: 0.5, near: 65, swims: true, flare: ['lure'] },
  kelpStalker: { file: 'kelp', height: 0.8, reach: 2.4, inkTo: 26, ink: 0.013, moveAt: 2.4, moveFrom: 0.5, near: 60, swims: true },
  pufferpop: { file: 'puffer', height: 0.6, reach: 1.6, inkTo: 24, ink: 0.012, moveAt: 1.8, moveFrom: 0.4, near: 60, swims: true, flare: ['burst'] },
  lanternMoth: { file: 'moth', height: 0.7, lift: 0.3, reach: 1.7, inkTo: 28, ink: 0.012, moveAt: 3.4, moveFrom: 1, near: 65, swims: true, flare: ['swoop'] },
  stormWisp: { file: 'wisp', height: 0.9, reach: 1.7, inkTo: 28, ink: 0.013, moveAt: 2.6, moveFrom: 0.8, near: 65, swims: true, flare: ['zap'] },
  abyssJelly: { file: 'abyss', height: 2.0, reach: 3, inkTo: 30, ink: 0.018, moveAt: 1.3, moveFrom: 0.35, near: 70, swims: true, flare: ['sting', 'sparks'] },
  mossSkink: { file: 'skink', height: 0.9, reach: 2, inkTo: 24, ink: 0.013, moveAt: 5.2, moveFrom: 0.5, near: 60 },
  boneHound: { file: 'hound', height: 1.4, reach: 2.2, inkTo: 26, ink: 0.014, moveAt: 5.6, moveFrom: 0.5, near: 65, flare: ['howl'] },
  snapvine: { file: 'snapvine', height: 1.5, reach: 2.4, inkTo: 26, ink: 0.014, moveAt: 1, moveFrom: 99, near: 60 },
  rustjaw: { file: 'rustjaw', height: 3.0, reach: 5, inkTo: 38, ink: 0.028, moveAt: 2.4, moveFrom: 0.4, sides: true },
};

/** metres from the lens at which a creature's files are sent for */
const NEAR = 95;

/** On the way down to the Throne: Old Hunger's files, before it comes through the wall. */
export function foesAhead(lens: { x: number; y: number; z: number }): void { if (FOES_V3 && lens.y < -150 && Math.hypot(lens.x, lens.z) < 110) { foeKit('hunger'); foeKit('tentacle'); } }

/** Does this foe wear its V3 body now? (bossFx.ts leaves out what that body has itself) */
export const foeWorn = new Set<EnemyId>();

/** A V3 body for this foe if it has one and its files are here; `d2`: squared metres to the lens. */
export function foeV3(e: EnemyState, d2: number): FoeView | null {
  const L = FOES_V3 ? FOE_LOOKS[e.defId] : undefined;
  if (!L || d2 > (L.near ?? NEAR) ** 2) return null;
  const kit = foeKit(L.file);
  if (!kit) return null;
  foeWorn.add(e.defId);
  return e.defId === 'oldHunger' ? new HungerView(kit, L) : new FoeView(kit, L);
}

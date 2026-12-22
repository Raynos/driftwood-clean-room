// The V3 characters' files (public/chars): a body per tier, one clip set for both.
// `?hero=old` brings back V2's hero: then nothing here is fetched.

import type * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HERO_FACE, type FacePlace } from './charMat';
import { fetchPacked, loadGlb, within } from '../fetchPacked';
import { pageTier } from '../tier';
import { clipBank, type ClipBank } from './clips';

/** a picture that has not come by now is not coming (ms) */
const PICTURE = 30_000;
const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
export const HERO_V3: boolean = Q.get('hero') !== 'old';

export interface CharKit {
  body: GLTF; bank: ClipBank; map: THREE.Texture | null;
  /** where the face is drawn on this head (the GLB's extras; Kit's own when it has none) */
  face: FacePlace;
  /** the far model: a shorter index list over the same vertices */
  far: THREE.BufferAttribute | null;
}

let kit: CharKit | null = null;
export const heroKit = (): CharKit | null => kit;

export async function loadChar(name: string, tier: 'phone' | 'desktop', clips = 'hero', skin = true): Promise<CharKit> {
  const [{ GLTFLoader }, { MeshoptDecoder }, T] = await Promise.all([import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js'), import('three')]);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), base = `${import.meta.env.BASE_URL ?? '/'}chars/`, p = tier === 'phone' ? '.phone' : '';
  const [body, cg, map] = await Promise.all([
    loadGlb(loader, `${base}${name}${p}.glb`), fetchPacked(`${base}${clips}.clips.glb`),
    skin ? within(new T.TextureLoader().loadAsync(`${base}${name}${p}.webp`), PICTURE) : Promise.resolve(null),
  ]);
  await within((map?.image as HTMLImageElement | undefined)?.decode?.() ?? Promise.resolve(), 3000).catch(() => {}); // (unpacked here, off the thread, and not as it is first drawn)
  if (map) { map.colorSpace = T.SRGBColorSpace; map.flipY = false; map.anisotropy = 4; map.generateMipmaps = true; map.minFilter = T.LinearMipmapLinearFilter; }
  const x = (body.parser.json as { extras?: { face?: FacePlace; far?: number } }).extras, far = x?.far !== undefined ? ((await body.parser.getDependency('accessor', x.far)) as THREE.BufferAttribute) : null;
  return { body, bank: clipBank(cg), map, face: x?.face ?? HERO_FACE, far };
}

/** Fetch the hero. A failed download leaves V2's in play. */
export async function loadHeroV3(): Promise<void> {
  if (!HERO_V3 || kit) return;
  const who = Q.get('body') ?? 'hero';
  // (he is in every picture, and what is drawn here is drawn for the whole session: one slow moment of a busy machine or
  // a bad line is not worth V2's boy)
  for (let i = 0; !kit && i < 3; i++) try { kit = await loadChar(who, who === 'plain' ? 'desktop' : pageTier().name, 'hero', who !== 'plain'); } catch (e) { console.warn('[dw] the V3 hero did not load', e); }
}

// ---- the folk: fetched one by one as somebody first comes near, so none of them costs the first load anything
/** whose body a look means, where the quest data's look is not already a person's name (render/models/looks.ts) */
const WEARS: Record<string, string> = {
  villager_a: 'marisol', villager_b: 'juno', villager_c: 'rook', villager_d: 'quill', villager_e: 'hollis', villager_f: 'teo',
  pirate_a: 'barnaby', pirate_b: 'margo', pirate_c: 'ines', glimmer_a: 'flicker', glimmer_b: 'wick', glimmer_c: 'dim',
};
/** `id`: who they are, for those who share a look in the quest data and have a body of their own */
export const bodyOf = (look: string, id = ''): string => (FOLK.has(id) ? id : WEARS[look] ?? look);
/** who has a V3 body */
export const FOLK: ReadonlySet<string> = new Set([
  'marin', 'nana', 'pip', 'fitch', 'lumen', 'juno', 'odessa', 'tully', 'marisol', 'rook', 'ines', 'barnaby', 'quill', 'margo', 'wren', 'teo', 'hollis', 'gus',
  'mote', 'flicker', 'wick', 'dim', 'brakka',
  'marlo', 'kaia', 'wim', 'sunny', 'nell', 'bram', 'pem', 'dax', 'dorrit', 'caskie', 'clover', 'hob', 'sela', 'minnow', 'osk', 'tansy', 'pell',
]);
/** the people Kit fights, by the look the roster gives them (chars/foe.ts) */
export const FOES: ReadonlySet<string> = new Set(['deckhand', 'cutthroat', 'ghost', 'captain', 'admiral', 'gunner', 'corsair', 'marine', 'sentinel', 'golem']);
export const FOLK_V3: boolean = Q.get('folk') !== 'old';
/** (a number: the download failed, and is tried again after that time) */
const folk = new Map<string, CharKit | 'coming' | number>(), AGAIN = 20_000;
/** their files, once they are in */
export function folkKit(look: string): CharKit | null { const k = folk.get(bodyOf(look)); return k && typeof k === 'object' ? k : null; }
const open = (k: CharKit | 'coming' | number | undefined): boolean => k === undefined || (typeof k === 'number' && performance.now() > k);
const asked = new Map<string, number>(), WAIT = 8_000;
/** true while somebody's files are on their way: they are not drawn yet, so nobody is seen in the old body first. A
 *  failed download, or one of more than 8 s, brings out V2's figure: there must be somebody to talk to. */
export function folkDue(look: string): boolean {
  const who = bodyOf(look), k = folk.get(who); if (!FOLK_V3 || !(FOLK.has(who) || FOES.has(who))) return false;
  return k === undefined || (k === 'coming' && performance.now() - (asked.get(who) ?? 0) < WAIT);
}
/** ask for somebody's files; a failed download leaves V2's figure in play, and is tried again later */
export function wantFolk(look: string): void {
  const who = bodyOf(look); if (!FOLK_V3 || !(FOLK.has(who) || FOES.has(who)) || !open(folk.get(who))) return;
  folk.set(who, 'coming'); if (!asked.has(who)) asked.set(who, performance.now());
  loadChar(who, pageTier().name, who).then((k) => folk.set(who, k), (e) => { folk.set(who, performance.now() + AGAIN); console.warn(`[dw] ${who}'s V3 body did not load`, e); });
}

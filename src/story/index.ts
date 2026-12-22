// The spoken script. Text lives in script/*.txt and is compiled into lines.gen.ts; quests, cutscenes,
// mid-play shouts, subtitles and voice files all refer to a line by its id ("mq01.talk.3").

import { RAW } from './lines.gen';

export type BlockId = keyof typeof RAW;

export interface Line {
  /** also the name of its voice file */
  readonly id: string;
  /** a key of WHO */
  readonly who: string;
  readonly say: string;
}

/** Everyone who speaks: the name shown, and the npc they are when they stand somewhere in the world. */
export const WHO: Record<string, { name: string; npc?: string }> = {
  kit: { name: 'Kit' },
  marin: { name: 'Marin' },
  nana: { name: 'Nana Koa', npc: 'nana' },
  pip: { name: 'Pip', npc: 'pip' },
  fitch: { name: 'Keeper Fitch', npc: 'fitch' },
  lumen: { name: 'Elder Lumen', npc: 'lumen' },
  mote: { name: 'Mote', npc: 'mote' },
  odessa: { name: 'Harbourmaster Odessa', npc: 'odessa' },
  tully: { name: 'Tully', npc: 'tully' },
  brakka: { name: 'Smith Brakka', npc: 'brakka' },
  juno: { name: 'Juno', npc: 'juno' },
  gus: { name: 'Gus', npc: 'gus' },
  wren: { name: 'Granny Wren', npc: 'wren' },
  teo: { name: 'Teo', npc: 'teo' },
  hollis: { name: 'Hollis', npc: 'hollis' },
  marisol: { name: 'Marisol', npc: 'marisol' },
  rook: { name: 'Rook', npc: 'rook' },
  ines: { name: 'Captain Ines', npc: 'ines' },
  barnaby: { name: 'Barnaby', npc: 'barnaby' },
  quill: { name: 'Quill', npc: 'quill' },
  margo: { name: 'Old Salt Margo', npc: 'margo' },
  flicker: { name: 'Flicker', npc: 'flicker' },
  wick: { name: 'Wick', npc: 'wick' },
  dim: { name: 'Dim', npc: 'dim' },
  // the land V3 added (lane homes)
  dorrit: { name: 'Dorrit Pike', npc: 'dorrit' },
  caskie: { name: 'Old Caskie', npc: 'caskie' },
  clover: { name: 'Clover', npc: 'clover' },
  hob: { name: 'Hob Tanner', npc: 'hob' },
  sela: { name: 'Sela', npc: 'sela' },
  minnow: { name: 'Minnow', npc: 'minnow' },
  osk: { name: 'Osk Brine', npc: 'osk' },
  tansy: { name: 'Tansy', npc: 'tansy' },
  pell: { name: 'Pell', npc: 'pell' },
  rustjaw: { name: 'Bosun Rustjaw' },
  scuttle: { name: 'Captain Scuttle' },
  maw: { name: 'Dread Admiral Maw' },
  warden: { name: 'The Pearl Warden' },
};

const cache = new Map<string, readonly Line[]>();

export function block(id: BlockId): readonly Line[] {
  let b = cache.get(id);
  if (!b) {
    b = RAW[id].map(([who, say], i) => ({ id: `${id}.${i + 1}`, who, say }));
    cache.set(id, b);
  }
  return b;
}

export const hasBlock = (id: string): id is BlockId => Object.prototype.hasOwnProperty.call(RAW, id);
export const blockIds = (): BlockId[] => Object.keys(RAW) as BlockId[];

/** Seconds a line stays up when it has no recording: about 2.6 words a second, never a blink. */
export const readTime = (say: string) => Math.max(1.4, 0.5 + say.split(/\s+/).length / 2.6);

// A HUD that rests (bible §10.14; docs/BORROW-R1.md borrow 4): the logic half, ported from
// mossgate's src/ui/quiet.ts. What the HUD shows, from plain facts about the moment; hud.ts
// turns the answer into classes and nothing here touches the page.
//
// At rest (no fight, nothing changing), a phone shows four things: the minimap, one quest chip
// (with its waypoint in the world), the menu buttons and the thumbs. Health, level and sand
// dollars come up in a fight, when they change and for a few seconds after, then fade; health
// stays while the hero is badly hurt, breath while it is being spent.

import { itemById, type ItemId } from '../data/items';

export interface RestFacts {
  /** a foe is after the hero, or a boss fight is on */
  fight: boolean;
  hp: number;
  hpMax: number;
  /** seconds since health last changed, or a fight ended (Infinity if never) */
  sinceHp: number;
  /** seconds since experience was gained or a level went up */
  sinceXp: number;
  /** seconds since the sand dollar count changed */
  sinceMoney: number;
  /** seconds since the tracked quest moved (a new quest, a step done, a count ticked) */
  sinceQuest: number;
  /** seconds since a new place was entered */
  sincePlace: number;
  /** breath is being spent (under water without the breather, or short of full) */
  breath: boolean;
  desktop: boolean;
}

export interface RestShow {
  /** the plate: level ring and health */
  plate: boolean;
  /** sand dollars */
  money: boolean;
  breath: boolean;
  /** the tracker: one objective line (the chip), or the card with the step and every objective */
  tracker: 'line' | 'card';
  /** the place's name under the minimap */
  place: boolean;
}

/** Bars stay up this long after things settle. */
export const LINGER = 4;
/** Out of a fight the plate stays up only under this share of full health. */
export const LOW = 0.35;
/** Experience and sand dollars are news: up this long after they change. */
export const NEWS = 5;
/** The tracker opens out to the card this long after the quest moves. */
export const QUEST_OPEN = 8;
/** The place's name stays this long after it is entered (a desktop keeps it under the minimap). */
export const PLACE_SHOW = 6;

export function restShow(f: RestFacts): RestShow {
  const low = f.hp < f.hpMax * LOW;
  const xp = f.sinceXp < NEWS;
  return {
    plate: f.desktop || f.fight || low || f.sinceHp < LINGER || xp || f.breath,
    money: f.desktop || f.sinceMoney < NEWS,
    breath: f.breath,
    tracker: !f.fight && f.sinceQuest < QUEST_OPEN ? 'card' : 'line',
    place: f.desktop || f.sincePlace < PLACE_SHOW,
  };
}

/**
 * How many elements a set of answers puts on screen: the minimap (its place caption with it),
 * the quest chip, the menu, the thumbs on a touch screen, then whatever else is up.
 */
export function restCount(s: RestShow, touch: boolean): number {
  return 3 + (touch ? 1 : 0) + (s.plate || s.money ? 1 : 0);
}

/** The one line the chip shows: the objective the marker is on (the engine's `now`), else the first not done, else the step. */
export function chipLine(q: { step: string; now?: number; objectives: readonly { text: string; done: boolean; have: number; need: number }[] }): string {
  const live = q.now === undefined ? undefined : q.objectives[q.now], o = live && !live.done ? live : q.objectives.find((x) => !x.done);
  if (o) return o.need > 1 ? `${o.text} ${Math.min(o.have, o.need)}/${o.need}` : o.text;
  return q.step;
}

/** What a finished quest paid, under its name: "160 sand dollars, Shark Charm, 2 pearls". */
export function paidWords(e: { dollars?: number; items?: readonly { item: ItemId; count?: number }[] }): string {
  const parts = e.dollars ? [`${e.dollars} sand dollars`] : [];
  for (const { item, count } of e.items ?? []) { const n = itemById(item)?.name; if (n) parts.push((count ?? 1) > 1 ? `${n} ×${count}` : n); }
  return parts.join(', ');
}

const mss = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** What a step that hangs on the world's clock is waiting for, and how long: the dark, or the sea. */
export function clockWords(clock: 'night' | 'race' | undefined, env: { dusk: boolean; isNight: boolean; secondsToNight: number; lowRemaining: number }): string {
  if (clock === 'night') return env.isNight ? '' : env.dusk ? 'The sun goes down' : `Dark in ${mss(env.secondsToNight)}`;
  if (clock === 'race') return env.lowRemaining > 0 ? `The sea comes back in ${mss(env.lowRemaining)}` : 'The sea is going out';
  return '';
}

// ---------------------------------------------------------------- the middle and the overlaps

/** The middle of the screen belongs to the game: 30 to 70% across, 22 to 75% down. */
export const MIDDLE = { x0: 0.3, x1: 0.7, y0: 0.22, y1: 0.75 };

export interface Box { id: string; x: number; y: number; w: number; h: number }

/** Every pair of boxes that intersect by more than `slack` px each way. */
export function overlaps(boxes: Box[], slack = 1): [string, string][] {
  const out: [string, string][] = [];
  for (let i = 0; i < boxes.length; i++) {
    const a = boxes[i];
    for (let j = i + 1; j < boxes.length; j++) {
      const b = boxes[j];
      const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (ox > slack && oy > slack) out.push([a.id, b.id]);
    }
  }
  return out;
}

/** The boxes that reach into the middle of a w x h screen. */
export function inMiddle(boxes: Box[], w: number, h: number): string[] {
  const m = { x: MIDDLE.x0 * w, y: MIDDLE.y0 * h, w: (MIDDLE.x1 - MIDDLE.x0) * w, h: (MIDDLE.y1 - MIDDLE.y0) * h, id: 'middle' };
  return boxes.filter((b) => overlaps([b, m]).length > 0).map((b) => b.id);
}

// ---------------------------------------------------------------- the minimap's tide gauge

export type TideState = 'high' | 'ebbing' | 'low' | 'flooding';

/** Where the tide is, from its phase (src/world/env.ts: drains 0.28-0.44, low to 0.6, pours back by 0.635). */
export function tideState(phase: number): TideState {
  const p = ((phase % 1) + 1) % 1;
  if (p >= 0.28 && p < 0.44) return 'ebbing';
  if (p >= 0.44 && p < 0.6) return 'low';
  if (p >= 0.6 && p < 0.66) return 'flooding';
  return 'high';
}

/** The pill on the minimap: which way the sea moves next, and how long until it does (at low water, how long is left). */
export function tidePill(phase: number, secondsToLow: number, lowRemaining: number): { arrow: '▲' | '▼'; clock: string } {
  const s = tideState(phase), up = s === 'low' || s === 'flooding', t = s === 'low' ? lowRemaining : s === 'flooding' ? 0 : secondsToLow;
  return { arrow: up ? '▲' : '▼', clock: t > 0 ? mss(t) : '' };
}

/** The gauge's words: "High tide", "Ebbing", "Low tide", "Flooding", and a clock to low water when it is far. */
export function tideWords(phase: number, secondsToLow: number): { word: string; arrow: '▲' | '▼' | '●'; eta: string } {
  const s = tideState(phase);
  const m = Math.floor(secondsToLow / 60), sec = Math.floor(secondsToLow % 60);
  return {
    word: s === 'high' ? 'High tide' : s === 'ebbing' ? 'Ebbing' : s === 'low' ? 'Low tide' : 'Flooding',
    arrow: s === 'ebbing' ? '▼' : s === 'flooding' ? '▲' : '●',
    eta: s === 'high' && secondsToLow > 0 ? `low in ${m}:${String(sec).padStart(2, '0')}` : '',
  };
}

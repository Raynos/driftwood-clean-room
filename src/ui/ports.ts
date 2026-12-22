// The two sections of the settings menu that other systems own, handed over as ports (src/ui/settings.ts).

import type { Game } from '../game/game';
import { AIM_FIELDS, type AimSettings } from '../game/aimFeel';
import { DIFFICULTIES, DIFFICULTY, type DifficultyId } from '../data/difficulty';
import type { AimPort, DifficultyPort } from './settings';

const DIFFICULTY_KEY = 'driftwood-difficulty-v1';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function storage(): Storage | null { try { return globalThis.localStorage ?? null; } catch { return null; } }

/** How hard the fights are: the choice is kept on this device and handed to the fights as the game opens. */
export function difficultyPort(combat: { difficulty: { id: DifficultyId }; setDifficulty(id: DifficultyId): void }, store: Store | null): DifficultyPort {
  let kept: string | null = null;
  try { kept = store?.getItem(DIFFICULTY_KEY) ?? null; } catch { /* private mode */ }
  const known = (id: string | null): id is DifficultyId => DIFFICULTIES.includes(id as DifficultyId);
  if (known(kept)) combat.setDifficulty(kept);
  return {
    choices: DIFFICULTIES.map((id) => ({ id, name: DIFFICULTY[id].name, blurb: DIFFICULTY[id].blurb })),
    get: () => combat.difficulty.id,
    set(id) {
      if (!known(id)) return;
      combat.setDifficulty(id);
      try { store?.setItem(DIFFICULTY_KEY, id); } catch { /* private mode */ }
    },
  };
}

export function aimPort(g: Game): AimPort {
  const P = g.actions.aim.prefs;
  return {
    fields: AIM_FIELDS,
    get: (k) => P.v[k as keyof AimSettings],
    set(k, v) {
      P.set(k as keyof AimSettings, v as never);
      // a phone lets a page read its motion only from the player's own tap: this is it. Refused, the switch goes back.
      if (k === 'gyro' && v === true) void g.input.gyro.request().then((ok) => { if (!ok) P.set('gyro', false); });
      g.input.invert = P.v.invert;
    },
  };
}

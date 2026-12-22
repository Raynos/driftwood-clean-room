// The two sections of the settings menu that other systems own, handed over as ports (src/ui/settings.ts).

import type { Game } from '../game/game';
import { AIM_FIELDS, type AimSettings } from '../game/aimFeel';
import type { AimPort } from './settings';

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

// The bodies of everybody Kit may meet, sculpted before he meets them. One takes some 15 ms to build (its three
// models, its face and its cloth), which in the middle of play is a dropped frame at the first sight of each kind of foe.
// So they are built one by one behind the title, and what is left over in the first minute of play, a good while apart.
// Each lands in its own model's cache (humanoid.ts, crab.ts ...): the foe that comes later is a copy.

import { BOSSES, ROSTER } from '../data/roster';
import { Humanoid, type HumanLook } from './models/humanoid';
import { makeCreature } from './models/creatures';
import { HUMAN_LOOKS } from './models/looks';

/** `own`: somebody with a look that is nobody else's (the sailors) */
type Kind = { arch: string; look: string; own?: HumanLook };
/** frames between two bodies: behind the title, and in play */
const APART = 3, APART_PLAY = 40;

/** Everybody there is, the first met first: `folk` (the looks of the people in the story, as they come), then the foes by their level. */
export function everybody(folk: readonly string[], sailors: readonly { id: string; look: HumanLook }[] = []): Kind[] {
  const out: Kind[] = [], had = new Set<string>(), add = (arch: string, look: string): void => { const k = `${arch}:${look}`; if (!had.has(k)) { had.add(k); out.push({ arch, look }); } };
  for (const r of ROSTER.filter((q) => q.band[0] <= 3)) add(r.archetype, r.look);
  for (const l of folk) add('humanoid', l in HUMAN_LOOKS ? l : 'villager_a');
  for (const r of [...ROSTER].sort((a, b) => a.band[0] - b.band[0])) add(r.archetype, r.look);
  for (const b of BOSSES) add(b.archetype, b.look);
  for (const q of sailors) out.push({ arch: 'humanoid', look: q.id, own: q.look });
  return out;
}

function build(k: Kind): void {
  if (k.arch === 'humanoid') new Humanoid(k.own ?? (HUMAN_LOOKS[k.look] ?? HUMAN_LOOKS.deckhand).look).rig.dispose();
  else makeCreature(k.arch, k.look, false)?.rig.dispose();
}

/** One call a frame. `playing`: the hero is in the player's hands. */
export class Ready {
  private at = 0; private wait = 0;
  /** `first`: other things made at first sight (the Deep's picture for the small map), done before the bodies */
  constructor(private readonly list: readonly Kind[], private readonly first: (() => void)[] = []) {}
  get left(): number { return this.list.length - this.at; }
  frame(playing: boolean): void {
    if ((this.at >= this.list.length && !this.first.length) || ++this.wait < (playing ? APART_PLAY : APART)) return;
    this.wait = 0;
    const f = this.first.shift();
    if (f) { try { f(); } catch (e) { console.warn('[dw] not made ahead', e); } return; }
    const k = this.list[this.at++];
    try { build(k); } catch (e) { console.warn(`[dw] ${k.look} was not built ahead`, e); }
  }
}

// The tide serves "Low Tide at the Marigold" (mq04): low water is what bares the wreck and opens Bosun Rustjaw's bell,
// and nobody waits minutes for it. From the moment the bell on the Stepping Sands is rung until Marin's chest is open,
// the sea that has gone out stays out while the hero is anywhere near; and should it be in (a death, a save, a long way
// round), it goes out again by itself in a quarter of a minute, as it does for a bell. The chest lets it back.
import type { Bus, CombatApi } from '../sim/api';
import { onIsle } from '../world/layout';
import type { Env } from '../world/env';

/** the wreck, and how near (m) counts: Stiltwick's and the camp's fires, where the fallen wake, are inside it */
export const WRECK_TIDE = onIsle('wreck', { x: -172, z: 52, r: 175 });
/** the steps of the quest that need the sea out: waiting for it, going in, the bosun, the chest */
const FIRST = 1, LAST = 4;

export interface WreckTideDeps {
  env: Env; bus: Bus; combat: Pick<CombatApi, 'activeBoss'>;
  quests: { questState(id: string): { state: string; step: number } };
  player: { pos: { x: number; y: number; z: number } };
}

export class WreckTide {
  constructor(private readonly d: WreckTideDeps) {}

  /** One fixed step, before env.step. */
  step(): void {
    const { env, combat, quests, player: { pos: p } } = this.d, q = quests.questState('mq04_wreck'), W = WRECK_TIDE;
    const serve = q.state === 'active' && q.step >= FIRST && q.step <= LAST && Math.hypot(p.x - W.x, p.z - W.z) < W.r;
    env.holdLow = serve || combat.activeBoss?.defId === 'rustjaw';
    if (!serve || env.rush || env.held || env.secondsToLow === 0) return;
    const back = env.lowness < 0.5;
    env.callLowTide();
    if (back && q.step > FIRST) this.d.bus.emit('toast', { text: 'The bell is still humming. The sea draws back off the Marigold.', kind: 'info' });
  }
}

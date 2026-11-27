import type { Bus, EventName, SimEvents } from './api';

/** Tiny synchronous typed event bus. */
export class EventBus implements Bus {
  private map = new Map<string, Set<(e: any) => void>>();
  on<K extends EventName>(name: K, fn: (e: SimEvents[K]) => void): () => void {
    let set = this.map.get(name);
    if (!set) this.map.set(name, (set = new Set()));
    set.add(fn);
    return () => set!.delete(fn);
  }
  emit<K extends EventName>(name: K, e: SimEvents[K]): void {
    const set = this.map.get(name);
    if (!set) return;
    for (const fn of [...set]) fn(e);
  }
}

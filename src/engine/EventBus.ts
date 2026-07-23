import type { AppEvents } from "./events";

export type EventHandler<T> = (payload: T) => void;

/**
 * Emit takes no payload arg for `void` events and requires one otherwise.
 * `[T] extends [void]` is wrapped in tuples so `void` doesn't distribute.
 */
type EmitArgs<T> = [T] extends [void] ? [] : [payload: T];

/**
 * A tiny typed pub/sub. Defaults its event map to {@link AppEvents}, so every
 * `EventBus` reference in the app is fully typed with no generic annotation at
 * the use site; `emit`/`on` validate event names and payloads against the map.
 */
export class EventBus<Events = AppEvents> {
  private handlers = new Map<keyof Events, Set<EventHandler<unknown>>>();

  on<K extends keyof Events>(event: K, handler: EventHandler<Events[K]>): () => void {
    let set = this.handlers.get(event);

    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }

    set.add(handler as EventHandler<unknown>);

    return () => this.off(event, handler);
  }

  off<K extends keyof Events>(event: K, handler: EventHandler<Events[K]>): void {
    this.handlers.get(event)?.delete(handler as EventHandler<unknown>);
  }

  emit<K extends keyof Events>(event: K, ...args: EmitArgs<Events[K]>): void {
    const payload = args[0] as Events[K];
    this.handlers.get(event)?.forEach((handler) => handler(payload));
  }

  clear(): void {
    this.handlers.clear();
  }
}

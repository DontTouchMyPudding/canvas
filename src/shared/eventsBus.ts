interface BusEvent {
  "http:error": { msg: string };
  "http:unauthorized": { redirectTo?: string };
}

type Handler<T = Record<string, string>> = (payload: T) => void;

class TypedEventBus {
  private handlers: { [K in keyof BusEvent]?: Set<Handler<BusEvent[K]>> } = {};

  on<K extends keyof BusEvent>(
    key: K,
    handler: Handler<BusEvent[K]>,
  ): () => void {
    if (!this.handlers[key])
      this.handlers[key] = new Set() as Set<Handler<BusEvent[K]>> as never;
    this.handlers[key].add(handler);
    return () => this.off(key, handler);
  }

  emit<K extends keyof BusEvent>(key: K, payload: BusEvent[K]): void {
    this.handlers[key]?.forEach((h) => h(payload));
  }

  off<K extends keyof BusEvent>(key: K, handler: Handler<BusEvent[K]>) {
    this.handlers[key]?.delete(handler);
  }
}

export const bus = new TypedEventBus();

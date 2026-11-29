import { Mutex } from './mutex';
import { STATE_KEY, loadState, type KV, type State } from './state';

/** Serialised read-modify-write over the one state document. */
export class Store {
  private mutex = new Mutex();
  constructor(private kv: KV) {}

  read(): Promise<State> {
    return this.mutex.run(async () => loadState(await this.kv.get(STATE_KEY)));
  }

  /** Apply `fn` to the current state and persist the result atomically (per extension). */
  update<T>(fn: (s: State) => { state: State; result: T } | Promise<{ state: State; result: T }>): Promise<T> {
    return this.mutex.run(async () => {
      const current = loadState(await this.kv.get(STATE_KEY));
      const { state, result } = await fn(current);
      await this.kv.set(STATE_KEY, state);
      return result;
    });
  }
}

export const memoryKV = (): KV & { data: Map<string, unknown> } => {
  const data = new Map<string, unknown>();
  return {
    data,
    get: async (k) => structuredClone(data.get(k)),
    set: async (k, v) => void data.set(k, structuredClone(v)),
  };
};

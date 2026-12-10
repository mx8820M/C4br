/**
 * Keeps the gateway (the in-tab door for CompeteR apps) registered on exactly the app origins
 * the browser has granted.
 *
 * Several browser events ask for a sync (install, startup, a permission added or removed), and
 * two can arrive together, e.g. install and the first Connect. Unserialized, both saw "not
 * registered" and both registered, and the second threw "Duplicate script ID" (#22). Calls
 * are therefore queued: each sync starts after the previous one finished, and a failure is
 * logged, never left uncaught.
 */
export const GATEWAY_SCRIPT_ID = 'c4br-gateway';

export interface ScriptingApi {
  /** `browser.permissions.contains` for one origin pattern. */
  hasPermission(origin: string): Promise<boolean>;
  isRegistered(id: string): Promise<boolean>;
  unregister(id: string): Promise<void>;
  register(id: string, matches: string[]): Promise<void>;
}

export function createGatewaySync(api: ScriptingApi, origins: () => string[], log: (e: unknown) => void = console.warn) {
  let queue: Promise<void> = Promise.resolve();

  async function run() {
    const granted: string[] = [];
    for (const o of origins()) if (await api.hasPermission(o)) granted.push(o);
    if (await api.isRegistered(GATEWAY_SCRIPT_ID)) await api.unregister(GATEWAY_SCRIPT_ID);
    if (granted.length) await api.register(GATEWAY_SCRIPT_ID, granted);
  }

  /** Queue one sync; resolves when it has run. Never rejects. */
  return function sync(): Promise<void> {
    queue = queue.then(run).catch((e) => { log(e); });
    return queue;
  };
}

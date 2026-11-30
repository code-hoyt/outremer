// Key-value storage behind an interface, so the rules layer never touches window/localStorage directly.
// The browser build uses localStorage; Node (sim, tests) and private-mode browsers fall back to memory.
// Later platforms (Electron, Capacitor) can install their own store with setStore().
export interface KeyValueStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export function memoryStore(): KeyValueStore {
  const m = new Map<string, string>();
  return { get: (k) => m.get(k) ?? null, set: (k, v) => { m.set(k, v); }, remove: (k) => { m.delete(k); } };
}

function browserStore(): KeyValueStore | null {
  const ls = (globalThis as { localStorage?: Storage }).localStorage;
  if (!ls) return null;
  return {
    get: (k) => { try { return ls.getItem(k); } catch { return null; } },
    set: (k, v) => { try { ls.setItem(k, v); } catch { /* private mode */ } },
    remove: (k) => { try { ls.removeItem(k); } catch { /* private mode */ } },
  };
}

let current: KeyValueStore | null = null;
export const getStore = (): KeyValueStore => (current ??= browserStore() ?? memoryStore());
export function setStore(s: KeyValueStore): void { current = s; }

/** Parse a JSON value from the store; null when missing or unreadable. */
export function readJson(key: string): unknown {
  const raw = getStore().get(key);
  if (raw == null) return null;
  try { return JSON.parse(raw) as unknown; } catch { return null; }
}
export const writeJson = (key: string, v: unknown): void => getStore().set(key, JSON.stringify(v));

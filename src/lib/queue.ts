// Changes waiting to reach the server, kept on the phone so they survive reloads and lost signal.
// One entry per id (the last change wins); resending is safe because every server call sets a value.
// Used by opname counts (feature 004) and daftar belanja checks/amounts (feature 005).

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function pending<T>(store: Store, key: string): Record<string, T> {
  return JSON.parse(store.getItem(key) ?? "{}");
}

function write<T>(store: Store, key: string, entries: Record<string, T>) {
  if (Object.keys(entries).length) store.setItem(key, JSON.stringify(entries));
  else store.removeItem(key);
}

export function enqueue<T>(store: Store, key: string, id: string, value: T) {
  write(store, key, { ...pending<T>(store, key), [id]: value });
}

/** Sends entries one by one; `send` throws to keep an entry. Returns how many are left. */
export async function flush<T>(store: Store, key: string, send: (id: string, value: T) => Promise<void>) {
  for (const [id, value] of Object.entries(pending<T>(store, key))) {
    try {
      await send(id, value);
    } catch {
      continue;
    }
    const now = pending<T>(store, key);
    if (JSON.stringify(now[id]) === JSON.stringify(value)) delete now[id]; // unchanged while sending
    write(store, key, now);
  }
  return Object.keys(pending(store, key)).length;
}

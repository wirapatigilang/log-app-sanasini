// Counts waiting to reach the server, kept on the phone so they survive reloads and lost signal.
// Resending is safe: the server upserts one count per item (research R4).

export type Entry = { itemId: string; fisik: number | null; stokSeen: number | null };
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const key = (sessionId: string) => `opname-queue:${sessionId}`;

export function pending(store: Store, sessionId: string): Record<string, Entry> {
  return JSON.parse(store.getItem(key(sessionId)) ?? "{}");
}

function write(store: Store, sessionId: string, entries: Record<string, Entry>) {
  if (Object.keys(entries).length) store.setItem(key(sessionId), JSON.stringify(entries));
  else store.removeItem(key(sessionId));
}

/** The shown stock is sent only for counts entered offline; online counts use the server stock. */
export function enqueue(store: Store, sessionId: string, e: Entry & { offline: boolean }) {
  const entries = pending(store, sessionId);
  entries[e.itemId] = { itemId: e.itemId, fisik: e.fisik, stokSeen: e.offline ? e.stokSeen : null };
  write(store, sessionId, entries);
}

/** Sends entries one by one; `send` throws to keep an entry. Returns how many are left. */
export async function flush(store: Store, sessionId: string, send: (e: Entry) => Promise<void>) {
  for (const e of Object.values(pending(store, sessionId))) {
    try {
      await send(e);
    } catch {
      continue;
    }
    const now = pending(store, sessionId);
    if (JSON.stringify(now[e.itemId]) === JSON.stringify(e)) delete now[e.itemId]; // unchanged while sending
    write(store, sessionId, now);
  }
  return Object.keys(pending(store, sessionId)).length;
}

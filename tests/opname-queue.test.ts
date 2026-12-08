import { describe, expect, it } from "vitest";
import { enqueue, flush, pending } from "../src/app/(app)/opname/[lokasi]/queue";

const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
};

describe("opname count queue (SC-005)", () => {
  it("keeps the last entry per item and the shown stock only for offline entries", () => {
    const store = memory();
    enqueue(store, "s1", { itemId: "a", fisik: 1, stokSeen: 5, offline: false });
    enqueue(store, "s1", { itemId: "a", fisik: 2, stokSeen: 5, offline: true });
    enqueue(store, "s1", { itemId: "b", fisik: null, stokSeen: 3, offline: false });
    expect(pending(store, "s1")).toEqual({
      a: { itemId: "a", fisik: 2, stokSeen: 5 },
      b: { itemId: "b", fisik: null, stokSeen: null },
    });
    expect(pending(store, "other")).toEqual({});
  });

  it("removes sent entries and keeps failed ones", async () => {
    const store = memory();
    enqueue(store, "s1", { itemId: "a", fisik: 1, stokSeen: null, offline: false });
    enqueue(store, "s1", { itemId: "b", fisik: 2, stokSeen: null, offline: false });
    const sent: string[] = [];
    const left = await flush(store, "s1", async (e) => {
      if (e.itemId === "b") throw new Error("offline");
      sent.push(e.itemId);
    });
    expect(sent).toEqual(["a"]);
    expect(left).toBe(1);
    expect(Object.keys(pending(store, "s1"))).toEqual(["b"]);
    expect(await flush(store, "s1", async () => {})).toBe(0);
  });

  it("keeps an entry that changed while it was being sent", async () => {
    const store = memory();
    enqueue(store, "s1", { itemId: "a", fisik: 1, stokSeen: null, offline: false });
    await flush(store, "s1", async () => {
      enqueue(store, "s1", { itemId: "a", fisik: 4, stokSeen: null, offline: false });
    });
    expect(pending(store, "s1")).toEqual({ a: { itemId: "a", fisik: 4, stokSeen: null } });
  });
});

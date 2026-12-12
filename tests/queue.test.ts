import { describe, expect, it } from "vitest";
import { enqueue, flush, pending } from "../src/lib/queue";

const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
};

describe("offline queue (opname SC-005, belanja US3)", () => {
  it("keeps the last entry per id, separately per key", () => {
    const store = memory();
    enqueue(store, "q1", "a", { fisik: 1 });
    enqueue(store, "q1", "a", { fisik: 2 });
    enqueue(store, "q1", "b", { fisik: null });
    expect(pending(store, "q1")).toEqual({ a: { fisik: 2 }, b: { fisik: null } });
    expect(pending(store, "other")).toEqual({});
  });

  it("removes sent entries and keeps failed ones", async () => {
    const store = memory();
    enqueue(store, "q1", "a", 1);
    enqueue(store, "q1", "b", 2);
    const sent: string[] = [];
    const left = await flush(store, "q1", async (id) => {
      if (id === "b") throw new Error("offline");
      sent.push(id);
    });
    expect(sent).toEqual(["a"]);
    expect(left).toBe(1);
    expect(Object.keys(pending(store, "q1"))).toEqual(["b"]);
    expect(await flush(store, "q1", async () => {})).toBe(0);
  });

  it("keeps an entry that changed while it was being sent", async () => {
    const store = memory();
    enqueue(store, "q1", "a", { bought: true });
    await flush(store, "q1", async () => {
      enqueue(store, "q1", "a", { bought: false });
    });
    expect(pending(store, "q1")).toEqual({ a: { bought: false } });
  });
});

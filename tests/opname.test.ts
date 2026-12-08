import { beforeEach, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { anonClient, createTestUser, serviceClient, signIn } from "./helpers";

const service = serviceClient();
// Sessions reused across tests: local Supabase limits sign-ins per 5 minutes.
const sessions: Record<string, Promise<SupabaseClient>> = {};
const as = (email: string) => (sessions[email] ??= signIn(email));
const adminDb = () => as("admin@sanasini.test");
const barDb = () => as("bar@sanasini.test");
const kitchenDb = () => as("kitchen@sanasini.test");
const BAR_ID = "00000000-0000-0000-0000-00000000b001";

async function makeItem(pars: Record<string, number> = { bar: 2 }) {
  const { data, error } = await (await adminDb()).rpc("admin_create_item", {
    p_nama: `Test item ${crypto.randomUUID()}`,
    p_kategori: "Bahan kering",
    p_satuan: "kg",
    p_pars: pars,
  });
  if (error) throw error;
  return data as string;
}

async function stockIn(item: string, qty: number, loc = "bar") {
  const { error } = await (await adminDb()).rpc("record_movement", {
    p_item_id: item, p_location_id: loc, p_tipe: qty > 0 ? "masuk" : "keluar", p_qty: Math.abs(qty),
    p_catatan: null, p_allow_negative: true,
  });
  if (error) throw error;
}

const stockOf = async (item: string, loc = "bar") =>
  (await service.from("current_stock").select("stok").eq("item_id", item).eq("location_id", loc).single()).data!.stok;

async function start(db: SupabaseClient, loc = "bar") {
  const { data, error } = await db.rpc("opname_start", { p_location_id: loc });
  if (error) throw error;
  return data as string;
}

const count = (db: SupabaseClient, session: string, item: string, fisik: number | null, seen: number | null = null) =>
  db.rpc("opname_set_count", { p_session_id: session, p_item_id: item, p_fisik: fisik, p_stok_seen: seen });

const save = (db: SupabaseClient, session: string, catatan: string | null = null) =>
  db.rpc("opname_save", { p_session_id: session, p_catatan: catatan });

const opnameMoves = async (item: string) =>
  (await service.from("stock_movements").select("id, tipe, qty, user_id, opname_session_id").eq("item_id", item).eq("tipe", "opname")).data!;

// Tests share the real locations, which allow one draft each: clear leftovers before every test.
beforeEach(async () => {
  const { error } = await service
    .from("opname_sessions")
    .update({ status: "discarded", discarded_by: BAR_ID, discarded_at: new Date().toISOString() })
    .eq("status", "draft");
  if (error) throw error;
});

describe("opname access and drafts (SC-004)", () => {
  it("starts one shared draft per location and refuses other locations", async () => {
    const bar = await barDb();
    const a = await start(bar);
    expect(await start(await adminDb())).toBe(a);
    const { data } = await service.from("opname_sessions").select("id").eq("location_id", "bar").eq("status", "draft");
    expect(data).toHaveLength(1);
    expect((await bar.rpc("opname_start", { p_location_id: "kitchen" })).error?.message).toBe("not_allowed");
    const item = await makeItem();
    const direct = await bar.rpc("record_movement", {
      p_item_id: item, p_location_id: "bar", p_tipe: "opname", p_qty: 1, p_catatan: null, p_allow_negative: true,
    });
    expect(direct.error?.message).toBe("invalid_tipe"); // opname rows only come from opname_save
  });

  it("lets staf read only their location and refuses direct writes and anon", async () => {
    const bar = await barDb();
    const barSession = await start(bar);
    const kitchenSession = await start(await kitchenDb(), "kitchen");
    const { data: seen } = await bar.from("opname_sessions").select("id");
    expect(seen!.map((s) => s.id)).toContain(barSession);
    expect(seen!.map((s) => s.id)).not.toContain(kitchenSession);

    const kitchenItem = await makeItem({ kitchen: 1 });
    await count(await kitchenDb(), kitchenSession, kitchenItem, 1);
    expect((await bar.from("opname_counts").select("item_id").eq("session_id", kitchenSession)).data).toEqual([]);
    expect((await count(bar, kitchenSession, kitchenItem, 1)).error?.message).toBe("not_allowed");
    expect((await save(bar, kitchenSession)).error?.message).toBe("not_allowed");

    const { data: inserted } = await bar.from("opname_sessions").insert({ location_id: "bar", started_by: BAR_ID }).select();
    expect(inserted ?? []).toEqual([]);
    const { data: updated } = await bar.from("opname_sessions").update({ status: "saved" }).eq("id", barSession).select();
    expect(updated ?? []).toEqual([]);

    const anon = anonClient();
    expect((await anon.from("opname_sessions").select("id")).data ?? []).toEqual([]);
    expect((await anon.rpc("opname_start", { p_location_id: "bar" })).error).toBeTruthy();
  });

  it("validates counts, keeps one row per item and lets the last writer win", async () => {
    const bar = await barDb();
    const session = await start(bar);
    const item = await makeItem();
    const inactive = await makeItem();
    await service.from("items").update({ active: false }).eq("id", inactive);
    const kitchenOnly = await makeItem({ kitchen: 1 });

    for (const fisik of [-1, 1.234, 10000000]) {
      expect((await count(bar, session, item, fisik)).error?.message).toBe("invalid_qty");
    }
    expect((await count(bar, session, inactive, 1)).error?.message).toBe("item_unavailable");
    expect((await count(bar, session, kitchenOnly, 1)).error?.message).toBe("item_unavailable");

    await stockIn(item, 5);
    expect((await count(bar, session, item, 4)).data).toBe(5); // returns the pembanding
    expect((await count(bar, session, item, 4)).error).toBeNull();
    const rows = async () =>
      (await service.from("opname_counts").select("fisik, stok_pembanding, counted_by").eq("session_id", session)).data!;
    expect(await rows()).toEqual([{ fisik: 4, stok_pembanding: 5, counted_by: BAR_ID }]);

    const other = await createTestUser("staf", "bar");
    await count(await signIn(other.email), session, item, 3);
    expect(await rows()).toEqual([{ fisik: 3, stok_pembanding: 5, counted_by: other.id }]);

    expect((await count(bar, session, item, null)).data).toBeNull();
    expect((await rows())[0].fisik).toBeNull();
  });
});

describe("opname_save (SC-001, SC-002, SC-006)", () => {
  it("sets counted items to the physical amount and leaves blank items alone", async () => {
    const bar = await barDb();
    const [gula, ayam, bawang, susu] = [await makeItem(), await makeItem(), await makeItem(), await makeItem()];
    await stockIn(gula, 6);
    await stockIn(ayam, 3);
    await stockIn(bawang, 2);
    await stockIn(susu, 2);
    const session = await start(bar);
    await count(bar, session, gula, 4.5);
    await count(bar, session, ayam, 3);
    await count(bar, session, susu, 0);

    const { data, error } = await save(bar, session, "Opname mingguan");
    expect(error).toBeNull();
    expect(data).toEqual({ counted: 3, changed: 2, skipped: 0 });
    expect(await stockOf(gula)).toBe(4.5);
    expect(await stockOf(ayam)).toBe(3);
    expect(await stockOf(bawang)).toBe(2);
    expect(await stockOf(susu)).toBe(0);
    expect(await opnameMoves(gula)).toEqual([
      expect.objectContaining({ tipe: "opname", qty: -1.5, user_id: BAR_ID, opname_session_id: session }),
    ]);
    expect(await opnameMoves(ayam)).toEqual([]);
    const { data: counts } = await service.from("opname_counts").select("item_id, selisih").eq("session_id", session);
    expect(Object.fromEntries(counts!.map((c) => [c.item_id, c.selisih]))).toEqual({ [gula]: -1.5, [ayam]: 0, [susu]: -2 });
    const { data: s } = await service.from("opname_sessions").select("status, saved_by, catatan").eq("id", session).single();
    expect(s).toEqual({ status: "saved", saved_by: BAR_ID, catatan: "Opname mingguan" });
  });

  it("keeps movements recorded after counting and uses the offline baseline", async () => {
    const bar = await barDb();
    const later = await makeItem();
    const offline = await makeItem();
    await stockIn(later, 5);
    await stockIn(offline, 7);
    const session = await start(bar);
    await count(bar, session, later, 4); // pembanding 5
    await stockIn(later, -1); // keluar after counting
    await count(bar, session, offline, 4, 5); // phone showed 5 while server had 7
    await save(bar, session);
    expect(await stockOf(later)).toBe(3);
    expect(await stockOf(offline)).toBe(6);
  });

  it("saves once, needs a count, skips detached items and refuses moved staf", async () => {
    const bar = await barDb();
    const item = await makeItem();
    const detached = await makeItem();
    await stockIn(item, 2);
    const session = await start(bar);
    expect((await save(bar, session)).error?.message).toBe("no_counts");
    await count(bar, session, item, 1);
    await count(bar, session, detached, 1);
    await service.from("item_locations").update({ active: false }).eq("item_id", detached);

    const moved = await createTestUser("staf", "bar");
    const movedDb = await signIn(moved.email);
    await service.from("profiles").update({ location_id: "kitchen" }).eq("id", moved.id);
    expect((await save(movedDb, session)).error?.message).toBe("not_allowed");

    const [first, second] = await Promise.all([save(bar, session), save(bar, session)]);
    expect([first.error?.message, second.error?.message].sort()).toEqual(["not_draft", undefined]);
    expect((first.data ?? second.data)).toEqual({ counted: 2, changed: 1, skipped: 1 });
    expect(await opnameMoves(item)).toHaveLength(1);
    expect((await count(bar, session, item, 5)).error?.message).toBe("not_draft");
  });

  it("locks opname movements against edit and delete, even for admin", async () => {
    const bar = await barDb();
    const item = await makeItem();
    await stockIn(item, 2);
    const session = await start(bar);
    await count(bar, session, item, 1);
    await save(bar, session);
    const [{ id }] = await opnameMoves(item);
    for (const db of [bar, await adminDb()]) {
      const upd = await db.rpc("update_movement", { p_id: id, p_tipe: "masuk", p_qty: 1, p_catatan: null, p_allow_negative: false });
      expect(upd.error?.message).toBe("opname_locked");
      expect((await db.rpc("delete_movement", { p_id: id })).error?.message).toBe("opname_locked");
    }
    expect((await bar.from("stock_movements").update({ qty: -5 }).eq("id", id).select()).data ?? []).toEqual([]);
    expect(await stockOf(item)).toBe(1);
  });
});

describe("opname_discard", () => {
  it("lets only the starter or admin discard a draft, without touching stock", async () => {
    const bar = await barDb();
    const item = await makeItem();
    await stockIn(item, 2);
    const session = await start(bar);
    await count(bar, session, item, 1);

    const other = await createTestUser("staf", "bar");
    const otherDb = await signIn(other.email);
    expect((await otherDb.rpc("opname_discard", { p_session_id: session })).error?.message).toBe("not_allowed");
    expect((await bar.rpc("opname_discard", { p_session_id: session })).error).toBeNull();
    expect(await stockOf(item)).toBe(2);
    expect((await bar.rpc("opname_discard", { p_session_id: session })).error?.message).toBe("not_draft");

    const next = await start(otherDb);
    expect(next).not.toBe(session);
    expect((await (await adminDb()).rpc("opname_discard", { p_session_id: next })).error).toBeNull();

    const saved = await start(bar);
    await count(bar, saved, item, 2);
    await save(bar, saved);
    expect((await bar.rpc("opname_discard", { p_session_id: saved })).error?.message).toBe("not_draft");
  });
});

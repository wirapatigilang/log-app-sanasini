import { beforeEach, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { anonClient, serviceClient, signIn } from "./helpers";

const service = serviceClient();
// Sessions reused across tests: local Supabase limits sign-ins per 5 minutes.
const sessions: Record<string, Promise<SupabaseClient>> = {};
const as = (email: string) => (sessions[email] ??= signIn(email));
const adminDb = () => as("admin@sanasini.test");
const barDb = () => as("bar@sanasini.test");
const kitchenDb = () => as("kitchen@sanasini.test");

const today = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const at = (time: string, date = today()) => `${date}T${time}:00+07:00`;
// Past-list tests use dates in 2000 so they never meet a real list; teardown removes them.
const OLD = "2000-01-01";

async function makeItem(pars: Record<string, number> = { bar: 4 }, satuan = "kg") {
  const { data, error } = await (await adminDb()).rpc("admin_create_item", {
    p_nama: `Test item ${crypto.randomUUID()}`, p_kategori: "Bahan kering", p_satuan: satuan, p_pars: pars,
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

async function run(p_now: string) {
  const { data, error } = await service.rpc("purchase_list_run", { p_now });
  if (error) throw error;
  return data as string | null;
}

const rowsOf = async (list: string) =>
  (await service.from("purchase_list_items").select("*").eq("list_id", list)).data!;
const rowOf = async (list: string, item: string, loc = "bar") =>
  (await service.from("purchase_list_items").select("*").eq("list_id", list).eq("item_id", item).eq("location_id", loc).maybeSingle()).data;
const listOf = async (id: string) => (await service.from("purchase_lists").select("*").eq("id", id).single()).data!;

// shortcut: tests own today's list on the local database (and lists dated 2000).
beforeEach(async () => {
  const { data } = await service.from("purchase_lists").select("id").or(`tanggal.eq.${today()},tanggal.lt.2001-01-01`);
  const ids = (data ?? []).map((l) => l.id);
  await service.from("purchase_list_items").delete().in("list_id", ids);
  await service.from("purchase_lists").delete().in("id", ids);
  const { error } = await service.from("app_settings").update({ purchase_list_time: "07:00" }).eq("id", true);
  if (error) throw error;
});

describe("read access", () => {
  it("anon reads nothing; staf sees own location rows; nobody writes directly", async () => {
    const barItem = await makeItem({ bar: 4 });
    const kitchenItem = await makeItem({ kitchen: 4 });
    const list = (await run(at("07:05")))!;
    const anon = anonClient();
    for (const t of ["app_settings", "purchase_lists", "purchase_list_items"]) {
      expect((await anon.from(t).select("*")).data ?? []).toEqual([]);
    }
    const bar = await barDb();
    const barRows = (await bar.from("purchase_list_items").select("location_id, item_id").eq("list_id", list)).data!;
    expect(barRows.length).toBeGreaterThan(0);
    expect(barRows.every((r) => r.location_id === "bar")).toBe(true);
    expect(barRows.some((r) => r.item_id === kitchenItem)).toBe(false);
    const adminRows = (await (await adminDb()).from("purchase_list_items").select("item_id").eq("list_id", list)).data!;
    expect(adminRows.map((r) => r.item_id)).toEqual(expect.arrayContaining([barItem, kitchenItem]));
    expect((await (await kitchenDb()).from("purchase_list_items").select("location_id").eq("list_id", list)).data!
      .every((r) => r.location_id === "kitchen")).toBe(true);

    for (const db of [bar, await adminDb()]) {
      const upd = await db.from("purchase_list_items").update({ qty_final: 99 }).eq("list_id", list).select();
      expect(upd.data ?? []).toEqual([]);
      const del = await db.from("purchase_lists").delete().eq("id", list).select();
      expect(del.data ?? []).toEqual([]);
      const ins = await db.from("purchase_lists").insert({ tanggal: OLD }).select();
      expect(ins.data ?? []).toEqual([]);
      const set = await db.from("app_settings").update({ purchase_list_time: "01:00" }).eq("id", true).select();
      expect(set.data ?? []).toEqual([]);
    }
  });
});

describe("selection and formula (SC-001)", () => {
  it("lists exactly the active item–locations below par with the rounded suggestion", async () => {
    const both = await makeItem({ bar: 4, kitchen: 4 });
    await stockIn(both, 1, "bar");
    const atPar = await makeItem({ bar: 3 });
    await stockIn(atPar, 3);
    const negative = await makeItem({ bar: 2 });
    await stockIn(negative, -1);
    const btl = await makeItem({ bar: 3 }, "btl");
    await stockIn(btl, 1.5);
    const kg = await makeItem({ bar: 4 }, "kg");
    await stockIn(kg, 1.25);
    const zeroPar = await makeItem({ bar: 0 });
    await stockIn(zeroPar, -1);
    const inactive = await makeItem({ bar: 4 });
    await service.from("items").update({ active: false }).eq("id", inactive);
    const inactiveLoc = await makeItem({ bar: 4, kitchen: 4 });
    await service.from("item_locations").update({ active: false }).eq("item_id", inactiveLoc).eq("location_id", "kitchen");

    expect(await run(at("06:55"))).toBeNull();
    expect((await service.from("purchase_lists").select("id").eq("tanggal", today())).data).toEqual([]);

    const list = (await run(at("07:05")))!;
    const expected = (await service.from("current_stock").select("item_id, location_id, stok, par_level")).data!
      .filter((c) => c.par_level > 0 && c.stok < c.par_level)
      .map((c) => `${c.item_id}:${c.location_id}`).sort();
    const rows = await rowsOf(list);
    expect(rows.map((r) => `${r.item_id}:${r.location_id}`).sort()).toEqual(expected);
    expect(rows.every((r) => r.source === "auto" && r.qty_final === r.qty_saran)).toBe(true);

    expect(await rowOf(list, atPar)).toBeNull();
    expect(await rowOf(list, zeroPar)).toBeNull();
    expect(await rowOf(list, inactive)).toBeNull();
    expect(await rowOf(list, inactiveLoc, "kitchen")).toBeNull();
    expect(await rowOf(list, inactiveLoc, "bar")).not.toBeNull();
    expect((await rowOf(list, both, "bar"))!.qty_saran).toBe(7);
    expect((await rowOf(list, both, "kitchen"))!.qty_saran).toBe(8);
    expect((await rowOf(list, negative))!).toMatchObject({ qty_saran: 5, stok: -1, par_level: 2 });
    expect((await rowOf(list, btl))!.qty_saran).toBe(5);
    expect((await rowOf(list, kg))!.qty_saran).toBe(6.75);
  });
});

describe("one list per date (SC-002 part 1)", () => {
  it("concurrent runs and create_now give one list and never change it", async () => {
    const item = await makeItem({ bar: 4 });
    const admin = await adminDb();
    const ids = await Promise.all([
      ...Array.from({ length: 5 }, () => run(at("07:05"))),
      admin.rpc("purchase_list_create_now").then((r) => r.data as string),
      admin.rpc("purchase_list_create_now").then((r) => r.data as string),
    ]);
    expect(new Set(ids).size).toBe(1);
    expect((await service.from("purchase_lists").select("id").eq("tanggal", today())).data).toHaveLength(1);
    const list = ids[0]!;

    const row = (await rowOf(list, item))!;
    expect((await admin.rpc("purchase_list_set_final", { p_row_id: row.id, p_qty: 12 })).error).toBeNull();
    await stockIn(item, 1);
    expect(await run(at("07:10"))).toBe(list);
    expect((await rowOf(list, item))!).toMatchObject({ qty_final: 12, stok: 0 });

    expect((await admin.rpc("purchase_list_set_time", { p_time: "09:00" })).error).toBeNull();
    expect(await run(at("07:15"))).toBe(list);
    expect((await rowsOf(list)).length).toBeGreaterThan(0);
  });

  it("ensure creates today's list only after the set time", async () => {
    await service.from("app_settings").update({ purchase_list_time: "23:59" }).eq("id", true);
    const bar = await barDb();
    const before = await bar.rpc("purchase_list_ensure");
    expect(before.error).toBeNull();
    // Unless the suite runs in the last WIB minute of the day, nothing exists yet.
    if (before.data === null) expect((await service.from("purchase_lists").select("id").eq("tanggal", today())).data).toEqual([]);
    await service.from("app_settings").update({ purchase_list_time: "00:00" }).eq("id", true);
    const id = (await bar.rpc("purchase_list_ensure")).data as string;
    expect((await listOf(id)).tanggal).toBe(today());
    expect((await listOf(id)).created_by).toBeNull();
  });
});

describe("adjusting the list (US2)", () => {
  it("validates final amounts and adds, removes and restores rows", async () => {
    const admin = await adminDb();
    const listed = await makeItem({ bar: 4 });
    const extra = await makeItem({ bar: 2, kitchen: 2 });
    await stockIn(extra, 5, "bar");
    await stockIn(extra, 5, "kitchen");
    const kitchenOnly = await makeItem({ kitchen: 2 });
    const list = (await run(at("07:05")))!;
    const row = (await rowOf(list, listed))!;

    for (const q of [0, -1, 1.234, 10000000]) {
      expect((await admin.rpc("purchase_list_set_final", { p_row_id: row.id, p_qty: q })).error?.message).toBe("invalid_qty");
    }
    expect((await admin.rpc("purchase_list_set_final", { p_row_id: row.id, p_qty: 2.5 })).error).toBeNull();
    expect((await rowOf(list, listed))!.edited_at).not.toBeNull();

    const add = (p_item_id: string, p_location_id = "bar", p_qty = 3) =>
      admin.rpc("purchase_list_add", { p_list_id: list, p_item_id, p_location_id, p_qty });
    const added = await add(extra);
    expect(added.error).toBeNull();
    expect((await rowOf(list, extra))!).toMatchObject({ source: "manual", qty_saran: null, stok: 5, par_level: 2, qty_final: 3 });
    expect((await add(extra)).error?.message).toBe("already_listed");
    expect((await add(listed)).error?.message).toBe("already_listed");
    expect((await add(kitchenOnly, "bar")).error?.message).toBe("item_unavailable");
    expect((await add(extra, "kitchen", 0)).error?.message).toBe("invalid_qty");

    expect((await admin.rpc("purchase_list_remove", { p_row_id: row.id })).error).toBeNull();
    expect((await rowOf(list, listed))!.removed_at).not.toBeNull();
    expect((await admin.rpc("purchase_list_set_final", { p_row_id: row.id, p_qty: 1 })).error?.message).toBe("not_found");
    expect((await add(listed, "bar", 6)).data).toBe(row.id);
    expect((await rowOf(list, listed))!).toMatchObject({ removed_at: null, qty_final: 6 });
  });

  it("rebuild changes only untouched auto rows and never re-adds removed ones (SC-002 part 2)", async () => {
    const admin = await adminDb();
    const untouched = await makeItem({ bar: 4 });
    const recovers = await makeItem({ bar: 4 });
    const edited = await makeItem({ bar: 4 });
    const bought = await makeItem({ bar: 4 });
    const removed = await makeItem({ bar: 4 });
    const manual = await makeItem({ bar: 4 });
    await stockIn(manual, 10);
    const list = (await run(at("07:05")))!;
    const r = async (item: string) => (await rowOf(list, item))!;

    await admin.rpc("purchase_list_set_final", { p_row_id: (await r(edited)).id, p_qty: 20 });
    await admin.rpc("purchase_list_set_bought", { p_row_id: (await r(bought)).id, p_bought: true });
    await admin.rpc("purchase_list_remove", { p_row_id: (await r(removed)).id });
    await admin.rpc("purchase_list_add", { p_list_id: list, p_item_id: manual, p_location_id: "bar", p_qty: 1 });
    const later = await makeItem({ bar: 4 });
    for (const item of [untouched, edited, bought, removed]) await stockIn(item, 1);
    await stockIn(recovers, 4);

    const { data, error } = await admin.rpc("purchase_list_rebuild", { p_list_id: list });
    expect(error).toBeNull();
    expect(data).toMatchObject({ dropped: 1, kept: 4 });
    expect(data.added).toBeGreaterThanOrEqual(1);
    expect(await r(untouched)).toMatchObject({ stok: 1, qty_saran: 7, qty_final: 7 });
    expect(await rowOf(list, recovers)).toBeNull();
    expect(await r(later)).toMatchObject({ source: "auto", qty_saran: 8 });
    expect(await r(edited)).toMatchObject({ stok: 0, qty_final: 20 });
    expect(await r(bought)).toMatchObject({ stok: 0, qty_final: 8 });
    expect((await r(removed)).removed_at).not.toBeNull();
    expect(await r(manual)).toMatchObject({ source: "manual", qty_final: 1 });
    expect((await listOf(list)).rebuilt_at).not.toBeNull();
  });
});

describe("checking and finishing (US3)", () => {
  it("checks rows without touching stock, finishes, locks and reopens", async () => {
    const admin = await adminDb();
    const item = await makeItem({ bar: 4 });
    const list = (await run(at("07:05")))!;
    const row = (await rowOf(list, item))!;
    const stock = async () =>
      (await service.from("current_stock").select("stok").eq("item_id", item).eq("location_id", "bar").single()).data!.stok;

    expect((await admin.rpc("purchase_list_set_bought", { p_row_id: row.id, p_bought: true })).error).toBeNull();
    expect((await rowOf(list, item))!.bought_at).not.toBeNull();
    expect(await stock()).toBe(0);
    await admin.rpc("purchase_list_set_bought", { p_row_id: row.id, p_bought: false });
    expect((await rowOf(list, item))!).toMatchObject({ bought_at: null, bought_by: null });

    expect((await admin.rpc("purchase_list_reopen", { p_list_id: list })).error?.message).toBe("not_done");
    expect((await admin.rpc("purchase_list_done", { p_list_id: list })).error).toBeNull();
    expect((await listOf(list)).status).toBe("selesai");
    for (const call of [
      admin.rpc("purchase_list_set_final", { p_row_id: row.id, p_qty: 1 }),
      admin.rpc("purchase_list_set_bought", { p_row_id: row.id, p_bought: true }),
      admin.rpc("purchase_list_remove", { p_row_id: row.id }),
      admin.rpc("purchase_list_rebuild", { p_list_id: list }),
      admin.rpc("purchase_list_done", { p_list_id: list }),
    ]) {
      expect((await call).error?.message).toBe("list_done");
    }
    expect((await admin.rpc("purchase_list_reopen", { p_list_id: list })).error).toBeNull();
    expect(await listOf(list)).toMatchObject({ status: "draft", done_by: null, done_at: null });

    await admin.rpc("purchase_list_remove", { p_row_id: row.id });
    expect((await admin.rpc("purchase_list_set_bought", { p_row_id: row.id, p_bought: true })).error?.message).toBe("not_found");
  });

  it("keeps earlier lists read-only", async () => {
    const admin = await adminDb();
    await makeItem({ bar: 4 });
    const old = (await run(at("08:00", OLD)))!;
    const row = (await rowsOf(old))[0];
    expect((await admin.rpc("purchase_list_set_final", { p_row_id: row.id, p_qty: 1 })).error?.message).toBe("past_list");
    expect((await admin.rpc("purchase_list_done", { p_list_id: old })).error?.message).toBe("past_list");
    await service.from("purchase_lists").update({ status: "selesai", done_by: "00000000-0000-0000-0000-00000000a001", done_at: new Date().toISOString() }).eq("id", old);
    expect((await admin.rpc("purchase_list_reopen", { p_list_id: old })).error?.message).toBe("past_list");
  });
});

describe("staff are read-only (SC-003)", () => {
  it("refuses every write from staf and changes nothing", async () => {
    const item = await makeItem({ bar: 4, kitchen: 4 });
    const list = (await run(at("07:05")))!;
    const row = (await rowOf(list, item))!;
    const before = JSON.stringify([await listOf(list), await rowsOf(list)]);
    const bar = await barDb();
    for (const call of [
      bar.rpc("purchase_list_set_final", { p_row_id: row.id, p_qty: 1 }),
      bar.rpc("purchase_list_set_bought", { p_row_id: row.id, p_bought: true }),
      bar.rpc("purchase_list_add", { p_list_id: list, p_item_id: item, p_location_id: "bar", p_qty: 1 }),
      bar.rpc("purchase_list_remove", { p_row_id: row.id }),
      bar.rpc("purchase_list_rebuild", { p_list_id: list }),
      bar.rpc("purchase_list_done", { p_list_id: list }),
      bar.rpc("purchase_list_reopen", { p_list_id: list }),
      bar.rpc("purchase_list_create_now"),
      bar.rpc("purchase_list_set_time", { p_time: "05:00" }),
    ]) {
      expect((await call).error?.message).toBe("not_allowed");
    }
    expect((await bar.rpc("purchase_list_run", { p_now: at("07:05") })).error).not.toBeNull();
    expect(JSON.stringify([await listOf(list), await rowsOf(list)])).toBe(before);
    expect((await service.from("app_settings").select("purchase_list_time").single()).data!.purchase_list_time).toBe("07:00:00");
  });
});

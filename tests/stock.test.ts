import { describe, expect, it } from "vitest";
import { anonClient, createTestUser, serviceClient, signIn } from "./helpers";

const service = serviceClient();
// Sessions reused across tests: local Supabase limits sign-ins per 5 minutes.
const sessions: Record<string, ReturnType<typeof signIn>> = {};
const as = (email: string) => (sessions[email] ??= signIn(email));
const adminDb = () => as("admin@sanasini.test");
const barDb = () => as("bar@sanasini.test");
const ADMIN_ID = "00000000-0000-0000-0000-00000000a001";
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

const rec = (item: string, tipe: string, qty: number | null, over: Record<string, unknown> = {}) => ({
  p_item_id: item,
  p_location_id: "bar",
  p_tipe: tipe,
  p_qty: qty,
  p_catatan: null,
  p_allow_negative: false,
  ...over,
});

const stockOf = async (item: string, loc = "bar") =>
  (await service.from("current_stock").select("stok, is_kritis").eq("item_id", item).eq("location_id", loc).single()).data!;

const changesOf = async (movement: string) =>
  (await service
    .from("stock_movement_changes")
    .select("change, old_value, new_value, changed_by")
    .eq("movement_id", movement)
    .order("id")).data!;

// Records through the function and returns the new movement's id.
async function recordAndGetId(db: Awaited<ReturnType<typeof signIn>>, item: string, tipe: string, qty: number, loc = "bar") {
  const { error } = await db.rpc("record_movement", rec(item, tipe, qty, { p_location_id: loc }));
  if (error) throw error;
  const { data } = await service
    .from("stock_movements").select("id").eq("item_id", item).order("created_at", { ascending: false }).limit(1).single();
  return data!.id as string;
}

describe("record_movement", () => {
  it("adds Masuk, subtracts Keluar and Waste, and returns the new stock (SC-002)", async () => {
    const db = await barDb();
    const item = await makeItem();
    expect((await db.rpc("record_movement", rec(item, "masuk", 5))).data).toBe(5);
    expect((await db.rpc("record_movement", rec(item, "keluar", 1))).data).toBe(4);
    expect((await db.rpc("record_movement", rec(item, "waste", 0.5))).data).toBe(3.5);
    expect((await stockOf(item)).stok).toBe(3.5);

    const { data: rows } = await service
      .from("stock_movements").select("tipe, qty, user_id").eq("item_id", item).order("created_at");
    expect(rows).toEqual([
      { tipe: "masuk", qty: 5, user_id: BAR_ID },
      { tipe: "keluar", qty: -1, user_id: BAR_ID },
      { tipe: "waste", qty: -0.5, user_id: BAR_ID },
    ]);
  });

  it("rejects invalid amounts, types and notes", async () => {
    const db = await barDb();
    const item = await makeItem();
    for (const qty of [0, -1, 1.234, null]) {
      expect((await db.rpc("record_movement", rec(item, "masuk", qty))).error?.message).toBe("invalid_qty");
    }
    expect((await db.rpc("record_movement", rec(item, "opname", 1))).error?.message).toBe("invalid_tipe");
    const long = "x".repeat(201);
    expect((await db.rpc("record_movement", rec(item, "masuk", 1, { p_catatan: long }))).error?.message)
      .toBe("catatan_too_long");
  });

  it("keeps staf to their own location and to active items used there (SC-003)", async () => {
    const db = await barDb();
    const both = await makeItem({ bar: 1, kitchen: 1 });
    const kitchenOnly = await makeItem({ kitchen: 1 });
    const inactive = await makeItem({ bar: 1 });
    const { data: inactiveName } = await service.from("items").select("nama").eq("id", inactive).single();
    await (await adminDb()).rpc("admin_update_item", {
      p_id: inactive, p_nama: inactiveName!.nama, p_kategori: "Bahan kering", p_satuan: "kg",
      p_pars: { bar: 1 }, p_active: false,
    });

    expect((await db.rpc("record_movement", rec(both, "masuk", 1, { p_location_id: "kitchen" }))).error?.message)
      .toBe("not_allowed");
    expect((await db.rpc("record_movement", rec(kitchenOnly, "masuk", 1))).error?.message).toBe("item_unavailable");
    expect((await db.rpc("record_movement", rec(inactive, "masuk", 1))).error?.message).toBe("item_unavailable");
    expect((await anonClient().rpc("record_movement", rec(both, "masuk", 1))).error).not.toBeNull();

    const direct = await db.from("stock_movements")
      .insert({ item_id: both, location_id: "bar", tipe: "masuk", qty: 1, user_id: BAR_ID }).select();
    expect(direct.data ?? []).toEqual([]);
    const { count } = await service.from("stock_movements").select("*", { count: "exact", head: true }).eq("item_id", both);
    expect(count).toBe(0);
  });

  it("warns before stock goes negative and saves only when allowed", async () => {
    const db = await barDb();
    const item = await makeItem({ bar: 2 });
    await db.rpc("record_movement", rec(item, "masuk", 1));

    const refused = await db.rpc("record_movement", rec(item, "keluar", 2));
    expect(refused.error?.message).toBe("negative_stock");
    expect(Number(refused.error?.details)).toBe(-1);
    expect((await stockOf(item)).stok).toBe(1);

    expect((await db.rpc("record_movement", rec(item, "keluar", 2, { p_allow_negative: true }))).data).toBe(-1);
    expect(await stockOf(item)).toEqual({ stok: -1, is_kritis: true });
  });

  it("counts concurrent entries on the same item", async () => {
    const db = await barDb();
    const item = await makeItem();
    await Promise.all([1, 2, 3].map(() => db.rpc("record_movement", rec(item, "masuk", 1))));
    expect((await stockOf(item)).stok).toBe(3);
  });

  it("lets admin record for any location (US4)", async () => {
    const db = await adminDb();
    const item = await makeItem({ bar: 1, kitchen: 1 });
    expect((await db.rpc("record_movement", rec(item, "masuk", 2))).data).toBe(2);
    expect((await db.rpc("record_movement", rec(item, "masuk", 3, { p_location_id: "kitchen" }))).data).toBe(3);
    const { data } = await service.from("stock_movements").select("location_id, user_id").eq("item_id", item).order("location_id");
    expect(data).toEqual([
      { location_id: "bar", user_id: ADMIN_ID },
      { location_id: "kitchen", user_id: ADMIN_ID },
    ]);
  });
});

describe("current_stock and read access", () => {
  it("is 0 for unrecorded items and Kritis only below par", async () => {
    const db = await barDb();
    const parTwo = await makeItem({ bar: 2 });
    const parZero = await makeItem({ bar: 0 });
    expect(await stockOf(parTwo)).toEqual({ stok: 0, is_kritis: true });
    expect(await stockOf(parZero)).toEqual({ stok: 0, is_kritis: false });
    await db.rpc("record_movement", rec(parTwo, "masuk", 2));
    expect(await stockOf(parTwo)).toEqual({ stok: 2, is_kritis: false });
  });

  it("shows staf only their location; hides inactive items but keeps their movements", async () => {
    const db = await barDb();
    const both = await makeItem({ bar: 1, kitchen: 1 });
    await (await adminDb()).rpc("record_movement", rec(both, "masuk", 1, { p_location_id: "kitchen" }));
    await db.rpc("record_movement", rec(both, "masuk", 1));

    const { data: stock } = await db.from("current_stock").select("location_id");
    expect(stock!.length).toBeGreaterThan(0);
    expect(stock!.every((r) => r.location_id === "bar")).toBe(true);
    const { data: moves } = await db.from("stock_movements").select("location_id").eq("item_id", both);
    expect(moves).toEqual([{ location_id: "bar" }]);
    expect((await db.from("stock_movement_changes").select("id")).data).toEqual([]);

    const { data: nama } = await service.from("items").select("nama").eq("id", both).single();
    await (await adminDb()).rpc("admin_update_item", {
      p_id: both, p_nama: nama!.nama, p_kategori: "Bahan kering", p_satuan: "kg",
      p_pars: { bar: 1, kitchen: 1 }, p_active: false,
    });
    expect((await db.from("current_stock").select("item_id").eq("item_id", both)).data).toEqual([]);
    const { count } = await (await adminDb())
      .from("stock_movements").select("*", { count: "exact", head: true }).eq("item_id", both);
    expect(count).toBe(2);
  });
});

describe("update_movement and delete_movement", () => {
  it("lets staf fix their own entry today, with one audit row per change (SC-005)", async () => {
    const db = await barDb();
    const item = await makeItem({ bar: 1 });
    await db.rpc("record_movement", rec(item, "masuk", 20));
    const id = await recordAndGetId(db, item, "keluar", 10);

    const { data, error } = await db.rpc("update_movement", {
      p_id: id, p_tipe: "keluar", p_qty: 1, p_catatan: "salah ketik", p_allow_negative: false,
    });
    expect(error).toBeNull();
    expect(data).toBe(19);
    expect(await changesOf(id)).toEqual([
      { change: "qty", old_value: "-10.00", new_value: "-1.00", changed_by: BAR_ID },
      { change: "catatan", old_value: null, new_value: "salah ketik", changed_by: BAR_ID },
    ]);

    expect((await db.rpc("delete_movement", { p_id: id })).data).toBe(20);
    const { data: row } = await service.from("stock_movements").select("deleted_at, deleted_by").eq("id", id).single();
    expect(row!.deleted_at).not.toBeNull();
    expect(row!.deleted_by).toBe(BAR_ID);
    expect((await changesOf(id)).at(-1)).toEqual({ change: "deleted", old_value: "-1.00", new_value: null, changed_by: BAR_ID });
    expect((await stockOf(item)).stok).toBe(20);
    expect((await db.rpc("delete_movement", { p_id: id })).error?.message).toBe("not_found");
  });

  it("refuses other users' entries, yesterday's entries and moved staf; admin may fix any (SC-003)", async () => {
    const db = await barDb();
    const item = await makeItem({ bar: 1, kitchen: 1 });
    const other = await createTestUser("staf", "bar");
    const otherDb = await signIn(other.email);
    const othersEntry = await recordAndGetId(otherDb, item, "masuk", 5);
    expect((await db.rpc("delete_movement", { p_id: othersEntry })).error?.message).toBe("not_owner");

    const { data: old } = await service.from("stock_movements").insert({
      item_id: item, location_id: "bar", tipe: "masuk", qty: 2, user_id: BAR_ID,
      created_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    }).select("id").single();
    const upd = { p_id: old!.id, p_tipe: "masuk", p_qty: 3, p_catatan: null, p_allow_negative: false };
    expect((await db.rpc("update_movement", upd)).error?.message).toBe("past_day");
    expect((await db.rpc("delete_movement", { p_id: old!.id })).error?.message).toBe("past_day");

    await service.from("profiles").update({ location_id: "kitchen" }).eq("id", other.id);
    expect((await otherDb.rpc("delete_movement", { p_id: othersEntry })).error?.message).toBe("not_allowed");

    const admin = await adminDb();
    expect((await admin.rpc("update_movement", upd)).error).toBeNull();
    expect((await admin.rpc("delete_movement", { p_id: old!.id })).error).toBeNull();
    expect((await stockOf(item)).stok).toBe(5);
  });

  it("warns when an edit makes stock negative", async () => {
    const db = await barDb();
    const item = await makeItem({ bar: 1 });
    await db.rpc("record_movement", rec(item, "masuk", 2));
    const id = await recordAndGetId(db, item, "keluar", 1);
    const args = { p_id: id, p_tipe: "keluar", p_qty: 3, p_catatan: null, p_allow_negative: false };
    expect((await db.rpc("update_movement", args)).error?.message).toBe("negative_stock");
    expect((await db.rpc("update_movement", { ...args, p_allow_negative: true })).data).toBe(-1);
  });
});

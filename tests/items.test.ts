import { describe, expect, it } from "vitest";
import { anonClient, createTestUser, serviceClient, signIn } from "./helpers";

const service = serviceClient();
// One admin session reused across tests: local Supabase limits sign-ins per 5 minutes.
let adminSession: ReturnType<typeof signIn> | undefined;
const adminDb = () => (adminSession ??= signIn("admin@sanasini.test"));
const ADMIN_ID = "00000000-0000-0000-0000-00000000a001";

const changesOf = async (itemId: string) =>
  (await service
    .from("item_changes")
    .select("change, location_id, old_value, new_value, changed_by")
    .eq("item_id", itemId)
    .order("id")).data!;

// Every call needs a unique name so tests never collide with each other or with the seed.
const uniqueName = () => `Test item ${crypto.randomUUID()}`;
const createArgs = (over: Record<string, unknown> = {}) => ({
  p_nama: uniqueName(),
  p_kategori: "Bahan kering",
  p_satuan: "kg",
  p_pars: { bar: 2 },
  ...over,
});

// Creates an item through the admin function and returns its id and name.
async function makeItem(pars: Record<string, number> = { bar: 2 }) {
  const db = await adminDb();
  const nama = uniqueName();
  const { data: id, error } = await db.rpc("admin_create_item", {
    p_nama: nama,
    p_kategori: "Bahan kering",
    p_satuan: "kg",
    p_pars: pars,
  });
  if (error) throw error;
  return { id: id as string, nama };
}

const updateArgs = (id: string, nama: string, over: Record<string, unknown> = {}) => ({
  p_id: id,
  p_nama: nama,
  p_kategori: "Bahan kering",
  p_satuan: "kg",
  p_pars: { bar: 2 },
  p_active: true,
  ...over,
});

const changedRows = async (itemId: string) =>
  (await changesOf(itemId)).filter((c) => c.change !== "created" && c.change !== "location_added");


describe("admin_create_item", () => {
  it("creates the item, one location row per location and its audit rows", async () => {
    const db = await adminDb();
    const nama = uniqueName();
    const { data: id, error } = await db.rpc("admin_create_item", {
      p_nama: nama,
      p_kategori: "Bahan kering",
      p_satuan: "kg",
      p_pars: { bar: 2, kitchen: 5.5 },
    });
    expect(error).toBeNull();

    const { data: item } = await service
      .from("items")
      .select("nama, kategori, satuan, active")
      .eq("id", id)
      .single();
    expect(item).toEqual({ nama, kategori: "Bahan kering", satuan: "kg", active: true });

    const { data: locations } = await service
      .from("item_locations")
      .select("location_id, par_level, active")
      .eq("item_id", id)
      .order("location_id");
    expect(locations).toEqual([
      { location_id: "bar", par_level: 2, active: true },
      { location_id: "kitchen", par_level: 5.5, active: true },
    ]);

    expect(await changesOf(id)).toEqual([
      { change: "created", location_id: null, old_value: null, new_value: `${nama}/Bahan kering/kg`, changed_by: ADMIN_ID },
      { change: "location_added", location_id: "bar", old_value: null, new_value: "2.00", changed_by: ADMIN_ID },
      { change: "location_added", location_id: "kitchen", old_value: null, new_value: "5.50", changed_by: ADMIN_ID },
    ]);
  });

  it("trims the name and refuses a duplicate in another case", async () => {
    const db = await adminDb();
    const nama = uniqueName();
    const first = await db.rpc("admin_create_item", { ...createArgs({ p_nama: `  ${nama}  ` }) });
    expect(first.error).toBeNull();
    const duplicate = await db.rpc("admin_create_item", { ...createArgs({ p_nama: nama.toUpperCase() }) });
    expect(duplicate.error?.message).toBe("nama_taken");
  });

  it("refuses a name used by an inactive item", async () => {
    const db = await adminDb(); // "Santan instan" is seeded inactive
    const { error } = await db.rpc("admin_create_item", { ...createArgs({ p_nama: "santan instan" }) });
    expect(error?.message).toBe("nama_taken");
  });

  it("refuses an invalid name, category, unit, location or par level", async () => {
    const db = await adminDb();
    const cases = [
      [createArgs({ p_nama: "   " }), "nama_required"],
      [createArgs({ p_kategori: "" }), "kategori_required"],
      [createArgs({ p_satuan: "liter" }), "invalid_satuan"],
      [createArgs({ p_pars: {} }), "location_required"],
      [createArgs({ p_pars: { gudang: 1 } }), "invalid_location"],
      [createArgs({ p_pars: { bar: -1 } }), "invalid_par"],
      [createArgs({ p_pars: { bar: 1.234 } }), "invalid_par"],
    ] as const;
    for (const [args, message] of cases) {
      const { error } = await db.rpc("admin_create_item", { ...args });
      expect(error?.message).toBe(message);
    }
  });

  it("is refused for a staf caller", async () => {
    const db = await signIn((await createTestUser("staf", "bar")).email);
    const { error } = await db.rpc("admin_create_item", { ...createArgs() });
    expect(error?.message).toBe("not_admin");
  });
});

describe("admin_update_item", () => {
  it("writes exactly one par_level row per par change", async () => {
    const db = await adminDb();
    const { id, nama } = await makeItem({ bar: 2, kitchen: 5 });
    const { error } = await db.rpc("admin_update_item", updateArgs(id, nama, { p_pars: { bar: 2, kitchen: 8 } }));
    expect(error).toBeNull();
    expect(await changedRows(id)).toEqual([
      { change: "par_level", location_id: "kitchen", old_value: "5.00", new_value: "8.00", changed_by: ADMIN_ID },
    ]);
  });

  it("writes nothing when nothing changes", async () => {
    const db = await adminDb();
    const { id, nama } = await makeItem({ bar: 2 });
    const before = await changesOf(id);
    const { error } = await db.rpc("admin_update_item", updateArgs(id, nama));
    expect(error).toBeNull();
    expect(await changesOf(id)).toEqual(before);
  });

  it("writes one row per changed field with old and new values", async () => {
    const db = await adminDb();
    const { id, nama } = await makeItem({ bar: 2 });
    const baru = uniqueName();
    await db.rpc("admin_update_item", updateArgs(id, nama, { p_nama: baru, p_kategori: "Kopi", p_satuan: "g" }));
    expect(await changedRows(id)).toEqual([
      { change: "nama", location_id: null, old_value: nama, new_value: baru, changed_by: ADMIN_ID },
      { change: "kategori", location_id: null, old_value: "Bahan kering", new_value: "Kopi", changed_by: ADMIN_ID },
      { change: "satuan", location_id: null, old_value: "kg", new_value: "g", changed_by: ADMIN_ID },
    ]);
  });

  it("audits deactivation", async () => {
    const db = await adminDb();
    const { id, nama } = await makeItem({ bar: 2 });
    await db.rpc("admin_update_item", updateArgs(id, nama, { p_active: false }));
    expect((await changesOf(id)).filter((c) => c.change === "active")).toEqual([
      { change: "active", location_id: null, old_value: "true", new_value: "false", changed_by: ADMIN_ID },
    ]);
  });

  it("dropping a location deactivates its row and keeps its par level", async () => {
    const db = await adminDb();
    const { id, nama } = await makeItem({ bar: 2, kitchen: 5 });
    await db.rpc("admin_update_item", updateArgs(id, nama, { p_pars: { kitchen: 5 } }));
    const { data: locations } = await service
      .from("item_locations")
      .select("location_id, par_level, active")
      .eq("item_id", id)
      .order("location_id");
    expect(locations).toEqual([
      { location_id: "bar", par_level: 2, active: false },
      { location_id: "kitchen", par_level: 5, active: true },
    ]);
    expect((await changesOf(id)).filter((c) => c.change === "location_removed")).toEqual([
      { change: "location_removed", location_id: "bar", old_value: "2.00", new_value: null, changed_by: ADMIN_ID },
    ]);
  });

  it("re-adding a location reactivates the row with the new par level", async () => {
    const db = await adminDb();
    const { id, nama } = await makeItem({ bar: 2, kitchen: 5 });
    await db.rpc("admin_update_item", updateArgs(id, nama, { p_pars: { kitchen: 5 } }));
    await db.rpc("admin_update_item", updateArgs(id, nama, { p_pars: { bar: 3, kitchen: 5 } }));
    const { data: bar } = await service
      .from("item_locations")
      .select("par_level, active")
      .eq("item_id", id)
      .eq("location_id", "bar")
      .single();
    expect(bar).toEqual({ par_level: 3, active: true });
    expect((await changesOf(id)).filter((c) => c.change === "location_added").map((r) => [r.location_id, r.new_value])).toEqual([
      ["bar", "2.00"],
      ["kitchen", "5.00"],
      ["bar", "3.00"],
    ]);
  });

  it("refuses removing the last location, an unknown id and a duplicate name", async () => {
    const db = await adminDb();
    const a = await makeItem({ bar: 2 });
    const b = await makeItem({ bar: 2 });
    const last = await db.rpc("admin_update_item", updateArgs(a.id, a.nama, { p_pars: {} }));
    expect(last.error?.message).toBe("location_required");
    const missing = await db.rpc("admin_update_item", updateArgs(crypto.randomUUID(), uniqueName()));
    expect(missing.error?.message).toBe("not_found");
    const duplicate = await db.rpc("admin_update_item", updateArgs(b.id, a.nama.toUpperCase()));
    expect(duplicate.error?.message).toBe("nama_taken");
  });

  it("hides a deactivated item from staff and shows it again when reactivated", async () => {
    const db = await adminDb();
    const { id, nama } = await makeItem({ bar: 2 });
    const barDb = await signIn("bar@sanasini.test");

    await db.rpc("admin_update_item", updateArgs(id, nama, { p_active: false }));
    expect((await barDb.from("items").select("id").eq("id", id)).data).toEqual([]);
    expect((await barDb.from("item_locations").select("item_id").eq("item_id", id)).data).toEqual([]);
    expect((await service.from("items").select("id, active").eq("id", id).single()).data).toEqual({ id, active: false });
    expect((await service.from("item_changes").select("id").eq("item_id", id)).data!.length).toBeGreaterThan(0);

    await db.rpc("admin_update_item", updateArgs(id, nama, { p_active: true }));
    expect((await barDb.from("items").select("id").eq("id", id)).data).toEqual([{ id }]);
  });
});


describe("item read access (RLS)", () => {
  // An item used in both locations, one per location, and one inactive item.
  async function fixtures() {
    const shared = await makeItem({ bar: 2, kitchen: 5 });
    const barOnly = await makeItem({ bar: 1 });
    const kitchenOnly = await makeItem({ kitchen: 3 });
    const inactive = await makeItem({ bar: 4 });
    await (await adminDb()).rpc("admin_update_item", updateArgs(inactive.id, inactive.nama, { p_active: false }));
    return { shared, barOnly, kitchenOnly, inactive };
  }

  it("staf Bar reads only active Bar items", async () => {
    const { shared, barOnly, kitchenOnly, inactive } = await fixtures();
    const ids = (await (await signIn("bar@sanasini.test")).from("items").select("id")).data!.map((r) => r.id);
    expect(ids).toContain(shared.id);
    expect(ids).toContain(barOnly.id);
    expect(ids).not.toContain(kitchenOnly.id);
    expect(ids).not.toContain(inactive.id);
  });

  it("staf Bar reads only its own active item_locations rows", async () => {
    const { shared, kitchenOnly, inactive } = await fixtures();
    const data = (await (await signIn("bar@sanasini.test")).from("item_locations").select("item_id, location_id, par_level")).data!;
    expect(data.every((r) => r.location_id === "bar")).toBe(true);
    expect(data.filter((r) => r.item_id === shared.id)).toEqual([
      { item_id: shared.id, location_id: "bar", par_level: 2 },
    ]);
    expect(data.some((r) => r.item_id === kitchenOnly.id)).toBe(false);
    expect(data.some((r) => r.item_id === inactive.id)).toBe(false);
  });

  it("staf reads no item_changes and cannot write to any table", async () => {
    const { shared } = await fixtures();
    const barDb = await signIn("bar@sanasini.test");
    const barId = "00000000-0000-0000-0000-00000000b001";
    expect((await barDb.from("item_changes").select("id")).data).toEqual([]);

    expect((await barDb.from("items").insert({ nama: "X", kategori: "X", satuan: "kg", created_by: barId }).select()).error).not.toBeNull();
    expect((await barDb.from("item_locations").insert({ item_id: shared.id, location_id: "bar", par_level: 9 }).select()).error).not.toBeNull();
    expect((await barDb.from("item_changes").insert({ item_id: shared.id, changed_by: barId, change: "created" })).error).not.toBeNull();

    expect((await barDb.from("items").update({ nama: "Hacked" }).eq("id", shared.id).select()).data).toEqual([]);
    expect((await barDb.from("items").delete().eq("id", shared.id).select()).data).toEqual([]);
    expect((await barDb.from("item_locations").update({ par_level: 99 }).eq("item_id", shared.id).select()).data).toEqual([]);

    // Nothing actually changed.
    expect((await service.from("items").select("nama").eq("id", shared.id).single()).data).toEqual({ nama: shared.nama });
    expect((await service.from("item_locations").select("par_level").eq("item_id", shared.id).eq("location_id", "bar").single()).data).toEqual({ par_level: 2 });
  });

  it("staf Kitchen is restricted the same way, mirrored", async () => {
    const { shared, barOnly, kitchenOnly } = await fixtures();
    const kitchenDb = await signIn("kitchen@sanasini.test");
    const ids = (await kitchenDb.from("items").select("id")).data!.map((r) => r.id);
    expect(ids).toContain(shared.id);
    expect(ids).toContain(kitchenOnly.id);
    expect(ids).not.toContain(barOnly.id);
    const locations = (await kitchenDb.from("item_locations").select("location_id")).data!;
    expect(locations.every((r) => r.location_id === "kitchen")).toBe(true);
  });

  it("anon reads nothing", async () => {
    await fixtures();
    expect((await anonClient().from("items").select("id")).data).toEqual([]);
    expect((await anonClient().from("item_locations").select("item_id")).data).toEqual([]);
    expect((await anonClient().from("item_changes").select("id")).data).toEqual([]);
  });

  it("admin reads every item and item_locations row, active and inactive", async () => {
    const { shared, inactive } = await fixtures();
    const db = await adminDb();
    expect((await db.from("items").select("id")).data!.map((r) => r.id)).toContain(inactive.id);
    const sharedLocations = (await db.from("item_locations").select("location_id").eq("item_id", shared.id)).data!;
    expect(sharedLocations.map((r) => r.location_id).sort()).toEqual(["bar", "kitchen"]);
  });
});

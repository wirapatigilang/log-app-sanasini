import { describe, expect, it } from "vitest";
import { anonClient, signIn } from "./helpers";

// One block per row of the access table in specs/001-role-location-access/contracts/database.md (SC-001).
const staff = [
  { email: "bar@sanasini.test", own: "bar", other: "kitchen", otherEmail: "kitchen@sanasini.test" },
  { email: "kitchen@sanasini.test", own: "kitchen", other: "bar", otherEmail: "bar@sanasini.test" },
] as const;

describe.each(staff)("staf $own", ({ email, own, other, otherEmail }) => {
  it("reads only its own location", async () => {
    const db = await signIn(email);
    const { data } = await db.from("locations").select("id");
    expect(data).toEqual([{ id: own }]);
  });

  it("reads only its own profile row", async () => {
    const db = await signIn(email);
    const { data } = await db.from("profiles").select("email");
    expect(data).toEqual([{ email }]);
  });

  it("sees only names of its location's users and admins", async () => {
    const db = await signIn(email);
    const { data, error } = await db.from("profile_names").select("*");
    expect(error).toBeNull();
    expect(data!.every((row) => Object.keys(row).sort().join() === "id,nama")).toBe(true);

    const service = (await import("./helpers")).serviceClient();
    const { data: allowed } = await service
      .from("profiles")
      .select("id")
      .or(`role.eq.admin,location_id.eq.${own}`);
    expect(data!.map((r) => r.id).sort()).toEqual(allowed!.map((r) => r.id).sort());

    const { data: otherProfile } = await service.from("profiles").select("id").eq("email", otherEmail).single();
    expect(data!.some((r) => r.id === otherProfile!.id)).toBe(false);
  });

  it("cannot change any profile, including its own role and location", async () => {
    const db = await signIn(email);
    const { data: me } = await db.from("profiles").select("id").single();
    const own = await db.from("profiles").update({ role: "admin", location_id: null }).eq("id", me!.id).select();
    expect(own.data ?? []).toEqual([]);
    const moved = await db.from("profiles").update({ location_id: other }).eq("id", me!.id).select();
    expect(moved.data ?? []).toEqual([]);
    const inserted = await db
      .from("profiles")
      .insert({ id: crypto.randomUUID(), nama: "X", email: "x@sanasini.test", role: "staf", location_id: other });
    expect(inserted.error).not.toBeNull();
  });

  it("cannot read or write the audit table", async () => {
    const db = await signIn(email);
    const { data } = await db.from("user_changes").select("*");
    expect(data ?? []).toEqual([]);
    const { data: me } = await db.from("profiles").select("id").single();
    const inserted = await db.from("user_changes").insert({ user_id: me!.id, changed_by: me!.id, change: "role" });
    expect(inserted.error).not.toBeNull();
  });
});

describe("anon", () => {
  it.each(["locations", "profiles", "profile_names", "user_changes"])("gets nothing from %s", async (table) => {
    const { data } = await anonClient().from(table).select("*");
    expect(data ?? []).toEqual([]);
  });
});

describe("admin (US4)", () => {
  it("reads both locations and every name", async () => {
    const db = await signIn("admin@sanasini.test");
    const { data: locations } = await db.from("locations").select("id").order("id");
    expect(locations).toEqual([{ id: "bar" }, { id: "kitchen" }]);
    const { count: names } = await db.from("profile_names").select("*", { count: "exact", head: true });
    const { count: all } = await (await import("./helpers")).serviceClient()
      .from("profiles").select("*", { count: "exact", head: true });
    expect(names).toBe(all);
  });
});

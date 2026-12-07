import { describe, expect, it } from "vitest";
import { PASSWORD, createTestUser, serviceClient, signIn } from "./helpers";

const service = serviceClient();
const adminDb = () => signIn("admin@sanasini.test");

async function newAuthUser() {
  const email = `test-${crypto.randomUUID()}@sanasini.test`;
  const { data, error } = await service.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
  if (error) throw error;
  return { id: data.user.id, email };
}

const changesOf = async (userId: string) =>
  (await service.from("user_changes").select("change, old_value, new_value, changed_by").eq("user_id", userId).order("id"))
    .data!;

const update = (id: string, nama: string, role: string, location: string | null, active: boolean) => ({
  p_id: id,
  p_nama: nama,
  p_role: role,
  p_location_id: location,
  p_active: active,
});

describe("admin_create_profile", () => {
  it("creates the profile and one audit row", async () => {
    const db = await adminDb();
    const { id, email } = await newAuthUser();
    const { error } = await db.rpc("admin_create_profile", {
      p_id: id, p_nama: "Baru", p_email: email, p_role: "staf", p_location_id: "kitchen",
    });
    expect(error).toBeNull();
    const { data } = await service.from("profiles").select("role, location_id, active").eq("id", id).single();
    expect(data).toEqual({ role: "staf", location_id: "kitchen", active: true });
    expect(await changesOf(id)).toEqual([
      { change: "created", old_value: null, new_value: "staf/kitchen", changed_by: "00000000-0000-0000-0000-00000000a001" },
    ]);
    await signIn(email); // can log in right away (SC-002)
  });

  it("refuses staf without location and admin with location", async () => {
    const db = await adminDb();
    const a = await newAuthUser();
    const noLoc = await db.rpc("admin_create_profile", {
      p_id: a.id, p_nama: "X", p_email: a.email, p_role: "staf", p_location_id: null,
    });
    expect(noLoc.error?.message).toBe("location_required");
    const withLoc = await db.rpc("admin_create_profile", {
      p_id: a.id, p_nama: "X", p_email: a.email, p_role: "admin", p_location_id: "bar",
    });
    expect(withLoc.error?.message).toBe("location_not_allowed");
  });
});

describe("admin_update_profile", () => {
  it("writes one audit row per changed field", async () => {
    const db = await adminDb();
    const user = await createTestUser("staf", "bar");
    const { data, error } = await db.rpc("admin_update_profile", update(user.id, "Nama Baru", "staf", "kitchen", true));
    expect(error).toBeNull();
    expect(data).toBe(false); // active did not change
    expect((await changesOf(user.id)).map(({ change, old_value, new_value }) => [change, old_value, new_value])).toEqual([
      ["nama", "Test staf", "Nama Baru"],
      ["location", "bar", "kitchen"],
    ]);
  });

  it("clears the location when staf becomes admin", async () => {
    const db = await adminDb();
    const user = await createTestUser("staf", "bar");
    await db.rpc("admin_update_profile", update(user.id, "Test staf", "admin", "bar", true));
    const { data } = await service.from("profiles").select("role, location_id").eq("id", user.id).single();
    expect(data).toEqual({ role: "admin", location_id: null });
  });

  it("refuses to leave zero active admins, including the admin's own account", async () => {
    const lone = await createTestUser("admin");
    const db = await signIn(lone.email);
    // Make `lone` the only active admin for this test.
    const others = (await service.from("profiles").select("id").eq("role", "admin").eq("active", true).neq("id", lone.id)).data!;
    await service.from("profiles").update({ active: false }).in("id", others.map((o) => o.id));
    try {
      const deactivate = await db.rpc("admin_update_profile", update(lone.id, "Test admin", "admin", null, false));
      expect(deactivate.error?.message).toBe("last_admin");
      const demote = await db.rpc("admin_update_profile", update(lone.id, "Test admin", "staf", "bar", true));
      expect(demote.error?.message).toBe("last_admin");
    } finally {
      await service.from("profiles").update({ active: true }).in("id", others.map((o) => o.id));
    }
  });

  it("refuses an admin deactivating their own account while other admins are active", async () => {
    const self = await createTestUser("admin");
    const db = await signIn(self.email);
    const { error } = await db.rpc("admin_update_profile", update(self.id, "Test admin", "admin", null, false));
    expect(error?.message).toBe("self_deactivate");
  });

  it("deactivation cuts off the user's existing session", async () => {
    const db = await adminDb();
    const user = await createTestUser("staf", "bar");
    const userDb = await signIn(user.email);
    await new Promise((r) => setTimeout(r, 1100)); // token iat is in whole seconds

    const { data, error } = await db.rpc("admin_update_profile", update(user.id, "Test staf", "staf", "bar", false));
    expect(error).toBeNull();
    expect(data).toBe(true);

    expect((await userDb.from("profiles").select("id")).data).toEqual([]);
    expect((await userDb.from("locations").select("id")).data).toEqual([]);
    expect((await userDb.from("profile_names").select("id")).data).toEqual([]);
    expect((await userDb.auth.refreshSession()).error).not.toBeNull(); // auth.sessions rows are gone

    // The server action bans the auth user; a new login then fails with user_banned.
    await service.auth.admin.updateUserById(user.id, { ban_duration: "876000h" });
    const login = await serviceClient().auth.signInWithPassword({ email: user.email, password: PASSWORD });
    expect(login.error?.code).toBe("user_banned");
  });
});

describe("admin_set_password", () => {
  it("changes the password, revokes existing sessions and audits without values", async () => {
    const db = await adminDb();
    const user = await createTestUser("staf", "kitchen");
    const userDb = await signIn(user.email);
    await new Promise((r) => setTimeout(r, 1100));

    expect((await db.rpc("admin_set_password", { p_id: user.id, p_password: "passwordbaru1" })).error).toBeNull();
    expect((await userDb.from("profiles").select("id")).data).toEqual([]);
    await expect(signIn(user.email)).rejects.toThrow(); // old password (US3/AC5)
    await signIn(user.email, "passwordbaru1");
    expect(await changesOf(user.id)).toEqual([
      { change: "password", old_value: null, new_value: null, changed_by: "00000000-0000-0000-0000-00000000a001" },
    ]);
  });

  it("refuses passwords shorter than 8 characters", async () => {
    const db = await adminDb();
    const user = await createTestUser("staf", "bar");
    expect((await db.rpc("admin_set_password", { p_id: user.id, p_password: "short" })).error?.message).toBe("weak_password");
  });
});

describe("password change outside admin_set_password", () => {
  it("is refused for a staf changing their own password (FR-006)", async () => {
    const user = await createTestUser("staf", "bar");
    const userDb = await signIn(user.email);
    expect((await userDb.auth.updateUser({ password: "gantisendiri1" })).error).not.toBeNull();
    await signIn(user.email); // old password still works
  });
});

describe("staf calling admin functions", () => {
  it("gets not_admin from every function", async () => {
    const db = await signIn("bar@sanasini.test");
    const target = await createTestUser("staf", "bar");
    const calls = [
      db.rpc("admin_create_profile", { p_id: target.id, p_nama: "X", p_email: "x@sanasini.test", p_role: "staf", p_location_id: "bar" }),
      db.rpc("admin_update_profile", update(target.id, "X", "admin", null, true)),
      db.rpc("admin_set_password", { p_id: target.id, p_password: "password999" }),
    ];
    for (const { error } of await Promise.all(calls)) expect(error?.message).toBe("not_admin");
  });
});

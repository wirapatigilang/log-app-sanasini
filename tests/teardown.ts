import { serviceClient } from "./helpers";

// Removes everything the test run created, so the local app stays clean and admin@sanasini.test
// is again the only admin (quickstart step 8). Local test data only: Constitution I's
// "never delete" covers cafe data, and tests only run against .env.local.
export async function teardown() {
  const db = serviceClient();
  const check = ({ error }: { error: unknown }) => {
    if (error) throw error;
  };

  const users = (await db.from("profiles").select("id").like("email", "test-%@sanasini.test")).data ?? [];
  const userIds = users.map((u) => u.id);
  const items = (await db.from("items").select("id").like("nama", "Test item %")).data ?? [];
  const itemIds = items.map((i) => i.id);

  const moves = (await db.from("stock_movements").select("id")
    .or(`item_id.in.(${itemIds}),user_id.in.(${userIds})`)).data ?? [];
  const moveIds = moves.map((m) => m.id);
  check(await db.from("stock_movement_changes").delete().in("movement_id", moveIds));
  check(await db.from("stock_movements").delete().in("id", moveIds));
  check(await db.from("item_changes").delete().in("item_id", itemIds));
  check(await db.from("item_locations").delete().in("item_id", itemIds));
  check(await db.from("items").delete().in("id", itemIds));
  check(await db.from("user_changes").delete().or(`user_id.in.(${userIds}),changed_by.in.(${userIds})`));
  check(await db.from("profiles").delete().in("id", userIds));
  // Includes auth users created without a profile (admin-users.test.ts newAuthUser).
  const { data, error } = await db.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  for (const u of data.users.filter((u) => /^test-.*@sanasini\.test$/.test(u.email ?? ""))) {
    check(await db.auth.admin.deleteUser(u.id));
  }
}

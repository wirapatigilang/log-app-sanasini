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

  // Daftar belanja: rows of test items, then lists the tests made (today's and those dated 2000).
  check(await db.from("purchase_list_items").delete().in("item_id", itemIds));
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const lists = (await db.from("purchase_lists").select("id").or(`tanggal.eq.${today},tanggal.lt.2001-01-01`)).data ?? [];
  check(await db.from("purchase_list_items").delete().in("list_id", lists.map((l) => l.id)));
  check(await db.from("purchase_lists").delete().in("id", lists.map((l) => l.id)));
  check(await db.from("app_settings").update({ updated_by: null }).in("updated_by", userIds));

  const moves = (await db.from("stock_movements").select("id")
    .or(`item_id.in.(${itemIds}),user_id.in.(${userIds})`)).data ?? [];
  const moveIds = moves.map((m) => m.id);
  check(await db.from("stock_movement_changes").delete().in("movement_id", moveIds));
  check(await db.from("stock_movements").delete().in("id", moveIds));

  // Opname sessions the tests touched: counts on test items, test users' sessions, empty discarded drafts.
  const counted = (await db.from("opname_counts").select("session_id").in("item_id", itemIds)).data ?? [];
  const byUser = (await db.from("opname_sessions").select("id").in("started_by", userIds)).data ?? [];
  const all = (await db.from("opname_sessions").select("id, status, opname_counts(item_id)")).data ?? [];
  const empty = all.filter((s) => s.status === "discarded" && s.opname_counts.length === 0);
  const sessionIds = [...new Set([...counted.map((c) => c.session_id), ...[...byUser, ...empty].map((s) => s.id)])];
  check(await db.from("stock_movements").delete().in("opname_session_id", sessionIds));
  check(await db.from("opname_counts").delete().or(`session_id.in.(${sessionIds}),item_id.in.(${itemIds})`));
  check(await db.from("opname_sessions").delete().in("id", sessionIds));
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

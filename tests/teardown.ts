import { serviceClient } from "./helpers";

// Test admins left active would make admin@sanasini.test "not the last admin", so the manual
// last-admin check (quickstart step 8) would deactivate it instead of refusing.
export async function teardown() {
  const { error } = await serviceClient()
    .from("profiles").update({ active: false }).eq("role", "admin").like("email", "test-%");
  if (error) throw error;
}

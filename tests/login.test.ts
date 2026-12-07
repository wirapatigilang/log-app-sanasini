import { describe, expect, it } from "vitest";
import { anonClient, signIn } from "./helpers";

describe("login (US1)", () => {
  it("staf reads exactly their own profile and location", async () => {
    const bar = await signIn("bar@sanasini.test");
    const { data: profiles } = await bar.from("profiles").select("email, role, location_id");
    expect(profiles).toEqual([{ email: "bar@sanasini.test", role: "staf", location_id: "bar" }]);
    const { data: locations } = await bar.from("locations").select("id");
    expect(locations).toEqual([{ id: "bar" }]);
  });

  it("wrong password gives the same error for known and unknown emails (FR-016)", async () => {
    const attempt = (email: string) =>
      anonClient().auth.signInWithPassword({ email, password: "wrong-password" });
    const [known, unknown] = await Promise.all([
      attempt("bar@sanasini.test"),
      attempt("nobody@sanasini.test"),
    ]);
    expect(known.error?.code).toBe("invalid_credentials");
    expect(unknown.error?.code).toBe(known.error?.code);
    expect(unknown.error?.message).toBe(known.error?.message);
  });
});

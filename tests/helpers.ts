import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

export const PASSWORD = "password123";

export const serviceClient = () =>
  createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, noSession);

export const anonClient = () => createClient(url, anonKey, noSession);

export async function signIn(email: string, password = PASSWORD): Promise<SupabaseClient> {
  const client = anonClient();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return client;
}

// shortcut: test users stay in the database (tests/teardown.ts deactivates test admins);
// `npx supabase db reset` clears them all locally.
export async function createTestUser(role: "admin" | "staf", location: "bar" | "kitchen" | null = null) {
  const admin = serviceClient();
  const email = `test-${crypto.randomUUID()}@sanasini.test`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
  if (error) throw error;
  const id = data.user.id;
  const { error: profileError } = await admin
    .from("profiles")
    .insert({ id, nama: `Test ${role}`, email, role, location_id: location });
  if (profileError) throw profileError;
  return { id, email };
}

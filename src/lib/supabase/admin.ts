import { createClient } from "@supabase/supabase-js";

// Service role bypasses RLS: server code only, and only after requireAdmin().
export const createAdminClient = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

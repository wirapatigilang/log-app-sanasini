import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Profile = {
  id: string;
  nama: string;
  role: "admin" | "staf";
  location_id: "bar" | "kitchen" | null;
};

// RLS returns the own row only while the account is active and the session is not revoked,
// so a missing row means "treat as signed out" (FR-008, FR-014).
export const getProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return null;
  const { data } = await supabase
    .from("profiles")
    .select("id, nama, role, location_id")
    .eq("id", auth.claims.sub)
    .maybeSingle();
  return data;
});

export async function getCurrentUser(): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  return profile;
}

export const homePath = (p: Profile) => `/stok/${p.location_id ?? "bar"}`;

/** Who may change the daftar belanja; feature 006 adds supervisor here and in app.can_manage_purchase(). */
export const canManagePurchase = (p: Profile) => p.role === "admin";

export async function requireAdmin(): Promise<Profile> {
  const profile = await getCurrentUser();
  if (profile.role !== "admin") redirect(homePath(profile));
  return profile;
}

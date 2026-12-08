import type { SupabaseClient } from "@supabase/supabase-js";

/** Last saved opname (with saver name) and the open draft (with its count) per location. */
export async function opnameStatus(supabase: SupabaseClient, locations: string[]) {
  const [saved, { data: drafts }, { data: names }] = await Promise.all([
    Promise.all(
      locations.map(async (loc) => {
        const { data } = await supabase
          .from("opname_sessions")
          .select("location_id, saved_at, saved_by")
          .eq("status", "saved")
          .eq("location_id", loc)
          .order("saved_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        return data;
      }),
    ),
    supabase
      .from("opname_sessions")
      .select("location_id, opname_counts(fisik)")
      .eq("status", "draft")
      .in("location_id", locations),
    supabase.from("profile_names").select("id, nama"),
  ]);
  const nameOf = new Map((names ?? []).map((n) => [n.id, n.nama as string]));
  return Object.fromEntries(
    locations.map((loc) => {
      const last = saved.find((s) => s?.location_id === loc);
      const draft = drafts?.find((d) => d.location_id === loc);
      return [
        loc,
        {
          lastAt: last?.saved_at as string | undefined,
          lastBy: last ? nameOf.get(last.saved_by) : undefined,
          draftCounted: draft ? draft.opname_counts.filter((c: { fisik: number | null }) => c.fisik !== null).length : null,
        },
      ];
    }),
  );
}

import type { Profile } from "@/lib/auth";
import { startOfTodayWib } from "@/lib/date";
import type { createClient } from "@/lib/supabase/server";
import type { TodayRow } from "./today-list";

/** Today's movements at a location; staf see only their own, admin see everyone's with the recorder name. */
export async function loadToday(supabase: Awaited<ReturnType<typeof createClient>>, lokasi: string, user: Profile) {
  const isAdmin = user.role === "admin";
  let query = supabase
    .from("stock_movements")
    .select("id, location_id, tipe, qty, catatan, created_at, user_id, items(nama, satuan)")
    .eq("location_id", lokasi)
    .is("deleted_at", null)
    .gte("created_at", startOfTodayWib())
    .order("created_at", { ascending: false });
  if (!isAdmin) query = query.eq("user_id", user.id);
  const [{ data: moves }, { data: names }] = await Promise.all([
    query,
    isAdmin ? supabase.from("profile_names").select("id, nama") : Promise.resolve({ data: [] }),
  ]);
  const nameOf = new Map((names ?? []).map((n) => [n.id, n.nama]));
  return (moves ?? []).map((m): TodayRow => {
    const item = m.items as unknown as { nama: string; satuan: string };
    return {
      id: m.id,
      location_id: m.location_id,
      tipe: m.tipe,
      jumlah: m.tipe === "opname" ? m.qty : Math.abs(m.qty),
      catatan: m.catatan,
      created_at: m.created_at,
      nama: item.nama,
      satuan: item.satuan,
      recorder: isAdmin ? (nameOf.get(m.user_id) ?? null) : null,
    };
  });
}

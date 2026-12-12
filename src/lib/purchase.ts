import type { createClient } from "@/lib/supabase/server";
import { todayYmd } from "@/lib/date";

type Db = Awaited<ReturnType<typeof createClient>>;

export type ListRow = {
  id: string;
  item_id: string;
  location_id: string;
  nama: string;
  satuan: string;
  stok: number;
  par_level: number;
  qty_saran: number | null;
  qty_final: number;
  bought: boolean;
};
export type List = { id: string; tanggal: string; status: "draft" | "selesai" };

/** "07.00" from the settings time "07:00:00". */
export async function listTime(db: Db) {
  const { data } = await db.from("app_settings").select("purchase_list_time").single();
  return (data?.purchase_list_time ?? "07:00").slice(0, 5).replace(":", ".");
}

/** A list with its non-removed rows; RLS keeps staf to their location's rows. */
export async function loadList(db: Db, tanggal: string): Promise<{ list: List; rows: ListRow[] } | null> {
  const { data: list } = await db.from("purchase_lists").select("id, tanggal, status").eq("tanggal", tanggal).maybeSingle();
  if (!list) return null;
  const { data } = await db
    .from("purchase_list_items")
    .select("id, item_id, location_id, stok, par_level, qty_saran, qty_final, bought_at, items(nama, satuan)")
    .eq("list_id", list.id)
    .is("removed_at", null);
  const rows = (data ?? [])
    .map((r) => {
      const item = r.items as unknown as { nama: string; satuan: string };
      return {
        id: r.id, item_id: r.item_id, location_id: r.location_id, nama: item.nama, satuan: item.satuan,
        stok: Number(r.stok), par_level: Number(r.par_level), qty_saran: r.qty_saran === null ? null : Number(r.qty_saran),
        qty_final: Number(r.qty_final), bought: r.bought_at !== null,
      };
    })
    .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
  return { list: list as List, rows };
}

/** Today's list summary for Beranda: progress over the rows the caller can see. */
export async function todayPurchase(db: Db) {
  const [today, time] = await Promise.all([loadList(db, todayYmd()), listTime(db)]);
  if (!today) return { listId: null, done: false, bought: 0, total: 0, time };
  return {
    listId: today.list.id,
    done: today.list.status === "selesai",
    bought: today.rows.filter((r) => r.bought).length,
    total: today.rows.length,
    time,
  };
}

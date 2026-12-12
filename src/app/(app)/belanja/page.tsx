import Link from "next/link";
import { revalidatePath } from "next/cache";
import { ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { canManagePurchase, getCurrentUser } from "@/lib/auth";
import { dateLabel, todayYmd } from "@/lib/date";
import { listTime, loadList } from "@/lib/purchase";
import { createClient } from "@/lib/supabase/server";
import { createNow, setTime } from "./actions";
import { PurchaseList } from "./purchase-list";

export default async function BelanjaPage() {
  const user = await getCurrentUser();
  const manager = canManagePurchase(user);
  const supabase = await createClient();
  await supabase.rpc("purchase_list_ensure"); // creates today's list once the set time has passed (FR-013)
  const today = todayYmd();
  const [current, time, { data: history }, { data: stock }] = await Promise.all([
    loadList(supabase, today),
    listTime(supabase),
    supabase
      .from("purchase_lists")
      .select("tanggal, status, purchase_list_items(bought_at, removed_at)")
      .lt("tanggal", today)
      .order("tanggal", { ascending: false })
      .limit(30),
    manager
      ? supabase.from("current_stock").select("item_id, location_id, nama, satuan, stok").order("nama")
      : Promise.resolve({ data: [] }),
  ]);

  async function create() {
    "use server";
    await createNow();
  }
  async function saveTime(form: FormData) {
    "use server";
    await setTime(String(form.get("time") ?? ""));
    revalidatePath("/belanja");
  }

  return (
    <>
      <PageHeader title="Daftar belanja" subtitle={dateLabel(today)} />
      {current ? (
        <PurchaseList
          list={current.list}
          rows={current.rows}
          canEdit={manager && current.list.status === "draft"}
          canReopen={manager && current.list.status === "selesai"}
          candidates={(stock ?? []).map((s) => ({ ...s, stok: Number(s.stok) }))}
        />
      ) : (
        <section className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
          <p className="text-muted-foreground">Daftar hari ini dibuat otomatis pukul {time}</p>
          {manager && (
            <form action={create}>
              <Button type="submit" className="w-full">
                Buat sekarang
              </Button>
            </form>
          )}
        </section>
      )}

      {user.role === "admin" && (
        <details className="rounded-2xl border bg-card px-4 py-3">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm [&::-webkit-details-marker]:hidden">
            <span className="text-muted-foreground">Dibuat otomatis pukul {time}</span>
            <span className="font-semibold text-teal-dark">Ubah</span>
          </summary>
          <form action={saveTime} className="flex gap-2 pt-2">
            <Input type="time" name="time" required defaultValue={time.replace(".", ":")} aria-label="Jam pembuatan daftar" />
            <Button type="submit" variant="outline">
              Simpan
            </Button>
          </form>
        </details>
      )}

      {!!history?.length && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">Riwayat</h2>
          <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
            {history.map((h) => {
              const rows = h.purchase_list_items.filter((r) => r.removed_at === null);
              return (
                <li key={h.tanggal}>
                  <Link href={`/belanja/${h.tanggal}`} className="flex min-h-14 items-center gap-3 px-4 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{dateLabel(h.tanggal)}</span>
                      <span className="block text-sm text-muted-foreground">
                        {h.status === "selesai" ? "Selesai" : "Draf"}, {rows.filter((r) => r.bought_at).length}/{rows.length} dibeli
                      </span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}

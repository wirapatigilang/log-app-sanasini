import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { dateLabel, todayYmd } from "@/lib/date";
import { loadList } from "@/lib/purchase";
import { createClient } from "@/lib/supabase/server";
import { PurchaseList } from "../purchase-list";

/** An earlier list, read-only for everyone (FR-009, FR-010). */
export default async function PastListPage({ params }: PageProps<"/belanja/[tanggal]">) {
  const { tanggal } = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal) || Number.isNaN(Date.parse(tanggal))) redirect("/belanja");
  if (tanggal >= todayYmd()) redirect("/belanja");
  const found = await loadList(await createClient(), tanggal);
  return (
    <>
      <PageHeader title="Daftar belanja" subtitle={dateLabel(tanggal)} />
      {found ? (
        <PurchaseList list={found.list} rows={found.rows} canEdit={false} canReopen={false} />
      ) : (
        <p className="rounded-2xl border bg-card px-4 py-6 text-center text-sm text-muted-foreground">
          Tidak ada daftar belanja untuk tanggal ini
        </p>
      )}
    </>
  );
}

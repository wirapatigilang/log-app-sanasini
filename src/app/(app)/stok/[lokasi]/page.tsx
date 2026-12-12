import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronRight, ClipboardCheck, ShoppingCart } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getCurrentUser, homePath } from "@/lib/auth";
import { lastOpnameText } from "@/lib/date";
import { opnameStatus } from "@/lib/opname";
import { createClient } from "@/lib/supabase/server";
import { StockList } from "./stock-list";
import { TodayList } from "./today-list";
import { loadToday } from "./today";

export default async function StokPage({ params, searchParams }: PageProps<"/stok/[lokasi]">) {
  const [{ lokasi }, { opname: saved }, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  if (user.role === "staf" && lokasi !== user.location_id) redirect(homePath(user));
  const isAdmin = user.role === "admin";

  const supabase = await createClient();
  const [{ data: locations }, { data: stock }, todayRows] = await Promise.all([
    supabase.from("locations").select("id, nama").order("id"),
    supabase
      .from("current_stock")
      .select("item_id, nama, satuan, par_level, stok, is_kritis")
      .eq("location_id", lokasi)
      .order("nama"),
    loadToday(supabase, lokasi, user),
  ]);
  const location = locations?.find((l) => l.id === lokasi);
  if (!location) notFound();
  const opname = (await opnameStatus(supabase, [lokasi]))[lokasi]; // draftCounted 0 = draft opened but empty

  return (
    <>
      <PageHeader title="Stok" subtitle={location.nama} />
      {isAdmin && (
        <Tabs value={lokasi}>
          <TabsList className="w-full">
            {locations!.map((l) => (
              <TabsTrigger key={l.id} value={l.id} asChild>
                <Link href={`/stok/${l.id}`}>{l.nama}</Link>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}
      {typeof saved === "string" && (
        <p role="status" className="rounded-2xl bg-teal-subtle px-4 py-3 text-sm font-semibold text-teal-dark">
          Opname tersimpan, {saved} barang disesuaikan
        </p>
      )}
      <Link
        href={`/opname/${lokasi}`}
        prefetch={false}
        className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-teal-subtle text-teal-dark">
          <ClipboardCheck className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">
            {opname.draftCounted ? `Lanjutkan opname (${opname.draftCounted} dihitung)` : "Mulai opname"}
          </span>
          <span className="block truncate text-sm text-muted-foreground">{lastOpnameText(opname.lastAt, opname.lastBy)}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
      <Link href="/belanja" className="flex min-h-11 items-center gap-2 text-sm font-semibold text-teal-dark">
        <ShoppingCart className="size-4" aria-hidden />
        Daftar belanja hari ini · {(stock ?? []).filter((s) => s.is_kritis).length} barang kritis
      </Link>
      <StockList rows={stock ?? []} />
      <TodayList rows={todayRows} title={isAdmin ? "Catatan hari ini" : "Catatan saya hari ini"} />
    </>
  );
}

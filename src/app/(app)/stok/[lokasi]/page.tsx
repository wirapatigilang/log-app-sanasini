import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Package } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getCurrentUser, homePath } from "@/lib/auth";
import { todayWib } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";

type StockRow = {
  par_level: number;
  items: { id: string; nama: string; kategori: string; satuan: string };
};

const fmt = (n: number) => new Intl.NumberFormat("id-ID").format(n);

export default async function StokPage({ params }: PageProps<"/stok/[lokasi]">) {
  const [{ lokasi }, user] = await Promise.all([params, getCurrentUser()]);
  if (user.role === "staf" && lokasi !== user.location_id) redirect(homePath(user));

  const supabase = await createClient();
  const { data: locations } = await supabase.from("locations").select("id, nama").order("id");
  const location = locations?.find((l) => l.id === lokasi);
  if (!location) notFound();

  // Active rows of active items in this location (RLS keeps staf to their own location).
  const { data } = await supabase
    .from("item_locations")
    .select("par_level, items!inner(id, nama, kategori, satuan, active)")
    .eq("location_id", lokasi)
    .eq("active", true)
    .eq("items.active", true)
    .order("items(nama)"); // sorts the rows; `referencedTable` would only sort the embed
  const rows = (data ?? []) as unknown as StockRow[];

  return (
    <>
      <PageHeader title="Stok" subtitle={`${todayWib()} · ${location.nama}`} />
      {user.role === "admin" && (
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
      {rows.length === 0 ? (
        <section className="flex flex-col items-center gap-2 rounded-2xl bg-card px-4 py-10 text-center">
          <Package className="size-6 text-muted-foreground" aria-hidden />
          <p className="text-sm text-muted-foreground">Belum ada barang</p>
        </section>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl bg-card">
          {rows.map((row) => (
            <li key={row.items.id} className="px-4 py-3">
              <p className="font-semibold">{row.items.nama}</p>
              <p className="text-xs font-medium text-muted-foreground">
                {row.items.kategori} · par {fmt(row.par_level)} {row.items.satuan}
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

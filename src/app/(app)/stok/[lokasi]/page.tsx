import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getCurrentUser, homePath } from "@/lib/auth";
import { startOfTodayWib, todayWib } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";
import { StockList } from "./stock-list";
import { TodayList, type TodayRow } from "./today-list";

export default async function StokPage({ params }: PageProps<"/stok/[lokasi]">) {
  const [{ lokasi }, user] = await Promise.all([params, getCurrentUser()]);
  if (user.role === "staf" && lokasi !== user.location_id) redirect(homePath(user));
  const isAdmin = user.role === "admin";

  const supabase = await createClient();
  let today = supabase
    .from("stock_movements")
    .select("id, location_id, tipe, qty, catatan, created_at, user_id, items(nama, satuan)")
    .eq("location_id", lokasi)
    .is("deleted_at", null)
    .gte("created_at", startOfTodayWib())
    .order("created_at", { ascending: false });
  if (!isAdmin) today = today.eq("user_id", user.id);

  const [{ data: locations }, { data: stock }, { data: moves }, { data: names }] = await Promise.all([
    supabase.from("locations").select("id, nama").order("id"),
    supabase
      .from("current_stock")
      .select("item_id, nama, satuan, par_level, stok, is_kritis")
      .eq("location_id", lokasi)
      .order("nama"),
    today,
    isAdmin ? supabase.from("profile_names").select("id, nama") : Promise.resolve({ data: [] }),
  ]);
  const location = locations?.find((l) => l.id === lokasi);
  if (!location) notFound();

  const nameOf = new Map((names ?? []).map((n) => [n.id, n.nama]));
  const todayRows: TodayRow[] = (moves ?? []).map((m) => {
    const item = m.items as unknown as { nama: string; satuan: string };
    return {
      id: m.id,
      location_id: m.location_id,
      tipe: m.tipe,
      jumlah: Math.abs(m.qty),
      catatan: m.catatan,
      created_at: m.created_at,
      nama: item.nama,
      satuan: item.satuan,
      recorder: isAdmin ? (nameOf.get(m.user_id) ?? null) : null,
    };
  });

  return (
    <>
      <PageHeader title="Stok" subtitle={`${todayWib()} · ${location.nama}`} />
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
      <StockList rows={stock ?? []} />
      <TodayList rows={todayRows} title={isAdmin ? "Catatan hari ini" : "Catatan saya hari ini"} />
    </>
  );
}

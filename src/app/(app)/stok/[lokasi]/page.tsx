import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Package } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getCurrentUser, homePath } from "@/lib/auth";
import { todayWib } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";

export default async function StokPage({ params }: PageProps<"/stok/[lokasi]">) {
  const [{ lokasi }, user] = await Promise.all([params, getCurrentUser()]);
  if (user.role === "staf" && lokasi !== user.location_id) redirect(homePath(user));

  const supabase = await createClient();
  const { data: locations } = await supabase.from("locations").select("id, nama").order("id");
  const location = locations?.find((l) => l.id === lokasi);
  if (!location) notFound();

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
      <section className="flex flex-col items-center gap-2 rounded-2xl bg-card px-4 py-10 text-center">
        <Package className="size-6 text-muted-foreground" aria-hidden />
        <h2 className="font-semibold">Stok {location.nama}</h2>
        <p className="text-sm text-muted-foreground">Belum ada data stok</p>
      </section>
    </>
  );
}

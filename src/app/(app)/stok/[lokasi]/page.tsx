import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getCurrentUser, homePath } from "@/lib/auth";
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
      {user.role === "admin" && (
        <Tabs value={lokasi}>
          <TabsList className="h-11 w-full">
            {locations!.map((l) => (
              <TabsTrigger key={l.id} value={l.id} asChild>
                <Link href={`/stok/${l.id}`}>{l.nama}</Link>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}
      <h1 className="text-xl font-semibold">Stok {location.nama}</h1>
      <p className="text-muted-foreground">Belum ada data stok</p>
    </>
  );
}

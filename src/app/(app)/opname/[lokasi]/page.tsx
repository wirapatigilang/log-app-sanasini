import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getCurrentUser } from "@/lib/auth";
import { timeWib } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";
import { OpnameForm, type OpnameRow } from "./opname-form";

export default async function OpnamePage({ params }: PageProps<"/opname/[lokasi]">) {
  const [{ lokasi }, user] = await Promise.all([params, getCurrentUser()]);
  if (user.role === "staf" && lokasi !== user.location_id) redirect(`/opname/${user.location_id ?? "bar"}`);
  const isAdmin = user.role === "admin";

  const supabase = await createClient();
  const { data: locations } = await supabase.from("locations").select("id, nama").order("id");
  const location = locations?.find((l) => l.id === lokasi);
  if (!location) notFound();

  const { data: sessionId, error } = await supabase.rpc("opname_start", { p_location_id: lokasi });
  if (error) throw error;

  const [{ data: session }, { data: stock }, { data: counts }, { data: names }] = await Promise.all([
    supabase.from("opname_sessions").select("started_by, started_at").eq("id", sessionId).single(),
    supabase.from("current_stock").select("item_id, nama, satuan, stok").eq("location_id", lokasi).order("nama"),
    supabase.from("opname_counts").select("item_id, fisik, stok_pembanding, counted_by, counted_at").eq("session_id", sessionId),
    supabase.from("profile_names").select("id, nama"),
  ]);
  const nameOf = new Map((names ?? []).map((n) => [n.id, n.nama as string]));
  const countOf = new Map((counts ?? []).filter((c) => c.fisik !== null).map((c) => [c.item_id, c]));

  const rows: OpnameRow[] = (stock ?? []).map((s) => {
    const c = countOf.get(s.item_id);
    return {
      itemId: s.item_id,
      nama: s.nama,
      satuan: s.satuan,
      stok: Number(s.stok),
      fisik: c ? Number(c.fisik) : null,
      pembanding: c ? Number(c.stok_pembanding) : null,
      countedBy: c ? (nameOf.get(c.counted_by) ?? null) : null,
      countedAt: c?.counted_at ?? null,
    };
  });

  return (
    <>
      <PageHeader
        title="Opname"
        subtitle={`${location.nama}, draf dimulai ${timeWib(session!.started_at)} oleh ${nameOf.get(session!.started_by) ?? "—"}`}
      />
      {isAdmin && (
        <Tabs value={lokasi}>
          <TabsList className="w-full">
            {locations!.map((l) => (
              <TabsTrigger key={l.id} value={l.id} asChild>
                <Link href={`/opname/${l.id}`}>{l.nama}</Link>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}
      <OpnameForm
        key={sessionId}
        sessionId={sessionId}
        location={lokasi}
        rows={rows}
        me={user.nama}
        canDiscard={isAdmin || session!.started_by === user.id}
      />
    </>
  );
}

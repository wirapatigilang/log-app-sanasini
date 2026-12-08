import { PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { ItemList, type ItemRow } from "./item-list";

export default async function BarangPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("items")
    .select("id, nama, kategori, satuan, active, item_locations(location_id, par_level, active)")
    .order("nama");
  const items: ItemRow[] = (data ?? []).map((i) => ({
    id: i.id,
    nama: i.nama,
    kategori: i.kategori,
    satuan: i.satuan,
    active: i.active,
    pars: i.item_locations,
  }));
  const categories = [...new Set(items.map((i) => i.kategori))].sort((a, b) => a.localeCompare(b, "id"));

  return (
    <>
      <PageHeader title="Barang" subtitle={`${items.length} barang`} />
      <ItemList items={items} categories={categories} />
    </>
  );
}

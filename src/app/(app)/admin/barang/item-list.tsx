"use client";

import { useState } from "react";
import { ChevronRight, Plus, Search } from "lucide-react";
import { fabClassName } from "@/components/fab";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ItemForm, type ItemForForm } from "./item-form";

export type ItemRow = {
  id: string;
  nama: string;
  kategori: string;
  satuan: string;
  active: boolean;
  pars: { location_id: string; par_level: number; active: boolean }[];
};

const LOCATION_LABEL: Record<string, string> = { bar: "Bar", kitchen: "Kitchen" };
const fmt = (n: number) => new Intl.NumberFormat("id-ID").format(n);

function parSummary(item: ItemRow) {
  return item.pars
    .filter((p) => p.active)
    .sort((a, b) => a.location_id.localeCompare(b.location_id))
    .map((p) => `${LOCATION_LABEL[p.location_id] ?? p.location_id} ${fmt(p.par_level)}`)
    .join(" dan ");
}

function toForm(item: ItemRow): ItemForForm {
  return {
    id: item.id,
    nama: item.nama,
    kategori: item.kategori,
    satuan: item.satuan,
    active: item.active,
    pars: Object.fromEntries(
      item.pars.filter((p) => p.active).map((p) => [p.location_id, p.par_level]),
    ),
  };
}

function Filter({
  value,
  onChange,
  options,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  label: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-full px-2" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function ItemList({ items, categories }: { items: ItemRow[]; categories: string[] }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ItemForForm>();
  const [seq, setSeq] = useState(0);
  const [query, setQuery] = useState("");
  const [kategori, setKategori] = useState("all");
  const [lokasi, setLokasi] = useState("all");
  const [status, setStatus] = useState("aktif");

  const openNew = () => {
    setEditing(undefined);
    setSeq((s) => s + 1);
    setOpen(true);
  };
  const openEdit = (item: ItemRow) => {
    setEditing(toForm(item));
    setSeq((s) => s + 1);
    setOpen(true);
  };

  const needle = query.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (needle && !item.nama.toLowerCase().includes(needle)) return false;
    if (kategori !== "all" && item.kategori !== kategori) return false;
    if (lokasi !== "all" && !item.pars.some((p) => p.active && p.location_id === lokasi)) return false;
    if (status === "aktif" && !item.active) return false;
    if (status === "nonaktif" && item.active) return false;
    return true;
  });

  return (
    <>
      <button type="button" onClick={openNew} className={fabClassName}>
        <Plus className="size-6" aria-hidden />
        Barang
      </button>

      {items.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              placeholder="Cari nama barang"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Cari barang"
              className="pl-11"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Filter
              label="Filter kategori"
              value={kategori}
              onChange={setKategori}
              options={[{ value: "all", label: "Semua" }, ...categories.map((c) => ({ value: c, label: c }))]}
            />
            <Filter
              label="Filter lokasi"
              value={lokasi}
              onChange={setLokasi}
              options={[
                { value: "all", label: "Semua" },
                { value: "bar", label: "Bar" },
                { value: "kitchen", label: "Kitchen" },
              ]}
            />
            <Filter
              label="Filter status"
              value={status}
              onChange={setStatus}
              options={[
                { value: "aktif", label: "Aktif" },
                { value: "nonaktif", label: "Nonaktif" },
                { value: "all", label: "Semua" },
              ]}
            />
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <p className="rounded-2xl border bg-card px-4 py-10 text-center text-sm text-muted-foreground">
          Belum ada barang
        </p>
      ) : filtered.length === 0 ? (
        <p className="rounded-2xl border bg-card px-4 py-10 text-center text-sm text-muted-foreground">
          Barang tidak ditemukan
        </p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
          {filtered.map((item) => {
            const par = parSummary(item);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => openEdit(item)}
                  className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-3 text-left"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{item.nama}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {item.kategori}, {item.satuan}
                      {par && `, par ${par}`}
                    </p>
                  </div>
                  <span className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground">
                    {item.active ? "Aktif" : "Nonaktif"}
                    <ChevronRight className="size-5" aria-hidden />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <ItemForm
        key={seq}
        open={open}
        onOpenChange={setOpen}
        categories={categories}
        item={editing}
      />
    </>
  );
}

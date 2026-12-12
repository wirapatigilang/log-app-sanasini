"use client";

import { useState } from "react";
import { Package, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { num } from "@/lib/number";
import { cn } from "cn";

export type StockRow = {
  item_id: string;
  nama: string;
  satuan: string;
  par_level: number;
  stok: number;
  is_kritis: boolean;
};

/** DS3 Stock Row: the meter spans 0..2×par, so the par tick sits in the middle. */
export function StockItem({ row: r }: { row: StockRow }) {
  const max = r.par_level > 0 ? r.par_level * 2 : Math.max(r.stok, 1);
  const pct = Math.min(Math.max(r.stok / max, 0), 1) * 100;
  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate font-semibold">{r.nama}</p>
        <p className="shrink-0 text-xl font-semibold tabular-nums">
          {num(r.stok)} <span className="text-base">{r.satuan}</span>
        </p>
      </div>
      <div
        role="progressbar"
        aria-label={`Stok ${r.nama} terhadap par level`}
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="relative h-1.5 rounded-full bg-muted"
      >
        <div className={cn("h-full rounded-full", r.is_kritis ? "bg-primary" : "bg-muted-foreground/60")} style={{ width: `${pct}%` }} />
        {r.par_level > 0 && <span aria-hidden className="absolute -top-1 left-1/2 h-3.5 w-0.5 rounded-full bg-foreground/70" />}
      </div>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Badge variant={r.is_kritis ? "kritis" : "aman"}>{r.is_kritis ? "Kritis" : "Aman"}</Badge>
        <span className="flex-1">
          Par {num(r.par_level)} {r.satuan}
        </span>
        {r.is_kritis && (
          <span className="font-semibold text-primary-dark">
            Beli {num(r.par_level * 2 - r.stok)} {r.satuan}
          </span>
        )}
      </div>
    </li>
  );
}

export function StockList({ rows }: { rows: StockRow[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"semua" | "kritis" | "aman">("semua");
  const kritis = rows.filter((r) => r.is_kritis).length;
  const q = query.trim().toLowerCase();
  const shown = rows.filter(
    (r) =>
      r.nama.toLowerCase().includes(q) && (filter === "semua" || (filter === "kritis") === r.is_kritis),
  );

  if (rows.length === 0) {
    return (
      <section className="flex flex-col items-center gap-2 rounded-2xl border bg-card px-4 py-10 text-center">
        <Package className="size-6 text-muted-foreground" aria-hidden />
        <p className="text-sm text-muted-foreground">Belum ada barang</p>
      </section>
    );
  }

  const chips = [
    { id: "semua", label: `Semua ${rows.length}` },
    { id: "kritis", label: `Kritis ${kritis}` },
    { id: "aman", label: `Aman ${rows.length - kritis}` },
  ] as const;

  return (
    <>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input placeholder="Cari barang" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Cari barang" className="pl-11" />
      </div>
      <div role="group" aria-label="Filter status" className="flex gap-2">
        {chips.map((c) => (
          <Chip key={c.id} selected={filter === c.id} onClick={() => setFilter(c.id)}>
            {c.label}
          </Chip>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="rounded-2xl border bg-card px-4 py-6 text-center text-sm text-muted-foreground">Barang tidak ditemukan</p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
          {shown.map((r) => (
            <StockItem key={r.item_id} row={r} />
          ))}
        </ul>
      )}
    </>
  );
}

/** DS3 Chip: teal tint when selected. */
export function Chip({ selected, className, ...props }: React.ComponentProps<"button"> & { selected: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "min-h-10 rounded-lg border px-3 text-sm font-semibold",
        selected ? "border-transparent bg-teal-subtle text-teal-dark" : "bg-card text-foreground",
        className,
      )}
      {...props}
    />
  );
}

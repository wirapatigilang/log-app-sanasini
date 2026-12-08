"use client";

import { useState } from "react";
import { Package, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { num } from "@/lib/number";

export type StockRow = {
  item_id: string;
  nama: string;
  satuan: string;
  par_level: number;
  stok: number;
  is_kritis: boolean;
};

export function StockList({ rows }: { rows: StockRow[] }) {
  const [query, setQuery] = useState("");
  const kritis = rows.filter((r) => r.is_kritis).length;
  const shown = rows.filter((r) => r.nama.toLowerCase().includes(query.trim().toLowerCase()));

  if (rows.length === 0) {
    return (
      <section className="flex flex-col items-center gap-2 rounded-2xl bg-card px-4 py-10 text-center">
        <Package className="size-6 text-muted-foreground" aria-hidden />
        <p className="text-sm text-muted-foreground">Belum ada barang</p>
      </section>
    );
  }

  return (
    <>
      {kritis > 0 && (
        <p role="status" className="flex items-center gap-3 rounded-2xl bg-primary-subtle px-4 py-3 text-sm font-semibold">
          <TriangleAlert className="size-5 shrink-0 text-primary" aria-hidden />
          {kritis} barang di bawah minimum
        </p>
      )}
      <Input placeholder="Cari barang…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Cari barang" />
      {shown.length === 0 ? (
        <p className="rounded-2xl bg-card px-4 py-6 text-center text-sm text-muted-foreground">Barang tidak ditemukan</p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl bg-card">
          {shown.map((r) => (
            <li key={r.item_id} className="flex flex-col gap-2 px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{r.nama}</p>
                  <p className="text-xs font-medium text-muted-foreground">
                    <span className="font-mono text-sm font-bold text-foreground">{num(r.stok)}</span> / {num(r.par_level)}{" "}
                    {r.satuan}
                  </p>
                </div>
                <Badge variant={r.is_kritis ? "default" : "secondary"}>{r.is_kritis ? "Kritis" : "Aman"}</Badge>
              </div>
              <Progress value={r.par_level > 0 ? r.stok / r.par_level : 1} label={`Stok ${r.nama} terhadap par level`} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

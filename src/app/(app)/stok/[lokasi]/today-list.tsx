"use client";

import { Badge } from "@/components/ui/badge";
import { timeWib } from "@/lib/date";
import { num } from "@/lib/number";
import { useCatat, type EditableMovement } from "../../catat/catat-sheet";

export type TodayRow = EditableMovement & { created_at: string; recorder: string | null };

const LABEL = { masuk: "Masuk", keluar: "Keluar", waste: "Waste" } as const;

export function TodayList({ rows, title }: { rows: TodayRow[]; title: string }) {
  const { edit } = useCatat();
  return (
    <section className="flex flex-col gap-2 pt-2">
      <h2 className="font-heading text-[17px] font-bold tracking-[-0.01em]">{title}</h2>
      {rows.length === 0 ? (
        <p className="rounded-2xl bg-card px-4 py-6 text-center text-sm text-muted-foreground">Belum ada catatan hari ini</p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl bg-card">
          {rows.map((r) => (
            <li key={r.id}>
              <button type="button" onClick={() => edit(r)} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left">
                <Badge variant={r.tipe === "masuk" ? "default" : "secondary"} className="w-16">
                  {LABEL[r.tipe]}
                </Badge>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{r.nama}</span>
                  <span className="block text-xs text-muted-foreground">
                    {timeWib(r.created_at)}
                    {r.recorder && ` · ${r.recorder}`}
                    {r.catatan && ` · ${r.catatan}`}
                  </span>
                </span>
                <span className="font-mono text-sm font-bold">
                  {r.tipe === "masuk" ? "+" : "−"}
                  {num(r.jumlah)} {r.satuan}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

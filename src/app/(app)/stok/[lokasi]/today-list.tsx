"use client";

import { ArrowDownToLine, ArrowUpFromLine, Scale, Trash2 } from "lucide-react";
import { timeWib } from "@/lib/date";
import { num } from "@/lib/number";
import { useCatat, type EditableMovement } from "../../catat/catat-sheet";

/** `jumlah` is positive, except for opname rows where it is the signed difference. */
export type TodayRow = Omit<EditableMovement, "tipe"> & {
  tipe: EditableMovement["tipe"] | "opname";
  created_at: string;
  recorder: string | null;
};

const LABEL = { masuk: "Masuk", keluar: "Keluar", waste: "Waste", opname: "Opname" } as const;
// DS3 Movement Row icon per type
const ICON = {
  masuk: [ArrowDownToLine, "bg-teal-subtle text-teal-dark"],
  keluar: [ArrowUpFromLine, "bg-muted text-foreground"],
  waste: [Trash2, "bg-primary-subtle text-primary-dark"],
  opname: [Scale, "bg-muted text-foreground"],
} as const;

export function TodayList({ rows, title }: { rows: TodayRow[]; title: string }) {
  const { edit } = useCatat();
  return (
    <section className="flex flex-col gap-2 pt-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      {rows.length === 0 ? (
        <p className="rounded-2xl border bg-card px-4 py-6 text-center text-sm text-muted-foreground">Belum ada catatan hari ini</p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
          {rows.map((r) => {
            const [Icon, tone] = ICON[r.tipe];
            return (
              <li key={r.id}>
                {/* Opname rows are final (feature 004): shown, never opened for editing. */}
                <button
                  type="button"
                  disabled={r.tipe === "opname"}
                  onClick={() => r.tipe !== "opname" && edit({ ...r, tipe: r.tipe })}
                  className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left"
                >
                  <span className={`flex size-10 shrink-0 items-center justify-center rounded-[10px] ${tone}`}>
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{r.nama}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {LABEL[r.tipe]}, {timeWib(r.created_at)}
                      {r.recorder && `, ${r.recorder}`}
                      {r.catatan && `, ${r.catatan}`}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">
                    {r.tipe === "masuk" || (r.tipe === "opname" && r.jumlah > 0) ? "+" : "−"}
                    {num(Math.abs(r.jumlah))} {r.satuan}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

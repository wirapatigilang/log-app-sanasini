"use client";

import { startTransition, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { CloudOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { num } from "@/lib/number";
import type { List, ListRow } from "@/lib/purchase";
import { enqueue, flush, pending } from "@/lib/queue";
import { cn } from "cn";
import { markDone, rebuild, removeItem, reopen, setBought, setFinal, type Result } from "./actions";
import { AddItem, type Candidate } from "./add-item";

/** A row change waiting on the phone: checkbox and/or final amount (the rest needs a connection). */
type Change = { bought?: boolean; final?: string };

const LOCATIONS = [
  { id: "bar", label: "Bar" },
  { id: "kitchen", label: "Kitchen" },
];
const AMOUNT_RE = /^\d+([.,]\d{1,2})?$/;
const subscribeOnline = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};

export function PurchaseList({
  list,
  rows,
  canEdit,
  canReopen,
  candidates = [],
}: {
  list: List;
  rows: ListRow[];
  /** Manager on today's draft list. */
  canEdit: boolean;
  /** Manager on today's finished list. */
  canReopen: boolean;
  candidates?: Candidate[];
}) {
  const key = `belanja-queue:${list.id}`;
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const [queued, setQueued] = useState<Record<string, Change>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string>();
  const [confirm, setConfirm] = useState<"rebuild" | "done" | null>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("semua");

  const sync = useCallback(async () => {
    await flush<Change>(localStorage, key, async (rowId, c) => {
      // Server actions throw when offline: the entry stays queued. Refusals are shown and dropped.
      const results: Result[] = [];
      if (c.bought !== undefined) results.push(await setBought(rowId, c.bought));
      if (c.final !== undefined) results.push(await setFinal(rowId, c.final));
      const failed = results.find((r) => !r.ok);
      setErrors((e) => ({ ...e, [rowId]: failed && !failed.ok ? failed.error : "" }));
    });
    setQueued(pending<Change>(localStorage, key));
  }, [key]);

  useEffect(() => {
    const retry = () => void sync();
    const onVisible = () => document.visibilityState === "visible" && retry();
    window.addEventListener("online", retry);
    document.addEventListener("visibilitychange", onVisible);
    const timer = setInterval(retry, 20_000);
    retry();
    return () => {
      window.removeEventListener("online", retry);
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(timer);
    };
  }, [sync]);

  function change(rowId: string, c: Change) {
    enqueue<Change>(localStorage, key, rowId, { ...pending<Change>(localStorage, key)[rowId], ...c });
    setQueued(pending<Change>(localStorage, key));
    void sync();
  }

  function act(task: () => Promise<Result<unknown>>, done?: (data: unknown) => void) {
    setBusy(true);
    setMessage(undefined);
    startTransition(async () => {
      try {
        const r = await task();
        if (r.ok) done?.(r.data);
        else setMessage(r.error);
      } catch {
        setMessage("Gagal menyimpan. Periksa koneksi lalu coba lagi.");
      } finally {
        setBusy(false);
        setConfirm(null);
      }
    });
  }

  const shown = rows.map((r) => ({ ...r, bought: queued[r.id]?.bought ?? r.bought }));
  const bought = shown.filter((r) => r.bought).length;
  const groups = LOCATIONS.map((l) => ({ ...l, rows: shown.filter((r) => r.location_id === l.id) })).filter(
    (g) => g.rows.length > 0,
  );
  const visible = groups.filter((g) => filter === "semua" || g.id === filter);
  const offlineBlocked = !online ? "Sambungkan internet untuk mengubah daftar" : null;
  const listed = new Set(rows.map((r) => `${r.item_id}:${r.location_id}`));

  return (
    <>
      {!online && (canEdit || canReopen) && (
        <p role="status" className="flex items-center gap-2 rounded-2xl bg-teal-subtle px-4 py-3 text-sm font-semibold text-teal-dark">
          <CloudOff className="size-5 shrink-0" aria-hidden />
          Offline · centang dan jumlah disimpan di HP dan dikirim otomatis
        </p>
      )}

      <section className="flex flex-col gap-2 rounded-2xl border bg-card p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="font-semibold">
            {bought} dari {rows.length} sudah dibeli
          </p>
          <span className="text-sm text-muted-foreground">{list.status === "selesai" ? "Selesai" : "Draf"}</span>
        </div>
        <Progress value={rows.length ? bought / rows.length : 0} label="Progres belanja" />
        <p className="text-sm text-muted-foreground">Centang tidak menambah stok. Catat sebagai Masuk saat barang diterima.</p>
      </section>

      {groups.length > 1 && (
        <div role="group" aria-label="Filter lokasi" className="flex gap-2">
          {[{ id: "semua", label: `Semua ${rows.length}` }, ...groups.map((g) => ({ id: g.id, label: `${g.label} ${g.rows.length}` }))].map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={filter === c.id}
              onClick={() => setFilter(c.id)}
              className={cn(
                "min-h-10 rounded-lg border px-3 text-sm font-semibold",
                filter === c.id ? "border-transparent bg-teal-subtle text-teal-dark" : "bg-card",
              )}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}

      {rows.length === 0 && (
        <p className="rounded-2xl border bg-card px-4 py-6 text-center text-sm text-muted-foreground">
          Semua stok aman, tidak ada yang perlu dibeli
        </p>
      )}

      {visible.map((g) => (
        <section key={g.id} className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{g.label}</h2>
          <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
            {g.rows.map((r) => {
              const final = queued[r.id]?.final ?? String(r.qty_final).replace(".", ",");
              return (
                <li key={r.id} className="flex flex-col gap-1 py-2 pr-2 pl-1">
                  <div className="flex items-center gap-1">
                    <label className="flex size-11 shrink-0 items-center justify-center">
                      <Checkbox
                        checked={r.bought}
                        disabled={!canEdit}
                        onCheckedChange={(v) => change(r.id, { bought: v === true })}
                        aria-label={`${r.nama} sudah dibeli`}
                      />
                    </label>
                    <div className="min-w-0 flex-1">
                      <p className={cn("truncate font-semibold", r.bought && "text-muted-foreground line-through")}>{r.nama}</p>
                      <p className="text-sm text-muted-foreground">
                        Stok {num(r.stok)} {r.satuan}, par {num(r.par_level)}
                        {r.qty_saran === null ? ", ditambah manual" : `, saran ${num(r.qty_saran)}`}
                      </p>
                    </div>
                    {canEdit ? (
                      <div className="relative w-24 shrink-0">
                        <Input
                          key={`${r.id}:${final}`}
                          defaultValue={final}
                          inputMode="decimal"
                          enterKeyHint="done"
                          aria-label={`Jumlah beli ${r.nama}`}
                          aria-invalid={Boolean(errors[r.id])}
                          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                          onBlur={(e) => {
                            const v = e.currentTarget.value.trim();
                            if (v === final) return;
                            if (!AMOUNT_RE.test(v) || Number(v.replace(",", ".")) <= 0) {
                              setErrors((x) => ({ ...x, [r.id]: "Jumlah harus lebih dari 0, maksimal 2 desimal" }));
                              return;
                            }
                            change(r.id, { final: v });
                          }}
                          className="pr-9 text-right font-semibold"
                        />
                        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
                          {r.satuan}
                        </span>
                      </div>
                    ) : (
                      <span className={cn("shrink-0 px-2 font-semibold", r.bought && "text-muted-foreground")}>
                        {num(r.qty_final)} {r.satuan}
                      </span>
                    )}
                    {canEdit && (
                      <button
                        type="button"
                        disabled={busy || !online}
                        onClick={() => act(() => removeItem(r.id))}
                        aria-label={`Hapus ${r.nama} dari daftar`}
                        className="flex size-11 shrink-0 items-center justify-center text-muted-foreground disabled:opacity-40"
                      >
                        <X className="size-4" aria-hidden />
                      </button>
                    )}
                  </div>
                  {(r.id in queued || errors[r.id]) && (
                    <p role={errors[r.id] ? "alert" : undefined} className={cn("pl-12 text-xs", errors[r.id] ? "text-destructive" : "text-muted-foreground")}>
                      {errors[r.id] || "belum terkirim"}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
      {(canEdit || canReopen) && offlineBlocked && <p className="text-sm text-muted-foreground">{offlineBlocked}</p>}

      {canEdit && (
        <Button
          type="button"
          variant="ghost"
          disabled={busy || !online}
          onClick={() =>
            confirm === "rebuild"
              ? act(() => rebuild(list.id), (d) => {
                  const r = d as { added: number; updated: number; dropped: number };
                  setMessage(`Dibuat ulang: ${r.added} ditambah, ${r.updated} diperbarui, ${r.dropped} dihilangkan`);
                })
              : setConfirm("rebuild")
          }
          className="h-auto min-h-11 whitespace-normal text-teal-dark"
        >
          {confirm === "rebuild"
            ? "Buat ulang? Barang yang sudah diubah, dicentang, ditambah, atau dihapus tidak berubah."
            : "Buat ulang daftar"}
        </Button>
      )}

      {canReopen && (
        <Button type="button" variant="outline" disabled={busy || !online} onClick={() => act(() => reopen(list.id))}>
          Buka lagi
        </Button>
      )}

      {canEdit && (
        <>
          <div className="h-16" aria-hidden />
          <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-30 mx-auto grid w-full max-w-md grid-cols-2 gap-3 px-4">
            <AddItem listId={list.id} candidates={candidates.filter((c) => !listed.has(`${c.item_id}:${c.location_id}`))} disabled={busy || !online} />
            <Button
              type="button"
              size="lg"
              disabled={busy || !online}
              onClick={() =>
                rows.length - bought > 0 && confirm !== "done" ? setConfirm("done") : act(() => markDone(list.id))
              }
              className="h-auto min-h-12 whitespace-normal shadow-lg"
            >
              {confirm === "done" ? `${rows.length - bought} belum dicentang. Tandai selesai?` : "Tandai selesai"}
            </Button>
          </div>
        </>
      )}
    </>
  );
}

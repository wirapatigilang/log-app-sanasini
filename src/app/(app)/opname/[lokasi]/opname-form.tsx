"use client";

import { startTransition, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CloudOff, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { timeWib } from "@/lib/date";
import { num } from "@/lib/number";
import { cn } from "cn";
import { discardOpname, saveOpname, setCount } from "./actions";
import { enqueue, flush, pending } from "@/lib/queue";

export type OpnameRow = {
  itemId: string;
  nama: string;
  satuan: string;
  stok: number;
  fisik: number | null;
  pembanding: number | null;
  countedBy: string | null;
  countedAt: string | null;
};

type Row = OpnameRow & { input: string; error?: string };

const AMOUNT_RE = /^\d+([.,]\d{1,2})?$/;
const parse = (s: string): number | null | undefined => {
  const t = s.trim();
  if (!t) return null;
  return AMOUNT_RE.test(t) && Number(t.replace(",", ".")) <= 9999999 ? Number(t.replace(",", ".")) : undefined;
};
const toInput = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));
type Count = { fisik: number | null; stokSeen: number | null };
const subscribeOnline = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};

const signed = (n: number) => (n > 0 ? `+${num(n)}` : n < 0 ? `−${num(-n)}` : "sesuai");

export function OpnameForm({
  sessionId,
  location,
  rows: initial,
  me,
  canDiscard,
}: {
  sessionId: string;
  location: string;
  rows: OpnameRow[];
  me: string;
  canDiscard: boolean;
}) {
  const [rows, setRows] = useState<Row[]>(() => initial.map((r) => ({ ...r, input: toInput(r.fisik) })));
  const [queued, setQueued] = useState<string[]>([]);
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const restored = useRef(false);
  const [query, setQuery] = useState("");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [step, setStep] = useState<"count" | "summary">("count");
  const [catatan, setCatatan] = useState("");
  const [pendingAction, setPendingAction] = useState(false);
  const [message, setMessage] = useState<{ error?: string }>({});
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const queueKey = `opname-queue:${sessionId}`;

  const patch = (itemId: string, p: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.itemId === itemId ? { ...r, ...p } : r)));

  const sync = useCallback(async () => {
    if (!restored.current) {
      // Show counts that never reached the server (typed before a reload or while offline).
      restored.current = true;
      const waiting = pending<Count>(localStorage, queueKey);
      setRows((rs) => rs.map((r) => (r.itemId in waiting ? { ...r, input: toInput(waiting[r.itemId].fisik) } : r)));
    }
    const left = await flush<Count>(localStorage, queueKey, async (itemId, e) => {
      const r = await setCount({ sessionId, itemId, ...e }); // throws when offline: entry stays queued
      if (r.ok) {
        patch(itemId, {
          pembanding: r.data ?? null,
          fisik: e.fisik,
          countedBy: e.fisik === null ? null : me,
          countedAt: e.fisik === null ? null : new Date().toISOString(),
          error: undefined,
        });
      } else {
        patch(itemId, { error: r.error });
      }
    });
    setQueued(Object.keys(pending(localStorage, queueKey)));
    return left;
  }, [sessionId, queueKey, me]);

  // Keep retrying queued counts while the page is open.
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
  }, [sessionId, sync]);

  function commit(row: Row) {
    const fisik = parse(row.input);
    if (fisik === undefined) {
      patch(row.itemId, { error: "Jumlah harus 0 atau lebih, maksimal 2 desimal" });
      return;
    }
    patch(row.itemId, { error: undefined });
    if (fisik === row.fisik && !queued.includes(row.itemId)) return;
    // The shown stock is sent only for counts entered offline; online counts use the server stock.
    enqueue<Count>(localStorage, queueKey, row.itemId, { fisik, stokSeen: navigator.onLine ? null : row.stok });
    setQueued(Object.keys(pending(localStorage, queueKey)));
    void sync();
  }

  const q = query.trim().toLowerCase();
  const shown = rows.filter((r) => r.nama.toLowerCase().includes(q) && (!onlyOpen || parse(r.input) === null));
  const counted = rows.filter((r) => typeof parse(r.input) === "number");
  const diffOf = (r: Row) => (parse(r.input) as number) - (queued.includes(r.itemId) ? r.stok : (r.pembanding ?? r.stok));
  const changed = counted.filter((r) => diffOf(r) !== 0);

  function save() {
    setPendingAction(true);
    startTransition(async () => {
      try {
        const r = await saveOpname({ sessionId, location, catatan });
        if (r?.error) setMessage({ error: r.error });
      } catch {
        setMessage({ error: "Gagal menyimpan. Periksa koneksi lalu coba lagi." });
      } finally {
        setPendingAction(false);
      }
    });
  }

  function discard() {
    if (!confirmDiscard) return setConfirmDiscard(true);
    setPendingAction(true);
    startTransition(async () => {
      try {
        localStorage.removeItem(queueKey);
        const r = await discardOpname(sessionId, location);
        if (r?.error) setMessage({ error: r.error });
      } catch {
        setMessage({ error: "Gagal membuang draf. Periksa koneksi lalu coba lagi." });
      } finally {
        setPendingAction(false);
      }
    });
  }

  const saveBlocked = !online
    ? "Sambungkan internet untuk menyimpan"
    : queued.length > 0
      ? `Menunggu ${queued.length} hitungan terkirim`
      : null;

  return (
    <>
      {!online && (
        <p role="status" className="flex items-center gap-2 rounded-2xl bg-teal-subtle px-4 py-3 text-sm font-semibold text-teal-dark">
          <CloudOff className="size-5 shrink-0" aria-hidden />
          Offline · hitungan disimpan di HP dan dikirim otomatis
        </p>
      )}

      {step === "count" ? (
        <>
          <section className="flex flex-col gap-2 rounded-2xl border bg-card p-4">
            <p className="font-semibold">
              {counted.length} dari {rows.length} dihitung
            </p>
            <Progress value={rows.length ? counted.length / rows.length : 0} label="Progres opname" />
            <p className="text-sm text-muted-foreground">Isi jumlah fisik di rak. Kosongkan barang yang tidak dihitung.</p>
          </section>
          <div className="flex gap-2">
            {[
              { label: "Semua", value: false },
              { label: "Belum dihitung", value: true },
            ].map((c) => (
              <button
                key={c.label}
                type="button"
                aria-pressed={onlyOpen === c.value}
                onClick={() => setOnlyOpen(c.value)}
                className={cn(
                  "min-h-10 rounded-lg border px-3 text-sm font-semibold",
                  onlyOpen === c.value ? "border-transparent bg-teal-subtle text-teal-dark" : "bg-card",
                )}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              placeholder="Cari barang untuk dihitung"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Cari barang"
              className="pl-11"
            />
          </div>

          {shown.length === 0 ? (
            <p className="rounded-2xl border bg-card px-4 py-6 text-center text-sm text-muted-foreground">
              {rows.length === 0 ? "Belum ada barang" : "Barang tidak ditemukan"}
            </p>
          ) : (
            <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
              {shown.map((r, i) => {
                const value = parse(r.input);
                const isQueued = queued.includes(r.itemId);
                return (
                  <li key={r.itemId} className="flex flex-col gap-1.5 px-4 py-3">
                    <div className="flex items-center gap-3">
                      <label htmlFor={`fisik-${r.itemId}`} className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{r.nama}</span>
                        <span
                          className={cn(
                            "block text-sm",
                            typeof value === "number" && diffOf(r) !== 0 ? "text-primary-dark" : "text-muted-foreground",
                          )}
                        >
                          Sistem {num(r.stok)} {r.satuan}
                          {typeof value === "number" &&
                            (diffOf(r) === 0 ? ", tidak berubah" : `, selisih ${signed(diffOf(r))} ${r.satuan}`)}
                        </span>
                      </label>
                      <Input
                        id={`fisik-${r.itemId}`}
                        ref={(el) => {
                          inputs.current[i] = el;
                        }}
                        inputMode="decimal"
                        enterKeyHint="next"
                        placeholder="Fisik"
                        autoComplete="off"
                        value={r.input}
                        onChange={(e) => patch(r.itemId, { input: e.target.value })}
                        onBlur={() => commit(r)}
                        onKeyDown={(e) => {
                          if (e.key !== "Enter") return;
                          e.preventDefault();
                          const next = inputs.current[i + 1];
                          if (next) next.focus();
                          else e.currentTarget.blur();
                        }}
                        aria-invalid={Boolean(r.error)}
                        className={cn(
                          "h-11 w-24 text-center text-lg font-semibold",
                          value === null ? "border-transparent bg-muted" : "border-2 border-teal",
                        )}
                      />
                      <button
                        type="button"
                        aria-label={`Kosongkan ${r.nama}`}
                        disabled={value === null}
                        onClick={() => {
                          patch(r.itemId, { input: "" });
                          commit({ ...r, input: "" });
                        }}
                        className="flex size-11 shrink-0 items-center justify-center text-muted-foreground disabled:invisible"
                      >
                        <X className="size-4" aria-hidden />
                      </button>
                    </div>
                    {r.error ? (
                      <p role="alert" className="text-xs text-destructive">
                        {r.error}
                      </p>
                    ) : (
                      typeof value === "number" && (
                        <p className="flex justify-between gap-3 text-xs text-muted-foreground">
                          <span>
                            {isQueued
                              ? "belum terkirim"
                              : r.countedBy && r.countedAt && `diisi ${r.countedBy} · ${timeWib(r.countedAt)}`}
                          </span>

                        </p>
                      )
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {canDiscard && (
            <Button type="button" variant="outline" disabled={pendingAction} onClick={discard}>
              {confirmDiscard ? "Buang draf opname? Hitungan akan hilang." : "Buang draf"}
            </Button>
          )}
          {message.error && (
            <p role="alert" className="text-sm text-destructive">
              {message.error}
            </p>
          )}
          <div className="h-16" aria-hidden />
          <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-30 mx-auto w-full max-w-md px-4">
            <Button
              type="button"
              size="lg"
              className="w-full shadow-lg"
              disabled={counted.length === 0}
              onClick={() => {
                setMessage({});
                setStep("summary");
              }}
            >
              {counted.length === 0 ? "Belum ada barang yang dihitung" : `Ringkasan (${counted.length} barang)`}
            </Button>
          </div>
        </>
      ) : (
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">Ringkasan</h2>
          <p className="text-sm font-medium">
            {counted.length} dihitung · {changed.length} selisih · {rows.length - counted.length} tidak dihitung
          </p>
          {changed.length > 0 && (
            <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
              {changed.map((r) => (
                <li key={r.itemId} className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{r.nama}</span>
                    <span className="block text-xs text-muted-foreground">
                      {num(queued.includes(r.itemId) ? r.stok : (r.pembanding ?? r.stok))} → {num(parse(r.input) as number)}{" "}
                      {r.satuan}
                    </span>
                  </span>
                  <span className="text-sm font-semibold tabular-nums">
                    {signed(diffOf(r))} {r.satuan}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-col gap-2">
            <Label htmlFor="opname-catatan">Catatan (opsional)</Label>
            <Input id="opname-catatan" value={catatan} maxLength={200} onChange={(e) => setCatatan(e.target.value)} />
          </div>
          {message.error && (
            <p role="alert" className="text-sm text-destructive">
              {message.error}
            </p>
          )}
          {saveBlocked && <p className="text-sm text-muted-foreground">{saveBlocked}</p>}
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" size="lg" onClick={() => setStep("count")}>
              Kembali
            </Button>
            <Button
              type="button"
              size="lg"
              disabled={pendingAction || Boolean(saveBlocked)}
              onClick={save}
            >
              Simpan opname
            </Button>
          </div>
        </section>
      )}
    </>
  );
}

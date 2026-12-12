"use client";

import { createContext, startTransition, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronRight, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { num } from "@/lib/number";
import { cn } from "cn";
import {
  deleteMovement,
  listCatatItems,
  recordMovement,
  updateMovement,
  type CatatItem,
  type CatatResult,
  type Tipe,
} from "./actions";

/** A movement opened from today's list; `jumlah` is the positive amount. */
export type EditableMovement = {
  id: string;
  location_id: string;
  nama: string;
  satuan: string;
  tipe: Tipe;
  jumlah: number;
  catatan: string | null;
};

type Ctx = { open: (tipe?: Tipe) => void; edit: (m: EditableMovement) => void };
const CatatContext = createContext<Ctx>({ open: () => {}, edit: () => {} });
export const useCatat = () => useContext(CatatContext);

const TIPE: { id: Tipe; label: string }[] = [
  { id: "masuk", label: "Masuk" },
  { id: "keluar", label: "Keluar" },
  { id: "waste", label: "Waste" },
];
const QUICK = ["0,5", "1", "2", "5"];
const LOCATIONS = [
  { id: "bar", label: "Bar" },
  { id: "kitchen", label: "Kitchen" },
];

const toNumber = (s: string) => Number(s.replace(",", ".")) || 0;
const toInput = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");

export function CatatProvider({
  isAdmin,
  ownLocation,
  children,
}: {
  isAdmin: boolean;
  ownLocation: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<EditableMovement | null>(null);
  const [startTipe, setStartTipe] = useState<Tipe>("keluar");
  const [seq, setSeq] = useState(0); // remounts the form so each opening starts fresh

  // Admin's default location is the Stok tab that is open.
  const fromPath = pathname.match(/^\/stok\/([^/]+)/)?.[1];
  const defaultLocation = ownLocation ?? fromPath ?? "bar";

  const ctx: Ctx = {
    open: (tipe = "keluar") => {
      setEditing(null);
      setStartTipe(tipe);
      setSeq((s) => s + 1);
      setOpen(true);
    },
    edit: (m) => {
      setEditing(m);
      setSeq((s) => s + 1);
      setOpen(true);
    },
  };

  return (
    <CatatContext.Provider value={ctx}>
      {children}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom">
          <SheetHeader>
            <SheetTitle>{editing ? "Ubah catatan" : `Catat stok ${LOCATIONS.find((l) => l.id === defaultLocation)?.label ?? ""}`}</SheetTitle>
            <SheetDescription className="sr-only">
              {editing ? "Ubah atau hapus catatan" : "Catat barang masuk, keluar, atau waste"}
            </SheetDescription>
          </SheetHeader>
          <CatatForm
            key={seq}
            isAdmin={isAdmin}
            defaultLocation={defaultLocation}
            startTipe={startTipe}
            editing={editing}
            onDone={() => setOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </CatatContext.Provider>
  );
}

function CatatForm({
  isAdmin,
  defaultLocation,
  startTipe,
  editing,
  onDone,
}: {
  isAdmin: boolean;
  defaultLocation: string;
  startTipe: Tipe;
  editing: EditableMovement | null;
  onDone: () => void;
}) {
  const [location, setLocation] = useState(editing?.location_id ?? defaultLocation);
  const [tipe, setTipe] = useState<Tipe>(editing?.tipe ?? startTipe);
  const [items, setItems] = useState<CatatItem[] | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [item, setItem] = useState<CatatItem | null>(null);
  const [jumlah, setJumlah] = useState(editing ? toInput(editing.jumlah) : "");
  const [catatan, setCatatan] = useState(editing?.catatan ?? "");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<CatatResult & { saved?: string }>({});
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (editing) return;
    let live = true;
    listCatatItems(location).then((r) => {
      if (!live) return;
      setItems(r.items);
      setRecent(r.recent);
    });
    return () => {
      live = false;
    };
  }, [editing, location]);

  const nama = editing?.nama ?? item?.nama ?? "";
  const satuan = editing?.satuan ?? item?.satuan ?? "";

  function run(task: () => Promise<CatatResult>, onOk: (r: CatatResult) => void) {
    setPending(true);
    startTransition(async () => {
      try {
        const r = await task();
        setResult(r);
        if (r.ok) onOk(r);
      } catch {
        // Network or server failure: keep every field so nothing typed is lost.
        setResult({ error: "Gagal menyimpan. Periksa koneksi lalu coba lagi." });
      } finally {
        setPending(false);
      }
    });
  }

  function save(allowNegative = false) {
    const fields = { tipe, jumlah, catatan, allowNegative };
    if (editing) {
      run(() => updateMovement({ ...fields, id: editing.id }), onDone);
      return;
    }
    const picked = item;
    run(
      () => recordMovement({ ...fields, location, itemId: picked?.item_id ?? "" }),
      (r) => {
        setResult({ saved: `Tersimpan · stok ${picked!.nama} sekarang ${num(r.stok!)} ${picked!.satuan}` });
        setItems((rows) => rows?.map((x) => (x.item_id === picked!.item_id ? { ...x, stok: r.stok! } : x)) ?? null);
        setRecent((ids) => [picked!.item_id, ...ids.filter((id) => id !== picked!.item_id)].slice(0, 5));
        setItem(null);
        setQuery("");
        setJumlah("");
        setCatatan("");
      },
    );
  }

  // Empty search shows only recently recorded items (if any) so a long catalogue stays out of the way.
  const q = query.trim().toLowerCase();
  const recentItems = recent.map((id) => items?.find((x) => x.item_id === id)).filter((x) => x !== undefined);
  const showRecent = !q && recentItems.length > 0;
  const filtered = showRecent ? recentItems : (items?.filter((x) => x.nama.toLowerCase().includes(q)) ?? []);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="flex flex-col gap-4 p-4 pt-0"
    >
      {isAdmin && !editing && (
        <div className="flex flex-col gap-2">
          <Label>Lokasi</Label>
          <Select
            value={location}
            onValueChange={(v) => {
              setLocation(v);
              setItems(null);
              setItem(null);
            }}
          >
            <SelectTrigger className="w-full" aria-label="Lokasi">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LOCATIONS.map((l) => (
                <SelectItem key={l.id} value={l.id}>
                  {l.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div role="group" aria-label="Tipe" className="grid grid-cols-3 gap-1 rounded-[10px] bg-muted p-1">
        {TIPE.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={tipe === t.id}
            onClick={() => setTipe(t.id)}
            className={cn(
              "min-h-11 rounded-lg text-sm font-semibold",
              tipe === t.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="catat-barang">Barang</Label>
        {editing || item ? (
          <div className="flex min-h-16 items-center justify-between gap-2 rounded-[10px] border-2 border-teal bg-card pl-4">
            <span className="min-w-0">
              <span className="block truncate font-semibold">{nama}</span>
              {item && (
                <span className="block text-sm text-muted-foreground">
                  Stok sekarang {num(item.stok)} {item.satuan}
                </span>
              )}
            </span>
            {item && (
              <button
                type="button"
                onClick={() => setItem(null)}
                className="flex min-h-11 items-center px-4 text-sm font-semibold text-teal-dark"
                aria-label="Ganti barang"
              >
                Ganti
              </button>
            )}
          </div>
        ) : (
          <>
            <Input
              id="catat-barang"
              placeholder="Cari barang…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoComplete="off"
            />
            {items !== null && (
              <p className="text-xs font-medium text-muted-foreground">
                {showRecent ? "Terakhir dicatat · ketik untuk cari barang lain" : q ? "Hasil pencarian" : "Semua barang"}
              </p>
            )}
            <ul className="max-h-64 divide-y overflow-y-auto rounded-[10px] border bg-card">
              {items === null ? (
                <li className="px-3 py-3 text-sm text-muted-foreground">Memuat…</li>
              ) : filtered.length === 0 ? (
                <li className="px-3 py-3 text-sm text-muted-foreground">Barang tidak ditemukan</li>
              ) : (
                filtered.map((x) => (
                  <li key={x.item_id}>
                    <button
                      type="button"
                      onClick={() => {
                        setItem(x);
                        setResult({});
                      }}
                      className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-muted active:bg-muted"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{x.nama}</span>
                        <span className="block text-xs text-muted-foreground">
                          Stok {num(x.stok)} {x.satuan}
                        </span>
                      </span>
                      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                    </button>
                  </li>
                ))
              )}
            </ul>
          </>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="catat-jumlah">Jumlah{satuan && ` (${satuan})`}</Label>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-12 border-input text-foreground hover:bg-muted"
            aria-label="Kurangi"
            onClick={() => setJumlah((j) => toInput(Math.max(toNumber(j) - 1, 0)))}
          >
            <Minus aria-hidden />
          </Button>
          <Input
            id="catat-jumlah"
            inputMode="decimal"
            placeholder="0"
            value={jumlah}
            onChange={(e) => setJumlah(e.target.value)}
            className="text-center text-2xl font-light"
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-12 border-input text-foreground hover:bg-muted"
            aria-label="Tambah"
            onClick={() => setJumlah((j) => toInput(toNumber(j) + 1))}
          >
            <Plus aria-hidden />
          </Button>
        </div>
        <div className="flex gap-2">
          {QUICK.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setJumlah(q)}
              className={cn(
                "min-h-10 rounded-lg border px-3 text-sm font-semibold",
                jumlah === q ? "border-transparent bg-teal-subtle text-teal-dark" : "bg-card",
              )}
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="catat-catatan">Catatan (opsional)</Label>
        <Input id="catat-catatan" value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={200} />
      </div>

      {result.negative !== undefined && (
        <div role="alert" className="flex flex-col gap-3 rounded-[10px] bg-primary-subtle p-3">
          <p className="text-sm font-medium">
            Stok {nama} jadi {num(result.negative)} {satuan}, cek lagi.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" onClick={() => setResult({})}>
              Batal
            </Button>
            <Button type="button" disabled={pending} onClick={() => save(true)}>
              Simpan tetap
            </Button>
          </div>
        </div>
      )}
      {result.error && (
        <p role="alert" className="text-sm text-destructive">
          {result.error}
        </p>
      )}
      {result.saved && (
        <p role="status" className="text-sm font-semibold text-teal-dark">
          {result.saved}
        </p>
      )}

      <Button type="submit" size="lg" disabled={pending || result.negative !== undefined}>
        {editing ? "Simpan perubahan" : `Simpan ${tipe}${toNumber(jumlah) > 0 ? ` ${jumlah} ${satuan}` : ""}`}
      </Button>
      {editing && (
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={pending}
          onClick={() => (confirmDelete ? run(() => deleteMovement(editing.id), onDone) : setConfirmDelete(true))}
        >
          {confirmDelete ? "Ya, hapus catatan ini" : "Hapus catatan"}
        </Button>
      )}
    </form>
  );
}

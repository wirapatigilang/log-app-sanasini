"use client";

import { startTransition, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { num } from "@/lib/number";
import { cn } from "cn";
import { addItem } from "./actions";

/** An active item of a location that is not on the list (removed rows count as not listed). */
export type Candidate = { item_id: string; location_id: string; nama: string; satuan: string; stok: number };

export function AddItem({ listId, candidates, disabled }: { listId: string; candidates: Candidate[]; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [location, setLocation] = useState("bar");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Candidate | null>(null);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  const q = query.trim().toLowerCase();
  const shown = candidates.filter((c) => c.location_id === location && c.nama.toLowerCase().includes(q));

  function submit() {
    if (!picked) return;
    setPending(true);
    startTransition(async () => {
      try {
        const r = await addItem(listId, picked.item_id, picked.location_id, amount);
        if (!r.ok) return setError(r.error);
        setOpen(false);
        setPicked(null);
        setAmount("");
        setQuery("");
      } catch {
        setError("Gagal menyimpan. Periksa koneksi lalu coba lagi.");
      } finally {
        setPending(false);
      }
    });
  }

  return (
    <>
      <Button type="button" variant="outline" size="lg" disabled={disabled} onClick={() => setOpen(true)} className="bg-card shadow-lg">
        Tambah barang
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom">
          <SheetHeader>
            <SheetTitle>Tambah barang</SheetTitle>
            <SheetDescription className="sr-only">Tambah barang ke daftar belanja hari ini</SheetDescription>
          </SheetHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            className="flex flex-col gap-4 p-4 pt-0"
          >
            <Tabs
              value={location}
              onValueChange={(v) => {
                setLocation(v);
                setPicked(null);
              }}
            >
              <TabsList className="w-full">
                <TabsTrigger value="bar">Bar</TabsTrigger>
                <TabsTrigger value="kitchen">Kitchen</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input placeholder="Cari barang" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Cari barang" className="pl-11" />
            </div>
            <ul className="max-h-56 divide-y overflow-y-auto rounded-[10px] border bg-card">
              {shown.length === 0 ? (
                <li className="px-3 py-3 text-sm text-muted-foreground">Tidak ada barang lain di lokasi ini</li>
              ) : (
                shown.map((c) => (
                  <li key={c.item_id}>
                    <button
                      type="button"
                      aria-pressed={picked?.item_id === c.item_id}
                      onClick={() => {
                        setPicked(c);
                        setError(undefined);
                      }}
                      className={cn("flex min-h-12 w-full flex-col justify-center px-3 py-2 text-left", picked?.item_id === c.item_id && "bg-teal-subtle")}
                    >
                      <span className="font-semibold">{c.nama}</span>
                      <span className="text-sm text-muted-foreground">
                        Stok {num(c.stok)} {c.satuan}
                      </span>
                    </button>
                  </li>
                ))
              )}
            </ul>
            <div className="flex flex-col gap-2">
              <Label htmlFor="tambah-jumlah">Jumlah beli{picked && ` (${picked.satuan})`}</Label>
              <Input id="tambah-jumlah" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" size="lg" disabled={!picked || pending}>
              Tambah ke daftar
            </Button>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}

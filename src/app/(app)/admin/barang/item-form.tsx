"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { createItem, updateItem, type FormState } from "./actions";

const SATUAN = ["L", "ml", "kg", "g", "pcs", "btl", "pak"];
const LOCATIONS = [
  { id: "bar", label: "Bar" },
  { id: "kitchen", label: "Kitchen" },
] as const;

export type ItemForForm = {
  id: string;
  nama: string;
  kategori: string;
  satuan: string;
  active: boolean;
  pars: Record<string, number>;
};

const withComma = (n: number) => String(n).replace(".", ",");

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

export function ItemForm({
  open,
  onOpenChange,
  categories,
  item,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: string[];
  item?: ItemForForm;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    item ? updateItem : createItem,
    {},
  );
  const [used, setUsed] = useState<Record<string, boolean>>({
    bar: item ? item.pars.bar !== undefined : false,
    kitchen: item ? item.pars.kitchen !== undefined : false,
  });

  useEffect(() => {
    if (state.ok) onOpenChange(false);
  }, [state.ok, onOpenChange]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom">
        <SheetHeader>
          <SheetTitle>{item ? "Ubah barang" : "Tambah barang"}</SheetTitle>
          <SheetDescription className="sr-only">
            {item ? "Ubah detail barang dan par level" : "Tambah barang baru dan par level"}
          </SheetDescription>
        </SheetHeader>
        <form
          // Not `action={formAction}`: React resets a form after its action, which would wipe the
          // admin's input whenever the server refuses (e.g. "Nama barang sudah dipakai").
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(() => formAction(fd));
          }}
          className="flex flex-col gap-4 p-4 pt-0"
        >
          {item && <input type="hidden" name="id" value={item.id} />}
          <Field label="Nama">
            <Input name="nama" defaultValue={item?.nama} maxLength={80} required />
          </Field>
          <Field label="Kategori">
            <Input name="kategori" defaultValue={item?.kategori} maxLength={40} list="kategori-list" required />
            <datalist id="kategori-list">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
          <Field label="Satuan">
            <Select name="satuan" defaultValue={item?.satuan ?? undefined}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Pilih satuan" />
              </SelectTrigger>
              <SelectContent>
                {SATUAN.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          {LOCATIONS.map(({ id, label }) => (
            <div key={id} className="flex flex-col gap-2">
              <label className="flex min-h-11 items-center gap-3">
                <Checkbox
                  name={`use_${id}`}
                  checked={used[id]}
                  onCheckedChange={(v) => setUsed((s) => ({ ...s, [id]: v === true }))}
                />
                <span className="font-medium">Dipakai di {label}</span>
              </label>
              {used[id] && (
                <div className="flex items-center gap-2 pl-8">
                  <Input
                    name={`par_${id}`}
                    inputMode="decimal"
                    defaultValue={item?.pars[id] !== undefined ? withComma(item.pars[id]) : undefined}
                    placeholder="0"
                    className="max-w-32"
                    aria-label={`Par level ${label}`}
                  />
                  <span className="text-sm text-muted-foreground">par level</span>
                </div>
              )}
            </div>
          ))}

          {item && (
            <label className="flex min-h-11 items-center justify-between gap-4">
              <span className="font-medium">Aktif</span>
              <Switch name="active" defaultChecked={item.active} />
            </label>
          )}

          {state.error && (
            <p role="alert" className="text-sm text-destructive">
              {state.error}
            </p>
          )}
          <Button type="submit" size="lg" disabled={pending}>
            Simpan
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}

"use client";

import { ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import { useCatat } from "./catat-sheet";

/** Beranda quick actions: open the Catat drawer with Masuk or Keluar already chosen. */
export function CatatTiles() {
  const { open } = useCatat();
  return (
    <div className="grid grid-cols-2 gap-4">
      <button
        type="button"
        onClick={() => open("masuk")}
        className="flex h-[148px] flex-col gap-3 rounded-3xl border bg-card p-4 text-left shadow-[0_6px_8px_rgb(10_20_20/0.05)] active:scale-[0.98]"
      >
        <span className="flex size-11 items-center justify-center rounded-[14px] bg-primary-subtle text-primary">
          <ArrowDownToLine className="size-5" aria-hidden />
        </span>
        <span className="flex flex-col gap-0.5">
          <span className="font-heading text-[22px] leading-[1.15] font-extrabold tracking-[-0.02em]">Masuk</span>
          <span className="text-xs font-medium text-muted-foreground">Barang datang</span>
        </span>
      </button>
      <button
        type="button"
        onClick={() => open("keluar")}
        className="flex h-[148px] flex-col gap-3 rounded-3xl bg-primary p-4 text-left text-primary-foreground shadow-[0_6px_8px_rgb(10_20_20/0.14)] active:scale-[0.98]"
      >
        <span className="flex size-11 items-center justify-center rounded-[14px] bg-[#002324]">
          <ArrowUpFromLine className="size-5" aria-hidden />
        </span>
        <span className="flex flex-col gap-0.5">
          <span className="font-heading text-[22px] leading-[1.15] font-extrabold tracking-[-0.02em]">Keluar</span>
          <span className="text-xs font-medium text-[#cce1e1]">Pemakaian &amp; waste</span>
        </span>
      </button>
    </div>
  );
}

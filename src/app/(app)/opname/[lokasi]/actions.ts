"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type SaveResult = { counted: number; changed: number; skipped: number };
export type ActionResult<T = undefined> = { ok?: true; data?: T; error?: string };

const messages: Record<string, string> = {
  not_allowed: "Anda tidak bisa opname untuk lokasi ini",
  not_draft: "Opname ini sudah disimpan atau dibuang",
  no_counts: "Belum ada barang yang dihitung",
  item_unavailable: "Barang tidak tersedia di lokasi ini",
  invalid_qty: "Jumlah harus 0 atau lebih, maksimal 2 desimal",
  catatan_too_long: "Catatan maksimal 200 karakter",
  not_found: "Opname tidak ditemukan",
};

async function call<T>(fn: string, args: Record<string, unknown>): Promise<ActionResult<T>> {
  await getCurrentUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) return { error: messages[error.message] ?? "Gagal menyimpan. Coba lagi." };
  return { ok: true, data: data as T };
}

/** Returns the stored comparison stock (null when the count was cleared). */
export async function setCount(input: { sessionId: string; itemId: string; fisik: number | null; stokSeen: number | null }) {
  return call<number | null>("opname_set_count", {
    p_session_id: input.sessionId,
    p_item_id: input.itemId,
    p_fisik: input.fisik,
    p_stok_seen: input.stokSeen,
  });
}

// Both leave the opname page by redirect: refreshing it would start a new draft right away.
export async function saveOpname(input: { sessionId: string; location: string; catatan: string }) {
  const r = await call<SaveResult>("opname_save", { p_session_id: input.sessionId, p_catatan: input.catatan });
  if (!r.ok) return r;
  revalidatePath("/", "layout");
  redirect(`/stok/${input.location}?opname=${r.data!.changed}`);
}

export async function discardOpname(sessionId: string, location: string) {
  const r = await call("opname_discard", { p_session_id: sessionId });
  if (!r.ok) return r;
  revalidatePath("/", "layout");
  redirect(`/stok/${location}`);
}

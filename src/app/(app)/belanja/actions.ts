"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type Result<T = unknown> = { ok: true; data: T } | { ok: false; error: string };

const messages: Record<string, string> = {
  not_allowed: "Hanya admin atau supervisor yang bisa mengubah daftar belanja",
  past_list: "Daftar hari sebelumnya hanya bisa dilihat",
  list_done: "Daftar sudah selesai. Buka lagi untuk mengubah",
  not_done: "Daftar belum selesai",
  invalid_qty: "Jumlah harus lebih dari 0, maksimal 2 desimal",
  invalid_time: "Isi jam dengan benar",
  item_unavailable: "Barang tidak tersedia di lokasi ini",
  already_listed: "Barang sudah ada di daftar",
  not_found: "Daftar atau barang tidak ditemukan",
};

const AMOUNT_RE = /^\d+([.,]\d{1,2})?$/;
const readAmount = (s: string) => (AMOUNT_RE.test(s.trim()) ? Number(s.trim().replace(",", ".")) : 0);

/** Network failures throw (so the offline queue keeps the entry); refusals come back as { ok: false }. */
async function call<T>(fn: string, args: Record<string, unknown> = {}): Promise<Result<T>> {
  await getCurrentUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) return { ok: false, error: messages[error.message] ?? "Gagal menyimpan. Coba lagi." };
  revalidatePath("/", "layout");
  return { ok: true, data: data as T };
}

export async function createNow() {
  return call<string>("purchase_list_create_now");
}

export async function setFinal(rowId: string, amount: string) {
  const qty = readAmount(amount);
  if (!(qty > 0)) return { ok: false, error: messages.invalid_qty } as const;
  return call("purchase_list_set_final", { p_row_id: rowId, p_qty: qty });
}

export async function setBought(rowId: string, bought: boolean) {
  return call("purchase_list_set_bought", { p_row_id: rowId, p_bought: bought });
}

export async function addItem(listId: string, itemId: string, locationId: string, amount: string) {
  const qty = readAmount(amount);
  if (!(qty > 0)) return { ok: false, error: messages.invalid_qty } as const;
  return call<string>("purchase_list_add", { p_list_id: listId, p_item_id: itemId, p_location_id: locationId, p_qty: qty });
}

export async function removeItem(rowId: string) {
  return call("purchase_list_remove", { p_row_id: rowId });
}

export async function rebuild(listId: string) {
  return call<{ added: number; updated: number; dropped: number; kept: number }>("purchase_list_rebuild", { p_list_id: listId });
}

export async function markDone(listId: string) {
  return call("purchase_list_done", { p_list_id: listId });
}

export async function reopen(listId: string) {
  return call("purchase_list_reopen", { p_list_id: listId });
}

export async function setTime(time: string) {
  if (!/^\d{2}:\d{2}$/.test(time)) return { ok: false, error: messages.invalid_time } as const;
  return call("purchase_list_set_time", { p_time: time });
}

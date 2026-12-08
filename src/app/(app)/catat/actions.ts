"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type CatatItem = { item_id: string; nama: string; satuan: string; stok: number };
export type Tipe = "masuk" | "keluar" | "waste";
export type CatatResult = { ok?: true; stok?: number; negative?: number; error?: string };

const messages: Record<string, string> = {
  invalid_qty: "Jumlah harus lebih dari 0, maksimal 2 desimal",
  invalid_tipe: "Pilih tipe catatan",
  catatan_too_long: "Catatan maksimal 200 karakter",
  item_unavailable: "Barang tidak tersedia di lokasi ini",
  not_allowed: "Anda tidak bisa mencatat untuk lokasi ini",
  not_owner: "Anda hanya bisa mengubah catatan sendiri",
  past_day: "Catatan hari sebelumnya hanya bisa dikoreksi admin",
  not_found: "Catatan tidak ditemukan",
};

const AMOUNT_RE = /^\d+([.,]\d{1,2})?$/;

function readAmount(jumlah: string): number | { error: string } {
  const raw = jumlah.trim();
  const n = AMOUNT_RE.test(raw) ? Number(raw.replace(",", ".")) : 0;
  return n > 0 ? n : { error: messages.invalid_qty };
}

async function call(fn: string, args: Record<string, unknown>): Promise<CatatResult> {
  await getCurrentUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    if (error.message === "negative_stock") return { negative: Number(error.details) };
    return { error: messages[error.message] ?? "Gagal menyimpan. Coba lagi." };
  }
  revalidatePath("/stok/[lokasi]", "page");
  return { ok: true, stok: Number(data) };
}

/** Items of a location plus the ids of the caller's 5 most recently recorded items there. */
export async function listCatatItems(location: string): Promise<{ items: CatatItem[]; recent: string[] }> {
  const user = await getCurrentUser();
  const supabase = await createClient();
  const [{ data: items }, { data: moves }] = await Promise.all([
    supabase.from("current_stock").select("item_id, nama, satuan, stok").eq("location_id", location).order("nama"),
    supabase
      .from("stock_movements")
      .select("item_id")
      .eq("location_id", location)
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(30), // shortcut: last 30 entries may hold fewer than 5 distinct items, fine for a hint list
  ]);
  const recent = [...new Set((moves ?? []).map((m) => m.item_id))].slice(0, 5);
  return { items: items ?? [], recent };
}

type Fields = { tipe: Tipe; jumlah: string; catatan: string; allowNegative: boolean };

export async function recordMovement(input: Fields & { location: string; itemId: string }): Promise<CatatResult> {
  if (!input.itemId) return { error: "Pilih barang" };
  const qty = readAmount(input.jumlah);
  if (typeof qty !== "number") return qty;
  return call("record_movement", {
    p_item_id: input.itemId,
    p_location_id: input.location,
    p_tipe: input.tipe,
    p_qty: qty,
    p_catatan: input.catatan,
    p_allow_negative: input.allowNegative,
  });
}

export async function updateMovement(input: Fields & { id: string }): Promise<CatatResult> {
  const qty = readAmount(input.jumlah);
  if (typeof qty !== "number") return qty;
  return call("update_movement", {
    p_id: input.id,
    p_tipe: input.tipe,
    p_qty: qty,
    p_catatan: input.catatan,
    p_allow_negative: input.allowNegative,
  });
}

export async function deleteMovement(id: string): Promise<CatatResult> {
  return call("delete_movement", { p_id: id });
}

"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string; ok?: boolean };

const messages: Record<string, string> = {
  not_admin: "Hanya admin yang boleh melakukan ini",
  nama_required: "Nama barang wajib diisi",
  kategori_required: "Kategori wajib diisi",
  invalid_satuan: "Pilih satuan",
  location_required: "Pilih minimal satu lokasi",
  invalid_location: "Lokasi tidak dikenal",
  invalid_par: "Par level harus angka 0 atau lebih, maksimal 2 desimal",
  nama_taken: "Nama barang sudah dipakai",
  not_found: "Barang tidak ditemukan",
};
const toMessage = (error: { message: string }) =>
  messages[error.message] ?? "Gagal menyimpan. Coba lagi.";

const PAR_RE = /^\d+(\.\d{1,2})?$/;
const LOCATIONS = ["bar", "kitchen"] as const;

function readPars(fd: FormData): Record<string, number> | { error: string } {
  const pars: Record<string, number> = {};
  for (const loc of LOCATIONS) {
    if (fd.get(`use_${loc}`) !== "on") continue;
    const raw = String(fd.get(`par_${loc}`) ?? "").trim().replace(",", ".");
    if (!PAR_RE.test(raw)) return { error: messages.invalid_par };
    pars[loc] = Number(raw);
  }
  return pars;
}

function readItem(fd: FormData) {
  const nama = String(fd.get("nama") ?? "").trim();
  const kategori = String(fd.get("kategori") ?? "").trim();
  const satuan = String(fd.get("satuan") ?? "");
  if (nama.length < 1 || nama.length > 80) return { error: messages.nama_required } as const;
  if (kategori.length < 1 || kategori.length > 40) return { error: messages.kategori_required } as const;
  const pars = readPars(fd);
  if ("error" in pars) return pars;
  if (Object.keys(pars).length === 0) return { error: messages.location_required } as const;
  return { nama, kategori, satuan, pars } as const;
}

export async function createItem(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const item = readItem(fd);
  if ("error" in item) return item;

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_create_item", {
    p_nama: item.nama,
    p_kategori: item.kategori,
    p_satuan: item.satuan,
    p_pars: item.pars,
  });
  if (error) return { error: toMessage(error) };
  revalidatePath("/admin/barang");
  return { ok: true };
}

export async function updateItem(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const item = readItem(fd);
  if ("error" in item) return item;

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_item", {
    p_id: id,
    p_nama: item.nama,
    p_kategori: item.kategori,
    p_satuan: item.satuan,
    p_pars: item.pars,
    p_active: fd.get("active") === "on",
  });
  if (error) return { error: toMessage(error) };
  revalidatePath("/admin/barang");
  revalidatePath("/stok/[lokasi]", "page");
  return { ok: true };
}

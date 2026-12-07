"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string; ok?: string };

const messages: Record<string, string> = {
  not_admin: "Hanya admin yang boleh melakukan ini",
  location_required: "Lokasi wajib dipilih untuk staf",
  location_not_allowed: "Admin tidak terikat lokasi",
  email_taken: "Email sudah dipakai",
  last_admin: "Minimal harus ada satu admin aktif",
  not_found: "User tidak ditemukan",
};
const toMessage = (error: { message: string }) => messages[error.message] ?? "Gagal menyimpan. Coba lagi.";

function readUser(fd: FormData) {
  const nama = String(fd.get("nama") ?? "").trim();
  const role = fd.get("role") === "admin" ? "admin" : "staf";
  const loc = String(fd.get("location") ?? "");
  const location = role === "staf" && (loc === "bar" || loc === "kitchen") ? loc : null;
  if (nama.length < 1 || nama.length > 80) return { error: "Nama wajib diisi, maksimal 80 karakter" } as const;
  if (role === "staf" && !location) return { error: messages.location_required } as const;
  return { nama, role, location } as const;
}

function readPassword(fd: FormData) {
  const password = String(fd.get("password") ?? "");
  return password.length >= 8 ? password : null;
}

export async function createUser(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const user = readUser(fd);
  if ("error" in user) return user;
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!email.includes("@")) return { error: "Email tidak valid" };
  const password = readPassword(fd);
  if (!password) return { error: "Password minimal 8 karakter" };

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) return { error: error.code === "email_exists" ? messages.email_taken : "Gagal membuat user. Coba lagi." };

  const supabase = await createClient();
  const { error: rpcError } = await supabase.rpc("admin_create_profile", {
    p_id: data.user.id, p_nama: user.nama, p_email: email, p_role: user.role, p_location_id: user.location,
  });
  if (rpcError) {
    await admin.auth.admin.deleteUser(data.user.id); // no login without a profile
    return { error: toMessage(rpcError) };
  }
  revalidatePath("/admin/users");
  redirect("/admin/users");
}

export async function updateUser(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const id = String(fd.get("id"));
  const user = readUser(fd);
  if ("error" in user) return user;
  const active = fd.get("active") === "on";

  const supabase = await createClient();
  const { data: activeChanged, error } = await supabase.rpc("admin_update_profile", {
    p_id: id, p_nama: user.nama, p_role: user.role, p_location_id: user.location, p_active: active,
  });
  if (error) return { error: toMessage(error) };
  if (activeChanged) {
    const { error: banError } = await createAdminClient().auth.admin.updateUserById(id, {
      ban_duration: active ? "none" : "876000h",
    });
    // The profile change is saved; only the login block failed. Toggling again retries it.
    if (banError) return { error: "Status tersimpan, tapi blokir login gagal. Ubah status sekali lagi." };
  }
  revalidatePath("/admin/users");
  return { ok: "Tersimpan" };
}

export async function setPassword(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const id = String(fd.get("id"));
  const password = readPassword(fd);
  if (!password) return { error: "Password minimal 8 karakter" };

  const { error } = await createAdminClient().auth.admin.updateUserById(id, { password });
  if (error) return { error: "Gagal mengganti password. Coba lagi." };
  const supabase = await createClient();
  const { error: rpcError } = await supabase.rpc("admin_record_password_change", { p_id: id });
  if (rpcError) return { error: toMessage(rpcError) };
  return { ok: "Password diganti" };
}
